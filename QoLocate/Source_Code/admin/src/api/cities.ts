import client from './client';
import type { City } from '../types';

export async function listCities(): Promise<City[]> {
  const { data } = await client.get('/admin/cities');
  return data;
}

export async function updateCity(cityId: string, cityData: Record<string, unknown>) {
  const { data } = await client.put(`/admin/cities/${cityId}`, cityData);
  return data;
}

export async function updateScores(cityId: string, scores: Record<string, number>) {
  const { data } = await client.put(`/admin/scores/${cityId}`, scores);
  return data;
}
