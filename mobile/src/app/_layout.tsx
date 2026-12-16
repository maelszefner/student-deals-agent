import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthOnboardingFlow } from '@/components/AuthOnboardingFlow';
import { DEFAULT_CONFIG } from '@/config';
import { DEFAULT_USER_PROFILE, getUserProfile } from '@/services/profile';
import { fetchConfig, hasCompletedOnboarding } from '@/storage';
import { SnitchTheme } from '@/theme';
import type { UserConfig, UserProfile } from '@/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppNavigator() {
  const insets = useSafeAreaInsets();
  const [showFlow, setShowFlow] = useState(false);
  const [initialConfig, setInitialConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [initialProfile, setInitialProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    (async () => {
      const [done, cfg, prof] = await Promise.all([
        hasCompletedOnboarding(),
        fetchConfig(),
        getUserProfile(),
      ]);
      setInitialConfig(cfg);
      setInitialProfile(prof);
      if (!prof.isSignedIn || !done) {
        setShowFlow(true);
      }
    })();
  }, []);

  const bottomPad = Math.max(insets.bottom, 22) + 10;

  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerStyle: {
            backgroundColor: SnitchTheme.bg,
          },
          headerTitleStyle: {
            fontWeight: '900',
            color: SnitchTheme.ink,
            fontSize: 19,
          },
          headerShadowVisible: false,
          tabBarActiveTintColor: SnitchTheme.ink,
          tabBarInactiveTintColor: SnitchTheme.muted,
          tabBarStyle: {
            backgroundColor: SnitchTheme.surface,
            borderTopWidth: 2.5,
            borderTopColor: SnitchTheme.ink,
            height: 62 + bottomPad,
            paddingTop: 10,
            paddingBottom: bottomPad,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '900',
            letterSpacing: 0.4,
            marginTop: 2,
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Snitched Deals',
            tabBarLabel: 'Deals',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'pricetag' : 'pricetag-outline'}
                size={size}
                color={typeof color === 'string' ? color : SnitchTheme.ink}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="recipes"
          options={{
            title: 'Meal Swipe',
            tabBarLabel: 'Recipes',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'restaurant' : 'restaurant-outline'}
                size={size}
                color={typeof color === 'string' ? color : SnitchTheme.ink}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="setup"
          options={{
            title: 'Profile & Radar',
            tabBarLabel: 'Setup',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'settings' : 'settings-outline'}
                size={size}
                color={typeof color === 'string' ? color : SnitchTheme.ink}
              />
            ),
          }}
        />
      </Tabs>

      <AuthOnboardingFlow
        visible={showFlow}
        initialProfile={initialProfile}
        initialConfig={initialConfig}
        startStep="splash"
        onComplete={(prof, cfg) => {
          setInitialProfile(prof);
          setInitialConfig(cfg);
          setShowFlow(false);
        }}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppNavigator />
    </SafeAreaProvider>
  );
}
