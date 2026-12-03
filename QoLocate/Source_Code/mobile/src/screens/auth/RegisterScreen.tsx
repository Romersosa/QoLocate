import React, {useState} from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Image,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import {Text, TextInput} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {AuthStackParamList} from '../../types';
import {authService} from '../../services/authService';
import {GENDER_OPTIONS} from '../../constants';
import Checkbox from '../../components/common/Checkbox';
import PasswordRequirements from '../../components/common/PasswordRequirements';
import {isPasswordValid, describePasswordProblems} from '../../utils/passwordPolicy';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';

type RegisterScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  'Register'
>;

interface Props {
  navigation: RegisterScreenNavigationProp;
}

const RegisterScreen: React.FC<Props> = ({navigation}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [genderMenuOpen, setGenderMenuOpen] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [dataConsent, setDataConsent] = useState(false);
  // Only outline the unchecked boxes once they've actually tried to submit —
  // showing red before that would scold them for nothing.
  const [consentTouched, setConsentTouched] = useState(false);
  // Same idea for the password checklist: stay neutral until they submit.
  const [passwordTouched, setPasswordTouched] = useState(false);

  const selectedGenderLabel =
    GENDER_OPTIONS.find(o => o.value === gender)?.label ?? '';

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim() || !gender || !email || !password || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (!isPasswordValid(password)) {
      setPasswordTouched(true);
      setError(describePasswordProblems(password));
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!agreedToTerms || !dataConsent) {
      setConsentTouched(true);
      setError(
        'Please read and accept both statements below before creating your account.',
      );
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      const response = await authService.register(
        email,
        password,
        fullName,
        gender,
        dataConsent,
      );
      navigation.navigate('OtpVerification', {email: response.email});
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {/* Header */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons
              name="arrow-left"
              size={24}
              color={colors.dark}
            />
          </TouchableOpacity>

          <View style={styles.brandSection}>
            <View style={styles.logoHalo}>
              <Image
                source={require('../../../assets/images/icon-nobg.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>
              Join us to discover your ideal city
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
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

            <View style={styles.nameRow}>
              <View style={[styles.inputContainer, styles.nameField]}>
                <Text style={styles.inputLabel}>First Name</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    autoCapitalize="words"
                    style={styles.input}
                    placeholderTextColor={colors.textMuted}
                    placeholder="First Name"
                    underlineColor="transparent"
                    activeUnderlineColor="transparent"
                    cursorColor={colors.dark}
                    selectionColor={colors.sage + '40'}
                  />
                </View>
              </View>
              <View style={[styles.inputContainer, styles.nameField]}>
                <Text style={styles.inputLabel}>Last Name</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    value={lastName}
                    onChangeText={setLastName}
                    autoCapitalize="words"
                    style={styles.input}
                    placeholderTextColor={colors.textMuted}
                    placeholder="Last Name"
                    underlineColor="transparent"
                    activeUnderlineColor="transparent"
                    cursorColor={colors.dark}
                    selectionColor={colors.sage + '40'}
                  />
                </View>
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Gender</Text>
              <TouchableOpacity
                onPress={() => setGenderMenuOpen(true)}
                activeOpacity={0.85}
                style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="account-circle-outline"
                  size={20}
                  color={colors.sage}
                  style={styles.inputIcon}
                />
                <Text
                  style={[
                    styles.dropdownValue,
                    !gender && styles.dropdownPlaceholder,
                  ]}>
                  {selectedGenderLabel || 'Select your gender'}
                </Text>
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={22}
                  color={colors.sage}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Email</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="email-outline"
                  size={20}
                  color={colors.sage}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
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

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="lock-outline"
                  size={20}
                  color={colors.sage}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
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
                password={password}
                showErrors={passwordTouched}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Confirm Password</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="lock-check-outline"
                  size={20}
                  color={colors.sage}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  style={styles.input}
                  placeholderTextColor={colors.textMuted}
                  placeholder="Re-enter your password"
                  underlineColor="transparent"
                  activeUnderlineColor="transparent"
                  cursorColor={colors.dark}
                  selectionColor={colors.sage + '40'}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={styles.eyeButton}>
                  <MaterialCommunityIcons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.sage}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.consentBlock}>
              <Checkbox
                checked={agreedToTerms}
                onToggle={() => setAgreedToTerms(!agreedToTerms)}
                invalid={consentTouched}>
                <Text style={styles.consentLabel}>
                  I have read and agree to the{' '}
                  <Text
                    style={styles.termsLink}
                    onPress={() => navigation.navigate('TermsOfService')}>
                    Terms of Service
                  </Text>{' '}
                  and{' '}
                  <Text
                    style={styles.termsLink}
                    onPress={() => navigation.navigate('PrivacyPolicy')}>
                    Privacy Policy
                  </Text>
                  , and I confirm I am at least 18 years old.
                </Text>
              </Checkbox>

              <Checkbox
                checked={dataConsent}
                onToggle={() => setDataConsent(!dataConsent)}
                invalid={consentTouched}>
                <Text style={styles.consentLabel}>
                  I consent to QoLocate processing my personal information —
                  including my relationship status, which the Data Privacy Act
                  treats as sensitive — to generate my recommendations.
                </Text>
              </Checkbox>
            </View>

            <TouchableOpacity
              style={[styles.registerButton, loading && styles.registerButtonDisabled]}
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.8}>
              {loading ? (
                <ActivityIndicator size="small" color={colors.dark} />
              ) : (
                <Text style={styles.registerButtonText}>Create Account</Text>
              )}
            </TouchableOpacity>

            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>Sign in</Text>
              </TouchableOpacity>
            </View>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={genderMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGenderMenuOpen(false)}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setGenderMenuOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Select Gender</Text>
            {GENDER_OPTIONS.map(opt => {
              const selected = gender === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    setGender(opt.value);
                    setGenderMenuOpen(false);
                  }}
                  activeOpacity={0.8}
                  style={[
                    styles.modalOption,
                    selected && styles.modalOptionSelected,
                  ]}>
                  <Text
                    style={[
                      styles.modalOptionText,
                      selected && styles.modalOptionTextSelected,
                    ]}>
                    {opt.label}
                  </Text>
                  {selected && (
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={22}
                      color={colors.dark}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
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
  scrollContent: {
    flexGrow: 1,
    padding: spacing.lg,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -spacing.sm,
    marginBottom: spacing.md,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoHalo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    ...shadows.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  logoImage: {
    width: 88,
    height: 88,
  },
  title: {
    fontSize: typography.xxxl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginBottom: spacing.xs,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: typography.base,
    color: colors.sage,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl + 4,
    padding: spacing.lg,
    ...shadows.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.lg,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(229, 115, 115, 0.1)',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  errorText: {
    color: colors.error,
    marginLeft: spacing.sm,
    fontSize: typography.sm,
    flex: 1,
  },
  inputContainer: {
    marginBottom: spacing.md,
  },
  nameRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  nameField: {
    flex: 1,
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
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.md,
    minHeight: 54,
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
  dropdownValue: {
    flex: 1,
    fontSize: typography.base,
    color: colors.dark,
  },
  dropdownPlaceholder: {
    color: colors.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: borderRadius.xl + 8,
    borderTopRightRadius: borderRadius.xl + 8,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderLight,
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.sm,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.background,
  },
  modalOptionSelected: {
    backgroundColor: colors.mint + '30',
    borderWidth: 1,
    borderColor: colors.mint,
  },
  modalOptionText: {
    fontSize: typography.base,
    color: colors.sage,
    fontWeight: typography.medium,
  },
  modalOptionTextSelected: {
    color: colors.dark,
    fontWeight: typography.semibold,
  },
  registerButton: {
    backgroundColor: colors.mint,
    borderRadius: borderRadius.full,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
    ...shadows.sm,
  },
  registerButtonDisabled: {
    opacity: 0.7,
  },
  registerButtonText: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  loginText: {
    fontSize: typography.base,
    color: colors.sage,
  },
  loginLink: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  consentBlock: {
    marginTop: spacing.lg,
  },
  consentLabel: {
    fontSize: typography.sm,
    lineHeight: 20,
    color: colors.sage,
  },
  termsLink: {
    color: colors.dark,
    fontWeight: typography.medium,
  },
});

export default RegisterScreen;
