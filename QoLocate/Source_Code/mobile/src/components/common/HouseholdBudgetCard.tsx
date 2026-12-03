import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {colors, spacing, borderRadius, typography} from '../../theme';
import {BudgetStatus, HouseholdBudget, MatchReason} from '../../types';

/**
 * Household budget estimate for one city, plus the plain reasons behind its
 * place in the user's list. Panel revision (Nov 2026): a recommendation has to
 * show whether the household can actually afford the city — rent, bills, food
 * and commute in pesos — and justify the pick in checkable terms.
 */

const peso = (v: number) => `₱${Math.round(Math.abs(v)).toLocaleString('en-PH')}`;

const STATUS_STYLE: Record<BudgetStatus, {bg: string; fg: string; icon: string}> = {
  fits: {bg: '#E3F2E5', fg: '#2E6B3A', icon: 'check-circle'},
  tight: {bg: '#FFF4D6', fg: '#8A6400', icon: 'alert-circle-outline'},
  over: {bg: '#FBE4E4', fg: '#A33A3A', icon: 'close-circle-outline'},
};

export const BudgetStatusChip: React.FC<{budget: HouseholdBudget; compact?: boolean}> = ({
  budget,
  compact,
}) => {
  const s = STATUS_STYLE[budget.status];
  return (
    <View style={[styles.chip, {backgroundColor: s.bg}, compact && styles.chipCompact]}>
      <Icon name={s.icon as any} size={compact ? 12 : 14} color={s.fg} />
      <Text style={[styles.chipText, {color: s.fg}, compact && styles.chipTextCompact]}>
        {budget.statusLabel}
      </Text>
    </View>
  );
};

const Row: React.FC<{icon: string; label: string; note?: string; value: number}> = ({
  icon,
  label,
  note,
  value,
}) => (
  <View style={styles.row}>
    <Icon name={icon as any} size={16} color={colors.sage} style={styles.rowIcon} />
    <View style={styles.rowLabelCol}>
      <Text style={styles.rowLabel}>{label}</Text>
      {note ? <Text style={styles.rowNote}>{note}</Text> : null}
    </View>
    <Text style={styles.rowValue}>{peso(value)}</Text>
  </View>
);

export const HouseholdBudgetCard: React.FC<{cityName: string; budget: HouseholdBudget}> = ({
  cityName,
  budget,
}) => {
  const b = budget;
  const over = b.leftover < 0;
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Monthly budget in {cityName}</Text>
        <BudgetStatusChip budget={b} />
      </View>
      <Text style={styles.subtitle}>
        Household of {b.householdSize} · income {peso(b.monthlyIncome)} a month
      </Text>

      <Row icon="home-outline" label="Rent (estimate)" note={b.unitLabel} value={b.items.rent} />
      <Row icon="flash-outline" label="Electricity" note={`Meralco, about ${b.electricityKwh} kWh`} value={b.items.electricity} />
      <Row icon="water-outline" label="Water" note={`${b.waterProvider}, about ${b.waterM3} m³`} value={b.items.water} />
      <Row icon="food-apple-outline" label="Food (minimum)" note="PSA NCR food threshold" value={b.items.food} />
      <Row icon="bus" label="Commute" note={b.transportNote} value={b.items.transport} />
      {b.items.homeLoan ? (
        <Row
          icon="home-city-outline"
          label="Home loan"
          note="on your current home, still paid after moving"
          value={b.items.homeLoan}
        />
      ) : null}

      <View style={styles.divider} />
      <View style={styles.row}>
        <Text style={styles.totalLabel}>Total</Text>
        <Text style={styles.totalValue}>{peso(b.total)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.totalLabel, {color: over ? STATUS_STYLE.over.fg : STATUS_STYLE.fits.fg}]}>
          {over ? 'Short by' : 'Left over'}
        </Text>
        <Text style={[styles.totalValue, {color: over ? STATUS_STYLE.over.fg : STATUS_STYLE.fits.fg}]}>
          {peso(b.leftover)}
        </Text>
      </View>
      <Text style={styles.footnote}>
        Rent takes {Math.round(b.rentShare * 100)}% of income (guideline: 30% or less); a fit also
        leaves at least 10% of income. Rent is
        priced for the largest home that stays within 30% of your income: a room or small
        apartment from PSA census rents, or an apartment from Numbeo Metro Manila rents scaled
        by the city's Cost of Living score. Bills, food and fares use Meralco, MWSS, PSA and
        LTFRB rates. Estimates only.
      </Text>
    </View>
  );
};

