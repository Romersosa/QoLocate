import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Text} from 'react-native-paper';
import {useScoreRangesStore} from '../../store/scoreRangesStore';
import {getScoreLabel} from '../../utils/scoreInterpretation';
import {colors, spacing, borderRadius, typography} from '../../theme';

const TIER_DESCRIPTIONS: Record<string, string> = {
  Excellent:
    'The city excels in this area with top-tier conditions. Residents enjoy strong infrastructure, services, and outcomes.',
  Good:
    'Above-average conditions with minor areas for improvement. Most residents experience reliable services and solid quality of life.',
  Average:
    'Conditions are near the Metro Manila median. Basic needs are met but there is noticeable room for improvement.',
  Fair:
    'Below-average conditions that may affect daily life. Some residents face challenges in access or affordability.',
  'Needs Work':
    'Significant gaps exist that impact residents\u2019 well-being. Priority area requiring attention and investment.',
};

interface Props {
  highlightScore?: number;
  domain?: string;
}

const ScoreScaleLegend: React.FC<Props> = ({highlightScore, domain}) => {
  const ranges = useScoreRangesStore(s => s.getRangesForDomain)(domain);
  const methodology = useScoreRangesStore(s => s.methodology);

  const scaleItems = [
    {...ranges.excellent, range: `${ranges.excellent.min} - ${ranges.excellent.max}`},
    {...ranges.good, range: `${ranges.good.min} - ${ranges.good.max}`},
    {...ranges.average, range: `${ranges.average.min} - ${ranges.average.max}`},
    {...ranges.belowAverage, range: `${ranges.belowAverage.min} - ${ranges.belowAverage.max}`},
    {...ranges.poor, range: `${ranges.poor.min} - ${ranges.poor.max}`},
  ];

  const activeLabel = highlightScore !== undefined ? getScoreLabel(highlightScore, domain) : null;

  return (
    <View style={styles.container}>
      {scaleItems.map((item, index) => {
        const isActive = activeLabel === item.label;
        return (
          <View
            key={item.label}
            style={[
              styles.row,
              isActive && styles.rowHighlight,
              index < scaleItems.length - 1 && styles.rowSpacing,
            ]}>
            <View style={[styles.colorBar, {backgroundColor: item.color}]} />
            <View style={styles.headerRow}>
              <Text style={[styles.label, isActive && styles.labelActive]}>
                {item.label}
              </Text>
              <Text style={[styles.range, isActive && styles.rangeActive]}>
                {item.range}
              </Text>
            </View>
            <Text style={styles.description}>
              {TIER_DESCRIPTIONS[item.label] || ''}
            </Text>
          </View>
        );
      })}
      {methodology ? (
        <Text style={styles.methodology}>Ranges: {methodology}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {},
  row: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
  },
  rowHighlight: {
    backgroundColor: colors.mint + '20',
  },
  rowSpacing: {
    marginBottom: spacing.xs,
  },
  colorBar: {
    height: 3,
    width: 40,
    borderRadius: 2,
    marginBottom: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  label: {
    fontSize: typography.base,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  labelActive: {
    color: colors.dark,
  },
  range: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.textSecondary,
  },
  rangeActive: {
    color: colors.dark,
    fontWeight: typography.semibold,
  },
  description: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  methodology: {
    fontSize: typography.xs,
    color: colors.textMuted,
    fontStyle: 'italic',
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});

export default ScoreScaleLegend;
