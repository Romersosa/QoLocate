"""Insert normalization comparison section into QoLocate.docx"""
import sys
import copy
import os

sys.stdout.reconfigure(encoding='utf-8')

from docx import Document
from docx.oxml.ns import qn

DOCX_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "DOCX", "QoLocate.docx")

doc = Document(DOCX_PATH)

# Find insertion point: before "System design specification"
insert_idx = None
for i, para in enumerate(doc.paragraphs):
    if 'System design specification' in para.text:
        insert_idx = i
        break

if insert_idx is None:
    print("ERROR: Could not find 'System design specification'")
    sys.exit(1)

print(f"Inserting before paragraph {insert_idx}: '{doc.paragraphs[insert_idx].text[:60]}'")

# Map style names to style IDs
style_map = {}
for s in doc.styles:
    style_map[s.name] = s.style_id

print(f"Available styles: {list(style_map.keys())[:15]}")

paragraphs_to_insert = [
    ("Heading 2", "Domain score normalization and formula comparison"),

    ("Body of Research",
     "To convert raw indicator values into comparable 0\u2013100 domain scores, QoLocate applies "
     "normalization techniques that are aligned with established international frameworks. This "
     "section presents the normalization formulas used for each domain type, compares them against "
     "two to three alternative approaches from international literature, and justifies the selected method."),

    ("Body of Research",
     "Linear Min-Max Normalization (Housing Domain). The Housing domain score is derived from "
     "city-level poverty incidence published by the Philippine Statistics Authority (PSA, 2025). "
     "Raw poverty rates are transformed into scores using linear min-max normalization with inversion, "
     "where lower poverty corresponds to a higher quality-of-life score. The QoLocate formula is: "
     "score = 95 \u2212 ((poverty% \u2212 X_min) / (X_max \u2212 X_min)) \u00d7 55, where X_min = 0.4% "
     "(lowest observed in NCR, San Juan) and X_max = 9.7% (highest observed), producing scores in the "
     "range 40 to 95."),

    ("Body of Research",
     "The OECD Handbook on Constructing Composite Indicators (OECD & JRC, 2008) recommends the standard "
     "min-max formula: score = (X \u2212 X_min) / (X_max \u2212 X_min) \u00d7 100, which normalizes to a "
     "0\u2013100 range using observed minimum and maximum values. QoLocate adapts this by applying "
     "inversion (since lower poverty is desirable) and narrowing the output range to 40\u201395 to avoid "
     "extreme floor and ceiling effects that would compress meaningful variation between cities with "
     "similar poverty rates. An alternative approach, z-score normalization, converts values to standard "
     "deviations from the mean (Dobrowolska & Kopczewska, 2024). However, z-scores produce negative "
     "values and have no fixed bounds, making them less intuitive for end-user display in a mobile "
     "application where scores should be immediately interpretable on a 0\u2013100 scale. QoLocate "
     "adopts the OECD min-max approach with bounded output (40\u201395) to ensure that all cities receive "
     "meaningful, non-zero scores while preserving the relative ranking. The bounded range prevents "
     "score compression at the extremes, a common issue noted by Bovk\u0131r (2022) in urban QoL "
     "assessments that use unbounded normalization."),

    ("Body of Research",
     "Logarithmic Normalization (Income Domain). The Income domain score is derived from LGU annual "
     "revenue data published by the Bureau of Local Government Finance (BLGF). Revenue values across "
     "NCR cities span a wide range, from approximately PhP 1.0 billion for Navotas to PhP 27.4 billion "
     "for Quezon City, which necessitates logarithmic transformation before normalization. The QoLocate "
     "formula is: score = 30 + ((log(revenue) \u2212 log(min)) / (log(max) \u2212 log(min))) \u00d7 70, "
     "producing scores in the range 30 to 100."),

    ("Body of Research",
     "The UNDP Human Development Index uses logarithmic normalization for its income dimension "
     "(UNDP, 2024), applying log transformation because income has diminishing returns: doubling income "
     "at the low end matters more than doubling income at the high end. QoLocate follows the same "
     "rationale, as log transformation prevents Quezon City\u2019s PhP 27.4 billion revenue from "
     "compressing all 16 other cities into a narrow score band. Without log transformation, applying "
     "standard linear min-max would assign Quezon City a score of 100 while 14 of 17 cities would "
     "score below 20, producing a distribution that fails to differentiate among the majority of Metro "
     "Manila cities. QoLocate adopts logarithmic normalization consistent with the UNDP HDI methodology "
     "because it preserves meaningful variation across the full range of city revenues. The 30\u2013100 "
     "output range ensures that even the lowest-revenue city receives a non-trivial score, reflecting "
     "that all NCR cities maintain functioning local economies."),

    ("Body of Research",
     "Inverse Linear Normalization with Threshold (Environment Domain). The Environment domain score "
     "is derived from 90-day rolling average PM2.5 concentrations obtained from the Open-Meteo Air "
     "Quality API, which provides CAMS European Reanalysis data at approximately 11 km grid resolution. "
     "The QoLocate formula is: score = 100 \u2212 (clamp(PM2.5, 0, 35) / 35) \u00d7 90, where a PM2.5 "
     "concentration of 0 \u00b5g/m\u00b3 yields a score of 100, while 35 \u00b5g/m\u00b3 or above yields "
     "a score of 10."),

    ("Body of Research",
     "The WHO Global Air Quality Guidelines (WHO, 2021) set the annual mean PM2.5 guideline at "
     "5 \u00b5g/m\u00b3 and define interim targets at 10, 15, 25, and 35 \u00b5g/m\u00b3. A strict "
     "WHO-based scoring would assign maximum scores only to cities below 5 \u00b5g/m\u00b3, a threshold "
     "that no Metro Manila city currently meets. Using the WHO interim target of 35 \u00b5g/m\u00b3 as "
     "the upper bound allows QoLocate to differentiate among NCR cities while acknowledging that all "
     "currently exceed the ideal WHO guideline. An alternative approach is the US EPA Air Quality Index, "
     "which uses breakpoint-based piecewise linear interpolation with six categories. While more granular, "
     "the EPA breakpoints are designed for daily health advisories rather than long-term livability "
     "assessment. The 90-day rolling average used by QoLocate aligns more closely with the WHO annual "
     "mean approach, which is intended for chronic exposure assessment relevant to residential quality "
     "of life. QoLocate uses a simplified linear inverse normalization anchored at the WHO interim target "
     "of 35 \u00b5g/m\u00b3 because it is transparent, reproducible, and appropriate for comparing cities "
     "within a single metropolitan region where PM2.5 variation is moderate, approximately "
     "15\u201325 \u00b5g/m\u00b3 across NCR."),

    ("Body of Research",
     "Research-Based Composite Scores (Health, Urban Development, Education, Cost of Living). For domains "
     "where no single public dataset provides a directly normalizable city-level indicator for all 17 NCR "
     "cities, QoLocate assigns research-based composite scores derived from multiple official sources. "
     "For example, the Health domain integrates DOH hospital bed counts and health facility density per "
     "city; the Education domain combines PSA FLEMMS literacy rates with DepEd school density figures. "
     "These composite scores follow the equal-weight aggregation approach recommended by "
     "Flokov\u00e1 et al. (2023) for multi-indicator QoL domains, where sub-indicators within a domain "
     "are combined with equal weights before being mapped to a 0\u2013100 scale."),

    ("Body of Research",
     "Overall QoLI Aggregation. The seven domain scores are aggregated into an overall Quality of Life "
     "Index using a weighted linear sum: QoLI = H(0.15) + I(0.20) + Hl(0.15) + U(0.15) + E(0.15) + "
     "En(0.10) + C(0.10), where H = Housing, I = Income, Hl = Health, U = Urban Development, "
     "E = Education, En = Environment, and C = Cost of Living. The weights reflect the relative importance "
     "of each domain to residential quality of life in a metropolitan context, following the expert-judgment "
     "weighting approach described by Al-Qawasmi (2021). Income receives the highest weight (0.20) because "
     "local economic capacity has the strongest documented correlation with overall urban livability in "
     "Philippine metropolitan areas. Environment and Cost of Living receive the lowest weights (0.10 each) "
     "because environmental variation within NCR is relatively narrow due to geographic proximity, and "
     "cost-of-living differences are partially captured by the Income domain."),
]

