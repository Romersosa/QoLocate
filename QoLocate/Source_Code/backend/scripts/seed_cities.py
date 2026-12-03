"""
Seed script: populates `cities` and `qol_scores` tables in Supabase.

THIS IS THE CANONICAL QoL SCORING PIPELINE. It is the only script permitted to
write `qol_scores`. `process_indicators.py` and `fetch_real_data.py` implement
older, incompatible methodologies and are now guarded against running — see the
warning banners in those files before reviving either.

Run from the backend directory with the venv active:
    python scripts/seed_cities.py

QoL scores are derived from real Philippine government data:
  - PSA 2020 Census of Population and Housing
  - PSA 2024 City-Level Poverty Estimates / Small Area Estimates (housing)
  - BLGF LGU Statement of Receipts and Expenditures FY 2025 (income)
  - PSA 2025 FLEMMS literacy rates (education)
  - MMDA flood-risk barangay counts (environment)
  - DENR-EMB / Open-Meteo PM2.5 averages 2025 (environment)
  - DENR green space estimates (environment)
  - Numbeo cost-of-living data 2024-2026 (cost of living)
  - DOH Health Facilities Database 2025 (health)

Scoring method: each raw indicator is normalized to 0-100.
Overall = weighted mean: Housing 15%, Income 20%, Health 15%,
          Urban Dev 15%, Education 15%, Environment 10%, Cost Living 10%

Set FORCE_UPDATE = True to delete and re-seed existing qol_scores rows.
"""
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.supabase import get_supabase_admin
from app.core.scoring import DOMAIN_WEIGHTS as WEIGHTS, compute_overall

# Set True to overwrite existing qol_scores rows
FORCE_UPDATE = True

CITIES = [
    {"name": "Makati",      "region": "Metro Manila", "latitude": 14.5547, "longitude": 121.0244, "population": 582602,  "area_sqkm": 27.36},
    {"name": "Quezon City", "region": "Metro Manila", "latitude": 14.6760, "longitude": 121.0437, "population": 2960048, "area_sqkm": 166.2},
    {"name": "Manila",      "region": "Metro Manila", "latitude": 14.5995, "longitude": 120.9842, "population": 1846513, "area_sqkm": 42.88},
    {"name": "Taguig",      "region": "Metro Manila", "latitude": 14.5176, "longitude": 121.0509, "population": 886722,  "area_sqkm": 53.67},
    {"name": "Pasig",       "region": "Metro Manila", "latitude": 14.5764, "longitude": 121.0851, "population": 803159,  "area_sqkm": 31.46},
    {"name": "Pasay",       "region": "Metro Manila", "latitude": 14.5378, "longitude": 121.0014, "population": 440656,  "area_sqkm": 19.0},
    {"name": "Mandaluyong", "region": "Metro Manila", "latitude": 14.5794, "longitude": 121.0359, "population": 425758,  "area_sqkm": 11.06},
    {"name": "Marikina",    "region": "Metro Manila", "latitude": 14.6507, "longitude": 121.1029, "population": 450741,  "area_sqkm": 22.64},
    {"name": "Parañaque",   "region": "Metro Manila", "latitude": 14.4793, "longitude": 121.0198, "population": 689992,  "area_sqkm": 47.69},
    {"name": "Las Piñas",   "region": "Metro Manila", "latitude": 14.4445, "longitude": 120.9939, "population": 606293,  "area_sqkm": 41.54},
    {"name": "Muntinlupa",  "region": "Metro Manila", "latitude": 14.4081, "longitude": 121.0415, "population": 543445,  "area_sqkm": 46.7},
    {"name": "Caloocan",    "region": "Metro Manila", "latitude": 14.6492, "longitude": 120.9670, "population": 1661584, "area_sqkm": 53.33},
    {"name": "Valenzuela",  "region": "Metro Manila", "latitude": 14.7011, "longitude": 120.9830, "population": 714978,  "area_sqkm": 47.02},
    {"name": "Malabon",     "region": "Metro Manila", "latitude": 14.6625, "longitude": 120.9567, "population": 380522,  "area_sqkm": 15.96},
    {"name": "Navotas",     "region": "Metro Manila", "latitude": 14.6667, "longitude": 120.9500, "population": 249463,  "area_sqkm": 11.51},
    {"name": "San Juan",    "region": "Metro Manila", "latitude": 14.6019, "longitude": 121.0355, "population": 126347,  "area_sqkm": 5.94},
    {"name": "Pateros",     "region": "Metro Manila", "latitude": 14.5446, "longitude": 121.0685, "population": 63840,   "area_sqkm": 1.76},
]

# ---------------------------------------------------------------------------
# Real data-derived QoL scores (0–100 scale)
# Sources cited in module docstring above.
# ---------------------------------------------------------------------------
#
# HOUSING  — PSA 2024 poverty incidence (lower = better housing)
#            Normalized: score = 95 − (poverty% − 0.4) / 9.3 × 55
#            Range: San Juan 0.4% → 95 | Caloocan/Taguig 9.7% → 40
#
# INCOME   — BLGF LGU Revenue Income FY 2025 (log-normalized)
#            Reflects local economic activity / household income capacity
#            Range: Pateros min → 30 | Quezon City max → 100
#
# HEALTH   — DOH hospital bed counts + hospital density per city
#            Manually assigned from DOH HFDB 2025 Metro Manila data
#
# URBAN DEV — Composite: commercial development, density balance,
#             infrastructure (major CBDs, transport hubs scored higher)
#
# EDUCATION — PSA 2025 FLEMMS basic literacy rates; NCR avg (~92%) for
#             cities not individually published
#
# ENVIRONMENT — Composite of 3 sub-scores (max 40+40+20 = 100):
#   Green space/capita (DENR) · Flood risk barangays (MMDA) · PM2.5 (DENR-EMB/IQAir)
#
# COST LIVING — Numbeo rent indices 2024-2026 (lower rent = higher score
#               since residents benefit from affordability)
#
# OVERALL  — Weighted: Housing 15%, Income 20%, Health 15%, Urban Dev 15%,
#            Education 15%, Environment 10%, Cost Living 10%
# ---------------------------------------------------------------------------

