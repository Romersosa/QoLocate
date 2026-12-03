import React, {useState} from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {Text, TextInput} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {ProfileStackParamList} from '../../types';
import {authService} from '../../services/authService';
import PasswordRequirements from '../../components/common/PasswordRequirements';
import {isPasswordValid, describePasswordProblems} from '../../utils/passwordPolicy';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

type Props = NativeStackScreenProps<ProfileStackParamList, 'ChangePassword'>;

const ChangePasswordScreen: React.FC<Props> = ({navigation}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Unmet rules only turn red after a failed submit — see PasswordRequirements.
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    setError(null);

    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (!isPasswordValid(newPassword)) {
      setPasswordTouched(true);
      setError(describePasswordProblems(newPassword));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The two new passwords do not match.');
      return;
    }
    // Checked here as well as on the server so the common mistake costs no
    // round trip; the backend rejects it too and is the real guard.
    if (newPassword === currentPassword) {
      setError('Your new password must be different from your current one.');
      return;
    }

    setLoading(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setDone(true);
    } catch (e: any) {
      setError(e?.message ?? 'Could not change your password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.successContainer}>
          <MaterialCommunityIcons
            name="shield-check"
            size={64}
            color={colors.scoreExcellent}
          />
          <Text style={styles.title}>Password changed</Text>
          <Text style={styles.subtitle}>
            Your new password is now active. Use it the next time you sign in.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}>
            <Text style={styles.primaryButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.subtitle}>
            Confirm your current password, then choose a new one.
          </Text>

          {error && (
            <View style={styles.errorContainer}>
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={18}
                color={colors.error}
              />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.formCard}>
            {/* Current password */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Current password</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="lock-outline"
                  size={20}
                  color={colors.sage}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={currentPassword}
                  onChangeText={t => {
                    setCurrentPassword(t);
                    setError(null);
                  }}
                  secureTextEntry={!showCurrent}
                  style={styles.input}
                  placeholder="Your current password"
                  placeholderTextColor={colors.textMuted}
                  underlineColor="transparent"
                  activeUnderlineColor="transparent"
                  cursorColor={colors.dark}
                  selectionColor={colors.sage + '40'}
                />
                <TouchableOpacity
                  onPress={() => setShowCurrent(!showCurrent)}
                  style={styles.eyeButton}>
                  <MaterialCommunityIcons
                    name={showCurrent ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.sage}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* New password */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>New password</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="lock-plus-outline"
                  size={20}
                  color={colors.sage}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={newPassword}
                  onChangeText={t => {
                    setNewPassword(t);
                    setError(null);
                  }}
                  secureTextEntry={!showNew}
                  style={styles.input}
                  placeholder="Create a strong password"
                  placeholderTextColor={colors.textMuted}
                  underlineColor="transparent"
                  activeUnderlineColor="transparent"
                  cursorColor={colors.dark}
                  selectionColor={colors.sage + '40'}
                />
                <TouchableOpacity
                  onPress={() => setShowNew(!showNew)}
                  style={styles.eyeButton}>
                  <MaterialCommunityIcons
                    name={showNew ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.sage}
                  />
                </TouchableOpacity>
              </View>
              <PasswordRequirements
                password={newPassword}
                showErrors={passwordTouched}
              />
            </View>

            {/* Confirm password */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Confirm new password</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="lock-check-outline"
                  size={20}
                  color={colors.sage}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={confirmPassword}
                  onChangeText={t => {
                    setConfirmPassword(t);
                    setError(null);
                  }}
                  secureTextEntry={!showConfirm}
                  style={styles.input}
                  placeholder="Repeat your new password"
                  placeholderTextColor={colors.textMuted}
                  underlineColor="transparent"
                  activeUnderlineColor="transparent"
                  cursorColor={colors.dark}
                  selectionColor={colors.sage + '40'}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirm(!showConfirm)}
                  style={styles.eyeButton}>
                  <MaterialCommunityIcons
                    name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.sage}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.8}>
              {loading ? (
                <ActivityIndicator size="small" color={colors.dark} />
              ) : (
                <Text style={styles.primaryButtonText}>Change Password</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  keyboardView: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    fontSize: typography.xxl,
    fontWeight: typography.bold,
    color: colors.dark,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: typography.base,
    color: colors.sage,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(229, 115, 115, 0.1)',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  errorText: {
    color: colors.error,
    fontSize: typography.sm,
    flex: 1,
  },
  formCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  inputContainer: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: 'transparent',
    fontSize: typography.base,
    height: 52,
  },
  eyeButton: {
    padding: spacing.sm,
  },
  primaryButton: {
    backgroundColor: colors.mint,
    borderRadius: borderRadius.md,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
});

export default ChangePasswordScreen;
