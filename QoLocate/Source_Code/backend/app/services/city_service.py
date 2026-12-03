from typing import Dict, Any, List

import numpy as np

from app.core.supabase import get_supabase_admin, contains_pattern
from app.services.barangay_service import has_curated_barangay_data

# Domain DB column → API key mapping
_DOMAIN_COLUMNS = {
    "overall_score": "overall",
    "housing_score": "housing",
    "income_score": "income",
    "health_score": "health",
    "urban_dev_score": "urban_development",
    "education_score": "education",
    "environment_score": "environment",
    "cost_living_score": "cost_of_living",
}


def _format_qol(qol_row: Dict) -> Dict:
    return {
        "id": qol_row["id"],
        "cityId": qol_row["city_id"],
        "overallScore": qol_row["overall_score"],
        "housingScore": qol_row["housing_score"],
        "incomeScore": qol_row["income_score"],
        "healthScore": qol_row["health_score"],
        "urbanDevScore": qol_row["urban_dev_score"],
        "educationScore": qol_row["education_score"],
        "environmentScore": qol_row["environment_score"],
        "costLivingScore": qol_row["cost_living_score"],
        "year": qol_row["year"],
        "computedAt": qol_row.get("computed_at", ""),
    }


class CityService:
    def _db(self):
        return get_supabase_admin()

    async def get_cities(self) -> List[Dict[str, Any]]:
        """Get all cities."""
        result = self._db().table("cities").select("*").execute()
        return result.data

    async def get_cities_with_qol(self) -> List[Dict[str, Any]]:
        """Get all cities joined with their latest QoL scores."""
        cities = self._db().table("cities").select("*").execute().data
        qol_rows = self._db().table("qol_scores").select("*").execute().data
        qol_by_city = {row["city_id"]: row for row in qol_rows}

        result = []
        for city in cities:
            qol_row = qol_by_city.get(city["id"])
            result.append({
                **city,
                "qolIndex": _format_qol(qol_row) if qol_row else None,
            })
        return result

    async def get_city(self, city_id: str) -> Dict[str, Any]:
        """Get a specific city by ID."""
        result = self._db().table("cities").select("*").eq("id", city_id).execute()
        if not result.data:
            raise ValueError(f"City {city_id} not found")
        return result.data[0]

    async def get_city_with_qol(self, city_id: str) -> Dict[str, Any]:
        """Get a specific city with its latest QoL data."""
        city = await self.get_city(city_id)
        qol_result = self._db().table("qol_scores").select("*").eq("city_id", city_id).execute()
        qol_row = qol_result.data[0] if qol_result.data else None
        return {
            **city,
            "qolIndex": _format_qol(qol_row) if qol_row else None,
            # Drives the Explore Areas call-to-action: barangay data is
            # curated city by city, so the app only opens the screen where
            # there is something to show.
            "hasBarangayData": has_curated_barangay_data(self._db(), city_id),
        }

    async def compare_cities(self, city_ids: List[str]) -> List[Dict[str, Any]]:
        """Compare multiple cities with QoL data."""
        return [await self.get_city_with_qol(cid) for cid in city_ids]

    async def search_cities(self, query: str) -> List[Dict[str, Any]]:
        """Search cities by name (case-insensitive)."""
        result = self._db().table("cities").select("*").ilike("name", contains_pattern(query)).execute()
        return result.data

    async def get_score_ranges(self) -> Dict[str, Any]:
        """Compute quintile-based score range breakpoints from actual city data.

        Uses the 20th/40th/60th/80th percentiles of the score distribution
        across all Metro Manila cities to define five classification tiers:
        Excellent (≥P80), Good (P60–P80), Average (P40–P60), Fair (P20–P40),
        and Needs Work (<P20).

        Methodology: OECD (2008) "Handbook on Constructing Composite
        Indicators: Methodology and User Guide", §6.3 — quintile-based
        classification is recommended for ranking composite scores when the
        population size is small and a normal-distribution assumption cannot
        be justified. With N=17 Metro Manila cities, quintiles provide
        balanced groupings without imposing distributional assumptions.

        Reference: Nardo, M. et al. (2008). Handbook on Constructing
        Composite Indicators: Methodology and User Guide. OECD Publishing.
        https://doi.org/10.1787/9789264043466-en
        """
        qol_rows = self._db().table("qol_scores").select("*").execute().data
        if not qol_rows:
            return {}

        ranges = {}
        for col, domain_key in _DOMAIN_COLUMNS.items():
            scores = [row[col] for row in qol_rows if row.get(col) is not None]
            if not scores:
                continue
            p20, p40, p60, p80 = [round(float(v)) for v in np.percentile(scores, [20, 40, 60, 80])]
            # Enforce minimum 1-point gaps so every tier is reachable
            p60 = min(p60, p80 - 1)
            p40 = min(p40, p60 - 1)
            p20 = min(p20, p40 - 1)
            ranges[domain_key] = {
                "excellent": {"min": p80,     "max": 100},
                "good":      {"min": p60,     "max": p80 - 1},
                "average":   {"min": p40,     "max": p60 - 1},
                "fair":      {"min": p20,     "max": p40 - 1},
                "poor":      {"min": 0,       "max": p20 - 1},
            }

        return {
            "ranges": ranges,
            "methodology": "Quintile-based classification (OECD, 2008)",
            "citation": "Nardo, M. et al. (2008). Handbook on Constructing Composite Indicators. OECD Publishing.",
            "n_cities": len(qol_rows),
        }
