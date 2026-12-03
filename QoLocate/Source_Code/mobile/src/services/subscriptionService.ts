import api from './api';

// Premium subscriptions (System Sustainability Plan). The backend owns every
// rule — price, length, limits — and reports them in the status, so the app
// never hard-codes 99 / 30 / 3 / 6 / 10 / 25.

export interface TierLimits {
  compareCities: number;
  aiGenerationsPerDay: number;
}

/** Free Explore Areas access: the matched city, plus one city the user
 *  unlocks once, permanently. Computed by the server. */
export interface ExploreAccess {
  matchedCityId: string | null;
  matchedCityName: string | null;
  tokenCityId: string | null;
  tokenCityName: string | null;
  tokenAvailable: boolean;
}

export interface SubscriptionStatus {
  isPremium: boolean;
  expiresAt: string | null;
  pricePhp: number;
  days: number;
  limits: TierLimits;
  freeLimits: TierLimits;
  premiumLimits: TierLimits;
  // Only on GET /subscriptions/me; verify results leave it out.
  exploreAccess?: ExploreAccess;
}

export interface CheckoutSession {
  subscriptionId: string;
  checkoutId: string;
  checkoutUrl: string;
}

export interface VerifyResult extends SubscriptionStatus {
  status: 'paid' | 'pending' | 'failed';
}

export type ShortlistType = 'city' | 'barangay';

export interface ShortlistItem {
  type: ShortlistType;
  id: string;
  name: string;
  cityId: string;
  cityName?: string | null;
  savedAt: string;
}

type Wrapped<T> = {data: T; success: boolean};

export const subscriptionService = {
  async getStatus(): Promise<SubscriptionStatus> {
    const res = await api.get<Wrapped<SubscriptionStatus>>('/subscriptions/me');
    return res.data.data;
  },

  async startCheckout(): Promise<CheckoutSession> {
    const res = await api.post<Wrapped<CheckoutSession>>('/subscriptions/checkout', {});
    return res.data.data;
  },

  async verify(subscriptionId?: string): Promise<VerifyResult> {
    const res = await api.post<Wrapped<VerifyResult>>('/subscriptions/verify', {
      subscription_id: subscriptionId ?? null,
    });
    return res.data.data;
  },

  async redeemExploreUnlock(cityId: string): Promise<ExploreAccess> {
    const res = await api.post<Wrapped<ExploreAccess>>('/subscriptions/explore-unlock', {
      city_id: cityId,
    });
    return res.data.data;
  },

  async getShortlists(): Promise<ShortlistItem[]> {
    const res = await api.get<Wrapped<{items: ShortlistItem[]}>>('/subscriptions/shortlists');
    return res.data.data.items;
  },

  async addShortlist(type: ShortlistType, id: string): Promise<ShortlistItem[]> {
    const res = await api.post<Wrapped<{items: ShortlistItem[]}>>('/subscriptions/shortlists', {
      item_type: type,
      item_id: id,
    });
    return res.data.data.items;
  },

  async removeShortlist(type: ShortlistType, id: string): Promise<ShortlistItem[]> {
    const res = await api.delete<Wrapped<{items: ShortlistItem[]}>>(
      `/subscriptions/shortlists/${type}/${id}`,
    );
    return res.data.data.items;
  },
};
