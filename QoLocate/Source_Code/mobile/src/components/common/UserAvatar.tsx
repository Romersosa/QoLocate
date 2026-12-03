import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {colors, typography} from '../../theme';

// Gold for the Premium crown only — the rest of the palette stays sage/mint.
export const PREMIUM_GOLD = '#E8B931';

interface Props {
  initial: string;
  size: number;
  isPremium?: boolean;
}

/** The user's initial in a mint circle, with a gold crown badge for Premium. */
const UserAvatar: React.FC<Props> = ({initial, size, isPremium = false}) => {
  const badge = Math.round(size * 0.42);
  return (
    <View style={{width: size, height: size}}>
      <View
        style={[
          styles.circle,
          {width: size, height: size, borderRadius: size / 2},
          isPremium && {borderWidth: Math.max(2, size / 28), borderColor: PREMIUM_GOLD},
        ]}>
        <Text style={[styles.initial, {fontSize: size * 0.4}]}>{initial.toUpperCase()}</Text>
      </View>
      {isPremium && (
        <View
          style={[
            styles.badge,
            {width: badge, height: badge, borderRadius: badge / 2, top: -badge * 0.2, right: -badge * 0.2},
          ]}
          accessibilityLabel="Premium member">
          <MaterialCommunityIcons name="crown" size={badge * 0.62} color={colors.white} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  circle: {
    backgroundColor: colors.mint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initial: {
    fontWeight: typography.bold,
    color: colors.dark,
  },
  badge: {
    position: 'absolute',
    backgroundColor: PREMIUM_GOLD,
    borderWidth: 2,
    borderColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default UserAvatar;
