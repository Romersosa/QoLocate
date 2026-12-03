import React, {useCallback, useState} from 'react';
import {View, StyleSheet, FlatList, TouchableOpacity, StatusBar, RefreshControl} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useFocusEffect} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useSubscriptionStore} from '../../store/subscriptionStore';
import {ShortlistItem} from '../../services/subscriptionService';
import {ProfileStackParamList} from '../../types';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

interface Props {
  navigation: NativeStackNavigationProp<ProfileStackParamList, 'Shortlists'>;
}

/** Saved cities and barangays (Premium). Still readable after a pass ends. */
const ShortlistsScreen: React.FC<Props> = ({navigation}) => {
  const {shortlist, loadShortlist, toggleSaved, isPremium} = useSubscriptionStore();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadShortlist();
    }, []), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadShortlist();
    setRefreshing(false);
  };

  const open = (item: ShortlistItem) => {
    if (item.type === 'city') {
      navigation.navigate('CityDetail', {cityId: item.id});
    } else if (isPremium()) {
      navigation.navigate('AreaDetail', {barangayId: item.id});
    } else {
      navigation.navigate('Premium');
    }
  };

  const renderItem = ({item}: {item: ShortlistItem}) => (
    <TouchableOpacity style={styles.card} onPress={() => open(item)} activeOpacity={0.8}>
      <View style={styles.icon}>
        <MaterialCommunityIcons
          name={item.type === 'city' ? 'city-variant-outline' : 'map-marker-radius-outline'}
          size={20}
          color={colors.sageDark}
        />
      </View>
      <View style={styles.info}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.meta}>
          {item.type === 'city' ? 'City' : `Barangay · ${item.cityName ?? ''}`}
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => toggleSaved(item.type, item.id)}
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        accessibilityLabel={`Remove ${item.name} from shortlist`}>
        <MaterialCommunityIcons name="bookmark-remove-outline" size={22} color={colors.sage} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar barStyle="dark-content" />
      <FlatList
        data={shortlist}
        keyExtractor={item => `${item.type}:${item.id}`}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          !isPremium() ? (
            <TouchableOpacity style={styles.banner} onPress={() => navigation.navigate('Premium')}>
              <MaterialCommunityIcons name="crown-outline" size={18} color={colors.dark} />
              <Text style={styles.bannerText}>Saving new places is a Premium feature. Tap to learn more.</Text>
            </TouchableOpacity>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="bookmark-outline" size={40} color={colors.sageLight} />
            <Text style={styles.emptyTitle}>Nothing saved yet</Text>
            <Text style={styles.emptyText}>
              Tap the bookmark on a city or a barangay to keep it here while you decide.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  list: {padding: spacing.md, flexGrow: 1},
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {flex: 1},
  name: {fontSize: typography.base, fontWeight: typography.semibold, color: colors.dark},
  meta: {fontSize: typography.sm, color: colors.sage, marginTop: 2},
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.mintLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  bannerText: {flex: 1, fontSize: typography.sm, color: colors.dark},
  empty: {alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg},
  emptyTitle: {fontSize: typography.lg, fontWeight: typography.semibold, color: colors.dark, marginTop: spacing.md},
  emptyText: {fontSize: typography.sm, color: colors.sage, textAlign: 'center', marginTop: spacing.xs},
});

export default ShortlistsScreen;
