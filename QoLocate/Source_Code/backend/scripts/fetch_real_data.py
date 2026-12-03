"""
RETIRED — DO NOT RUN AGAINST THE DATABASE. See the guard in `main()`.

Superseded by `scripts/seed_cities.py`, the canonical pipeline. This script uses
the correct weights, but its STATIC_SCORES table has drifted from the seed
script's corrected values and re-running it silently reverts three fixes:

    Makati      cost_living   38  (correct: 22 — Numbeo rent index 25.05)
    Muntinlupa  urban_dev     70  (correct: 75 — 244-ha Filinvest City CBD)
    Navotas     income     live-computed (correct: 42 — BLGF 2023 ~PhP 1.0B)

It also deletes every `qol_scores` row before reinserting, so a partial failure
mid-run leaves the table empty. If the live PSA/BLGF/Open-Meteo fetches are
wanted again, port them into seed_cities.py rather than reviving this path.

--- original docstring ---
Real data pipeline for QoLocate QoL scores.

Pulls live data from:
  1. PSA OpenSTAT API  — poverty incidence by city (2021)
     https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1E/FY/0041E3DF02A.px
  2. BLGF PDF          — city local revenue FY 2020-2022
     https://blgf.gov.ph/wp-content/uploads/2023/10/Local-Revenue-Collection-City-FY-2020-2022.pdf

Remaining dimensions (health, education, environment, cost of living, urban dev)
use research-based constants from:
  PSA 2024 FLEMMS, MMDA flood data, DENR-EMB PM2.5, Numbeo rent, DOH hospital data.

Run from the backend directory with the venv active:
    python scripts/fetch_real_data.py
"""

import sys, os, io, math, re, unicodedata, time
import requests

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.core.supabase import get_supabase_admin

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
FORCE_UPDATE = True

# Set only by a human who has read the banner above and accepts that this
# reverts the three corrected domain scores listed there.
ALLOW_SCORE_OVERWRITE = False

PSA_API  = "https://openstat.psa.gov.ph/PXWeb/api/v1/en"
BLGF_URL = "https://blgf.gov.ph/wp-content/uploads/2023/10/Local-Revenue-Collection-City-FY-2020-2022.pdf"
UA       = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0 Safari/537.36"

# PSA geolocation codes for NCR cities in table 0041E3DF02A.px
# Discovered by GET /DB/1E/FY/0041E3DF02A.px → variables[0].values/valueTexts
PSA_CITY_CODES = {
    "Manila":      "3",
    "Mandaluyong": "5",
    "Marikina":    "6",
    "Pasig":       "7",
    "Quezon City": "8",
    "San Juan":    "9",
    "Caloocan":    "11",
    "Malabon":     "12",
    "Navotas":     "13",
    "Valenzuela":  "14",
    "Las Piñas":   "16",
    "Makati":      "17",
    "Muntinlupa":  "18",
    "Parañaque":   "19",
    "Pasay":       "20",
    "Pateros":     "21",
    "Taguig":      "22",
}

# ---------------------------------------------------------------------------
# Step 1: Fetch poverty incidence from PSA OpenSTAT API
# ---------------------------------------------------------------------------
def fetch_psa_poverty() -> dict[str, float]:
    """Returns {city_name: poverty_incidence_%} for 2021."""
    print("Fetching poverty data from PSA OpenSTAT...")
    payload = {
        "query": [
            {
                "code": "Geolocation",
                "selection": {
                    "filter": "item",
                    "values": list(PSA_CITY_CODES.values()),
                },
            },
            {
                "code": "Threshold/Incidence/Parameters",
                "selection": {"filter": "item", "values": ["1"]},  # Poverty Incidence %
            },
            {
                "code": "Year",
                "selection": {"filter": "item", "values": ["1"]},  # 2021
            },
        ],
        "response": {"format": "json"},
    }
    r = requests.post(
        f"{PSA_API}/DB/1E/FY/0041E3DF02A.px",
        json=payload,
        timeout=20,
    )
    r.raise_for_status()
    import json as _json
    data = _json.loads(r.content.decode("utf-8-sig"))

    # Build a reverse map: code → city name
    code_to_city = {v: k for k, v in PSA_CITY_CODES.items()}

    result = {}
    for row in data["data"]:
        geo_code = row["key"][0]
        raw = row["values"][0]
        city = code_to_city.get(geo_code)
        if city and raw not in ("..", "-", ""):
            result[city] = float(raw)

    print(f"  Got PSA poverty data for {len(result)} cities.")
    for city, pov in sorted(result.items(), key=lambda x: x[1]):
        print(f"    {city:15s} {pov:.1f}%")
    return result


