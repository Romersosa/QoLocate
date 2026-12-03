from typing import Dict, Any, List, Optional
from datetime import datetime
import asyncio
import contextvars
import hashlib
import re
import uuid

from openai import OpenAI
import numpy as np

# sentence-transformers is optional in production (embeddings are pre-stored in Supabase)
try:
    from sentence_transformers import SentenceTransformer
    _SENTENCE_TRANSFORMERS_AVAILABLE = True
except ImportError:
    _SENTENCE_TRANSFORMERS_AVAILABLE = False

from app.core.config import settings
from app.core.budget import (
    HOUSING_SHARE_LIMIT,
    STATUS_FITS,
    STATUS_OVER,
    STATUS_TIGHT,
    budget_prompt_line,
    estimate_budget,
)
from app.core.supabase import get_supabase_admin
from app.services.city_service import CityService
from app.services.qol_service import QoLService
from app.services.domain_metadata import DOMAIN_METADATA, VALID_DOMAINS
from app.services.feedback_service import FeedbackService


# --- Lazy-loaded models ---

_llm_client: OpenAI = None
_embedding_model = None


def _get_llm() -> OpenAI:
    """OpenAI-compatible client pointed at Hugging Face's Inference Providers
    router, which serves the original meta-llama/Llama-3.1-8B-Instruct model."""
    global _llm_client
    if _llm_client is None:
        _llm_client = OpenAI(
            base_url="https://router.huggingface.co/v1",
            api_key=settings.HF_TOKEN,
        )
    return _llm_client


def _get_embedder():
    global _embedding_model
    if not _SENTENCE_TRANSFORMERS_AVAILABLE:
        raise RuntimeError(
            "sentence-transformers is not installed. "
            "Embeddings are pre-stored in Supabase — this function is only needed to regenerate them locally."
        )
    if _embedding_model is None:
        _embedding_model = SentenceTransformer(settings.EMBEDDING_MODEL)
    return _embedding_model


# --- Helpers ---

_CACHE_TABLE = "ai_insight_cache"

# Generation time scales with tokens produced. Measured: a single-city insight
# runs ~190 words / ~250 tokens, so the old 1024-1200 caps were never the
# binding constraint — these are sized to stop a runaway generation, not to
# clip a normal one. Truncating mid-sentence is far worse than a slow answer,
# so keep real headroom above the observed length.
_MAX_TOKENS_SINGLE = 500   # one city, one topic
_MAX_TOKENS_COMPARE = 800  # several cities side by side


def _base_model(model: str) -> str:
    """Strip the ':provider' serving suffix, leaving the model identity."""
    return model.split(":", 1)[0]


def _prompt_key(prompt: str, model: str, max_tokens: int) -> str:
    """Cache key for a completion. The prompt encodes every input the answer
    depends on, so a changed score, comment or profile yields a new key. The
    provider suffix is excluded — which host served the tokens is not part of
    the answer's identity, so switching providers must not dump the cache."""
    return hashlib.sha256(
        f"{_base_model(model)}|{max_tokens}|{prompt}".encode("utf-8")
    ).hexdigest()


class AIQuotaExceeded(Exception):
    """This account has used its daily allowance of model generations."""


# Set by the pre-warm job so filling the cache is not charged against a user's
# daily allowance. Read before dispatching to the executor, since contextvars
# do not propagate into run_in_executor.
_bypass_daily_limit: contextvars.ContextVar[bool] = contextvars.ContextVar(
    "ai_bypass_daily_limit", default=False
)

# Which account to meter the current request against, set by the endpoint.
_current_user_key: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "ai_current_user_key", default=None
)


def _claim_generation(user_key: str) -> None:
    """Reserve one generation against `user_key`'s daily budget.

    Fails open: if the counter table or RPC is missing, or Supabase is
    unreachable, the request proceeds. A broken limiter must never take the
    app down — it is a spend guard, not an authorization check.
    """
    limit = settings.AI_DAILY_GENERATION_LIMIT
    if limit <= 0:
        return
    if user_key and user_key != "anonymous":
        try:
            from app.services.subscription_service import SubscriptionService
            if SubscriptionService().is_premium(user_key):
                limit = settings.AI_DAILY_GENERATION_LIMIT_PREMIUM
        except Exception:
            pass  # fail open to the free limit, like the counter itself
    try:
        result = get_supabase_admin().rpc(
            "claim_ai_generation", {"p_user_key": user_key, "p_limit": limit}
        ).execute()
        count = result.data
    except Exception:
        return

    if count == -1:
        raise AIQuotaExceeded(
            f"Daily limit of {limit} AI generations reached for this account. "
            "Cached insights are still available, and the limit resets at midnight UTC."
        )


def _generate(model: str, prompt: str, max_tokens: int) -> str:
    response = _get_llm().chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=max_tokens,
        temperature=0.7,
    )
    return response.choices[0].message.content


def _ask_llama_sync(prompt: str, max_tokens: int, user_key: str, bypass_limit: bool) -> str:
    """Blocking cache-read → generate → cache-write. Runs on a worker thread."""
    model = settings.HF_MODEL
    key = _prompt_key(prompt, model, max_tokens)
    db = get_supabase_admin()

    # The cache is an optimization, never a dependency — if Supabase is
    # unreachable we still answer, just slowly.
    try:
        cached = (
            db.table(_CACHE_TABLE)
            .select("content")
            .eq("prompt_hash", key)
            .limit(1)
            .execute()
            .data
        )
        if cached:
            return cached[0]["content"]
    except Exception:
        pass

    # Only a genuine model call is metered — a cache hit above returned already.
    if not bypass_limit:
        _claim_generation(user_key)

    try:
        content = _generate(model, prompt, max_tokens)
    except Exception:
        # A pinned provider can be down or drop the model. Fall back to the
        # router's own choice rather than failing the request — slower, but
        # an answer. Only worth retrying if we were actually pinned.
        fallback = _base_model(model)
        if fallback == model:
            raise
        content = _generate(fallback, prompt, max_tokens)

    try:
        db.table(_CACHE_TABLE).upsert(
            {"prompt_hash": key, "model": model, "content": content}
        ).execute()
    except Exception:
        pass

    return content


async def _ask_llama(prompt: str, max_tokens: int = _MAX_TOKENS_SINGLE) -> str:
    """Send a prompt to LLaMA 3.1 8B Instruct via Hugging Face Inference
    Providers, returning a cached answer when one exists.

    Both the HF request and the Supabase cache calls are synchronous, so they
    run in a worker thread — a 20-second generation must not block the event
    loop and stall every other request in the app.
    """
    # Read context here: run_in_executor does not carry contextvars across.
    user_key = _current_user_key.get() or "anonymous"
    bypass = _bypass_daily_limit.get()
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(
        None, _ask_llama_sync, prompt, max_tokens, user_key, bypass
    )


_UNAVAILABLE_NOTICE = (
    "AI insights aren't available for this city right now. Everything else on "
    "this page — the quality-of-life scores, indicators and score drivers — "
    "comes straight from the data and is unaffected."
)


