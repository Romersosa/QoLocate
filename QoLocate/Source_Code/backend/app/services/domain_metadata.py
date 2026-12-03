"""
Static metadata for each QoL domain.

Provides formula descriptions, data sources, normalization methods,
and international standard references for full score traceability.

This text is shown to users beside the score it describes, so it MUST describe
the method that `scripts/seed_cities.py` — the canonical pipeline — actually
used. It has drifted before: the environment entry documented a pure PM2.5
formula belonging to the retired `fetch_real_data.py`, while the displayed score
came from a green-space / flood-risk / PM2.5 composite. Update this file and
seed_cities.py together.
"""

DOMAIN_METADATA = {
    "housing": {
        "label": "Housing & Living",
        "description": "Measures housing affordability and living conditions based on city-level poverty incidence.",
        "primary_indicator": "Poverty Incidence (%)",
        "formula_description": "score = 95 - (poverty% - 0.4) / 9.3 * 55",
        "formula_plain": (
            "Cities with lower poverty incidence receive higher scores. "
            "The lowest observed poverty rate in NCR (0.4%, San Juan) maps to a score of 95, "
            "while the highest (~9.7%) maps to a score of 40. "
            "The formula linearly rescales poverty incidence within this observed range."
        ),
        "normalization_method": "Linear min-max rescaling on observed NCR poverty incidence range (0.4% - 9.7%)",
        "data_source": {
            "name": "Philippine Statistics Authority (PSA)",
            "dataset": "City and Municipal-Level Poverty Estimates (Small Area Estimates)",
            "year": 2024,
            "url": "https://openstat.psa.gov.ph",
            "type": "Poverty Incidence Survey"
        },
        "international_reference": (
            "OECD & JRC (2008). Handbook on Constructing Composite Indicators: "
            "Methodology and User Guide. https://doi.org/10.1787/9789264043466-en"
        ),
        "csv_indicators": ["homeownership_rate", "avg_rent_php"],
        "score_field": "housingScore",
    },
    "income": {
        "label": "Income & Employment",
        "description": "Measures local economic capacity based on LGU annual revenue income using logarithmic normalization.",
        "primary_indicator": "LGU Annual Revenue (PhP)",
        "formula_description": "score = 30 + (log(revenue) - log(min)) / (log(max) - log(min)) * 70",
        "formula_plain": (
            "City LGU revenue is log-transformed to account for the wide range across NCR cities, "
            "then linearly scaled to a 30–100 range. Logarithmic normalization prevents "
            "high-revenue cities like Quezon City from compressing all other cities into a narrow band. "
            "This follows the UNDP Human Development Index approach to income normalization."
        ),
        "normalization_method": "Logarithmic min-max normalization (log transformation followed by linear rescaling to 30–100)",
        "data_source": {
            "name": "Bureau of Local Government Finance (BLGF)",
            "dataset": "LGU Statement of Receipts and Expenditures (SRE)",
            "year": 2025,
            "url": "https://blgf.gov.ph",
            "type": "Local Government Revenue Collection Report"
        },
        "international_reference": (
            "UNDP (2024). Human Development Index Technical Notes — logarithmic income normalization. "
            "https://hdr.undp.org/sites/default/files/2023-24_HDR/hdr2023-24_technical_notes.pdf"
        ),
        "csv_indicators": ["median_household_income_php", "employment_rate"],
        "score_field": "incomeScore",
    },
    "health": {
        "label": "Health & Healthcare",
        "description": "Measures healthcare accessibility based on hospital bed capacity and health facility density per city.",
        "primary_indicator": "Hospital Beds per 10,000 population",
        "formula_description": "Research-based composite score from hospital bed density and health facility counts",
        "formula_plain": (
            "Scores are derived from DOH hospital bed counts and health facility density per city. "
            "Cities with higher hospital bed-to-population ratios and more health facilities "
            "per capita receive higher scores. Values are benchmarked against the DOH standard "
            "of 1 Rural Health Unit per 20,000 population and WHO recommended bed density thresholds."
        ),
        "normalization_method": "Research-based composite scoring from multiple health infrastructure indicators",
        "data_source": {
            "name": "Department of Health (DOH)",
            "dataset": "Health Facilities Database (HFDB) and Hospital Bed Counts",
            "year": 2025,
            "url": "https://doh.gov.ph",
            "type": "Health Infrastructure Registry"
        },
        "international_reference": (
            "WHO (2010). Monitoring the Building Blocks of Health Systems: "
            "A Handbook of Indicators and Their Measurement Strategies. "
            "https://iris.who.int/handle/10665/258734"
        ),
        "csv_indicators": ["hospital_beds_per_10k", "health_facilities_per_10k"],
        "score_field": "healthScore",
    },
    "urban_development": {
        "label": "Urban Development",
        "description": "Measures infrastructure quality, commercial development density, and transportation connectivity.",
        "primary_indicator": "Road Network Density (km/km²)",
        "formula_description": "Research-based composite score from infrastructure, commercial density, and transport indicators",
        "formula_plain": (
            "Scores are derived from a composite assessment of commercial development density, "
            "road network coverage, and infrastructure quality per city. "
            "Cities with major CBDs (e.g., Makati, Taguig BGC), higher road density, "
            "and better transport connectivity score higher. Values are benchmarked against "
            "UN-Habitat urban infrastructure standards."
        ),
        "normalization_method": "Research-based composite scoring from multiple urban infrastructure indicators",
        "data_source": {
            "name": "MMDA / DPWH",
            "dataset": "Metro Manila Road Network and Infrastructure Data",
            "year": 2025,
            "url": "https://mmda.gov.ph",
            "type": "Urban Infrastructure Assessment"
        },
        "international_reference": (
            "UN-Habitat (2016). City Prosperity Index Methodology and Metadata. "
            "https://unhabitat.org/the-city-prosperity-initiative"
        ),
        "csv_indicators": ["road_density_km_per_sqkm"],
        "score_field": "urbanDevScore",
    },
    "education": {
        "label": "Education & Human Capital",
        "description": "Measures educational attainment based on functional literacy rates and school accessibility.",
        "primary_indicator": "Functional Literacy Rate (%)",
        "formula_description": "Research-based composite score from literacy rates and school density",
        "formula_plain": (
            "Scores are derived from PSA functional literacy rates (FLEMMS) and DepEd school density "
            "per 10,000 population. Cities with higher literacy rates and better school-to-population "
            "ratios receive higher scores. Note that the 2024 FLEMMS round redefined functional "
            "literacy to require reading comprehension, not just reading and writing — this cut the "
            "national rate to 70.8%, with Metro Manila just under 80%. Figures from 2019 and earlier "
            "(around 96%) measured a different thing and are not comparable."
        ),
        "normalization_method": "Research-based composite scoring from literacy and school density indicators",
        "data_source": {
            "name": "Philippine Statistics Authority (PSA)",
            "dataset": "Functional Literacy, Education and Mass Media Survey (FLEMMS 2024 Results, released April 2025)",
            "year": 2025,
            "url": "https://psa.gov.ph",
            "type": "National Literacy Survey"
        },
        "international_reference": (
            "UNESCO (2015). Education for All Global Monitoring Report. "
            "https://en.unesco.org/gem-report/"
        ),
        "csv_indicators": ["literacy_rate", "schools_per_10k"],
        "score_field": "educationScore",
    },
    "environment": {
        "label": "Environment & Urban Space",
        "description": "Measures environmental quality based on air pollution levels (PM2.5) from real-time monitoring data.",
        "primary_indicator": "PM2.5 Concentration (µg/m³) with green space and flood risk",
        "formula_description": "score = green space (max 40) + flood-risk safety (max 40) + air quality (max 20)",
        "formula_plain": (
            "Three environmental sub-scores are added together. Green space per capita contributes "
            "up to 40 points, the share of barangays outside MMDA flood-risk areas up to 40 points, "
            "and PM2.5 air quality the remaining 20. A city needs all three to score well: clean air "
            "alone will not offset heavy flooding or an absence of parks. "
            "The WHO guideline for annual mean PM2.5 is 5 µg/m³, and Metro Manila averages about 20."
        ),
        "normalization_method": "Additive composite of three sub-scores (green space 40 + flood risk 40 + PM2.5 20)",
        "data_source": {
            "name": "DENR-EMB, MMDA and Open-Meteo",
            "dataset": "DENR green space estimates, MMDA flood-risk barangay counts, PM2.5 averages",
            "year": 2025,
            "url": "https://open-meteo.com/en/docs/air-quality-api",
            "type": "Government environmental statistics + atmospheric reanalysis (~11 km grid)"
        },
        "international_reference": (
            "WHO (2021). WHO Global Air Quality Guidelines: Particulate Matter (PM2.5 and PM10). "
            "https://www.who.int/publications/i/item/9789240034228"
        ),
        "csv_indicators": ["green_space_sqm_per_capita", "air_quality_index"],
        "score_field": "environmentScore",
    },
    "cost_of_living": {
        "label": "Cost of Living",
        "description": "Measures daily living expenses and housing affordability based on rent indices and consumer price data.",
        "primary_indicator": "Cost of Living Index (Manila = 100 baseline)",
        "formula_description": "Research-based composite score from rent indices and consumer price surveys",
        "formula_plain": (
            "Scores are derived from Numbeo rent indices (2024–2026) and local consumer price data. "
            "Lower cost of living results in a higher score, reflecting greater affordability. "
            "Cities like Makati with high rent indices (25.05) score lowest, "
            "while cities with lower living costs score higher. "
            "Note: a low score means expensive, not poor quality."
        ),
        "normalization_method": "Research-based inverse scoring from rent and consumer price indices",
        "data_source": {
            "name": "Numbeo / PSA Consumer Price Index",
            "dataset": "Cost of Living and Rent Indices",
            "year": 2025,
            "url": "https://www.numbeo.com/cost-of-living/",
            "type": "Crowd-sourced Cost of Living Survey + Official CPI"
        },
        "international_reference": (
            "Economist Intelligence Unit (2024). Worldwide Cost of Living Survey Methodology. "
            "https://www.eiu.com/n/campaigns/worldwide-cost-of-living/"
        ),
        "csv_indicators": ["cost_of_living_index"],
        "score_field": "costLivingScore",
    },
}


# Valid domain keys for validation
VALID_DOMAINS = set(DOMAIN_METADATA.keys())
