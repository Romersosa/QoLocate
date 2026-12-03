"""Household monthly budget estimate per city (panel revision, Nov 2026).

The panel asked that a recommendation consider what a household can actually
afford ("e.g. a PHP 15,000 salary"): rent, transportation, utility bills and
food, not only the city's QoL index. This module turns a user's estimated total
monthly household income and household size into a peso breakdown for one city
and labels it Fits budget / Tight / Over budget.

It is deliberately separate from the QoL index. The index (`scoring.py`) still
describes the CITY; this describes whether THIS HOUSEHOLD can afford to live
there, and only the personalised "Your Match" ranking uses it.

Every constant below carries its source. Update the constant and its comment
together; the manuscript (Ch3, Household Budget Estimate) cites the same values.
"""

from __future__ import annotations

import math
from typing import Any, Dict, Optional

# ---------------------------------------------------------------------------
# Rent — ESTIMATE, one NCR reference figure scaled per city.
#
# No source publishes 2026 rent for all 17 cities (Numbeo has usable rent for
# about 7 of them; listing sites block automated collection). The estimate
# therefore takes the one reliable NCR figure and scales it by each city's
# Cost of Living score, which is itself derived from Numbeo rent indices
# (scripts/seed_cities.py), so the budget and the index agree on which cities
# are expensive.
#
# Reference: Numbeo, "Cost of Living in Manila" (displayCurrency=PHP), last
# updated 13 Nov 2026, 74 contributors / 865 entries in the past 12 months —
# the only NCR page with no low-contributor warning. Retrieved 15 Nov 2026.
#   1-bedroom apartment, outside of centre:  PHP 18,583.33
#   3-bedroom apartment, outside of centre:  PHP 49,866.67
# Numbeo has no 2-bedroom row, so the 2-bedroom reference is the midpoint of
# the 1- and 3-bedroom figures. "Outside of centre" is used because most
# households do not live in a central business district.
#
# Scaling: a higher Cost of Living score means a cheaper city, so the relative
# rent level is (100 - score). The reference figure belongs to the City of
# Manila, whose Cost of Living score is RENT_ANCHOR_COST_LIVING_SCORE:
#   rent(city) = reference x (100 - city score) / (100 - Manila score)
# Rounded to the nearest PHP 100. A 2-bedroom is offered to households of 3
# or more. Which unit is priced is chosen by income: see choose_unit().
# ---------------------------------------------------------------------------
RENT_REF_1BR = 18_583.33
RENT_REF_3BR = 49_866.67
RENT_REF_2BR = (RENT_REF_1BR + RENT_REF_3BR) / 2
RENT_ANCHOR_CITY = "Manila"
RENT_ANCHOR_COST_LIVING_SCORE = 42.0   # Manila's cost_living in scripts/seed_cities.py

# ---------------------------------------------------------------------------
# Low-cost tier: room / small apartment (panel revision, Nov 2026).
#
# Numbeo's apartment rents describe the formal rental market (mostly condo
# listings), so for low- and middle-income households every city came out
# over budget. Most NCR renters actually rent a room or a small unit: the PSA
# 2020 Census of Population and Housing (CPH) puts the NCR modal monthly rent
# band at PHP 2,001-4,000. The per-city figures below are the 2020 average rents
# already used by the Housing domain (data/indicators/metro_manila_indicators.csv,
# column avg_rent_php, PSA 2020 CPH calibrated per city [EST]).
#
# They are brought to 2026 prices with the PSA Consumer Price Index for NCR
# (2018=100), commodity "04.1 Actual Rentals for Housing", all income
# households: PSA OpenSTAT table 0012M4ACP22, "Consumer Price Index for All
# Income Households by Commodity Group (2018=100): January 2018 - October
# 2026" (updated 5 Nov 2026, retrieved 15 Nov 2026).
#   2020 annual average: 104.49    October 2026: 123.2
#   factor = 123.2 / 104.49 = 1.179 (NCR rents rose about 17.9%)
# ---------------------------------------------------------------------------
ROOM_RENT_2020: Dict[str, float] = {
    "Caloocan": 3_000, "Las Piñas": 3_500, "Makati": 6_500, "Malabon": 2_600,
    "Mandaluyong": 4_500, "Manila": 3_800, "Marikina": 3_200, "Muntinlupa": 3_800,
    "Navotas": 2_400, "Parañaque": 4_000, "Pasay": 4_000, "Pasig": 4_500,
    "Pateros": 2_500, "Quezon City": 4_200, "San Juan": 4_800, "Taguig": 5_200,
    "Valenzuela": 2_800,
}
RENT_CPI_2020: Optional[float] = 104.49   # PSA CPI NCR, Actual Rentals for Housing, 2020 average
RENT_CPI_LATEST: Optional[float] = 123.2  # same index, October 2026
RENT_CPI_FACTOR = (RENT_CPI_LATEST / RENT_CPI_2020
                   if RENT_CPI_2020 and RENT_CPI_LATEST else 1.0)