async def _ask_llama_or_notice(prompt: str, max_tokens: int = _MAX_TOKENS_SINGLE) -> str:
    """Generate, or return a plain notice if the model is unreachable.

    A provider outage or exhausted quota should degrade one paragraph of the
    screen, not fail the whole request and leave the UI looking broken. The
    scores and factors around it are computed from stored data and stay valid.
    Quota exhaustion is deliberate and keeps its own 429 response.
    """
    try:
        return await _ask_llama(prompt, max_tokens)
    except AIQuotaExceeded:
        raise
    except Exception as e:
        print(f"[ai_service] generation failed, serving notice: {type(e).__name__}: {e}")
        return _UNAVAILABLE_NOTICE


# Shared prompt rules — every insight prompt must include these.
def _style_rules(max_words: int = 170) -> str:
    return _STYLE_RULES_TEMPLATE.replace("{max_words}", str(max_words))


_STYLE_RULES_TEMPLATE = """Style rules — follow strictly:
- Talk to the reader directly using "you" and "your".
- Write 2-3 short, friendly paragraphs, {max_words} words maximum for the whole answer. No headings, no bullet lists.
- Stop as soon as you have made your point. Do not pad, do not recap what you just said, do not add a closing summary paragraph.
- DO NOT mention any numeric quality-of-life score, "weighted score", "overall score", "score of NN/100", or any 0-100 number that comes from the data block. Speak in plain language about strengths and trade-offs instead.
- Every number you write must appear in the data above, with the same unit (for example, hospital beds are per 10,000 people). Never estimate or recall a figure from general knowledge — no rent ranges, prices, salaries, commute times, distances or pollution readings that are not in the data. If a figure is not given, describe it in words without a number. Quote population only as the rounded estimate given ("~1.8M residents"), never as an exact head count.
- Describe each area exactly as the data rates it: a strength as a strength, a trade-off as a trade-off, and a "mixed" or middle-of-the-pack area as average — never call an average area good, great, strong, decent or affordable.
- Lead with the recommendation or answer; then explain why, grounded in real-life implications for the reader.
- Never echo internal codes or field names back at the reader (e.g. "partnered", "cost_of_living", "urbanDevScore"). Use natural wording: "married or in a relationship", "cost of living", "urban development".
- If a "Resident voices" block is provided, you SHOULD weave the recurring themes from those comments into your answer (e.g. "several residents mention…", "a few residents say…"). If a count is given, you may cite it ("3 residents shared…"). Do not invent quotes or counts; do not copy comments word-for-word. If no "Resident voices" block is provided, do not say what residents or locals say, feel or report."""

_STYLE_RULES = _style_rules()


# Maps qolIndex camelCase keys → score-ranges dict keys returned by CityService.get_score_ranges()
_QOL_TO_RANGE_KEY = {
    "housingScore": "housing",
    "incomeScore": "income",
    "healthScore": "health",
    "urbanDevScore": "urban_development",
    "educationScore": "education",
    "environmentScore": "environment",
    "costLivingScore": "cost_of_living",
}

# Human-friendly labels per domain, used in qualitative prose.
_DOMAIN_LABELS = {
    "housingScore": "housing affordability",
    "incomeScore": "income & job opportunities",
    "healthScore": "healthcare access",
    "urbanDevScore": "urban development & transit",
    "educationScore": "education & schools",
    "environmentScore": "environment & air quality",
    "costLivingScore": "cost of living",
}

# Raw stored enum values -> plain English, so the model never echoes internal
# codes ("partnered", "30-60min", "cost_of_living") back at the reader.
_RELATIONSHIP_LABELS = {
    "single": "single",
    "partnered": "in a relationship or married",
}

_COMMUTE_LABELS = {
    "<30min": "under 30 minutes",
    "30-60min": "30 to 60 minutes",
    "60+min": "over 60 minutes",
    "any": "no strong preference",
}

_PRIORITY_LABELS = {
    "housing": "housing",
    "income": "income and jobs",
    "health": "health and healthcare",
    "urban_development": "urban development",
    "education": "education",
    "environment": "environment",
    "cost_of_living": "cost of living",
}


def _humanize_profile(
    selected_domains: Optional[List[str]] = None,
    household_size: Optional[int] = None,
    monthly_income: Optional[float] = None,
    workplace_city: Optional[str] = None,
    commute_tolerance: Optional[str] = None,
    school_age_children: Optional[int] = None,
    relationship_status: Optional[str] = None,
    housing_status: Optional[str] = None,
    home_city: Optional[str] = None,
    monthly_amortization: Optional[float] = None,
) -> List[str]:
    """Render a user's profile as plain-English prompt lines."""
    lines = []
    if selected_domains:
        priorities = ", ".join(
            _PRIORITY_LABELS.get(d, d.replace("_", " ")) for d in selected_domains
        )
        lines.append(f"Priorities: {priorities}")
    if household_size:
        lines.append(
            f"Household: {household_size} {'person' if household_size == 1 else 'people'}"
        )
    if monthly_income:
        lines.append(f"Monthly income: PHP {monthly_income:,.0f}")
    if workplace_city:
        lines.append(f"Workplace: {workplace_city}")
    if commute_tolerance:
        lines.append(
            f"Willing to commute: {_COMMUTE_LABELS.get(commute_tolerance, commute_tolerance)}"
        )
    if school_age_children and school_age_children > 0:
        lines.append(
            f"School-age children: {school_age_children}"
        )
    if relationship_status:
        lines.append(
            f"Relationship: {_RELATIONSHIP_LABELS.get(relationship_status, relationship_status)}"
        )
    if housing_status in HOME_STATUSES and home_city:
        situation = {
            "own": f"owns a fully paid home in {home_city}",
            "mortgage": (f"is paying a home loan on a home in {home_city}"
                         + (f" (PHP {monthly_amortization:,.0f} a month, still paid after moving)"
                            if monthly_amortization else "")),
            "family": f"lives rent-free with family in {home_city}",
        }[housing_status]
        lines.append(
            f"Housing now: {situation}. They are looking for a city to MOVE to, so {home_city} "
            "is left out of the list and every city on it is priced as renting."
        )
    elif housing_status == "renting":
        lines.append("Housing now: renting, or planning to rent")
    return lines

# Qualitative phrasing per band. Order matches CityService.get_score_ranges() tiers.
_BAND_PHRASE = {
    "excellent": "very strong",
    "good": "solid",
    "average": "mixed",
    "fair": "thin",
    "poor": "weak",
}


def _pop_phrase(population: Optional[int]) -> Optional[str]:
    """Census counts are years old — always present them as rounded estimates."""
    if not population:
        return None
    if population >= 1_000_000:
        return f"~{population / 1_000_000:.1f}M residents"
    return f"~{population / 1_000:.0f}K residents"


_PRIORITY_TO_QOL_KEY = {
    "housing": "housingScore",
    "income": "incomeScore",
    "health": "healthScore",
    "urban_development": "urbanDevScore",
    "education": "educationScore",
    "environment": "environmentScore",
    "cost_of_living": "costLivingScore",
}

