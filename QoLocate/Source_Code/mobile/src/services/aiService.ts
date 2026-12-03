import {AIInsight, CityWithQoL, QoLIndex, DomainInsight, QoLDomain, HouseholdBudget, MatchReason} from '../types';
import api, {isAIQuotaExceeded, isPremiumRequired} from './api';
import {useSubscriptionStore} from '../store/subscriptionStore';

type Wrapped<T> = {data: T; success: boolean};

type RawCity = {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  population: number;
  area_sqkm: number;
  qolIndex: QoLIndex | null;
  weighted_score?: number;
  match_score?: number;
  budget?: HouseholdBudget | null;
  matchReasons?: MatchReason[];
};

function mapCityWithQoL(raw: RawCity): CityWithQoL {
  return {
    id: raw.id,
    name: raw.name,
    region: raw.region,
    latitude: raw.latitude,
    longitude: raw.longitude,
    population: raw.population,
    areaSqKm: raw.area_sqkm,
    qolIndex: raw.qolIndex as QoLIndex,
    matchScore: raw.match_score,
    budget: raw.budget ?? null,
    matchReasons: raw.matchReasons ?? [],
  };
}

/**
 * The account's daily limit on NEW AI explanations is used up (HTTP 429).
 * Every AI screen already renders an insight's text, so the limit is shown
 * as a notice in the insight's place rather than a silent failure on each
 * screen. Explanations generated before still load: they come from the
 * cache and never count.
 */
function quotaNotice(): string {
  const store = useSubscriptionStore.getState();
  const {aiGenerationsPerDay} = store.limits();
  const premiumLimit = store.status?.premiumLimits.aiGenerationsPerDay ?? 25;
  const base =
    `You have used today's ${aiGenerationsPerDay} new AI explanations. ` +
    'Explanations that were already generated still load. The limit resets at 8:00 AM (Philippine time).';
  return store.isPremium()
    ? base
    : `${base} Go Premium in your Profile for ${premiumLimit} new explanations a day.`;
}

/**
 * Every AI screen renders an insight's text, so a failed explanation is shown
 * as a short notice in its place instead of a spinner that silently stops.
 */
async function withQuotaNotice<T extends {content: string}>(
  call: () => Promise<T>,
  fallback: Omit<T, 'content'>,
): Promise<T> {
  try {
    return await call();
  } catch (err: any) {
    let content: string;
    if (isAIQuotaExceeded(err)) {
      content = quotaNotice();
    } else if (isPremiumRequired(err)) {
      const premium = useSubscriptionStore.getState().status?.premiumLimits.compareCities ?? 6;
      content = `Comparing this many cities is a Premium feature (up to ${premium} cities). Free accounts can compare up to 3.`;
    } else {
      console.error('AI explanation failed:', err);
      content =
        "The AI explanation couldn't be generated right now. " +
        (err?.message ? `${err.message} ` : '') +
        'The scores and charts on this screen are not affected. Please go back and try again in a moment.';
    }
    return {...fallback, content} as T;
  }
}

const noticeInsight = (cityId: string, type: AIInsight['type']): Omit<AIInsight, 'content'> => ({
  id: 'ai-limit-notice',
  cityId,
  type,
  factors: [],
  generatedAt: new Date().toISOString(),
});

