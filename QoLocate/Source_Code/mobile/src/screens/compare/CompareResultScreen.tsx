import React, {useState, useEffect} from 'react';
import {View, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator} from 'react-native';
import {Text, DataTable} from 'react-native-paper';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {CompareStackParamList, ProfileStackParamList, CityWithQoL, AIInsight} from '../../types';
import {useCityStore, useAuthStore} from '../../store';
import {aiService} from '../../services/aiService';
import ComparisonBarChart from '../../components/charts/ComparisonBarChart';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {getScoreColor} from '../../utils/scoreInterpretation';

type CompareProps = NativeStackScreenProps<CompareStackParamList, 'CompareResult'>;
type ProfileProps = NativeStackScreenProps<ProfileStackParamList, 'CompareRecommendations'>;
type Props = CompareProps | ProfileProps;

const CompareResultScreen: React.FC<Props> = ({route, navigation}) => {
  const {cityIds} = route.params;
  const profileAware = route.name === 'CompareRecommendations';
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [insight, setInsight] = useState<AIInsight | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);

  const {citiesWithQoL} = useCityStore();

  const selectedCities = citiesWithQoL.filter(city =>
    cityIds.includes(city.id),
  );

  const generateComparisonInsight = async () => {
    setInsightLoading(true);
    try {
      let aiInsight: AIInsight;
      if (profileAware) {
        const {preferences} = useAuthStore.getState();
        aiInsight = await aiService.generateProfileComparisonInsight(cityIds, {
          selectedDomains: preferences?.selectedDomains ?? [],
          householdSize: preferences?.householdSize,
          monthlyIncome: preferences?.monthlyIncome,
          workplaceCity: preferences?.workplaceCity,
          commuteTolerance: preferences?.commuteTolerance,
          schoolAgeChildren: preferences?.schoolAgeChildren,
          relationshipStatus: preferences?.relationshipStatus,
        });
      } else {
        aiInsight = await aiService.generateComparisonInsight(cityIds);
      }
      setInsight(aiInsight);
    } catch (err) {
      console.error('Failed to generate insight:', err);
    } finally {
      setInsightLoading(false);
    }
  };

  // Auto-trigger AI analysis in profile-aware mode
  useEffect(() => {
    if (profileAware && selectedCities.length >= 2) {
      generateComparisonInsight();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const getOverallWinner = () => {
    if (selectedCities.length === 0) return null;
    return selectedCities.reduce((prev, current) =>
      prev.qolIndex.overallScore > current.qolIndex.overallScore ? prev : current,
    );
  };

  const winner = getOverallWinner();

  if (!winner) {
    return (
      <View style={styles.container}>
        <Text style={{textAlign: 'center', marginTop: 40, color: colors.sage}}>
          No cities selected.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <StatusBar barStyle="dark-content" />

      {/* Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
          <MaterialCommunityIcons
            name="trophy-outline"
            size={24}
            color={colors.sage}
          />
          <Text style={styles.summaryTitle}>
            {profileAware ? 'Your Personalized Comparison' : 'Comparison Summary'}
          </Text>
        </View>

        <View style={styles.winnerSection}>
          <Text style={styles.winnerLabel}>Highest Overall Score</Text>
          <View style={styles.winnerRow}>
            <Text style={styles.winnerName}>{winner.name}</Text>
            <View
              style={[
                styles.winnerBadge,
                {
                  backgroundColor:
                    getScoreColor(winner.qolIndex.overallScore) + '15',
                },
              ]}>
              <Text
                style={[
                  styles.winnerScore,
                  {color: getScoreColor(winner.qolIndex.overallScore)},
                ]}>
                {winner.qolIndex.overallScore.toFixed(1)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.citiesCount}>
          <Text style={styles.citiesCountText}>
            Comparing {selectedCities.length} cities
          </Text>
        </View>
      </View>

      {/* View Mode Toggle */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            viewMode === 'chart' && styles.toggleButtonActive,
          ]}
          onPress={() => setViewMode('chart')}>
          <MaterialCommunityIcons
            name="chart-bar"
            size={18}
            color={viewMode === 'chart' ? colors.dark : colors.sage}
          />
          <Text
            style={[
              styles.toggleText,
              viewMode === 'chart' && styles.toggleTextActive,
            ]}>
            Chart
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            viewMode === 'table' && styles.toggleButtonActive,
          ]}
          onPress={() => setViewMode('table')}>
          <MaterialCommunityIcons
            name="table"
            size={18}
            color={viewMode === 'table' ? colors.dark : colors.sage}
          />
          <Text
            style={[
              styles.toggleText,
              viewMode === 'table' && styles.toggleTextActive,
            ]}>
            Table
          </Text>
        </TouchableOpacity>
      </View>

      {/* Overall Scores */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Overall QoL Scores</Text>
        <View style={styles.card}>
          {viewMode === 'chart' ? (
            <ComparisonBarChart cities={selectedCities} domain="overall" />
          ) : (
            <DataTable>
              <DataTable.Header style={styles.tableHeader}>
                <DataTable.Title textStyle={styles.tableHeaderText}>
                  City
                </DataTable.Title>
                <DataTable.Title numeric textStyle={styles.tableHeaderText}>
                  Score
                </DataTable.Title>
              </DataTable.Header>
              {selectedCities
                .sort((a, b) => b.qolIndex.overallScore - a.qolIndex.overallScore)
                .map(city => (
                  <DataTable.Row key={city.id} style={styles.tableRow}>
                    <DataTable.Cell textStyle={styles.tableCellText}>
                      {city.name}
                    </DataTable.Cell>
                    <DataTable.Cell numeric>
                      <Text
                        style={[
                          styles.tableScoreText,
                          {color: getScoreColor(city.qolIndex.overallScore)},
                        ]}>
                        {city.qolIndex.overallScore.toFixed(1)}
                      </Text>
                    </DataTable.Cell>
                  </DataTable.Row>
                ))}
            </DataTable>
          )}
        </View>
      </View>

      {/* Domain Breakdown */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Domain Comparison</Text>
        <View style={styles.card}>
          {viewMode === 'chart' ? (
            <View>
              {QOL_DOMAINS.map(domain => (
                <TouchableOpacity
                  key={domain.key}
                  style={styles.domainSection}
                  activeOpacity={0.7}
                  onPress={() =>
                    (navigation as any).navigate(
                      profileAware ? 'CompareRecommendationsDomain' : 'CompareDomainDetail',
                      {cityIds, domainKey: domain.key},
                    )
                  }>
                  <View style={styles.domainTitleRow}>
                    <Text style={styles.domainTitle}>{domain.label}</Text>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={18}
                      color={colors.sageLight}
                    />
                  </View>
                  <ComparisonBarChart cities={selectedCities} domain={domain.key} />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <DataTable>
                <DataTable.Header style={styles.tableHeader}>
                  <DataTable.Title
                    style={styles.domainColumn}
                    textStyle={styles.tableHeaderText}>
                    Domain
                  </DataTable.Title>
                  {selectedCities.map(city => (
                    <DataTable.Title
                      key={city.id}
                      numeric
                      style={styles.cityColumn}
                      textStyle={styles.tableHeaderText}>
                      {city.name}
                    </DataTable.Title>
                  ))}
                </DataTable.Header>
                {QOL_DOMAINS.map(domain => {
                  const domainMap: Record<string, keyof CityWithQoL['qolIndex']> =
                    {
                      housing: 'housingScore',
                      income: 'incomeScore',
                      health: 'healthScore',
                      urban_development: 'urbanDevScore',
                      education: 'educationScore',
                      environment: 'environmentScore',
                      cost_of_living: 'costLivingScore',
                    };
                  return (
                    <DataTable.Row
                      key={domain.key}
                      style={styles.tableRow}
                      onPress={() =>
                        (navigation as any).navigate(
                          profileAware ? 'CompareRecommendationsDomain' : 'CompareDomainDetail',
                          {cityIds, domainKey: domain.key},
                        )
                      }>
                      <DataTable.Cell
                        style={styles.domainColumn}
                        textStyle={[styles.tableCellText, styles.tableCellLink]}>
                        {domain.label}
                      </DataTable.Cell>
                      {selectedCities.map(city => {
                        const score = city.qolIndex[
                          domainMap[domain.key]
                        ] as number;
                        return (
                          <DataTable.Cell
                            key={city.id}
                            numeric
                            style={styles.cityColumn}>
                            <Text
                              style={[
                                styles.tableScoreText,
                                {color: getScoreColor(score)},
                              ]}>
                              {score.toFixed(1)}
                            </Text>
                          </DataTable.Cell>
                        );
                      })}
                    </DataTable.Row>
                  );
                })}
              </DataTable>
            </ScrollView>
          )}
        </View>
      </View>

      {/* AI Analysis */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {profileAware ? 'Personalized AI Analysis' : 'AI Analysis'}
        </Text>
        <View style={styles.card}>
          {insight ? (
            <Text style={styles.insightText}>{insight.content}</Text>
          ) : insightLoading ? (
            <View style={styles.insightPrompt}>
              <ActivityIndicator size="large" color={colors.sage} />
              <Text style={styles.insightPromptText}>
                {profileAware
                  ? 'Generating personalized analysis based on your profile...'
                  : 'Generating analysis...'}
              </Text>
            </View>
          ) : (
            <View style={styles.insightPrompt}>
              <MaterialCommunityIcons
                name="lightbulb-outline"
                size={32}
                color={colors.sage}
              />
              <Text style={styles.insightPromptText}>
                {profileAware
                  ? 'Get a personalized comparison based on your profile.'
                  : 'Get AI-powered comparative analysis of these cities.'}
              </Text>
              <TouchableOpacity
                style={styles.generateButton}
                onPress={generateComparisonInsight}
                disabled={insightLoading}
                activeOpacity={0.8}>
                {insightLoading ? (
                  <ActivityIndicator size="small" color={colors.dark} />
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="auto-fix"
                      size={20}
                      color={colors.dark}
                    />
                    <Text style={styles.generateButtonText}>
                      Generate Analysis
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      <View style={styles.bottomPadding} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  summaryCard: {
    backgroundColor: colors.white,
    margin: spacing.md,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.md,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  summaryTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginLeft: spacing.sm,
  },
  winnerSection: {
    marginBottom: spacing.md,
  },
  winnerLabel: {
    fontSize: typography.sm,
    color: colors.sage,
    marginBottom: spacing.sm,
  },
  winnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  winnerName: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  winnerBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  winnerScore: {
    fontSize: typography.lg,
    fontWeight: typography.bold,
  },
  citiesCount: {
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  citiesCountText: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  toggleContainer: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.xs,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  toggleButtonActive: {
    backgroundColor: colors.mint,
  },
  toggleText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sage,
    marginLeft: spacing.xs,
  },
  toggleTextActive: {
    color: colors.dark,
  },
  section: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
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
  domainSection: {
    marginBottom: spacing.xl,
  },
  domainTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  domainTitle: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  tableHeader: {
    backgroundColor: colors.background,
  },
  tableHeaderText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  tableRow: {
    borderBottomColor: colors.border,
  },
  tableCellText: {
    fontSize: typography.sm,
    color: colors.textSecondary,
  },
  tableCellLink: {
    color: colors.sage,
    fontWeight: typography.medium,
  },
  tableScoreText: {
    fontSize: typography.sm,
    fontWeight: typography.bold,
  },
  domainColumn: {
    minWidth: 100,
  },
  cityColumn: {
    minWidth: 80,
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
  bottomPadding: {
    height: spacing.xxl,
  },
});

export default CompareResultScreen;
