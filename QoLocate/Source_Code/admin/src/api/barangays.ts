import client from './client';
import type { Barangay, BarangayCitySummary, PaginatedBarangays } from '../types';

export async function listBarangays(
  cityId?: string,
  page = 1,
  perPage = 20
): Promise<PaginatedBarangays> {
  const { data } = await client.get('/admin/barangays', {
    params: { page, per_page: perPage, ...(cityId ? { city_id: cityId } : {}) },
  });
  return data;
}

export async function getBarangay(barangayId: string): Promise<Barangay> {
  const { data } = await client.get(`/admin/barangays/${barangayId}`);
  return data;
}

export async function createBarangay(data: Record<string, unknown>) {
  const { data: result } = await client.post('/admin/barangays', data);
  return result;
}

export async function updateBarangay(barangayId: string, data: Record<string, unknown>) {
  const { data: result } = await client.put(`/admin/barangays/${barangayId}`, data);
  return result;
}

export async function deleteBarangay(barangayId: string) {
  const { data } = await client.delete(`/admin/barangays/${barangayId}`);
  return data;
}

export async function getBarangayCitySummary(): Promise<BarangayCitySummary[]> {
  const { data } = await client.get('/admin/barangays/summary');
  return data;
}
