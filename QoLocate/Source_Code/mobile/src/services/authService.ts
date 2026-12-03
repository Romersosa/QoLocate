import {User, UserPreferences} from '../types';
import api from './api';
import {POLICY_VERSION} from '../constants/legal';

// Shape returned by the backend wrapped in ApiResponse.data
type BackendUser = {
  id: string;
  email: string;
  created_at: string;
  full_name?: string | null;
  gender?: string | null;
};
type BackendPreferences = {
  id?: string;
  user_id: string;
  preferred_domains: string[];
  household_size?: number;
  monthly_income?: number;
  workplace_city?: string;
  commute_tolerance?: string;
  school_age_children?: number;
  relationship_status?: string;
  housing_status?: string | null;
  home_city?: string | null;
  monthly_amortization?: number | null;
  onboarding_completed?: boolean;
  updated_at: string | null;
};

function mapUser(raw: BackendUser): User {
  return {
    id: raw.id,
    email: raw.email,
    createdAt: raw.created_at,
    fullName: raw.full_name ?? undefined,
    gender: raw.gender ?? undefined,
  };
}

function mapPreferences(raw: BackendPreferences): UserPreferences {
  return {
    id: raw.id ?? '',
    userId: raw.user_id,
    selectedDomains: (raw.preferred_domains ?? []) as UserPreferences['selectedDomains'],
    householdSize: raw.household_size ?? undefined,
    monthlyIncome: raw.monthly_income ?? undefined,
    workplaceCity: raw.workplace_city ?? undefined,
    commuteTolerance: raw.commute_tolerance ?? undefined,
    schoolAgeChildren: raw.school_age_children ?? undefined,
    relationshipStatus: raw.relationship_status ?? undefined,
    housingStatus: raw.housing_status ?? undefined,
    homeCity: raw.home_city ?? undefined,
    monthlyAmortization: raw.monthly_amortization != null ? Number(raw.monthly_amortization) : undefined,
    onboardingCompleted: raw.onboarding_completed ?? false,
    updatedAt: raw.updated_at ?? new Date().toISOString(),
  };
}

export const authService = {
  async login(email: string, password: string): Promise<{user: User; token: string}> {
    const res = await api.post<{data: {user: BackendUser; token: string}; success: boolean}>(
      '/auth/login',
      {email, password},
    );
    const {user, token} = res.data.data;
    return {user: mapUser(user), token};
  },

  /**
   * `dataProcessingConsent` is the separate RA 10173 s13(a) consent, kept apart
   * from accepting the terms. The server stamps the time it was given; we only
   * say which version of the documents was on screen.
   */
  async register(
    email: string,
    password: string,
    fullName: string,
    gender: string,
    dataProcessingConsent: boolean,
  ): Promise<{email: string}> {
    const res = await api.post<{data: {user_id: string; email: string}; success: boolean}>(
      '/auth/register',
      {
        email,
        password,
        full_name: fullName,
        gender,
        policy_version: POLICY_VERSION,
        data_processing_consent: dataProcessingConsent,
      },
    );
    return {email: res.data.data.email};
  },

  async verifyOtp(email: string, code: string): Promise<{user: User; token: string}> {
    const res = await api.post<{data: {user: BackendUser; token: string}; success: boolean}>(
      '/auth/verify-otp',
      {email, code},
    );
    const {user, token} = res.data.data;
    return {user: mapUser(user), token};
  },

  async resendOtp(email: string): Promise<void> {
    await api.post('/auth/resend-otp', {email});
  },

  async forgotPassword(email: string): Promise<void> {
    await api.post('/auth/forgot-password', {email});
  },

  async resetPassword(email: string, code: string, newPassword: string): Promise<void> {
    await api.post('/auth/reset-password', {email, code, new_password: newPassword});
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.post('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
  },

  /** Permanently delete the signed-in account (password required). */
  async deleteAccount(password: string): Promise<void> {
    await api.post('/auth/delete-account', {password});
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  async getCurrentUser(): Promise<User> {
    const res = await api.get<{data: BackendUser; success: boolean}>('/auth/me');
    return mapUser(res.data.data);
  },

  async getPreferences(): Promise<UserPreferences> {
    const res = await api.get<{data: BackendPreferences; success: boolean}>(
      '/users/preferences',
    );
    return mapPreferences(res.data.data);
  },

  async updatePreferences(preferences: Partial<UserPreferences>): Promise<UserPreferences> {
    const body: Record<string, unknown> = {};
    if (preferences.selectedDomains !== undefined) body.selected_domains = preferences.selectedDomains;
    if (preferences.householdSize !== undefined) body.household_size = preferences.householdSize;
    if (preferences.monthlyIncome !== undefined) body.monthly_income = preferences.monthlyIncome;
    if (preferences.workplaceCity !== undefined) body.workplace_city = preferences.workplaceCity;
    if (preferences.commuteTolerance !== undefined) body.commute_tolerance = preferences.commuteTolerance;
    if (preferences.schoolAgeChildren !== undefined) body.school_age_children = preferences.schoolAgeChildren;
    if (preferences.relationshipStatus !== undefined) body.relationship_status = preferences.relationshipStatus;
    if (preferences.housingStatus !== undefined) body.housing_status = preferences.housingStatus;
    if (preferences.homeCity !== undefined) body.home_city = preferences.homeCity;
    if (preferences.monthlyAmortization !== undefined) body.monthly_amortization = preferences.monthlyAmortization;
    if (preferences.onboardingCompleted !== undefined) body.onboarding_completed = preferences.onboardingCompleted;

    const res = await api.put<{data: BackendPreferences; success: boolean}>(
      '/users/preferences',
      body,
    );
    return mapPreferences(res.data.data);
  },
};
