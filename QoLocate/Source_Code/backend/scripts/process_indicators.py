"""
RETIRED — DO NOT RUN AGAINST THE DATABASE. See the guard in `main()`.

This script implements a superseded scoring methodology. It is kept only as an
audit trail for the manuscript; `scripts/seed_cities.py` is the canonical
pipeline. Running this overwrote every row in `qol_scores` at least once, and
the damage was not obvious because the scores it writes look plausible:

  1. It carries its OWN weight table (Health 20%, Urban Dev 10%) which
     contradicts app.core.scoring (Health 15%, Urban Dev 15%). The overall
     scores it wrote therefore disagreed with the SHAP decomposition that
     explains them by up to 1.6 points, in both directions.
  2. Plain min-max normalization assigns exactly 0 to the minimum city in every
     domain, so it produced "Income 0" for Navotas, "Environment 0" for Manila,
     "Urban Development 0" for Muntinlupa and "Cost of Living 0" for Makati.
  3. `urban_dev_score` is nothing but normalized road density, which ranks
     Manila best-in-NCR (100) and Muntinlupa worst (0) for urban development.
  4. The scores it derives are not the ones described by
     `app/services/domain_metadata.py` or the mobile domain descriptions, so
     the app displayed a formula that did not produce the number beside it.
  5. Despite the docstring below, it never wrote `city_indicators` at all.

If this methodology is ever revived, reconcile all five points first and update
app.core.scoring, domain_metadata.py and the mobile DOMAIN_DESCRIPTIONS to match.

--- original docstring ---
Data pipeline: reads metro_manila_indicators.csv, computes normalized QoL scores,
and updates Supabase qol_scores + city_indicators tables.

Scoring methodology:
  - Each raw indicator is normalized to 0-100 using min-max normalization
  - Domain score = weighted average of its normalized indicators
  - Overall score = weighted average of all domain scores

Domain weights (must sum to 1.0):
  Housing:           15%
  Income:            20%
  Health:            20%
  Urban Development: 10%
  Education:         15%
  Environment:       10%
  Cost of Living:    10%
"""
import sys
import os
import csv

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.supabase import get_supabase_admin

# Set only by a human who has read the banner above and accepts that this
# rewrites all 17 cities' scores with a non-canonical methodology.
ALLOW_SCORE_OVERWRITE = False

DATA_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                         "data", "indicators", "metro_manila_indicators.csv")

DOMAIN_WEIGHTS = {
    "housing":           0.15,
    "income":            0.20,
    "health":            0.20,
    "urban_development": 0.10,
    "education":         0.15,
    "environment":       0.10,
    "cost_of_living":    0.10,
}


def load_csv(path: str) -> list[dict]:
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(row for row in f if not row.startswith("#"))
        for row in reader:
            rows.append({k: v for k, v in row.items()})
    return rows


def normalize(values: list[float], invert: bool = False) -> list[float]:
    """Min-max normalize a list of values to 0-100. Invert if higher raw = worse."""
    min_v, max_v = min(values), max(values)
    if max_v == min_v:
        return [50.0] * len(values)
    result = [(v - min_v) / (max_v - min_v) * 100 for v in values]
    if invert:
        result = [100 - v for v in result]
    return result


