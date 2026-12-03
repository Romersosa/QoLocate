import React, {useMemo} from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useNavigation} from '@react-navigation/native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useCityStore} from '../../store';
import {QOL_DOMAINS} from '../../constants';
import {HomeStackParamList, CityWithQoL} from '../../types';
import {getScoreColor as getScoreColorShared} from '../../utils/scoreInterpretation';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

type NavigationProp = NativeStackNavigationProp<HomeStackParamList>;

interface DomainStat {
  domainKey: string;
  label: string;
  icon: string;
  color: string;
  scoreKey: keyof CityWithQoL['qolIndex'];
  avg: number;
  topCity: CityWithQoL;
  bottomCity: CityWithQoL;
  spread: number;
}

const DOMAIN_SCORE_KEYS: Record<string, keyof CityWithQoL['qolIndex']> = {
  housing: 'housingScore',
  income: 'incomeScore',
  health: 'healthScore',
  urban_development: 'urbanDevScore',
  education: 'educationScore',
  environment: 'environmentScore',
  cost_of_living: 'costLivingScore',
};

const getScoreColor = (score: number, domain?: string) => getScoreColorShared(score, domain);

const CityInsightsScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const {citiesWithQoL} = useCityStore();

  const stats = useMemo<DomainStat[]>(() => {
    if (!citiesWithQoL.length) return [];
    return QOL_DOMAINS.map(domain => {
      const scoreKey = DOMAIN_SCORE_KEYS[domain.key];
      const scores = citiesWithQoL.map(c => ({
        city: c,
        score: c.qolIndex[scoreKey] as number,
      }));
      scores.sort((a, b) => b.score - a.score);
      const avg = scores.reduce((s, x) => s + x.score, 0) / scores.length;
      return {
        domainKey: domain.key,
        label: domain.label,
        icon: domain.icon,
        color: domain.color,
        scoreKey,
        avg: Math.round(avg * 10) / 10,
        topCity: scores[0].city,
        bottomCity: scores[scores.length - 1].city,
        spread: Math.round(scores[0].score - scores[scores.length - 1].score),
      };
    });
  }, [citiesWithQoL]);

  const overallSorted = useMemo(
    () => [...citiesWithQoL].sort((a, b) => b.qolIndex.overallScore - a.qolIndex.overallScore),
    [citiesWithQoL],
  );

  const ncrAvg = useMemo(() => {
    if (!citiesWithQoL.length) return 0;
    const sum = citiesWithQoL.reduce((s, c) => s + c.qolIndex.overallScore, 0);
    return Math.round((sum / citiesWithQoL.length) * 10) / 10;
  }, [citiesWithQoL]);

  const sortedByAvg = useMemo(
    () => [...stats].sort((a, b) => b.avg - a.avg),
    [stats],
  );

  const sortedBySpread = useMemo(
    () => [...stats].sort((a, b) => b.spread - a.spread).slice(0, 3),
    [stats],
  );

  if (!citiesWithQoL.length) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialCommunityIcons name="chart-bar" size={48} color={colors.border} />
        <Text style={styles.emptyText}>No city data available</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar barStyle="dark-content" />
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* ── At a Glance ── */}
        <View style={styles.section}>
          <View style={styles.glanceGrid}>
            <View style={[styles.glanceCard, {flex: 1}]}>
              <MaterialCommunityIcons name="city" size={22} color={colors.sage} />
              <Text style={styles.glanceValue}>{citiesWithQoL.length}</Text>
              <Text style={styles.glanceLabel}>Cities</Text>
            </View>
            <View style={[styles.glanceCard, {flex: 1}]}>
              <MaterialCommunityIcons name="chart-line" size={22} color={colors.sage} />
              <Text style={styles.glanceValue}>{ncrAvg}</Text>
              <Text style={styles.glanceLabel}>NCR Average</Text>
            </View>
            <TouchableOpacity
              style={[styles.glanceCard, {flex: 1.4}]}
              onPress={() => overallSorted[0] && navigation.navigate('CityDetail', {cityId: overallSorted[0].id})}>
              <MaterialCommunityIcons name="trophy-outline" size={22} color={colors.scoreGood} />
              <Text style={[styles.glanceValue, {color: colors.scoreGood}]}>
                {overallSorted[0]?.qolIndex.overallScore.toFixed(1)}
              </Text>
              <Text style={styles.glanceLabel} numberOfLines={1}>
                {overallSorted[0]?.name}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Domain Averages ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Metro Manila Domain Averages</Text>
          <Text style={styles.sectionSubtitle}>NCR mean score per QoL dimension</Text>
          <View style={styles.card}>
            {sortedByAvg.map((stat, i) => (
              <View key={stat.domainKey} style={[styles.domainRow, i < sortedByAvg.length - 1 && styles.domainRowBorder]}>
                <View style={[styles.domainIconWrap, {backgroundColor: stat.color + '22'}]}>
                  <MaterialCommunityIcons name={stat.icon as any} size={16} color={stat.color} />
                </View>
                <Text style={styles.domainLabel}>{stat.label}</Text>
                <View style={styles.domainBarTrack}>
                  <View
                    style={[
                      styles.domainBarFill,
                      {width: `${stat.avg}%`, backgroundColor: getScoreColor(stat.avg)},
                    ]}
                  />
                </View>
                <Text style={[styles.domainScore, {color: getScoreColor(stat.avg)}]}>
                  {stat.avg}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Domain Champions ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Domain Champions</Text>
          <Text style={styles.sectionSubtitle}>Best city per QoL dimension</Text>
          <View style={styles.championsGrid}>
            {stats.map(stat => (
              <TouchableOpacity
                key={stat.domainKey}
                style={styles.championCard}
                onPress={() => navigation.navigate('CityDetail', {cityId: stat.topCity.id})}>
                <View style={[styles.championIconWrap, {backgroundColor: stat.color + '22'}]}>
                  <MaterialCommunityIcons name={stat.icon as any} size={20} color={stat.color} />
                </View>
                <Text style={[styles.championDomain, {color: stat.color}]}>{stat.label}</Text>
                <Text style={styles.championCity} numberOfLines={1}>{stat.topCity.name}</Text>
                <View style={[styles.championBadge, {backgroundColor: getScoreColor(stat.avg) + '20'}]}>
                  <Text style={[styles.championScore, {color: getScoreColor(stat.avg)}]}>
                    {(stat.topCity.qolIndex[stat.scoreKey] as number).toFixed(0)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Biggest Score Gaps ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Biggest Gaps</Text>
          <Text style={styles.sectionSubtitle}>
            Domains with the widest score spread across cities
          </Text>
          <View style={styles.card}>
            {sortedBySpread.map((stat, i) => {
              const topScore = stat.topCity.qolIndex[stat.scoreKey] as number;
              const botScore = stat.bottomCity.qolIndex[stat.scoreKey] as number;
              return (
                <View key={stat.domainKey} style={[styles.gapRow, i < sortedBySpread.length - 1 && styles.domainRowBorder]}>
                  <View style={styles.gapHeader}>
                    <View style={[styles.domainIconWrap, {backgroundColor: stat.color + '22'}]}>
                      <MaterialCommunityIcons name={stat.icon as any} size={15} color={stat.color} />
                    </View>
                    <Text style={styles.gapDomainLabel}>{stat.label}</Text>
                    <View style={styles.gapSpreadBadge}>
                      <Text style={styles.gapSpreadText}>±{stat.spread} pts</Text>
                    </View>
                  </View>
                  <View style={styles.gapCities}>
                    <TouchableOpacity
                      style={styles.gapCityItem}
                      onPress={() => navigation.navigate('CityDetail', {cityId: stat.topCity.id})}>
                      <MaterialCommunityIcons name="arrow-up" size={13} color={colors.scoreGood} />
                      <Text style={styles.gapCityName}>{stat.topCity.name}</Text>
                      <Text style={[styles.gapCityScore, {color: colors.scoreGood}]}>
                        {topScore.toFixed(0)}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.gapCityItem}
                      onPress={() => navigation.navigate('CityDetail', {cityId: stat.bottomCity.id})}>
                      <MaterialCommunityIcons name="arrow-down" size={13} color={colors.scorePoor} />
                      <Text style={styles.gapCityName}>{stat.bottomCity.name}</Text>
                      <Text style={[styles.gapCityScore, {color: colors.scorePoor}]}>
                        {botScore.toFixed(0)}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* ── Top 5 Cities ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Overall Top 5</Text>
          <Text style={styles.sectionSubtitle}>Highest quality of life in Metro Manila</Text>
          <View style={styles.card}>
            {overallSorted.slice(0, 5).map((city, i) => {
              const score = city.qolIndex.overallScore;
              const color = getScoreColor(score);
              return (
                <TouchableOpacity
                  key={city.id}
                  style={[styles.topCityRow, i < 4 && styles.domainRowBorder]}
                  onPress={() => navigation.navigate('CityDetail', {cityId: city.id})}>
                  <View style={styles.topCityRank}>
                    <Text style={styles.topCityRankText}>#{i + 1}</Text>
                  </View>
                  <Text style={styles.topCityName}>{city.name}</Text>
                  <View style={[styles.topCityBadge, {backgroundColor: color + '20'}]}>
                    <Text style={[styles.topCityScore, {color}]}>{score.toFixed(1)}</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={colors.border} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{height: spacing.xxl}} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  emptyContainer: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  emptyText: {marginTop: spacing.md, fontSize: typography.base, color: colors.sage},
  section: {paddingHorizontal: spacing.md, marginTop: spacing.md},
  sectionTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  sectionSubtitle: {
    fontSize: typography.sm,
    color: colors.sage,
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.sm,
  },

  // At a Glance
  glanceGrid: {flexDirection: 'row', gap: spacing.sm},
  glanceCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    ...shadows.sm,
  },
  glanceValue: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginTop: spacing.xs,
  },
  glanceLabel: {
    fontSize: typography.xs,
    color: colors.sage,
    marginTop: 2,
    textAlign: 'center',
  },

  // Domain Averages
  domainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  domainRowBorder: {borderBottomWidth: 1, borderBottomColor: colors.borderLight},
  domainIconWrap: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  domainLabel: {
    width: 72,
    fontSize: typography.xs,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  domainBarTrack: {
    flex: 1,
    height: 7,
    backgroundColor: colors.borderLight,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  domainBarFill: {height: '100%', borderRadius: borderRadius.full},
  domainScore: {
    width: 32,
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    textAlign: 'right',
  },

  // Champions Grid
  championsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  championCard: {
    width: '30%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.sm,
    alignItems: 'center',
    ...shadows.sm,
  },
  championIconWrap: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  championDomain: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    textAlign: 'center',
    marginBottom: 2,
  },
  championCity: {
    fontSize: typography.xs,
    color: colors.dark,
    fontWeight: typography.semibold,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  championBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  championScore: {
    fontSize: typography.xs,
    fontWeight: typography.bold,
  },

  // Biggest Gaps
  gapRow: {paddingVertical: spacing.sm},
  gapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  gapDomainLabel: {
    flex: 1,
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  gapSpreadBadge: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  gapSpreadText: {
    fontSize: typography.xs,
    fontWeight: typography.semibold,
    color: colors.sage,
  },
  gapCities: {gap: 4},
  gapCityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 2,
  },
  gapCityName: {
    flex: 1,
    fontSize: typography.sm,
    color: colors.textSecondary,
  },
  gapCityScore: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
  },

  // Top 5
  topCityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  topCityRank: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topCityRankText: {
    fontSize: typography.xs,
    fontWeight: typography.bold,
    color: colors.sage,
  },
  topCityName: {
    flex: 1,
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  topCityBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  topCityScore: {
    fontSize: typography.sm,
    fontWeight: typography.bold,
  },
});

export default CityInsightsScreen;