_PRIORITY_TITLES = {
    "housing": "Housing",
    "income": "Income and jobs",
    "health": "Healthcare",
    "urban_development": "Urban development",
    "education": "Education",
    "environment": "Environment",
    "cost_of_living": "Cost of living",
}


def _peso(v: float) -> str:
    return f"₱{round(v):,}"


def _match_reasons(
    city: Dict[str, Any],
    all_cities: List[Dict[str, Any]],
    selected_domains: List[str],
    score_ranges: Dict[str, Any],
    workplace_city: Optional[str],
    school_age_children: Optional[int],
) -> List[Dict[str, Any]]:
    """Plain, checkable reasons why a city sits where it does in the user's list.

    Computed from stored data only (no model call), so the justification is
    shown even when the AI paragraph is unavailable, and every claim in it can
    be traced to a number on the City screen. Panel revision, Nov 2026.
    """
    from app.core.budget import commute_km

    reasons: List[Dict[str, Any]] = []
    qol = city["qolIndex"]
    n = len(all_cities)

    b = city.get("budget")
    if b:
        if b["status"] == STATUS_FITS:
            text = (f"Fits your {_peso(b['monthlyIncome'])} household budget in a {b['unitLabel']}: "
                    f"about {_peso(b['leftover'])} left after rent, bills, food and commute.")
        elif b["status"] == STATUS_OVER:
            text = (f"Over your {_peso(b['monthlyIncome'])} budget by about "
                    f"{_peso(-b['leftover'])} a month, even in a {b['unitLabel']}. "
                    f"It would need about {_peso(b['incomeNeeded'])} a month.")
        elif b["rentShare"] > HOUSING_SHARE_LIMIT:
            text = (f"Affordable but tight: even a {b['unitLabel']} takes "
                    f"{round(b['rentShare'] * 100)}% of your income, above the 30% guideline.")
        else:
            text = (f"Affordable but tight: only about {_peso(b['leftover'])} left a month, "
                    f"less than 10% of your income.")
        reasons.append({"kind": "budget", "positive": b["status"] == STATUS_FITS, "text": text})

    def rank_of(key: str) -> int:
        mine = qol.get(key, 0)
        return 1 + sum(1 for c in all_cities if c["qolIndex"].get(key, 0) > mine)

    picked = selected_domains or []
    for d in picked:
        key = _PRIORITY_TO_QOL_KEY.get(d)
        if not key:
            continue
        band = _classify(qol.get(key, 0), score_ranges.get(_QOL_TO_RANGE_KEY[key]))
        rank = rank_of(key)
        reasons.append({
            "kind": "priority",
            "positive": band in ("very strong", "solid"),
            "text": f"{_PRIORITY_TITLES[d]} (your priority): {band}, #{rank} of {n} cities.",
        })

    if school_age_children and "education" not in picked:
        band = _classify(qol.get("educationScore", 0), score_ranges.get("education"))
        reasons.append({
            "kind": "family",
            "positive": band in ("very strong", "solid"),
            "text": f"Education for your children: {band}, #{rank_of('educationScore')} of {n} cities.",
        })

    km = commute_km(city["name"], workplace_city)
    if km is not None:
        text = ("Same city as your workplace." if workplace_city == city["name"]
                else f"About {km:.0f} km by road from your workplace in {workplace_city}.")
        reasons.append({"kind": "commute", "positive": km <= 10, "text": text})

    # Name the biggest trade-off among the domains the user did NOT pick, so
    # the reader sees what they give up, not only what they gain.
    others = [k for d, k in _PRIORITY_TO_QOL_KEY.items() if d not in picked]
    if others:
        worst = min(others, key=lambda k: qol.get(k, 0))
        band = _classify(qol.get(worst, 0), score_ranges.get(_QOL_TO_RANGE_KEY[worst]))
        if band in ("thin", "weak"):
            reasons.append({
                "kind": "tradeoff",
                "positive": False,
                "text": f"Trade-off: {_DOMAIN_LABELS[worst]} is {band}, #{rank_of(worst)} of {n} cities.",
            })
    return reasons


def _classify(score: float, domain_ranges: Optional[Dict[str, Dict[str, int]]]) -> str:
    """Bucket a score into a qualitative band using dynamic ranges, with a static fallback."""
    if domain_ranges:
        for band in ("excellent", "good", "average", "fair", "poor"):
            r = domain_ranges.get(band)
            if r and r["min"] <= score <= r["max"]:
                return _BAND_PHRASE[band]
    # Fallback if ranges unavailable
    if score >= 80:
        return "very strong"
    if score >= 65:
        return "solid"
    if score >= 50:
        return "mixed"
    if score >= 35:
        return "thin"
    return "weak"


def _city_to_qualitative_text(
    city: Dict,
    indicators: List[Dict] = None,
    score_ranges: Optional[Dict[str, Any]] = None,
    community_comments: Optional[List[str]] = None,
) -> str:
    """Build a numbers-free context block describing a city's QoL profile.

    Designed for LLM prompts: keeps concrete real-world indicator values (rent,
    hospital beds, PM2.5) but replaces the 0-100 composite scores with
    qualitative bands ("very strong", "solid", "mixed", "thin", "weak").
    """
    qol = city["qolIndex"]
    ranges_dict = (score_ranges or {}).get("ranges", {}) if score_ranges else {}

    domain_bands = []
    for qol_key, range_key in _QOL_TO_RANGE_KEY.items():
        score = qol.get(qol_key)
        if score is None:
            continue
        band = _classify(float(score), ranges_dict.get(range_key))
        domain_bands.append((float(score), _DOMAIN_LABELS[qol_key], band))

    # Strengths = bands 'very strong' or 'solid'; Trade-offs = 'thin' or 'weak'.
    # Ordered so the first of each list is the most pronounced — prompts ask
    # for a city's "main" strength and trade-off, and that should mean these.
    by_score = sorted(domain_bands, key=lambda d: d[0], reverse=True)
    strengths = [label for _, label, b in by_score if b in ("very strong", "solid")]
    tradeoffs = [label for _, label, b in reversed(by_score) if b in ("thin", "weak")]
    # Named explicitly so the model does not round a middling area up or down
    # into a strength or trade-off it was never told about.
    middling = [label for _, label, b in domain_bands if b == "mixed"]

    pop_phrase = _pop_phrase(city.get("population"))
    header_bits = [city.get("region")]
    if pop_phrase:
        header_bits.append(pop_phrase)
    header = f"City: {city['name']}"
    if any(header_bits):
        header += f" ({', '.join(b for b in header_bits if b)})"

    lines = [header, ""]
    if strengths:
        lines.append(f"Strengths: {', '.join(strengths)}.")
    if tradeoffs:
        lines.append(f"Trade-offs: {', '.join(tradeoffs)}.")
    if middling and (strengths or tradeoffs):
        lines.append(f"About average for Metro Manila: {', '.join(middling)}.")
    if not strengths and not tradeoffs:
        lines.append("Profile: a fairly average all-around mix across the major quality-of-life areas.")

    if indicators:
        lines.append("")
        lines.append("Concrete facts (real-world values, safe to quote):")
        for ind in indicators:
            unit = ind.get("unit") or ""
            lines.append(f"- {ind['indicator_name']}: {ind['value']} {unit}".rstrip())

    if community_comments:
        # Truncate each comment to keep the prompt token-budget reasonable.
        snippets = []
        for c in community_comments:
            text = (c or "").strip().replace("\n", " ")
            if len(text) > 280:
                text = text[:277].rstrip() + "…"
            if text:
                snippets.append(text)
        if snippets:
            n = len(snippets)
            lines.append("")
            lines.append(
                f'Resident voices ({n} '
                f'{"resident has" if n == 1 else "residents have"} shared their '
                f'experience of this city — real, anonymous, admin-approved quotes. '
                f'Identify the recurring themes and weave them into your answer; '
                f'you may say "{n} residents say..." when accurate. Do not invent or quote verbatim.):'
            )
            for s in snippets:
                lines.append(f'- "{s}"')

    return "\n".join(lines)