def compute_scores(rows: list[dict]) -> list[dict]:
    """Compute normalized domain and overall scores for all cities."""
    def col(name: str, invert: bool = False) -> list[float]:
        raw = [float(r[name]) for r in rows]
        return normalize(raw, invert=invert)

    # --- Normalize all indicators ---
    homeownership    = col("homeownership_rate")
    rent_afford      = col("avg_rent_php", invert=True)       # lower rent = more affordable
    income           = col("median_household_income_php")
    employment       = col("employment_rate")
    hosp_beds        = col("hospital_beds_per_10k")
    health_fac       = col("health_facilities_per_10k")
    literacy         = col("literacy_rate")
    schools          = col("schools_per_10k")
    green_space      = col("green_space_sqm_per_capita")
    air_quality      = col("air_quality_index")
    cost_living      = col("cost_of_living_index", invert=True)  # lower cost = better
    road_density     = col("road_density_km_per_sqkm")

    results = []
    for i, row in enumerate(rows):
        housing_score    = round(homeownership[i] * 0.5 + rent_afford[i] * 0.5, 1)
        income_score     = round(income[i] * 0.6 + employment[i] * 0.4, 1)
        health_score     = round(hosp_beds[i] * 0.5 + health_fac[i] * 0.5, 1)
        urban_dev_score  = round(road_density[i], 1)
        education_score  = round(literacy[i] * 0.5 + schools[i] * 0.5, 1)
        env_score        = round(green_space[i] * 0.5 + air_quality[i] * 0.5, 1)
        cost_liv_score   = round(cost_living[i], 1)

        overall_score = round(
            housing_score    * DOMAIN_WEIGHTS["housing"] +
            income_score     * DOMAIN_WEIGHTS["income"] +
            health_score     * DOMAIN_WEIGHTS["health"] +
            urban_dev_score  * DOMAIN_WEIGHTS["urban_development"] +
            education_score  * DOMAIN_WEIGHTS["education"] +
            env_score        * DOMAIN_WEIGHTS["environment"] +
            cost_liv_score   * DOMAIN_WEIGHTS["cost_of_living"],
            1
        )

        results.append({
            "city_name":        row["city_name"],
            "overall_score":    overall_score,
            "housing_score":    housing_score,
            "income_score":     income_score,
            "health_score":     health_score,
            "urban_dev_score":  urban_dev_score,
            "education_score":  education_score,
            "environment_score": env_score,
            "cost_living_score": cost_liv_score,
            "year":             2024,
            # Raw indicators for RAG context
            "indicators": {
                "homeownership_rate":           row["homeownership_rate"],
                "avg_rent_php":                 row["avg_rent_php"],
                "median_household_income_php":  row["median_household_income_php"],
                "employment_rate":              row["employment_rate"],
                "hospital_beds_per_10k":        row["hospital_beds_per_10k"],
                "health_facilities_per_10k":    row["health_facilities_per_10k"],
                "literacy_rate":                row["literacy_rate"],
                "schools_per_10k":              row["schools_per_10k"],
                "green_space_sqm_per_capita":   row["green_space_sqm_per_capita"],
                "air_quality_index":            row["air_quality_index"],
                "cost_of_living_index":         row["cost_of_living_index"],
                "road_density_km_per_sqkm":     row["road_density_km_per_sqkm"],
            }
        })

    return results


def update_supabase(scores: list[dict]):
    db = get_supabase_admin()

    # Fetch city IDs
    cities = db.table("cities").select("id, name").execute().data
    city_map = {c["name"]: c["id"] for c in cities}

    updated = 0
    skipped = 0

    for s in scores:
        city_id = city_map.get(s["city_name"])
        if not city_id:
            print(f"  WARNING: city '{s['city_name']}' not found in Supabase — skipping")
            skipped += 1
            continue

        # Update qol_scores
        db.table("qol_scores").update({
            "overall_score":     s["overall_score"],
            "housing_score":     s["housing_score"],
            "income_score":      s["income_score"],
            "health_score":      s["health_score"],
            "urban_dev_score":   s["urban_dev_score"],
            "education_score":   s["education_score"],
            "environment_score": s["environment_score"],
            "cost_living_score": s["cost_living_score"],
            "year":              s["year"],
        }).eq("city_id", city_id).execute()

        updated += 1

    return updated, skipped


def print_summary(scores: list[dict]):
    print(f"\n{'City':<20} {'Overall':>8} {'Housing':>8} {'Income':>8} {'Health':>8} {'Urban':>8} {'Edu':>8} {'Env':>8} {'Cost':>8}")
    print("-" * 92)
    for s in sorted(scores, key=lambda x: x["overall_score"], reverse=True):
        print(f"{s['city_name']:<20} {s['overall_score']:>8} {s['housing_score']:>8} "
              f"{s['income_score']:>8} {s['health_score']:>8} {s['urban_dev_score']:>8} "
              f"{s['education_score']:>8} {s['environment_score']:>8} {s['cost_living_score']:>8}")


def main():
    if not ALLOW_SCORE_OVERWRITE:
        raise RuntimeError(
            "process_indicators.py is retired and refuses to write qol_scores. "
            "It uses a superseded methodology (Health 20% / Urban Dev 10%) that "
            "contradicts app.core.scoring, and min-max normalization that emits "
            "0 scores for the lowest city in every domain. Use "
            "scripts/seed_cities.py — the canonical pipeline. To override "
            "deliberately, read the banner at the top of this file and set "
            "ALLOW_SCORE_OVERWRITE = True."
        )

    print(f"Reading indicators from: {DATA_FILE}")
    rows = load_csv(DATA_FILE)
    print(f"  Loaded {len(rows)} cities.")

    print("\nComputing QoL scores...")
    scores = compute_scores(rows)
    print_summary(scores)

    print("\nUpdating Supabase qol_scores...")
    updated, skipped = update_supabase(scores)
    print(f"  Updated: {updated} cities | Skipped: {skipped} cities")
    print("\nDone. Re-run generate_embeddings.py to refresh city embeddings.")


if __name__ == "__main__":
    main()
