import React, {useEffect, useState} from 'react';
import {View, StyleSheet, ScrollView, StatusBar, TouchableOpacity} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {BarangayDetail, BarangayPoisByDomain, QoLDomain} from '../../types';
import {barangayService} from '../../services/barangayService';
import {isPremiumRequired} from '../../services/api';
import {useAuthStore, useSubscriptionStore} from '../../store';
import {PremiumLockedView} from './BarangayListScreen';
import {SkeletonAreaDetail} from '../../components/common/Skeleton';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {formatPopulationWithLabel} from '../../utils/formatPopulation';

type AreaDetailParamList = {AreaDetail: {barangayId: string}; Premium: undefined};
type Props = NativeStackScreenProps<AreaDetailParamList, 'AreaDetail'>;

// Domains with no Places mapping on the backend (see places_service.py's
// PLACES_TYPE_BY_DOMAIN) — never request/render a POI section for these.
const POI_CAPABLE_DOMAINS: QoLDomain[] = [
  'health', 'education', 'income', 'urban_development', 'environment', 'cost_of_living',
];

const AreaDetailScreen: React.FC<Props> = ({route, navigation}) => {
  const {barangayId} = route.params;
  const [barangay, setBarangay] = useState<BarangayDetail | null>(null);
  const [pois, setPois] = useState<BarangayPoisByDomain>({});
  const [loading, setLoading] = useState(true);
  const {preferences} = useAuthStore();

  const [locked, setLocked] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const isSaved = useSubscriptionStore(state =>
    state.shortlist.some(item => item.type === 'barangay' && item.id === barangayId),
  );
  const toggleSaved = useSubscriptionStore(state => state.toggleSaved);

  const handleSavePress = async () => {
    setSaveError(false);
    try {
      await toggleSaved('barangay', barangayId);
    } catch {
      setSaveError(true);
    }
  };

  const domainsToShow: QoLDomain[] =
    preferences?.selectedDomains && preferences.selectedDomains.length > 0
      ? preferences.selectedDomains.filter(d => POI_CAPABLE_DOMAINS.includes(d))
      : POI_CAPABLE_DOMAINS;

  useEffect(() => {
    loadArea();
  }, [barangayId]);

  const loadArea = async () => {
    setLoading(true);
    try {
      const [detail, poiData] = await Promise.all([
        barangayService.getBarangay(barangayId),
        barangayService.getPois(barangayId, domainsToShow),
      ]);
      setBarangay(detail);
      setPois(poiData);
      navigation.setOptions({title: detail.name});
    } catch (err) {
      if (isPremiumRequired(err)) {
        setLocked(true);
        return;
      }
      console.error('Failed to load area:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <StatusBar barStyle="dark-content" />
        <ScrollView showsVerticalScrollIndicator={false}>
          <SkeletonAreaDetail />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (locked) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <PremiumLockedView onUpgrade={() => navigation.navigate('Premium')} />
      </SafeAreaView>
    );
  }

  if (!barangay) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons name="alert-circle-outline" size={48} color={colors.sage} />
        <Text style={styles.errorText}>Area not found</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar barStyle="dark-content" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <View style={styles.nameRow}>
            <Text style={[styles.areaName, styles.nameFlex]}>{barangay.name}</Text>
            <TouchableOpacity
              onPress={handleSavePress}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityLabel={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}>
              <MaterialCommunityIcons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={26}
                color={colors.sageDark}
              />
            </TouchableOpacity>
          </View>
          {saveError && (
            <Text style={styles.metaText}>Could not update your shortlist. Please try again.</Text>
          )}
          {barangay.population != null && (
            <View style={styles.metaRow}>
              <MaterialCommunityIcons name="account-group-outline" size={16} color={colors.sage} />
              <Text style={styles.metaText}>{formatPopulationWithLabel(barangay.population)}</Text>
            </View>
          )}
        </View>

        {/* POI Sections grouped by domain */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Nearby to You</Text>
          <Text style={styles.sectionSubtitle}>Based on what matters most to you</Text>
        </View>

        {domainsToShow.map(domainKey => {
          const domainInfo = QOL_DOMAINS.find(d => d.key === domainKey);
          const domainPois = pois[domainKey] ?? [];
          if (!domainInfo) return null;

          return (
            <View key={domainKey} style={styles.section}>
              <View style={styles.domainHeader}>
                <View style={[styles.domainIcon, {backgroundColor: domainInfo.color + '30'}]}>
                  <MaterialCommunityIcons name={domainInfo.icon as any} size={18} color={domainInfo.color} />
                </View>
                <Text style={styles.domainTitle}>{domainInfo.label}</Text>
              </View>

              {domainPois.length > 0 ? (
                domainPois.slice(0, 5).map(poi => (
                  <View key={poi.place_id} style={[styles.card, styles.poiCard]}>
                    <Text style={styles.poiName}>{poi.name}</Text>
                    {poi.address ? <Text style={styles.poiAddress}>{poi.address}</Text> : null}
                    {poi.rating != null && (
                      <View style={styles.poiRatingRow}>
                        <MaterialCommunityIcons name="star" size={14} color={colors.warning} />
                        <Text style={styles.poiRating}>{poi.rating.toFixed(1)}</Text>
                      </View>
                    )}
                  </View>
                ))
              ) : (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>No nearby places found for this category yet.</Text>
                </View>
              )}
            </View>
          );
        })}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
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
  section: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  nameFlex: {
    flex: 1,
  },
  areaName: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaText: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  sectionTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  sectionSubtitle: {
    fontSize: typography.sm,
    color: colors.sage,
    marginTop: -spacing.xs,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.sm,
  },
  emptyText: {
    fontSize: typography.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
  domainHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  domainIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  domainTitle: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  poiCard: {
    marginBottom: spacing.sm,
    paddingVertical: spacing.md,
  },
  poiName: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  poiAddress: {
    fontSize: typography.xs,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  poiRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  poiRating: {
    fontSize: typography.xs,
    color: colors.sageDark,
    fontWeight: typography.medium,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});

export default AreaDetailScreen;
