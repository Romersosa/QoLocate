"""Canonical QoL scoring constants.

Single source of truth for the domain weights. Everything that computes or
explains an overall score imports from here — the seed script, the SHAP
explainer, and the admin service — so the number the app displays, the number
SHAP decomposes, and the number the manuscript cites can never drift apart.

They did drift once: `scripts/process_indicators.py` carried its own weight
table (Health 20%, Urban Dev 10%) and, being wired to an admin panel button,
overwrote every score in `qol_scores` with a composite the rest of the codebase
did not describe. SHAP then disagreed with the displayed overall by up to 1.6
points, in both directions. Hence this module: define the weights once.

Weights follow the OECD (2008) linear aggregation approach for composite
indicators, with the domain shares approved for the QoLocate methodology:

    Housing 15% · Income 20% · Health 15% · Urban Development 15%
    Education 15% · Environment 10% · Cost of Living 10%

Reference: Nardo, M. et al. (2008). Handbook on Constructing Composite
Indicators: Methodology and User Guide. OECD Publishing.
https://doi.org/10.1787/9789264043466-en
"""

# Keyed by the `*_score` column stem in `qol_scores`.
DOMAIN_WEIGHTS: dict[str, float] = {
    "housing":     0.15,
    "income":      0.20,
    "health":      0.15,
    "urban_dev":   0.15,
    "education":   0.15,
    "environment": 0.10,
    "cost_living": 0.10,
}

# Fixed order — SHAP feature vectors and the background matrix depend on it.
DOMAIN_ORDER: tuple[str, ...] = (
    "housing", "income", "health", "urban_dev",
    "education", "environment", "cost_living",
)

DOMAIN_COLUMNS: tuple[str, ...] = tuple(f"{d}_score" for d in DOMAIN_ORDER)

assert abs(sum(DOMAIN_WEIGHTS.values()) - 1.0) < 1e-9, "domain weights must sum to 1.0"
assert set(DOMAIN_WEIGHTS) == set(DOMAIN_ORDER), "DOMAIN_ORDER must cover every weight"


def compute_overall(scores: dict) -> float:
    """Weighted mean of the seven domain scores, rounded to 1 decimal.

    Accepts either bare domain keys (`housing`) or `qol_scores` column names
    (`housing_score`), so it works on a seed tuple and on a DB row alike.
    """
    total = 0.0
    for domain, weight in DOMAIN_WEIGHTS.items():
        if domain in scores:
            value = scores[domain]
        elif f"{domain}_score" in scores:
            value = scores[f"{domain}_score"]
        else:
            raise KeyError(f"missing domain score: {domain}")
        total += float(value) * weight
    return round(total, 1)
