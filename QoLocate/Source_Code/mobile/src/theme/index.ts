/**
 * QOLOCATE Design System
 *
 * A refined, elegant design language combining
 * minimalist aesthetics with professional UI patterns.
 *
 * Color Palette:
 * - Pure White (#FFFFFF) - Primary backgrounds, cards
 * - Dark Navy (#161925) - Primary text, headers
 * - Mint Green (#C5EFCB) - Accents, highlights, success
 * - Sage Green (#758173) - Secondary text, icons, muted elements
 */

export const colors = {
  // Primary Palette
  white: '#FFFFFF',
  dark: '#161925',
  mint: '#C5EFCB',
  sage: '#758173',

  // Extended Palette
  mintLight: '#E8F8EA',
  mintDark: '#9DD4A5',
  darkLight: '#2D3142',
  sageLight: '#A3B0A0',
  sageDark: '#5A6558',

  // Semantic Colors
  background: '#FAFBFC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  // Text Colors
  textPrimary: '#161925',
  textSecondary: '#758173',
  textMuted: '#A3B0A0',
  textInverse: '#FFFFFF',

  // Accent & Status
  accent: '#C5EFCB',
  accentDark: '#758173',
  success: '#C5EFCB',
  error: '#E57373',
  warning: '#FFD54F',

  // Score Colors (refined)
  scoreExcellent: '#7CB587',
  scoreGood: '#9DD4A5',
  scoreAverage: '#C5EFCB',
  scoreBelowAverage: '#E0D68A',
  scorePoor: '#D4A5A5',

  // UI Elements
  border: '#E8ECE9',
  borderLight: '#F0F4F1',
  divider: '#E8ECE9',
  overlay: 'rgba(22, 25, 37, 0.5)',
  shadow: 'rgba(22, 25, 37, 0.08)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  // Font weights
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,

  // Font sizes
  xs: 11,
  sm: 13,
  base: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  display: 40,
};

export const shadows = {
  sm: {
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  lg: {
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
};

// Domain colors (refined to match palette)
export const domainColors = {
  housing: '#758173',
  income: '#5A6558',
  health: '#7CB587',
  urban_development: '#9DD4A5',
  education: '#A3B0A0',
  environment: '#C5EFCB',
  cost_of_living: '#6B7B68',
};

// Chart colors (harmonious with palette)
export const chartColors = [
  '#758173',
  '#9DD4A5',
  '#5A6558',
  '#C5EFCB',
  '#A3B0A0',
  '#7CB587',
  '#6B7B68',
];

export default {
  colors,
  spacing,
  borderRadius,
  typography,
  shadows,
  domainColors,
  chartColors,
};
