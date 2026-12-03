import React, {useEffect, useState} from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useAuthStore} from '../store';
import {RootStackParamList} from '../types';
import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import OnboardingWizard from '../screens/onboarding/OnboardingWizard';
import {ActivityIndicator, View, StyleSheet} from 'react-native';
import {colors} from '../theme';
import {authService} from '../services/authService';
import {useScoreRangesStore} from '../store/scoreRangesStore';

const Stack = createNativeStackNavigator<RootStackParamList>();

const RootNavigator: React.FC = () => {
  const {isAuthenticated, isLoading, token, setUser, setToken, loadPreferences, preferences} = useAuthStore();
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    // Fetch dynamic score ranges (non-blocking, falls back to defaults)
    useScoreRangesStore.getState().fetchRanges();

    const restoreSession = async () => {
      if (token && !isAuthenticated) {
        try {
          const user = await authService.getCurrentUser();
          setUser(user);
          await loadPreferences();
        } catch {
          // Token expired or invalid — clear it
          setToken(null);
        }
      }
      setIsRestoring(false);
    };
    restoreSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (isRestoring || isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.sage} />
      </View>
    );
  }

  const onboardingCompleted = preferences?.onboardingCompleted ?? false;

  return (
    // 'fade' instead of the default push/slide: these three screens are
    // entire separate app sections (not a logical stack), and a slide
    // transition between them is how a stale native screen from the
    // previous section gets a chance to flash back in on Android — see
    // the forgot-password onboarding-flash bug.
    <Stack.Navigator screenOptions={{headerShown: false, animation: 'fade'}}>
      {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      ) : !onboardingCompleted ? (
        <Stack.Screen name="Onboarding" component={OnboardingWizard} />
      ) : (
        <Stack.Screen name="Main" component={MainNavigator} />
      )}
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
  },
});

export default RootNavigator;
