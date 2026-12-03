import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {CityWithQoL} from '../../types';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

interface Props {
  cities: CityWithQoL[];
  onCityPress?: (city: CityWithQoL) => void;
}

const RANK_LABELS = ['Best Match', '2nd Pick', '3rd Pick'];
const RANK_COLORS = [colors.mint, colors.sage, colors.sageLight];

const TopMatchesChart: React.FC<Props> = ({cities, onCityPress}) => {
  const top3 = cities.slice(0, 3);
  if (top3.length === 0) return null;

  // The list arrives sorted by match score, so the bars have to plot the match
  // score too — plotting overallScore here is what made #1 look worse than #3.
  const scoreOf = (city: CityWithQoL) =>
    city.matchScore ?? city.qolIndex.overallScore;
  const showingMatch = top3.some(c => c.matchScore != null);
  const maxScore = Math.max(...top3.map(scoreOf), 1);

  return (
    <View style={styles.container}>
      {top3.map((city, idx) => {
        const score = scoreOf(city);
        const widthPct = Math.max(15, (score / maxScore) * 100);
        const barColor = RANK_COLORS[idx] ?? colors.sageLight;

        return (
          <TouchableOpacity
            key={city.id}
            activeOpacity={onCityPress ? 0.85 : 1}
            onPress={() => onCityPress?.(city)}
            style={styles.row}>
            <View style={styles.rowHeader}>
              <View style={styles.rankBadge}>
                <Text style={styles.rankText}>#{idx + 1}</Text>
              </View>
              <Text style={styles.cityName} numberOfLines={1}>
                {city.name}
              </Text>
              <Text style={styles.scoreValue}>{score.toFixed(0)}</Text>
            </View>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {width: `${widthPct}%`, backgroundColor: barColor},
                ]}
              />
            </View>
            <View style={styles.rankLabelRow}>
              <Text style={styles.rankLabel}>{RANK_LABELS[idx] ?? ''}</Text>
              {showingMatch && (
                <Text style={styles.secondaryScore}>
                  City QoL {city.qolIndex.overallScore.toFixed(0)}
                </Text>
              )}
            </View>
          </TouchableOpacity>
        );
      })}
      <View style={styles.legendRow}>
        <MaterialCommunityIcons name="chart-bar" size={14} color={colors.sage} />
        <Text style={styles.legendText}>
          {showingMatch
            ? 'Match score (0–100) — your priorities, not the city average'
            : 'Overall city QoL score (0–100)'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    ...shadows.sm,
    gap: spacing.md,
  },
  row: {
    gap: spacing.xs,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    fontSize: typography.xs,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  cityName: {
    flex: 1,
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  scoreValue: {
    fontSize: typography.lg,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  barTrack: {
    height: 14,
    backgroundColor: colors.background,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
  rankLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: 36,
  },
  rankLabel: {
    fontSize: typography.xs,
    color: colors.sage,
  },
  secondaryScore: {
    fontSize: typography.xs,
    color: colors.sage,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  legendText: {
    fontSize: typography.xs,
    color: colors.sage,
  },
});

export default TopMatchesChart;
