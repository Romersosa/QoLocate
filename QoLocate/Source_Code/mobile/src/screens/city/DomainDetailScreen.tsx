import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {HomeStackParamList, DomainDetailData, DomainInsight} from '../../types';
import {cityService} from '../../services/cityService';
import {aiService} from '../../services/aiService';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {getScoreColor, getScoreLabel} from '../../utils/scoreInterpretation';
import ScoreScaleLegend from '../../components/common/ScoreScaleLegend';

type Props = NativeStackScreenProps<HomeStackParamList, 'DomainDetail'>;

const DomainDetailScreen: React.FC<Props> = ({route, navigation}) => {
  const {cityId, domainKey} = route.params;
  const [data, setData] = useState<DomainDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // AI insight state
  const [aiInsight, setAiInsight] = useState<DomainInsight | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const domainInfo = QOL_DOMAINS.find(d => d.key === domainKey);

  useEffect(() => {
    loadDomainDetail();
  }, [cityId, domainKey]);

  useEffect(() => {
    if (data) {
      navigation.setOptions({title: data.label});
    }
  }, [data, navigation]);

  const loadDomainDetail = async () => {
    try {
      setLoading(true);
      setError(null);
      const detail = await cityService.getDomainDetail(cityId, domainKey);
      setData(detail);
    } catch (err: any) {
      setError(err.message || 'Failed to load domain details');
    } finally {
      setLoading(false);
    }
  };

  const loadAiInsight = async () => {
    try {
      setAiLoading(true);
      setAiError(null);
      const insight = await aiService.generateDomainInsight(cityId, domainKey);
      setAiInsight(insight);
    } catch (err: any) {
      setAiError(err.message || 'Failed to generate analysis');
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

  if (error || !data) {
    return (
      <View style={styles.centered}>
        <MaterialCommunityIcons name="alert-circle-outline" size={48} color={colors.error} />
        <Text style={styles.errorText}>{error || 'Something went wrong'}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadDomainDetail}>
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const scoreColor = getScoreColor(data.score);

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header Card */}
      <View style={[styles.heroCard, {borderLeftColor: domainInfo?.color || colors.sage}]}>
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <MaterialCommunityIcons
              name={(domainInfo?.icon || 'help-circle-outline') as any}
              size={28}
              color={colors.white}
            />
          </View>
          <View style={styles.heroInfo}>
            <Text style={styles.heroLabel}>{data.label}</Text>
            <Text style={styles.heroCityName}>{data.cityName}</Text>
          </View>
          <View style={[styles.scoreBadge, {backgroundColor: scoreColor}]}>
            <Text style={styles.scoreValue}>{Math.round(data.score)}</Text>
            <Text style={styles.scoreMax}>/ 100</Text>
            <Text style={styles.scoreLabel}>{getScoreLabel(data.score)}</Text>
          </View>
        </View>
        <Text style={styles.heroDescription}>{data.description}</Text>
      </View>

      {/* Score Guide */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="information-outline" size={20} color={colors.dark} />
          <Text style={styles.sectionTitle}>Score Guide</Text>
        </View>
        <View style={styles.card}>
          <ScoreScaleLegend highlightScore={data.score} />
        </View>
      </View>

      {/* Data Source */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="database-outline" size={20} color={colors.dark} />
          <Text style={styles.sectionTitle}>Data Source</Text>
        </View>
        <View style={styles.card}>
          <View style={styles.sourceRow}>
            <Text style={styles.sourceLabel}>Source</Text>
            <Text style={styles.sourceValue}>{data.dataSource.name}</Text>
          </View>
          <View style={[styles.sourceRow, {borderBottomWidth: 0}]}>
            <Text style={styles.sourceLabel}>Year</Text>
            <Text style={styles.sourceValue}>{data.dataSource.year}</Text>
          </View>
        </View>
      </View>

      {/* Indicators */}
      {data.indicators.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="chart-bar" size={20} color={colors.dark} />
            <Text style={styles.sectionTitle}>Indicators</Text>
          </View>
          <View style={styles.card}>
            {data.indicators.map((ind, idx) => (
              <View
                key={idx}
                style={[
                  styles.indicatorRow,
                  idx < data.indicators.length - 1 && styles.indicatorRowBorder,
                ]}>
                <Text style={styles.indicatorName}>{ind.indicator_name}</Text>
                <Text style={styles.indicatorValue}>
                  {typeof ind.value === 'number' ? ind.value.toLocaleString() : ind.value} {ind.unit}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* AI Analysis */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="robot-outline" size={20} color={colors.dark} />
          <Text style={styles.sectionTitle}>AI Analysis</Text>
        </View>
        <View style={styles.card}>
          {aiInsight ? (
            <Text style={styles.aiContent}>{aiInsight.content}</Text>
          ) : aiLoading ? (
            <View style={styles.aiLoading}>
              <ActivityIndicator size="small" color={colors.sage} />
              <Text style={styles.aiLoadingText}>Generating analysis...</Text>
            </View>
          ) : aiError ? (
            <View>
              <Text style={styles.aiErrorText}>{aiError}</Text>
              <TouchableOpacity style={styles.aiButton} onPress={loadAiInsight}>
                <Text style={styles.aiButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <Text style={styles.aiPrompt}>
                Get an AI-generated analysis of {data.cityName}'s {data.label.toLowerCase()} score.
              </Text>
              <TouchableOpacity style={styles.aiButton} onPress={loadAiInsight}>
                <MaterialCommunityIcons name="creation" size={18} color={colors.white} />
                <Text style={styles.aiButtonText}>Generate Analysis</Text>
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
  errorText: {
    marginTop: spacing.md,
    fontSize: typography.base,
    color: colors.error,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.mint,
    borderRadius: borderRadius.md,
  },
  retryText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },

  // Hero
  heroCard: {
    margin: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderLeftWidth: 4,
    ...shadows.md,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.sage,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  heroLabel: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  heroCityName: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  scoreBadge: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    minWidth: 60,
  },
  scoreValue: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  scoreMax: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    color: colors.dark,
    opacity: 0.5,
    marginTop: -2,
  },
  scoreLabel: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    color: colors.dark,
    opacity: 0.7,
    marginTop: 2,
  },
  heroDescription: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },

  // Sections
  section: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    ...shadows.sm,
  },

  // Data Source
  sourceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  sourceLabel: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    width: 60,
  },
  sourceValue: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
    flex: 1,
    textAlign: 'right',
  },

  // Indicators
  indicatorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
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

  // AI Analysis
  aiContent: {
    fontSize: typography.base,
    color: colors.textPrimary,
    lineHeight: 24,
  },
  aiLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  aiLoadingText: {
    fontSize: typography.sm,
    color: colors.textSecondary,
  },
  aiErrorText: {
    fontSize: typography.sm,
    color: colors.error,
    marginBottom: spacing.md,
  },
  aiPrompt: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  aiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sage,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
    alignSelf: 'center',
  },
  aiButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.white,
  },
});

export default DomainDetailScreen;
