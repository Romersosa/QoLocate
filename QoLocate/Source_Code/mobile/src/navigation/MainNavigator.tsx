import React, {useEffect} from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {View, StyleSheet, Text} from 'react-native';
import {MainTabParamList, HomeStackParamList, CompareStackParamList, ProfileStackParamList} from '../types';
import {colors, typography, spacing, borderRadius} from '../theme';

// Screens
import HomeScreen from '../screens/home/HomeScreen';
import CityDetailScreen from '../screens/city/CityDetailScreen';
import ExploreScreen from '../screens/home/ExploreScreen';
import CompareSelectScreen from '../screens/compare/CompareSelectScreen';
import CompareResultScreen from '../screens/compare/CompareResultScreen';
import CompareDomainDetailScreen from '../screens/compare/CompareDomainDetailScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import RecommendationsScreen from '../screens/recommendations/RecommendationsScreen';
import CityInsightsScreen from '../screens/insights/CityInsightsScreen';
import DomainDetailScreen from '../screens/city/DomainDetailScreen';
import CityFeedbackScreen from '../screens/feedback/CityFeedbackScreen';
import BarangayListScreen from '../screens/barangay/BarangayListScreen';
import DataSourcesScreen from '../screens/settings/DataSourcesScreen';
import ChangePasswordScreen from '../screens/settings/ChangePasswordScreen';
import PrivacyPolicyScreen from '../screens/settings/PrivacyPolicyScreen';
import TermsOfServiceScreen from '../screens/settings/TermsOfServiceScreen';
import AreaDetailScreen from '../screens/barangay/AreaDetailScreen';
import PremiumScreen from '../screens/premium/PremiumScreen';
import ShortlistsScreen from '../screens/premium/ShortlistsScreen';
import DeleteAccountScreen from '../screens/settings/DeleteAccountScreen';
import {useSubscriptionStore} from '../store/subscriptionStore';

const Tab = createBottomTabNavigator<MainTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const CompareStack = createNativeStackNavigator<CompareStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

const HomeStackNavigator: React.FC = () => {
  return (
    <HomeStack.Navigator
      screenOptions={{
        headerShown: true,
        headerTitleAlign: 'center',
        headerStyle: {
          backgroundColor: colors.white,
        },
        headerTitleStyle: {
          fontWeight: typography.semibold,
          color: colors.dark,
          fontSize: typography.lg,
        },
        headerShadowVisible: false,
        headerTintColor: colors.dark,
      }}>
      <HomeStack.Screen
        name="HomeScreen"
        component={HomeScreen}
        options={{headerShown: false}}
      />
      <HomeStack.Screen
        name="CityDetail"
        component={CityDetailScreen}
        options={{title: 'City Details'}}
      />
      <HomeStack.Screen
        name="CityInsights"
        component={CityInsightsScreen}
        options={{title: 'Metro Manila Insights'}}
      />
      <HomeStack.Screen
        name="DomainDetail"
        component={DomainDetailScreen}
        options={{title: 'Domain Details'}}
      />
      <HomeStack.Screen
        name="CityFeedback"
        component={CityFeedbackScreen}
        options={{headerShown: false}}
      />
      <HomeStack.Screen
        name="BarangayList"
        component={BarangayListScreen}
        options={{title: 'Explore Areas'}}
      />
      <HomeStack.Screen
        name="AreaDetail"
        component={AreaDetailScreen}
        options={{title: 'Area Details'}}
      />
      <HomeStack.Screen
        name="Premium"
        component={PremiumScreen}
        options={{title: 'Premium'}}
      />
    </HomeStack.Navigator>
  );
};

const CompareStackNavigator: React.FC = () => {
  return (
    <CompareStack.Navigator
      screenOptions={{
        headerShown: true,
        headerTitleAlign: 'center',
        headerStyle: {
          backgroundColor: colors.white,
        },
        headerTitleStyle: {
          fontWeight: typography.semibold,
          color: colors.dark,
          fontSize: typography.lg,
        },
        headerShadowVisible: false,
        headerTintColor: colors.dark,
      }}>
      <CompareStack.Screen
        name="CompareSelect"
        component={CompareSelectScreen}
        options={{title: 'Compare Cities'}}
      />
      <CompareStack.Screen
        name="CompareResult"
        component={CompareResultScreen}
        options={{title: 'Comparison'}}
      />
      <CompareStack.Screen
        name="CompareDomainDetail"
        component={CompareDomainDetailScreen}
        options={{title: 'Domain Comparison'}}
      />
      <CompareStack.Screen
        name="Premium"
        component={PremiumScreen}
        options={{title: 'Premium'}}
      />
    </CompareStack.Navigator>
  );
};

