import React, {useEffect, useState} from 'react';
import {View, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSubscriptionStore, FREE_LIMITS, PREMIUM_LIMITS} from '../../store/subscriptionStore';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-PH', {year: 'numeric', month: 'long', day: 'numeric'});

/**
 * Go Premium (System Sustainability Plan): a prepaid pass bought through
 * PayMongo's hosted checkout, opened in an in-app browser tab. Prices,
 * length and limits all come from the backend's status.
 */
const PremiumScreen: React.FC = () => {
  const {status, isPurchasing, refresh, purchase, checkPayment} = useSubscriptionStore();
  const [message, setMessage] = useState<{tone: 'success' | 'info' | 'error'; text: string} | null>(null);

  useEffect(() => {
    refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const isPremium = status?.isPremium ?? false;
  const price = status?.pricePhp ?? 99;
  const days = status?.days ?? 30;
  const free = status?.freeLimits ?? FREE_LIMITS;
  const premium = status?.premiumLimits ?? PREMIUM_LIMITS;

  const rows: {label: string; free: string; premium: string}[] = [
    {label: 'City scores, map, recommendations, and resident comments', free: 'Included', premium: 'Included'},
    {label: 'Cities per comparison', free: `Up to ${free.compareCities}`, premium: `Up to ${premium.compareCities}`},
    {
      label: 'New AI explanations per day',
      free: `Up to ${free.aiGenerationsPerDay}`,
      premium: `Up to ${premium.aiGenerationsPerDay}`,
    },
    {label: 'Explore Areas: what is near each barangay', free: 'Your match + 1 city', premium: 'All cities'},
    {label: 'Saved shortlists of cities and barangays', free: '—', premium: 'Included'},
  ];

  const handlePurchase = async () => {
    setMessage(null);
    try {
      const outcome = await purchase();
      if (outcome === 'paid') {
        setMessage({tone: 'success', text: 'Payment received. Premium is now active. Thank you!'});
      } else if (outcome === 'pending') {
        setMessage({
          tone: 'info',
          text: "We haven't received the payment yet. If you finished paying, tap \"Check payment\" in a moment.",
        });
      } else {
        setMessage({tone: 'info', text: 'The payment was not completed. You can try again anytime.'});
      }
    } catch (err: any) {
      setMessage({tone: 'error', text: err?.message ?? 'Could not start the payment. Please try again.'});
    }
  };

  const handleCheck = async () => {
    setMessage(null);
    try {
      const outcome = await checkPayment();
      setMessage(
        outcome === 'paid'
          ? {tone: 'success', text: 'Payment received. Premium is now active. Thank you!'}
          : {tone: 'info', text: 'No completed payment found yet.'},
      );
    } catch (err: any) {
      setMessage({tone: 'error', text: err?.message ?? 'Could not check the payment.'});
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <MaterialCommunityIcons name="crown-outline" size={32} color={colors.dark} />
          </View>
          <Text style={styles.heroTitle}>QoLocate Premium</Text>
          {isPremium && status?.expiresAt ? (
            <View style={styles.activeBadge}>
              <MaterialCommunityIcons name="check-decagram" size={16} color={colors.sageDark} />
              <Text style={styles.activeText}>Active until {formatDate(status.expiresAt)}</Text>
            </View>
          ) : (
            <Text style={styles.heroSubtitle}>
              Go deeper when you are deciding where to live. The city scores stay free for everyone.
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <View style={[styles.row, styles.headerRow]}>
            <Text style={[styles.cellLabel, styles.headerText]}>Feature</Text>
            <Text style={[styles.cell, styles.headerText]}>Free</Text>
            <Text style={[styles.cell, styles.headerText]}>Premium</Text>
          </View>
          {rows.map((row, i) => (
            <View key={row.label} style={[styles.row, i < rows.length - 1 && styles.rowDivider]}>
              <Text style={styles.cellLabel}>{row.label}</Text>
              <Text style={[styles.cell, row.free === '—' && styles.muted]}>{row.free}</Text>
              <Text style={[styles.cell, styles.premiumCell]}>{row.premium}</Text>
            </View>
          ))}
        </View>

        <View style={styles.priceBox}>
          <Text style={styles.price}>₱{price}</Text>
          <Text style={styles.priceUnit}>for {days} days</Text>
        </View>
        <Text style={styles.priceNote}>
          A prepaid pass. It does not renew by itself. {isPremium ? `Buying again adds ${days} days after your current pass ends.` : ''}
        </Text>

        {message && (
          <View
            style={[
              styles.message,
              message.tone === 'success' && styles.messageSuccess,
              message.tone === 'error' && styles.messageError,
            ]}>
            <Text style={styles.messageText}>{message.text}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.buyButton, isPurchasing && styles.buttonDisabled]}
          onPress={handlePurchase}
          disabled={isPurchasing}
          activeOpacity={0.85}>
          {isPurchasing ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <MaterialCommunityIcons name="lock-open-variant-outline" size={20} color={colors.white} />
              <Text style={styles.buyText}>
                {isPremium ? `Add ${days} more days · ₱${price}` : `Go Premium · ₱${price}`}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.checkButton} onPress={handleCheck} disabled={isPurchasing}>
          <Text style={styles.checkText}>Check payment</Text>
        </TouchableOpacity>

        <View style={styles.footer}>
          <MaterialCommunityIcons name="shield-check-outline" size={16} color={colors.sage} />
          <Text style={styles.footerText}>
            Pay with GCash, Maya, or card on PayMongo's secure page. QoLocate never sees your payment details.
            Payments currently run in PayMongo's test mode, so no real money is charged.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: spacing.md, paddingBottom: spacing.xxl},
  hero: {alignItems: 'center', paddingVertical: spacing.lg},
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.full,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  heroTitle: {fontSize: typography.xxl, fontWeight: typography.bold, color: colors.dark},
  heroSubtitle: {
    fontSize: typography.sm,
    color: colors.sage,
    textAlign: 'center',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.mintLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    marginTop: spacing.sm,
  },
  activeText: {fontSize: typography.sm, fontWeight: typography.semibold, color: colors.sageDark},
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.sm,
  },
  row: {flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.sm},
  rowDivider: {borderBottomWidth: 1, borderBottomColor: colors.borderLight},
  headerRow: {borderBottomWidth: 1, borderBottomColor: colors.border},
  headerText: {fontWeight: typography.semibold, color: colors.dark},
  cellLabel: {flex: 2, fontSize: typography.sm, color: colors.dark},
  cell: {flex: 1, fontSize: typography.sm, color: colors.sage, textAlign: 'center'},
  premiumCell: {color: colors.sageDark, fontWeight: typography.semibold},
  muted: {color: colors.textMuted},
  priceBox: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: spacing.lg, gap: spacing.xs},
  price: {fontSize: typography.xxxl, fontWeight: typography.bold, color: colors.dark},
  priceUnit: {fontSize: typography.base, color: colors.sage},
  priceNote: {fontSize: typography.xs, color: colors.sage, textAlign: 'center', marginTop: spacing.xs},
  message: {
    backgroundColor: colors.borderLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  messageSuccess: {backgroundColor: colors.mintLight},
  messageError: {backgroundColor: '#FDECEC'},
  messageText: {fontSize: typography.sm, color: colors.dark, textAlign: 'center'},
  buyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dark,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  buttonDisabled: {opacity: 0.6},
  buyText: {color: colors.white, fontSize: typography.base, fontWeight: typography.semibold},
  checkButton: {alignItems: 'center', paddingVertical: spacing.md},
  checkText: {color: colors.sageDark, fontSize: typography.sm, fontWeight: typography.semibold},
  footer: {flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.sm, marginTop: spacing.sm},
  footerText: {flex: 1, fontSize: typography.xs, color: colors.sage, lineHeight: 16},
});

export default PremiumScreen;
