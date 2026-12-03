"""
Seed script: populates the `barangays` table in Supabase for every Metro
Manila city, from the authoritative PSA Philippine Standard Geographic Code
list in `data/ncr_barangays.json` (1,710 barangays across all 17 LGUs).

Run from the backend directory with the venv active:
    python scripts/seed_barangays.py

WHAT THIS SEEDS, AND WHAT IT DOES NOT
-------------------------------------
Only barangay NAMES are authoritative here. Two other columns are placeholders:

  * latitude/longitude — `barangays` declares both NOT NULL, so every row needs
    a value. Rows created by this script are placed at their CITY's centroid,
    not their own. They are therefore NOT usable for map placement or for the
    "Refresh POI Cache" pipeline: every barangay in a city shares one point, so
    Places would return the same city-centre results for all of them. Fix a
    barangay's coordinates in the admin panel before refreshing its POIs.
  * population — left NULL rather than guessed.

Both are now filled from official boundaries and the 2024 Census by
update_barangay_coords.py (every city except Manila).

This script is INSERT-ONLY. It never updates an existing row, so hand-corrected
coordinates, populations and the pilot city's curated Makati data all survive a
re-run. Adding a barangay that already exists is a no-op.

EMBO CORRECTION
---------------
PSGC still files the ten EMBO barangays (Cembo, Comembo, East Rembo, Pembo,
Pitogo, Post Proper Northside, Post Proper Southside, Rizal, South Cembo, West
Rembo) under Makati. The Supreme Court ruling that became final in 2023 placed
them under TAGUIG, and they have been administered by Taguig since. The data
file already reflects the correction — Makati 23, Taguig 38 — and this script
additionally deletes any EMBO row still sitting under Makati from an earlier
seed, so an old database is repaired by re-running it.
"""
import io
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.supabase import get_supabase_admin
from scripts.seed_cities import CITIES

_BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_FILE = os.path.join(_BACKEND_ROOT, "data", "ncr_barangays.json")

# PostgREST rejects very large payloads; Manila alone is 897 rows.
INSERT_CHUNK = 250

# Barangays that must NOT appear under Makati — Taguig's since the 2023 ruling.
# Their `barangay_rent` and `barangay_poi_cache` rows are ON DELETE CASCADE, so
# they go too, which is what we want: POIs fetched around an EMBO point
# describe Taguig, not Makati.
EMBO_BARANGAYS = [
    "Cembo", "Comembo", "East Rembo", "Pembo", "Pitogo",
    "Post Proper Northside", "Post Proper Southside", "Rizal",
    "South Cembo", "West Rembo",
]

# Entries that were never Makati barangays at all ("Tibagan" is San Juan's).
NEVER_MAKATI = ["Bel-Air (Ext.)", "Poblacion Cembo", "Tibagan"]


def _city_centroids():
    """{city name: (lat, lng)} — mirrors seed_cities so there is one source."""
    return {c["name"]: (c["latitude"], c["longitude"]) for c in CITIES}


def _chunks(rows, size):
    for i in range(0, len(rows), size):
        yield rows[i:i + size]


def main():
    supabase = get_supabase_admin()

    with io.open(DATA_FILE, encoding="utf-8") as f:
        barangays_by_city = json.load(f)

    centroids = _city_centroids()

    city_rows = supabase.table("cities").select("id, name").execute().data
    city_ids = {row["name"]: row["id"] for row in city_rows}
    if not city_ids:
        print("No cities found — run seed_cities.py first.")
        return

    total_inserted = 0
    total_existing = 0

    for city_name in sorted(barangays_by_city):
        names = barangays_by_city[city_name]
        city_id = city_ids.get(city_name)
        if not city_id:
            print(f"{city_name:<13} SKIPPED — city not in database.")
            continue

        centroid = centroids.get(city_name)
        if not centroid:
            print(f"{city_name:<13} SKIPPED — no centroid in seed_cities.")
            continue
        lat, lng = centroid

        existing = (
            supabase.table("barangays").select("id, name").eq("city_id", city_id).execute().data
        )
        existing_by_name = {row["name"]: row["id"] for row in existing}

        # Repair databases seeded before the EMBO correction.
        if city_name == "Makati":
            stale = [n for n in EMBO_BARANGAYS + NEVER_MAKATI if n in existing_by_name]
            if stale:
                supabase.table("barangays").delete().in_(
                    "id", [existing_by_name[n] for n in stale]
                ).execute()
                print(f"{city_name:<13} removed {len(stale)} barangay(s) that are not "
                      f"Makati's: {', '.join(stale)}")
                for n in stale:
                    existing_by_name.pop(n, None)

        to_insert = [
            {
                "city_id": city_id,
                "name": name,
                "latitude": lat,
                "longitude": lng,
                "population": None,
            }
            for name in names
            if name not in existing_by_name
        ]

        inserted = 0
        for chunk in _chunks(to_insert, INSERT_CHUNK):
            result = supabase.table("barangays").insert(chunk).execute()
            inserted += len(result.data)

        total_inserted += inserted
        total_existing += len(names) - inserted
        print(f"{city_name:<13} {len(names):>4} in list | "
              f"{inserted:>4} inserted | {len(names) - inserted:>4} already present")

    print(f"\nInserted {total_inserted} barangays ({total_existing} already existed).")
    print("Coordinates are CITY-CENTROID PLACEHOLDERS: run "
          "scripts/update_barangay_coords.py --apply before refreshing POIs.")


if __name__ == "__main__":
    main()
