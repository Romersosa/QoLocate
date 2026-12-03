import {create} from 'zustand';
import api from '../services/api';
import {colors} from '../theme';

interface RangeTier {
  min: number;
  max: number;
  color: string;
  label: string;
}

interface DomainRanges {
  excellent: RangeTier;
  good: RangeTier;
  average: RangeTier;
  belowAverage: RangeTier;
  poor: RangeTier;
}

interface ScoreRangesState {
  ranges: Record<string, DomainRanges>;
  methodology: string;
  citation: string;
  fetched: boolean;
  fetchRanges: () => Promise<void>;
  getRangesForDomain: (domain?: string) => DomainRanges;
}

// Fallback used only when GET /cities/score-ranges fails. These are the
// quintile breakpoints of the current 17-city overall-score distribution, so a
// failed fetch degrades to roughly the right labels instead of wrong ones.
//
// A fixed 80/70/60/50 scale used to live here, which was worse than no
// fallback: no Metro Manila city reaches 80 overall, so every city on the map
// rendered as "Needs Work" or "Fair" whenever the request failed. Re-derive
// these from GET /cities/score-ranges after any pipeline run that moves scores.
const DEFAULT_RANGES: DomainRanges = {
  excellent: {min: 74, max: 100, color: colors.scoreExcellent, label: 'Excellent'},
  good: {min: 72, max: 73, color: colors.scoreGood, label: 'Good'},
  average: {min: 70, max: 71, color: colors.scoreAverage, label: 'Average'},
  belowAverage: {min: 64, max: 69, color: colors.scoreBelowAverage, label: 'Fair'},
  poor: {min: 0, max: 63, color: colors.scorePoor, label: 'Needs Work'},
};

function buildDomainRanges(apiTiers: Record<string, {min: number; max: number}>): DomainRanges {
  return {
    excellent: {...apiTiers.excellent, color: colors.scoreExcellent, label: 'Excellent'},
    good: {...apiTiers.good, color: colors.scoreGood, label: 'Good'},
    average: {...apiTiers.average, color: colors.scoreAverage, label: 'Average'},
    belowAverage: {...apiTiers.fair, color: colors.scoreBelowAverage, label: 'Fair'},
    poor: {...apiTiers.poor, color: colors.scorePoor, label: 'Needs Work'},
  };
}

export const useScoreRangesStore = create<ScoreRangesState>()((set, get) => ({
  ranges: {},
  methodology: '',
  citation: '',
  fetched: false,

  fetchRanges: async () => {
    try {
      const resp = await api.get('/cities/score-ranges');
      const payload = (resp.data as any).data;
      const built: Record<string, DomainRanges> = {};
      for (const [domain, tiers] of Object.entries(payload.ranges)) {
        built[domain] = buildDomainRanges(tiers as Record<string, {min: number; max: number}>);
      }
      set({
        ranges: built,
        methodology: payload.methodology,
        citation: payload.citation,
        fetched: true,
      });
    } catch {
      // Silently fall back to defaults — app remains functional
      set({fetched: true});
    }
  },

  getRangesForDomain: (domain?: string) => {
    const {ranges} = get();
    if (domain && ranges[domain]) {
      return ranges[domain];
    }
    return ranges.overall || DEFAULT_RANGES;
  },
}));

export {DEFAULT_RANGES};
export type {DomainRanges, RangeTier};
