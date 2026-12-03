import client from './client';

export interface Subscription {
  id: string;
  user_id: string;
  email: string | null;
  status: 'pending' | 'paid' | 'failed';
  source: 'paymongo' | 'admin';
  amount_php: number;
  payment_method: string | null;
  paymongo_checkout_id: string | null;
  starts_at: string | null;
  expires_at: string | null;
  created_at: string;
  is_active: boolean;
}

export interface SubscriptionSummary {
  activePremiumUsers: number;
  paidPasses: number;
  adminGrants: number;
  revenuePhp: number;
}

export interface PaginatedSubscriptions {
  subscriptions: Subscription[];
  total: number;
  page: number;
  per_page: number;
  summary: SubscriptionSummary;
}

export interface PremiumStatus {
  isPremium: boolean;
  expiresAt: string | null;
  limits: { compareCities: number; aiGenerationsPerDay: number };
}

export async function listSubscriptions(page = 1, perPage = 20): Promise<PaginatedSubscriptions> {
  const { data } = await client.get('/admin/subscriptions', { params: { page, per_page: perPage } });
  return data;
}

export async function getPremiumStatus(userId: string): Promise<PremiumStatus> {
  const { data } = await client.get(`/admin/users/${userId}/premium`);
  return data;
}

export async function grantPremium(userId: string, days: number) {
  const { data } = await client.post(`/admin/users/${userId}/premium`, { days });
  return data;
}

export async function revokePremium(userId: string) {
  const { data } = await client.delete(`/admin/users/${userId}/premium`);
  return data;
}
