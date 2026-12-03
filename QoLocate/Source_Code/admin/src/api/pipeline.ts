import client from './client';
import type { PipelineStatus } from '../types';

export async function seedCities() {
  const { data } = await client.post('/admin/pipeline/seed-cities');
  return data;
}

// `processIndicators` and `fetchRealData` were removed along with their
// endpoints: both rewrote every QoL score under a methodology that disagreed
// with the one the app displays and SHAP explains. `seedCities` is now the only
// pipeline that writes scores.

export async function generateEmbeddings() {
  const { data } = await client.post('/admin/pipeline/generate-embeddings');
  return data;
}

export async function prewarmInsights(force = false) {
  const { data } = await client.post('/admin/pipeline/prewarm-insights', null, {
    params: force ? { force: true } : undefined,
  });
  return data;
}

export async function seedBarangays() {
  const { data } = await client.post('/admin/pipeline/seed-barangays');
  return data;
}

export async function refreshPoiCache(barangayId?: string) {
  const { data } = await client.post('/admin/pipeline/refresh-poi-cache', null, {
    params: barangayId ? { barangay_id: barangayId } : undefined,
  });
  return data;
}

export async function getPipelineStatus(): Promise<PipelineStatus> {
  const { data } = await client.get('/admin/pipeline/status');
  return data;
}