# Also add new references before closing
# Find the references section to add new ones
ref_idx = None
for i, para in enumerate(doc.paragraphs):
    if para.text.strip() == 'References':
        ref_idx = i
        break

# Insert domain normalization section
body = doc.element.body
target_element = doc.paragraphs[insert_idx]._element

for style_name, text in reversed(paragraphs_to_insert):
    new_para = copy.deepcopy(doc.paragraphs[0]._element)
    # Clear it
    for child in list(new_para):
        new_para.remove(child)

    # Set style
    pPr = new_para.makeelement(qn('w:pPr'), {})
    style_id = style_map.get(style_name, style_name)
    pStyle = pPr.makeelement(qn('w:pStyle'), {qn('w:val'): style_id})
    pPr.append(pStyle)
    new_para.insert(0, pPr)

    # Add run with text
    run_elem = new_para.makeelement(qn('w:r'), {})
    text_elem = run_elem.makeelement(qn('w:t'), {})
    text_elem.text = text
    text_elem.set(qn('xml:space'), 'preserve')
    run_elem.append(text_elem)
    new_para.append(run_elem)

    target_element.addprevious(new_para)

# Add new references
new_refs = [
    "OECD & JRC. (2008). Handbook on constructing composite indicators: Methodology and user guide. OECD Publishing. https://doi.org/10.1787/9789264043466-en",
    "United Nations Development Programme. (2024). Human Development Index technical notes. UNDP Human Development Report Office. https://hdr.undp.org/sites/default/files/2023-24_HDR/hdr2023-24_technical_notes.pdf",
    "World Health Organization. (2021). WHO global air quality guidelines: Particulate matter (PM2.5 and PM10), ozone, nitrogen dioxide, sulfur dioxide and carbon monoxide. WHO. https://www.who.int/publications/i/item/9789240034228",
    "United States Environmental Protection Agency. (2024). Technical assistance document for the reporting of daily air quality \u2014 the Air Quality Index (AQI). US EPA. https://www.airnow.gov/aqi/aqi-basics/",
]

