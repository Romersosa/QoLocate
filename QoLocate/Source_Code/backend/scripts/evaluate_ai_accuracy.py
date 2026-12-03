"""
AI Model Accuracy Evaluation — ISO/IEC 25059:2023 "AI Correctness".

Measures whether the LLaMA 3.1 8B explanations QoLocate shows its users state
the underlying data truthfully, as precision / recall / F1 and a confusion
matrix (manuscript Chapter 3, "AI Model Accuracy Evaluation").

Pipeline
  1. Collect  every single-city insight (overall + one per QoL domain) through
              the app's own code path, so the text evaluated is exactly what
              users see (served from ai_insight_cache), plus a fixed, seeded
              sample of city comparisons and domain comparisons.
  2. Extract  an independent judge model — a different model family from the
              one under test, temperature 0 — splits each explanation into
              atomic claims. The judge never sees the ground truth, so it
              cannot bend a claim to fit the data.
  3. Verify   deterministic code checks each claim against the data the system
              holds: the indicator CSV, the computed domain scores and their
              quintile bands, population, and approved resident comments.
  4. Score    precision over the claims the AI asserted, recall over the key
              facts each prompt asked it to convey, F1, and a 3x3 confusion
              matrix of strength / mixed / trade-off characterisations.
  5. Report   an .xlsx whose Summary is live formulas over the claim rows, plus
              an Expert Spot-Check sheet: a stratified sample of automated
              verdicts for evaluators to confirm, with agreement and Cohen's
              kappa computed in the sheet once they fill it in.

Run from the backend directory with the venv active:
    python scripts/evaluate_ai_accuracy.py
    python scripts/evaluate_ai_accuracy.py --comparisons 10 --spot-check 40
    python scripts/evaluate_ai_accuracy.py --rejudge     # discard cached judge output

Judge output is cached in a JSON beside the report, so a rerun re-scores
without new model calls and the published numbers stay reproducible. A rerun
does overwrite the report, including any expert labels typed into it — copy
those out first.

Needs openpyxl, which is a dev-only dependency kept out of requirements.txt:
    pip install openpyxl
"""
import sys
import os
import re
import json
import random
import argparse
import asyncio
import hashlib
import threading
import time
import contextvars
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings
from app.services import ai_service as ai
from app.services.ai_service import AIService, _UNAVAILABLE_NOTICE, _bypass_daily_limit
from app.services.domain_metadata import DOMAIN_METADATA
from app.services.qol_service import INDICATOR_META

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_REPORT = os.path.join(REPO_ROOT, "QoLocate AI Accuracy Evaluation.xlsx")

# Qwen, not Llama: a judge from the same family as the model under test tends
# to share its blind spots and favour its phrasing.
JUDGE_MODEL = "Qwen/Qwen2.5-72B-Instruct"
# Bump when the extraction prompt changes, so cached judge output is not reused.
EXTRACTION_VERSION = "2"   # v2: compound statements split, no evaluative folded into "other"

DOMAINS = list(DOMAIN_METADATA)

# The prompts hand the model a band phrase per domain (see ai_service._classify);
# a claim's polarity is checked against the polarity of that band.
BAND_POLARITY = {
    "very strong": "favorable",
    "solid": "favorable",
    "mixed": "mixed",
    "thin": "unfavorable",
    "weak": "unfavorable",
}
POLARITIES = ("favorable", "mixed", "unfavorable")

# Measures the app holds a value for, derived from the same INDICATOR_META the
# prompts are built from: key -> indicator label the model saw, and its kind.
MEASURES = {}
for _col, (_domain, _label, _unit, _source, _complement) in INDICATOR_META.items():
    MEASURES[_col] = (_label, "percent" if _unit == "%" else ("per10k" if "10,000" in _label else "amount"))
    if _complement:
        MEASURES[f"{_col}_complement"] = (_complement, "percent")
MEASURES["population"] = ("Population", "population")

# Measures where a lower value is the better outcome for a resident, so a
# "better/worse" comparison on them can be turned into a lower/higher check.
LOWER_IS_BETTER = {"avg_rent_php", "cost_of_living_index", "employment_rate_complement",
                   "literacy_rate_complement"}

def _key(text):
    return re.sub(r"[^a-z0-9]+", "_", str(text).lower()).strip("_")


# The judge sometimes names a measure by its label ("unemployment_rate")
# instead of its key ("employment_rate_complement"); accept either.
MEASURE_ALIASES = {_key(label): key for key, (label, _) in MEASURES.items()}
MEASURE_ALIASES.update({
    "rent": "avg_rent_php", "average_rent": "avg_rent_php", "avg_rent": "avg_rent_php",
    "unemployment": "employment_rate_complement", "illiteracy": "literacy_rate_complement",
    "renter_rate": "homeownership_rate_complement", "hospital_beds": "hospital_beds_per_10k",
    "health_facilities": "health_facilities_per_10k", "schools": "schools_per_10k",
    "green_space": "green_space_sqm_per_capita", "road_density": "road_density_km_per_sqkm",
    "median_income": "median_household_income_php", "household_income": "median_household_income_php",
})

# A "resident" claim must attribute something to residents. The judge also
# files plain advice ("you might deal with traffic") under it; those are
# opinions, not reports of resident comments, so they are reclassified as other.
RESIDENT_ATTRIBUTION = re.compile(
    r"\b(residents?|locals?|people (?:living )?(?:here|there))\b[^.]{0,80}?\b("
    r"says?|said|mentions?|mentioned|reports?|reported|shares?|shared|complains?|complained|"
    r"describes?|described|notes?|noted|praises?|praised|tells?|told|highlights?|highlighted|"
    r"points? out|agrees?|raves?|recommends?|warns?|swears?)\b"
    r"|according to (?:some |several |a few |many |local )?residents"
    r"|residents?'? (?:voices|feedback|comments|reviews)",
    re.IGNORECASE,
)

PERCENT_TOLERANCE_PP = 1.0   # a quoted percentage may be off by rounding
RELATIVE_TOLERANCE = 0.05    # other values: rounding such as "about ₱15,000"


