import React, {useEffect, useMemo, useState} from 'react';
import {View, StyleSheet, FlatList, StatusBar, TouchableOpacity, TextInput, ScrollView} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {Barangay} from '../../types';
import {barangayService} from '../../services/barangayService';
import {isPremiumRequired} from '../../services/api';
import BarangayCard from '../../components/common/BarangayCard';
import {SkeletonBarangayCard} from '../../components/common/Skeleton';
import {colors, spacing, typography, borderRadius} from '../../theme';

type BarangayListParamList = {
  BarangayList: {cityId: string; cityName: string};
  AreaDetail: {barangayId: string};
  Premium: undefined;
};
type Props = NativeStackScreenProps<BarangayListParamList, 'BarangayList'>;

type SortKey = 'az' | 'za' | 'popHigh' | 'popLow';

const SORT_OPTIONS: {key: SortKey; label: string; icon: string}[] = [
  {key: 'az', label: 'A–Z', icon: 'sort-alphabetical-ascending'},
  {key: 'za', label: 'Z–A', icon: 'sort-alphabetical-descending'},
  {key: 'popHigh', label: 'Most populated', icon: 'sort-numeric-descending'},
  {key: 'popLow', label: 'Least populated', icon: 'sort-numeric-ascending'},
];

// Numbered barangays ("Barangay 2", "Barangay 10") sort by their number, not
// as text, so "10" does not land before "2".
// Falls back to plain localeCompare where the JS engine lacks Intl.Collator.
const compareNames: (a: string, b: string) => number =
  typeof Intl !== 'undefined' && typeof Intl.Collator === 'function'
    ? new Intl.Collator('en', {numeric: true, sensitivity: 'base'}).compare
    : (a, b) => a.localeCompare(b);

// Search ignores case and accents, so "pinas" finds "Las Piñas" barangays and
// "sta" finds "Santa ..." spelled either way.
const stripAccents = (text: string) =>
  typeof text.normalize === 'function' ? text.normalize('NFD').replace(/[̀-ͯ]/g, '') : text;

const normalize = (text: string) =>
  stripAccents(text)
    .toLowerCase()
    .replace(/\bsta\.?\s/g, 'santa ')
    .replace(/\bsto\.?\s/g, 'santo ')
    .trim();

function sortBarangays(list: Barangay[], sort: SortKey): Barangay[] {
  const byName = (a: Barangay, b: Barangay) => compareNames(a.name, b.name);
  const copy = [...list];
  switch (sort) {
    case 'za':
      return copy.sort((a, b) => byName(b, a));
    case 'popHigh':
    case 'popLow': {
      // Barangays without a population figure go last either way.
      const dir = sort === 'popHigh' ? -1 : 1;
      return copy.sort((a, b) => {
        if (a.population == null && b.population == null) return byName(a, b);
        if (a.population == null) return 1;
        if (b.population == null) return -1;
        return (a.population - b.population) * dir || byName(a, b);
      });
    }
    default:
      return copy.sort(byName);
  }
}

