import React, {useEffect, useState} from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {MethodologyDomain} from '../../types';
import {methodologyService} from '../../services/methodologyService';
import {colors, spacing, typography, borderRadius} from '../../theme';

const DataSourcesScreen: React.FC = () => {
  const [domains, setDomains] = useState<MethodologyDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      setDomains(await methodologyService.getMethodology());
    } catch (err) {
      console.error('Failed to load methodology:', err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const openUrl = (url: string) => {
    // Never crash the screen on a malformed or unsupported URL.
    Linking.openURL(url).catch(() => {});
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          {/* React Native's own indicator: paper's is broken on SDK 57. */}
          <ActivityIndicator size="large" color={colors.sage} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <MaterialCommunityIcons
            name="database-off-outline"
            size={40}
            color={colors.sageLight}
          />
          <Text style={styles.errorTitle}>Couldn't load data sources</Text>
          <Text style={styles.errorText}>
            Check your connection and try again.
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={load}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <Text style={styles.introTitle}>How QoLocate scores a city</Text>
          <Text style={styles.introText}>
            Each of the 16 cities and one municipality of Metro Manila receives
            an overall Quality of Life score on a 0–100 scale, built as a
            weighted average of the seven domains below. Every domain comes from
            published government or institutional data, rescaled onto that same
            0–100 scale so the domains can be combined; in practice each domain
            is rescaled within a narrower band, stated under Normalization
            below. The weighting approach follows the OECD and the European
            Commission's Joint Research Centre, Handbook on Constructing
            Composite Indicators: Methodology and User Guide (2008).
          </Text>
          <Text style={styles.introNote}>
            Tap a domain to see its dataset, formula and reference.
          </Text>
        </View>

        {domains.map(d => {
          const isOpen = expanded === d.domain;
          return (
            <View key={d.domain} style={styles.card}>
              <TouchableOpacity
                style={styles.cardHeader}
                onPress={() => setExpanded(isOpen ? null : d.domain)}
                activeOpacity={0.7}>
                <View style={styles.weightBadge}>
                  <Text style={styles.weightText}>
                    {Math.round(d.weight * 100)}%
                  </Text>
                </View>
                <View style={styles.headerText}>
                  <Text style={styles.domainLabel}>{d.label}</Text>
                  <Text style={styles.sourceName} numberOfLines={1}>
                    {d.dataSource.name} · {d.dataSource.year}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={isOpen ? 'chevron-up' : 'chevron-down'}
                  size={24}
                  color={colors.border}
                />
              </TouchableOpacity>

              {isOpen && (
                <View style={styles.cardBody}>
                  <Text style={styles.description}>{d.description}</Text>

                  <Text style={styles.fieldLabel}>Dataset</Text>
                  <Text style={styles.fieldValue}>{d.dataSource.dataset}</Text>

                  <Text style={styles.fieldLabel}>Primary indicator</Text>
                  <Text style={styles.fieldValue}>{d.primaryIndicator}</Text>

                  <Text style={styles.fieldLabel}>How the score is derived</Text>
                  <Text style={styles.fieldValue}>{d.formulaPlain}</Text>

                  <Text style={styles.fieldLabel}>Normalization</Text>
                  <Text style={styles.fieldValue}>{d.normalizationMethod}</Text>

                  <Text style={styles.fieldLabel}>Reference</Text>
                  <Text style={styles.reference}>{d.internationalReference}</Text>

                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(d.dataSource.url)}>
                    <MaterialCommunityIcons
                      name="open-in-new"
                      size={16}
                      color={colors.sageDark}
                    />
                    <Text style={styles.linkText}>{d.dataSource.url}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}

        <View style={styles.footer}>
          <Text style={styles.footerTitle}>A note on interpretation</Text>
          <Text style={styles.footerText}>
            Scores describe these local government units relative to one another
            within Metro Manila, not against a national or global benchmark.
            Score bands are quintile-based, so roughly a fifth of them fall into
            each band by construction — a band label therefore describes a rank
            within Metro Manila, not an absolute standard of living. Some domains
            rely on research-derived constants where per-city open data is not
            yet published; each domain lists the dataset it actually uses above.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  content: {padding: spacing.md, paddingBottom: spacing.xxl},
  intro: {marginBottom: spacing.md},
  introTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  introText: {
    fontSize: typography.sm,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  introNote: {
    fontSize: typography.xs,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  weightBadge: {
    backgroundColor: colors.mintLight,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    minWidth: 44,
    alignItems: 'center',
  },
  weightText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.sageDark,
  },
  headerText: {flex: 1},
  domainLabel: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  sourceName: {
    fontSize: typography.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  cardBody: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: spacing.sm,
  },
  description: {
    fontSize: typography.sm,
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  fieldLabel: {
    fontSize: typography.xs,
    fontWeight: typography.semibold,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: spacing.sm,
  },
  fieldValue: {
    fontSize: typography.sm,
    lineHeight: 20,
    color: colors.dark,
    marginTop: 2,
  },
  reference: {
    fontSize: typography.xs,
    lineHeight: 18,
    color: colors.textSecondary,
    marginTop: 2,
    fontStyle: 'italic',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  linkText: {
    fontSize: typography.xs,
    color: colors.sageDark,
    textDecorationLine: 'underline',
    flexShrink: 1,
  },
  footer: {
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.mintLight,
    borderRadius: borderRadius.lg,
  },
  footerTitle: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  footerText: {
    fontSize: typography.xs,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  errorTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginTop: spacing.md,
  },
  errorText: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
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
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
});

export default DataSourcesScreen;
