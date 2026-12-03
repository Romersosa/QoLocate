import React, {useState} from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import {Text, TextInput} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {authService} from '../../services/authService';
import {useAuthStore} from '../../store/authStore';
import {useSubscriptionStore} from '../../store/subscriptionStore';
import {useCityStore} from '../../store/cityStore';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

const WHAT_IS_DELETED = [
  'Your account, name, and sign-in details',
  'Your profile answers and QoL preferences',
  'Your saved shortlists',
  'Your Premium pass, including any days left',
  'Your pending comments',
];

/**
 * Self-service account deletion. Confirmed with the current password and an
 * explicit acknowledgement; there is no undo. Approved comments stay as part
 * of the city's public record but are no longer linked to the account, as
 * the Privacy Policy states.
 */
const DeleteAccountScreen: React.FC = () => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const canDelete = password.length > 0 && understood && !loading;

  const handleDelete = async () => {
    Keyboard.dismiss();
    setError(null);
    setLoading(true);
    try {
      await authService.deleteAccount(password);
      setDeleted(true);
    } catch (e: any) {
      setError(e?.message ?? 'Could not delete your account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // The account is gone; signing out returns the app to the login screen.
  const finish = () => {
    useSubscriptionStore.getState().reset();
    useCityStore.getState().clearComparison();
    useAuthStore.getState().logout();
  };

  if (deleted) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.doneContainer}>
          <MaterialCommunityIcons name="check-circle-outline" size={64} color={colors.sageDark} />
          <Text style={styles.title}>Your account has been deleted</Text>
          <Text style={styles.subtitle}>Thank you for using QoLocate.</Text>
          <TouchableOpacity style={styles.doneButton} onPress={finish} activeOpacity={0.85}>
            <Text style={styles.deleteButtonText}>OK</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.warningIcon}>
            <MaterialCommunityIcons name="account-remove-outline" size={36} color={colors.error} />
          </View>
          <Text style={styles.title}>Delete your account?</Text>
          <Text style={styles.subtitle}>
            This permanently deletes your QoLocate account. It cannot be undone.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>What will be deleted</Text>
            {WHAT_IS_DELETED.map(item => (
              <View key={item} style={styles.listRow}>
                <MaterialCommunityIcons name="close-circle-outline" size={18} color={colors.error} />
                <Text style={styles.listText}>{item}</Text>
              </View>
            ))}
            <Text style={styles.note}>
              Comments that were already approved stay visible for their city, but they will no
              longer be linked to you.
            </Text>
          </View>

          {error && (
            <View style={styles.errorContainer}>
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.inputLabel}>Enter your password to confirm</Text>
            <View style={styles.inputWrapper}>
              <MaterialCommunityIcons name="lock-outline" size={20} color={colors.sage} style={styles.inputIcon} />
              <TextInput
                value={password}
                onChangeText={t => {
                  setPassword(t);
                  setError(null);
                }}
                secureTextEntry={!showPassword}
                style={styles.input}
                placeholder="Your password"
                placeholderTextColor={colors.textMuted}
                underlineColor="transparent"
                activeUnderlineColor="transparent"
                cursorColor={colors.dark}
                selectionColor={colors.sage + '40'}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
                <MaterialCommunityIcons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.sage}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.checkRow}
              onPress={() => setUnderstood(!understood)}
              activeOpacity={0.7}
              accessibilityRole="checkbox"
              accessibilityState={{checked: understood}}>
              <MaterialCommunityIcons
                name={understood ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={22}
                color={understood ? colors.error : colors.sage}
              />
              <Text style={styles.checkText}>
                I understand that my account and data will be permanently deleted.
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.deleteButton, !canDelete && styles.deleteButtonDisabled]}
            onPress={handleDelete}
            disabled={!canDelete}
            activeOpacity={0.85}>
            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.deleteButtonText}>Delete My Account</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  flex: {flex: 1},
  scroll: {padding: spacing.md, paddingBottom: spacing.xxl},
  warningIcon: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FDECEC',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  title: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  subtitle: {
    fontSize: typography.sm,
    color: colors.sage,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  cardTitle: {fontSize: typography.base, fontWeight: typography.semibold, color: colors.dark, marginBottom: spacing.sm},
  listRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4},
  listText: {flex: 1, fontSize: typography.sm, color: colors.dark},
  note: {fontSize: typography.xs, color: colors.sage, marginTop: spacing.sm, lineHeight: 16},
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FDECEC',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {flex: 1, fontSize: typography.sm, color: colors.error},
  inputLabel: {fontSize: typography.sm, fontWeight: typography.medium, color: colors.dark, marginBottom: spacing.sm},
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background,
  },
  inputIcon: {marginLeft: spacing.md},
  input: {flex: 1, backgroundColor: 'transparent', fontSize: typography.base, height: 48},
  eyeButton: {padding: spacing.md},
  checkRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md},
  checkText: {flex: 1, fontSize: typography.sm, color: colors.dark},
  deleteButton: {
    backgroundColor: colors.error,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  deleteButtonDisabled: {opacity: 0.4},
  doneContainer: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg},
  doneButton: {
    backgroundColor: colors.dark,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxl,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  deleteButtonText: {color: colors.white, fontSize: typography.base, fontWeight: typography.semibold},
});

export default DeleteAccountScreen;
