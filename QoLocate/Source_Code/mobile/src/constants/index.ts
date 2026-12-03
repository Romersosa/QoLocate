import {Platform} from 'react-native';
import {DomainInfo} from '../types';
import {colors, domainColors} from '../theme';

// Physical device on the same network uses the host machine's LAN IP.
// EXPO_PUBLIC_API_URL overrides it for a dev session against another backend,
// e.g. production when the local backend and Metro don't both fit in memory:
//   $env:EXPO_PUBLIC_API_URL="https://qolocate.onrender.com/api/v1"; npx expo start
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (__DEV__ ? 'http://192.168.100.2:8000/api/v1' : 'https://qolocate.onrender.com/api/v1');

export const SUPABASE_URL = 'YOUR_SUPABASE_URL';
export const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

// Quality of Life Domains - Refined colors
export const QOL_DOMAINS: DomainInfo[] = [
  {
    key: 'housing',
    label: 'Housing',
    description: 'Housing quality, affordability, and living conditions',
    icon: 'home-outline',
    color: domainColors.housing,
  },
  {
    key: 'income',
    label: 'Income',
    description: 'Job availability, wages, and economic opportunities',
    icon: 'briefcase-outline',
    color: domainColors.income,
  },
  {
    key: 'health',
    label: 'Health',
    description: 'Healthcare access, facilities, and health outcomes',
    icon: 'heart-outline',
    color: domainColors.health,
  },
  {
    key: 'urban_development',
    label: 'Urban Dev',
    description: 'Infrastructure, transportation, and city planning',
    icon: 'city-variant-outline',
    color: domainColors.urban_development,
  },
  {
    key: 'education',
    label: 'Education',
    description: 'Schools, literacy rates, and educational attainment',
    icon: 'school-outline',
    color: domainColors.education,
  },
  {
    key: 'environment',
    label: 'Environment',
    description: 'Air quality, green spaces, and environmental factors',
    icon: 'leaf',
    color: domainColors.environment,
  },
  {
    key: 'cost_of_living',
    label: 'Cost of Living',
    description: 'Daily expenses, utilities, and overall affordability',
    icon: 'cash-multiple',
    color: domainColors.cost_of_living,
  },
];

// Metro Manila Cities/Municipalities
export const METRO_MANILA_CITIES = [
  'Caloocan',
  'Las Piñas',
  'Makati',
  'Malabon',
  'Mandaluyong',
  'Manila',
  'Marikina',
  'Muntinlupa',
  'Navotas',
  'Parañaque',
  'Pasay',
  'Pasig',
  'Quezon City',
  'San Juan',
  'Taguig',
  'Valenzuela',
  'Pateros',
];

// Score Ranges for Visualization - Refined
export const SCORE_RANGES = {
  excellent: {min: 80, max: 100, color: colors.scoreExcellent, label: 'Excellent'},
  good: {min: 70, max: 79, color: colors.scoreGood, label: 'Good'},
  average: {min: 60, max: 69, color: colors.scoreAverage, label: 'Average'},
  belowAverage: {min: 50, max: 59, color: colors.scoreBelowAverage, label: 'Fair'},
  poor: {min: 0, max: 49, color: colors.scorePoor, label: 'Needs Work'},
};

// Onboarding Profiling Options
export const INCOME_BRACKETS = [
  {label: 'Below PHP 15,000', value: 15000},
  {label: 'PHP 15,000 - 30,000', value: 22500},
  {label: 'PHP 30,000 - 50,000', value: 40000},
  {label: 'PHP 50,000 - 100,000', value: 75000},
  {label: 'Above PHP 100,000', value: 125000},
];

export const COMMUTE_OPTIONS = [
  {label: 'Less than 30 minutes', value: '<30min'},
  {label: '30 - 60 minutes', value: '30-60min'},
  {label: 'More than 60 minutes', value: '60+min'},
  {label: "Doesn't matter", value: 'any'},
];

export const RELATIONSHIP_OPTIONS = [
  {label: 'Single', value: 'single', description: 'Living alone or with roommates'},
  {label: 'In a relationship / Married', value: 'partnered', description: 'Living with a partner or spouse'},
];

/**
 * Housing situation (panel revision, Nov 2026). Anything but 'renting' names a
 * home city, which is left out of the recommendations ("where should we
 * move?"); a home loan is still paid after moving, so it is added to every
 * city's budget.
 */
export const HOUSING_OPTIONS = [
  {label: 'Renting / planning to rent', value: 'renting', description: 'You will pay rent wherever you live'},
  {label: 'Own a fully paid home', value: 'own', description: 'No rent or loan on your current home'},
  {label: 'Paying a home loan', value: 'mortgage', description: 'Monthly amortization on your current home'},
  {label: 'Living with family / relatives', value: 'family', description: 'Rent-free at a family home'},
];

export const GENDER_OPTIONS = [
  {label: 'Male', value: 'male'},
  {label: 'Female', value: 'female'},
  {label: 'Prefer not to say', value: 'prefer_not_to_say'},
];

export const WORKPLACE_OPTIONS = [
  ...METRO_MANILA_CITIES,
  'Remote / WFH',
  'Outside Metro Manila',
];

// Chart Colors
export const CHART_COLORS = [
  '#758173',
  '#9DD4A5',
  '#5A6558',
  '#C5EFCB',
  '#A3B0A0',
  '#7CB587',
  '#6B7B68',
];

// Map Configuration
export const MAP_CONFIG = {
  initialRegion: {
    latitude: 14.5995,
    longitude: 120.9842,
    latitudeDelta: 0.5,
    longitudeDelta: 0.5,
  },
  defaultZoom: 11,
};
