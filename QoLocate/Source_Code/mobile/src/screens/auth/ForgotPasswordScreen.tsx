import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  TextInput as RNTextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import {Text, TextInput} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {AuthStackParamList} from '../../types';
import {authService} from '../../services/authService';
import PasswordRequirements from '../../components/common/PasswordRequirements';
import {isPasswordValid, describePasswordProblems} from '../../utils/passwordPolicy';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

const RESEND_COOLDOWN = 60;

const ForgotPasswordScreen: React.FC<Props> = ({navigation}) => {
  // Step 1: email; Step 2: OTP + new password
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  // Unmet rules only turn red after a submit attempt.
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const otpRefs = useRef<Array<React.ComponentRef<typeof RNTextInput> | null>>([]);

  // Countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // ── Step 1: Send OTP ──────────────────────────────────────────────────────
  const handleSendCode = async () => {
    if (!email.trim()) {
      setError('Please enter your email address');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await authService.forgotPassword(email.trim());
      setStep(2);
      setResendCooldown(RESEND_COOLDOWN);
    } catch (err: any) {
      setError(err.message || 'Could not send reset code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── OTP helpers ───────────────────────────────────────────────────────────
  const handleDigitChange = (text: string, index: number) => {
    const digit = text.replace(/[^0-9]/g, '').slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setError(null);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
    if (digit && index === 5) {
      const code = [...next.slice(0, 5), digit].join('');
      if (code.length === 6 && newPassword && confirmPassword) {
        handleReset(code);
      }
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      await authService.forgotPassword(email.trim());
      setDigits(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
      setResendCooldown(RESEND_COOLDOWN);
    } catch (err: any) {
      setError(err.message || 'Failed to resend. Please try again.');
    } finally {
      setResending(false);
    }
  };

  // ── Step 2: Reset password ────────────────────────────────────────────────
  const handleReset = async (codeOverride?: string) => {
    const code = codeOverride ?? digits.join('');
    if (code.length < 6) {
      setError('Please enter all 6 digits');
      return;
    }
    if (!newPassword) {
      setError('Please enter a new password');
      return;
    }
    if (!isPasswordValid(newPassword)) {
      setPasswordTouched(true);
      setError(describePasswordProblems(newPassword));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await authService.resetPassword(email.trim(), code, newPassword);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Reset failed. Please try again.');
      setDigits(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const maskedEmail = email.replace(/(.{2})(.*)(@.*)/, (_, a, b, c) =>
    a + '*'.repeat(Math.max(b.length, 3)) + c,
  );

  // ── Success state ─────────────────────────────────────────────────────────
  if (success) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.successContainer}>
          <Image
            source={require('../../../assets/images/icon-nobg.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.title}>Password Reset!</Text>
          <Text style={styles.subtitle}>
            Your password has been updated. You can now sign in with your new password.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.8}>
            <Text style={styles.primaryButtonText}>Back to Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          {/* Back button */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => (step === 2 ? setStep(1) : navigation.goBack())}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.dark} />
          </TouchableOpacity>

          {/* Logo */}
          <Image
            source={require('../../../assets/images/icon-nobg.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />

          <Text style={styles.title}>
            {step === 1 ? 'Forgot password?' : 'Check your email'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 1
              ? "Enter the email you registered with and we'll send you a reset code."
              : `We sent a 6-digit reset code to ${maskedEmail}`}
          </Text>

          {/* Error */}
          {error && (
            <View style={styles.errorContainer}>
              <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* ── STEP 1 ── */}
          {step === 1 && (
            <View style={styles.formCard}>
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Email address</Text>
                <View style={styles.inputWrapper}>
                  <MaterialCommunityIcons
                    name="email-outline"
                    size={20}
                    color={colors.sage}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    value={email}
                    onChangeText={t => {setEmail(t); setError(null);}}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    style={styles.input}
                    placeholderTextColor={colors.textMuted}
                    placeholder="you@example.com"
                    underlineColor="transparent"
                    activeUnderlineColor="transparent"
                    cursorColor={colors.dark}
                    selectionColor={colors.sage + '40'}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={handleSendCode}
                disabled={loading}
                activeOpacity={0.8}>
                {loading ? (
                  <ActivityIndicator size="small" color={colors.dark} />
                ) : (
                  <Text style={styles.primaryButtonText}>Send Reset Code</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => navigation.navigate('Login')}>
                <Text style={styles.linkText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── STEP 2 ── */}
          {step === 2 && (
            <View style={styles.formCard}>
              {/* OTP boxes */}
              <Text style={styles.inputLabel}>Reset code</Text>
              <View style={styles.otpRow}>
                {digits.map((digit, index) => (
                  <RNTextInput
                    key={index}
                    ref={ref => { otpRefs.current[index] = ref; }}
                    style={[
                      styles.otpInput,
                      digit ? styles.otpInputFilled : null,
                      error ? styles.otpInputError : null,
                    ]}
                    value={digit}
                    onChangeText={text => handleDigitChange(text, index)}
                    onKeyPress={({nativeEvent}) => handleKeyPress(nativeEvent.key, index)}
                    keyboardType="number-pad"
                    maxLength={1}
                    selectTextOnFocus
                    autoFocus={index === 0}
                  />
                ))}
              </View>

              {/* Resend */}
              <View style={styles.resendRow}>
                <Text style={styles.resendLabel}>Didn't receive it? </Text>
                {resendCooldown > 0 ? (
                  <Text style={styles.resendCooldown}>Resend in {resendCooldown}s</Text>
                ) : (
                  <TouchableOpacity onPress={handleResend} disabled={resending}>
                    {resending ? (
                      <ActivityIndicator size="small" color={colors.sage} />
                    ) : (
                      <Text style={styles.resendLink}>Resend code</Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>

              {/* New password */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>New password</Text>
                <View style={styles.inputWrapper}>
                  <MaterialCommunityIcons
                    name="lock-outline"
                    size={20}
                    color={colors.sage}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    value={newPassword}
                    onChangeText={t => {setNewPassword(t); setError(null);}}
                    secureTextEntry={!showPassword}
                    style={styles.input}
                    placeholderTextColor={colors.textMuted}
                    placeholder="Create a strong password"
                    underlineColor="transparent"
                    activeUnderlineColor="transparent"
                    cursorColor={colors.dark}
                    selectionColor={colors.sage + '40'}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeButton}>
                    <MaterialCommunityIcons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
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
                <Text style={styles.inputLabel}>Confirm password</Text>
                <View style={styles.inputWrapper}>
                  <MaterialCommunityIcons
                    name="lock-check-outline"
                    size={20}
                    color={colors.sage}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={t => {setConfirmPassword(t); setError(null);}}
                    secureTextEntry={!showConfirm}
                    style={styles.input}
                    placeholderTextColor={colors.textMuted}
                    placeholder="Repeat your new password"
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
                onPress={() => handleReset()}
                disabled={loading}
                activeOpacity={0.8}>
                {loading ? (
                  <ActivityIndicator size="small" color={colors.dark} />
                ) : (
                  <Text style={styles.primaryButtonText}>Reset Password</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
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
  backButton: {
    padding: spacing.xs,
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  logoImage: {
    width: 80,
    height: 80,
    alignSelf: 'center',
    marginBottom: spacing.lg,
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
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  otpInput: {
    width: 46,
    height: 54,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    textAlign: 'center',
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
    backgroundColor: colors.background,
  },
  otpInputFilled: {
    borderColor: colors.sage,
    backgroundColor: colors.mint,
  },
  otpInputError: {
    borderColor: colors.error,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  resendLabel: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  resendLink: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
    textDecorationLine: 'underline',
  },
  resendCooldown: {
    fontSize: typography.sm,
    color: colors.textMuted,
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
  linkRow: {
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  linkText: {
    fontSize: typography.base,
    color: colors.sage,
    fontWeight: typography.medium,
  },
  // Success screen
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
});

export default ForgotPasswordScreen;