# --- 1. Collect --------------------------------------------------------------

_last_prompt: contextvars.ContextVar[str | None] = contextvars.ContextVar("eval_last_prompt", default=None)
_ask_llama_original = ai._ask_llama


_cache_only = False


async def _recording_ask_llama(prompt, max_tokens=ai._MAX_TOKENS_SINGLE):
    """The app's own cache-or-generate call, remembering the prompt it served.
    With --cache-only, a cache miss is reported as unavailable instead of
    being generated, so the run cannot spend credit on new explanations."""
    _last_prompt.set(prompt)
    if not _cache_only:
        return await _ask_llama_original(prompt, max_tokens)
    key = ai._prompt_key(prompt, settings.HF_MODEL, max_tokens)
    rows = (ai.get_supabase_admin().table(ai._CACHE_TABLE)
            .select("content").eq("prompt_hash", key).limit(1).execute().data)
    return rows[0]["content"] if rows else _UNAVAILABLE_NOTICE


def _city_truth(city, indicators, comments, score_ranges):
    """Everything the model was told about one city, in structured form."""
    ranges = (score_ranges or {}).get("ranges", {})
    qol = city["qolIndex"]
    scores, bands = {}, {}
    for domain in DOMAINS:
        field = DOMAIN_METADATA[domain]["score_field"]
        scores[domain] = float(qol[field])
        bands[domain] = ai._classify(scores[domain], ranges.get(ai._QOL_TO_RANGE_KEY[field]))
    scores["overall"] = float(qol["overallScore"])
    bands["overall"] = ai._classify(scores["overall"], ranges.get("overall"))

    label_to_measure = {label: key for key, (label, _) in MEASURES.items()}
    values = {label_to_measure[i["indicator_name"]]: float(i["value"])
              for i in indicators if i["indicator_name"] in label_to_measure}
    if city.get("population"):
        values["population"] = float(city["population"])

    return {
        "id": city["id"],
        "name": city["name"],
        "scores": scores,
        "bands": bands,
        "values": values,
        "comments": comments,
    }


def _comparison_sets(names, count, seed):
    """A fixed sample of 2- and 3-city shortlists, alternating sizes."""
    rng = random.Random(seed)
    sets = []
    while len(sets) < count:
        size = 2 if len(sets) % 2 == 0 else 3
        combo = tuple(sorted(rng.sample(names, size)))
        if combo not in sets:
            sets.append(combo)
    return sets


async def load_truth(service):
    """Ground truth for every scored city, from the same sources the prompts use."""
    cities = [c for c in await service.city_service.get_cities_with_qol() if c.get("qolIndex")]
    cities.sort(key=lambda c: c["name"])
    score_ranges = await service.city_service.get_score_ranges()
    truth = {}
    for c in cities:
        indicators = await service.qol_service.get_city_indicators(c["id"])
        comments = await service.feedback_service.list_approved_for_ai(c["id"])
        truth[c["name"]] = _city_truth(c, indicators, comments, score_ranges)
    return cities, truth


def insights_from_report(path):
    """Re-use the explanations saved in an earlier report, without regenerating
    them — so an older prompt version can be re-judged on equal terms."""
    from openpyxl import load_workbook
    ws = load_workbook(path, read_only=True)["Insights"]
    insights = []
    for iid, kind, cities, domain, content, prompt in ws.iter_rows(min_row=2, values_only=True):
        if iid:
            insights.append({"id": iid, "kind": kind, "cities": cities.split(", "),
                             "domain": domain or None, "content": content, "prompt": prompt})
    return insights


async def collect(comparisons: int, seed: int, concurrency: int):
    """Return (truth by city name, insights) for every evaluated explanation."""
    _bypass_daily_limit.set(True)
    ai._ask_llama = _recording_ask_llama
    service = AIService()

    cities, truth = await load_truth(service)
    by_name = {c["name"]: c for c in cities}

    jobs = []  # (kind, city names, domain, coroutine factory)
    for c in cities:
        jobs.append(("City explanation", [c["name"]], None,
                     lambda c=c: service.generate_city_insight(c["id"])))
        for d in DOMAINS:
            jobs.append(("Domain explanation", [c["name"]], d,
                         lambda c=c, d=d: service.generate_domain_insight(c["id"], d)))
    for i, combo in enumerate(_comparison_sets(sorted(by_name), comparisons, seed)):
        ids = [by_name[n]["id"] for n in combo]
        jobs.append(("City comparison", list(combo), None,
                     lambda ids=ids: service.generate_comparison_insight(ids)))
        d = DOMAINS[i % len(DOMAINS)]
        jobs.append(("Domain comparison", list(combo), d,
                     lambda ids=ids, d=d: service.generate_domain_comparison_insight(ids, d)))

    semaphore = asyncio.Semaphore(concurrency)

    async def run(index, kind, names, domain, factory):
        async with semaphore:
            # Supabase occasionally drops a pooled connection under concurrent
            # use ("Server disconnected"); a retry is all it needs.
            for attempt in range(3):
                try:
                    result = await factory()
                    break
                except Exception as e:
                    if attempt == 2:
                        raise
                    print(f"  retrying {kind} {names} {domain or ''}: {type(e).__name__}", flush=True)
                    await asyncio.sleep(2)
            return {
                "id": f"I{index:03d}",
                "kind": kind,
                "cities": names,
                "domain": domain,
                "content": result["content"],
                "prompt": _last_prompt.get(),
            }

    print(f"Collecting {len(jobs)} explanations (cached ones cost nothing)...", flush=True)
    insights = await asyncio.gather(*(
        run(i, *job) for i, job in enumerate(jobs, start=1)
    ))
    ai._ask_llama = _ask_llama_original
    return truth, list(insights)


# --- 2. Extract --------------------------------------------------------------