# The four values that `scripts/patch_scores.py` once repaired in-place
# (Makati cost_living, Manila environment, Muntinlupa urban_dev, Navotas income)
# are folded into this table, so that script is now a historical no-op — seeding
# from here alone produces the corrected values.
QOL_SCORES = {
    # name:           housing  income  health  urban_dev  education  environment  cost_living
    "Makati":        (84,      96,     87,     82,        89,        62,          22),  # cost_living: Numbeo rent index 25.05 — highest PH (Feb 2026)
    "Quezon City":   (73,      100,    88,     80,        85,        47,          60),
    "Manila":        (86,      90,     85,     60,        83,        15,          42),  # environment: IQAir PM2.5 ~18 µg/m³ = 3.6x WHO limit + highest MMDA flood-risk barangay count
    "Taguig":        (40,      91,     62,     85,        89,        64,          30),
    "Pasig":         (66,      91,     75,     78,        86,        67,          50),
    "Pasay":         (57,      84,     65,     70,        92,        56,          52),
    "Mandaluyong":   (90,      81,     68,     72,        80,        58,          58),
    "Marikina":      (77,      70,     78,     65,        86,        55,          70),
    "Parañaque":     (67,      84,     68,     68,        84,        65,          62),
    "Las Piñas":     (65,      74,     70,     62,        83,        52,          68),
    "Muntinlupa":    (56,      78,     70,     75,        85,        91,          60),  # urban_dev: 244-ha Filinvest City CBD — 4th-best NCR (Filinvest City fact sheet)
    "Caloocan":      (40,      76,     72,     55,        79,        18,          70),
    "Valenzuela":    (68,      76,     72,     60,        82,        48,          72),
    "Malabon":       (61,      64,     58,     52,        77,        53,          72),
    "Navotas":       (41,      42,     48,     48,        79,        53,          75),  # income: BLGF 2023 ~PhP 1.0B — 16th of 17 NCR cities (Inquirer Business 2023)
    "San Juan":      (95,      69,     65,     68,        88,        61,          62),
    "Pateros":       (74,      30,     45,     45,        90,        61,          78),
}

# WEIGHTS is imported from app.core.scoring — the single source of truth shared
# with shap_service and admin_service, so the displayed score, the SHAP
# decomposition and an admin edit can never use different weights.


def _build_qol(city_name: str) -> dict:
    h, inc, hl, ud, ed, env, cl = QOL_SCORES[city_name]
    overall = compute_overall({
        "housing": h, "income": inc, "health": hl, "urban_dev": ud,
        "education": ed, "environment": env, "cost_living": cl,
    })
    return {
        "overall_score":      overall,
        "housing_score":      float(h),
        "income_score":       float(inc),
        "health_score":       float(hl),
        "urban_dev_score":    float(ud),
        "education_score":    float(ed),
        "environment_score":  float(env),
        "cost_living_score":  float(cl),
        "year": 2024,
    }


def main():
    supabase = get_supabase_admin()

    # --- Seed cities ---
    print("Seeding cities...")
    existing = supabase.table("cities").select("name").execute()
    existing_names = {row["name"] for row in existing.data}

    cities_to_insert = [c for c in CITIES if c["name"] not in existing_names]
    if cities_to_insert:
        result = supabase.table("cities").insert(cities_to_insert).execute()
        print(f"  Inserted {len(result.data)} cities.")
    else:
        print("  All cities already exist, skipping.")

    # --- Fetch all city IDs ---
    all_cities = supabase.table("cities").select("id, name").execute().data
    city_map = {row["name"]: row["id"] for row in all_cities}

    # --- Seed / update qol_scores ---
    print("Seeding qol_scores...")

    if FORCE_UPDATE:
        # Delete all existing rows so we can reinsert with real data
        all_ids = [row["id"] for row in supabase.table("qol_scores").select("id").execute().data]
        if all_ids:
            supabase.table("qol_scores").delete().in_("id", all_ids).execute()
            print(f"  Deleted {len(all_ids)} existing qol_score rows.")
        existing_city_ids = set()
    else:
        existing_qol = supabase.table("qol_scores").select("city_id").execute()
        existing_city_ids = {row["city_id"] for row in existing_qol.data}

    qol_rows = []
    for city in CITIES:
        city_id = city_map.get(city["name"])
        if city_id and city_id not in existing_city_ids:
            qol_rows.append({"city_id": city_id, **_build_qol(city["name"])})

    if qol_rows:
        result = supabase.table("qol_scores").insert(qol_rows).execute()
        print(f"  Inserted {len(result.data)} qol_score rows.")
    else:
        print("  QoL scores already up to date.")

    print("\nDone. Sample scores:")
    for city in CITIES:
        q = _build_qol(city["name"])
        print(f"  {city['name']:15s}  overall={q['overall_score']}")


if __name__ == "__main__":
    main()