UNIT_ROOM = "room / small apartment"
UNIT_1BR = "studio / 1-bedroom apartment"
UNIT_2BR = "2-bedroom apartment"

RENT_SOURCE = ("Estimate: the largest unit whose rent is within 30% of income, from "
               "PSA 2020 census rents updated with the PSA NCR rent price index "
               "(room / small apartment) or Numbeo Manila rents "
               "(Nov 2026) scaled by each city's Cost of Living score (apartments)")

# ---------------------------------------------------------------------------
# Utilities
# ---------------------------------------------------------------------------
# Meralco typical-household rate, October 2026 billing: PHP 15.0615 per kWh
# (The Philippine Star, Lelis, 14 Oct 2026, "Meralco rates up this month"). Meralco serves all 17 NCR cities.
ELECTRICITY_RATE_PER_KWH = 15.0615
# Meralco's "typical household" reference consumption is 200 kWh/month. PSA
# 2020 CPH puts the NCR average household size at about 4 persons, so the
# estimate scales 200 kWh by household size / 4, with a 100 kWh floor.
ELECTRICITY_KWH_REF = 200.0
WATER_M3_REF = 20.0          # MWSS reference household: 20 cubic metres/month
REF_HOUSEHOLD_SIZE = 4.0
ELECTRICITY_KWH_MIN = 100.0
WATER_M3_MIN = 10.0

# All-in tariff per cubic metre, unsewered customers, first quarter of 2026,
# both from one source: Daily Tribune (Romero-Alcazar, 15 Dec 2025), "Higher
# water tariffs set for Metro Manila".
#   Maynilad (West Zone):     PHP 67.61
#   Manila Water (East Zone): PHP 67.98
WATER_RATE_PER_M3 = {"Maynilad": 67.61, "Manila Water": 67.98}

# MWSS concession areas. Quezon City and Manila are split between both
# concessionaires; they are assigned to the one serving most of their area.
WATER_CONCESSIONAIRE: Dict[str, str] = {
    "Caloocan": "Maynilad",
    "Las Piñas": "Maynilad",
    "Makati": "Manila Water",
    "Malabon": "Maynilad",
    "Mandaluyong": "Manila Water",
    "Manila": "Maynilad",
    "Marikina": "Manila Water",
    "Muntinlupa": "Maynilad",
    "Navotas": "Maynilad",
    "Parañaque": "Maynilad",
    "Pasay": "Maynilad",
    "Pasig": "Manila Water",
    "Pateros": "Manila Water",
    "Quezon City": "Maynilad",
    "San Juan": "Manila Water",
    "Taguig": "Manila Water",
    "Valenzuela": "Maynilad",
}

# ---------------------------------------------------------------------------
# Food — PSA 2023 full-year official poverty statistics: NCR monthly food
# threshold for a family of five, PHP 10,972 (i.e. PHP 2,194.40 per person).
# Verified 15 Nov 2026 in PSA OpenSTAT, Full Year Poverty Statistics, Table 3
# "Annual Per Capita Food Threshold and Subsistence Incidence Among Families"
# (0051F3DF030): NCR 2023 = PHP 26,334 per person per year; x 5 / 12 = 10,972.50.
# This is the cost of a basic nutritionally adequate food basket, so it is a
# floor, and the app labels it as the minimum food cost.
# ---------------------------------------------------------------------------
FOOD_THRESHOLD_FAMILY_OF_5 = 10_972.0
FOOD_PER_PERSON = FOOD_THRESHOLD_FAMILY_OF_5 / 5

# ---------------------------------------------------------------------------
# Transportation — LTFRB traditional jeepney fare, effective Sept 28, 2026 (PNA via SunStar, 29 Sep 2026, "LTFRB sets new PUV rates effective Sept. 28"):
# PHP 14.00 for the first 4 km, PHP 2.00 per succeeding km. One commuting
# earner, a round trip on 22 working days a month. Distance is the straight
# line between city halls times a 1.3 road-circuity factor; trips within the
# home city use 5 km. The cheapest mode is used, so this is a lower bound.
# ---------------------------------------------------------------------------
JEEP_BASE_FARE = 14.0
JEEP_BASE_KM = 4.0
JEEP_PER_KM = 2.0
WORKDAYS_PER_MONTH = 22
ROAD_CIRCUITY = 1.3
INTRA_CITY_KM = 5.0