def _city_to_text(city: Dict, indicators: List[Dict] = None) -> str:
    """Convert city QoL data into a text representation for RAG context."""
    qol = city["qolIndex"]
    lines = [
        f"City: {city['name']}",
        f"Region: {city['region']}",
        f"Population: {city['population']:,}",
        f"Area: {city.get('area_sqkm', 'N/A')} sq km",
        "",
        "Quality of Life Scores (out of 100):",
        f"- Overall: {qol['overallScore']}",
        f"- Housing & Living: {qol['housingScore']}",
        f"- Income & Employment: {qol['incomeScore']}",
        f"- Health & Healthcare: {qol['healthScore']}",
        f"- Urban Development: {qol['urbanDevScore']}",
        f"- Education: {qol['educationScore']}",
        f"- Environment: {qol['environmentScore']}",
        f"- Cost of Living: {qol['costLivingScore']}",
    ]

    if indicators:
        lines.append("")
        lines.append("Key Indicators:")
        for ind in indicators:
            lines.append(f"- {ind['indicator_name']}: {ind['value']} {ind['unit']} ({ind['domain']})")

    return "\n".join(lines)


def _cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-10))


HOME_STATUSES = ("own", "mortgage", "family")

_COST_NAMES = {
    "rent": "rent", "electricity": "electricity", "water": "water",
    "food": "food", "transport": "the commute", "homeLoan": "the home loan",
}


_NO_FIT_BANNED = re.compile(
    r"\b(recommend\w*|good fit|better fit|great (option|choice)|strong(er)? (option|choice)|"
    r"best (option|choice|match)|smaller unit|lower rent)\b",
    re.IGNORECASE,
)


# Claims that are wrong for EVERY household, whatever the budget verdict:
# the estimate already prices the largest home the household can afford, so
# "downsize" / "a smaller unit" advice contradicts it, and distance words were
# misused for 11-13 km commutes. The model wrote "consider downsizing to a
# smaller unit ... for your growing family" for a household already priced at
# a room (Nov 2026 phone test); "growing family" was invented.
_ALWAYS_BANNED = re.compile(
    r"\b(smaller (unit|home|place|apartment)|downsiz\w*|growing family|"
    r"close to (your )?(work|workplace|office)|near (your )?(work|workplace|office)|"
    r"nearby|convenient(ly)?)\b",
    re.IGNORECASE,
)


def _drop_sentences(text: str, pattern: "re.Pattern[str]") -> str:
    """Remove every sentence of the model's text that matches `pattern`."""
    paragraphs = []
    for para in text.split("\n"):
        sentences = re.split(r"(?<=[.!?])\s+", para.strip())
        kept = [x for x in sentences if x and not pattern.search(x)]
        paragraphs.append(" ".join(kept))
    return "\n\n".join(p for p in paragraphs if p.strip()) or text


def _budget_opening(top: Dict[str, Any], n_cities: int, workplace_city: Optional[str]) -> str:
    """The budget paragraph of the recommendation, written in code.

    In testing (Nov 2026) the 8B model kept getting the money facts wrong: it
    named rent as the biggest cost when food was, called a city 11 km away
    "close", and called a costlier runner-up "more affordable". Every number in
    this paragraph is therefore computed here and shown as-is; the model only
    writes the priorities and trade-off paragraphs after it.
    """
    b = top.get("budget")
    if not b:
        return ""
    name = top["name"]
    income = _peso(b["monthlyIncome"])
    covers = ("rent, bills, food, commute and your home loan" if b["items"].get("homeLoan")
              else "rent, bills, food and commute")
    biggest = max(b["items"], key=lambda k: b["items"][k])
    rent_part = (f"Rent for a {b['unitLabel']} is about {_peso(b['items']['rent'])} "
                 f"({round(b['rentShare'] * 100)}% of your income)")
    if biggest == "rent":
        cost_line = f"{rent_part}, your biggest cost."
    else:
        cost_line = (f"Your biggest cost is {_COST_NAMES[biggest]} "
                     f"(about {_peso(b['items'][biggest])}); {rent_part[0].lower() + rent_part[1:]}.")

    if b["status"] == STATUS_OVER:
        text = (f"None of the {n_cities} cities fits your {income} household income once {covers}"
                f" are added, even in a {b['unitLabel']}. {name} comes closest at about "
                f"{_peso(b['total'])} a month, which leaves you short by about {_peso(-b['leftover'])}; "
                f"it would take a household income of about {_peso(b['incomeNeeded'])}. "
                f"{cost_line} A second earner, a higher income, or sharing a unit would close the gap.")
    elif b["status"] == STATUS_TIGHT:
        why = (f"rent takes more than 30% of your income"
               if b["rentShare"] > HOUSING_SHARE_LIMIT
               else f"only about {_peso(b['leftover'])} is left each month")
        text = (f"{name} is within your {income} household budget, but money will be tight: about "
                f"{_peso(b['total'])} a month for {covers}, so {why}. {cost_line}")
    else:
        text = (f"{name} fits your {income} household budget: about {_peso(b['total'])} a month for "
                f"{covers}, leaving about {_peso(b['leftover'])}. {cost_line}")

    km = b.get("commuteKm")
    if km is not None and workplace_city and workplace_city != name:
        text += (f" It is about {km:.0f} km by road from your workplace in {workplace_city}, "
                 f"which is {'fairly near' if km <= 10 else 'a long way'} for a daily commute.")
    elif workplace_city == name:
        text += f" You would live in the same city where you work."
    return text


