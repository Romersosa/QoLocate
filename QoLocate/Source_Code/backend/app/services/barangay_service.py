import time
from typing import Dict, Any, List, Optional

from app.core.supabase import get_supabase_admin
from app.services.places_service import PLACES_TYPE_BY_DOMAIN

# PostgREST caps a response at 1,000 rows by default and serialises `in_(...)`
# filters into the query string. Both bite at NCR scale: Manila has 897
# barangays, so an unpaged select over all 1,710 barangays would be silently
# truncated. Read in pages.
PAGE_SIZE = 500


def fetch_barangay_rows(db, city_id: str) -> List[Dict[str, Any]]:
    """Every barangay for a city, paged past PostgREST's row cap."""
    rows: List[Dict[str, Any]] = []
    start = 0
    while True:
        page = (
            db.table("barangays")
            .select("*")
            .eq("city_id", city_id)
            .order("name")
            .range(start, start + PAGE_SIZE - 1)
            .execute()
            .data
        )
        rows.extend(page)
        if len(page) < PAGE_SIZE:
            return rows
        start += PAGE_SIZE


# Curation changes only when an admin refreshes a POI cache —
# rare, and never during a read. Two existence queries on every city-detail
# load is a poor trade for that, and the answer is a permanent "no" for 16 of
# the 17 cities. A short TTL keeps the win while bounding how long an admin
# waits to see their own change: the cache is process-local, so this is a
# per-instance optimisation, not a correctness boundary.
_CURATION_TTL_SECONDS = 300
_curation_cache: Dict[str, tuple] = {}


def invalidate_curation_cache(city_id: Optional[str] = None) -> None:
    """Drop cached curation answers — one city, or all of them."""
    if city_id is None:
        _curation_cache.clear()
    else:
        _curation_cache.pop(city_id, None)


def has_curated_barangay_data(db, city_id: str) -> bool:
    """Does this city have hand-curated barangay data behind Explore Areas?

    Seeding a city's barangays only gives them PSGC names and a placeholder
    coordinate (see scripts/seed_barangays.py). A city is only worth opening
    Explore Areas for once its POI cache has been refreshed from real
    per-barangay coordinates (scripts/refresh_wave_pois.py). Everywhere else
    the screen would be a wall of "No nearby places found", so the UI offers
    a notice instead of a dead end.

    Barangay rent was removed on 2026-10-10 (no sufficient real data), so
    nearby places are the only curated data left.

    One `limit(1)` existence check, filtered through the barangay embed so we
    never pull a city's whole barangay list to answer it.
    """
    cached = _curation_cache.get(city_id)
    if cached and cached[1] > time.monotonic():
        return cached[0]

    rows = (
        db.table("barangay_poi_cache")
        .select("barangay_id, barangays!inner(city_id)")
        .eq("barangays.city_id", city_id)
        .limit(1)
        .execute()
        .data
    )
    answer = bool(rows)

    _curation_cache[city_id] = (answer, time.monotonic() + _CURATION_TTL_SECONDS)
    return answer


def _format_barangay(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "cityId": row["city_id"],
        "name": row["name"],
        "latitude": row["latitude"],
        "longitude": row["longitude"],
        "population": row.get("population"),
        # Backward compatibility for installed APK v15, whose area screen
        # reads `rent.length` and would crash without it. Always empty since
        # rent was removed; drop both once v15 is retired.
        "cheapestRent": None,
        "rent": [],
    }


class BarangayService:
    def _db(self):
        return get_supabase_admin()

    async def get_barangays_by_city(self, city_id: str) -> List[Dict[str, Any]]:
        """List barangays for a city."""
        rows = fetch_barangay_rows(self._db(), city_id)
        return [_format_barangay(row) for row in rows]

    async def get_barangay(self, barangay_id: str) -> Dict[str, Any]:
        """Barangay detail: name, coordinates and population."""
        result = self._db().table("barangays").select("*").eq("id", barangay_id).execute()
        if not result.data:
            raise ValueError(f"Barangay {barangay_id} not found")
        return _format_barangay(result.data[0])

    async def get_pois_for_domains(self, barangay_id: str, domain_keys: Optional[List[str]] = None) -> Dict[str, List[Dict[str, Any]]]:
        """Cached nearby POIs grouped by domain key, for the given domains.

        Reads only barangay_poi_cache — never calls the Places API directly.
        Defaults to every domain with a Places mapping if domain_keys is omitted.
        """
        if not domain_keys:
            domain_keys = [k for k, v in PLACES_TYPE_BY_DOMAIN.items() if v]

        wanted_types = set()
        for key in domain_keys:
            wanted_types.update(PLACES_TYPE_BY_DOMAIN.get(key, []))

        if not wanted_types:
            return {key: [] for key in domain_keys}

        rows = (
            self._db()
            .table("barangay_poi_cache")
            .select("*")
            .eq("barangay_id", barangay_id)
            .in_("places_type", list(wanted_types))
            .execute()
            .data
        )
        pois_by_type = {r["places_type"]: r["poi_data"] for r in rows}

        grouped: Dict[str, List[Dict[str, Any]]] = {}
        for key in domain_keys:
            pois: List[Dict[str, Any]] = []
            for places_type in PLACES_TYPE_BY_DOMAIN.get(key, []):
                pois.extend(pois_by_type.get(places_type, []))
            grouped[key] = pois
        return grouped