CITY_COORDS: Dict[str, tuple[float, float]] = {
    "Caloocan": (14.6492, 120.9670),
    "Las Piñas": (14.4445, 120.9939),
    "Makati": (14.5547, 121.0244),
    "Malabon": (14.6625, 120.9567),
    "Mandaluyong": (14.5794, 121.0359),
    "Manila": (14.5995, 120.9842),
    "Marikina": (14.6507, 121.1029),
    "Muntinlupa": (14.4081, 121.0415),
    "Navotas": (14.6667, 120.9500),
    "Parañaque": (14.4793, 121.0198),
    "Pasay": (14.5378, 121.0014),
    "Pasig": (14.5764, 121.0851),
    "Pateros": (14.5446, 121.0685),
    "Quezon City": (14.6760, 121.0437),
    "San Juan": (14.6019, 121.0355),
    "Taguig": (14.5176, 121.0509),
    "Valenzuela": (14.7011, 120.9830),
}

# ---------------------------------------------------------------------------
# Affordability rule (approved by the user, 2026-11-15; leftover margin added
# by the user the same day)
#   Fits budget : rent <= 30% of income AND at least 10% of income left over
#   Tight       : total costs <= income BUT rent > 30% of income,
#                 or less than 10% of income left over
#   Over budget : total costs > income
# The 30% housing-cost ratio is the common affordability benchmark; the 10%
# margin keeps a household with almost nothing left from being called a fit.
# ---------------------------------------------------------------------------
HOUSING_SHARE_LIMIT = 0.30
MIN_LEFTOVER_SHARE = 0.10

STATUS_FITS = "fits"
STATUS_TIGHT = "tight"
STATUS_OVER = "over"
STATUS_LABELS = {
    STATUS_FITS: "Fits budget",
    STATUS_TIGHT: "Tight",
    STATUS_OVER: "Over budget",
}


def _haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = map(math.radians, b)
    h = (math.sin((lat2 - lat1) / 2) ** 2
         + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2)
    return 2 * 6371.0 * math.asin(math.sqrt(h))


def jeep_fare(km: float) -> float:
    extra = max(0.0, math.ceil(km - JEEP_BASE_KM))
    return JEEP_BASE_FARE + extra * JEEP_PER_KM


def commute_km(home_city: str, workplace_city: Optional[str]) -> Optional[float]:
    """Road km one way, or None when there is no Metro Manila commute to price."""
    if not workplace_city or workplace_city not in CITY_COORDS or home_city not in CITY_COORDS:
        return None
    if workplace_city == home_city:
        return INTRA_CITY_KM
    straight = _haversine_km(CITY_COORDS[home_city], CITY_COORDS[workplace_city])
    return max(INTRA_CITY_KM, straight * ROAD_CIRCUITY)


def _scaled(ref: float, cost_living_score: float) -> int:
    relative = (100.0 - float(cost_living_score)) / (100.0 - RENT_ANCHOR_COST_LIVING_SCORE)
    return int(round(ref * relative / 100.0) * 100)


def rent_options(city: str, cost_living_score: float, household_size: int) -> list[tuple[int, str]]:
    """Unit types this household could rent in the city, cheapest first.

    A 2-bedroom is only offered to households of 3 or more. The room tier is
    left out for a city with no census rent figure.
    """
    options: list[tuple[int, str]] = []
    room = ROOM_RENT_2020.get(city)
    if room is not None:
        options.append((int(round(room * RENT_CPI_FACTOR / 100.0) * 100), UNIT_ROOM))
    options.append((_scaled(RENT_REF_1BR, cost_living_score), UNIT_1BR))
    if household_size >= 3:
        options.append((_scaled(RENT_REF_2BR, cost_living_score), UNIT_2BR))
    return sorted(options)


def choose_unit(options: list[tuple[int, str]], monthly_income: float) -> tuple[int, str]:
    """Largest unit whose rent is within the 30% guideline; the cheapest if none is."""
    limit = monthly_income * HOUSING_SHARE_LIMIT
    within = [o for o in options if o[0] <= limit]
    return within[-1] if within else options[0]


