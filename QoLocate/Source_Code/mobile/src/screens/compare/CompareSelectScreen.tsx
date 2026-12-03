import React, {useState} from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {CompareStackParamList, CityWithQoL} from '../../types';
import {useCityStore, useSubscriptionStore} from '../../store';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

type Props = {
  navigation: NativeStackNavigationProp<CompareStackParamList, 'CompareSelect'>;
};

const CompareSelectScreen: React.FC<Props> = ({navigation}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const {
    citiesWithQoL,
    isLoading: citiesLoading,
    comparisonCities,
    addToComparison,
    removeFromComparison,
    clearComparison,
  } = useCityStore();

  const filteredCities = citiesWithQoL.filter(city =>
    city.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const subscription = useSubscriptionStore(state => state.status);
  const isPremium = subscription?.isPremium ?? false;
  const compareLimit = subscription?.limits.compareCities ?? 3;
  const premiumCompareLimit = subscription?.premiumLimits.compareCities ?? 6;
  // A pass that lapsed with more cities selected than Free allows.
  const overLimit = comparisonCities.length > compareLimit;
  const canCompare = comparisonCities.length >= 2 && !overLimit;
  const [limitHint, setLimitHint] = useState(false);

  const isSelected = (cityId: string) =>
    comparisonCities.some(c => c.id === cityId);

  const toggleCity = (city: CityWithQoL) => {
    if (isSelected(city.id)) {
      removeFromComparison(city.id);
      setLimitHint(false);
    } else if (addToComparison(city) === 'needsPremium') {
      setLimitHint(true);
    }
  };

  const handleCompare = () => {
    if (canCompare) {
      navigation.navigate('CompareResult', {
        cityIds: comparisonCities.map(c => c.id),
      });
    }
  };

  const renderCityItem = ({item}: {item: CityWithQoL}) => {
    const selected = isSelected(item.id);
    return (
      <TouchableOpacity
        style={[styles.cityItem, selected && styles.cityItemSelected]}
        onPress={() => toggleCity(item)}
        activeOpacity={0.7}>
        <View
          style={[
            styles.checkbox,
            selected && styles.checkboxSelected,
          ]}>
          {selected && (
            <MaterialCommunityIcons name="check" size={16} color={colors.dark} />
          )}
        </View>
        <View style={styles.cityInfo}>
          <Text style={styles.cityName}>{item.name}</Text>
          <Text style={styles.cityScore}>
            Score: {item.qolIndex.overallScore.toFixed(1)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <StatusBar barStyle="dark-content" />

      {/* Selected Cities */}
      {comparisonCities.length > 0 && (
        <View style={styles.selectedContainer}>
          <View style={styles.selectedHeader}>
            <Text style={styles.selectedTitle}>
              Selected ({comparisonCities.length}/{compareLimit})
            </Text>
            <TouchableOpacity onPress={clearComparison}>
              <Text style={styles.clearButton}>Clear All</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}>
            {comparisonCities.map(city => (
              <View key={city.id} style={styles.chip}>
                <Text style={styles.chipText}>{city.name}</Text>
                <TouchableOpacity
                  onPress={() => removeFromComparison(city.id)}
                  style={styles.chipClose}>
                  <MaterialCommunityIcons
                    name="close"
                    size={16}
                    color={colors.dark}
                  />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={22} color={colors.sage} />
          <TextInput
            placeholder="Search cities..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialCommunityIcons
                name="close-circle"
                size={20}
                color={colors.sage}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <MaterialCommunityIcons
          name="information-outline"
          size={18}
          color={colors.sage}
        />
        <Text style={styles.instructions}>
          Select 2-{compareLimit} cities to compare their Quality of Life scores
        </Text>
      </View>

      {!isPremium && (limitHint || overLimit) && (
        <TouchableOpacity
          style={styles.premiumHint}
          onPress={() => navigation.navigate('Premium')}
          activeOpacity={0.85}>
          <MaterialCommunityIcons name="crown-outline" size={18} color={colors.dark} />
          <Text style={styles.premiumHintText}>
            {overLimit
              ? `Free accounts compare up to ${compareLimit} cities. Remove ${comparisonCities.length - compareLimit}, or go Premium to compare up to ${premiumCompareLimit}.`
              : `Free accounts compare up to ${compareLimit} cities. Go Premium to compare up to ${premiumCompareLimit}.`}
          </Text>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.sage} />
        </TouchableOpacity>
      )}

      {/* Cities List */}
      {citiesLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.sage} />
          <Text style={styles.loadingText}>Loading cities...</Text>
        </View>
      ) : filteredCities.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>
            {searchQuery ? 'No cities match your search.' : 'No cities available.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredCities}
          renderItem={renderCityItem}
          keyExtractor={item => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Compare Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[
            styles.compareButton,
            !canCompare && styles.compareButtonDisabled,
          ]}
          onPress={handleCompare}
          disabled={!canCompare}
          activeOpacity={0.8}>
          <MaterialCommunityIcons
            name="compare-horizontal"
            size={20}
            color={canCompare ? colors.dark : colors.textMuted}
          />
          <Text
            style={[
              styles.compareButtonText,
              !canCompare && styles.compareButtonTextDisabled,
            ]}>
            Compare {comparisonCities.length} Cities
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  selectedContainer: {
    backgroundColor: colors.white,
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    ...shadows.sm,
  },
  selectedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  premiumHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.mintLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  premiumHintText: {
    flex: 1,
    fontSize: typography.sm,
    color: colors.dark,
  },
  selectedTitle: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  clearButton: {
    fontSize: typography.sm,
    color: colors.sage,
    fontWeight: typography.medium,
  },
  chipScroll: {
    flexDirection: 'row',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mint,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    marginRight: spacing.sm,
  },
  chipText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  chipClose: {
    marginLeft: spacing.sm,
    padding: spacing.xs,
  },
  searchContainer: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    marginLeft: spacing.sm,
    fontSize: typography.base,
    color: colors.dark,
  },
  instructionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  instructions: {
    fontSize: typography.sm,
    color: colors.sage,
    marginLeft: spacing.sm,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing.xxl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: typography.base,
    color: colors.sage,
  },
  emptyText: {
    fontSize: typography.base,
    color: colors.textMuted,
    textAlign: 'center',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: 100,
  },
  cityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cityItemSelected: {
    borderColor: colors.mint,
    backgroundColor: colors.mintLight,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    marginRight: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: colors.mint,
    borderColor: colors.mint,
  },
  cityInfo: {
    flex: 1,
  },
  cityName: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  cityScore: {
    fontSize: typography.sm,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  compareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
  },
  compareButtonDisabled: {
    backgroundColor: colors.border,
  },
  compareButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginLeft: spacing.sm,
  },
  compareButtonTextDisabled: {
    color: colors.textMuted,
  },
});

export default CompareSelectScreen;