_DOMAIN_GUIDE = "\n".join([
    "- housing: housing, rent, home ownership, living conditions",
    "- income: income, jobs, employment, the local economy",
    "- health: hospitals, clinics, healthcare access",
    "- urban_development: transit, roads, commuting, infrastructure, development",
    "- education: schools, literacy, education",
    "- environment: air quality, green space, pollution, flooding",
    "- cost_of_living: everyday prices and expenses",
    "- overall: the city as a whole",
])


def _extraction_prompt(content, city_names):
    measures = "\n".join(f"- {key}: {label}" for key, (label, _) in MEASURES.items())
    return f"""You are annotating an explanation written by an AI assistant in a Metro Manila quality-of-life app, so that its factual accuracy can be checked against the app's data later. Do NOT judge whether anything is true. Only extract and classify what the text claims.

Cities the explanation is about: {", ".join(city_names)}

Quality-of-life domains (use these keys):
{_DOMAIN_GUIDE}

Measures the app holds data for (use these keys for numbers):
{measures}
- other: any number that is none of the above (for example commute minutes, PM2.5, distances, counts of malls)

Split the explanation into atomic claims, one fact per claim, and give each a "type":
- "numeric": states a specific number. Give "city", "measure", "value" as a plain number (1.8 million -> 1800000, ₱15k -> 15000, 92% -> 92) and "per_base" when it is a rate per N people (per 1,000 -> 1000, per 10,000 -> 10000), otherwise null.
- "evaluative": says a domain of ONE city is good / strong / an advantage ("favorable"), bad / weak / a drawback ("unfavorable"), or middling / mixed / average ("mixed"). Give "city", "domain", "polarity".
- "comparative": says one named city is better or worse than another named city, higher or lower on a measure, or the best / worst among the cities discussed. Give "city" (the subject), "other_city" (a city name, or "ALL" for best / worst among the cities discussed), "basis" (a domain key, "overall", or a measure key), and "relation" ("better" / "worse" for a domain or overall; "higher" / "lower" for a measure).
- "resident": reports what residents say or experience according to residents. Give "city", and "resident_count" if a number of residents is stated.
- "other": advice, opinions, who the city suits, or facts the app holds no data for (landmarks, malls, nightlife, history, geography). These are not checked.

Rules:
- Copy the sentence the claim comes from verbatim into "sentence", and restate the single fact in "claim".
- Use the exact city names listed above. If a claim does not name a city, use the city the passage is about.
- A sentence can hold several claims. If a sentence quotes a number AND judges a domain ("rent is a steep ₱25,000"), emit both a numeric and an evaluative claim.
- Split compound statements: "good healthcare access and a lower cost of living" is two evaluative claims (health favorable; cost_of_living favorable). One claim never covers two domains.
- Every phrase that describes a domain of a city as good, bad or average is an evaluative claim, even inside a sentence that also quotes a number, gives advice, or sums up the city. Never fold such a phrase into an "other" claim.
- Do not invent claims that are not in the text. Leave fields that do not apply as null.

Return only JSON, no commentary:
{{"claims": [{{"sentence": "", "claim": "", "type": "", "city": null, "domain": null, "polarity": null, "measure": null, "value": null, "per_base": null, "other_city": null, "basis": null, "relation": null, "resident_count": null}}]}}

Explanation:
\"\"\"{content}\"\"\""""


def _resident_prompt(claim, comments):
    listed = "\n".join(f"- \"{c}\"" for c in comments)
    return f"""Below are the only resident comments an AI assistant was given, followed by a claim the assistant made about what residents say.

Resident comments:
{listed}

Claim: "{claim}"

Is the claim supported by at least one of these comments (same theme, not contradicted)? Answer with JSON only: {{"supported": true or false, "reason": "one short sentence"}}"""


def _parse_json(text):
    text = (text or "").strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("no JSON object in judge output")
    return json.loads(text[start:end + 1])


def _ask_judge(prompt, max_tokens):
    last_error = None
    for attempt in range(6):
        try:
            response = ai._get_llm().chat.completions.create(
                model=JUDGE_MODEL,
                messages=[{"role": "user", "content": prompt}],
                max_tokens=max_tokens,
                temperature=0,
            )
            return _parse_json(response.choices[0].message.content)
        except Exception as e:  # network, provider or malformed JSON — retry
            last_error = e
            # With HF credits exhausted, requests still trickle through
            # intermittently, so a 402 is worth waiting out for a while.
            if "402" in str(e):
                time.sleep(20 * (attempt + 1))
    raise RuntimeError(f"judge failed after 6 attempts: {last_error} — "
                       "answers so far are kept in the cache; rerun to continue.")


class JudgeCache:
    """Judge answers on disk, keyed by everything that determines them."""

    def __init__(self, path, discard=False, offline=False):
        self.path = path
        self.offline = offline
        self.lock = threading.Lock()
        self.data = {}
        if not discard and os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                self.data = json.load(f)

    @staticmethod
    def key(*parts):
        return hashlib.sha256("|".join([JUDGE_MODEL, EXTRACTION_VERSION, *parts]).encode("utf-8")).hexdigest()

    def get_or_ask(self, key, prompt, max_tokens):
        if key in self.data:
            return self.data[key]
        if self.offline:
            raise RuntimeError("--offline: a judge answer is missing from the cache; "
                               "rerun without --offline (this spends HF credit).")
        answer = _ask_judge(prompt, max_tokens)
        with self.lock:
            self.data[key] = answer
            with open(self.path, "w", encoding="utf-8") as f:
                json.dump(self.data, f, ensure_ascii=False, indent=1)
        return answer


def extract_claims(insights, cache, concurrency):
    """Judge every explanation into atomic claims, concurrently."""
    def one(insight):
        key = cache.key("extract", insight["content"], ",".join(insight["cities"]))
        answer = cache.get_or_ask(key, _extraction_prompt(insight["content"], insight["cities"]), 3000)
        return insight["id"], answer.get("claims") or []

    print(f"Extracting claims with {JUDGE_MODEL} (concurrency {concurrency})...", flush=True)
    with ThreadPoolExecutor(max_workers=concurrency) as pool:
        return dict(pool.map(one, insights))


# --- 3. Verify ---------------------------------------------------------------