def rank_cities(
    cities: List[Dict[str, Any]],
    selected_domains: List[str],
    household_size: Optional[int] = None,
    monthly_income: Optional[float] = None,
    workplace_city: Optional[str] = None,
    commute_tolerance: Optional[str] = None,
    school_age_children: Optional[int] = None,
    relationship_status: Optional[str] = None,
    housing_status: Optional[str] = None,
    home_city: Optional[str] = None,
    monthly_amortization: Optional[float] = None,
) -> List[Dict[str, Any]]:
    """Score every city for one user profile and return them best match first.

    Shared by /insights/recommend and the Explore Areas matched-city unlock,
    so the city the app labels "Your Match" is the one the server unlocks.
    Adds `weighted_score` and `match_score` to each city dict in place.
    """
    from app.services.proximity import get_distance_hops

    cities = [c for c in cities if c.get("qolIndex")]

    # Housing situation (panel revision, Nov 2026). A household that already
    # owns a home, pays a home loan, or lives with family in a city is asking
    # where to MOVE, so that city is left out of its recommendations.
    if housing_status in HOME_STATUSES and home_city:
        cities = [c for c in cities if c.get("name") != home_city]
    home_loan = (monthly_amortization
                 if housing_status == "mortgage" and monthly_amortization else None)

    domain_map = {
        "housing": "housingScore",
        "income": "incomeScore",
        "health": "healthScore",
        "urban_development": "urbanDevScore",
        "education": "educationScore",
        "environment": "environmentScore",
        "cost_of_living": "costLivingScore",
    }

    # The profile boosts below are additive, so `weighted_score` is NOT on a
    # 0-100 scale — a family of four with three school-age children can push
    # a city past 120. It ranks fine (every city gets the same rules), but it
    # cannot be shown to a reader as "/100". `match_score` below divides it
    # by the most any city could score under THIS profile, which is a single
    # constant per request and therefore preserves the ranking exactly while
    # landing back on 0-100.
    max_attainable = 100.0
    if household_size and household_size >= 3:
        max_attainable += 100.0 * 0.15 * min(household_size / 5, 1.0)
    if school_age_children and school_age_children > 0:
        max_attainable += 100.0 * 0.1 * min(school_age_children, 3)
    if relationship_status in ("single", "partnered"):
        max_attainable += 100.0 * 0.05

    # --- Step 1: Base domain-weighted score ---
    for city in cities:
        qol = city["qolIndex"]
        if selected_domains:
            weighted = sum(
                qol.get(domain_map.get(d, "overallScore"), 50)
                for d in selected_domains
            ) / len(selected_domains)
        else:
            weighted = qol["overallScore"]

        # --- Step 2: Profile-based adjustments ---

        # Affordability (panel revision, Nov 2026): price this household's
        # rent, utilities, food and commute in pesos and weigh the verdict
        # heavily, so a city the household cannot afford drops down the list
        # however well it scores on quality of life.
        budget = estimate_budget(
            city["name"], monthly_income, household_size, workplace_city,
            cost_living_score=qol.get("costLivingScore"),
            home_loan=home_loan,
        )
        city["budget"] = budget
        if budget is not None:
            if budget["status"] == STATUS_OVER:
                shortfall_ratio = -budget["leftover"] / budget["monthlyIncome"]
                # Grows with the shortfall, so when no city is affordable the
                # list leads with the ones closest to the household's income.
                weighted -= 30 + min(60.0, shortfall_ratio * 20)
            elif budget["status"] == STATUS_TIGHT:
                excess_share = max(0.0, budget["rentShare"] - HOUSING_SHARE_LIMIT)
                weighted -= 10 + min(10.0, excess_share * 30)
        elif monthly_income and monthly_income > 0:
            # No Cost of Living score to estimate rent from: keep the old soft penalty.
            cost_score = qol.get("costLivingScore", 50)
            income_factor = max(0.0, 1.0 - (monthly_income / 125000))
            weighted -= max(0, (70 - cost_score) * 0.3) * income_factor

        # Household size → housing boost
        if household_size and household_size >= 3:
            housing_score = qol.get("housingScore", 50)
            weighted += housing_score * 0.15 * min(household_size / 5, 1.0)

        # Workplace proximity + commute tolerance
        if workplace_city and workplace_city not in ("Remote / WFH", "Outside Metro Manila"):
            hops = get_distance_hops(workplace_city, city["name"])
            if hops is not None and commute_tolerance:
                if commute_tolerance == "<30min" and hops > 1:
                    weighted -= 10
                elif commute_tolerance == "30-60min" and hops > 2:
                    weighted -= 5
                # "60+min" and "any" get no penalty

        # School-age children → education boost
        if school_age_children and school_age_children > 0:
            edu_score = qol.get("educationScore", 50)
            weighted += edu_score * 0.1 * min(school_age_children, 3)

        # Relationship status — single users get a small bias toward
        # urban-dev-rich cities (nightlife/transit); partnered users a
        # small bias toward housing-rich cities (space/affordability).
        if relationship_status == "single":
            weighted += qol.get("urbanDevScore", 50) * 0.05
        elif relationship_status == "partnered":
            weighted += qol.get("housingScore", 50) * 0.05

        city["weighted_score"] = weighted
        # Penalties can drive a weak city below zero; clamp so the reader
        # never sees a negative match.
        city["match_score"] = max(0.0, min(100.0, weighted / max_attainable * 100.0))

    # Affordability comes first: every city that fits the budget ranks above
    # every tight city, which ranks above every over-budget city. Fits and
    # Tight cities are ordered by the profile match; over-budget cities by the
    # smallest shortfall, so when nothing is affordable the list leads with
    # the city closest to the household's income. Without an income, all
    # cities share group 0 and the profile match decides.
    tier = {STATUS_FITS: 0, STATUS_TIGHT: 1, STATUS_OVER: 2}

    def sort_key(c: Dict[str, Any]):
        b = c.get("budget")
        if not b:
            return (0, 0, -c["weighted_score"])
        shortfall = -b["leftover"] if b["status"] == STATUS_OVER else 0
        return (tier[b["status"]], shortfall, -c["weighted_score"])

    return sorted(cities, key=sort_key)


