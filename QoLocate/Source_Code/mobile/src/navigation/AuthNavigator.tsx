import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {AuthStackParamList} from '../types';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import OtpVerificationScreen from '../screens/auth/OtpVerificationScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import PrivacyPolicyScreen from '../screens/settings/PrivacyPolicyScreen';
import TermsOfServiceScreen from '../screens/settings/TermsOfServiceScreen';
import {colors, typography} from '../theme';

const Stack = createNativeStackNavigator<AuthStackParamList>();

/**
 * The policy screens are registered here as well as in MainNavigator. Consent
 * given at registration has to be informed, and a user who has not signed in
 * yet cannot reach the Profile tab those screens otherwise live behind.
 */
const policyScreenOptions = (headerTitle: string) => ({
  headerShown: true,
  headerTitle,
  headerTitleAlign: 'center' as const,
  headerStyle: {backgroundColor: colors.white},
  headerTitleStyle: {
    fontWeight: typography.semibold,
    color: colors.dark,
    fontSize: typography.lg,
  },
  headerShadowVisible: false,
  headerTintColor: colors.dark,
});

const AuthNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={policyScreenOptions('Privacy Policy')}
      />
      <Stack.Screen
        name="TermsOfService"
        component={TermsOfServiceScreen}
        options={policyScreenOptions('Terms of Service')}
      />
    </Stack.Navigator>
  );
};

export default AuthNavigator;
