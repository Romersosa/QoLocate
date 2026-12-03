"""
Refresh the Explore Areas POI cache for chosen cities or barangays.

Each barangay costs REQUESTS_PER_BARANGAY (6) metered Google Places
(Nearby Search Pro) requests. Pro is free for 5,000 requests a month, and the
run stops itself at --max-requests (default PLACES_MAX_REQUESTS_PER_RUN,
3,000), so a run cannot leave the free tier on its own. Other Places usage
on the same billing account in the same month still counts against the
5,000, so check the Google Cloud billing page between runs.

A barangay is refused if its coordinates are not the real ones from
data/ncr_barangay_coords.json (run update_barangay_coords.py --apply
first): searching around a city-centroid placeholder returns city-centre
places, which would be wrong and still cost money.

--resume skips barangays whose cache already holds results from the current
request format (entries carry `primary_type`), so an interrupted run can be
continued without paying for the finished barangays again.

Dry run by default — prints the plan and request count, calls nothing:
    python scripts/refresh_wave_pois.py --wave 1
    python scripts/refresh_wave_pois.py --wave 1 --resume
    python scripts/refresh_wave_pois.py --cities "Quezon City" --names "Novaliches Proper" Bagbag "San Bartolome"
    python scripts/refresh_wave_pois.py --wave 1 --apply
"""
import argparse
import asyncio
import io
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings
from app.core.supabase import get_supabase_admin
from app.services.admin_service import AdminService
from app.services.places_service import REQUESTS_PER_BARANGAY

_BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COORDS_FILE = os.path.join(_BACKEND_ROOT, "data", "ncr_barangay_coords.json")

WAVES = {
    1: ["Makati", "Quezon City", "Taguig", "Valenzuela", "Pasig", "Mandaluyong",
        "Malabon", "San Juan", "Las Piñas", "Navotas", "Marikina", "Parañaque",
        "Pateros", "Muntinlupa"],
    2: ["Caloocan", "Pasay"],
    # 897 barangays x 6 = 5,382 requests: more than one month's 5,000 free
    # Pro calls and more than the per-run limit, so it takes two runs
    # (the second with --resume). Explore Areas opens for Manila as soon as
    # the first barangay is cached, so run both back to back.
    3: ["Manila"],
}

# A stored coordinate this close to the file's counts as the real one.
SAME_POINT_KM = 0.01


def _km(lat1, lng1, lat2, lng2):
    lat1, lng1 = float(lat1), float(lng1)
    p = math.radians
    h = (math.sin(p(lat2 - lat1) / 2) ** 2
         + math.cos(p(lat1)) * math.cos(p(lat2)) * math.sin(p(lng2 - lng1) / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(h))


def _refreshed_ids(supabase, barangay_ids):
    """Barangays whose cache holds current-format results: at least one
    cached place carries `primary_type`, which only the grouped, Pro-tier
    request format writes. A barangay where every type came back empty is
    not counted and gets fetched again."""
    done = set()
    # 13 cache rows per barangay: 50 ids stay under PostgREST's 1,000-row
    # response cap (100 ids would silently truncate and undercount).
    for i in range(0, len(barangay_ids), 50):
        rows = (
            supabase.table("barangay_poi_cache")
            .select("barangay_id, poi_data")
            .in_("barangay_id", barangay_ids[i:i + 50])
            .execute()
            .data
        )
        for row in rows:
            if any("primary_type" in poi for poi in (row.get("poi_data") or [])):
                done.add(row["barangay_id"])
    return done


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--wave", type=int, choices=sorted(WAVES))
    group.add_argument("--cities", nargs="+")
    parser.add_argument("--names", nargs="+", help="only these barangays (needs a single city)")
    parser.add_argument("--max-requests", type=int, default=settings.PLACES_MAX_REQUESTS_PER_RUN)
    parser.add_argument("--resume", action="store_true",
                        help="skip barangays already refreshed with the current request format")
    parser.add_argument("--apply", action="store_true", help="call Google and write the cache (default: dry run)")
    args = parser.parse_args()

    cities = WAVES[args.wave] if args.wave else args.cities
    if args.names and len(cities) != 1:
        sys.exit("--names needs exactly one city.")

    with io.open(COORDS_FILE, encoding="utf-8") as f:
        coords = json.load(f)

    supabase = get_supabase_admin()
    city_ids = {r["name"]: r["id"] for r in supabase.table("cities").select("id, name").execute().data}

    targets, refused = [], []
    for city in cities:
        if city not in city_ids:
            sys.exit(f"City not in database: {city}")
        rows = (
            supabase.table("barangays")
            .select("id, name, latitude, longitude")
            .eq("city_id", city_ids[city])
            .order("name")
            .execute()
            .data
        )
        if args.names:
            rows = [r for r in rows if r["name"] in args.names]
            missing = set(args.names) - {r["name"] for r in rows}
            if missing:
                sys.exit(f"Not found in {city}: {', '.join(sorted(missing))}")
        for row in rows:
            real = coords.get(city, {}).get(row["name"])
            if real and _km(row["latitude"], row["longitude"], real["lat"], real["lng"]) <= SAME_POINT_KM:
                targets.append(row)
            else:
                refused.append(f"{city}/{row['name']}")

    if args.resume and targets:
        done = _refreshed_ids(supabase, [r["id"] for r in targets])
        skipped = sum(1 for r in targets if r["id"] in done)
        targets = [r for r in targets if r["id"] not in done]
        print(f"Resume: skipping {skipped} barangay(s) already refreshed.")

    planned = len(targets) * REQUESTS_PER_BARANGAY
    print(f"Cities: {', '.join(cities)}")
    print(f"Barangays to refresh: {len(targets)} x {REQUESTS_PER_BARANGAY} requests = {planned} Places requests "
          f"(safety limit {args.max_requests})")
    if refused:
        print(f"Refused {len(refused)} barangay(s) still on placeholder coordinates, e.g. "
              f"{', '.join(refused[:5])}. Run update_barangay_coords.py --apply first.")
    if planned > args.max_requests:
        print(f"Only the first {args.max_requests // REQUESTS_PER_BARANGAY} barangays fit under the limit; "
              f"the run will stop there.")

    if not args.apply:
        print("\nDRY RUN: no Google request was sent. Re-run with --apply to fetch.")
        return
    if not targets:
        return

    result = asyncio.run(AdminService().run_refresh_poi_cache(
        barangay_ids=[r["id"] for r in targets],
        max_requests=args.max_requests,
    ))
    print(result["message"])


if __name__ == "__main__":
    main()