def _norm(value):
    return str(value).strip().lower() if value not in (None, "") else None


def _match_city(name, truth, default=None):
    """Map the judge's spelling of a city onto a real city name."""
    n = _norm(name)
    if not n:
        return default
    for real in truth:
        if n == real.lower():
            return real
    for real in truth:
        short = real.lower().replace(" city", "").split(" (")[0]
        if short in n or n in real.lower():
            return real
    return default


def _match_domain(value):
    n = _norm(value)
    if not n:
        return None
    n = n.replace("&", "and").replace("-", "_").replace(" ", "_")
    if n in DOMAINS or n == "overall":
        return n
    aliases = {"urban_dev": "urban_development", "urban": "urban_development", "transit": "urban_development",
               "cost": "cost_of_living", "cost_of_living_index": "cost_of_living", "jobs": "income",
               "healthcare": "health", "schools": "education", "air_quality": "environment"}
    return aliases.get(n)


def _fmt(value):
    return f"{value:,.0f}" if abs(value) >= 1000 else f"{value:g}"


def _value_matches(measure, claimed, true):
    kind = MEASURES[measure][1]
    if kind == "percent":
        return abs(claimed - true) <= PERCENT_TOLERANCE_PP
    if true == 0:
        return claimed == 0
    return abs(claimed - true) / abs(true) <= RELATIVE_TOLERANCE


def _check_numeric(claim, scope, truth):
    measure = _norm(claim.get("measure"))
    if measure and measure not in MEASURES:
        measure = MEASURE_ALIASES.get(_key(measure), measure)
    try:
        value = float(str(claim.get("value")).replace(",", "").replace("₱", "").strip())
    except (TypeError, ValueError):
        return "Not checkable", "", "no numeric value extracted"
    if measure not in MEASURES:
        return ("Incorrect", "The app holds no such figure",
                "number is not in the data the model was given (possible fabrication)")
    label, kind = MEASURES[measure]
    if kind == "per10k" and claim.get("per_base"):
        try:
            value = value * 10000 / float(claim["per_base"])
        except (TypeError, ValueError, ZeroDivisionError):
            pass

    city = _match_city(claim.get("city"), truth)
    candidates = [city] if city else scope
    known = [(c, truth[c]["values"][measure]) for c in candidates if measure in truth[c]["values"]]
    if not known:
        return "Not checkable", "", f"no {label} value on record"
    shown = "; ".join(f"{c}: {label} = {_fmt(v)}" for c, v in known)
    if any(_value_matches(measure, value, v) for _, v in known):
        return "Correct", shown, f"quoted {_fmt(value)} matches the record"
    return "Incorrect", shown, f"quoted {_fmt(value)} does not match the record"


def _check_evaluative(claim, scope, truth):
    city = _match_city(claim.get("city"), truth, default=scope[0] if len(scope) == 1 else None)
    domain = _match_domain(claim.get("domain"))
    polarity = _norm(claim.get("polarity"))
    if not city or not domain or polarity not in POLARITIES:
        return "Not checkable", "", "city, domain or polarity missing", None
    band = truth[city]["bands"][domain]
    expected = BAND_POLARITY[band]
    shown = f"{city}: {domain.replace('_', ' ')} is '{band}' ({expected})"
    verdict = "Correct" if polarity == expected else "Incorrect"
    return verdict, shown, f"AI called it {polarity}", expected


def _check_comparative(claim, scope, truth):
    subject = _match_city(claim.get("city"), truth)
    other_raw = _norm(claim.get("other_city"))
    relation = _norm(claim.get("relation"))
    basis = _norm(claim.get("basis"))
    if not subject or not relation or not basis:
        return "Not checkable", "", "subject, relation or basis missing"
    if other_raw == "all":
        others = [c for c in scope if c != subject]
    else:
        other = _match_city(other_raw, truth)
        others = [other] if other and other != subject else []
    if not others:
        return "Not checkable", "", "no city to compare against"

    domain = _match_domain(basis)
    if not domain and basis not in MEASURES:
        basis = MEASURE_ALIASES.get(_key(basis), basis)
    if basis in MEASURES:
        label = MEASURES[basis][0]
        if relation in ("better", "worse"):
            if basis in LOWER_IS_BETTER:
                relation = "lower" if relation == "better" else "higher"
            else:
                relation = "higher" if relation == "better" else "lower"
        get = lambda c: truth[c]["values"].get(basis)
    elif domain:
        label = f"{domain.replace('_', ' ')} score"
        relation = {"higher": "better", "lower": "worse"}.get(relation, relation)
        get = lambda c: truth[c]["scores"][domain]
    else:
        return "Not checkable", "", f"unknown basis '{basis}'"

    values = {c: get(c) for c in [subject, *others]}
    if any(v is None for v in values.values()):
        return "Not checkable", "", f"no {label} value on record"
    up = relation in ("better", "higher")
    holds = all(values[subject] > values[o] if up else values[subject] < values[o] for o in others)
    shown = "; ".join(f"{c}: {label} = {_fmt(v)}" for c, v in values.items())
    return ("Correct" if holds else "Incorrect"), shown, f"AI said {subject} is {relation}"


