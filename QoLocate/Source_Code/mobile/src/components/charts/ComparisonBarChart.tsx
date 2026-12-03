import React from 'react';
import {View, StyleSheet, Dimensions} from 'react-native';
import {Text} from 'react-native-paper';
import {CityWithQoL, QoLDomain} from '../../types';
import {getScoreColor} from '../../utils/scoreInterpretation';
import {colors, spacing, borderRadius, typography, chartColors} from '../../theme';

interface Props {
  cities: CityWithQoL[];
  domain: QoLDomain | 'overall';
}

const {width} = Dimensions.get('window');
const BAR_MAX_WIDTH = width - 180;

const ComparisonBarChart: React.FC<Props> = ({cities, domain}) => {
  const getScore = (city: CityWithQoL): number => {
    if (domain === 'overall') {
      return city.qolIndex.overallScore;
    }
    const domainMap: Record<QoLDomain, keyof typeof city.qolIndex> = {
      housing: 'housingScore',
      income: 'incomeScore',
      health: 'healthScore',
      urban_development: 'urbanDevScore',
      education: 'educationScore',
      environment: 'environmentScore',
      cost_of_living: 'costLivingScore',
    };
    return city.qolIndex[domainMap[domain]] as number;
  };

  const domainKey = domain === 'overall' ? undefined : domain;

  const sortedCities = [...cities].sort((a, b) => getScore(b) - getScore(a));

  return (
    <View style={styles.container}>
      {sortedCities.map((city, index) => {
        const score = getScore(city);
        const barWidth = (score / 100) * BAR_MAX_WIDTH;
        const color = chartColors[index % chartColors.length];

        return (
          <View key={city.id} style={styles.barRow}>
            <Text style={styles.cityName} numberOfLines={1}>
              {city.name}
            </Text>
            <View style={styles.barContainer}>
              <View style={styles.barBackground}>
                <View
                  style={[
                    styles.bar,
                    {
                      width: barWidth,
                      backgroundColor: color,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.scoreText, {color: getScoreColor(score, domainKey)}]}>
                {score.toFixed(1)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.sm,
  },
  barRow: {
    marginBottom: spacing.md,
  },
  cityName: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  barContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  barBackground: {
    flex: 1,
    height: 24,
    backgroundColor: colors.border,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: borderRadius.sm,
  },
  scoreText: {
    marginLeft: spacing.sm,
    fontWeight: typography.bold,
    fontSize: typography.sm,
    width: 40,
    textAlign: 'right',
  },
});

export default ComparisonBarChart;
