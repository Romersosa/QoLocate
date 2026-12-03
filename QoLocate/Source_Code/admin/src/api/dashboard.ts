import client from './client';
import type { DashboardStats, ScoreDistribution, UserGrowth } from '../types';

export interface DomainAverage {
  domain: string;
  average: number;
  leaderCity: string;
  leaderScore: number;
}

export async function getStats(): Promise<DashboardStats> {
  const { data } = await client.get('/admin/dashboard/stats');
  return data;
}

export async function getScoreDistribution(): Promise<ScoreDistribution[]> {
  const { data } = await client.get('/admin/dashboard/score-distribution');
  return data;
}

export async function getUserGrowth(): Promise<UserGrowth[]> {
  const { data } = await client.get('/admin/dashboard/user-growth');
  return data;
}

export async function getDomainAverages(): Promise<DomainAverage[]> {
  const { data } = await client.get('/admin/dashboard/domain-averages');
  return data;
}
