import React, {useCallback, useRef, useState} from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useFocusEffect} from '@react-navigation/native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {ProfileStackParamList, CityWithQoL} from '../../types';
import {useAuthStore, useCityStore} from '../../store';
import {aiService} from '../../services/aiService';
import CityCard from '../../components/common/CityCard';
import TopMatchesChart from '../../components/common/TopMatchesChart';
import {
  BudgetStatusChip,
  HouseholdBudgetCard,
  MatchReasonsList,
  NoCityFitsBanner,
} from '../../components/common/HouseholdBudgetCard';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {SkeletonRecommendations} from '../../components/common/Skeleton';

type Props = NativeStackScreenProps<ProfileStackParamList, 'Recommendations'>;

const RecommendationsScreen: React.FC<Props> = ({navigation}) => {
  const {preferences, preferencesRevision, setMatchedCity} = useAuthStore();
  const [cities, setCities] = useState<CityWithQoL[]>([]);
  const [reasoning, setReasoning] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'chart' | 'explanation'>('chart');

  const selectedDomains = preferences?.selectedDomains ?? [];
  const hasPreferences = selectedDomains.length > 0;

  // The profile revision these results were generated from. A profile edit
  // bumps the store's counter, which makes the results below stale.
  const fetchedRevision = useRef<number | null>(null);

  // Re-rank on focus rather than the moment a field is saved: editing six
  // fields in a row would otherwise fire six generations against the per-account
  // daily cap, and only the last one would ever be seen.
  useFocusEffect(
    useCallback(() => {
      if (!hasPreferences) return;
      if (fetchedRevision.current === preferencesRevision) return;
      fetchRecommendations();
    }, [hasPreferences, preferencesRevision]),
  );

  const fetchRecommendations = async () => {
    const revisionAtFetch = preferencesRevision;
    setLoading(true);
    setError(null);
    try {
      const result = await aiService.getRecommendations({
        selectedDomains,
        householdSize: preferences?.householdSize,
        monthlyIncome: preferences?.monthlyIncome,
        workplaceCity: preferences?.workplaceCity,
        commuteTolerance: preferences?.commuteTolerance,
        schoolAgeChildren: preferences?.schoolAgeChildren,
        relationshipStatus: preferences?.relationshipStatus,
        housingStatus: preferences?.housingStatus,
        homeCity: preferences?.homeCity,
        monthlyAmortization: preferences?.monthlyAmortization,
      });
      setCities(result.cities);
      setReasoning(result.reasoning);
      setView('chart');
      fetchedRevision.current = revisionAtFetch;
      // Keep the Home banner and the Explore map highlight on the current #1 —
      // otherwise an edited profile re-ranks here but the rest of the app keeps
      // pointing at the city the onboarding wizard picked.
      const top = result.cities[0];
      if (top) {
        setMatchedCity(top.id, top.name);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load recommendations.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRecommendations();
    setRefreshing(false);
  };

  const getDomainLabel = (key: string) =>
    QOL_DOMAINS.find(d => d.key === key)?.label ?? key;

  // The chart plots the personalized match score, not the generic city index,
  // so the subtitle has to name the priorities that ranking actually used —
  // otherwise a #1 pick can look like it scored below #3 with no explanation.
  const rankedByCaption = (() => {
    const labels = selectedDomains.map(getDomainLabel);
    if (labels.length === 0) return null;
    if (labels.length === 1) return labels[0];
    return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
  })();

  const handleCompareRecommendations = () => {
    const {citiesWithQoL, setCitiesWithQoL} = useCityStore.getState();
    // Ensure recommended cities exist in the city store
    const existingIds = new Set(citiesWithQoL.map(c => c.id));
    const missingCities = cities.filter(c => !existingIds.has(c.id));
    if (missingCities.length > 0) {
      setCitiesWithQoL([...citiesWithQoL, ...missingCities]);
    }
    navigation.navigate('CompareRecommendations', {
      cityIds: cities.map(c => c.id),
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={colors.dark}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>For You</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.sage}
          />
        }>

        {/* Preferences summary */}
        {selectedDomains.length > 0 && (
          <View style={styles.prefSection}>
            <Text style={styles.prefLabel}>Based on your priorities</Text>
            <View style={styles.domainChips}>
              {selectedDomains.map(key => (
                <View key={key} style={styles.domainChip}>
                  <MaterialCommunityIcons
                    name={(QOL_DOMAINS.find(d => d.key === key)?.icon ?? 'circle') as any}
                    size={14}
                    color={colors.sageDark}
                  />
                  <Text style={styles.domainChipText}>{getDomainLabel(key)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* No preferences state */}
        {!hasPreferences && (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="tune-variant"
              size={64}
              color={colors.border}
            />
            <Text style={styles.emptyTitle}>No Preferences Set</Text>
            <Text style={styles.emptySubtitle}>
              Go to your profile and select the QoL domains that matter most to you
              to get personalized city recommendations.
            </Text>
            <TouchableOpacity
              style={styles.goToProfileButton}
              onPress={() => navigation.navigate('ProfileHome')}>
              <Text style={styles.goToProfileButtonText}>Set Preferences</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Loading state */}
        {hasPreferences && loading && !refreshing && (
          <SkeletonRecommendations />
        )}

        {/* Error state */}
        {hasPreferences && !loading && error && (
          <View style={styles.errorContainer}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={48}
              color={colors.error}
            />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={fetchRecommendations}>
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Results — chart view */}
        {hasPreferences && !loading && !error && cities.length > 0 && view === 'chart' && (
          <View style={styles.chartViewContainer}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {cities.length >= 3 ? 'Your Top 3 Matches' : `Your Top ${cities.length} ${cities.length === 1 ? 'Match' : 'Matches'}`}
              </Text>
              <Text style={styles.sectionSubtitle}>
                {rankedByCaption
                  ? `Scored on your ${rankedByCaption} priorities. Tap Next to see why these cities suit you.`
                  : 'Tap Next to see why these cities suit you.'}
              </Text>
            </View>

            <TopMatchesChart
              cities={cities}
              onCityPress={city =>
                navigation.navigate('CityDetail', {cityId: city.id})
              }
            />

            {cities[0]?.budget && (
              <NoCityFitsBanner cityName={cities[0].name} budget={cities[0].budget} />
            )}
            {cities[0]?.budget && (
              <Text style={styles.budgetRule}>
                Cities that fit your household budget are ranked first, then
                tight ones; over-budget cities come last, closest to your income first.
              </Text>
            )}
            <MatchReasonsList
              reasons={cities[0]?.matchReasons ?? []}
              title={`Why ${cities[0]?.name}?`}
            />
            {cities[0]?.budget && (
              <HouseholdBudgetCard cityName={cities[0].name} budget={cities[0].budget} />
            )}
            {cities.slice(1, 3).some(c => c.budget) && (
              <View style={styles.runnerBudgets}>
                {cities.slice(1, 3).map((c, i) =>
                  c.budget ? (
                    <View key={c.id} style={styles.runnerBudgetRow}>
                      <Text style={styles.runnerBudgetName}>#{i + 2} {c.name}</Text>
                      <Text style={styles.runnerBudgetTotal}>
                        ₱{c.budget.total.toLocaleString('en-PH')}/mo
                      </Text>
                      <BudgetStatusChip budget={c.budget} compact />
                    </View>
                  ) : null,
                )}
              </View>
            )}

            <TouchableOpacity
              style={styles.nextButton}
              onPress={() => setView('explanation')}
              activeOpacity={0.85}>
              <Text style={styles.nextButtonText}>Next — see why</Text>
              <MaterialCommunityIcons
                name="arrow-right"
                size={20}
                color={colors.dark}
              />
            </TouchableOpacity>
          </View>
        )}

        {/* Results — explanation view */}
        {hasPreferences && !loading && !error && cities.length > 0 && view === 'explanation' && (
          <>
            <TouchableOpacity
              style={styles.viewToggle}
              onPress={() => setView('chart')}
              activeOpacity={0.8}>
              <MaterialCommunityIcons name="chart-bar" size={18} color={colors.dark} />
              <Text style={styles.viewToggleText}>Back to chart</Text>
            </TouchableOpacity>

            {reasoning.length > 0 && (
              <View style={styles.reasoningCard}>
                <View style={styles.reasoningHeader}>
                  <MaterialCommunityIcons
                    name="robot-outline"
                    size={20}
                    color={colors.sage}
                  />
                  <Text style={styles.reasoningTitle}>Why these cities?</Text>
                </View>
                <Text style={styles.reasoningText}>{reasoning}</Text>
              </View>
            )}

            {cities.length >= 2 && (
              <TouchableOpacity
                style={styles.compareButton}
                onPress={handleCompareRecommendations}
                activeOpacity={0.8}>
                <MaterialCommunityIcons
                  name="compare-horizontal"
                  size={20}
                  color={colors.dark}
                />
                <Text style={styles.compareButtonText}>
                  Compare My Suggestions
                </Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={colors.sage}
                />
              </TouchableOpacity>
            )}

            <View style={styles.citiesList}>
              {cities.slice(0, 3).map((city, index) => (
                <CityCard
                  key={city.id}
                  city={city}
                  rank={index + 1}
                  onPress={() =>
                    navigation.navigate('CityDetail', {cityId: city.id})
                  }
                  selectedDomain="overall"
                />
              ))}
            </View>
          </>
        )}

        {/* Empty results */}
        {hasPreferences && !loading && !error && cities.length === 0 && (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="city-variant-outline"
              size={64}
              color={colors.border}
            />
            <Text style={styles.emptyTitle}>No Results</Text>
            <Text style={styles.emptySubtitle}>
              We couldn't generate recommendations right now. Try adjusting your
              preferences or check back later.
            </Text>
          </View>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  budgetRule: {
    fontSize: typography.xs,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 16,
  },
  runnerBudgets: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },
  runnerBudgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
  },
  runnerBudgetName: {
    flex: 1,
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  runnerBudgetTotal: {
    fontSize: typography.sm,
    color: colors.textSecondary,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  scrollView: {
    flex: 1,
  },
  prefSection: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  prefLabel: {
    fontSize: typography.sm,
    color: colors.sage,
    marginBottom: spacing.sm,
  },
  domainChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  domainChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.mint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
  },
  domainChipText: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    color: colors.sageDark,
  },
  loadingContainer: {
    paddingVertical: spacing.xxl * 2,
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: typography.base,
    color: colors.sage,
  },
  errorContainer: {
    paddingVertical: spacing.xxl * 2,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  errorText: {
    fontSize: typography.base,
    color: colors.error,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: colors.sage,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.full,
    marginTop: spacing.sm,
  },
  retryButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.white,
  },
  reasoningCard: {
    margin: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.sm,
  },
  reasoningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  reasoningTitle: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  reasoningText: {
    fontSize: typography.sm,
    color: colors.sage,
    lineHeight: 22,
  },
  compareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    gap: spacing.sm,
    ...shadows.sm,
  },
  compareButtonText: {
    flex: 1,
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  sectionHeader: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  sectionSubtitle: {
    fontSize: typography.sm,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  citiesList: {
    paddingHorizontal: spacing.lg,
  },
  chartViewContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    gap: spacing.sm,
  },
  nextButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  viewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  viewToggleText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  emptyContainer: {
    paddingTop: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginTop: spacing.sm,
  },
  emptySubtitle: {
    fontSize: typography.base,
    color: colors.sage,
    textAlign: 'center',
    lineHeight: 24,
  },
  goToProfileButton: {
    backgroundColor: colors.sage,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.full,
    marginTop: spacing.md,
  },
  goToProfileButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.white,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});

export default RecommendationsScreen;