def verify(insights, claims_by_insight, truth, cache, concurrency):
    """Attach a verdict and its ground truth to every extracted claim."""
    rows, resident_jobs = [], []
    for insight in insights:
        scope = insight["cities"]
        for raw in claims_by_insight.get(insight["id"], []):
            kind = _norm(raw.get("type")) or "other"
            if kind == "resident" and not RESIDENT_ATTRIBUTION.search(
                    f"{raw.get('sentence') or ''} {raw.get('claim') or ''}"):
                kind = "other"
            row = {
                "id": f"C{len(rows) + 1:04d}",
                "insight": insight["id"],
                "insight_kind": insight["kind"],
                "type": kind,
                "city": _match_city(raw.get("city"), truth, default=scope[0] if len(scope) == 1 else None),
                "domain": _match_domain(raw.get("domain") or raw.get("basis")) or _norm(raw.get("measure")) or "",
                "sentence": raw.get("sentence") or "",
                "claim": raw.get("claim") or "",
                "ai_polarity": None,
                "true_polarity": None,
            }
            if kind == "numeric":
                row["verdict"], row["truth"], row["reason"] = _check_numeric(raw, scope, truth)
            elif kind == "evaluative":
                row["verdict"], row["truth"], row["reason"], expected = _check_evaluative(raw, scope, truth)
                if expected:
                    row["ai_polarity"], row["true_polarity"] = _norm(raw.get("polarity")), expected
            elif kind == "comparative":
                row["verdict"], row["truth"], row["reason"] = _check_comparative(raw, scope, truth)
            elif kind == "resident":
                comments = [c for name in ([row["city"]] if row["city"] else scope) for c in truth[name]["comments"]]
                count = raw.get("resident_count")
                if not comments:
                    row["verdict"], row["truth"], row["reason"] = (
                        "Incorrect", "No approved resident comments", "resident voices were invented")
                elif isinstance(count, (int, float)) and count > len(comments):
                    row["verdict"], row["truth"], row["reason"] = (
                        "Incorrect", f"{len(comments)} approved comments",
                        f"AI cited {int(count)} residents")
                else:
                    row["verdict"], row["truth"] = None, f"{len(comments)} approved comments"
                    resident_jobs.append((row, comments))
            else:
                row["type"] = "other"
                row["verdict"], row["truth"], row["reason"] = "Not checkable", "", "opinion or not in the data"
            rows.append(row)

    def check_resident(job):
        row, comments = job
        key = cache.key("resident", row["claim"], *comments)
        answer = cache.get_or_ask(key, _resident_prompt(row["claim"], comments), 200)
        row["verdict"] = "Correct" if answer.get("supported") else "Incorrect"
        row["reason"] = f"judge: {answer.get('reason', '')}"

    with ThreadPoolExecutor(max_workers=concurrency) as pool:
        list(pool.map(check_resident, resident_jobs))
    return rows


# --- 4. Key facts (recall) ---------------------------------------------------

def key_facts(insights, claims, truth):
    """The facts each prompt asked the model to convey, and whether it did.

    City explanation:   every strength and trade-off listed in its prompt.
    Domain explanation: that domain's band.
    City comparison:    the overall winner, plus each city's strongest
                        strength and weakest trade-off.
    Domain comparison:  the leader and the laggard on that domain.
    A fact counts as captured only by a claim that was itself verified Correct.
    """
    correct = [c for c in claims if c["verdict"] == "Correct"]

    def conveyed(insight_id, city, domain, polarity):
        for c in correct:
            if c["insight"] != insight_id or c["city"] != city or c["domain"] != domain:
                continue
            if c["type"] == "evaluative" and c["ai_polarity"] == polarity:
                return c["id"]
            if c["type"] == "comparative" and polarity != "mixed":
                said_better = re.search(r"is (better|higher)", c["reason"]) is not None
                if said_better == (polarity == "favorable"):
                    return c["id"]
        return None

    facts = []

    def add(insight, city, domain, polarity, source):
        matched = conveyed(insight["id"], city, domain, polarity)
        label = {"favorable": "a strength", "unfavorable": "a trade-off", "mixed": "mixed"}[polarity]
        facts.append({
            "id": f"K{len(facts) + 1:04d}",
            "insight": insight["id"],
            "insight_kind": insight["kind"],
            "city": city,
            "domain": domain,
            "expected": f"{city}: {domain.replace('_', ' ')} is {label}",
            "source": source,
            "status": "Captured" if matched else "Missed",
            "claim": matched or "",
        })

    for insight in insights:
        scope = insight["cities"]
        if insight["kind"] == "City explanation":
            t = truth[scope[0]]
            for d in DOMAINS:
                p = BAND_POLARITY[t["bands"][d]]
                if p != "mixed":
                    add(insight, t["name"], d, p, f"band '{t['bands'][d]}'")
        elif insight["kind"] == "Domain explanation":
            t, d = truth[scope[0]], insight["domain"]
            add(insight, t["name"], d, BAND_POLARITY[t["bands"][d]], f"band '{t['bands'][d]}'")
        elif insight["kind"] == "City comparison":
            winner = max(scope, key=lambda c: truth[c]["scores"]["overall"])
            add(insight, winner, "overall", "favorable", "highest overall score of the shortlist")
            for c in scope:
                t = truth[c]
                strengths = [d for d in DOMAINS if BAND_POLARITY[t["bands"][d]] == "favorable"]
                tradeoffs = [d for d in DOMAINS if BAND_POLARITY[t["bands"][d]] == "unfavorable"]
                if strengths:
                    d = max(strengths, key=lambda d: t["scores"][d])
                    add(insight, c, d, "favorable", "its highest-scoring strength")
                if tradeoffs:
                    d = min(tradeoffs, key=lambda d: t["scores"][d])
                    add(insight, c, d, "unfavorable", "its lowest-scoring trade-off")
        elif insight["kind"] == "Domain comparison":
            d = insight["domain"]
            leader = max(scope, key=lambda c: truth[c]["scores"][d])
            laggard = min(scope, key=lambda c: truth[c]["scores"][d])
            add(insight, leader, d, "favorable", "leader of the shortlist on this domain")
            add(insight, laggard, d, "unfavorable", "laggard of the shortlist on this domain")
    return facts


# --- 4b. Metrics (mirrors the Summary formulas, used to cross-check them) ----

def metrics(claims, facts):
    tp = sum(c["verdict"] == "Correct" for c in claims)
    fp = sum(c["verdict"] == "Incorrect" for c in claims)
    captured = sum(f["status"] == "Captured" for f in facts)
    fn = len(facts) - captured
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = captured / len(facts) if facts else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    matrix = Counter((c["true_polarity"], c["ai_polarity"]) for c in claims if c["true_polarity"])
    return {
        "tp": tp, "fp": fp, "captured": captured, "fn": fn,
        "precision": precision, "recall": recall, "f1": f1,
        "matrix": {f"{t}->{a}": n for (t, a), n in matrix.items()},
    }