export const aiService = {
  async generateCityInsight(cityId: string): Promise<AIInsight> {
    return withQuotaNotice(async () => {
      const res = await api.post<Wrapped<AIInsight>>('/insights/explain', {city_id: cityId});
      return res.data.data;
    }, noticeInsight(cityId, 'explanation'));
  },

  async generateComparisonInsight(cityIds: string[]): Promise<AIInsight> {
    return withQuotaNotice(async () => {
      const res = await api.post<Wrapped<AIInsight>>('/insights/compare', {city_ids: cityIds});
      const insight = res.data.data;
      // Backend returns cityIds (plural); normalise to cityId for the mobile type
      return {
        ...insight,
        cityId: cityIds[0] ?? '',
      };
    }, noticeInsight(cityIds[0] ?? '', 'comparison'));
  },

  async getRecommendations(preferences: {
    selectedDomains: string[];
    householdSize?: number;
    monthlyIncome?: number;
    workplaceCity?: string;
    commuteTolerance?: string;
    schoolAgeChildren?: number;
    relationshipStatus?: string;
    housingStatus?: string;
    homeCity?: string;
    monthlyAmortization?: number;
  }): Promise<{cities: CityWithQoL[]; reasoning: string}> {
    const res = await api.post<Wrapped<{cities: RawCity[]; reasoning: string}>>(
      '/insights/recommend',
      {
        selected_domains: preferences.selectedDomains,
        household_size: preferences.householdSize ?? null,
        monthly_income: preferences.monthlyIncome ?? null,
        workplace_city: preferences.workplaceCity ?? null,
        commute_tolerance: preferences.commuteTolerance ?? null,
        school_age_children: preferences.schoolAgeChildren ?? null,
        relationship_status: preferences.relationshipStatus ?? null,
        housing_status: preferences.housingStatus ?? null,
        home_city: preferences.homeCity ?? null,
        monthly_amortization: preferences.monthlyAmortization ?? null,
      },
    );
    const {cities, reasoning} = res.data.data;
    return {
      cities: cities.filter(c => c.qolIndex != null).map(mapCityWithQoL),
      reasoning,
    };
  },

  async generateProfileComparisonInsight(
    cityIds: string[],
    preferences: {
      selectedDomains: string[];
      householdSize?: number;
      monthlyIncome?: number;
      workplaceCity?: string;
      commuteTolerance?: string;
      schoolAgeChildren?: number;
      relationshipStatus?: string;
    },
  ): Promise<AIInsight> {
    return withQuotaNotice(
      () => this.profileCompareRequest(cityIds, preferences),
      noticeInsight(cityIds[0] ?? '', 'comparison'),
    );
  },

  async profileCompareRequest(
    cityIds: string[],
    preferences: {
      selectedDomains: string[];
      householdSize?: number;
      monthlyIncome?: number;
      workplaceCity?: string;
      commuteTolerance?: string;
      schoolAgeChildren?: number;
      relationshipStatus?: string;
    },
  ): Promise<AIInsight> {
    const res = await api.post<Wrapped<AIInsight>>('/insights/profile-compare', {
      city_ids: cityIds,
      selected_domains: preferences.selectedDomains,
      household_size: preferences.householdSize ?? null,
      monthly_income: preferences.monthlyIncome ?? null,
      workplace_city: preferences.workplaceCity ?? null,
      commute_tolerance: preferences.commuteTolerance ?? null,
      school_age_children: preferences.schoolAgeChildren ?? null,
      relationship_status: preferences.relationshipStatus ?? null,
    });
    const insight = res.data.data;
    return {
      ...insight,
      cityId: cityIds[0] ?? '',
    };
  },

  async generateDomainComparisonInsight(cityIds: string[], domain: string): Promise<AIInsight> {
    return withQuotaNotice(async () => {
      const res = await api.post<Wrapped<AIInsight>>('/insights/domain-compare', {
        city_ids: cityIds,
        domain,
      });
      const insight = res.data.data;
      return {
        ...insight,
        cityId: cityIds[0] ?? '',
      };
    }, noticeInsight(cityIds[0] ?? '', 'comparison'));
  },

  async generateDomainInsight(cityId: string, domain: string): Promise<DomainInsight> {
    return withQuotaNotice(
      async () => {
        const res = await api.post<Wrapped<DomainInsight>>('/insights/domain-explain', {
          city_id: cityId,
          domain,
        });
        return res.data.data;
      },
      {id: 'ai-limit-notice', cityId, domain: domain as QoLDomain, generatedAt: new Date().toISOString()},
    );
  },

  async getSimilarCities(cityId: string, limit: number = 5): Promise<CityWithQoL[]> {
    const res = await api.get<Wrapped<RawCity[]>>(
      `/insights/similar/${cityId}?limit=${limit}`,
    );
    return res.data.data.filter(c => c.qolIndex != null).map(mapCityWithQoL);
  },
};