class AIService:
    def __init__(self):
        self.city_service = CityService()
        self.qol_service = QoLService()
        self.feedback_service = FeedbackService()

    def _db(self):
        return get_supabase_admin()

    # --- Embeddings ---

    def _embed_text(self, text: str) -> List[float]:
        model = _get_embedder()
        return model.encode(text).tolist()

    async def generate_city_embeddings(self) -> int:
        """Generate and store embeddings for all cities. Run once after seeding."""
        cities = await self.city_service.get_cities_with_qol()
        embedder = _get_embedder()
        count = 0

        for city in cities:
            if not city.get("qolIndex"):
                continue

            indicators = await self.qol_service.get_city_indicators(city["id"])
            text = _city_to_text(city, indicators)
            embedding = embedder.encode(text).tolist()

            # Delete existing then insert fresh
            self._db().table("city_embeddings").delete().eq("city_id", city["id"]).execute()
            self._db().table("city_embeddings").insert(
                {"city_id": city["id"], "embedding": embedding}
            ).execute()
            count += 1

        return count

    # --- Insights ---

    async def generate_city_insight(self, city_id: str) -> Dict[str, Any]:
        """Generate LLaMA-powered explanation using RAG context from real indicators."""
        city = await self.city_service.get_city_with_qol(city_id)
        indicators = await self.qol_service.get_city_indicators(city_id)
        score_ranges = await self.city_service.get_score_ranges()
        comments = await self.feedback_service.list_approved_for_ai(city_id)
        context = _city_to_qualitative_text(city, indicators, score_ranges, comments)

        prompt = f"""You are a friendly local guide helping someone decide whether to live in {city['name']}, Metro Manila. Use everyday language — no jargon, no methodology talk.

Based on the qualitative profile below, write a practical take on what life is actually like in this city: what feels good, what's challenging, and who tends to thrive there. Give every listed strength and every listed trade-off its own short sentence, and mention the areas that are about average only briefly, as average.

{context}

{_style_rules(230)}"""

        content = await _ask_llama_or_notice(prompt)

        # Identify top and bottom domains for factors
        qol = city["qolIndex"]
        domain_scores = [
            ("housing", "Housing & Living", qol["housingScore"]),
            ("income", "Income & Employment", qol["incomeScore"]),
            ("health", "Health & Healthcare", qol["healthScore"]),
            ("urban_development", "Urban Development", qol["urbanDevScore"]),
            ("education", "Education", qol["educationScore"]),
            ("environment", "Environment", qol["environmentScore"]),
            ("cost_of_living", "Cost of Living", qol["costLivingScore"]),
        ]
        sorted_domains = sorted(domain_scores, key=lambda x: x[2], reverse=True)
        top = sorted_domains[0]
        bottom = sorted_domains[-1]

        return {
            "id": str(uuid.uuid4()),
            "cityId": city_id,
            "type": "explanation",
            "content": content,
            "factors": [
                {
                    "domain": top[0],
                    "indicator": f"Strong {top[1]}",
                    "impact": "positive",
                    "contribution": round(top[2] / 100, 2),
                },
                {
                    "domain": bottom[0],
                    "indicator": f"Lower {bottom[0]}",
                    "impact": "negative",
                    "contribution": round((100 - bottom[2]) / 100, 2),
                },
            ],
            "generatedAt": datetime.utcnow().isoformat(),
        }

    async def generate_domain_insight(self, city_id: str, domain: str) -> Dict[str, Any]:
        """Generate LLaMA-powered explanation for a specific domain of a specific city."""
        if domain not in VALID_DOMAINS:
            raise ValueError(f"Invalid domain: {domain}")

        meta = DOMAIN_METADATA[domain]
        city = await self.city_service.get_city_with_qol(city_id)
        indicators = await self.qol_service.get_city_indicators(city_id)
        domain_indicators = [ind for ind in indicators if ind["domain"] == domain]

        # Build indicator context
        ind_lines = []
        for ind in domain_indicators:
            ind_lines.append(f"- {ind['indicator_name']}: {ind['value']} {ind['unit']} (Source: {ind['source']})")
        ind_text = "\n".join(ind_lines) if ind_lines else "No detailed indicators available."

        qol = city["qolIndex"]
        score_ranges = await self.city_service.get_score_ranges()
        ranges_dict = (score_ranges or {}).get("ranges", {})
        band = _classify(
            float(qol.get(meta["score_field"], 0)),
            ranges_dict.get(_QOL_TO_RANGE_KEY.get(meta["score_field"])),
        )

        prompt = f"""You are a friendly local guide helping someone evaluate {city['name']} as a place to live in Metro Manila. Use everyday language — no jargon, no methodology talk.

Topic: how {city['name']} performs on {meta['label'].lower()} for daily life. The overall feel of this area is {band}.

Concrete real-world indicators (safe to quote — these are real units, not composite scores):
{ind_text}

City: {city['name']} (estimated population: {_pop_phrase(city.get('population')) or 'not available'})

Explain in 2 short paragraphs what someone living here would actually experience on {meta['label'].lower()} — the good parts, the rough parts, and what kind of person it suits. Your overall verdict must match the rating above: "very strong" or "solid" means a clear strength, "mixed" means about average for Metro Manila, and "thin" or "weak" means a clear trade-off. Say that verdict plainly in your first sentence.

{_STYLE_RULES}"""

        content = await _ask_llama_or_notice(prompt)

        return {
            "id": str(uuid.uuid4()),
            "cityId": city_id,
            "domain": domain,
            "content": content,
            "generatedAt": datetime.utcnow().isoformat(),
        }

    async def generate_domain_comparison_insight(self, city_ids: List[str], domain: str) -> Dict[str, Any]:
        """Generate LLaMA-powered comparison for a specific domain across multiple cities."""
        if domain not in VALID_DOMAINS:
            raise ValueError(f"Invalid domain: {domain}")

        meta = DOMAIN_METADATA[domain]
        cities = await self.city_service.compare_cities(city_ids)
        sorted_cities = sorted(
            cities,
            key=lambda x: x["qolIndex"].get(meta["score_field"], 0),
            reverse=True,
        )

        score_ranges = await self.city_service.get_score_ranges()
        ranges_dict = (score_ranges or {}).get("ranges", {})

        city_lines = []
        for city in sorted_cities:
            score = float(city["qolIndex"].get(meta["score_field"], 0))
            band = _classify(score, ranges_dict.get(_QOL_TO_RANGE_KEY.get(meta["score_field"])))
            indicators = await self.qol_service.get_city_indicators(city["id"])
            domain_indicators = [ind for ind in indicators if ind["domain"] == domain]
            ind_text = "\n".join(
                f"  - {ind['indicator_name']}: {ind['value']} {ind['unit']}"
                for ind in domain_indicators
            ) or "  No detailed indicators available."
            city_lines.append(
                f"{city['name']} — overall feel on {meta['label'].lower()}: {band}\n"
                f"  Estimated population: {_pop_phrase(city.get('population')) or 'not available'}\n{ind_text}"
            )

        prompt = f"""You are a friendly local guide helping someone compare Metro Manila cities on one specific aspect of daily life. Use everyday language — no jargon, no methodology talk.

Topic: {meta['label'].lower()} — how each of these cities feels on this dimension.

{chr(10).join(city_lines)}

Compare the cities in plain language: who comes out ahead, who lags, and what that means in real life for someone choosing where to settle. Reference the concrete real-world indicators above where helpful.

{_STYLE_RULES}"""

        content = await _ask_llama_or_notice(prompt, max_tokens=_MAX_TOKENS_COMPARE)

        return {
            "id": str(uuid.uuid4()),
            "cityIds": city_ids,
            "domain": domain,
            "type": "domain_comparison",
            "content": content,
            "generatedAt": datetime.utcnow().isoformat(),
        }

    async def generate_comparison_insight(self, city_ids: List[str]) -> Dict[str, Any]:
        """Generate LLaMA-powered comparison using RAG context for each city."""
        cities = await self.city_service.compare_cities(city_ids)
        sorted_cities = sorted(cities, key=lambda x: x["qolIndex"]["overallScore"], reverse=True)
        score_ranges = await self.city_service.get_score_ranges()

        city_contexts = []
        for city in sorted_cities:
            indicators = await self.qol_service.get_city_indicators(city["id"])
            comments = await self.feedback_service.list_approved_for_ai(city["id"])
            city_contexts.append(_city_to_qualitative_text(city, indicators, score_ranges, comments))

        prompt = f"""You are a friendly local guide helping someone choose where to live in Metro Manila. Use everyday language — no jargon, no methodology talk.

Compare the cities below in 2-3 short paragraphs. Lead with which one tends to win out and why, then unpack the trade-offs so the reader knows what they'd be signing up for in each. Cover every city: give each one its main strength and its main trade-off — the first one listed under Strengths and under Trade-offs in its profile.

{"=" * 40 + chr(10)}{ (chr(10) + "=" * 40 + chr(10)).join(city_contexts)}
{"=" * 40}

{_STYLE_RULES}"""

        content = await _ask_llama_or_notice(prompt, max_tokens=_MAX_TOKENS_COMPARE)

        return {
            "id": str(uuid.uuid4()),
            "cityIds": city_ids,
            "type": "comparison",
            "content": content,
            "factors": [],
            "generatedAt": datetime.utcnow().isoformat(),
        }

    async def generate_profile_comparison_insight(
        self,
        city_ids: List[str],
        selected_domains: List[str],
        household_size: Optional[int] = None,
        monthly_income: Optional[float] = None,
        workplace_city: Optional[str] = None,
        commute_tolerance: Optional[str] = None,
        school_age_children: Optional[int] = None,
        relationship_status: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Generate profile-aware comparison of recommended cities."""
        cities = await self.city_service.compare_cities(city_ids)
        sorted_cities = sorted(cities, key=lambda x: x["qolIndex"]["overallScore"], reverse=True)
        score_ranges = await self.city_service.get_score_ranges()

        city_contexts = []
        for city in sorted_cities:
            indicators = await self.qol_service.get_city_indicators(city["id"])
            comments = await self.feedback_service.list_approved_for_ai(city["id"])
            city_contexts.append(_city_to_qualitative_text(city, indicators, score_ranges, comments))

        # Build profile description
        profile_lines = _humanize_profile(
            selected_domains=selected_domains,
            household_size=household_size,
            monthly_income=monthly_income,
            workplace_city=workplace_city,
            commute_tolerance=commute_tolerance,
            school_age_children=school_age_children,
            relationship_status=relationship_status,
        )

        profile_text = chr(10).join(profile_lines) if profile_lines else "No specific profile details provided."

        prompt = f"""You are a friendly local guide helping a specific person decide between a shortlist of Metro Manila cities. Use everyday language — no jargon, no methodology talk.

Their situation:
{profile_text}

Their shortlisted cities (qualitative profiles):
{"=" * 40 + chr(10)}{ (chr(10) + "=" * 40 + chr(10)).join(city_contexts)}
{"=" * 40}

Write 2-3 short paragraphs comparing the cities specifically for THIS reader. For each city you cover, weave in at least one personal detail from their situation (income, kids, commute, workplace, household, relationship). Be honest about which one is the safer pick and where the trade-offs sting.

{_STYLE_RULES}"""

        content = await _ask_llama_or_notice(prompt, max_tokens=_MAX_TOKENS_COMPARE)

        return {
            "id": str(uuid.uuid4()),
            "cityIds": city_ids,
            "type": "profile_comparison",
            "content": content,
            "factors": [],
            "generatedAt": datetime.utcnow().isoformat(),
        }

    async def get_recommendations(
        self,
        selected_domains: List[str],
        household_size: Optional[int] = None,
        monthly_income: Optional[float] = None,
        workplace_city: Optional[str] = None,
        commute_tolerance: Optional[str] = None,
        school_age_children: Optional[int] = None,
        relationship_status: Optional[str] = None,
        housing_status: Optional[str] = None,
        home_city: Optional[str] = None,
        monthly_amortization: Optional[float] = None,
    ) -> Dict[str, Any]:
        """Get LLaMA-powered recommendations using RAG context and user profiling."""
        cities = await self.city_service.get_cities_with_qol()

        ranked = rank_cities(
            cities,
            selected_domains,
            household_size=household_size,
            monthly_income=monthly_income,
            workplace_city=workplace_city,
            commute_tolerance=commute_tolerance,
            school_age_children=school_age_children,
            relationship_status=relationship_status,
            housing_status=housing_status,
            home_city=home_city,
            monthly_amortization=monthly_amortization,
        )
        # When the top pick is affordable, over-budget cities are left off the
        # shortlist entirely (user's rule, Nov 2026): a household is shown only
        # cities it can pay for, even if that means fewer than three. When no
        # city is affordable, the list is the closest-to-affordable ones.
        top_b = ranked[0].get("budget") if ranked else None
        if top_b and top_b["status"] != STATUS_OVER:
            shortlist = [c for c in ranked
                         if not c.get("budget") or c["budget"]["status"] != STATUS_OVER]
        else:
            shortlist = ranked
        top_cities = shortlist[:5]

        score_ranges = await self.city_service.get_score_ranges()
        for c in top_cities:
            c["matchReasons"] = _match_reasons(
                c, ranked, selected_domains, score_ranges,
                workplace_city, school_age_children,
            )

        # Qualitative context for the top 3 only — the LLM should focus on the headline picks.
        top_for_prompt = top_cities[:3]
        city_profiles = []
        for c in top_for_prompt:
            indicators = await self.qol_service.get_city_indicators(c["id"])
            if c.get("budget"):
                # The 2020-census average rent would contradict the 2026
                # listing rent in the budget line; keep one rent figure.
                indicators = [i for i in indicators if i.get("indicator_name") != "Average Rent"]
            comments = await self.feedback_service.list_approved_for_ai(c["id"])
            profile = _city_to_qualitative_text(c, indicators, score_ranges, comments)
            if c.get("budget"):
                profile += "\n" + budget_prompt_line(c["name"], c["budget"])
            city_profiles.append(profile)

        # Tell the model plainly when nothing on the list is affordable, so it
        # cannot dress up an over-budget pick as a good fit.
        budgets = [c.get("budget") for c in ranked if c.get("budget")]
        affordable_count = sum(1 for b in budgets if b["status"] != STATUS_OVER)
        if budgets:
            if affordable_count == 0:
                top_b0 = ranked[0]["budget"]
                budget_situation = (
                    f"Budget situation: NONE of the {len(budgets)} cities fits this household's income "
                    "once rent, bills, food and commute are added, even with the cheapest unit "
                    f"({top_b0['unitLabel']}). The shortlist is ordered by the smallest shortfall: "
                    f"{ranked[0]['name']} is the closest, short by about PHP {-top_b0['leftover']:,} a month; "
                    f"it would need a household income of about PHP {top_b0['incomeNeeded']:,} a month. "
                    "Do NOT call any city a good fit, a good "
                    "match, or a place to put down roots, and do not list its strengths as reasons to move "
                    "there. Instead explain what would have to change (a higher household income, another "
                    "earner, or a lower-cost arrangement such as sharing a unit) and, only after that, what "
                    "the closest city offers on their priorities."
                )
            else:
                fits = sum(1 for b in budgets if b["status"] == STATUS_FITS)
                tight = affordable_count - fits
                budget_situation = (
                    f"Budget situation, once rent, bills, food and commute are added: {fits} of "
                    f"{len(budgets)} cities fit this household's budget comfortably, {tight} are tight "
                    "(within income, but rent takes more than 30% of it or less than 10% is left), and "
                    f"{len(budgets) - affordable_count} are over budget."
                )
        else:
            budget_situation = ""

        # An 8B model compares numbers unreliably (it called a cheaper city
        # "more expensive" in testing), so the comparisons are worked out here
        # and handed over as sentences it only has to repeat.
        top_b = top_for_prompt[0].get("budget") if top_for_prompt else None
        comparisons = []
        if top_b:
            for c in top_for_prompt[1:]:
                b = c.get("budget")
                if not b:
                    continue
                diff = b["total"] - top_b["total"]
                cost = (f"costs about PHP {abs(diff):,} a month MORE than {top_for_prompt[0]['name']}"
                        if diff > 0 else
                        f"costs about PHP {abs(diff):,} a month LESS than {top_for_prompt[0]['name']}"
                        if diff < 0 else f"costs about the same as {top_for_prompt[0]['name']}")
                same_unit = b["unitLabel"] == top_b["unitLabel"]
                unit_note = ("" if same_unit else
                             f" It is priced for a {b['unitLabel']} instead of a {top_b['unitLabel']}, "
                             "so the difference is partly the size of the home.")
                comparisons.append(f"- {c['name']} {cost} (verdict: {b['statusLabel']}).{unit_note}")
        if comparisons:
            budget_situation += "\nRunners-up compared with the top pick:\n" + "\n".join(comparisons)

        # Build profile description (human-readable, no internal score talk)
        prefs = _humanize_profile(
            selected_domains=selected_domains,
            household_size=household_size,
            monthly_income=monthly_income,
            workplace_city=workplace_city,
            commute_tolerance=commute_tolerance,
            school_age_children=school_age_children,
            relationship_status=relationship_status,
            housing_status=housing_status,
            home_city=home_city,
            monthly_amortization=monthly_amortization,
        )

        ranked_names = ", ".join(c["name"] for c in top_for_prompt)
        opening = (_budget_opening(top_for_prompt[0], len(ranked), workplace_city)
                   if top_for_prompt else "")
        none_fit = bool(budgets) and affordable_count == 0

        prompt = f"""You are a friendly local guide helping someone find the right city to live in Metro Manila. Use everyday language — no jargon, no methodology talk.

The reader's situation:
{chr(10).join(prefs) if prefs else "No specific preferences shared — speak to a general Metro Manila resident."}

The shortlist, ranked best fit first: {ranked_names}.
{budget_situation}

Qualitative profile of each city on the shortlist:
{"=" * 40 + chr(10)}{ (chr(10) + "=" * 40 + chr(10)).join(city_profiles)}
{"=" * 40}

The reader has ALREADY been shown this opening paragraph about money and distance:
---
{opening}
---

Continue after it. Do NOT repeat or restate any peso amount, percentage, or distance from the opening, and never contradict it.
Write about {top_for_prompt[0]["name"] if top_for_prompt else "the top pick"}, in a realistic way:
- {"Nothing on the list is affordable, so do NOT present " + top_for_prompt[0]["name"] + " as a recommendation, a good fit, a strong option, or a place to settle. Never write the word recommend, and do not suggest a smaller unit or a city with lower rent: the estimate already uses the cheapest unit and the list is already ordered from the smallest shortfall. In one short paragraph, say what it offers on their priorities only as information for when their income allows it, then name its main trade-off." if none_fit else "Name the one or two things from their priorities or situation (children, household size) that make it stronger than the runners-up."}
- Be honest about the top pick's main trade-off, and say when a runner-up would suit them better.
- Never say a runner-up is cheaper, more affordable, or less expensive unless its sentence under "Runners-up compared with the top pick" says it costs LESS. A lower rent alone does not make a city cheaper.
- Never use the words close, near, nearby, or convenient about the distance to work, for any city. Do not mention distance to work at all; the opening already covers it.
- If a city is over budget or tight, do not call it affordable, comfortable, a good deal, or a great option. For a "Tight" verdict say money will be tight; never call a leftover of less than 10% of income a cushion. Suggest a realistic option only if it follows from the figures (for example, a smaller unit or a city with lower rent on the list).
- When you compare costs, copy the "Runners-up compared with the top pick" sentences; never work out yourself which city is cheaper.
- Do not describe safety, community, peace of mind, or anything else that is not in the data above. Do not invent facts about the household (for example a growing family).
- Never suggest a smaller unit or downsizing: the estimate already prices the largest home this income allows.

{_style_rules(150)}"""

        reasoning = await _ask_llama_or_notice(prompt, max_tokens=_MAX_TOKENS_COMPARE)
        if reasoning != _UNAVAILABLE_NOTICE:
            reasoning = _drop_sentences(reasoning, _ALWAYS_BANNED)
            if none_fit:
                reasoning = _drop_sentences(reasoning, _NO_FIT_BANNED)
        if opening:
            reasoning = f"{opening}\n\n{reasoning}"

        return {
            "cities": top_cities,
            "reasoning": reasoning,
        }

    async def get_similar_cities(self, city_id: str, limit: int = 5) -> List[Dict[str, Any]]:
        """Find similar cities using all-MiniLM-L6-v2 embeddings + cosine similarity."""
        # Fetch stored embeddings
        result = self._db().table("city_embeddings").select("city_id, embedding").execute()

        if not result.data:
            # Fallback: score-based similarity if embeddings not yet generated
            target = await self.city_service.get_city_with_qol(city_id)
            cities = await self.city_service.get_cities_with_qol()
            others = [c for c in cities if c["id"] != city_id]
            return sorted(
                others,
                key=lambda x: abs(x["qolIndex"]["overallScore"] - target["qolIndex"]["overallScore"])
            )[:limit]

        # Find target embedding
        target_row = next((r for r in result.data if r["city_id"] == city_id), None)
        if not target_row:
            # Generate embedding on the fly
            target = await self.city_service.get_city_with_qol(city_id)
            indicators = await self.qol_service.get_city_indicators(city_id)
            text = _city_to_text(target, indicators)
            target_vec = np.array(self._embed_text(text))
        else:
            target_vec = np.array(target_row["embedding"])

        # Compute cosine similarity against all other cities
        scores = []
        for row in result.data:
            if row["city_id"] == city_id:
                continue
            vec = np.array(row["embedding"])
            sim = _cosine_similarity(target_vec, vec)
            scores.append((row["city_id"], sim))

        top_ids = [cid for cid, _ in sorted(scores, key=lambda x: x[1], reverse=True)[:limit]]

        # Fetch city data for the top similar cities
        cities = []
        for cid in top_ids:
            try:
                city = await self.city_service.get_city_with_qol(cid)
                cities.append(city)
            except Exception:
                continue

        return cities
