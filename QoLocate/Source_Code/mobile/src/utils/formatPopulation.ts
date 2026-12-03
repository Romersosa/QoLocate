/**
 * Population figures come from the latest PSA census and are already out of
 * date by the time they reach the app, so we present them as estimates rather
 * than exact head counts: rounded to a sensible magnitude and prefixed with
 * "~" so no one reads "1,846,513" as a live number.
 */

/** Compact estimate for tight spaces: "~1.8M", "~583K", "~640". */
export function formatPopulation(population?: number | null): string {
  if (population == null || !isFinite(population) || population <= 0) {
    return 'N/A';
  }
  if (population >= 1_000_000) {
    return `~${(population / 1_000_000).toFixed(1)}M`;
  }
  if (population >= 10_000) {
    return `~${Math.round(population / 1_000)}K`;
  }
  if (population >= 1_000) {
    return `~${(population / 1_000).toFixed(1)}K`;
  }
  return `~${Math.round(population / 10) * 10}`;
}

/** Same estimate with the noun attached: "~1.8M residents". */
export function formatPopulationWithLabel(
  population?: number | null,
  noun: string = 'residents',
): string {
  const value = formatPopulation(population);
  return value === 'N/A' ? 'Population unavailable' : `${value} ${noun}`;
}

/** Label to pair with an estimated figure. */
export const POPULATION_LABEL = 'Est. Population';