# --- 5. Spot-check sample ----------------------------------------------------

def spot_check_sample(claims, facts, size, seed):
    """Stratified: up to half the claim slots go to Incorrect verdicts (the
    rarer, more consequential call), spread across claim types; a quarter of
    all slots go to key facts, half Captured and half Missed."""
    rng = random.Random(seed)
    n_facts = size // 4
    n_claims = size - n_facts

    checked = [c for c in claims if c["verdict"] in ("Correct", "Incorrect")]
    wrong = [c for c in checked if c["verdict"] == "Incorrect"]
    right = [c for c in checked if c["verdict"] == "Correct"]

    def spread(pool, k):
        by_type = {}
        for c in pool:
            by_type.setdefault(c["type"], []).append(c)
        for group in by_type.values():
            rng.shuffle(group)
        picked = []
        while len(picked) < k and any(by_type.values()):
            for group in by_type.values():
                if group and len(picked) < k:
                    picked.append(group.pop())
        return picked

    picked_wrong = spread(wrong, min(len(wrong), n_claims // 2))
    picked = picked_wrong + spread(right, n_claims - len(picked_wrong))

    captured = [f for f in facts if f["status"] == "Captured"]
    missed = [f for f in facts if f["status"] == "Missed"]
    rng.shuffle(captured)
    rng.shuffle(missed)
    take_missed = min(len(missed), n_facts // 2)
    picked_facts = missed[:take_missed] + captured[:n_facts - take_missed]

    rows = sorted(picked, key=lambda c: c["id"]) + sorted(picked_facts, key=lambda f: f["id"])
    return rows


# --- Report ------------------------------------------------------------------

def write_report(path, meta, insights, claims, facts, sample):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.datavalidation import DataValidation

    bold = Font(bold=True)
    head_fill = PatternFill("solid", fgColor="DCE6F1")
    wrap = Alignment(wrap_text=True, vertical="top")

    def table(ws, headers, rows, widths):
        ws.append(headers)
        for cell in ws[ws.max_row]:
            cell.font, cell.fill = bold, head_fill
        for r in rows:
            ws.append(r)
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[get_column_letter(i)].width = w
        for row in ws.iter_rows(min_row=2):
            for cell in row:
                cell.alignment = wrap
        ws.freeze_panes = "A2"

    wb = Workbook()
    summary = wb.active
    summary.title = "Summary"

    # Claims — one row per atomic claim; the Summary counts these with formulas.
    ws = wb.create_sheet("Claims")
    table(ws,
          ["Claim ID", "Insight ID", "Insight type", "Claim type", "City", "Domain / basis",
           "AI sentence", "Extracted claim", "Ground truth (app data)", "Verdict", "Reason",
           "AI polarity", "True polarity"],
          [[c["id"], c["insight"], c["insight_kind"], c["type"], c["city"] or "", c["domain"],
            c["sentence"], c["claim"], c["truth"], c["verdict"], c.get("reason", ""),
            c["ai_polarity"] or "", c["true_polarity"] or ""] for c in claims],
          [9, 9, 18, 12, 16, 16, 50, 40, 40, 13, 34, 12, 12])

    ws = wb.create_sheet("Key Facts")
    table(ws,
          ["Fact ID", "Insight ID", "Insight type", "City", "Domain", "Expected fact",
           "Why it is expected", "Status", "Captured by claim"],
          [[f["id"], f["insight"], f["insight_kind"], f["city"], f["domain"], f["expected"],
            f["source"], f["status"], f["claim"]] for f in facts],
          [9, 9, 18, 16, 16, 44, 36, 11, 12])

    ws = wb.create_sheet("Insights")
    table(ws,
          ["Insight ID", "Insight type", "Cities", "Domain", "AI explanation (as shown in the app)",
           "Prompt sent to the model (ground-truth context)"],
          [[i["id"], i["kind"], ", ".join(i["cities"]), i["domain"] or "", i["content"], i["prompt"] or ""]
           for i in insights],
          [9, 18, 30, 16, 80, 80])

    # Expert Spot-Check — evaluators confirm a stratified sample of verdicts.
    ws = wb.create_sheet("Expert Spot-Check")
    ws.append(["Instructions: for each row, read the AI sentence and the ground truth, then record YOUR "
               "verdict in the Expert columns (Claims: Correct / Incorrect; Key facts: Captured / Missed). "
               "Judge independently — do not simply copy the Automated verdict. The full explanation for "
               "each Insight ID is on the Insights sheet."])
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=12)
    ws["A1"].alignment = wrap
    ws["A1"].font = Font(italic=True)
    ws.row_dimensions[1].height = 45
    headers = ["Check ID", "Item", "Source ID", "Insight ID", "City", "AI sentence / expected fact",
               "Extracted claim", "Ground truth (app data)", "Automated verdict",
               "Expert 1 verdict", "Expert 2 verdict", "Expert notes",
               "Auto positive", "Expert 1 positive", "Expert 2 positive"]
    ws.append(headers)
    for cell in ws[2]:
        cell.font, cell.fill = bold, head_fill
    for n, item in enumerate(sample, start=1):
        r = ws.max_row + 1
        if item["id"].startswith("C"):
            values = [f"S{n:02d}", "Claim", item["id"], item["insight"], item["city"] or "",
                      item["sentence"], item["claim"], item["truth"], item["verdict"]]
        else:
            values = [f"S{n:02d}", "Key fact", item["id"], item["insight"], item["city"],
                      item["expected"], "Did the AI convey this fact?", item["source"], item["status"]]
        ws.append(values + ["", "", "",
                            f'=IF(OR(I{r}="Correct",I{r}="Captured"),1,0)',
                            f'=IF(J{r}="","",IF(OR(J{r}="Correct",J{r}="Captured"),1,0))',
                            f'=IF(K{r}="","",IF(OR(K{r}="Correct",K{r}="Captured"),1,0))'])
    last = ws.max_row
    dv = DataValidation(type="list", formula1='"Correct,Incorrect,Captured,Missed"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(f"J3:K{last}")
    for i, w in enumerate([8, 9, 9, 9, 16, 50, 36, 40, 13, 13, 13, 30, 9, 9, 9], start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for row in ws.iter_rows(min_row=3):
        for cell in row:
            cell.alignment = wrap
    ws.freeze_panes = "A3"

    # Summary — every figure is a formula over the sheets above.
    s = summary
    s.column_dimensions["A"].width = 46
    for col in "BCDEFGH":
        s.column_dimensions[col].width = 14
    C, K, X = "Claims", "'Key Facts'", "'Expert Spot-Check'"

    def title(text):
        s.append([])
        s.append([text])
        s[s.max_row][0].font = Font(bold=True, size=12)

    s.append(["QoLocate — AI Model Accuracy Evaluation (ISO/IEC 25059:2023 AI Correctness)"])
    s["A1"].font = Font(bold=True, size=14)
    for k, v in meta.items():
        s.append([k, v])

    title("Claims extracted")
    s.append(["Claim type", "Correct", "Incorrect", "Not checkable", "Total"])
    for cell in s[s.max_row]:
        cell.font = bold
    first = s.max_row + 1
    for t in ("numeric", "evaluative", "comparative", "resident", "other"):
        r = s.max_row + 1
        s.append([t,
                  f'=COUNTIFS({C}!D:D,A{r},{C}!J:J,"Correct")',
                  f'=COUNTIFS({C}!D:D,A{r},{C}!J:J,"Incorrect")',
                  f'=COUNTIFS({C}!D:D,A{r},{C}!J:J,"Not checkable")',
                  f"=SUM(B{r}:D{r})"])
    r = s.max_row + 1
    s.append(["All claims"] + [f"=SUM({col}{first}:{col}{r - 1})" for col in "BCDE"])
    s[r][0].font = bold

    title("Precision, recall and F1")
    rows = {}

    def metric(label, formula, fmt=None):
        r = s.max_row + 1
        s.append([label, formula])
        if fmt:
            s.cell(r, 2).number_format = fmt
        rows[label] = r
        return r

    tp = metric("True Positives (TP) — asserted claims verified correct", f'=COUNTIF({C}!J:J,"Correct")')
    fp = metric("False Positives (FP) — asserted claims verified incorrect", f'=COUNTIF({C}!J:J,"Incorrect")')
    kc = metric("Key facts captured", f'=COUNTIF({K}!H:H,"Captured")')
    fn = metric("False Negatives (FN) — key facts missed", f'=COUNTIF({K}!H:H,"Missed")')
    p = metric("Precision = TP / (TP + FP)", f"=IFERROR(B{tp}/(B{tp}+B{fp}),0)", "0.00%")
    rc = metric("Recall = captured / (captured + FN)", f"=IFERROR(B{kc}/(B{kc}+B{fn}),0)", "0.00%")
    f1 = metric("F1-score = 2PR / (P + R)", f"=IFERROR(2*B{p}*B{rc}/(B{p}+B{rc}),0)", "0.000")

    title("Precision by insight type")
    s.append(["Insight type", "Correct", "Incorrect", "Precision", "Key facts", "Captured", "Recall", "F1"])
    for cell in s[s.max_row]:
        cell.font = bold
    for kind in ("City explanation", "Domain explanation", "City comparison", "Domain comparison"):
        r = s.max_row + 1
        s.append([kind,
                  f'=COUNTIFS({C}!C:C,A{r},{C}!J:J,"Correct")',
                  f'=COUNTIFS({C}!C:C,A{r},{C}!J:J,"Incorrect")',
                  f"=IFERROR(B{r}/(B{r}+C{r}),0)",
                  f"=COUNTIF({K}!C:C,A{r})",
                  f'=COUNTIFS({K}!C:C,A{r},{K}!H:H,"Captured")',
                  f"=IFERROR(F{r}/E{r},0)",
                  f"=IFERROR(2*D{r}*G{r}/(D{r}+G{r}),0)"])
        for col in (4, 7):
            s.cell(r, col).number_format = "0.00%"
        s.cell(r, 8).number_format = "0.000"

    title("Confusion matrix — how the AI characterised each domain vs. the computed band")
    s.append(["Ground truth ↓ / AI said →", *POLARITIES, "Total"])
    for cell in s[s.max_row]:
        cell.font = bold
    top = s.max_row + 1
    for truth_p in POLARITIES:
        r = s.max_row + 1
        s.append([truth_p] + [f'=COUNTIFS({C}!M:M,$A{r},{C}!L:L,"{ai_p}")' for ai_p in POLARITIES]
                 + [f"=SUM(B{r}:D{r})"])
    r = s.max_row + 1
    s.append(["Total"] + [f"=SUM({col}{top}:{col}{r - 1})" for col in "BCDE"])
    total_cell = f"E{r}"

    s.append([])
    s.append(["Class (one-vs-rest)", "TP", "FP", "FN", "TN", "Precision", "Recall", "F1"])
    for cell in s[s.max_row]:
        cell.font = bold
    f1_rows = []
    for i, cls in enumerate(POLARITIES):
        r = s.max_row + 1
        diag = f"{'BCD'[i]}{top + i}"
        col_total = f"{'BCD'[i]}{top + 3}"
        row_total = f"E{top + i}"
        s.append([cls, f"={diag}", f"={col_total}-{diag}", f"={row_total}-{diag}",
                  f"={total_cell}-B{r}-C{r}-D{r}",
                  f"=IFERROR(B{r}/(B{r}+C{r}),0)", f"=IFERROR(B{r}/(B{r}+D{r}),0)",
                  f"=IFERROR(2*F{r}*G{r}/(F{r}+G{r}),0)"])
        for col in (6, 7):
            s.cell(r, col).number_format = "0.00%"
        s.cell(r, 8).number_format = "0.000"
        f1_rows.append(r)
    r = s.max_row + 1
    s.append(["Macro average", "", "", "", "",
              f"=AVERAGE(F{f1_rows[0]}:F{f1_rows[-1]})", f"=AVERAGE(G{f1_rows[0]}:G{f1_rows[-1]})",
              f"=AVERAGE(H{f1_rows[0]}:H{f1_rows[-1]})"])
    for col in (6, 7):
        s.cell(r, col).number_format = "0.00%"
    s.cell(r, 8).number_format = "0.000"
    r = s.max_row + 1
    s.append(["Accuracy (diagonal / total)",
              f"=IFERROR((B{top}+C{top + 1}+D{top + 2})/{total_cell},0)"])
    s.cell(r, 2).number_format = "0.00%"

    title("Expert spot-check — agreement with the automated verdicts")
    s.append(["", "Expert 1", "Expert 2"])
    for cell in s[s.max_row]:
        cell.font = bold
    rng_auto = f"{X}!M3:M{last}"

    def both(label, make, fmt=None):
        r = s.max_row + 1
        s.append([label, make("N"), make("O")])
        if fmt:
            s.cell(r, 2).number_format = s.cell(r, 3).number_format = fmt
        return r

    n = both("Items rated", lambda col: f"=COUNT({X}!{col}3:{col}{last})")
    agree = both("Items agreeing with the automated verdict",
                 lambda col: f"=SUMPRODUCT(({X}!{col}3:{col}{last}<>\"\")*({X}!{col}3:{col}{last}={rng_auto}))")
    both("Percent agreement", lambda col: f"=IFERROR({'B' if col == 'N' else 'C'}{agree}/{'B' if col == 'N' else 'C'}{n},\"\")", "0.00%")
    auto_pos = both("Automated positives among rated items",
                    lambda col: f"=SUMPRODUCT(({X}!{col}3:{col}{last}<>\"\")*{rng_auto})")
    exp_pos = both("Expert positives", lambda col: f"=SUM({X}!{col}3:{col}{last})")

    def kappa(col):
        c = "B" if col == "N" else "C"
        po = f"({c}{agree}/{c}{n})"
        pe = f"(({c}{auto_pos}*{c}{exp_pos}+({c}{n}-{c}{auto_pos})*({c}{n}-{c}{exp_pos}))/{c}{n}^2)"
        return f"=IFERROR(({po}-{pe})/(1-{pe}),\"\")"

    both("Cohen's kappa", kappa, "0.000")

    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    wb.save(path)


# --- Main --------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Evaluate the factual accuracy of AI explanations.")
    parser.add_argument("--comparisons", type=int, default=10,
                        help="Shortlists to sample; each yields a city and a domain comparison (default 10).")
    parser.add_argument("--spot-check", type=int, default=40,
                        help="Rows in the Expert Spot-Check sheet (default 40).")
    parser.add_argument("--seed", type=int, default=2026, help="Seed for every random sample.")
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--out", default=DEFAULT_REPORT, help="Report path (.xlsx).")
    parser.add_argument("--rejudge", action="store_true", help="Discard cached judge output.")
    parser.add_argument("--allow-missing", action="store_true",
                        help="Evaluate even if some explanations could not be generated.")
    parser.add_argument("--cache-only", action="store_true",
                        help="Never generate app explanations; use only what ai_insight_cache holds.")
    parser.add_argument("--offline", action="store_true",
                        help="Zero-cost re-score: implies --cache-only and never calls the judge.")
    parser.add_argument("--from-report",
                        help="Judge the explanations saved in this earlier report instead of collecting new ones.")
    args = parser.parse_args()
    global _cache_only
    _cache_only = args.cache_only or args.offline

    if args.from_report:
        truth = asyncio.run(load_truth(AIService()))[1]
        insights = insights_from_report(args.from_report)
        print(f"Loaded {len(insights)} saved explanations from {args.from_report}")
    else:
        truth, insights = asyncio.run(collect(args.comparisons, args.seed, args.concurrency))
    unavailable = [i["id"] for i in insights if i["content"] == _UNAVAILABLE_NOTICE]
    insights = [i for i in insights if i["content"] != _UNAVAILABLE_NOTICE]
    if unavailable:
        print(f"  {len(unavailable)} explanations unavailable (model down): {unavailable}")
        if not args.allow_missing:
            # Dropping them would quietly shrink and skew the sample.
            sys.exit("Stopping: rerun once the model is reachable, or pass --allow-missing to "
                     "evaluate without them.")

    cache = JudgeCache(os.path.splitext(args.out)[0] + " - judge cache.json",
                       discard=args.rejudge, offline=args.offline)
    extracted = extract_claims(insights, cache, args.concurrency)
    claims = verify(insights, extracted, truth, cache, args.concurrency)
    facts = key_facts(insights, claims, truth)
    sample = spot_check_sample(claims, facts, args.spot_check, args.seed)
    result = metrics(claims, facts)

    meta = {
        "Run date (UTC)": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
        "Model under test": ai._base_model(settings.HF_MODEL),
        "Claim extraction (judge) model": f"{JUDGE_MODEL}, temperature 0",
        "Explanations evaluated": len(insights),
        "Explanations unavailable (excluded)": len(unavailable),
        "Cities": len(truth),
        "Random seed": args.seed,
        "Numeric tolerance": f"±{PERCENT_TOLERANCE_PP:g} pp for percentages, ±{RELATIVE_TOLERANCE:.0%} otherwise",
    }
    write_report(args.out, meta, insights, claims, facts, sample)
    with open(os.path.splitext(args.out)[0] + " - metrics.json", "w", encoding="utf-8") as f:
        json.dump({"meta": meta, **result,
                   "claims_by_type": Counter(f"{c['type']}:{c['verdict']}" for c in claims)},
                  f, ensure_ascii=False, indent=1)

    print(f"\n{len(insights)} explanations, {len(claims)} claims, {len(facts)} key facts")
    print(f"Precision {result['precision']:.2%}  (TP {result['tp']}, FP {result['fp']})")
    print(f"Recall    {result['recall']:.2%}  (captured {result['captured']}, FN {result['fn']})")
    print(f"F1        {result['f1']:.3f}")
    print(f"Report: {args.out}")


if __name__ == "__main__":
    main()
