"""
Google Places API (New) integration for the Explore Areas feature.

All calls in this module are metered by Google and cost money past the
free tier, so they must only ever be invoked from admin-triggered pipeline
runs (see AdminService.run_refresh_poi_cache and
scripts/refresh_wave_pois.py) — never from a public,
user-facing request path. Public read endpoints only read the
`barangay_poi_cache` table populated by refresh_barangay_pois().
"""
from typing import Dict, Any, List, Optional

import httpx

from app.core.config import settings

PLACES_BASE_URL = "https://places.googleapis.com/v1"

# Domain → Google Places (New) included types, matching the 7 canonical
# QoL domain keys (app/services/domain_metadata.py). "housing" has no
# direct Places analog — that domain is covered by barangay_rent instead.
PLACES_TYPE_BY_DOMAIN: Dict[str, List[str]] = {
    "health": ["hospital", "pharmacy", "doctor"],
    "education": ["school", "university"],
    "income": ["bank", "atm"],
    "urban_development": ["transit_station", "local_government_office"],
    "environment": ["park"],
    "cost_of_living": ["supermarket", "grocery_store", "market"],
    "housing": [],
}

# Places kept per type after bucketing a domain's results.
POIS_PER_TYPE = 5

# Requests per barangay refresh: one Nearby Search per domain with types.
REQUESTS_PER_BARANGAY = sum(1 for types in PLACES_TYPE_BY_DOMAIN.values() if types)

# Flat set of every Places type the pipeline refreshes.
ALL_PLACES_TYPES: List[str] = sorted({
    t for types in PLACES_TYPE_BY_DOMAIN.values() for t in types
})


class PlacesService:
    def __init__(self):
        self.api_key = settings.GOOGLE_PLACES_API_KEY
        # Metered requests sent by this instance, so bulk runs can stop
        # themselves before leaving the free tier.
        self.request_count = 0

    def _headers(self, field_mask: str) -> Dict[str, str]:
        return {
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": field_mask,
            "Content-Type": "application/json",
        }

    async def fetch_nearby_pois(
        self,
        lat: float,
        lng: float,
        places_types: Optional[List[str]] = None,
        radius_m: int = 1000,
        max_results: int = 20,
    ) -> List[Dict[str, Any]]:
        """Nearby Search around a point. Metered call — one request.

        `places_types` must be "Table A" types (filterable) — see
        https://developers.google.com/maps/documentation/places/web-service/place-types.
        "Table B" values (e.g. point_of_interest, establishment, premise) are
        result-only and are NOT valid here; a 400 results if one is passed.
        Pass None to search all types.

        The field mask decides the price tier: every field here is in the
        Nearby Search Pro SKU (5,000 free calls/month). Adding `places.rating`
        or any other Enterprise field bills EVERY call at the Enterprise
        rate with only 1,000 free calls/month — don't.
        """
        if not self.api_key:
            return []

        body = {
            "maxResultCount": max_results,
            "locationRestriction": {
                "circle": {
                    "center": {"latitude": lat, "longitude": lng},
                    "radius": radius_m,
                }
            },
        }
        if places_types:
            body["includedTypes"] = list(places_types)
        field_mask = (
            "places.id,places.displayName,places.formattedAddress,"
            "places.location,places.primaryType,places.types"
        )
        self.request_count += 1
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{PLACES_BASE_URL}/places:searchNearby",
                headers=self._headers(field_mask),
                json=body,
            )
            if resp.status_code >= 400:
                # Surface Google's actual error body (usually names the exact
                # invalid field/type) instead of a bare "400 Bad Request".
                label = ",".join(places_types) if places_types else "(no type filter)"
                raise RuntimeError(
                    f"Places API error for type(s) '{label}': "
                    f"{resp.status_code} {resp.text}"
                )
            data = resp.json()

        pois = []
        for place in data.get("places", []):
            pois.append({
                "place_id": place.get("id"),
                "name": place.get("displayName", {}).get("text", ""),
                "address": place.get("formattedAddress", ""),
                "lat": place.get("location", {}).get("latitude"),
                "lng": place.get("location", {}).get("longitude"),
                "primary_type": place.get("primaryType"),
                "types": place.get("types", []),
                # Ratings are an Enterprise-tier field and are no longer
                # fetched (see field mask). Kept as None so the cached shape
                # and the mobile Poi type stay unchanged.
                "rating": None,
            })
        return pois

    async def refresh_barangay_pois(
        self, lat: float, lng: float
    ) -> "tuple[Dict[str, List[Dict[str, Any]]], Dict[str, str]]":
        """Fetch nearby POIs for every domain, one request per domain.

        Each domain's Places types go into a single Nearby Search (6 requests
        per barangay instead of one per type, 13), and the results are then
        bucketed back into their individual types so `barangay_poi_cache`
        keeps one row per type. A place is filed under its primary type when
        that type belongs to the domain, otherwise under the first of its
        types that does. Each type keeps at most POIS_PER_TYPE places, and a
        repeated name within a type (several branches of one chain) is kept
        once.

        One failing domain must not abort the whole refresh. Returns
        (results, errors): results is {places_type: [poi, ...]} for every type
        of every domain that succeeded (empty lists included, so a stale cache
        row is overwritten); errors is {domain: error message}. Admin
        pipeline use only.
        """
        results: Dict[str, List[Dict[str, Any]]] = {}
        errors: Dict[str, str] = {}
        for domain, types in PLACES_TYPE_BY_DOMAIN.items():
            if not types:
                continue
            try:
                places = await self.fetch_nearby_pois(lat, lng, types)
            except Exception as e:
                errors[domain] = str(e)
                continue
            buckets: Dict[str, List[Dict[str, Any]]] = {t: [] for t in types}
            for poi in places:
                candidates = [poi.get("primary_type")] + list(poi.get("types") or [])
                bucket = next((t for t in candidates if t in buckets), None)
                if not bucket or len(buckets[bucket]) >= POIS_PER_TYPE:
                    continue
                name = (poi.get("name") or "").strip().lower()
                if any((p.get("name") or "").strip().lower() == name for p in buckets[bucket]):
                    continue
                buckets[bucket].append(poi)
            results.update(buckets)
        return results, errors
