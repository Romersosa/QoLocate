import React, {useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  StatusBar,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {colors, spacing, borderRadius, typography} from '../../theme';

interface Slide {
  key: string;
  /** Omitted on the first slide, which shows the app logo instead. */
  icon?: string;
  title: string;
  body: string;
}

const SLIDES: Slide[] = [
  {
    key: 'welcome',
    title: 'Welcome to QoLocate',
    body:
      'QoLocate helps you find the city in Metro Manila that fits the way you live. ' +
      'It compares all 17 cities of the National Capital Region on their quality of life, ' +
      'so you can choose where to live based on data, not guesswork.',
  },
  {
    key: 'scores',
    icon: 'chart-donut',
    title: 'How Cities Are Scored',
    body:
      'Every city gets a Quality of Life score built from seven domains: Housing, Income, ' +
      'Health, Urban Development, Education, Environment and Cost of Living. The scores come ' +
      'from public sources such as the PSA, the BLGF and air-quality readings.',
  },
  {
    key: 'personal',
    icon: 'account-star-outline',
    title: 'Recommendations Made for You',
    body:
      'Next, you will answer a few short questions about your income, household, workplace ' +
      'and priorities. QoLocate uses your answers to rank the cities for you, and an AI ' +
      'assistant explains in plain language why each one fits.',
  },
  {
    key: 'explore',
    icon: 'compare-horizontal',
    title: 'Compare and Explore',
    body:
      'Put cities side by side, see what drives each score, and read what residents ' +
      'say about where they live. With Premium, you can compare up to six cities and ' +
      'go down to the barangay level to see what is nearby.',
  },
  {
    key: 'expect',
    icon: 'compass-outline',
    title: 'What to Expect',
    body:
      'QoLocate is a guide, not a guarantee. Use it to narrow down your options, then ' +
      'visit an area before you decide. You can change your answers anytime from your ' +
      'Profile, and your rankings will update.',
  },
];

interface Props {
  onFinish: () => void;
  /** Slide to open on, clamped to the last slide. Lets the profiling wizard
   * send the user back in at the end, matching where they left off. */
  initialIndex?: number;
}

const WelcomeIntro: React.FC<Props> = ({onFinish, initialIndex = 0}) => {
  const {width} = useWindowDimensions();
  const listRef = useRef<FlatList<Slide>>(null);
  const startIndex = Math.max(0, Math.min(initialIndex, SLIDES.length - 1));
  const [index, setIndex] = useState(startIndex);
  const isFirst = index === 0;
  const isLast = index === SLIDES.length - 1;

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const goToIndex = (next: number) => {
    listRef.current?.scrollToOffset({offset: next * width, animated: true});
    setIndex(next);
  };

  const handleNext = () => {
    if (isLast) {
      onFinish();
      return;
    }
    goToIndex(index + 1);
  };

  const handlePrev = () => {
    if (!isFirst) {
      goToIndex(index - 1);
    }
  };

  const renderSlide = ({item}: {item: Slide}) => (
    <View style={[styles.slide, {width}]}>
      {item.icon ? (
        <View style={styles.iconCircle}>
          <Icon name={item.icon as any} size={56} color={colors.dark} />
        </View>
      ) : (
        <Image
          source={require('../../../assets/images/icon-nobg.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      )}
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.body}>{item.body}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.topBar}>
        {!isFirst ? (
          <TouchableOpacity onPress={handlePrev} hitSlop={12} style={styles.topBarSide}>
            <Icon name="chevron-left" size={22} color={colors.dark} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.topBarSide} />
        )}
        {!isLast && (
          <TouchableOpacity onPress={onFinish} hitSlop={12}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={s => s.key}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, i) => ({length: width, offset: width * i, index: i})}
        initialScrollIndex={startIndex}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <View key={s.key} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
        <TouchableOpacity style={styles.nextButton} onPress={handleNext} activeOpacity={0.8}>
          <Text style={styles.nextButtonText}>{isLast ? 'Set Up My Profile' : 'Next'}</Text>
          <Icon name="chevron-right" size={22} color={colors.dark} />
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
  topBar: {
    height: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  topBarSide: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  skipText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.sage,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  logo: {
    width: 140,
    height: 140,
    marginBottom: spacing.xl,
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: borderRadius.full,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  body: {
    fontSize: typography.base,
    color: colors.sage,
    lineHeight: 23,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.sage,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
    paddingVertical: spacing.sm + 6,
    borderRadius: borderRadius.full,
    gap: spacing.xs,
  },
  nextButtonText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
});

export default WelcomeIntro;