const BarangayListScreen: React.FC<Props> = ({route, navigation}) => {
  const {cityId, cityName} = route.params;
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('az');

  useEffect(() => {
    navigation.setOptions({title: `Explore Areas · ${cityName}`});
    loadBarangays();
  }, [cityId]);

  const loadBarangays = async () => {
    setLoading(true);
    try {
      const data = await barangayService.getBarangaysByCity(cityId);
      setBarangays(data);
    } catch (err) {
      if (isPremiumRequired(err)) {
        setLocked(true);
        return;
      }
      console.error('Failed to load barangays:', err);
    } finally {
      setLoading(false);
    }
  };

  const visible = useMemo(() => {
    const q = normalize(query);
    const matches = q ? barangays.filter(b => normalize(b.name).includes(q)) : barangays;
    return sortBarangays(matches, sort);
  }, [barangays, query, sort]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.list}>
          {Array.from({length: 6}).map((_, i) => (
            <SkeletonBarangayCard key={i} delay={i * 80} />
          ))}
        </View>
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

  const header = barangays.length > 0 && (
    <View style={styles.controls}>
      <View style={styles.searchBar}>
        <MaterialCommunityIcons name="magnify" size={22} color={colors.sage} />
        <TextInput
          placeholder={`Search ${barangays.length} barangays in ${cityName}`}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel="Clear search">
            <MaterialCommunityIcons name="close-circle" size={20} color={colors.sage} />
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortRow}>
        {SORT_OPTIONS.map(option => {
          const active = option.key === sort;
          return (
            <TouchableOpacity
              key={option.key}
              style={[styles.sortChip, active && styles.sortChipActive]}
              onPress={() => setSort(option.key)}
              accessibilityRole="button"
              accessibilityState={{selected: active}}>
              <MaterialCommunityIcons
                name={option.icon as any}
                size={16}
                color={active ? colors.white : colors.sageDark}
              />
              <Text style={[styles.sortText, active && styles.sortTextActive]}>{option.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {query.length > 0 && (
        <Text style={styles.resultCount}>
          {visible.length} of {barangays.length} barangays
        </Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar barStyle="dark-content" />
      <FlatList
        data={visible}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header || undefined}
        renderItem={({item}) => (
          <BarangayCard
            barangay={item}
            onPress={() => navigation.navigate('AreaDetail', {barangayId: item.id})}
          />
        )}
        ListEmptyComponent={
          barangays.length > 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="magnify-close" size={40} color={colors.sageLight} />
              <Text style={styles.emptyTitle}>No barangay found</Text>
              <Text style={styles.emptyText}>
                No barangay in {cityName} matches "{query}". Check the spelling or try part of the name.
              </Text>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="map-marker-off-outline" size={40} color={colors.sageLight} />
              <Text style={styles.emptyTitle}>Coming soon</Text>
              <Text style={styles.emptyText}>
                Area-level details for {cityName} haven't been added yet.
              </Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  list: {
    padding: spacing.md,
  },
  controls: {
    marginBottom: spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 48,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.base,
    color: colors.dark,
  },
  sortRow: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  sortChipActive: {
    backgroundColor: colors.dark,
    borderColor: colors.dark,
  },
  sortText: {
    fontSize: typography.sm,
    color: colors.sageDark,
  },
  sortTextActive: {
    color: colors.white,
    fontWeight: typography.semibold,
  },
  resultCount: {
    fontSize: typography.xs,
    color: colors.sage,
    marginBottom: spacing.xs,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  emptyTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginTop: spacing.md,
  },
  emptyText: {
    fontSize: typography.sm,
    color: colors.sage,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});

/** Shown when the backend answers 402: Explore Areas needs an active pass. */
export const PremiumLockedView: React.FC<{onUpgrade: () => void}> = ({onUpgrade}) => (
  <View style={lockedStyles.container}>
    <MaterialCommunityIcons name="lock-outline" size={40} color={colors.sageLight} />
    <Text style={lockedStyles.title}>Explore Areas is a Premium feature</Text>
    <Text style={lockedStyles.text}>
      See what's near each barangay, like hospitals, schools, banks, and markets. Free accounts
      can explore their matched city and one city they unlock.
    </Text>
    <TouchableOpacity style={lockedStyles.button} onPress={onUpgrade} activeOpacity={0.85}>
      <Text style={lockedStyles.buttonText}>See Premium</Text>
    </TouchableOpacity>
  </View>
);

const lockedStyles = StyleSheet.create({
  container: {alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg},
  title: {fontSize: typography.lg, fontWeight: typography.semibold, color: colors.dark, marginTop: spacing.md, textAlign: 'center'},
  text: {fontSize: typography.sm, color: colors.sage, textAlign: 'center', marginTop: spacing.xs},
  button: {
    backgroundColor: colors.dark,
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  buttonText: {color: colors.white, fontWeight: typography.semibold},
});

export default BarangayListScreen;
