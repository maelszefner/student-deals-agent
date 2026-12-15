import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { OnboardingModal } from '@/components/OnboardingModal';
import { DEFAULT_CONFIG } from '@/config';
import { fetchConfig, hasCompletedOnboarding } from '@/storage';
import { SnitchTheme } from '@/theme';
import type { UserConfig } from '@/types';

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
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [initialConfig, setInitialConfig] = useState<UserConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    (async () => {
      const [done, cfg] = await Promise.all([hasCompletedOnboarding(), fetchConfig()]);
      setInitialConfig(cfg);
      if (!done) {
        setShowOnboarding(true);
      }
    })();
  }, []);

  // Raise bottom tab icons & labels cleanly above Android gesture/3-button navigation bars
  const bottomPad = Math.max(insets.bottom, 22) + 10;

  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerStyle: {
            backgroundColor: SnitchTheme.bg,
          },
          headerTitleStyle: {
            fontWeight: '900',
            color: SnitchTheme.text,
            fontSize: 18,
          },
          headerShadowVisible: false,
          tabBarActiveTintColor: SnitchTheme.lime,
          tabBarInactiveTintColor: SnitchTheme.dim,
          tabBarStyle: {
            backgroundColor: '#14141B',
            borderTopWidth: 2,
            borderTopColor: SnitchTheme.border,
            height: 62 + bottomPad,
            paddingTop: 10,
            paddingBottom: bottomPad,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '900',
            letterSpacing: 0.5,
            marginTop: 2,
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'SNITCHED DEALS',
            tabBarLabel: 'DEALS',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'pricetag' : 'pricetag-outline'}
                size={size}
                color={typeof color === 'string' ? color : focused ? SnitchTheme.lime : SnitchTheme.dim}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="recipes"
          options={{
            title: 'BUDGET RECIPES',
            tabBarLabel: 'RECIPES',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'restaurant' : 'restaurant-outline'}
                size={size}
                color={typeof color === 'string' ? color : focused ? SnitchTheme.lime : SnitchTheme.dim}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="setup"
          options={{
            title: 'RADAR & SETUP',
            tabBarLabel: 'SETUP',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'settings' : 'settings-outline'}
                size={size}
                color={typeof color === 'string' ? color : focused ? SnitchTheme.lime : SnitchTheme.dim}
              />
            ),
          }}
        />
      </Tabs>

      <OnboardingModal
        visible={showOnboarding}
        initialConfig={initialConfig}
        onComplete={(saved) => {
          setInitialConfig(saved);
          setShowOnboarding(false);
        }}
        onDismiss={() => setShowOnboarding(false)}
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
