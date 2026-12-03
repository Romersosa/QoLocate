"""
Calibrate `data/indicators/metro_manila_indicators.csv` against published NCR
aggregates, in place.

WHY THIS EXISTS
---------------
Most columns in that CSV are marked `[EST]`: PSA/DOH/DepEd publish the NCR-wide
figure but not a city-level breakdown, so the per-city values were estimated.
The estimates were never checked back against the totals they were derived from,
and several had drifted badly. Reconstructing each NCR aggregate from the
per-city values gave:

    column                     implied NCR      published NCR      error
    schools_per_10k            5,891 schools    6,762 schools      0.87x
    hospital_beds_per_10k      16,663 beds      29,015 beds        0.57x
    homeownership_rate         54.2%            67.4%              -13.2 pp
    literacy_rate              90.4%            80.0% (see below)  +10.4 pp
    road_density               6,359 km         4,889 km           1.30x
    employment_rate            94.4%            94.1%              +0.3 pp

METHOD
------
Each column is rescaled by a single factor so the reconstructed NCR aggregate
matches the published figure exactly, preserving the relative ordering between
cities (the part of an estimate that carries the real signal). Two shapes:

  * Unbounded counts/densities — scale the values directly.
  * Bounded rates (%) — scale the DEFICIT (100 - value) instead. Scaling a rate
    directly would push the top cities past 100%; scaling the shortfall hits the
    target aggregate while keeping every value inside 0-100 and monotone.

Aggregates are reconstructed the same way they are defined: rates are weighted
by population, densities-per-10k by population, and road density by land area.

SOURCES FOR THE TARGETS
-----------------------
homeownership 67.4%  PSA 2020 Census of Population and Housing, NCR households
                     owning or amortizing their dwelling.
literacy 80.0%       PSA 2024 FLEMMS, NCR functional literacy. NOTE: the 2024
                     round redefined functional literacy to require reading
                     COMPREHENSION, dropping the national rate to 70.8% (from
                     the ~90% the 2019 definition produced). NCR came in just
                     under 80%. The old 96.5% figure in the CSV header was the
                     2019 definition and is not comparable.
                     https://psa.gov.ph/content/every-10-filipinos-9-have-basic-literacy-while-7-have-functional-literacy
beds 29,015          PSA/DOH hospital bed count, NCR, Dec 2022. Implies ~21.6
                     beds/10k, consistent with DOH's stated ~2 beds per 1,000
                     for Metro Manila.
schools 6,762        DepEd NCR: 516 public elementary + 456 public JHS/SHS +
                     1,982 private pre-school + 2,122 private elementary +
                     965 private JHS + 721 private SHS. The CSV header's "827
                     public schools" counted only part of the public system and
                     no private schools, while the per-city values clearly
                     described all schools — the label was wrong, not the data.
road 4,889 km        MMDA Metro Manila road network total.
employment 94.1%     PSA Labour Force Survey 2023, NCR.

Run from the backend directory with the venv active:
    python scripts/calibrate_indicators.py           # show the diff, write nothing
    python scripts/calibrate_indicators.py --write   # apply it
"""
import argparse
import csv
import os
import shutil

CSV_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "data", "indicators", "metro_manila_indicators.csv",
)

# PSA 2020 Census of Population and Housing — also the `cities` table values.
POPULATION = {
    "Quezon City": 2960048, "Manila": 1846513, "Caloocan": 1661584,
    "Taguig": 886722, "Pasig": 803159, "Valenzuela": 714978,
    "Parañaque": 689992, "Las Piñas": 606293, "Makati": 582602,
    "Muntinlupa": 543445, "Marikina": 450741, "Pasay": 440656,
    "Mandaluyong": 425758, "Malabon": 380522, "Navotas": 249463,
    "San Juan": 126347, "Pateros": 63840,
}
AREA_SQKM = {
    "Quezon City": 166.2, "Manila": 42.88, "Caloocan": 53.33, "Taguig": 53.67,
    "Pasig": 31.46, "Valenzuela": 47.02, "Parañaque": 47.69, "Las Piñas": 41.54,
    "Makati": 27.36, "Muntinlupa": 46.7, "Marikina": 22.64, "Pasay": 19.0,
    "Mandaluyong": 11.06, "Malabon": 15.96, "Navotas": 11.51,
    "San Juan": 5.94, "Pateros": 1.76,
}

