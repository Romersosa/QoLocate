import React, {useEffect, useState, useMemo, useCallback} from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  StatusBar,
  TextInput,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import {HomeStackParamList, CityWithQoL} from '../../types';
import {useCityStore, useAuthStore, useSubscriptionStore} from '../../store';
import UserAvatar from '../../components/common/UserAvatar';
import {cityService} from '../../services/cityService';
import CityCard from '../../components/common/CityCard';
import {SkeletonCityCard} from '../../components/common/Skeleton';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, borderRadius, typography} from '../../theme';
import {getFirstName} from '../../utils/displayName';

// Domain-specific filter configurations
interface FilterOption {
  label: string;
  value: string;
}

interface DomainFilterConfig {
  key: string;
  label: string;
  type: 'slider' | 'chips';
  icon: string;
  options?: FilterOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  formatValue?: (value: number) => string;
}

const DOMAIN_FILTERS: Record<string, DomainFilterConfig[]> = {
  housing: [
    {
      key: 'budget',
      label: 'Monthly Budget',
      type: 'slider',
      icon: 'cash',
      min: 5000,
      max: 100000,
      step: 5000,
      unit: 'PHP',
      formatValue: (v) => `₱${(v / 1000).toFixed(0)}K`,
    },
    {
      key: 'propertyType',
      label: 'Preference',
      type: 'chips',
      icon: 'home-variant',
      options: [
        {label: 'Rent', value: 'rent'},
        {label: 'Buy', value: 'buy'},
        {label: 'Any', value: 'any'},
      ],
    },
  ],
  income: [
    {
      key: 'salaryRange',
      label: 'Expected Salary',
      type: 'slider',
      icon: 'currency-php',
      min: 15000,
      max: 200000,
      step: 5000,
      unit: 'PHP',
      formatValue: (v) => `₱${(v / 1000).toFixed(0)}K`,
    },
    {
      key: 'jobType',
      label: 'Industry',
      type: 'chips',
      icon: 'briefcase',
      options: [
        {label: 'Tech', value: 'tech'},
        {label: 'BPO', value: 'bpo'},
        {label: 'Finance', value: 'finance'},
        {label: 'Any', value: 'any'},
      ],
    },
  ],
  health: [
    {
      key: 'hospitalDistance',
      label: 'Hospital Proximity',
      type: 'slider',
      icon: 'hospital-building',
      min: 1,
      max: 10,
      step: 1,
      unit: 'km',
      formatValue: (v) => `Within ${v}km`,
    },
    {
      key: 'healthNeeds',
      label: 'Priority',
      type: 'chips',
      icon: 'heart-pulse',
      options: [
        {label: 'Emergency', value: 'emergency'},
        {label: 'Clinics', value: 'clinics'},
        {label: 'Specialists', value: 'specialists'},
        {label: 'Any', value: 'any'},
      ],
    },
  ],
  urban_development: [
    {
      key: 'commuteTime',
      label: 'Max Commute Time',
      type: 'slider',
      icon: 'clock-outline',
      min: 15,
      max: 120,
      step: 15,
      unit: 'min',
      formatValue: (v) => `${v} mins`,
    },
    {
      key: 'transport',
      label: 'Transport Mode',
      type: 'chips',
      icon: 'bus',
      options: [
        {label: 'MRT/LRT', value: 'train'},
        {label: 'Bus', value: 'bus'},
        {label: 'Car', value: 'car'},
        {label: 'Any', value: 'any'},
      ],
    },
  ],
  education: [
    {
      key: 'schoolLevel',
      label: 'School Level',
      type: 'chips',
      icon: 'school',
      options: [
        {label: 'Elementary', value: 'elementary'},
        {label: 'High School', value: 'highschool'},
        {label: 'College', value: 'college'},
        {label: 'Any', value: 'any'},
      ],
    },
    {
      key: 'schoolType',
      label: 'School Type',
      type: 'chips',
      icon: 'book-education',
      options: [
        {label: 'Public', value: 'public'},
        {label: 'Private', value: 'private'},
        {label: 'Any', value: 'any'},
      ],
    },
  ],
  environment: [
    {
      key: 'greenSpace',
      label: 'Green Space Importance',
      type: 'slider',
      icon: 'tree',
      min: 1,
      max: 5,
      step: 1,
      unit: '',
      formatValue: (v) => ['Low', 'Medium-Low', 'Medium', 'High', 'Very High'][v - 1],
    },
    {
      key: 'envPriority',
      label: 'Priority',
      type: 'chips',
      icon: 'leaf',
      options: [
        {label: 'Air Quality', value: 'air'},
        {label: 'Parks', value: 'parks'},
        {label: 'Low Noise', value: 'noise'},
        {label: 'Any', value: 'any'},
      ],
    },
  ],
  cost_of_living: [
    {
      key: 'monthlyBudget',
      label: 'Monthly Budget',
      type: 'slider',
      icon: 'wallet',
      min: 20000,
      max: 150000,
      step: 10000,
      unit: 'PHP',
      formatValue: (v) => `₱${(v / 1000).toFixed(0)}K`,
    },
    {
      key: 'lifestyle',
      label: 'Lifestyle',
      type: 'chips',
      icon: 'account-heart',
      options: [
        {label: 'Budget', value: 'budget'},
        {label: 'Moderate', value: 'moderate'},
        {label: 'Comfortable', value: 'comfortable'},
        {label: 'Any', value: 'any'},
      ],
    },
  ],
};

