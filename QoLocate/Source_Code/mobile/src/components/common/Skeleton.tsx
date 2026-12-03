import React, {useEffect, useRef} from 'react';
import {View, StyleSheet, Animated, Easing, ViewStyle} from 'react-native';
import {colors, spacing, borderRadius} from '../../theme';

// --- Primitive ---

interface SkeletonBoxProps {
  width: number | string;
  height: number;
  borderRadius?: number;
  delay?: number;
  style?: ViewStyle;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width,
  height,
  borderRadius: br = borderRadius.sm,
  delay = 0,
  style,
}) => {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 1000,
          easing: Easing.ease,
          useNativeDriver: true,
          delay,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 1000,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [shimmer, delay]);

  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius: br,
          backgroundColor: colors.border,
          opacity,
        },
        style,
      ]}
    />
  );
};

// --- City Card Skeleton (matches CityCard layout) ---

export const SkeletonCityCard: React.FC<{delay?: number}> = ({delay = 0}) => (
  <View style={styles.card}>
    <SkeletonBox width={36} height={36} borderRadius={borderRadius.md} delay={delay} style={{marginRight: spacing.md}} />
    <View style={{flex: 1}}>
      <SkeletonBox width="60%" height={18} delay={delay} style={{marginBottom: spacing.xs}} />
      <SkeletonBox width="40%" height={14} delay={delay} />
    </View>
    <View style={{alignItems: 'center'}}>
      <SkeletonBox width={50} height={32} borderRadius={borderRadius.md} delay={delay} style={{marginBottom: spacing.xs}} />
      <SkeletonBox width={40} height={12} delay={delay} />
    </View>
  </View>
);

// --- Barangay Card Skeleton (matches BarangayCard layout) ---

export const SkeletonBarangayCard: React.FC<{delay?: number}> = ({delay = 0}) => (
  <View style={styles.card}>
    <View style={{flex: 1}}>
      <SkeletonBox width="55%" height={18} delay={delay} style={{marginBottom: spacing.xs}} />
      <SkeletonBox width="35%" height={14} delay={delay} />
    </View>
  </View>
);

// --- AreaDetail skeleton layout ---

export const SkeletonAreaDetail: React.FC = () => (
  <View style={styles.detailContainer}>
    <View style={styles.section}>
      <SkeletonBox width="50%" height={24} delay={50} style={{marginBottom: spacing.sm}} />
      <SkeletonBox width="30%" height={16} delay={50} />
    </View>
    <View style={styles.section}>
      <SkeletonBox width="40%" height={20} delay={250} style={{marginBottom: spacing.md}} />
      {Array.from({length: 3}).map((_, i) => (
        <View key={i} style={[styles.card, {marginBottom: spacing.sm}]}>
          <SkeletonBox width="60%" height={16} delay={300 + i * 50} style={{marginBottom: spacing.xs}} />
          <SkeletonBox width="80%" height={12} delay={300 + i * 50} />
        </View>
      ))}
    </View>
  </View>
);

// --- CityDetail skeleton layout ---

export const SkeletonCityDetail: React.FC = () => (
  <View style={styles.detailContainer}>
    {/* Hero card */}
    <View style={styles.heroCard}>
      <View style={{flexDirection: 'row', justifyContent: 'space-between'}}>
        <View style={{flex: 1}}>
          <SkeletonBox width="55%" height={24} delay={0} style={{marginBottom: spacing.sm}} />
          <SkeletonBox width="35%" height={16} delay={50} />
        </View>
        <SkeletonBox width={70} height={60} borderRadius={borderRadius.md} delay={100} />
      </View>
      <View style={styles.divider} />
      <View style={{flexDirection: 'row', justifyContent: 'space-around'}}>
        <View style={{alignItems: 'center'}}>
          <SkeletonBox width={24} height={24} borderRadius={12} delay={150} />
          <SkeletonBox width={80} height={16} delay={150} style={{marginTop: spacing.sm}} />
          <SkeletonBox width={60} height={12} delay={150} style={{marginTop: spacing.xs}} />
        </View>
        <View style={{alignItems: 'center'}}>
          <SkeletonBox width={24} height={24} borderRadius={12} delay={200} />
          <SkeletonBox width={80} height={16} delay={200} style={{marginTop: spacing.sm}} />
          <SkeletonBox width={60} height={12} delay={200} style={{marginTop: spacing.xs}} />
        </View>
      </View>
    </View>

    {/* Domain breakdown */}
    <View style={styles.section}>
      <SkeletonBox width="50%" height={20} delay={100} style={{marginBottom: spacing.sm}} />
      <SkeletonBox width="40%" height={14} delay={100} style={{marginBottom: spacing.md}} />
      <View style={styles.card}>
        {Array.from({length: 7}).map((_, i) => (
          <View key={i} style={styles.domainRow}>
            <SkeletonBox width={80} height={14} delay={150 + i * 50} />
            <View style={{flex: 1, marginHorizontal: spacing.sm}}>
              <SkeletonBox width="100%" height={8} borderRadius={4} delay={150 + i * 50} />
            </View>
            <SkeletonBox width={32} height={14} delay={150 + i * 50} />
          </View>
        ))}
      </View>
    </View>

    {/* SHAP section */}
    <View style={styles.section}>
      <SkeletonBox width="40%" height={20} delay={400} style={{marginBottom: spacing.sm}} />
      <SkeletonBox width="70%" height={14} delay={400} style={{marginBottom: spacing.md}} />
      <View style={styles.card}>
        {Array.from({length: 4}).map((_, i) => (
          <View key={i} style={styles.domainRow}>
            <SkeletonBox width={70} height={14} delay={450 + i * 50} />
            <SkeletonBox width={60} height={20} borderRadius={4} delay={450 + i * 50} style={{marginLeft: 'auto'}} />
          </View>
        ))}
      </View>
    </View>
  </View>
);

// --- Recommendations skeleton layout ---

export const SkeletonRecommendations: React.FC = () => (
  <View style={{paddingTop: spacing.md}}>
    {/* AI reasoning card */}
    <View style={[styles.card, {margin: spacing.md}]}>
      <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md}}>
        <SkeletonBox width={20} height={20} borderRadius={10} delay={0} style={{marginRight: spacing.sm}} />
        <SkeletonBox width={80} height={16} delay={0} />
      </View>
      <SkeletonBox width="95%" height={14} delay={50} style={{marginBottom: spacing.sm}} />
      <SkeletonBox width="85%" height={14} delay={100} style={{marginBottom: spacing.sm}} />
      <SkeletonBox width="60%" height={14} delay={150} />
    </View>

    {/* Section header */}
    <View style={{paddingHorizontal: spacing.lg, marginBottom: spacing.md}}>
      <SkeletonBox width="40%" height={20} delay={100} style={{marginBottom: spacing.xs}} />
      <SkeletonBox width="50%" height={14} delay={150} />
    </View>

    {/* City cards */}
    <View style={{paddingHorizontal: spacing.lg}}>
      {Array.from({length: 3}).map((_, i) => (
        <SkeletonCityCard key={i} delay={i * 100} />
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  detailContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  heroCard: {
    backgroundColor: colors.white,
    margin: spacing.md,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.lg,
  },
  section: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  domainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
});