const ProfileStackNavigator: React.FC = () => {
  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerShown: false,
      }}>
      <ProfileStack.Screen name="ProfileHome" component={ProfileScreen} />
      <ProfileStack.Screen
        name="Recommendations"
        component={RecommendationsScreen}
        options={{headerShown: false}}
      />
      <ProfileStack.Screen
        name="CityDetail"
        component={CityDetailScreen}
        options={{
          headerShown: true,
          headerTitle: 'City Details',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="DomainDetail"
        component={DomainDetailScreen}
        options={{
          headerShown: true,
          headerTitle: 'Domain Details',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="CompareRecommendations"
        component={CompareResultScreen}
        options={{
          headerShown: true,
          headerTitle: 'Your Comparison',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="CompareRecommendationsDomain"
        component={CompareDomainDetailScreen}
        options={{
          headerShown: true,
          headerTitle: 'Domain Comparison',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="CityFeedback"
        component={CityFeedbackScreen}
        options={{headerShown: false}}
      />
      <ProfileStack.Screen
        name="BarangayList"
        component={BarangayListScreen}
        options={{
          headerShown: true,
          headerTitle: 'Explore Areas',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="AreaDetail"
        component={AreaDetailScreen}
        options={{
          headerShown: true,
          headerTitle: 'Area Details',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{
          headerShown: true,
          headerTitle: 'Change Password',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="DataSources"
        component={DataSourcesScreen}
        options={{
          headerShown: true,
          headerTitle: 'Data Sources',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={{
          headerShown: true,
          headerTitle: 'Privacy Policy',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="TermsOfService"
        component={TermsOfServiceScreen}
        options={{
          headerShown: true,
          headerTitle: 'Terms of Service',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="Premium"
        component={PremiumScreen}
        options={{
          headerShown: true,
          headerTitle: 'Premium',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="DeleteAccount"
        component={DeleteAccountScreen}
        options={{
          headerShown: true,
          headerTitle: 'Delete Account',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
      <ProfileStack.Screen
        name="Shortlists"
        component={ShortlistsScreen}
        options={{
          headerShown: true,
          headerTitle: 'Saved Shortlists',
          headerTitleAlign: 'center',
          headerStyle: {backgroundColor: colors.white},
          headerTitleStyle: {
            fontWeight: typography.semibold,
            color: colors.dark,
            fontSize: typography.lg,
          },
          headerShadowVisible: false,
          headerTintColor: colors.dark,
        }}
      />
    </ProfileStack.Navigator>
  );
};

// Custom Tab Icon with pill-style active state
const TabIcon = ({
  focused,
  iconName,
  label,
}: {
  focused: boolean;
  iconName: string;
  label: string;
}) => {
  if (focused) {
    return (
      <View style={styles.activePill}>
        <MaterialCommunityIcons
          name={iconName as any}
          size={20}
          color={colors.dark}
        />
        <Text style={styles.activeLabel}>{label}</Text>
      </View>
    );
  }

  return (
    <MaterialCommunityIcons
      name={iconName as any}
      size={22}
      color={colors.sageDark}
    />
  );
};

const MainNavigator: React.FC = () => {
  // Premium status and the shortlist belong to whoever just signed in: clear
  // the previous account's copy, then load this one's.
  useEffect(() => {
    const store = useSubscriptionStore.getState();
    store.reset();
    store.refresh();
    store.loadShortlist();
  }, []);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
      }}>
      <Tab.Screen
        name="Home"
        component={HomeStackNavigator}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon
              focused={focused}
              iconName={focused ? 'home' : 'home-outline'}
              label="Home"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Explore"
        component={ExploreScreen}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon
              focused={focused}
              iconName={focused ? 'map' : 'map-outline'}
              label="Explore"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Compare"
        component={CompareStackNavigator}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon
              focused={focused}
              iconName="compare-horizontal"
              label="Compare"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStackNavigator}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon
              focused={focused}
              iconName={focused ? 'account' : 'account-outline'}
              label="Profile"
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.mint,
    borderTopWidth: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: 65,
    paddingBottom: 8,
    paddingTop: 8,
    paddingHorizontal: spacing.sm,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    gap: spacing.xs,
  },
  activeLabel: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
});

export default MainNavigator;
