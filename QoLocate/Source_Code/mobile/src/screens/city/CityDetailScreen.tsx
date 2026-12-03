import React, {useCallback, useEffect, useState} from 'react';
import {View, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Animated, Easing, ActivityIndicator} from 'react-native';
import {Text, Snackbar} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useFocusEffect} from '@react-navigation/native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {CityWithQoL, AIInsight, SHAPResult} from '../../types';
import {useCityStore, useSubscriptionStore} from '../../store';
import {cityService} from '../../services/cityService';
import {aiService} from '../../services/aiService';
import DomainScoreBar from '../../components/charts/DomainScoreBar';
import SHAPChart from '../../components/charts/SHAPChart';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {SkeletonCityDetail} from '../../components/common/Skeleton';
import {getScoreRating} from '../../utils/scoreInterpretation';
import {formatPopulation, POPULATION_LABEL} from '../../utils/formatPopulation';
import ScoreScaleLegend from '../../components/common/ScoreScaleLegend';
import ExploreUnlockModal from '../../components/common/ExploreUnlockModal';

type CityDetailParamList = {CityDetail: {cityId: string}};
type Props = NativeStackScreenProps<CityDetailParamList, 'CityDetail'>;

const CityDetailScreen: React.FC<Props> = ({route, navigation}) => {
  const {cityId} = route.params;
  const [city, setCity] = useState<CityWithQoL | null>(null);
  const [insight, setInsight] = useState<AIInsight | null>(null);
  const [shapData, setShapData] = useState<SHAPResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [insightLoading, setInsightLoading] = useState(false);
  const [shapLoading, setShapLoading] = useState(false);
  const [showScoreGuide, setShowScoreGuide] = useState(false);

  const [compareMessage, setCompareMessage] = useState<string | null>(null);
  const [messageOffersPremium, setMessageOffersPremium] = useState(false);

  const {addToComparison, removeFromComparison, comparisonCities} = useCityStore();
  const subscription = useSubscriptionStore(state => state.status);
  const isPremium = subscription?.isPremium ?? false;
  const compareLimit = subscription?.limits.compareCities ?? 3;
  const premiumCompareLimit = subscription?.premiumLimits.compareCities ?? 6;
  const isSaved = useSubscriptionStore(state =>
    state.shortlist.some(item => item.type === 'city' && item.id === cityId),
  );
  const toggleSaved = useSubscriptionStore(state => state.toggleSaved);
  const redeemExploreUnlock = useSubscriptionStore(state => state.redeemExploreUnlock);
  const [redeeming, setRedeeming] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  // Free Explore Areas: the matched city and the one-time unlock (server-computed).
  const exploreAccess = subscription?.exploreAccess ?? null;
  const isMatchedCity = exploreAccess?.matchedCityId === cityId;
  const canExplore = isPremium || isMatchedCity || exploreAccess?.tokenCityId === cityId;
  const isInComparison = comparisonCities.some(c => c.id === cityId);
  const comparisonFull = !isInComparison && comparisonCities.length >= compareLimit;

  const showMessage = (text: string, offerPremium = false) => {
    setMessageOffersPremium(offerPremium);
    setCompareMessage(text);
  };

  // The button's label already reflects the list, so the snackbar only
  // confirms the tap — and is the one place the comparison cap gets explained.
  const handleComparePress = () => {
    if (!city) return;
    if (isInComparison) {
      removeFromComparison(city.id);
      showMessage(`${city.name} removed from comparison`);
      return;
    }
    const result = addToComparison(city);
    if (result === 'added') {
      const count = comparisonCities.length + 1;
      showMessage(`${city.name} added · ${count} of ${compareLimit} cities in comparison`);
    } else if (result === 'needsPremium') {
      showMessage(
        `Free accounts compare up to ${compareLimit} cities. Premium compares up to ${premiumCompareLimit}.`,
        true,
      );
    } else if (result === 'full') {
      showMessage(`You can compare up to ${compareLimit} cities. Remove one to add ${city.name}.`);
    }
  };

  // Saving is Premium; a removal always works, so a lapsed pass can still tidy up.
  const handleSavePress = async () => {
    if (!city) return;
    if (!isPremium && !isSaved) {
      (navigation as any).navigate('Premium');
      return;
    }
    try {
      const nowSaved = await toggleSaved('city', city.id);
      showMessage(nowSaved ? `${city.name} saved to your shortlist` : `${city.name} removed from your shortlist`);
    } catch {
      showMessage('Could not update your shortlist. Please try again.');
    }
  };

  useEffect(() => {
    loadCityData();
  }, [cityId]);

  // The free matched-city access follows the profile, so re-read it whenever
  // this screen comes back into view (e.g. after the user edits their profile).
  useFocusEffect(
    useCallback(() => {
      useSubscriptionStore.getState().refresh();
    }, []),
  );

  const openExploreAreas = () => {
    if (!city) return;
    (navigation as any).navigate('BarangayList', {cityId: city.id, cityName: city.name});
  };

  const handleRedeemPress = () => {
    setUnlockError(null);
    setShowUnlockModal(true);
  };

  const confirmRedeem = async () => {
    if (!city) return;
    setRedeeming(true);
    setUnlockError(null);
    try {
      await redeemExploreUnlock(city.id);
      setShowUnlockModal(false);
      showMessage(`${city.name} unlocked. Enjoy exploring!`);
      openExploreAreas();
    } catch (err: any) {
      // Stay on the card so the user sees why (e.g. the unlock was already used).
      setUnlockError(err?.message ?? 'Could not use your free unlock. Please try again.');
    } finally {
      setRedeeming(false);
    }
  };

  const loadCityData = async () => {
    setLoading(true);
    try {
      const cityData = await cityService.getCityWithQoL(cityId);
      setCity(cityData);
      navigation.setOptions({title: cityData.name});
      // Load SHAP in background only when city data succeeded
      loadSHAP();
    } catch (err) {
      console.error('Failed to load city:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadSHAP = async () => {
    setShapLoading(true);
    try {
      const data = await cityService.getCitySHAP(cityId);
      setShapData(data);
    } catch (err) {
      console.error('Failed to load SHAP:', err);
    } finally {
      setShapLoading(false);
    }
  };

  const generateInsight = async () => {
    if (!city) return;
    setInsightLoading(true);
    try {
      const aiInsight = await aiService.generateCityInsight(cityId);
      setInsight(aiInsight);
    } catch (err) {
      console.error('Failed to generate insight:', err);
    } finally {
      setInsightLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <StatusBar barStyle="dark-content" />
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          <SkeletonCityDetail />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!city) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons
          name="alert-circle-outline"
          size={48}
          color={colors.sage}
        />
        <Text style={styles.errorText}>City not found</Text>
      </View>
    );
  }

  const overallRating = getScoreRating(city.qolIndex.overallScore);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}>
        {/* Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.heroInfo}>
              <Text style={styles.cityName}>{city.name}</Text>
              <View style={styles.locationRow}>
                <MaterialCommunityIcons
                  name="map-marker-outline"
                  size={16}
                  color={colors.sage}
                />
                <Text style={styles.region}>{city.region}</Text>
              </View>
            </View>
            <View
              style={[
                styles.scoreBadge,
                {backgroundColor: overallRating.color + '15'},
              ]}>
              <Text style={[styles.scoreValue, {color: overallRating.color}]}>
                {city.qolIndex.overallScore.toFixed(1)}
              </Text>
              <Text style={[styles.scoreLabel, {color: overallRating.color}]}>
                {overallRating.label}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <MaterialCommunityIcons
                name="account-group-outline"
                size={20}
                color={colors.sage}
              />
              <Text style={styles.statValue}>
                {formatPopulation(city.population)}
              </Text>
              <Text style={styles.statLabel}>{POPULATION_LABEL}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <MaterialCommunityIcons
                name="map-outline"
                size={20}
                color={colors.sage}
              />
              <Text style={styles.statValue}>
                {city.areaSqKm?.toFixed(1) || 'N/A'} km²
              </Text>
              <Text style={styles.statLabel}>Area</Text>
            </View>
          </View>
        </View>

        {/* Explore Areas CTA — barangay data is curated city by city, so
            cities still awaiting curation get a notice instead of a screen
            full of empty states. Free accounts can open their matched city
            and the one city their one-time unlock went to. */}
        <View style={styles.section}>
          {city.hasBarangayData && !canExplore ? (
            <>
              <TouchableOpacity
                style={styles.feedbackCta}
                onPress={() => (navigation as any).navigate('Premium')}
                activeOpacity={0.85}>
                <MaterialCommunityIcons name="lock-outline" size={20} color={colors.dark} />
                <View style={styles.feedbackCtaText}>
                  <Text style={styles.feedbackCtaTitle}>Explore Areas · Premium</Text>
                  <Text style={styles.feedbackCtaSubtitle}>
                    See what's near each barangay, like hospitals, schools, and markets.
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={22} color={colors.sage} />
              </TouchableOpacity>
              {exploreAccess?.tokenAvailable && (
                <TouchableOpacity
                  style={styles.unlockButton}
                  onPress={handleRedeemPress}
                  activeOpacity={0.85}>
                  <MaterialCommunityIcons name="ticket-confirmation-outline" size={18} color={colors.dark} />
                  <Text style={styles.unlockButtonText}>Use your free unlock on {city.name}</Text>
                </TouchableOpacity>
              )}
            </>
          ) : city.hasBarangayData ? (
            <TouchableOpacity style={styles.feedbackCta} onPress={openExploreAreas} activeOpacity={0.85}>
              <MaterialCommunityIcons name="map-marker-radius" size={20} color={colors.dark} />
              <View style={styles.feedbackCtaText}>
                <Text style={styles.feedbackCtaTitle}>Explore Areas</Text>
                <Text style={styles.feedbackCtaSubtitle}>
                  {isPremium
                    ? "What's nearby, barangay by barangay."
                    : isMatchedCity
                      ? "Free for your matched city. What's nearby, barangay by barangay."
                      : "Unlocked with your free pass. What's nearby, barangay by barangay."}
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color={colors.sage} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.feedbackCta, styles.feedbackCtaPending]}>
              <MaterialCommunityIcons
                name="map-marker-radius-outline"
                size={20}
                color={colors.textMuted}
              />
              <View style={styles.feedbackCtaText}>
                <Text style={[styles.feedbackCtaTitle, styles.feedbackCtaTitlePending]}>
                  Explore Areas
                </Text>
                <Text style={styles.feedbackCtaSubtitle}>
                  {isMatchedCity
                    ? 'Coming soon for your matched city. Nearby places are being added city by city.'
                    : 'Coming soon. Nearby places are being added city by city.'}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Community Feedback CTA */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.feedbackCta}
            onPress={() =>
              (navigation as any).navigate('CityFeedback', {
                cityId: city.id,
                cityName: city.name,
              })
            }
            activeOpacity={0.85}>
            <MaterialCommunityIcons name="account-group" size={20} color={colors.dark} />
            <View style={styles.feedbackCtaText}>
              <Text style={styles.feedbackCtaTitle}>Share your experience</Text>
              <Text style={styles.feedbackCtaSubtitle}>
                Admins review before your input shapes the AI.
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={colors.sage} />
          </TouchableOpacity>
        </View>

        {/* Domain Breakdown */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Domain Breakdown</Text>
            <Text style={styles.sectionSubtitle}>Tap a domain for details</Text>
          </View>

          <View style={styles.card}>
            {QOL_DOMAINS.map(domain => {
              const domainMap: Record<string, keyof typeof city.qolIndex> = {
                housing: 'housingScore',
                income: 'incomeScore',
                health: 'healthScore',
                urban_development: 'urbanDevScore',
                education: 'educationScore',
                environment: 'environmentScore',
                cost_of_living: 'costLivingScore',
              };
              const score = city.qolIndex[domainMap[domain.key]] as number;
              return (
                <TouchableOpacity
                  key={domain.key}
                  onPress={() => navigation.navigate('DomainDetail' as any, {cityId: city.id, domainKey: domain.key})}
                  activeOpacity={0.7}
                  style={styles.domainRow}
                >
                  <View style={styles.domainBarWrap}>
                    <DomainScoreBar domain={domain} score={score} />
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={colors.sageLight} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Score Guide (Collapsible) */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.scoreGuideToggle}
            onPress={() => setShowScoreGuide(!showScoreGuide)}
            activeOpacity={0.7}>
            <View style={styles.scoreGuideToggleLeft}>
              <MaterialCommunityIcons
                name="information-outline"
                size={18}
                color={colors.sage}
              />
              <Text style={styles.scoreGuideToggleText}>
                What do these scores mean?
              </Text>
            </View>
            <MaterialCommunityIcons
              name={showScoreGuide ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.sage}
            />
          </TouchableOpacity>

          {showScoreGuide && (
            <View style={styles.card}>
              <ScoreScaleLegend />
            </View>
          )}
        </View>

        {/* Score Drivers (SHAP) Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Score Drivers</Text>
            <Text style={styles.sectionSubtitle}>
              How each domain shifts this city above or below the Metro Manila average
            </Text>
          </View>

          <View style={styles.card}>
            {shapLoading ? (
              <View style={styles.shapLoading}>
                <ActivityIndicator size="small" color={colors.sage} />
                <Text style={styles.shapLoadingText}>Calculating contributions...</Text>
              </View>
            ) : shapData ? (
              <SHAPChart
                contributions={shapData.contributions}
                baseline={shapData.baseline_score}
              />
            ) : (
              <Text style={styles.shapError}>Score breakdown unavailable.</Text>
            )}
          </View>
        </View>

        {/* AI Insights Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>AI Insights</Text>
            <Text style={styles.sectionSubtitle}>
              Powered by advanced analysis
            </Text>
          </View>

          <View style={styles.card}>
            {insight ? (
              <View>
                <Text style={styles.insightContent}>{insight.content}</Text>

                {insight.factors && insight.factors.length > 0 && (
                  <View style={styles.factorsContainer}>
                    <Text style={styles.factorsTitle}>Key Factors</Text>
                    {insight.factors.map((factor, index) => (
                      <View key={index} style={styles.factorItem}>
                        <View
                          style={[
                            styles.factorIndicator,
                            {
                              backgroundColor:
                                factor.impact === 'positive'
                                  ? colors.scoreGood + '30'
                                  : factor.impact === 'negative'
                                  ? colors.scorePoor + '30'
                                  : colors.border,
                            },
                          ]}>
                          <MaterialCommunityIcons
                            name={
                              factor.impact === 'positive'
                                ? 'trending-up'
                                : factor.impact === 'negative'
                                ? 'trending-down'
                                : 'minus'
                            }
                            size={16}
                            color={
                              factor.impact === 'positive'
                                ? colors.scoreGood
                                : factor.impact === 'negative'
                                ? colors.scorePoor
                                : colors.sage
                            }
                          />
                        </View>
                        <Text style={styles.factorText}>{factor.indicator}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.insightPrompt}>
                <MaterialCommunityIcons
                  name="lightbulb-outline"
                  size={32}
                  color={colors.sage}
                />
                <Text style={styles.insightPromptText}>
                  Get AI-powered insights about this city's quality of life
                  scores and contributing factors.
                </Text>
                <TouchableOpacity
                  style={styles.generateButton}
                  onPress={generateInsight}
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
                        Generate Insight
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={[
              styles.actionButton,
              isInComparison && styles.actionButtonActive,
              comparisonFull && styles.actionButtonDisabled,
            ]}
            onPress={handleComparePress}
            activeOpacity={0.8}>
            <MaterialCommunityIcons
              name={isInComparison ? 'check-circle' : 'compare-horizontal'}
              size={20}
              color={comparisonFull ? colors.sage : colors.dark}
            />
            <Text style={[styles.actionButtonText, comparisonFull && styles.actionButtonTextMuted]}>
              {isInComparison
                ? 'In Comparison · Tap to Remove'
                : comparisonFull
                  ? isPremium
                    ? `Compare List Full (${compareLimit} max)`
                    : `Compare List Full · ${premiumCompareLimit} with Premium`
                  : 'Add to Compare'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.actionButtonSpaced, isSaved && styles.actionButtonActive]}
            onPress={handleSavePress}
            activeOpacity={0.8}>
            <MaterialCommunityIcons
              name={isSaved ? 'bookmark' : isPremium ? 'bookmark-outline' : 'lock-outline'}
              size={20}
              color={colors.dark}
            />
            <Text style={styles.actionButtonText}>
              {isSaved ? 'Saved · Tap to Remove' : isPremium ? 'Save to Shortlist' : 'Save to Shortlist · Premium'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>

      {city && (
        <ExploreUnlockModal
          visible={showUnlockModal}
          cityName={city.name}
          matchedCityName={exploreAccess?.matchedCityName}
          redeeming={redeeming}
          error={unlockError}
          onConfirm={confirmRedeem}
          onClose={() => setShowUnlockModal(false)}
        />
      )}

      <Snackbar
        visible={compareMessage !== null}
        onDismiss={() => setCompareMessage(null)}
        duration={messageOffersPremium ? 5000 : 2500}
        action={
          messageOffersPremium
            ? {label: 'Premium', onPress: () => (navigation as any).navigate('Premium')}
            : undefined
        }>
        {compareMessage ?? ''}
      </Snackbar>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: typography.base,
    color: colors.sage,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  errorText: {
    marginTop: spacing.md,
    fontSize: typography.lg,
    color: colors.sage,
  },
  heroCard: {
    backgroundColor: colors.white,
    margin: spacing.md,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.md,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroInfo: {
    flex: 1,
  },
  cityName: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  region: {
    fontSize: typography.base,
    color: colors.sage,
    marginLeft: spacing.xs,
  },
  scoreBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  scoreValue: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
  },
  scoreLabel: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    marginTop: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.border,
  },
  statValue: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginTop: spacing.sm,
  },
  statLabel: {
    fontSize: typography.sm,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  section: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  sectionHeader: {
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
  scoreGuideToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  scoreGuideToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scoreGuideToggleText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  feedbackCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.mint + '50',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.mint,
  },
  unlockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.mint,
    backgroundColor: colors.white,
  },
  unlockButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  feedbackCtaPending: {
    backgroundColor: colors.background,
    borderColor: colors.borderLight,
  },
  feedbackCtaTitlePending: {
    color: colors.textMuted,
  },
  feedbackCtaText: {flex: 1},
  feedbackCtaTitle: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  feedbackCtaSubtitle: {
    fontSize: typography.xs,
    color: colors.sageDark,
    marginTop: 2,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.sm,
  },
  domainRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  domainBarWrap: {
    flex: 1,
  },
  insightContent: {
    fontSize: typography.base,
    color: colors.textSecondary,
    lineHeight: 24,
  },
  factorsContainer: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
  },
  factorsTitle: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.md,
  },
  factorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  factorIndicator: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  factorText: {
    fontSize: typography.sm,
    color: colors.textSecondary,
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
  actionsSection: {
    padding: spacing.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionButtonSpaced: {
    marginTop: spacing.sm,
  },
  actionButtonText: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
    marginLeft: spacing.sm,
  },
  actionButtonActive: {
    backgroundColor: colors.mintLight,
    borderColor: colors.mintDark,
  },
  actionButtonDisabled: {
    backgroundColor: colors.background,
  },
  actionButtonTextMuted: {
    color: colors.sage,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
  shapLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  shapLoadingText: {
    fontSize: typography.sm,
    color: colors.sage,
    marginLeft: spacing.sm,
  },
  shapError: {
    fontSize: typography.sm,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
});

export default CityDetailScreen;
