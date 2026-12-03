"""
Patch script — fixes two issues in Supabase:
  1. Corrupted city names: Parañaque and Las Piñas stored with broken encoding
  2. Four zero domain scores patched with research-based values

Researched values & sources:
  - Makati cost_living: 22  (Numbeo rent index 25.05 — highest in PH;
                              below Taguig=30, Numbeo 2026)
  - Manila environment:  15  (IQAir PM2.5 ~18 µg/m³ = 3.6× WHO limit;
                              high MMDA flood-risk barangay count)
  - Muntinlupa urban_dev: 75 (244-ha Filinvest City master-planned CBD;
                              4th-best NCR after Taguig=85, Makati=82, Pasig=78)
  - Navotas income:      42  (BLGF 2023 ~PhP 1.0B local revenue — 16th of 17
                              NCR cities; log-normalised to 30–100 scale)

Overall score weights: housing 15%, income 20%, health 15%, urban_dev 15%,
                       education 15%, environment 10%, cost_living 10%
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.core.supabase import get_supabase_admin

WEIGHTS = dict(housing=0.15, income=0.20, health=0.15,
               urban_dev=0.15, education=0.15, environment=0.10, cost_living=0.10)

def recalc_overall(row):
    return round(
        row["housing_score"]     * WEIGHTS["housing"]
        + row["income_score"]    * WEIGHTS["income"]
        + row["health_score"]    * WEIGHTS["health"]
        + row["urban_dev_score"] * WEIGHTS["urban_dev"]
        + row["education_score"] * WEIGHTS["education"]
        + row["environment_score"] * WEIGHTS["environment"]
        + row["cost_living_score"] * WEIGHTS["cost_living"],
        1,
    )

def main():
    sb = get_supabase_admin()

    # ------------------------------------------------------------------
    # 1. Fix corrupted city names
    # ------------------------------------------------------------------
    print("Fixing corrupted city names...")
    all_cities = sb.table("cities").select("id, name").execute().data

    for city in all_cities:
        raw = city["name"]
        # Detect corruption: ñ stored as something other than the real character
        if "para" in raw.lower() and "aque" in raw.lower() and raw != "Parañaque":
            sb.table("cities").update({"name": "Parañaque"}).eq("id", city["id"]).execute()
            print(f"  Fixed: '{raw}' → 'Parañaque'")
        elif "pi" in raw.lower() and "as" in raw.lower() and "las" in raw.lower() and raw != "Las Piñas":
            sb.table("cities").update({"name": "Las Piñas"}).eq("id", city["id"]).execute()
            print(f"  Fixed: '{raw}' → 'Las Piñas'")

    # ------------------------------------------------------------------
    # 2. Patch zero domain scores
    # ------------------------------------------------------------------
    PATCHES = {
        # city_name: { field: new_value }
        "Makati":     {"cost_living_score": 22.0},
        "Manila":     {"environment_score": 15.0},
        "Muntinlupa": {"urban_dev_score":   75.0},
        "Navotas":    {"income_score":      42.0},
    }

    print("\nPatching zero domain scores...")

    # Refresh city map after name fixes
    all_cities = sb.table("cities").select("id, name").execute().data
    city_map = {c["name"]: c["id"] for c in all_cities}

    for city_name, patch in PATCHES.items():
        city_id = city_map.get(city_name)
        if not city_id:
            print(f"  SKIP: city '{city_name}' not found in DB")
            continue

        row = sb.table("qol_scores").select("*").eq("city_id", city_id).single().execute().data
        if not row:
            print(f"  SKIP: no qol_scores row for {city_name}")
            continue

        # Show current vs new
        for field, new_val in patch.items():
            print(f"  {city_name} {field}: {row[field]} → {new_val}")
            row[field] = new_val

        new_overall = recalc_overall(row)
        print(f"  {city_name} overall_score: {row['overall_score']} → {new_overall}")

        update_payload = {**patch, "overall_score": new_overall}
        sb.table("qol_scores").update(update_payload).eq("city_id", city_id).execute()
        print(f"  ✓ Updated {city_name}")

    print("\nDone. Verifying...")
    for city_name in PATCHES:
        city_id = city_map.get(city_name)
        if city_id:
            row = sb.table("qol_scores").select("overall_score, cost_living_score, environment_score, urban_dev_score, income_score").eq("city_id", city_id).single().execute().data
            print(f"  {city_name}: {row}")

if __name__ == "__main__":
    main()