# ---------------------------------------------------------------------------
# Step 2: Fetch and parse BLGF PDF for LGU local revenue
# ---------------------------------------------------------------------------
def fetch_blgf_revenue() -> dict[str, float]:
    """
    Returns {city_name: local_revenue_2022_php}.
    Downloads the BLGF PDF and extracts NCR city rows.
    Falls back to hardcoded confirmed values if parsing fails.
    """
    # Hardcoded fallback (confirmed from PDF by research agent)
    CONFIRMED = {
        "Quezon City": 18_949_428_326,
        "Makati":      12_896_852_012,
        "Taguig":      10_553_728_187,
        "Pasig":        9_602_679_985,
        "Manila":       9_067_496_023,
        "Parañaque":    5_660_418_050,
        "Caloocan":     3_052_949_904,
        "Las Piñas":    2_170_000_000,  # 2023 PhP 2.52B (Inquirer/BLGF) / 1.16 growth
    }

    print("Fetching BLGF local revenue PDF...")
    try:
        import pdfplumber
        r = requests.get(BLGF_URL, headers={"User-Agent": UA}, timeout=30)
        r.raise_for_status()

        city_names = list(PSA_CITY_CODES.keys())
        # Normalise for fuzzy matching — decompose ñ→n, strip non-ascii
        def norm(s):
            # NFKD decomposes ñ into n + combining tilde, then we strip non a-z
            s = unicodedata.normalize("NFKD", s)
            return re.sub(r"[^a-z]", "", s.lower())
        norm_map = {norm(c): c for c in city_names}
        # PDF ligature alias: pdfplumber renders "ñ" as "fi" → "Las Pifias"
        norm_map["laspifias"] = "Las Piñas"

        revenue = {}
        # Pattern: "NCR Metro Manila {City} City {2020} {2021} {2022} ..."
        # The 2022 value is the 3rd number on the line.
        NUMBER_RE = re.compile(r"[\d,]+")
        with pdfplumber.open(io.BytesIO(r.content)) as pdf:
            for page in pdf.pages:
                text = page.extract_text() or ""
                for line in text.split("\n"):
                    if "NCR" not in line:
                        continue
                    # Strip the "NCR Metro Manila" prefix and "City/Municipality" suffix
                    name_part = re.sub(r"NCR\s+Metro\s+Manila\s*", "", line, flags=re.I)
                    name_part = re.sub(r"\s*(city|municipality)\b.*", "", name_part, flags=re.I).strip()
                    key = norm(name_part)
                    matched = norm_map.get(key)
                    if not matched:
                        for k, v in norm_map.items():
                            if k and len(k) > 3 and k in key:
                                matched = v
                                break
                    if matched:
                        # Extract all numbers from the line, take the 3rd (2022 value)
                        nums = [n.replace(",", "").replace(" ", "") for n in NUMBER_RE.findall(line)]
                        nums = [n for n in nums if len(n) >= 7]
                        if len(nums) >= 3:
                            revenue[matched] = float(nums[2])  # 2022 column

        if len(revenue) >= 10:
            # Fill any missing with confirmed values
            for city, val in CONFIRMED.items():
                revenue.setdefault(city, val)
            print(f"  Parsed BLGF PDF: got revenue for {len(revenue)} cities.")
        else:
            print(f"  PDF parsing got only {len(revenue)} cities — using confirmed fallback values.")
            revenue = dict(CONFIRMED)

    except Exception as e:
        print(f"  PDF fetch/parse error ({e}) — using confirmed fallback values.")
        revenue = dict(CONFIRMED)

    # Fill remaining cities with NCR median estimate
    ncr_median = 4_500_000_000  # ~PhP 4.5B
    for city in PSA_CITY_CODES:
        if city not in revenue:
            revenue[city] = ncr_median
            print(f"  {city}: no BLGF data, using NCR median estimate")

    for city, rev in sorted(revenue.items(), key=lambda x: -x[1]):
        print(f"    {city:15s} PhP {rev/1e9:.2f}B")

    return revenue


