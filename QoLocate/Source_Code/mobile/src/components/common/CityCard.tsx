import React from 'react';
import {View, StyleSheet, TouchableOpacity} from 'react-native';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {CityWithQoL} from '../../types';
import {QOL_DOMAINS} from '../../constants';
import {getScoreColor, getScoreLabel} from '../../utils/scoreInterpretation';
import {formatPopulation} from '../../utils/formatPopulation';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

interface Props {
  city: CityWithQoL;
  rank?: number;
  onPress: () => void;
  selectedDomain?: string;
}

const CityCard: React.FC<Props> = ({
  city,
  rank,
  onPress,
  selectedDomain = 'overall',
}) => {
  const getScore = (): number => {
    if (selectedDomain === 'overall') {
      return city.qolIndex.overallScore;
    }
    const domainMap: Record<string, keyof typeof city.qolIndex> = {
      housing: 'housingScore',
      income: 'incomeScore',
      health: 'healthScore',
      urban_development: 'urbanDevScore',
      education: 'educationScore',
      environment: 'environmentScore',
      cost_of_living: 'costLivingScore',
    };
    return city.qolIndex[domainMap[selectedDomain]] as number;
  };

  const score = getScore();
  const domain = selectedDomain === 'overall' ? undefined : selectedDomain;

  const getRankStyle = (r: number) => {
    if (r === 1)
      return {backgroundColor: colors.mint, borderColor: colors.mintDark};
    if (r === 2)
      return {backgroundColor: colors.sageLight, borderColor: colors.sage};
    if (r === 3)
      return {backgroundColor: colors.background, borderColor: colors.border};
    return {backgroundColor: colors.background, borderColor: colors.border};
  };

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <View style={styles.card}>
        {/* Rank Badge */}
        {rank && (
          <View style={[styles.rankBadge, getRankStyle(rank)]}>
            <Text style={[styles.rankText, rank <= 3 && {color: colors.dark}]}>
              {rank}
            </Text>
          </View>
        )}

        {/* City Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.cityName}>{city.name}</Text>
          <View style={styles.metaRow}>
            <MaterialCommunityIcons
              name="map-marker-outline"
              size={14}
              color={colors.sage}
            />
            <Text style={styles.region}>{city.region.replace('National Capital Region', 'NCR')}</Text>
            {city.population && (
              <>
                <View style={styles.dot} />
                <Text style={styles.population}>
                  {formatPopulation(city.population)}
                </Text>
              </>
            )}
          </View>
        </View>

        {/* Score Section */}
        <View style={styles.scoreSection}>
          <View
            style={[
              styles.scoreBadge,
              {backgroundColor: getScoreColor(score, domain) + '15'},
            ]}>
            <Text style={[styles.scoreValue, {color: getScoreColor(score, domain)}]}>
              {score.toFixed(1)}
            </Text>
          </View>
          <Text style={styles.scoreLabel}>{getScoreLabel(score, domain)}</Text>
        </View>

        {/* Arrow */}
        <MaterialCommunityIcons
          name="chevron-right"
          size={24}
          color={colors.border}
        />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    borderWidth: 1,
  },
  rankText: {
    fontSize: typography.sm,
    fontWeight: typography.bold,
    color: colors.sage,
  },
  infoContainer: {
    flex: 1,
  },
  cityName: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  region: {
    fontSize: typography.sm,
    color: colors.sage,
    marginLeft: spacing.xs,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.sage,
    marginHorizontal: spacing.sm,
  },
  population: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  scoreSection: {
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  scoreBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.xs,
  },
  scoreValue: {
    fontSize: typography.lg,
    fontWeight: typography.bold,
  },
  scoreLabel: {
    fontSize: typography.xs,
    color: colors.sage,
    fontWeight: typography.medium,
  },
});

export default CityCard;
