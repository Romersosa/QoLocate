import csv
import os
from typing import Dict, Any, List

from app.core.supabase import get_supabase_admin
from app.services.city_service import CityService, _format_qol
from app.services.domain_metadata import DOMAIN_METADATA, VALID_DOMAINS

INDICATORS_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data", "indicators", "metro_manila_indicators.csv"
)

# Domain/indicator metadata. 5th field = complement label (for % indicators) or None.
#
# The `source` string is shown to users beside the value, so it must name the
# dataset the number in metro_manila_indicators.csv actually came from. Three
# of these previously disagreed with that CSV's own header and with
# domain_metadata.py — literacy in particular was attributed to "PSA 2020
# Census" here, "FLEMMS 2019" in the CSV and "FLEMMS 2024" in domain_metadata,
# for one and the same number. Keep all three in step when editing.
INDICATOR_META = {
    "homeownership_rate":          ("housing",           "Home Ownership Rate",          "%",            "PSA 2020 Census",        "Renter / Non-Owner Rate"),
    "avg_rent_php":                ("housing",           "Average Rent",                 "PHP/month",    "PSA 2020 Census",        None),
    "median_household_income_php": ("income",            "Median Household Income",      "PHP/month",    "PSA FIES 2021",          None),
    "employment_rate":             ("income",            "Employment Rate",              "%",            "PSA LFS 2023",           "Unemployment Rate"),
    "hospital_beds_per_10k":       ("health",            "Hospital Beds per 10,000",     "beds",         "PSA/DOH 2022",           None),
    "health_facilities_per_10k":   ("health",            "Health Facilities per 10,000", "facilities",   "DOH HFDB",               None),
    "literacy_rate":               ("education",         "Functional Literacy Rate",     "%",            "PSA FLEMMS 2024",        "Functional Illiteracy Rate"),
    "schools_per_10k":             ("education",         "Schools per 10,000",           "schools",      "DepEd NCR",              None),
    "green_space_sqm_per_capita":  ("environment",       "Green Space per Capita",       "m²/person",    "GeoJournal 2024",        None),
    "air_quality_index":           ("environment",       "Air Quality Score (derived)",  "index",        "Derived from DENR-EMB",  None),
    "cost_of_living_index":        ("cost_of_living",    "Cost of Living Index",         "index",        "Numbeo (Manila = 100)",  None),
    "road_density_km_per_sqkm":    ("urban_development", "Road Network Density",         "km/km²",       "MMDA",                   None),
}

# Cache loaded indicators in memory
_indicators_cache: Dict[str, Dict] = {}


def _load_indicators() -> Dict[str, Dict]:
    """Load indicators CSV into a dict keyed by city name."""
    global _indicators_cache
    if _indicators_cache:
        return _indicators_cache

    if not os.path.exists(INDICATORS_FILE):
        return {}

    with open(INDICATORS_FILE, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(row for row in f if not row.startswith("#"))
        for row in reader:
            _indicators_cache[row["city_name"]] = row

    return _indicators_cache


class QoLService:
    def __init__(self):
        self.city_service = CityService()

    def _db(self):
        return get_supabase_admin()

    async def get_city_qol(self, city_id: str) -> Dict[str, Any]:
        """Get QoL index for a specific city."""
        result = self._db().table("qol_scores").select("*").eq("city_id", city_id).execute()
        if not result.data:
            raise ValueError(f"No QoL data for city {city_id}")
        return _format_qol(result.data[0])

    async def get_city_indicators(self, city_id: str) -> List[Dict[str, Any]]:
        """Get real indicators for a specific city from the CSV."""
        city = await self.city_service.get_city(city_id)
        city_name = city["name"]

        all_indicators = _load_indicators()
        row = all_indicators.get(city_name)

        if not row:
            return []

        indicators = []
        for col_name, (domain, label, unit, source, complement_label) in INDICATOR_META.items():
            if col_name in row:
                base_value = float(row[col_name])
                indicators.append({
                    "id": f"ind-{city_id}-{col_name}",
                    "cityId": city_id,
                    "domain": domain,
                    "indicator_name": label,
                    "value": base_value,
                    "unit": unit,
                    "source": source,
                    "year": 2024,
                })
                if complement_label:
                    indicators.append({
                        "id": f"ind-{city_id}-{col_name}-complement",
                        "cityId": city_id,
                        "domain": domain,
                        "indicator_name": complement_label,
                        "value": round(100.0 - base_value, 1),
                        "unit": "%",
                        "source": source,
                        "year": 2024,
                    })

        return indicators

    async def get_domain_detail(self, city_id: str, domain_key: str) -> Dict[str, Any]:
        """Get full domain detail: score, metadata, formula, sources, indicators."""
        if domain_key not in VALID_DOMAINS:
            raise ValueError(f"Invalid domain: {domain_key}. Valid: {', '.join(VALID_DOMAINS)}")

        meta = DOMAIN_METADATA[domain_key]

        # Get city info + QoL score
        city = await self.city_service.get_city(city_id)
        qol = await self.get_city_qol(city_id)
        score = qol.get(meta["score_field"], 0)

        # Get indicators filtered to this domain
        all_indicators = await self.get_city_indicators(city_id)
        domain_indicators = [ind for ind in all_indicators if ind["domain"] == domain_key]

        return {
            "domain": domain_key,
            "label": meta["label"],
            "score": score,
            "city_name": city["name"],
            "description": meta["description"],
            "primary_indicator": meta["primary_indicator"],
            "formula_description": meta["formula_description"],
            "formula_plain": meta["formula_plain"],
            "normalization_method": meta["normalization_method"],
            "data_source": meta["data_source"],
            "international_reference": meta["international_reference"],
            "indicators": domain_indicators,
        }

    async def get_rankings(self, domain: str = "overall") -> List[Dict[str, Any]]:
        """Get city rankings by domain."""
        cities = await self.city_service.get_cities_with_qol()

        domain_map = {
            "overall":           "overallScore",
            "housing":           "housingScore",
            "income":            "incomeScore",
            "health":            "healthScore",
            "urban_development": "urbanDevScore",
            "education":         "educationScore",
            "environment":       "environmentScore",
            "cost_of_living":    "costLivingScore",
        }
        score_field = domain_map.get(domain, "overallScore")

        return sorted(
            [c for c in cities if c.get("qolIndex")],
            key=lambda x: x["qolIndex"][score_field],
            reverse=True,
        )