if ref_idx is not None:
    # Find the last reference paragraph (before Appendices)
    last_ref_idx = ref_idx
    for i in range(ref_idx + 1, len(doc.paragraphs)):
        text = doc.paragraphs[i].text.strip()
        if text and not text.startswith('Appendix') and not text.startswith('Appendices'):
            last_ref_idx = i
        else:
            if text.startswith('Appendix') or text.startswith('Appendices'):
                break

    ref_target = doc.paragraphs[last_ref_idx]._element
    for ref_text in reversed(new_refs):
        new_para = copy.deepcopy(doc.paragraphs[0]._element)
        for child in list(new_para):
            new_para.remove(child)

        pPr = new_para.makeelement(qn('w:pPr'), {})
        style_id = style_map.get('References', 'References')
        pStyle = pPr.makeelement(qn('w:pStyle'), {qn('w:val'): style_id})
        pPr.append(pStyle)
        new_para.insert(0, pPr)

        run_elem = new_para.makeelement(qn('w:r'), {})
        text_elem = run_elem.makeelement(qn('w:t'), {})
        text_elem.text = ref_text
        text_elem.set(qn('xml:space'), 'preserve')
        run_elem.append(text_elem)
        new_para.append(run_elem)

        ref_target.addnext(new_para)

    print(f"Added {len(new_refs)} new references after paragraph {last_ref_idx}")

doc.save(DOCX_PATH)
print(f"SUCCESS: Saved to {DOCX_PATH}")