def estimate_budget(
    city: str,
    monthly_income: Optional[float],
    household_size: Optional[int] = None,
    workplace_city: Optional[str] = None,
    cost_living_score: Optional[float] = None,
    home_loan: Optional[float] = None,
) -> Optional[Dict[str, Any]]:
    """Monthly cost breakdown for one household in one city.

    Returns None when there is no income to compare against or no Cost of
    Living score to estimate rent from; callers then fall back to the QoL-only
    ranking.
    """
    if not monthly_income or monthly_income <= 0 or cost_living_score is None:
        return None
    size = max(1, int(household_size or 1))

    rent, unit_label = choose_unit(rent_options(city, cost_living_score, size), monthly_income)

    scale = size / REF_HOUSEHOLD_SIZE
    kwh = max(ELECTRICITY_KWH_MIN, ELECTRICITY_KWH_REF * scale)
    m3 = max(WATER_M3_MIN, WATER_M3_REF * scale)
    concessionaire = WATER_CONCESSIONAIRE.get(city, "Maynilad")
    electricity = kwh * ELECTRICITY_RATE_PER_KWH
    water = m3 * WATER_RATE_PER_M3[concessionaire]
    food = FOOD_PER_PERSON * size

    km = commute_km(city, workplace_city)
    transport = jeep_fare(km) * 2 * WORKDAYS_PER_MONTH if km is not None else 0.0
    if workplace_city == "Remote / WFH":
        transport_note = "works from home"
    elif workplace_city == "Outside Metro Manila":
        transport_note = "workplace outside Metro Manila, not estimated"
    elif km is None:
        transport_note = "no workplace given, not estimated"
    else:
        transport_note = f"jeepney round trip to {workplace_city}, about {km:.0f} km each way, 22 workdays"

    items = {
        "rent": round(rent),
        "electricity": round(electricity),
        "water": round(water),
        "food": round(food),
        "transport": round(transport),
    }
    # A home loan on a home elsewhere is still paid after the household moves,
    # so it is a fixed cost on top of rent in every city (housing situation,
    # panel revision Nov 2026). It does not count toward the 30% rent share.
    if home_loan and home_loan > 0:
        items["homeLoan"] = round(home_loan)
    total = sum(items.values())
    leftover = round(monthly_income - total)
    rent_share = rent / monthly_income

    if total > monthly_income:
        status = STATUS_OVER
    elif rent_share > HOUSING_SHARE_LIMIT or leftover < monthly_income * MIN_LEFTOVER_SHARE:
        status = STATUS_TIGHT
    else:
        status = STATUS_FITS

    # Income this household would need for the city to fit the budget with the
    # same unit: costs covered AND rent within 30%. Rounded up to PHP 100.
    income_needed = max(float(total) / (1 - MIN_LEFTOVER_SHARE), rent / HOUSING_SHARE_LIMIT)
    income_needed = int(math.ceil(income_needed / 100.0) * 100)

    return {
        "monthlyIncome": round(monthly_income),
        "householdSize": size,
        "items": items,
        "total": total,
        "leftover": leftover,
        "rentShare": round(rent_share, 3),
        "status": status,
        "statusLabel": STATUS_LABELS[status],
        "unitLabel": unit_label,
        "rentIsEstimate": True,
        "waterProvider": concessionaire,
        "electricityKwh": round(kwh),
        "waterM3": round(m3, 1),
        "transportNote": transport_note,
        "commuteKm": round(km, 1) if km is not None else None,
        "rentSource": RENT_SOURCE,
        "incomeNeeded": income_needed,
        "rentCpiFactor": round(RENT_CPI_FACTOR, 4),
    }


def budget_prompt_line(city: str, b: Dict[str, Any]) -> str:
    """Plain-language block for the LLM, so every peso figure it may quote is in the data."""
    i = b["items"]
    gap = (f"leaves about PHP {b['leftover']:,} a month"
           if b["leftover"] >= 0 else f"is short by about PHP {-b['leftover']:,} a month")
    transport = (f"PHP {i['transport']:,} transportation ({b['transportNote']})"
                 if i["transport"] else f"no transportation cost ({b['transportNote']})")
    km = b.get("commuteKm")
    if km is not None:
        word = "NEAR work (10 km or less)" if km <= 10 else "FAR from work (more than 10 km)"
        transport += f". Distance to work: about {km:.0f} km each way, which counts as {word}"
    return (
        f"Estimated monthly costs for this household in {city}: "
        f"PHP {i['rent']:,} estimated rent for a {b['unitLabel']}, "
        f"PHP {i['electricity']:,} electricity, PHP {i['water']:,} water, "
        f"PHP {i['food']:,} minimum food, {transport}"
        + (f", PHP {i['homeLoan']:,} home loan on the home they already have (still paid after moving)"
           if i.get("homeLoan") else "")
        + ". "
        f"Total PHP {b['total']:,} against a household income of PHP {b['monthlyIncome']:,}, which {gap}. "
        f"Rent takes {round(b['rentShare'] * 100)}% of income. Budget verdict: {b['statusLabel']}."
    )