# column -> (kind, weight, target, decimals, label)
#   kind "rate"      : bounded 0-100; the deficit is scaled. target = weighted mean.
#   kind "per10k"    : per-10,000-population density. target = implied NCR total.
#   kind "perarea"   : per-km2 density.              target = implied NCR total.
CALIBRATIONS = {
    "homeownership_rate":      ("rate",    POPULATION, 67.4,   1, "PSA 2020 CPH — NCR owner/amortizing households"),
    "literacy_rate":           ("rate",    POPULATION, 80.0,   1, "PSA 2024 FLEMMS — NCR functional literacy"),
    "employment_rate":         ("rate",    POPULATION, 94.1,   1, "PSA LFS 2023 — NCR employment rate"),
    "hospital_beds_per_10k":   ("per10k",  POPULATION, 29015,  1, "PSA/DOH Dec 2022 — 29,015 NCR hospital beds"),
    "schools_per_10k":         ("per10k",  POPULATION, 6762,   1, "DepEd NCR — 6,762 public + private schools"),
    "road_density_km_per_sqkm":("perarea", AREA_SQKM,  4889,   1, "MMDA — 4,889 km Metro Manila road network"),
}


def reconstruct(rows, col, kind, weight):
    """Rebuild the NCR-wide aggregate implied by the per-city values."""
    if kind == "rate":
        num = sum(float(r[col]) * weight[r["city_name"]] for r in rows)
        return num / sum(weight[r["city_name"]] for r in rows)
    if kind == "per10k":
        return sum(float(r[col]) * weight[r["city_name"]] / 10_000 for r in rows)
    if kind == "perarea":
        return sum(float(r[col]) * weight[r["city_name"]] for r in rows)
    raise ValueError(kind)


def calibrate(rows):
    """Return {col: [new values in row order]} plus a per-column report."""
    new_values, report = {}, []

    for col, (kind, weight, target, decimals, source) in CALIBRATIONS.items():
        before = reconstruct(rows, col, kind, weight)

        if kind == "rate":
            # Scale the shortfall from 100 so nothing can exceed 100%.
            deficit_now = 100.0 - before
            deficit_target = 100.0 - target
            factor = deficit_target / deficit_now if deficit_now else 1.0
            vals = [round(100.0 - (100.0 - float(r[col])) * factor, decimals) for r in rows]
        else:
            factor = target / before if before else 1.0
            vals = [round(float(r[col]) * factor, decimals) for r in rows]

        new_values[col] = vals
        patched = [dict(r, **{col: v}) for r, v in zip(rows, vals)]
        after = reconstruct(patched, col, kind, weight)
        report.append((col, before, after, target, factor, source))

    return new_values, report


def main():
    parser = argparse.ArgumentParser(description="Calibrate the NCR indicator CSV.")
    parser.add_argument("--write", action="store_true",
                        help="Apply the calibration (a .bak copy is kept).")
    args = parser.parse_args()

    with open(CSV_PATH, newline="", encoding="utf-8") as f:
        raw = f.read()
    header_comments = [ln for ln in raw.splitlines() if ln.startswith("#")]
    rows = list(csv.DictReader(ln for ln in raw.splitlines() if not ln.startswith("#")))

    missing = {r["city_name"] for r in rows} - set(POPULATION)
    if missing:
        raise SystemExit(f"CSV has cities with no population/area reference: {sorted(missing)}")

    new_values, report = calibrate(rows)

    print(f"{'column':<26}{'implied now':>14}{'target':>14}{'after':>14}{'factor':>9}")
    print("-" * 77)
    for col, before, after, target, factor, _ in report:
        print(f"{col:<26}{before:>14,.2f}{target:>14,.2f}{after:>14,.2f}{factor:>9.4f}")

    print("\nper-city changes:")
    for i, r in enumerate(rows):
        parts = [f"{c} {r[c]}->{new_values[c][i]}" for c in CALIBRATIONS
                 if float(r[c]) != new_values[c][i]]
        if parts:
            print(f"  {r['city_name']:<13} " + " | ".join(parts))

    if not args.write:
        print("\nDry run — nothing written. Re-run with --write to apply.")
        return

    shutil.copy2(CSV_PATH, CSV_PATH + ".bak")
    for i, r in enumerate(rows):
        for col in CALIBRATIONS:
            r[col] = new_values[col][i]

    fieldnames = list(rows[0].keys())
    with open(CSV_PATH, "w", newline="", encoding="utf-8") as f:
        for ln in header_comments:
            f.write(ln + "\n")
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"\nWrote {CSV_PATH} (previous version saved as .bak).")
    print("Update the header comments to match, then restart the API — "
          "qol_service caches this file in memory for the process lifetime.")


if __name__ == "__main__":
    main()
