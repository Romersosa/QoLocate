import {useScoreRangesStore, DEFAULT_RANGES} from '../store/scoreRangesStore';

const getRanges = (domain?: string) => {
  return useScoreRangesStore.getState().getRangesForDomain(domain);
};

export const getScoreColor = (score: number, domain?: string): string => {
  const r = getRanges(domain);
  if (score >= r.excellent.min) return r.excellent.color;
  if (score >= r.good.min) return r.good.color;
  if (score >= r.average.min) return r.average.color;
  if (score >= r.belowAverage.min) return r.belowAverage.color;
  return r.poor.color;
};

export const getScoreLabel = (score: number, domain?: string): string => {
  const r = getRanges(domain);
  if (score >= r.excellent.min) return 'Excellent';
  if (score >= r.good.min) return 'Good';
  if (score >= r.average.min) return 'Average';
  if (score >= r.belowAverage.min) return 'Fair';
  return 'Needs Work';
};

export const getScoreRating = (score: number, domain?: string) => {
  const r = getRanges(domain);
  if (score >= r.excellent.min) return r.excellent;
  if (score >= r.good.min) return r.good;
  if (score >= r.average.min) return r.average;
  if (score >= r.belowAverage.min) return r.belowAverage;
  return r.poor;
};

type ScoreRange = 'excellent' | 'good' | 'average' | 'fair' | 'poor';

const DOMAIN_DESCRIPTIONS: Record<string, Record<ScoreRange, string>> = {
  housing: {
    excellent: 'Very low poverty incidence indicates strong housing conditions',
    good: 'Low poverty levels suggest mostly adequate housing',
    average: 'Moderate poverty incidence reflects mixed housing conditions',
    fair: 'Above-average poverty suggests housing affordability challenges',
    poor: 'High poverty incidence points to serious housing concerns',
  },
  income: {
    excellent: 'Very high local government revenue reflects a strong economy',
    good: 'Above-average revenue indicates solid economic capacity',
    average: 'Moderate local revenue suggests average economic activity',
    fair: 'Below-average revenue indicates limited economic opportunities',
    poor: 'Low LGU revenue reflects a weak local economic base',
  },
  health: {
    excellent: 'High hospital bed density and strong healthcare access',
    good: 'Above-average healthcare infrastructure and facility access',
    average: 'Moderate healthcare capacity meeting basic needs',
    fair: 'Below-average hospital access with capacity gaps',
    poor: 'Limited healthcare infrastructure and low bed availability',
  },
  urban_development: {
    excellent: 'Major CBD presence with strong infrastructure and transport',
    good: 'Well-developed infrastructure with good connectivity',
    average: 'Moderate urban infrastructure with room for improvement',
    fair: 'Developing infrastructure with notable connectivity gaps',
    poor: 'Underdeveloped infrastructure and limited transport access',
  },
  education: {
    excellent: 'High literacy rates with excellent school accessibility',
    good: 'Above-average literacy and good educational infrastructure',
    average: 'Moderate educational access near the NCR average',
    fair: 'Below-average school access despite adequate literacy',
    poor: 'Limited educational infrastructure and lower accessibility',
  },
  environment: {
    excellent: 'Low PM2.5 levels well within WHO air quality guidelines',
    good: 'Air quality mostly meets health standards with minor concerns',
    average: 'Moderate PM2.5 levels approaching WHO guideline limits',
    fair: 'Elevated PM2.5 that may affect sensitive groups',
    poor: 'High PM2.5 well above WHO limits posing health risks',
  },
  cost_of_living: {
    excellent: 'Very affordable living costs relative to Metro Manila',
    good: 'Below-average expenses making daily life accessible',
    average: 'Moderate cost of living near the Metro Manila median',
    fair: 'Above-average costs straining household budgets',
    poor: 'Very high living costs with expensive rent and services',
  },
};

const getScoreRange = (score: number, domain?: string): ScoreRange => {
  const r = getRanges(domain);
  if (score >= r.excellent.min) return 'excellent';
  if (score >= r.good.min) return 'good';
  if (score >= r.average.min) return 'average';
  if (score >= r.belowAverage.min) return 'fair';
  return 'poor';
};

export const getDomainInterpretation = (
  domainKey: string,
  score: number,
): {label: string; description: string} => {
  const range = getScoreRange(score, domainKey);
  const label = getScoreLabel(score, domainKey);
  const descriptions = DOMAIN_DESCRIPTIONS[domainKey];
  const description = descriptions
    ? descriptions[range]
    : `Score of ${score.toFixed(0)} is ${label.toLowerCase()}`;
  return {label, description};
};
