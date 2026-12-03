import {create} from 'zustand';
import {persist, createJSONStorage} from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {User, UserPreferences, QoLDomain} from '../types';
import {authService} from '../services/authService';

interface AuthState {
  user: User | null;
  preferences: UserPreferences | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  token: string | null;
  pendingCityId: string | null;
  matchedCityId: string | null;
  matchedCityName: string | null;
  /**
   * Bumped on every successful write to preferences. Screens that derive
   * something expensive from the profile (the AI recommendations) compare this
   * against the revision they last fetched at, so an edit invalidates their
   * results without them having to diff the profile field by field.
   */
  preferencesRevision: number;

  setUser: (user: User | null) => void;
  setPreferences: (preferences: UserPreferences | null) => void;
  setToken: (token: string | null) => void;
  setLoading: (loading: boolean) => void;
  setPendingCityId: (cityId: string | null) => void;
  setMatchedCity: (cityId: string | null, cityName: string | null) => void;
  updateSelectedDomains: (domains: QoLDomain[]) => void;
  loadPreferences: () => Promise<void>;
  startSession: (token: string, user: User) => Promise<void>;
  savePreferences: (domains: QoLDomain[]) => Promise<void>;
  saveOnboardingProfile: (profile: Partial<UserPreferences>) => Promise<void>;
  updateProfile: (patch: Partial<UserPreferences>) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      preferences: null,
      isAuthenticated: false,
      isLoading: false,
      token: null,
      pendingCityId: null,
      matchedCityId: null,
      matchedCityName: null,
      preferencesRevision: 0,

      setUser: (user: User | null) =>
        set({
          user,
          isAuthenticated: !!user,
        }),

      setPreferences: (preferences: UserPreferences | null) =>
        set({preferences}),

      setToken: (token: string | null) => set({token}),

      setLoading: (loading: boolean) => set({isLoading: loading}),

      setPendingCityId: (cityId: string | null) => set({pendingCityId: cityId}),

      setMatchedCity: (cityId: string | null, cityName: string | null) =>
        set({matchedCityId: cityId, matchedCityName: cityName}),

      updateSelectedDomains: (domains: QoLDomain[]) => {
        const currentPrefs = get().preferences;
        if (currentPrefs) {
          set({
            preferences: {
              ...currentPrefs,
              selectedDomains: domains,
              updatedAt: new Date().toISOString(),
            },
          });
        }
      },

      /**
       * Sign-in: fetch the saved profile BEFORE flagging the user as signed in.
       * Setting the user first made the navigator render for a moment with no
       * preferences, which reads as "onboarding not done" and flashed the
       * onboarding wizard; if that fetch then failed, the wizard stayed.
       * A brand-new account gets default (not-onboarded) preferences from the
       * server, so a failure here is a real error and the sign-in is undone.
       */
      startSession: async (token: string, user: User) => {
        set({token});
        try {
          const prefs = await authService.getPreferences();
          set({preferences: prefs, user, isAuthenticated: true});
        } catch (err) {
          set({token: null});
          throw new Error("Signed in, but your profile couldn't be loaded. Please try again.");
        }
      },

      loadPreferences: async () => {
        try {
          const prefs = await authService.getPreferences();
          set({preferences: prefs});
        } catch {
          // Silently fail — preferences default to empty
        }
      },

      savePreferences: async (domains: QoLDomain[]) => {
        const updated = await authService.updatePreferences({
          selectedDomains: domains,
        });
        set(state => ({
          preferences: updated,
          preferencesRevision: state.preferencesRevision + 1,
        }));
      },

      saveOnboardingProfile: async (profile: Partial<UserPreferences>) => {
        const updated = await authService.updatePreferences({
          ...profile,
          onboardingCompleted: true,
        });
        set(state => ({
          preferences: updated,
          preferencesRevision: state.preferencesRevision + 1,
        }));
      },

      // Edits made from the Profile screen after onboarding. Sends only the
      // changed fields — the backend strips nulls from the payload, so an
      // omitted field keeps its stored value rather than being wiped.
      updateProfile: async (patch: Partial<UserPreferences>) => {
        const updated = await authService.updatePreferences(patch);
        set(state => ({
          preferences: updated,
          preferencesRevision: state.preferencesRevision + 1,
        }));
      },

      logout: () =>
        set({
          user: null,
          preferences: null,
          isAuthenticated: false,
          token: null,
          pendingCityId: null,
          matchedCityId: null,
          matchedCityName: null,
        }),
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        token: state.token,
        matchedCityId: state.matchedCityId,
        matchedCityName: state.matchedCityName,
      }),
    },
  ),
);
