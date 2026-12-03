import {Barangay, BarangayDetail, BarangayPoisByDomain, QoLDomain} from '../types';
import api from './api';

// Raw shapes from the backend (camelCase already applied server-side by
// barangay_service.py, matching the cityService.ts convention).
type RawBarangay = {
  id: string;
  cityId: string;
  name: string;
  latitude: number;
  longitude: number;
  population: number | null;
};

type Wrapped<T> = {data: T; success: boolean};

function mapBarangay(raw: RawBarangay): Barangay {
  return {
    id: raw.id,
    cityId: raw.cityId,
    name: raw.name,
    latitude: raw.latitude,
    longitude: raw.longitude,
    population: raw.population,
  };
}

export const barangayService = {
  async getBarangaysByCity(cityId: string): Promise<Barangay[]> {
    const res = await api.get<Wrapped<RawBarangay[]>>(`/barangays?city_id=${cityId}`);
    return res.data.data.map(mapBarangay);
  },

  async getBarangay(barangayId: string): Promise<BarangayDetail> {
    const res = await api.get<Wrapped<RawBarangay>>(`/barangays/${barangayId}`);
    return mapBarangay(res.data.data);
  },

  async getPois(barangayId: string, domains?: QoLDomain[]): Promise<BarangayPoisByDomain> {
    const query = domains && domains.length > 0 ? `?domains=${domains.join(',')}` : '';
    const res = await api.get<Wrapped<BarangayPoisByDomain>>(`/barangays/${barangayId}/pois${query}`);
    return res.data.data;
  },
};
