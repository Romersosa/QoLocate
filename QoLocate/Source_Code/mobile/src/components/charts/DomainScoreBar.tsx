import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {DomainInfo} from '../../types';
import {colors, spacing, borderRadius, typography} from '../../theme';
import {getScoreColor, getDomainInterpretation} from '../../utils/scoreInterpretation';

interface Props {
  domain: DomainInfo;
  score: number;
}

const DomainScoreBar: React.FC<Props> = ({domain, score}) => {
  const percentage = Math.min(100, Math.max(0, score));
  const scoreColor = getScoreColor(score);
  const {label, description} = getDomainInterpretation(domain.key, score);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.labelContainer}>
          <View style={[styles.iconContainer, {backgroundColor: scoreColor + '15'}]}>
            <MaterialCommunityIcons
              name={domain.icon as any}
              size={16}
              color={scoreColor}
            />
          </View>
          <Text style={styles.label}>{domain.label}</Text>
        </View>
        <View style={styles.scoreRow}>
          <View style={[styles.labelBadge, {backgroundColor: scoreColor + '18'}]}>
            <Text style={[styles.labelBadgeText, {color: scoreColor}]}>{label}</Text>
          </View>
          <Text style={[styles.score, {color: scoreColor}]}>
            {score.toFixed(1)}
          </Text>
        </View>
      </View>
      <View style={styles.barBackground}>
        <View
          style={[
            styles.barFill,
            {
              width: `${percentage}%`,
              backgroundColor: scoreColor,
            },
          ]}
        />
      </View>
      <Text style={styles.description} numberOfLines={2}>
        {description}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  label: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.textPrimary,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  labelBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  labelBadgeText: {
    fontSize: 10,
    fontWeight: typography.semibold,
  },
  score: {
    fontSize: typography.base,
    fontWeight: typography.bold,
  },
  barBackground: {
    height: 6,
    backgroundColor: colors.border,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
  description: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
    marginTop: spacing.xs,
  },
});

export default DomainScoreBar;
