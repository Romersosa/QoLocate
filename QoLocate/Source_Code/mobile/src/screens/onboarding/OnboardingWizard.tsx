import React, {useState, useCallback, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  Alert,
  TextInput,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {
  COMMUTE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  HOUSING_OPTIONS,
  METRO_MANILA_CITIES,
  WORKPLACE_OPTIONS,
  QOL_DOMAINS,
} from '../../constants';
import {useAuthStore} from '../../store';
import {QoLDomain, CityWithQoL} from '../../types';
import {aiService} from '../../services/aiService';
import {authService} from '../../services/authService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import WelcomeIntro from './WelcomeIntro';
import {
  BudgetStatusChip,
  HouseholdBudgetCard,
  MatchReasonsList,
  NoCityFitsBanner,
} from '../../components/common/HouseholdBudgetCard';

/** Per-account, so a second account on the same phone still gets the intro. */
const introSeenKey = (userId: string) => `qolocate.introSeen.${userId}`;

const TOTAL_STEPS = 8;

/** Lowest income the budget estimate accepts; below this it is almost surely a typo. */
const MIN_INCOME = 1000;
const INCOME_QUICK_PICKS = [15000, 25000, 40000, 60000, 100000];

const STEP_CONFIG = [
  {
    title: 'Household Income',
    subtitle: 'What is the estimated total monthly income of your household?',
    icon: 'cash',
  },
  {
    title: 'Household Size',
    subtitle: 'How many people live in your household?',
    icon: 'account-group',
  },
  {
    title: 'Housing Situation',
    subtitle: 'Do you rent, own a home, or live with family right now?',
    icon: 'home-outline',
  },
  {
    title: 'Workplace',
    subtitle: 'Where do you work or plan to work?',
    icon: 'briefcase',
  },
  {
    title: 'Commute Tolerance',
    subtitle: 'How long are you willing to commute to work?',
    icon: 'clock-outline',
  },
  {
    title: 'Family & Kids',
    subtitle: 'Do you have school-age children (ages 5-18)?',
    icon: 'school',
  },
  {
    title: 'Relationship Status',
    subtitle: 'Are you single or in a relationship?',
    icon: 'heart-outline',
  },
  {
    title: 'QoL Priorities',
    subtitle: 'Select the quality of life domains that matter most to you. You can choose multiple domains.',
    icon: 'star-outline',
  },
];

type Phase = 'wizard' | 'loading' | 'results';
type ResultView = 'chart' | 'explanation';

const OnboardingWizard: React.FC = () => {
  const {saveOnboardingProfile, setPreferences, preferences, user} = useAuthStore();
  // The welcome slides show once per account, before the first profile question.
  const [introState, setIntroState] = useState<'checking' | 'show' | 'done'>('checking');
  // Set when the wizard's first step sends the user back into the intro, so
  // it reopens on the last slide instead of restarting from the first.
  const [introReopenAtEnd, setIntroReopenAtEnd] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [phase, setPhase] = useState<Phase>('wizard');

  // Results state
  const [resultCities, setResultCities] = useState<CityWithQoL[]>([]);
  const [resultReasoning, setResultReasoning] = useState('');
  const [resultView, setResultView] = useState<ResultView>('chart');
  const [expandedRunner, setExpandedRunner] = useState<string | null>(null);

  // Step state
  const [monthlyIncome, setMonthlyIncome] = useState<number | null>(null);
  const [incomeText, setIncomeText] = useState('');
  const incomeValid = monthlyIncome !== null && monthlyIncome >= MIN_INCOME;
  const handleIncomeText = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (!digits) {
      setIncomeText('');
      setMonthlyIncome(null);
      return;
    }
    const value = Number(digits);
    setIncomeText(value.toLocaleString('en-PH'));
    setMonthlyIncome(value);
  };
  const [householdSize, setHouseholdSize] = useState(1);
  const [workplaceCity, setWorkplaceCity] = useState<string | null>(null);
  const [commuteTolerance, setCommuteTolerance] = useState<string | null>(null);
  const [hasChildren, setHasChildren] = useState<boolean | null>(null);
  const [schoolAgeChildren, setSchoolAgeChildren] = useState(0);
  const [relationshipStatus, setRelationshipStatus] = useState<string | null>(null);
  const [housingStatus, setHousingStatus] = useState<string | null>(null);
  const [homeCity, setHomeCity] = useState<string | null>(null);
  const [amortization, setAmortization] = useState<number | null>(null);
  const [amortizationText, setAmortizationText] = useState('');
  const handleAmortizationText = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (!digits) {
      setAmortizationText('');
      setAmortization(null);
      return;
    }
    const value = Number(digits);
    setAmortizationText(value.toLocaleString('en-PH'));
    setAmortization(value);
  };
  const ownsHome = housingStatus !== null && housingStatus !== 'renting';
  const housingValid =
    housingStatus === 'renting' ||
    (ownsHome && homeCity !== null &&
      (housingStatus !== 'mortgage' || (amortization !== null && amortization > 0)));
  const [selectedDomains, setSelectedDomains] = useState<QoLDomain[]>([]);

  useEffect(() => {
    if (!user?.id) {
      setIntroState('show');
      return;
    }
    AsyncStorage.getItem(introSeenKey(user.id))
      .then(seen => setIntroState(seen ? 'done' : 'show'))
      .catch(() => setIntroState('show'));
  }, [user?.id]);

  const finishIntro = () => {
    setIntroState('done');
    if (user?.id) {
      AsyncStorage.setItem(introSeenKey(user.id), '1').catch(() => {});
    }
  };

  const isStepValid = useCallback(() => {
    switch (currentStep) {
      case 0: return incomeValid;
      case 1: return householdSize >= 1;
      case 2: return housingValid;
      case 3: return workplaceCity !== null;
      case 4: return commuteTolerance !== null;
      case 5: return hasChildren !== null;
      case 6: return relationshipStatus !== null;
      case 7: return selectedDomains.length > 0;
      default: return false;
    }
  }, [currentStep, incomeValid, householdSize, housingValid, workplaceCity, commuteTolerance, hasChildren, relationshipStatus, selectedDomains]);

  const housingData = {
    housingStatus: housingStatus ?? undefined,
    homeCity: ownsHome ? homeCity ?? undefined : undefined,
    monthlyAmortization: housingStatus === 'mortgage' ? amortization ?? undefined : 0,
  };

  const profileData = {
    monthlyIncome: monthlyIncome ?? undefined,
    householdSize,
    workplaceCity: workplaceCity ?? undefined,
    commuteTolerance: commuteTolerance ?? undefined,
    schoolAgeChildren: hasChildren ? schoolAgeChildren : 0,
    relationshipStatus: relationshipStatus ?? undefined,
    ...housingData,
    selectedDomains,
  };

  const handleNext = async () => {
    if (currentStep < TOTAL_STEPS - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      // Final step — save profile, then fetch recommendations
      setIsSaving(true);
      setPhase('loading');
      try {
        // Save profile WITHOUT marking onboarding complete yet
        // so the navigator doesn't unmount us before we show results
        await authService.updatePreferences({
          ...profileData,
          onboardingCompleted: false,
        });

        // Fetch personalized recommendations
        const result = await aiService.getRecommendations({
          selectedDomains,
          householdSize,
          monthlyIncome: monthlyIncome ?? undefined,
          workplaceCity: workplaceCity ?? undefined,
          commuteTolerance: commuteTolerance ?? undefined,
          schoolAgeChildren: hasChildren ? schoolAgeChildren : 0,
          relationshipStatus: relationshipStatus ?? undefined,
          ...housingData,
        });
        const top3 = result.cities.slice(0, 3);
        setResultCities(top3);
        setResultReasoning(result.reasoning);
        setResultView('chart');
        // Store matched city for Home/Map screens
        if (top3.length > 0) {
          useAuthStore.getState().setMatchedCity(top3[0].id, top3[0].name);
        }
        setPhase('results');
      } catch (err: any) {
        Alert.alert('Error', err?.message || 'Failed to save profile');
        setPhase('wizard');
        setIsSaving(false);
      }
    }
  };

  const completeOnboarding = async (cityId?: string) => {
    try {
      if (cityId) {
        useAuthStore.getState().setPendingCityId(cityId);
      }
      // Now mark onboarding complete — this triggers RootNavigator to switch to Main
      await saveOnboardingProfile(profileData);
    } catch {
      // If this fails, force it locally
      if (preferences) {
        setPreferences({...preferences, onboardingCompleted: true});
      }
    }
  };

  const handleViewCity = () => {
    completeOnboarding(resultCities[0]?.id);
  };

  const handleExploreApp = () => {
    completeOnboarding();
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    } else {
      setIntroReopenAtEnd(true);
      setIntroState('show');
    }
  };

  const toggleDomain = (domain: QoLDomain) => {
    setSelectedDomains(prev =>
      prev.includes(domain)
        ? prev.filter(d => d !== domain)
        : [...prev, domain],
    );
  };

  // --- Step renderers ---

  const renderIncomeStep = () => (
    <View style={styles.optionsContainer}>
      <Text style={styles.incomeHelp}>
        Add up the monthly take-home income of everyone in your household who
        earns. An estimate is fine.
      </Text>
      <View style={styles.incomeInputRow}>
        <Text style={styles.incomePeso}>₱</Text>
        <TextInput
          style={styles.incomeInput}
          value={incomeText}
          onChangeText={handleIncomeText}
          placeholder="e.g. 15,000"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          maxLength={9}
          returnKeyType="done"
        />
        <Text style={styles.incomeSuffix}>/ month</Text>
      </View>
      {incomeText.length > 0 && !incomeValid && (
        <Text style={styles.incomeError}>Enter at least ₱{MIN_INCOME.toLocaleString('en-PH')}.</Text>
      )}
      <View style={styles.incomeQuickRow}>
        {INCOME_QUICK_PICKS.map(v => (
          <TouchableOpacity
            key={v}
            style={[styles.incomeQuick, monthlyIncome === v && styles.incomeQuickSelected]}
            onPress={() => handleIncomeText(String(v))}>
            <Text style={[styles.incomeQuickText, monthlyIncome === v && styles.incomeQuickTextSelected]}>
              ₱{(v / 1000).toFixed(0)}k
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderHouseholdStep = () => (
    <View style={styles.counterContainer}>
      <TouchableOpacity
        style={[styles.counterButton, householdSize <= 1 && styles.counterButtonDisabled]}
        onPress={() => setHouseholdSize(prev => Math.max(1, prev - 1))}
        disabled={householdSize <= 1}>
        <Icon name="minus" size={28} color={householdSize <= 1 ? colors.sageLight : colors.dark} />
      </TouchableOpacity>
      <View style={styles.counterValue}>
        <Text style={styles.counterNumber}>{householdSize}</Text>
        <Text style={styles.counterLabel}>{householdSize === 1 ? 'person' : 'people'}</Text>
      </View>
      <TouchableOpacity
        style={[styles.counterButton, householdSize >= 10 && styles.counterButtonDisabled]}
        onPress={() => setHouseholdSize(prev => Math.min(10, prev + 1))}
        disabled={householdSize >= 10}>
        <Icon name="plus" size={28} color={householdSize >= 10 ? colors.sageLight : colors.dark} />
      </TouchableOpacity>
    </View>
  );

  const renderHousingStep = () => (
    <ScrollView style={styles.scrollOptions} showsVerticalScrollIndicator={false}>
      {HOUSING_OPTIONS.map(option => (
        <TouchableOpacity
          key={option.value}
          style={[styles.optionCard, housingStatus === option.value && styles.optionCardSelected]}
          onPress={() => setHousingStatus(option.value)}>
          <View style={styles.optionContent}>
            <Text style={[styles.optionLabel, housingStatus === option.value && styles.optionLabelSelected]}>
              {option.label}
            </Text>
            <Text style={styles.optionDescription}>{option.description}</Text>
          </View>
          {housingStatus === option.value && (
            <Icon name="check-circle" size={22} color={colors.dark} />
          )}
        </TouchableOpacity>
      ))}

      {housingStatus === 'mortgage' && (
        <View style={styles.housingFollowUp}>
          <Text style={styles.incomeHelp}>Monthly amortization (you keep paying it after you move)</Text>
          <View style={styles.incomeInputRow}>
            <Text style={styles.incomePeso}>₱</Text>
            <TextInput
              style={styles.incomeInput}
              value={amortizationText}
              onChangeText={handleAmortizationText}
              placeholder="e.g. 8,000"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={9}
              returnKeyType="done"
            />
            <Text style={styles.incomeSuffix}>/ month</Text>
          </View>
        </View>
      )}

      {ownsHome && (
        <View style={styles.housingFollowUp}>
          <Text style={styles.incomeHelp}>
            Which city is that home in? We will leave it out and suggest a city to move to.
          </Text>
          {METRO_MANILA_CITIES.map(city => (
            <TouchableOpacity
              key={city}
              style={[styles.optionCard, homeCity === city && styles.optionCardSelected]}
              onPress={() => setHomeCity(city)}>
              <Text style={[styles.optionLabel, homeCity === city && styles.optionLabelSelected]}>
                {city}
              </Text>
              {homeCity === city && <Icon name="check-circle" size={22} color={colors.dark} />}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );

  const renderWorkplaceStep = () => (
    <ScrollView style={styles.scrollOptions} showsVerticalScrollIndicator={false}>
      {WORKPLACE_OPTIONS.map(city => (
        <TouchableOpacity
          key={city}
          style={[styles.optionCard, workplaceCity === city && styles.optionCardSelected]}
          onPress={() => setWorkplaceCity(city)}>
          <Text style={[styles.optionLabel, workplaceCity === city && styles.optionLabelSelected]}>
            {city}
          </Text>
          {workplaceCity === city && (
            <Icon name="check-circle" size={22} color={colors.dark} />
          )}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const renderCommuteStep = () => (
    <View style={styles.optionsContainer}>
      {COMMUTE_OPTIONS.map(option => (
        <TouchableOpacity
          key={option.value}
          style={[styles.optionCard, commuteTolerance === option.value && styles.optionCardSelected]}
          onPress={() => setCommuteTolerance(option.value)}>
          <Text style={[styles.optionLabel, commuteTolerance === option.value && styles.optionLabelSelected]}>
            {option.label}
          </Text>
          {commuteTolerance === option.value && (
            <Icon name="check-circle" size={22} color={colors.dark} />
          )}
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderChildrenStep = () => (
    <View style={styles.optionsContainer}>
      <View style={styles.yesNoRow}>
        <TouchableOpacity
          style={[styles.yesNoCard, hasChildren === true && styles.optionCardSelected]}
          onPress={() => {
            setHasChildren(true);
            if (schoolAgeChildren === 0) setSchoolAgeChildren(1);
          }}>
          <Icon name="check" size={24} color={hasChildren === true ? colors.dark : colors.sage} />
          <Text style={[styles.yesNoLabel, hasChildren === true && styles.optionLabelSelected]}>Yes</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.yesNoCard, hasChildren === false && styles.optionCardSelected]}
          onPress={() => {
            setHasChildren(false);
            setSchoolAgeChildren(0);
          }}>
          <Icon name="close" size={24} color={hasChildren === false ? colors.dark : colors.sage} />
          <Text style={[styles.yesNoLabel, hasChildren === false && styles.optionLabelSelected]}>No</Text>
        </TouchableOpacity>
      </View>
      {hasChildren && (
        <View style={styles.childrenCountSection}>
          <Text style={styles.childrenCountLabel}>How many?</Text>
          <View style={styles.counterContainer}>
            <TouchableOpacity
              style={[styles.counterButton, schoolAgeChildren <= 1 && styles.counterButtonDisabled]}
              onPress={() => setSchoolAgeChildren(prev => Math.max(1, prev - 1))}
              disabled={schoolAgeChildren <= 1}>
              <Icon name="minus" size={24} color={schoolAgeChildren <= 1 ? colors.sageLight : colors.dark} />
            </TouchableOpacity>
            <View style={styles.counterValue}>
              <Text style={styles.counterNumber}>{schoolAgeChildren}</Text>
            </View>
            <TouchableOpacity
              style={[styles.counterButton, schoolAgeChildren >= 10 && styles.counterButtonDisabled]}
              onPress={() => setSchoolAgeChildren(prev => Math.min(10, prev + 1))}
              disabled={schoolAgeChildren >= 10}>
              <Icon name="plus" size={24} color={schoolAgeChildren >= 10 ? colors.sageLight : colors.dark} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );

  const renderRelationshipStep = () => (
    <View style={styles.optionsContainer}>
      {RELATIONSHIP_OPTIONS.map(option => (
        <TouchableOpacity
          key={option.value}
          style={[styles.optionCard, relationshipStatus === option.value && styles.optionCardSelected]}
          onPress={() => setRelationshipStatus(option.value)}>
          <View style={styles.optionContent}>
            <Text style={[styles.optionLabel, relationshipStatus === option.value && styles.optionLabelSelected]}>
              {option.label}
            </Text>
            <Text style={styles.optionDescription}>{option.description}</Text>
          </View>
          {relationshipStatus === option.value && (
            <Icon name="check-circle" size={22} color={colors.dark} />
          )}
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderDomainStep = () => (
    <ScrollView style={styles.scrollOptions} showsVerticalScrollIndicator={false}>
      <View style={styles.multiSelectHint}>
        <Icon name="checkbox-multiple-marked-outline" size={16} color={colors.sage} />
        <Text style={styles.multiSelectHintText}>
          {selectedDomains.length === 0
            ? 'Tap every domain that applies'
            : `${selectedDomains.length} of ${QOL_DOMAINS.length} selected · tap more to add`}
        </Text>
      </View>
      {QOL_DOMAINS.map(domain => {
        const isSelected = selectedDomains.includes(domain.key);
        return (
          <TouchableOpacity
            key={domain.key}
            style={[styles.domainCard, isSelected && styles.optionCardSelected]}
            onPress={() => toggleDomain(domain.key)}>
            <View style={[styles.domainIcon, {backgroundColor: isSelected ? colors.mint : colors.background}]}>
              <Icon name={domain.icon as any} size={22} color={isSelected ? colors.dark : colors.sage} />
            </View>
            <View style={styles.domainText}>
              <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                {domain.label}
              </Text>
              <Text style={styles.optionDescription}>{domain.description}</Text>
            </View>
            <Icon
              name={isSelected ? 'checkbox-marked' : 'checkbox-blank-outline'}
              size={24}
              color={isSelected ? colors.dark : colors.sageLight}
            />
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  const renderStep = () => {
    switch (currentStep) {
      case 0: return renderIncomeStep();
      case 1: return renderHouseholdStep();
      case 2: return renderHousingStep();
      case 3: return renderWorkplaceStep();
      case 4: return renderCommuteStep();
      case 5: return renderChildrenStep();
      case 6: return renderRelationshipStep();
      case 7: return renderDomainStep();
      default: return null;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return colors.scoreExcellent;
    if (score >= 70) return colors.scoreGood;
    if (score >= 60) return colors.scoreAverage;
    if (score >= 50) return colors.scoreBelowAverage;
    return colors.scorePoor;
  };

  // --- Loading screen ---
  if (introState === 'checking') {
    return <View style={styles.container} />;
  }

  if (introState === 'show') {
    return (
      <WelcomeIntro
        onFinish={finishIntro}
        initialIndex={introReopenAtEnd ? Infinity : 0}
      />
    );
  }

  if (phase === 'loading') {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <View style={styles.loadingIcon}>
            <Icon name="map-search-outline" size={48} color={colors.dark} />
          </View>
          <ActivityIndicator size="large" color={colors.sage} style={{marginTop: spacing.lg}} />
          <Text style={styles.loadingTitle}>Finding your best city match...</Text>
          <Text style={styles.loadingSubtitle}>
            We're analyzing Metro Manila cities based on your profile
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // --- Results screen ---
  if (phase === 'results' && resultCities.length > 0) {
    const topCity = resultCities[0];

    const handleBackToWizard = () => {
      setPhase('wizard');
      setIsSaving(false);
    };

    // Chart view: hero card for #1 + comparison strip for #2/#3
    if (resultView === 'chart') {
      const domainScoreMap: Record<string, keyof typeof topCity.qolIndex> = {
        housing: 'housingScore',
        income: 'incomeScore',
        health: 'healthScore',
        urban_development: 'urbanDevScore',
        education: 'educationScore',
        environment: 'environmentScore',
        cost_of_living: 'costLivingScore',
      };

      // Best-scoring domain among the user's selected priorities for #1 city
      let bestDomainKey: QoLDomain | null = null;
      let bestDomainScore = -1;
      for (const key of selectedDomains) {
        const scoreKey = domainScoreMap[key];
        const s = scoreKey ? Number(topCity.qolIndex[scoreKey]) || 0 : 0;
        if (s > bestDomainScore) {
          bestDomainScore = s;
          bestDomainKey = key;
        }
      }
      const bestDomainLabel = bestDomainKey
        ? QOL_DOMAINS.find(d => d.key === bestDomainKey)?.label
        : null;

      const commuteShort = (() => {
        switch (commuteTolerance) {
          case '<30min':
            return '<30m';
          case '30-60min':
            return '30–60m';
          case '60+min':
            return '60m+';
          case 'any':
            return 'Flexible';
          default:
            return null;
        }
      })();

      const formatIncome = (v: number) =>
        v >= 1000 ? `₱${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `₱${v}`;

      const teaser = (() => {
        const parts: string[] = [];
        if (monthlyIncome) parts.push(`${formatIncome(monthlyIncome)} income`);
        if (workplaceCity && workplaceCity !== 'Remote / WFH' && workplaceCity !== 'Outside Metro Manila') {
          parts.push(`${workplaceCity} workplace`);
        }
        if (parts.length === 0) return `Your strongest overall fit in Metro Manila.`;
        if (topCity?.budget?.status === 'over') {
          return `Closest to your ${parts.join(' & ')}, but still over budget.`;
        }
        return `Top fit for your ${parts.join(' & ')}.`;
      })();

      // The shortlist is ranked by match score — the personalized number that
      // weighs only the starred priorities — so that is the number the cards
      // have to lead with. Showing the generic city index here is what made the
      // #1 pick look like it scored lower than #3.
      const matchScoreOf = (city: CityWithQoL) =>
        city.matchScore ?? city.qolIndex.overallScore;
      const hasMatchScores = resultCities.some(c => c.matchScore != null);

      const priorityLabels = selectedDomains
        .map(k => QOL_DOMAINS.find(d => d.key === k)?.label)
        .filter((l): l is string => !!l);
      const rankedByCaption = (() => {
        if (priorityLabels.length === 0) return null;
        if (priorityLabels.length === 1) return priorityLabels[0];
        const head = priorityLabels.slice(0, -1).join(', ');
        return `${head} and ${priorityLabels[priorityLabels.length - 1]}`;
      })();

      const runners = resultCities.slice(1, 3);
      const maxRunnerScore = Math.max(
        matchScoreOf(topCity),
        ...runners.map(matchScoreOf),
        1,
      );

      const ALL_DOMAINS: {key: QoLDomain; label: string; icon: string; scoreKey: keyof typeof topCity.qolIndex}[] = [
        {key: 'housing', label: 'Housing', icon: 'home-outline', scoreKey: 'housingScore'},
        {key: 'income', label: 'Income', icon: 'cash', scoreKey: 'incomeScore'},
        {key: 'health', label: 'Health', icon: 'hospital-box-outline', scoreKey: 'healthScore'},
        {key: 'urban_development', label: 'Urban Dev.', icon: 'city-variant-outline', scoreKey: 'urbanDevScore'},
        {key: 'education', label: 'Education', icon: 'school-outline', scoreKey: 'educationScore'},
        {key: 'environment', label: 'Environment', icon: 'leaf', scoreKey: 'environmentScore'},
        {key: 'cost_of_living', label: 'Cost of Living', icon: 'currency-php', scoreKey: 'costLivingScore'},
      ];

      const renderBreakdown = (city: CityWithQoL, variant: 'hero' | 'runner') => (
        <View
          style={[
            styles.breakdownGrid,
            variant === 'hero' && styles.breakdownGridHero,
          ]}>
          {ALL_DOMAINS.map(d => {
            const score = Number(city.qolIndex[d.scoreKey]) || 0;
            const isPriority = selectedDomains.includes(d.key);
            return (
              <View key={d.key} style={styles.breakdownRow}>
                <View style={styles.breakdownLabelRow}>
                  <Icon
                    name={d.icon as any}
                    size={14}
                    color={variant === 'hero' ? colors.dark : colors.sage}
                  />
                  <Text
                    style={[
                      styles.breakdownLabel,
                      variant === 'hero' && styles.breakdownLabelHero,
                      isPriority && styles.breakdownLabelPriority,
                    ]}
                    numberOfLines={1}>
                    {d.label}
                    {isPriority ? ' ★' : ''}
                  </Text>
                  <Text
                    style={[
                      styles.breakdownScore,
                      variant === 'hero' && styles.breakdownScoreHero,
                    ]}>
                    {score.toFixed(0)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.breakdownBarTrack,
                    variant === 'hero' && styles.breakdownBarTrackHero,
                  ]}>
                  <View
                    style={[
                      styles.breakdownBarFill,
                      {
                        width: `${Math.max(4, Math.min(100, score))}%`,
                        backgroundColor: variant === 'hero' ? colors.dark : colors.sage,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      );

      return (
        <SafeAreaView style={styles.container}>
          <StatusBar barStyle="dark-content" />
          <ScrollView
            style={styles.resultsScroll}
            contentContainerStyle={styles.resultsChartScroll}
            showsVerticalScrollIndicator={false}>
            <TouchableOpacity
              style={styles.resultsTopBack}
              onPress={handleBackToWizard}
              activeOpacity={0.8}>
              <Icon name="arrow-left" size={22} color={colors.dark} />
              <Text style={styles.resultsTopBackText}>Edit answers</Text>
            </TouchableOpacity>

            <View style={styles.resultsHeader}>
              <Text style={styles.resultsHeadline}>
                {resultCities.length >= 3 ? 'Your Top 3 Matches' : `Your Top ${resultCities.length} ${resultCities.length === 1 ? 'Match' : 'Matches'}`}
              </Text>
              <Text style={styles.resultsSubhead}>
                {rankedByCaption
                  ? `Ranked by how well each city fits your profile and your ${rankedByCaption} priorities.`
                  : 'Cities ranked by overall fit for your profile.'}
              </Text>
            </View>

            {topCity.budget && (
              <NoCityFitsBanner cityName={topCity.name} budget={topCity.budget} />
            )}

            {/* Hero card — #1 match */}
            <View style={styles.heroCard}>
              <View style={styles.heroBadgeRow}>
                <Icon
                  name={topCity.budget?.status === 'over' ? 'map-marker-radius' : 'trophy'}
                  size={16}
                  color={colors.dark}
                />
                <Text style={styles.heroBadgeText}>
                  {topCity.budget?.status === 'over' ? 'CLOSEST OPTION' : 'BEST MATCH'}
                </Text>
              </View>
              <View style={styles.heroBody}>
                <View style={styles.heroBodyText}>
                  <Text style={styles.heroCityName} numberOfLines={1}>
                    {topCity.name}
                  </Text>
                  <Text style={styles.heroTeaser}>{teaser}</Text>
                </View>
                <View style={styles.heroScoreCircle}>
                  <Text style={styles.heroScoreNumber}>
                    {matchScoreOf(topCity).toFixed(0)}
                  </Text>
                  <Text style={styles.heroScoreUnit}>
                    {hasMatchScores ? 'match' : '/100'}
                  </Text>
                </View>
              </View>

              {hasMatchScores && (
                <Text style={styles.heroScoreCaption}>
                  {rankedByCaption
                    ? `Your match score weighs ${rankedByCaption}. ${topCity.name}'s overall city QoL index is ${topCity.qolIndex.overallScore.toFixed(0)} — a city can score well overall on domains you didn't pick.`
                    : `Your match score, out of 100. ${topCity.name}'s overall city QoL index is ${topCity.qolIndex.overallScore.toFixed(0)}.`}
                </Text>
              )}

              <View style={styles.heroChipsRow}>
                {bestDomainLabel && (
                  <View style={styles.heroChip}>
                    <Icon name="star-four-points" size={12} color={colors.dark} />
                    <Text style={styles.heroChipText} numberOfLines={1}>
                      Best for {bestDomainLabel}
                    </Text>
                  </View>
                )}
                {topCity.budget && <BudgetStatusChip budget={topCity.budget} compact />}
                {commuteShort && (
                  <View style={styles.heroChip}>
                    <Icon name="clock-outline" size={12} color={colors.dark} />
                    <Text style={styles.heroChipText}>{commuteShort}</Text>
                  </View>
                )}
              </View>

              <View style={styles.heroDivider} />
              <View style={styles.breakdownHeaderRow}>
                <Text style={styles.breakdownHeader}>Score breakdown</Text>
                {selectedDomains.length > 0 && (
                  <Text style={styles.breakdownLegend}>★ your priority</Text>
                )}
              </View>
              {renderBreakdown(topCity, 'hero')}
            </View>

            {topCity.budget && (
              <Text style={styles.budgetRule}>
                Cities that fit your household budget are ranked first, then
                tight ones; over-budget cities come last, closest to your income first.
              </Text>
            )}
            <MatchReasonsList
              reasons={topCity.matchReasons ?? []}
              title={`Why ${topCity.name}?`}
            />
            {topCity.budget && (
              <HouseholdBudgetCard cityName={topCity.name} budget={topCity.budget} />
            )}

            {/* Other strong picks */}
            {runners.length > 0 && (
              <View style={styles.runnersBlock}>
                <Text style={styles.runnersHeading}>
                  {topCity.budget?.status === 'over' ? 'Next closest to your budget' : 'Other strong picks'}
                </Text>
                <View style={styles.runnersCard}>
                  {runners.map((city, idx) => {
                    const rank = idx + 2;
                    const score = matchScoreOf(city);
                    const widthPct = Math.max(15, (score / maxRunnerScore) * 100);
                    const medalName = rank === 2 ? 'medal-outline' : 'medal';
                    const expanded = expandedRunner === city.id;
                    return (
                      <TouchableOpacity
                        key={city.id}
                        activeOpacity={0.85}
                        onPress={() =>
                          setExpandedRunner(expanded ? null : city.id)
                        }
                        style={[
                          styles.runnerRow,
                          idx === 0 && styles.runnerRowDivider,
                        ]}>
                        <View style={styles.runnerHeaderRow}>
                          <Icon name={medalName} size={18} color={colors.sage} />
                          <Text style={styles.runnerRank}>#{rank}</Text>
                          <Text style={styles.runnerName} numberOfLines={1}>
                            {city.name}
                          </Text>
                          {city.budget && <BudgetStatusChip budget={city.budget} compact />}
                          <Text style={styles.runnerScore}>{score.toFixed(0)}</Text>
                          <Icon
                            name={expanded ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.sage}
                          />
                        </View>
                        <View style={styles.runnerBarTrack}>
                          <View
                            style={[
                              styles.runnerBarFill,
                              {width: `${widthPct}%`},
                            ]}
                          />
                        </View>
                        {hasMatchScores && (
                          <Text style={styles.runnerSecondaryScore}>
                            match score · city QoL{' '}
                            {city.qolIndex.overallScore.toFixed(0)}
                          </Text>
                        )}
                        {expanded && (
                          <View style={styles.runnerBreakdownWrap}>
                            {renderBreakdown(city, 'runner')}
                            <MatchReasonsList
                              reasons={city.matchReasons ?? []}
                              title={`Why ${city.name}?`}
                            />
                            {city.budget && (
                              <HouseholdBudgetCard cityName={city.name} budget={city.budget} />
                            )}
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            <TouchableOpacity
              style={styles.resultsNextButton}
              onPress={() => setResultView('explanation')}
              activeOpacity={0.85}>
              <Text style={styles.resultsNextButtonText}>Next — see why</Text>
              <Icon name="arrow-right" size={20} color={colors.dark} />
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      );
    }

    // Explanation view: reasoning + CTA buttons
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />

        {/* Sticky top bar */}
        <View style={styles.resultsTopBar}>
          <TouchableOpacity
            style={styles.resultsBackToggle}
            onPress={() => setResultView('chart')}
            activeOpacity={0.8}>
            <Icon name="arrow-left" size={20} color={colors.dark} />
            <Text style={styles.resultsBackToggleText}>Back to chart</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.resultsScroll}
          contentContainerStyle={styles.resultsScrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.reasoningCard}>
            <View style={styles.reasoningHeader}>
              <Icon name="robot" size={20} color={colors.sage} />
              <Text style={styles.reasoningHeaderText}>Why these cities?</Text>
            </View>
            <Text style={styles.reasoningText}>{resultReasoning}</Text>
          </View>
        </ScrollView>

        {/* Sticky bottom CTAs */}
        <View style={styles.resultsBottomBar}>
          <TouchableOpacity style={styles.ctaPrimary} onPress={handleViewCity}>
            <Icon name="city-variant-outline" size={20} color={colors.dark} />
            <Text style={styles.ctaPrimaryText} numberOfLines={1}>
              View {topCity.name}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ctaSecondary} onPress={handleExploreApp}>
            <Icon name="compass-outline" size={20} color={colors.dark} />
            <Text style={styles.ctaSecondaryText}>Explore App</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // --- Wizard steps ---
  const config = STEP_CONFIG[currentStep];
  const isLast = currentStep === TOTAL_STEPS - 1;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Progress bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, {width: `${((currentStep + 1) / TOTAL_STEPS) * 100}%`}]} />
        </View>
        <Text style={styles.progressText}>
          {currentStep + 1} of {TOTAL_STEPS}
        </Text>
      </View>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name={config.icon as any} size={28} color={colors.dark} />
        </View>
        <Text style={styles.title}>{config.title}</Text>
        <Text style={styles.subtitle}>{config.subtitle}</Text>
      </View>

      {/* Step content */}
      <View style={styles.content}>
        {renderStep()}
      </View>

      {/* Navigation buttons */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Icon name="chevron-left" size={22} color={colors.dark} />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.nextButton, !isStepValid() && styles.nextButtonDisabled]}
          onPress={handleNext}
          disabled={!isStepValid() || isSaving}>
          {isSaving ? (
            <ActivityIndicator size="small" color={colors.dark} />
          ) : (
            <>
              <Text style={[styles.nextButtonText, !isStepValid() && styles.nextButtonTextDisabled]}>
                {isLast ? 'Finish' : 'Next'}
              </Text>
              {!isLast && <Icon name="chevron-right" size={22} color={isStepValid() ? colors.dark : colors.sageLight} />}
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    backgroundColor: colors.borderLight,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.dark,
    borderRadius: 2,
  },
  progressText: {
    fontSize: typography.sm,
    color: colors.sage,
    fontWeight: typography.medium,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  headerIcon: {
    width: 52,
    height: 52,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.mint,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.base,
    color: colors.sage,
    lineHeight: 22,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  budgetRule: {
    fontSize: typography.xs,
    color: colors.textSecondary,
    marginTop: spacing.md,
    lineHeight: 16,
  },
  housingFollowUp: {
    marginTop: spacing.md,
  },
  incomeHelp: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  incomeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.dark,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.white,
  },
  incomePeso: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginRight: spacing.xs,
  },
  incomeInput: {
    flex: 1,
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
    paddingVertical: spacing.md,
  },
  incomeSuffix: {
    fontSize: typography.sm,
    color: colors.textSecondary,
  },
  incomeError: {
    fontSize: typography.sm,
    color: colors.error,
    marginTop: spacing.xs,
  },
  incomeQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  incomeQuick: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  incomeQuickSelected: {
    backgroundColor: colors.mint,
    borderColor: colors.dark,
  },
  incomeQuickText: {
    fontSize: typography.sm,
    color: colors.dark,
    fontWeight: typography.medium,
  },
  incomeQuickTextSelected: {
    fontWeight: typography.bold,
  },
  optionsContainer: {
    gap: spacing.sm,
  },
  scrollOptions: {
    flex: 1,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
    marginBottom: spacing.sm,
  },
  optionCardSelected: {
    borderColor: colors.dark,
    backgroundColor: colors.mintLight,
  },
  optionContent: {
    flex: 1,
  },
  optionLabel: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  optionLabelSelected: {
    fontWeight: typography.semibold,
  },
  optionDescription: {
    fontSize: typography.sm,
    color: colors.sage,
    marginTop: 2,
  },
  multiSelectHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  multiSelectHintText: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  // Counter (household size)
  counterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.xl,
  },
  counterButton: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
    ...shadows.sm,
  },
  counterButtonDisabled: {
    borderColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  counterValue: {
    alignItems: 'center',
  },
  counterNumber: {
    fontSize: typography.display,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  counterLabel: {
    fontSize: typography.sm,
    color: colors.sage,
    marginTop: 2,
  },
  // Yes/No
  yesNoRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  yesNoCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  yesNoLabel: {
    fontSize: typography.lg,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  childrenCountSection: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  childrenCountLabel: {
    fontSize: typography.base,
    color: colors.sage,
    fontWeight: typography.medium,
    marginBottom: spacing.sm,
  },
  // Domain selection
  domainCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  domainIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  domainText: {
    flex: 1,
  },
  // Footer
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  backButtonText: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mint,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    gap: spacing.xs,
  },
  nextButtonDisabled: {
    backgroundColor: colors.borderLight,
  },
  nextButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  nextButtonTextDisabled: {
    color: colors.sageLight,
  },
  // Loading screen
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  loadingIcon: {
    width: 80,
    height: 80,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.mint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingTitle: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  loadingSubtitle: {
    fontSize: typography.base,
    color: colors.sage,
    marginTop: spacing.sm,
    textAlign: 'center',
    lineHeight: 22,
  },
  // Results screen
  resultsScroll: {
    flex: 1,
  },
  resultsChartContainer: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    gap: spacing.lg,
  },
  resultsChartScroll: {
    padding: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.lg,
  },
  heroCard: {
    backgroundColor: colors.mint,
    borderRadius: borderRadius.xl + 4,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.md,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  heroBadgeText: {
    fontSize: typography.xs,
    fontWeight: typography.bold,
    color: colors.dark,
    letterSpacing: 0.8,
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroBodyText: {
    flex: 1,
    gap: spacing.xs,
  },
  heroCityName: {
    fontSize: typography.xxxl,
    fontWeight: typography.bold,
    color: colors.dark,
    letterSpacing: -0.5,
  },
  heroTeaser: {
    fontSize: typography.sm,
    color: colors.sageDark,
    lineHeight: 20,
  },
  heroScoreCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
    ...shadows.sm,
  },
  heroScoreNumber: {
    fontSize: 28,
    fontWeight: typography.bold,
    color: colors.dark,
    lineHeight: 30,
  },
  heroScoreUnit: {
    fontSize: typography.xs,
    color: colors.sage,
    marginTop: -2,
  },
  heroScoreCaption: {
    fontSize: typography.xs,
    color: colors.sage,
    lineHeight: 16,
    marginBottom: spacing.sm,
  },
  heroChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  heroChipText: {
    fontSize: typography.xs,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  runnersBlock: {
    gap: spacing.sm,
  },
  runnersHeading: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  runnersCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    ...shadows.sm,
  },
  runnerRow: {
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  runnerRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.md,
    marginBottom: 0,
  },
  runnerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  runnerRank: {
    fontSize: typography.xs,
    fontWeight: typography.bold,
    color: colors.sage,
  },
  runnerName: {
    flex: 1,
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  runnerScore: {
    fontSize: typography.lg,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  runnerBarTrack: {
    height: 8,
    backgroundColor: colors.background,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  runnerBarFill: {
    height: '100%',
    backgroundColor: colors.sage,
    borderRadius: borderRadius.full,
  },
  runnerSecondaryScore: {
    fontSize: typography.xs,
    color: colors.sage,
    marginTop: 2,
  },
  runnerBreakdownWrap: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    marginTop: spacing.sm,
  },
  breakdownHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownHeader: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  breakdownLegend: {
    fontSize: typography.xs,
    color: colors.sageDark,
  },
  breakdownGrid: {
    gap: spacing.sm,
  },
  breakdownGridHero: {
    gap: spacing.sm + 2,
  },
  breakdownRow: {
    gap: 4,
  },
  breakdownLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  breakdownLabel: {
    flex: 1,
    fontSize: typography.xs,
    color: colors.sage,
    fontWeight: typography.medium,
  },
  breakdownLabelHero: {
    color: colors.dark,
  },
  breakdownLabelPriority: {
    fontWeight: typography.bold,
  },
  breakdownScore: {
    fontSize: typography.sm,
    fontWeight: typography.bold,
    color: colors.sage,
    minWidth: 24,
    textAlign: 'right',
  },
  breakdownScoreHero: {
    color: colors.dark,
  },
  breakdownBarTrack: {
    height: 6,
    backgroundColor: colors.background,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  breakdownBarTrackHero: {
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  breakdownBarFill: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
  resultsHeader: {
    gap: spacing.xs,
  },
  resultsHeadline: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  resultsSubhead: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  resultsNextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    gap: spacing.sm,
    marginTop: 'auto',
    marginBottom: spacing.lg,
  },
  resultsNextButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  resultsTopBack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm,
  },
  resultsTopBackText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  resultsTopBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  resultsScrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  resultsBottomBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  resultsBackToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
  },
  resultsBackToggleText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  heroSection: {
    alignItems: 'center',
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  matchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.mint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.full,
    marginBottom: spacing.md,
  },
  matchBadgeText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  heroCity: {
    fontSize: typography.xxxl,
    fontWeight: typography.bold,
    color: colors.dark,
    textAlign: 'center',
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  heroScoreBadge: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroScoreText: {
    fontSize: typography.lg,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  heroScoreLabel: {
    fontSize: typography.base,
    color: colors.sage,
  },
  // AI Reasoning
  reasoningCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.background,
    borderRadius: borderRadius.lg,
  },
  reasoningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  reasoningHeaderText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  reasoningText: {
    fontSize: typography.sm,
    color: colors.sage,
    lineHeight: 20,
  },
  // Score breakdown
  scoresSection: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  scoresSectionTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.md,
  },
  domainScoreCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  domainScoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  domainScoreIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  domainScoreHeaderText: {
    flex: 1,
  },
  domainScoreLabel: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  domainScoreBadgeText: {
    fontSize: typography.xs,
    fontWeight: typography.semibold,
  },
  domainScoreValue: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  domainScoreBarContainer: {
    height: 6,
    backgroundColor: colors.borderLight,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  scoreBar: {
    height: '100%',
    borderRadius: 3,
  },
  domainScoreExplanation: {
    fontSize: typography.sm,
    color: colors.sage,
    lineHeight: 19,
  },
  // CTA buttons
  ctaContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  ctaPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.mint,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.lg,
  },
  ctaPrimaryText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  ctaSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  ctaSecondaryText: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
});

export default OnboardingWizard;
