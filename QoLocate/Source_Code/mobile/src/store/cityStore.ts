import {create} from 'zustand';
import {City, CityWithQoL, QoLIndex, QoLDomain} from '../types';
import {useSubscriptionStore} from './subscriptionStore';

/** Cities per comparison for this account: 3 on Free, 6 on Premium. */
export const getCompareLimit = () => useSubscriptionStore.getState().limits().compareCities;

/**
 * 'needsPremium' — a free account is at its limit and Premium would allow
 * more; 'full' — the account is at the highest limit there is.
 */
export type AddToComparisonResult = 'added' | 'duplicate' | 'full' | 'needsPremium';

interface CityState {
  cities: City[];
  citiesWithQoL: CityWithQoL[];
  selectedCity: CityWithQoL | null;
  comparisonCities: CityWithQoL[];
  rankings: {[key in QoLDomain | 'overall']: CityWithQoL[]};
  isLoading: boolean;
  error: string | null;

  setCities: (cities: City[]) => void;
  setCitiesWithQoL: (cities: CityWithQoL[]) => void;
  setSelectedCity: (city: CityWithQoL | null) => void;
  addToComparison: (city: CityWithQoL) => AddToComparisonResult;
  removeFromComparison: (cityId: string) => void;
  clearComparison: () => void;
  setRankings: (domain: QoLDomain | 'overall', cities: CityWithQoL[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useCityStore = create<CityState>((set, get) => ({
  cities: [],
  citiesWithQoL: [],
  selectedCity: null,
  comparisonCities: [],
  rankings: {
    overall: [],
    housing: [],
    income: [],
    health: [],
    urban_development: [],
    education: [],
    environment: [],
    cost_of_living: [],
  },
  isLoading: false,
  error: null,

  setCities: (cities: City[]) => set({cities}),

  setCitiesWithQoL: (citiesWithQoL: CityWithQoL[]) => set({citiesWithQoL}),

  setSelectedCity: (city: CityWithQoL | null) => set({selectedCity: city}),

  addToComparison: (city: CityWithQoL) => {
    const current = get().comparisonCities;
    if (current.find(c => c.id === city.id)) return 'duplicate';
    if (current.length >= getCompareLimit()) {
      return useSubscriptionStore.getState().isPremium() ? 'full' : 'needsPremium';
    }
    set({comparisonCities: [...current, city]});
    return 'added';
  },

  removeFromComparison: (cityId: string) => {
    const current = get().comparisonCities;
    set({comparisonCities: current.filter(c => c.id !== cityId)});
  },

  clearComparison: () => set({comparisonCities: []}),

  setRankings: (domain: QoLDomain | 'overall', cities: CityWithQoL[]) => {
    set(state => ({
      rankings: {
        ...state.rankings,
        [domain]: cities,
      },
    }));
  },

  setLoading: (loading: boolean) => set({isLoading: loading}),

  setError: (error: string | null) => set({error}),
}));