# ---------------------------------------------------------------------------
# Step 3: Fetch PM2.5 air quality from Open-Meteo (free, no key)
# ---------------------------------------------------------------------------
# City center coordinates (from seed_cities.py)
CITY_COORDS = {
    "Makati":      (14.5547, 121.0244),
    "Quezon City": (14.6760, 121.0437),
    "Manila":      (14.5995, 120.9842),
    "Taguig":      (14.5176, 121.0509),
    "Pasig":       (14.5764, 121.0851),
    "Pasay":       (14.5378, 121.0014),
    "Mandaluyong": (14.5794, 121.0359),
    "Marikina":    (14.6507, 121.1029),
    "Parañaque":   (14.4793, 121.0198),
    "Las Piñas":   (14.4445, 120.9939),
    "Muntinlupa":  (14.4081, 121.0415),
    "Caloocan":    (14.6492, 120.9670),
    "Valenzuela":  (14.7011, 120.9830),
    "Malabon":     (14.6625, 120.9567),
    "Navotas":     (14.6667, 120.9500),
    "San Juan":    (14.6019, 121.0355),
    "Pateros":     (14.5446, 121.0685),
}

AQ_API = "https://air-quality-api.open-meteo.com/v1/air-quality"


def fetch_air_quality() -> dict[str, float]:
    """
    Returns {city_name: avg_pm2_5_µg/m³} using Open-Meteo Air Quality API.
    Uses 90-day rolling average for stability.
    Falls back to static estimates on failure.
    """
    # Static fallback PM2.5 values (µg/m³) from IQAir / DENR-EMB annual reports
    FALLBACK_PM25 = {
        "Makati": 14.0, "Quezon City": 19.0, "Manila": 22.0, "Taguig": 13.0,
        "Pasig": 12.5, "Pasay": 16.0, "Mandaluyong": 15.0, "Marikina": 16.5,
        "Parañaque": 13.0, "Las Piñas": 17.0, "Muntinlupa": 10.0,
        "Caloocan": 24.0, "Valenzuela": 19.0, "Malabon": 17.0,
        "Navotas": 17.0, "San Juan": 14.5, "Pateros": 14.5,
    }

    print("Fetching PM2.5 air quality from Open-Meteo...")
    result = {}
    for city, (lat, lon) in CITY_COORDS.items():
        try:
            r = requests.get(AQ_API, params={
                "latitude": lat, "longitude": lon,
                "hourly": "pm2_5",
                "past_days": 90,
                "forecast_days": 0,
            }, timeout=15)
            r.raise_for_status()
            vals = [v for v in r.json()["hourly"]["pm2_5"] if v is not None]
            if vals:
                result[city] = round(sum(vals) / len(vals), 1)
            else:
                result[city] = FALLBACK_PM25[city]
                print(f"    {city}: no PM2.5 readings, using fallback")
            # Be polite to the free API
            time.sleep(0.3)
        except Exception as e:
            result[city] = FALLBACK_PM25[city]
            print(f"    {city}: API error ({e}), using fallback")

    print(f"  Got PM2.5 data for {len(result)} cities.")
    for city, pm in sorted(result.items(), key=lambda x: x[1]):
        print(f"    {city:15s} {pm:>5.1f} µg/m³")
    return result


# ---------------------------------------------------------------------------
# Research-based constants for dimensions not available via API
# Sources: PSA 2024 FLEMMS, MMDA, DOH, Numbeo
# ---------------------------------------------------------------------------
STATIC_SCORES = {
    # name:          health  urban_dev  education  environment  cost_living
    "Makati":        (87,    82,        89,        62,          38),
    "Quezon City":   (88,    80,        85,        47,          60),
    "Manila":        (85,    60,        83,        15,          42),
    "Taguig":        (62,    85,        89,        64,          30),
    "Pasig":         (75,    78,        86,        67,          50),
    "Pasay":         (65,    70,        92,        56,          52),
    "Mandaluyong":   (68,    72,        80,        58,          58),
    "Marikina":      (78,    65,        86,        55,          70),
    "Parañaque":     (68,    68,        84,        65,          62),
    "Las Piñas":     (70,    62,        83,        52,          68),
    "Muntinlupa":    (70,    70,        85,        91,          60),
    "Caloocan":      (72,    55,        79,        18,          70),
    "Valenzuela":    (72,    60,        82,        48,          72),
    "Malabon":       (58,    52,        77,        53,          72),
    "Navotas":       (48,    48,        79,        53,          75),
    "San Juan":      (65,    68,        88,        61,          62),
    "Pateros":       (45,    45,        90,        61,          78),
}

WEIGHTS = dict(housing=0.15, income=0.20, health=0.15,
               urban_dev=0.15, education=0.15, environment=0.10, cost_living=0.10)


# ---------------------------------------------------------------------------
# Normalization helpers
# ---------------------------------------------------------------------------
def normalize_poverty(poverty: dict[str, float]) -> dict[str, float]:
    """Lower poverty % → higher housing score. Range 40–95."""
    vals = list(poverty.values())
    lo, hi = min(vals), max(vals)
    scores = {}
    for city, pov in poverty.items():
        if hi == lo:
            scores[city] = 67.5
        else:
            scores[city] = round(95 - (pov - lo) / (hi - lo) * 55, 1)
    return scores


