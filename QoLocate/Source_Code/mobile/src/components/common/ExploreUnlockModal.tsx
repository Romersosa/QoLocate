import React from 'react';
import {View, StyleSheet, Modal, Pressable, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {colors, spacing, borderRadius, typography} from '../../theme';

interface Props {
  visible: boolean;
  cityName: string;
  matchedCityName?: string | null;
  redeeming: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

const PERKS: {icon: keyof typeof MaterialCommunityIcons.glyphMap; text: string}[] = [
  {icon: 'map-marker-radius-outline', text: 'Every barangay in the city'},
  {icon: 'hospital-box-outline', text: 'Nearby hospitals, schools, and markets'},
  {icon: 'infinity', text: 'Yours to keep, no expiry'},
];

// Confirmation for spending the free one-time Explore Areas unlock. RN's Modal
// rather than Alert.alert so the card can explain what the unlock gives and
// that it is permanent, in the app's own look (same overlay as ProfileScreen).
const ExploreUnlockModal = ({visible, cityName, matchedCityName, redeeming, error, onConfirm, onClose}: Props) => (
  <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={redeeming ? undefined : onClose} />
      <View style={styles.card}>
        <View style={styles.hero}>
          <View style={styles.badge}>
            <MaterialCommunityIcons name="ticket-confirmation" size={30} color={colors.dark} />
          </View>
          <Text style={styles.eyebrow}>YOUR FREE UNLOCK</Text>
          <Text style={styles.title}>Explore {cityName}</Text>
        </View>

        <View style={styles.body}>
          {PERKS.map(perk => (
            <View key={perk.text} style={styles.perkRow}>
              <View style={styles.perkIcon}>
                <MaterialCommunityIcons name={perk.icon} size={18} color={colors.sageDark} />
              </View>
              <Text style={styles.perkText}>{perk.text}</Text>
            </View>
          ))}

          <View style={styles.notice}>
            <MaterialCommunityIcons name="information-outline" size={18} color={colors.sageDark} />
            <Text style={styles.noticeText}>
              You only get one, and it can't be moved to another city later.
              {matchedCityName ? ` ${matchedCityName} stays free as your matched city.` : ''}
            </Text>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.confirmButton, redeeming && styles.confirmButtonDisabled]}
            onPress={onConfirm}
            disabled={redeeming}
            activeOpacity={0.85}>
            {redeeming ? (
              <ActivityIndicator size="small" color={colors.dark} />
            ) : (
              <>
                <MaterialCommunityIcons name="lock-open-variant-outline" size={20} color={colors.dark} />
                <Text style={styles.confirmText}>Unlock {cityName}</Text>
              </>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={redeeming}>
            <Text style={styles.cancelText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 26, 26, 0.55)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  hero: {
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.full,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderWidth: 3,
    borderColor: colors.mint,
  },
  eyebrow: {
    fontSize: typography.xs,
    fontWeight: typography.semibold,
    color: colors.sageDark,
    letterSpacing: 1.2,
  },
  title: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  body: {
    padding: spacing.lg,
  },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  perkIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    backgroundColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  perkText: {
    flex: 1,
    fontSize: typography.base,
    color: colors.dark,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.sm + 4,
    marginTop: spacing.sm,
  },
  noticeText: {
    flex: 1,
    fontSize: typography.sm,
    color: colors.sageDark,
    lineHeight: 19,
  },
  error: {
    fontSize: typography.sm,
    color: colors.error,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.mint,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
    minHeight: 52,
  },
  confirmButtonDisabled: {
    opacity: 0.7,
  },
  confirmText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginBottom: -spacing.sm,
  },
  cancelText: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.sage,
  },
});

export default ExploreUnlockModal;
