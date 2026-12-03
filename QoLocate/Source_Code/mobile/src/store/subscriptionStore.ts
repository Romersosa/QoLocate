import {create} from 'zustand';
import * as WebBrowser from 'expo-web-browser';
import {
  subscriptionService,
  ExploreAccess,
  ShortlistItem,
  ShortlistType,
  SubscriptionStatus,
  TierLimits,
} from '../services/subscriptionService';

// Used until the first status load returns, and if it fails: the free tier,
// matching what the backend enforces for an account without a pass.
export const FREE_LIMITS: TierLimits = {compareCities: 3, aiGenerationsPerDay: 10};
export const PREMIUM_LIMITS: TierLimits = {compareCities: 6, aiGenerationsPerDay: 25};

export type PurchaseOutcome = 'paid' | 'pending' | 'cancelled';

const shortlistKey = (type: ShortlistType, id: string) => `${type}:${id}`;

interface SubscriptionState {
  status: SubscriptionStatus | null;
  shortlist: ShortlistItem[];
  isPurchasing: boolean;

  isPremium: () => boolean;
  limits: () => TierLimits;
  exploreAccess: () => ExploreAccess | null;
  canExplore: (cityId: string) => boolean;
  redeemExploreUnlock: (cityId: string) => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
  purchase: () => Promise<PurchaseOutcome>;
  checkPayment: () => Promise<PurchaseOutcome>;
  loadShortlist: () => Promise<void>;
  isSaved: (type: ShortlistType, id: string) => boolean;
  toggleSaved: (type: ShortlistType, id: string) => Promise<boolean>;
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  status: null,
  shortlist: [],
  isPurchasing: false,

  isPremium: () => get().status?.isPremium ?? false,

  limits: () => get().status?.limits ?? FREE_LIMITS,

  exploreAccess: () => get().status?.exploreAccess ?? null,

  /** Premium, the matched city, or the city the one-time unlock went to. */
  canExplore: cityId => {
    if (get().isPremium()) {
      return true;
    }
    const access = get().exploreAccess();
    return access?.matchedCityId === cityId || access?.tokenCityId === cityId;
  },

  redeemExploreUnlock: async cityId => {
    const exploreAccess = await subscriptionService.redeemExploreUnlock(cityId);
    const status = get().status;
    if (status) {
      set({status: {...status, exploreAccess}});
    }
  },

  refresh: async () => {
    try {
      set({status: await subscriptionService.getStatus()});
    } catch (err) {
      console.error('Failed to load subscription status:', err);
    }
  },

  reset: () => set({status: null, shortlist: [], isPurchasing: false}),

  /**
   * Open PayMongo's hosted checkout in an in-app browser tab, then ask the
   * backend to confirm the payment with PayMongo once the tab closes. The
   * webhook activates the pass too; whichever arrives first wins and the
   * other is a no-op on the server.
   */
  purchase: async () => {
    set({isPurchasing: true});
    try {
      const session = await subscriptionService.startCheckout();
      await WebBrowser.openBrowserAsync(session.checkoutUrl, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
      });
      const result = await subscriptionService.verify(session.subscriptionId);
      set({status: {...result, exploreAccess: get().status?.exploreAccess}});
      if (result.status === 'paid') {
        return 'paid';
      }
      return result.status === 'failed' ? 'cancelled' : 'pending';
    } finally {
      set({isPurchasing: false});
    }
  },

  /** Re-check the latest pending checkout (payment finished after the tab closed). */
  checkPayment: async () => {
    set({isPurchasing: true});
    try {
      const result = await subscriptionService.verify();
      set({status: {...result, exploreAccess: get().status?.exploreAccess}});
      return result.status === 'paid' ? 'paid' : 'pending';
    } finally {
      set({isPurchasing: false});
    }
  },

  loadShortlist: async () => {
    try {
      set({shortlist: await subscriptionService.getShortlists()});
    } catch (err) {
      console.error('Failed to load shortlist:', err);
    }
  },

  isSaved: (type, id) =>
    get().shortlist.some(item => shortlistKey(item.type, item.id) === shortlistKey(type, id)),

  /** Save or unsave; returns whether the item is now saved. */
  toggleSaved: async (type, id) => {
    const saved = get().isSaved(type, id);
    const items = saved
      ? await subscriptionService.removeShortlist(type, id)
      : await subscriptionService.addShortlist(type, id);
    set({shortlist: items});
    return !saved;
  },
}));
