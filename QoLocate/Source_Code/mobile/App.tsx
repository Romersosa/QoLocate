import React from 'react';
import {StatusBar} from 'expo-status-bar';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {PaperProvider, MD3LightTheme} from 'react-native-paper';
import RootNavigator from './src/navigation/RootNavigator';
import {colors} from './src/theme';

const App = (): React.JSX.Element => {
  // Custom theme based on the elegant color palette
  const customTheme = {
    ...MD3LightTheme,
    colors: {
      ...MD3LightTheme.colors,
      primary: colors.dark,
      onPrimary: colors.white,
      primaryContainer: colors.mint,
      onPrimaryContainer: colors.dark,
      secondary: colors.sage,
      onSecondary: colors.white,
      secondaryContainer: colors.mintLight,
      onSecondaryContainer: colors.dark,
      tertiary: colors.sage,
      surface: colors.white,
      onSurface: colors.dark,
      surfaceVariant: colors.background,
      onSurfaceVariant: colors.textSecondary,
      outline: colors.border,
      outlineVariant: colors.borderLight,
      background: colors.background,
      onBackground: colors.dark,
      elevation: {
        level0: colors.white,
        level1: colors.white,
        level2: colors.white,
        level3: colors.white,
        level4: colors.white,
        level5: colors.white,
      },
    },
    roundness: 12,
  };

  return (
    <SafeAreaProvider>
      <PaperProvider theme={customTheme}>
        <NavigationContainer>
          <StatusBar style="dark" />
          <RootNavigator />
        </NavigationContainer>
      </PaperProvider>
    </SafeAreaProvider>
  );
};

export default App;
