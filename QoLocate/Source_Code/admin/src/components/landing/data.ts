// Static content for the public landing page.
//
// CITY_SNAPSHOT mirrors GET /cities/rankings as of 2026-10-05. The page shows
// it immediately and swaps in the live numbers once the API answers, so a
// cold Render start never leaves the rankings empty.

// Permanent home of the latest APK (Supabase Storage, public "releases" bucket).
// A new build replaces releases/qolocate.apk in place, so this URL never changes.
export const APK_URL =
  'https://vudsyeztscyzkphmzagu.supabase.co/storage/v1/object/public/releases/qolocate.apk';

export type DomainKey =
  | 'housing'
  | 'income'
  | 'health'
  | 'urbanDev'
  | 'education'
  | 'environment'
  | 'costLiving';

export interface CityScores {
  name: string;
  overall: number;
  scores: Record<DomainKey, number>;
}

export interface Domain {
  key: DomainKey;
  label: string;
  weight: number;
  source: string;
}

// Weights match app/core/scoring.py; sources match domain_metadata.py.
export const DOMAINS: Domain[] = [
  { key: 'income', label: 'Income', weight: 20, source: 'BLGF, 2025' },
  { key: 'housing', label: 'Housing', weight: 15, source: 'PSA, 2024' },
  { key: 'health', label: 'Health', weight: 15, source: 'DOH, 2025' },
  { key: 'urbanDev', label: 'Urban Development', weight: 15, source: 'MMDA / DPWH, 2025' },
  { key: 'education', label: 'Education', weight: 15, source: 'PSA, 2025' },
  { key: 'environment', label: 'Environment', weight: 10, source: 'DENR-EMB, MMDA, Open-Meteo, 2025' },
  { key: 'costLiving', label: 'Cost of Living', weight: 10, source: 'Numbeo / PSA CPI, 2025' },
];

type Row = [string, number, number, number, number, number, number, number, number];

// name, overall, housing, income, health, urbanDev, education, environment, costLiving
const ROWS: Row[] = [
  ['Quezon City', 79.6, 73, 100, 88, 80, 85, 47, 60],
  ['Makati', 78.9, 84, 96, 87, 82, 89, 62, 22],
  ['Pasig', 75.6, 66, 91, 75, 78, 86, 67, 50],
  ['Mandaluyong', 74.3, 90, 81, 68, 72, 80, 58, 58],
  ['Muntinlupa', 73.6, 56, 78, 70, 75, 85, 91, 60],
  ['San Juan', 73.5, 95, 69, 65, 68, 88, 61, 62],
  ['Parañaque', 72.5, 67, 84, 68, 68, 84, 65, 62],
  ['Marikina', 72.4, 77, 70, 78, 65, 86, 55, 70],
  ['Manila', 70.8, 86, 90, 85, 60, 83, 15, 42],
  ['Pasay', 70.2, 57, 84, 65, 70, 92, 56, 52],
  ['Valenzuela', 69.5, 68, 76, 72, 60, 82, 48, 72],
  ['Taguig', 69.0, 40, 91, 62, 85, 89, 64, 30],
  ['Las Piñas', 68.8, 65, 74, 70, 62, 83, 52, 68],
  ['Malabon', 62.5, 61, 64, 58, 52, 77, 53, 72],
  ['Caloocan', 60.9, 40, 76, 72, 55, 79, 18, 70],
  ['Pateros', 58.0, 74, 30, 45, 45, 90, 61, 78],
  ['Navotas', 53.6, 41, 42, 48, 48, 79, 53, 75],
];

export const CITY_SNAPSHOT: CityScores[] = ROWS.map(
  ([name, overall, housing, income, health, urbanDev, education, environment, costLiving]) => ({
    name,
    overall,
    scores: { housing, income, health, urbanDev, education, environment, costLiving },
  })
);

interface RankingsResponse {
  data: {
    name: string;
    qolIndex: {
      overallScore: number;
      housingScore: number;
      incomeScore: number;
      healthScore: number;
      urbanDevScore: number;
      educationScore: number;
      environmentScore: number;
      costLivingScore: number;
    } | null;
  }[];
}

export function parseRankings(body: RankingsResponse): CityScores[] {
  return body.data
    .filter((c) => c.qolIndex)
    .map((c) => {
      const q = c.qolIndex!;
      return {
        name: c.name,
        overall: q.overallScore,
        scores: {
          housing: q.housingScore,
          income: q.incomeScore,
          health: q.healthScore,
          urbanDev: q.urbanDevScore,
          education: q.educationScore,
          environment: q.environmentScore,
          costLiving: q.costLivingScore,
        },
      };
    })
    .sort((a, b) => b.overall - a.overall);
}

export const PROFILE_QUESTIONS = [
  'Monthly income',
  'Household size',
  'Workplace',
  'Commute tolerance',
  'Family & kids',
  'Relationship status',
  'QoL priorities',
];

// Roles from the manuscript's "Individual Member Competencies" (Chapter 3).
export const TEAM = [
  { name: 'John Paul P. Castillo', role: 'System Analyst' },
  { name: 'Kyle Jocas Del Fonso', role: 'Project Manager' },
  { name: 'Matthew N. Espidol', role: 'Quality Assurance' },
  { name: 'Romer Gian J. Sosa', role: 'Lead Programmer' },
];