def normalize_revenue(revenue: dict[str, float]) -> dict[str, float]:
    """Log-normalize LGU revenue to 30–100 range."""
    log_vals = {c: math.log(max(v, 1)) for c, v in revenue.items()}
    lo = min(log_vals.values())
    hi = max(log_vals.values())
    scores = {}
    for city, lv in log_vals.items():
        if hi == lo:
            scores[city] = 65
        else:
            scores[city] = round(30 + (lv - lo) / (hi - lo) * 70, 1)
    return scores


def normalize_pm25(pm25: dict[str, float]) -> dict[str, float]:
    """
    Convert PM2.5 µg/m³ → environment score (0–100).
    Lower PM2.5 = better air = higher score.
    WHO guideline: 5 µg/m³ (annual mean).
    Scale: 0 µg/m³ → 100, ≥35 µg/m³ → 10 (clamped).
    """
    scores = {}
    for city, pm in pm25.items():
        clamped = max(0.0, min(pm, 35.0))
        # Linear inverse: 0 → 100, 35 → 10
        scores[city] = round(100 - (clamped / 35.0) * 90, 1)
    return scores


def build_qol(city: str, housing: float, income: float, env_score: float) -> dict:
    hl, ud, ed, _env_static, cl = STATIC_SCORES[city]
    env = env_score  # live PM2.5-based score replaces static constant
    overall = round(
        housing * WEIGHTS["housing"]
        + income  * WEIGHTS["income"]
        + hl      * WEIGHTS["health"]
        + ud      * WEIGHTS["urban_dev"]
        + ed      * WEIGHTS["education"]
        + env     * WEIGHTS["environment"]
        + cl      * WEIGHTS["cost_living"],
        1,
    )
    return {
        "overall_score":      overall,
        "housing_score":      housing,
        "income_score":       income,
        "health_score":       float(hl),
        "urban_dev_score":    float(ud),
        "education_score":    float(ed),
        "environment_score":  float(env),
        "cost_living_score":  float(cl),
        "year": 2024,
    }


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    if not ALLOW_SCORE_OVERWRITE:
        raise RuntimeError(
            "fetch_real_data.py is retired and refuses to write qol_scores. Its "
            "STATIC_SCORES table has drifted from seed_cities.py and re-running "
            "it reverts the Makati cost_living, Muntinlupa urban_dev and Navotas "
            "income corrections. Use scripts/seed_cities.py — the canonical "
            "pipeline. To override deliberately, read the banner at the top of "
            "this file and set ALLOW_SCORE_OVERWRITE = True."
        )

    poverty  = fetch_psa_poverty()
    revenue  = fetch_blgf_revenue()
    pm25     = fetch_air_quality()

    housing_scores = normalize_poverty(poverty)
    income_scores  = normalize_revenue(revenue)
    env_scores     = normalize_pm25(pm25)

    cities = list(PSA_CITY_CODES.keys())

    print("\nComputed QoL scores:")
    print(f"  {'City':15s}  {'Housing':>7}  {'Income':>7}  {'Env':>5}  {'Overall':>8}")
    print(f"  {'-'*15}  {'-'*7}  {'-'*7}  {'-'*5}  {'-'*8}")

    qol_data = {}
    for city in cities:
        h = housing_scores.get(city, 67.5)
        inc = income_scores.get(city, 65.0)
        env = env_scores.get(city, 50.0)
        qol_data[city] = build_qol(city, h, inc, env)
        q = qol_data[city]
        print(f"  {city:15s}  {h:>7.1f}  {inc:>7.1f}  {env:>5.1f}  {q['overall_score']:>8.1f}")

    # Update Supabase
    print("\nUpdating Supabase...")
    supabase = get_supabase_admin()
    all_cities = supabase.table("cities").select("id, name").execute().data
    city_map = {row["name"]: row["id"] for row in all_cities}

    if FORCE_UPDATE:
        ids = [r["id"] for r in supabase.table("qol_scores").select("id").execute().data]
        if ids:
            supabase.table("qol_scores").delete().in_("id", ids).execute()
            print(f"  Deleted {len(ids)} existing rows.")

    rows = []
    for city, scores in qol_data.items():
        city_id = city_map.get(city)
        if city_id:
            rows.append({"city_id": city_id, **scores})

    result = supabase.table("qol_scores").insert(rows).execute()
    print(f"  Inserted {len(result.data)} rows with real data.")
    print("\nDone.")


if __name__ == "__main__":
    main()
