import React, {useEffect, useState} from 'react';
import {View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Text} from 'react-native-paper';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {CompareStackParamList, ProfileStackParamList, CityWithQoL, AIInsight, DomainDetailData} from '../../types';
import {useCityStore} from '../../store';
import {cityService} from '../../services/cityService';
import {aiService} from '../../services/aiService';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {getScoreColor, getScoreLabel, getDomainInterpretation} from '../../utils/scoreInterpretation';
import ScoreScaleLegend from '../../components/common/ScoreScaleLegend';

type CompareProps = NativeStackScreenProps<CompareStackParamList, 'CompareDomainDetail'>;
type ProfileProps = NativeStackScreenProps<ProfileStackParamList, 'CompareRecommendationsDomain'>;
type Props = CompareProps | ProfileProps;

const DOMAIN_SCORE_MAP: Record<string, keyof CityWithQoL['qolIndex']> = {
  housing: 'housingScore',
  income: 'incomeScore',
  health: 'healthScore',
  urban_development: 'urbanDevScore',
  education: 'educationScore',
  environment: 'environmentScore',
  cost_of_living: 'costLivingScore',
};

const CompareDomainDetailScreen: React.FC<Props> = ({route, navigation}) => {
  const {cityIds, domainKey} = route.params;
  const {citiesWithQoL} = useCityStore();

  const [domainDetails, setDomainDetails] = useState<Record<string, DomainDetailData>>({});
  const [loading, setLoading] = useState(true);
  const [aiInsight, setAiInsight] = useState<AIInsight | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const selectedCities = citiesWithQoL.filter(c => cityIds.includes(c.id));
  const domainInfo = QOL_DOMAINS.find(d => d.key === domainKey);
  const scoreField = DOMAIN_SCORE_MAP[domainKey];

  useEffect(() => {
    if (domainInfo) {
      navigation.setOptions({title: `${domainInfo.label} Comparison`});
    }
    loadDomainDetails();
  }, []);

  const loadDomainDetails = async () => {
    setLoading(true);
    try {
      const results: Record<string, DomainDetailData> = {};
      await Promise.all(
        cityIds.map(async id => {
          const detail = await cityService.getDomainDetail(id, domainKey);
          results[id] = detail;
        }),
      );
      setDomainDetails(results);
    } catch (err) {
      console.error('Failed to load domain details:', err);
    } finally {
      setLoading(false);
    }
  };

  const generateInsight = async () => {
    setAiLoading(true);
    try {
      const insight = await aiService.generateDomainComparisonInsight(cityIds, domainKey);
      setAiInsight(insight);
    } catch (err) {
      console.error('Failed to generate domain comparison insight:', err);
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.sage} />
        <Text style={styles.loadingText}>Loading domain details...</Text>
      </View>
    );
  }

  // Sort cities by score descending
  const sortedCities = [...selectedCities].sort((a, b) => {
    const sa = (a.qolIndex[scoreField] as number) || 0;
    const sb = (b.qolIndex[scoreField] as number) || 0;
    return sb - sa;
  });

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* City Score Cards */}
      {sortedCities.map((city, index) => {
        const score = (city.qolIndex[scoreField] as number) || 0;
        const color = getScoreColor(score);
        const {label, description} = getDomainInterpretation(domainKey, score);
        const detail = domainDetails[city.id];

        return (
          <View key={city.id} style={styles.cityCard}>
            {/* City Header */}
            <View style={styles.cityHeader}>
              <View style={styles.cityInfo}>
                {index === 0 && sortedCities.length > 1 && (
                  <View style={styles.topBadge}>
                    <MaterialCommunityIcons name="trophy-outline" size={12} color={colors.dark} />
                    <Text style={styles.topBadgeText}>Highest</Text>
                  </View>
                )}
                <Text style={styles.cityName}>{city.name}</Text>
              </View>
              <View style={[styles.scoreBadge, {backgroundColor: color + '15'}]}>
                <Text style={[styles.scoreValue, {color}]}>{score.toFixed(1)}</Text>
                <Text style={[styles.scoreLabel, {color}]}>{label}</Text>
              </View>
            </View>

            {/* Interpretation */}
            <Text style={styles.interpretation}>{description}</Text>

            {/* Indicators */}
            {detail && detail.indicators.length > 0 && (
              <View style={styles.indicatorsSection}>
                <Text style={styles.indicatorsTitle}>Key Indicators</Text>
                {detail.indicators.map((ind, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.indicatorRow,
                      idx < detail.indicators.length - 1 && styles.indicatorRowBorder,
                    ]}>
                    <Text style={styles.indicatorName}>{ind.indicator_name}</Text>
                    <Text style={styles.indicatorValue}>
                      {typeof ind.value === 'number' ? ind.value.toLocaleString() : ind.value}{' '}
                      {ind.unit}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Data Source */}
            {detail && (
              <Text style={styles.sourceText}>
                Source: {detail.dataSource.name} ({detail.dataSource.year})
              </Text>
            )}
          </View>
        );
      })}

      {/* Score Guide */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Score Guide</Text>
        <View style={styles.card}>
          <ScoreScaleLegend />
        </View>
      </View>

      {/* AI Comparative Analysis */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>AI Comparative Analysis</Text>
        <View style={styles.card}>
          {aiInsight ? (
            <Text style={styles.insightText}>{aiInsight.content}</Text>
          ) : (
            <View style={styles.insightPrompt}>
              <MaterialCommunityIcons
                name="lightbulb-outline"
                size={32}
                color={colors.sage}
              />
              <Text style={styles.insightPromptText}>
                Get an AI-powered comparison of {domainInfo?.label.toLowerCase()} across these
                cities.
              </Text>
              <TouchableOpacity
                style={styles.generateButton}
                onPress={generateInsight}
                disabled={aiLoading}
                activeOpacity={0.8}>
                {aiLoading ? (
                  <ActivityIndicator size="small" color={colors.dark} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="auto-fix" size={20} color={colors.dark} />
                    <Text style={styles.generateButtonText}>Generate Analysis</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      <View style={{height: spacing.xxl}} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: typography.base,
    color: colors.textSecondary,
  },
  cityCard: {
    backgroundColor: colors.white,
    margin: spacing.md,
    marginBottom: 0,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.sm,
  },
  cityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  cityInfo: {
    flex: 1,
  },
  topBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mint,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
    marginBottom: spacing.xs,
    gap: 4,
  },
  topBadgeText: {
    fontSize: 10,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  cityName: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  scoreBadge: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  scoreValue: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
  },
  scoreLabel: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    marginTop: 1,
  },
  interpretation: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  indicatorsSection: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  indicatorsTitle: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  indicatorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  indicatorRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  indicatorName: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    flex: 1,
  },
  indicatorValue: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  sourceText: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  section: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.sm,
  },
  insightText: {
    fontSize: typography.base,
    color: colors.textSecondary,
    lineHeight: 24,
  },
  insightPrompt: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  insightPromptText: {
    fontSize: typography.base,
    color: colors.sage,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    lineHeight: 22,
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mint,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  generateButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginLeft: spacing.sm,
  },
});

export default CompareDomainDetailScreen;
