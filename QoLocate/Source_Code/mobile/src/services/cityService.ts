import {City, CityWithQoL, QoLIndex, CityIndicator, QoLDomain, SHAPResult, DomainDetailData} from '../types';
import api from './api';

// Raw shapes from Supabase via the backend (snake_case where different from frontend)
type RawCity = {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  population: number;
  area_sqkm: number;
};

type RawQoLIndex = {
  id: string;
  cityId: string;
  overallScore: number;
  housingScore: number;
  incomeScore: number;
  healthScore: number;
  urbanDevScore: number;
  educationScore: number;
  environmentScore: number;
  costLivingScore: number;
  year: number;
  computedAt: string;
};

type RawCityWithQoL = RawCity & {
  qolIndex: RawQoLIndex | null;
  // Only the single-city endpoint computes this; the list endpoint omits it.
  hasBarangayData?: boolean;
};

type RawIndicator = {
  id: string;
  cityId: string;
  domain: string;
  indicator_name: string;
  value: number;
  unit: string;
  source: string;
  year: number;
};

function mapCity(raw: RawCity): City {
  return {
    id: raw.id,
    name: raw.name,
    region: raw.region,
    latitude: raw.latitude,
    longitude: raw.longitude,
    population: raw.population,
    areaSqKm: raw.area_sqkm,
  };
}

function mapCityWithQoL(raw: RawCityWithQoL): CityWithQoL {
  return {
    ...mapCity(raw),
    qolIndex: raw.qolIndex as QoLIndex,
    hasBarangayData: raw.hasBarangayData ?? false,
  };
}

function mapIndicator(raw: RawIndicator): CityIndicator {
  return {
    id: raw.id,
    cityId: raw.cityId,
    domain: raw.domain as QoLDomain,
    indicatorName: raw.indicator_name,
    value: raw.value,
    unit: raw.unit,
    source: raw.source,
    year: raw.year,
  };
}

type Wrapped<T> = {data: T; success: boolean};

export const cityService = {
  async getCities(): Promise<City[]> {
    const res = await api.get<Wrapped<RawCity[]>>('/cities');
    return res.data.data.map(mapCity);
  },

  async getCitiesWithQoL(): Promise<CityWithQoL[]> {
    const res = await api.get<Wrapped<RawCityWithQoL[]>>('/cities?include=qol');
    return res.data.data
      .filter(c => c.qolIndex != null)
      .map(mapCityWithQoL)
      .sort((a, b) => b.qolIndex.overallScore - a.qolIndex.overallScore);
  },

  async getCity(cityId: string): Promise<City> {
    const res = await api.get<Wrapped<RawCity>>(`/cities/${cityId}`);
    return mapCity(res.data.data);
  },

  async getCityWithQoL(cityId: string): Promise<CityWithQoL> {
    const res = await api.get<Wrapped<RawCityWithQoL>>(`/cities/${cityId}?include=qol`);
    return mapCityWithQoL(res.data.data);
  },

  async getCityQoL(cityId: string): Promise<QoLIndex> {
    const res = await api.get<Wrapped<RawQoLIndex>>(`/cities/${cityId}/qol`);
    return res.data.data as QoLIndex;
  },

  async getCityIndicators(cityId: string): Promise<CityIndicator[]> {
    const res = await api.get<Wrapped<RawIndicator[]>>(`/cities/${cityId}/indicators`);
    return res.data.data.map(mapIndicator);
  },

  async compareCities(cityIds: string[]): Promise<CityWithQoL[]> {
    const ids = cityIds.join(',');
    const res = await api.get<Wrapped<RawCityWithQoL[]>>(`/cities/compare?ids=${ids}`);
    return res.data.data.filter(c => c.qolIndex != null).map(mapCityWithQoL);
  },

  async getRankings(domain: QoLDomain | 'overall' = 'overall'): Promise<CityWithQoL[]> {
    const res = await api.get<Wrapped<RawCityWithQoL[]>>(`/cities/rankings?domain=${domain}`);
    return res.data.data.filter(c => c.qolIndex != null).map(mapCityWithQoL);
  },

  async searchCities(query: string): Promise<City[]> {
    const res = await api.get<Wrapped<RawCity[]>>(
      `/cities/search?q=${encodeURIComponent(query)}`,
    );
    return res.data.data.map(mapCity);
  },

  async getCitySHAP(cityId: string): Promise<SHAPResult> {
    const res = await api.get<Wrapped<SHAPResult>>(`/cities/${cityId}/shap`);
    return res.data.data;
  },

  async getDomainDetail(cityId: string, domainKey: string): Promise<DomainDetailData> {
    const res = await api.get<Wrapped<any>>(`/cities/${cityId}/domains/${domainKey}`);
    const d = res.data.data;
    return {
      domain: d.domain,
      label: d.label,
      score: d.score,
      cityName: d.city_name,
      description: d.description,
      primaryIndicator: d.primary_indicator,
      formulaDescription: d.formula_description,
      formulaPlain: d.formula_plain,
      normalizationMethod: d.normalization_method,
      dataSource: d.data_source,
      internationalReference: d.international_reference,
      indicators: d.indicators,
    };
  },
};
