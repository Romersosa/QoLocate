// QoL Domains
export type QoLDomain =
  | 'housing'
  | 'income'
  | 'health'
  | 'urban_development'
  | 'education'
  | 'environment'
  | 'cost_of_living';

export interface DomainInfo {
  key: QoLDomain;
  label: string;
  description: string;
  icon: string;
  color: string;
}

// City Types
export interface City {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  population: number;
  areaSqKm: number;
  // Only returned by GET /cities/{id}?include=qol. True where barangays have
  // been curated (nearby places fetched) — gates the Explore Areas CTA.
  hasBarangayData?: boolean;
}

export interface CityIndicator {
  id: string;
  cityId: string;
  domain: QoLDomain;
  indicatorName: string;
  value: number;
  unit: string;
  source: string;
  year: number;
}

export interface QoLScore {
  id: string;
  cityId: string;
  domain: QoLDomain;
  normalizedScore: number;
  year: number;
}

export interface QoLIndex {
  id: string;
  cityId: string;
  overallScore: number;
  housingScore: number;
  incomeScore: number;
  healthScore: number;
  urbanDevScore: number;
  educationScore: number;
  environmentScore: number;
  costLivingScore: number;
  year: number;
  computedAt: string;
}

export interface CityWithQoL extends City {
  qolIndex: QoLIndex;
  /**
   * Personalized 0-100 fit score, present only on cities that came back from
   * `/insights/recommend`. This — not `qolIndex.overallScore` — is what the
   * recommendation ranking is sorted by, so any screen showing a ranked list
   * has to display this one or the order will look wrong.
   */
  matchScore?: number;
  /** Household budget estimate for this city (recommendations only, needs an income). */
  budget?: HouseholdBudget | null;
  /** Plain, data-backed reasons for the city's place in the list (recommendations only). */
  matchReasons?: MatchReason[];
}

export type BudgetStatus = 'fits' | 'tight' | 'over';

export interface HouseholdBudget {
  monthlyIncome: number;
  householdSize: number;
  items: {
    rent: number;
    electricity: number;
    water: number;
    food: number;
    transport: number;
    /** Home loan on a home the household already has, still paid after moving. */
    homeLoan?: number;
  };
  total: number;
  leftover: number;
  rentShare: number;
  status: BudgetStatus;
  statusLabel: string;
  unitLabel: string;
  rentIsEstimate: boolean;
  waterProvider: string;
  electricityKwh: number;
  waterM3: number;
  transportNote: string;
  rentSource: string;
  /** Monthly income this household would need for the city to fit the budget. */
  incomeNeeded?: number;
}

export interface MatchReason {
  kind: 'budget' | 'priority' | 'family' | 'commute' | 'tradeoff';
  positive: boolean;
  text: string;
}

// User Types
export interface User {
  id: string;
  email: string;
  createdAt: string;
  fullName?: string;
  gender?: string;
}

export interface UserPreferences {
  id: string;
  userId: string;
  selectedDomains: QoLDomain[];
  householdSize?: number;
  monthlyIncome?: number;
  workplaceCity?: string;
  commuteTolerance?: string;
  schoolAgeChildren?: number;
  relationshipStatus?: string;
  /** 'renting' | 'own' | 'mortgage' | 'family' */
  housingStatus?: string;
  /** City of the home the household already has (left out of the recommendations). */
  homeCity?: string;
  /** Monthly home loan payment, only for housingStatus 'mortgage'. */
  monthlyAmortization?: number;
  onboardingCompleted?: boolean;
  updatedAt: string;
}

// AI Insight Types
export interface AIInsight {
  id: string;
  cityId: string;
  type: 'explanation' | 'comparison' | 'recommendation';
  content: string;
  factors: InsightFactor[];
  generatedAt: string;
}

export interface InsightFactor {
  domain: QoLDomain;
  indicator: string;
  impact: 'positive' | 'negative' | 'neutral';
  contribution: number;
}

// Domain Detail Types
export interface DomainDetailData {
  domain: QoLDomain;
  label: string;
  score: number;
  cityName: string;
  description: string;
  primaryIndicator: string;
  formulaDescription: string;
  formulaPlain: string;
  normalizationMethod: string;
  dataSource: {
    name: string;
    dataset: string;
    year: number;
    url: string;
    type: string;
  };
  internationalReference: string;
  indicators: {
    id: string;
    cityId: string;
    domain: QoLDomain;
    indicator_name: string;
    value: number;
    unit: string;
    source: string;
    year: number;
  }[];
}

export interface DomainInsight {
  id: string;
  cityId: string;
  domain: QoLDomain;
  content: string;
  generatedAt: string;
}

// SHAP Types
export interface SHAPContribution {
  domain: string;
  label: string;
  domain_score: number;
  shap_value: number;
  direction: 'positive' | 'negative';
}

export interface SHAPResult {
  city_id: string;
  overall_score: number;
  baseline_score: number;
  contributions: SHAPContribution[];
}

// Comparison Types
export interface CityComparison {
  cities: CityWithQoL[];
  insights: AIInsight[];
  rankedBy: QoLDomain | 'overall';
}

// Explore Areas (Barangay) Types
export interface Barangay {
  id: string;
  cityId: string;
  name: string;
  latitude: number;
  longitude: number;
  population: number | null;
}

// Barangay rent was removed on 2026-10-10 (no sufficient real data), so the
// detail endpoint now returns the same shape as the list.
export type BarangayDetail = Barangay;

export interface POI {
  place_id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating: number | null;
}

export type BarangayPoisByDomain = Partial<Record<QoLDomain, POI[]>>;

// API Response Types
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// Navigation Types
export type RootStackParamList = {
  Auth: undefined;
  Onboarding: undefined;
  Main: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  OtpVerification: {email: string};
  // Also present in ProfileStackParamList: the documents have to be readable
  // before signing up, not just from the Profile tab afterwards.
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Explore: undefined;
  Compare: undefined;
  Profile: undefined;
};

export type HomeStackParamList = {
  HomeScreen: undefined;
  CityDetail: {cityId: string};
  CityInsights: undefined;
  DomainDetail: {cityId: string; domainKey: QoLDomain};
  CityFeedback: {cityId: string; cityName: string};
  BarangayList: {cityId: string; cityName: string};
  AreaDetail: {barangayId: string};
  DataSources: undefined;
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
  Premium: undefined;
};

export type CompareStackParamList = {
  CompareSelect: undefined;
  CompareResult: {cityIds: string[]};
  CompareDomainDetail: {cityIds: string[]; domainKey: string};
  Premium: undefined;
};

export interface MethodologyDataSource {
  name: string;
  dataset: string;
  year: number;
  url: string;
  type: string;
}

export interface MethodologyDomain {
  domain: string;
  label: string;
  description: string;
  weight: number;
  primaryIndicator: string;
  formulaPlain: string;
  normalizationMethod: string;
  dataSource: MethodologyDataSource;
  internationalReference: string;
}

export type ProfileStackParamList = {
  ProfileHome: undefined;
  Recommendations: undefined;
  CityDetail: {cityId: string};
  DomainDetail: {cityId: string; domainKey: QoLDomain};
  CompareRecommendations: {cityIds: string[]};
  CompareRecommendationsDomain: {cityIds: string[]; domainKey: string};
  CityFeedback: {cityId: string; cityName: string};
  BarangayList: {cityId: string; cityName: string};
  AreaDetail: {barangayId: string};
  DataSources: undefined;
  ChangePassword: undefined;
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
  Premium: undefined;
  Shortlists: undefined;
  DeleteAccount: undefined;
};