/**
 * Shown above the results when even the closest city is over budget: the list
 * is then ordered by the smallest shortfall, and the household is told plainly
 * that no city fits and what income it would take, instead of being sold a
 * "best match" it cannot pay for.
 */
export const NoCityFitsBanner: React.FC<{cityName: string; budget: HouseholdBudget}> = ({
  cityName,
  budget,
}) => {
  if (budget.status !== 'over') return null;
  const s = STATUS_STYLE.over;
  return (
    <View style={[styles.banner, {backgroundColor: s.bg}]}>
      <Icon name="alert-octagon-outline" size={20} color={s.fg} style={styles.rowIcon} />
      <View style={styles.rowLabelCol}>
        <Text style={[styles.bannerTitle, {color: s.fg}]}>
          No city fully fits your budget yet
        </Text>
        <Text style={styles.bannerText}>
          Even in a {budget.unitLabel}, every city costs more than your{' '}
          {peso(budget.monthlyIncome)} monthly household income. The cities below are
          ordered by the smallest shortfall. The closest, {cityName}, is short by about{' '}
          {peso(budget.leftover)} a month
          {budget.incomeNeeded ? ` and would need about ${peso(budget.incomeNeeded)}` : ''}.
          Another earner, a higher income, or sharing a unit would close the gap.
        </Text>
      </View>
    </View>
  );
};

export const MatchReasonsList: React.FC<{reasons: MatchReason[]; title?: string}> = ({
  reasons,
  title = 'Why this city?',
}) => {
  if (!reasons || reasons.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {reasons.map((r, i) => (
        <View key={i} style={styles.reasonRow}>
          <Icon
            name={(r.positive ? 'check-circle-outline' : r.kind === 'tradeoff' ? 'scale-unbalanced' : 'alert-circle-outline') as any}
            size={16}
            color={r.positive ? STATUS_STYLE.fits.fg : r.kind === 'budget' ? STATUS_STYLE.over.fg : colors.sage}
            style={styles.rowIcon}
          />
          <Text style={styles.reasonText}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  banner: {
    flexDirection: 'row',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  bannerTitle: {
    fontSize: typography.base,
    fontWeight: typography.bold,
    marginBottom: spacing.xs,
  },
  bannerText: {
    fontSize: typography.sm,
    color: colors.dark,
    lineHeight: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: typography.base,
    fontWeight: typography.bold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  chipCompact: {paddingHorizontal: 6, paddingVertical: 2},
  chipText: {fontSize: typography.sm, fontWeight: typography.semibold},
  chipTextCompact: {fontSize: typography.xs},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
  },
  rowIcon: {marginRight: spacing.sm, marginTop: 1},
  rowLabelCol: {flex: 1},
  rowLabel: {fontSize: typography.sm, color: colors.dark, fontWeight: typography.medium},
  rowNote: {fontSize: typography.xs, color: colors.textMuted, marginTop: 1},
  rowValue: {fontSize: typography.sm, color: colors.dark, fontWeight: typography.semibold},
  divider: {height: 1, backgroundColor: colors.divider, marginVertical: spacing.xs},
  totalLabel: {flex: 1, fontSize: typography.base, fontWeight: typography.bold, color: colors.dark},
  totalValue: {fontSize: typography.base, fontWeight: typography.bold, color: colors.dark},
  footnote: {
    fontSize: typography.xs,
    color: colors.textMuted,
    marginTop: spacing.sm,
    lineHeight: 15,
  },
  reasonRow: {flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4},
  reasonText: {flex: 1, fontSize: typography.sm, color: colors.dark, lineHeight: 19},
});
