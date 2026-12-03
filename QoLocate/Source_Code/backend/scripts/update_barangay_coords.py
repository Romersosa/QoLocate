"""
Replace barangay placeholder coordinates with real ones.

Reads `data/ncr_barangay_coords.json` (polygon centroids from OCHA HDX /
PSA-NAMRIA boundaries via the `psgc` package, plus 2024 Census population;
see the file's `_meta` block) and updates `latitude`, `longitude` and
`population` of every matching barangay in the database.

Unlike seed_barangays.py this script DOES overwrite existing values: that is
its whole purpose. It overwrites Makati's hand-entered coordinates too,
because they were off by a median of ~1 km (Forbes Park and Kasilawan by
~2 km) against the official boundaries. Rent is never touched.

Dry run by default — prints what would change and writes nothing:
    python scripts/update_barangay_coords.py
    python scripts/update_barangay_coords.py --apply
    python scripts/update_barangay_coords.py --apply --cities "Quezon City" Makati

Coordinates change where Places searches are centred, so a barangay's cached
POIs are stale after this runs until its POI cache is refreshed.
"""
import argparse
import io
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.supabase import get_supabase_admin

_BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_FILE = os.path.join(_BACKEND_ROOT, "data", "ncr_barangay_coords.json")


def _km(lat1, lng1, lat2, lng2):
    lat1, lng1 = float(lat1), float(lng1)
    p = math.radians
    h = (math.sin(p(lat2 - lat1) / 2) ** 2
         + math.cos(p(lat1)) * math.cos(p(lat2)) * math.sin(p(lng2 - lng1) / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(h))


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--apply", action="store_true", help="write the changes (default: dry run)")
    parser.add_argument("--cities", nargs="+", help="limit to these cities (default: every city in the file)")
    args = parser.parse_args()

    with io.open(DATA_FILE, encoding="utf-8") as f:
        coords = json.load(f)
    coords.pop("_meta", None)

    cities = args.cities or sorted(coords)
    unknown = [c for c in cities if c not in coords]
    if unknown:
        sys.exit(f"Not in {os.path.basename(DATA_FILE)}: {', '.join(unknown)}")

    supabase = get_supabase_admin()
    city_ids = {r["name"]: r["id"] for r in supabase.table("cities").select("id, name").execute().data}

    total_updated = 0
    for city in cities:
        city_id = city_ids.get(city)
        if not city_id:
            print(f"{city:<13} SKIPPED: city not in database")
            continue
        rows = (
            supabase.table("barangays")
            .select("id, name, latitude, longitude, population")
            .eq("city_id", city_id)
            .execute()
            .data
        )
        moved = []
        not_in_file = []
        for row in rows:
            new = coords[city].get(row["name"])
            if not new:
                not_in_file.append(row["name"])
                continue
            moved.append(_km(row["latitude"], row["longitude"], new["lat"], new["lng"]))
            if args.apply:
                supabase.table("barangays").update({
                    "latitude": new["lat"],
                    "longitude": new["lng"],
                    "population": new["population"],
                }).eq("id", row["id"]).execute()

        moved.sort()
        median = moved[len(moved) // 2] if moved else 0
        verb = "updated" if args.apply else "would update"
        print(f"{city:<13} {verb} {len(moved):>4} of {len(rows):>4} | "
              f"median move {median:.2f} km, max {moved[-1] if moved else 0:.2f} km")
        if not_in_file:
            print(f"{'':<13} kept placeholder (no match in file): {', '.join(not_in_file)}")
        total_updated += len(moved)

    print(f"\n{'Updated' if args.apply else 'DRY RUN: would update'} {total_updated} barangays.")
    if not args.apply:
        print("Nothing was written. Re-run with --apply to write.")


if __name__ == "__main__":
    main()
