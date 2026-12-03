export interface User {
  id: string;
  email: string;
  role: string;
  is_verified: boolean;
  is_active: boolean;
  /** Can use the app but cannot post resident comments. */
  is_restricted?: boolean;
  created_at: string;
}

export interface UserPreferences {
  user_id: string;
  preferred_domains: string[];
  household_size: number;
  monthly_income: number;
  workplace_city: string;
}

export interface UserDetail {
  user: User;
  preferences: UserPreferences | null;
}

export interface City {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  population: number;
  area_sqkm: number;
  qol: QoLScore | null;
}

export interface QoLScore {
  id: string;
  city_id: string;
  overall_score: number;
  housing_score: number;
  income_score: number;
  health_score: number;
  urban_dev_score: number;
  education_score: number;
  environment_score: number;
  cost_living_score: number;
  year: number;
}

export interface DashboardStats {
  total_users: number;
  verified_users: number;
  new_this_week: number;
  total_cities: number;
  avg_qol_score: number;
}

export interface ScoreDistribution {
  city: string;
  overall: number;
  housing: number;
  income: number;
  health: number;
  urban_dev: number;
  education: number;
  environment: number;
  cost_living: number;
}

export interface UserGrowth {
  week: string;
  count: number;
}

export interface PipelineStatus {
  [key: string]: {
    status: string;
    message?: string;
    error?: string;
    started_at?: string;
    completed_at?: string;
  };
}

export interface Barangay {
  id: string;
  city_id: string;
  name: string;
  latitude: number;
  longitude: number;
  population: number | null;
}

export interface PaginatedUsers {
  users: User[];
  total: number;
  page: number;
  per_page: number;
}

export interface PaginatedBarangays {
  barangays: Barangay[];
  total: number;
  page: number;
  per_page: number;
}

export interface BarangayCitySummary {
  city_id: string;
  barangays: number;
  with_places: number;
}