const CITIES_PER_PAGE = 5;

// Loading Skeletons Component (uses shared SkeletonCityCard)
const LoadingSkeletons: React.FC<{count?: number}> = ({count = 5}) => {
  return (
    <View style={{paddingHorizontal: spacing.lg}}>
      {Array.from({length: count}).map((_, index) => (
        <SkeletonCityCard key={index} delay={index * 100} />
      ))}
    </View>
  );
};

type HomeScreenNavigationProp = NativeStackNavigationProp<
  HomeStackParamList,
  'HomeScreen'
>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

const HomeScreen: React.FC<Props> = ({navigation}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState<string>('overall');
  const [showFilters, setShowFilters] = useState(false);

  // Separate draft and applied filter values
  const [draftFilterValues, setDraftFilterValues] = useState<Record<string, any>>({});
  const [appliedFilterValues, setAppliedFilterValues] = useState<Record<string, any>>({});

  // Lazy loading state
  const [visibleCount, setVisibleCount] = useState(CITIES_PER_PAGE);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isApplyingFilters, setIsApplyingFilters] = useState(false);

  const {citiesWithQoL, isLoading, setCitiesWithQoL, setLoading, setError} =
    useCityStore();
  const {user, pendingCityId, setPendingCityId, matchedCityId, matchedCityName} = useAuthStore();

  useEffect(() => {
    loadCities();
  }, []);

  // Navigate to city detail if coming from onboarding results
  useEffect(() => {
    if (pendingCityId) {
      const cityId = pendingCityId;
      setPendingCityId(null);
      navigation.navigate('CityDetail', {cityId});
    }
  }, [pendingCityId]);

  const loadCities = async () => {
    setLoading(true);
    try {
      const cities = await cityService.getCitiesWithQoL();
      setCitiesWithQoL(cities);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setVisibleCount(CITIES_PER_PAGE);
    await loadCities();
    setRefreshing(false);
  };

  // Apply domain-specific filters to cities (uses appliedFilterValues)
  const filteredCities = useMemo(() => {
    let cities = citiesWithQoL.filter(city =>
      city.name.toLowerCase().includes(searchQuery.toLowerCase()),
    );

    // Apply domain-specific filtering based on APPLIED filter values
    if (selectedDomain !== 'overall' && Object.keys(appliedFilterValues).length > 0) {
      const domainKey = `${selectedDomain}Score` as keyof typeof cities[0]['qolIndex'];

      cities = cities.filter(city => {
        const domainScore = city.qolIndex[domainKey] as number;

        switch (selectedDomain) {
          case 'housing': {
            const budget = appliedFilterValues.budget || 5000;
            const minScore = budget >= 50000 ? 50 : budget >= 30000 ? 60 : 70;
            return domainScore >= minScore;
          }

          case 'income': {
            const salary = appliedFilterValues.salaryRange || 15000;
            const minScore = salary >= 100000 ? 75 : salary >= 50000 ? 65 : 55;
            return domainScore >= minScore;
          }

          case 'health': {
            const distance = appliedFilterValues.hospitalDistance || 10;
            const minScore = distance <= 3 ? 75 : distance <= 5 ? 65 : 50;
            return domainScore >= minScore;
          }

          case 'urban_development': {
            const commute = appliedFilterValues.commuteTime || 120;
            const minScore = commute <= 30 ? 75 : commute <= 60 ? 65 : 50;
            return domainScore >= minScore;
          }

          case 'education': {
            const schoolType = appliedFilterValues.schoolType;
            const schoolLevel = appliedFilterValues.schoolLevel;
            let minScore = 50;
            if (schoolType === 'private') minScore = Math.max(minScore, 70);
            if (schoolLevel === 'college') minScore = Math.max(minScore, 70);
            if (schoolLevel === 'highschool') minScore = Math.max(minScore, 60);
            return domainScore >= minScore;
          }

          case 'environment': {
            const greenSpace = appliedFilterValues.greenSpace || 1;
            const minScore = greenSpace >= 4 ? 75 : greenSpace >= 3 ? 65 : 50;
            return domainScore >= minScore;
          }

          case 'cost_of_living': {
            const budget = appliedFilterValues.monthlyBudget || 150000;
            const lifestyle = appliedFilterValues.lifestyle;
            let minScore = 50;
            if (budget <= 40000 || lifestyle === 'budget') minScore = 75;
            else if (budget <= 80000 || lifestyle === 'moderate') minScore = 65;
            return domainScore >= minScore;
          }

          default:
            return true;
        }
      });
    }

    // Sort cities
    const domainKeyMap: Record<string, keyof typeof cities[0]['qolIndex']> = {
      overall: 'overallScore',
      housing: 'housingScore',
      income: 'incomeScore',
      health: 'healthScore',
      urban_development: 'urbanDevScore',
      education: 'educationScore',
      environment: 'environmentScore',
      cost_of_living: 'costLivingScore',
    };
    return cities.sort((a, b) => {
      const key = domainKeyMap[selectedDomain] ?? 'overallScore';
      return (b.qolIndex[key] as number) - (a.qolIndex[key] as number);
    });
  }, [citiesWithQoL, searchQuery, selectedDomain, appliedFilterValues]);

  // Get visible cities for lazy loading
  const visibleCities = useMemo(() => {
    return filteredCities.slice(0, visibleCount);
  }, [filteredCities, visibleCount]);

  const hasMoreCities = visibleCount < filteredCities.length;

  const handleCityPress = (city: CityWithQoL) => {
    navigation.navigate('CityDetail', {cityId: city.id});
  };

  const firstName = getFirstName(user);
  const isPremium = useSubscriptionStore(state => state.status?.isPremium ?? false);

  // Get current domain filters
  const currentFilters = useMemo(() => {
    return DOMAIN_FILTERS[selectedDomain] || [];
  }, [selectedDomain]);

  // Handle draft filter value change
  const handleFilterChange = (filterKey: string, value: any) => {
    setDraftFilterValues(prev => ({
      ...prev,
      [filterKey]: value,
    }));
  };

  // Save filters - apply draft values
  const handleSaveFilters = useCallback(() => {
    setIsApplyingFilters(true);
    setShowFilters(false);

    // Simulate loading delay for visual feedback
    setTimeout(() => {
      setAppliedFilterValues({...draftFilterValues});
      setVisibleCount(CITIES_PER_PAGE);
      setIsApplyingFilters(false);
    }, 800);
  }, [draftFilterValues]);

  // Reset filters
  const handleResetFilters = useCallback(() => {
    setDraftFilterValues({});
    setAppliedFilterValues({});
    setVisibleCount(CITIES_PER_PAGE);
  }, []);

  // Check if draft has unsaved changes
  const hasUnsavedChanges = useMemo(() => {
    return JSON.stringify(draftFilterValues) !== JSON.stringify(appliedFilterValues);
  }, [draftFilterValues, appliedFilterValues]);

  // Reset filters when domain changes
  useEffect(() => {
    setDraftFilterValues({});
    setAppliedFilterValues({});
    setShowFilters(false);
    setVisibleCount(CITIES_PER_PAGE);
  }, [selectedDomain]);

  // Handle scroll for lazy loading
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const {layoutMeasurement, contentOffset, contentSize} = event.nativeEvent;
    const paddingToBottom = 100;
    const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;

    if (isCloseToBottom && hasMoreCities && !isLoadingMore) {
      loadMoreCities();
    }
  }, [hasMoreCities, isLoadingMore]);

  // Load more cities
  const loadMoreCities = useCallback(() => {
    if (isLoadingMore || !hasMoreCities) return;

    setIsLoadingMore(true);
    // Simulate network delay for realistic lazy loading
    setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + CITIES_PER_PAGE, filteredCities.length));
      setIsLoadingMore(false);
    }, 800);
  }, [isLoadingMore, hasMoreCities, filteredCities.length]);

  // Render filter component
  const renderDomainFilters = () => {
    if (selectedDomain === 'overall' || currentFilters.length === 0) {
      return null;
    }

    return (
      <View style={styles.filtersSection}>
        <TouchableOpacity
          style={styles.filterToggle}
          onPress={() => setShowFilters(!showFilters)}>
          <View style={styles.filterToggleLeft}>
            <MaterialCommunityIcons
              name="filter-variant"
              size={20}
              color={colors.sage}
            />
            <Text style={styles.filterToggleText}>
              {showFilters ? 'Hide Filters' : 'Show Filters'}
            </Text>
            {Object.keys(appliedFilterValues).length > 0 && (
              <View style={styles.activeFilterDot} />
            )}
          </View>
          <MaterialCommunityIcons
            name={showFilters ? 'chevron-up' : 'chevron-down'}
            size={24}
            color={colors.sage}
          />
        </TouchableOpacity>

        {showFilters && (
          <View style={styles.filtersContainer}>
            {currentFilters.map((filter) => (
              <View key={filter.key} style={styles.filterItem}>
                <View style={styles.filterHeader}>
                  <MaterialCommunityIcons
                    name={filter.icon as any}
                    size={18}
                    color={colors.sage}
                  />
                  <Text style={styles.filterLabel}>{filter.label}</Text>
                </View>

                {filter.type === 'slider' && filter.min !== undefined && filter.max !== undefined && (
                  <View style={styles.sliderContainer}>
                    <Slider
                      style={styles.slider}
                      minimumValue={filter.min}
                      maximumValue={filter.max}
                      step={filter.step || 1}
                      value={draftFilterValues[filter.key] || filter.min}
                      onValueChange={(value) => handleFilterChange(filter.key, value)}
                      minimumTrackTintColor={colors.sage}
                      maximumTrackTintColor={colors.border}
                      thumbTintColor={colors.sage}
                    />
                    <Text style={styles.sliderValue}>
                      {filter.formatValue
                        ? filter.formatValue(draftFilterValues[filter.key] || filter.min)
                        : `${draftFilterValues[filter.key] || filter.min} ${filter.unit || ''}`}
                    </Text>
                  </View>
                )}

                {filter.type === 'chips' && filter.options && (
                  <View style={styles.chipsContainer}>
                    {filter.options.map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.chipOption,
                          draftFilterValues[filter.key] === option.value && styles.chipOptionActive,
                        ]}
                        onPress={() => handleFilterChange(filter.key, option.value)}>
                        <Text
                          style={[
                            styles.chipOptionText,
                            draftFilterValues[filter.key] === option.value && styles.chipOptionTextActive,
                          ]}>
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            ))}

            {/* Filter Action Buttons */}
            <View style={styles.filterActions}>
              <TouchableOpacity
                style={styles.resetFilterButton}
                onPress={handleResetFilters}>
                <Text style={styles.resetFilterButtonText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.saveFilterButton,
                  !hasUnsavedChanges && styles.saveFilterButtonDisabled,
                ]}
                onPress={handleSaveFilters}
                disabled={!hasUnsavedChanges}>
                <MaterialCommunityIcons
                  name="check"
                  size={18}
                  color={hasUnsavedChanges ? colors.white : colors.textMuted}
                />
                <Text
                  style={[
                    styles.saveFilterButtonText,
                    !hasUnsavedChanges && styles.saveFilterButtonTextDisabled,
                  ]}>
                  Apply Filters
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.sage}
          />
        }>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {firstName}</Text>
            <Text style={styles.subtitle}>Discover your ideal city</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.getParent()?.navigate('Profile')}
            activeOpacity={0.8}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
            accessibilityRole="button"
            accessibilityLabel="Open your profile">
            <UserAvatar initial={firstName.charAt(0)} size={48} isPremium={isPremium} />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <MaterialCommunityIcons
              name="magnify"
              size={22}
              color={colors.sage}
            />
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

        {/* Your Match Banner */}
        {matchedCityId && matchedCityName && (
          <TouchableOpacity
            style={styles.matchBanner}
            onPress={() => navigation.navigate('CityDetail', {cityId: matchedCityId})}
            activeOpacity={0.85}>
            <View style={styles.matchBannerIcon}>
              <MaterialCommunityIcons name="trophy" size={22} color={colors.dark} />
            </View>
            <View style={styles.matchBannerText}>
              <Text style={styles.matchBannerTitle}>Your Match: {matchedCityName}</Text>
              <Text style={styles.matchBannerSub}>Best city based on your profile</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.sage} />
          </TouchableOpacity>
        )}

        {/* Domain Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContainer}>
          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedDomain === 'overall' && styles.filterChipActive,
            ]}
            onPress={() => setSelectedDomain('overall')}>
            <Text
              style={[
                styles.filterChipText,
                selectedDomain === 'overall' && styles.filterChipTextActive,
              ]}>
              Overall
            </Text>
          </TouchableOpacity>
          {QOL_DOMAINS.map(domain => (
            <TouchableOpacity
              key={domain.key}
              style={[
                styles.filterChip,
                selectedDomain === domain.key && styles.filterChipActive,
              ]}
              onPress={() => setSelectedDomain(domain.key)}>
              <Text
                style={[
                  styles.filterChipText,
                  selectedDomain === domain.key && styles.filterChipTextActive,
                ]}>
                {domain.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Dynamic Domain Filters */}
        {renderDomainFilters()}

        {/* Metro Manila Insights Banner */}
        <TouchableOpacity
          style={styles.insightsBanner}
          onPress={() => navigation.navigate('CityInsights')}
          activeOpacity={0.85}>
          <View style={styles.insightsBannerLeft}>
            <MaterialCommunityIcons name="chart-bar" size={22} color={colors.dark} />
            <View style={styles.insightsBannerText}>
              <Text style={styles.insightsBannerTitle}>Metro Manila Insights</Text>
              <Text style={styles.insightsBannerSub}>Domain averages, champions & gaps</Text>
            </View>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.sage} />
        </TouchableOpacity>

        {/* Section Header */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>Top Cities</Text>
            {selectedDomain !== 'overall' && Object.keys(appliedFilterValues).length > 0 && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{filteredCities.length} matches</Text>
              </View>
            )}
          </View>
          <Text style={styles.sectionSubtitle}>
            Ranked by{' '}
            {selectedDomain === 'overall'
              ? 'Overall Score'
              : QOL_DOMAINS.find(d => d.key === selectedDomain)?.label}
          </Text>
        </View>

        {/* Cities List with Lazy Loading */}
        {isLoading || isApplyingFilters ? (
          <LoadingSkeletons count={5} />
        ) : filteredCities.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="city-variant-outline"
              size={64}
              color={colors.border}
            />
            <Text style={styles.emptyTitle}>No cities match your filters</Text>
            <Text style={styles.emptySubtitle}>
              Try adjusting your filter criteria to see more results
            </Text>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={handleResetFilters}>
              <Text style={styles.resetButtonText}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.citiesList}>
            {visibleCities.map((city, index) => (
              <CityCard
                key={city.id}
                city={city}
                rank={index + 1}
                onPress={() => handleCityPress(city)}
                selectedDomain={selectedDomain}
              />
            ))}

            {/* Loading More Indicator */}
            {isLoadingMore && (
              <View style={styles.loadingMoreContainer}>
                <SkeletonCityCard delay={0} />
                <SkeletonCityCard delay={100} />
              </View>
            )}

            {/* Load More Button (fallback) */}
            {hasMoreCities && !isLoadingMore && (
              <TouchableOpacity
                style={styles.loadMoreButton}
                onPress={loadMoreCities}>
                <Text style={styles.loadMoreButtonText}>
                  Load More ({filteredCities.length - visibleCount} remaining)
                </Text>
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={20}
                  color={colors.sage}
                />
              </TouchableOpacity>
            )}

            {/* End of List */}
            {!hasMoreCities && visibleCities.length > 0 && (
              <View style={styles.endOfListContainer}>
                <Text style={styles.endOfListText}>
                  Showing all {filteredCities.length} cities
                </Text>
              </View>
            )}
          </View>
        )}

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
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  greeting: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  subtitle: {
    fontSize: typography.base,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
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
  filterContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  filterChipActive: {
    backgroundColor: colors.dark,
    borderColor: colors.dark,
  },
  filterChipText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  matchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintLight,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.mint,
  },
  matchBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.mint,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  matchBannerText: {
    flex: 1,
    gap: 2,
  },
  matchBannerTitle: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  matchBannerSub: {
    fontSize: typography.xs,
    color: colors.sage,
  },
  insightsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.mint,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  insightsBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  insightsBannerText: {gap: 2},
  insightsBannerTitle: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  insightsBannerSub: {
    fontSize: typography.xs,
    color: colors.sageDark,
  },
  sectionHeader: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  filterBadge: {
    backgroundColor: colors.mint,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  filterBadgeText: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  sectionSubtitle: {
    fontSize: typography.sm,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  citiesList: {
    paddingHorizontal: spacing.lg,
  },
  emptyContainer: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  emptyTitle: {
    marginTop: spacing.md,
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  emptySubtitle: {
    marginTop: spacing.xs,
    fontSize: typography.sm,
    color: colors.sage,
    textAlign: 'center',
  },
  resetButton: {
    marginTop: spacing.lg,
    backgroundColor: colors.sage,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
  },
  resetButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.white,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
  filtersSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  filterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  filterToggleText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  activeFilterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.sage,
  },
  filtersContainer: {
    backgroundColor: colors.white,
    marginTop: spacing.sm,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterItem: {
    marginBottom: spacing.md,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  filterLabel: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  sliderContainer: {
    paddingHorizontal: spacing.xs,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  sliderValue: {
    fontSize: typography.sm,
    color: colors.sage,
    textAlign: 'center',
    marginTop: -spacing.xs,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chipOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOptionActive: {
    backgroundColor: colors.sage,
    borderColor: colors.sage,
  },
  chipOptionText: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    color: colors.textMuted,
  },
  chipOptionTextActive: {
    color: colors.white,
  },
  filterActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  resetFilterButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetFilterButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.sage,
  },
  saveFilterButton: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  saveFilterButtonDisabled: {
    backgroundColor: colors.border,
  },
  saveFilterButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.white,
  },
  saveFilterButtonTextDisabled: {
    color: colors.textMuted,
  },
  loadingMoreContainer: {
    paddingTop: spacing.sm,
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    marginVertical: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  loadMoreButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  endOfListContainer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  endOfListText: {
    fontSize: typography.xs,
    color: colors.textMuted,
  },
});

export default HomeScreen;
