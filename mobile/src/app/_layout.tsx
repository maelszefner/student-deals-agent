import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

type SnitchTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

import { AuthOnboardingFlow, type FlowStep } from '@/components/AuthOnboardingFlow';
import { DEFAULT_CONFIG } from '@/config';
import { TabBarVisibilityProvider, useTabBarVisibility } from '@/context/TabBarVisibilityContext';
import { supabase } from '@/lib/supabase';
import { completeAuthFromUrl } from '@/services/auth';
import { hydrateAllFromCloud } from '@/services/cloudSync';
import { DEFAULT_USER_PROFILE, getUserProfile } from '@/services/profile';
import { fetchConfig, hasCompletedOnboarding } from '@/storage';
import { SnitchTheme, STICKER_CARD } from '@/theme';
import type { UserConfig, UserProfile } from '@/types';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

SplashScreen.preventAutoHideAsync().catch(() => {});

const TAB_META: Record<
  string,
  { label: string; activeIcon: keyof typeof Ionicons.glyphMap; inactiveIcon: keyof typeof Ionicons.glyphMap }
> = {
  index: { label: 'Deals', activeIcon: 'pricetag', inactiveIcon: 'pricetag-outline' },
  recipes: { label: 'Recipes', activeIcon: 'restaurant', inactiveIcon: 'restaurant-outline' },
  setup: { label: 'Setup', activeIcon: 'settings', inactiveIcon: 'settings-outline' },
};

function SnitchFloatingTabBar({ state, emitter, navigateToTab, insets }: SnitchTabBarProps) {
  const { translateY, opacity, isVisible, showTabBar } = useTabBarVisibility();
  const bottomOffset = Math.max(insets.bottom, 8) + 4;

  useEffect(() => {
    showTabBar();
  }, [state.index, showTabBar]);

  return (
    <Animated.View
      pointerEvents={isVisible ? 'box-none' : 'none'}
      style={[
        styles.floatingDockWrap,
        {
          bottom: bottomOffset,
          opacity,
          transform: [{ translateY }],
        },
      ]}>
      <View style={[styles.floatingCapsule, STICKER_CARD]}>
        {state.routes
          .filter((route) => Boolean(TAB_META[route.name]))
          .map((route) => {
            const index = state.routes.findIndex((r) => r.key === route.key);
            const isFocused = state.index === index;
            const meta = TAB_META[route.name];

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={[styles.tabPill, isFocused && styles.tabPillActive]}>
                <Ionicons
                  name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                  size={19}
                  color={SnitchTheme.ink}
                />
                <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}
      </View>
    </Animated.View>
  );
}

function AppNavigator() {
  const [showFlow, setShowFlow] = useState(false);
  const [flowStartStep, setFlowStartStep] = useState<FlowStep>('splash');
  const [initialConfig, setInitialConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [initialProfile, setInitialProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    let active = true;

    const bootstrapSession = async () => {
      const webHref =
        Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : null;
      const initialUrl = webHref || (await Linking.getInitialURL().catch(() => null));
      if (initialUrl && (initialUrl.includes('auth/callback') || initialUrl.includes('access_token=') || initialUrl.includes('code='))) {
        try {
          await completeAuthFromUrl(initialUrl);
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, '', cleanUrl);
          }
        } catch {
          // Ignore malformed initial auth callback
        }
      }

      const { data: sessionRes } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      let cloudOnboarded = false;
      if (sessionRes.session) {
        const hydrated = await hydrateAllFromCloud();
        cloudOnboarded = hydrated.onboardingCompleted;
      }

      const [done, cfg, prof] = await Promise.all([
        hasCompletedOnboarding(),
        fetchConfig(),
        getUserProfile(),
      ]);

      if (!active) return;
      setInitialConfig(cfg);
      setInitialProfile(prof);
      if (sessionRes.session && !cloudOnboarded && !done) {
        // Brand-new Google/Email user returned from OAuth redirect without completing onboarding:
        // start at 'intro' if we already have their Google name, otherwise 'name'.
        setFlowStartStep(prof.name.trim().length >= 2 ? 'intro' : 'name');
        setShowFlow(true);
      } else if (!prof.isSignedIn || !done) {
        setFlowStartStep('splash');
        setShowFlow(true);
      }
    };

    void bootstrapSession();

    const urlSub = Linking.addEventListener('url', ({ url }) => {
      if (!url) return;
      if (url.includes('auth/callback') || url.includes('access_token=') || url.includes('code=')) {
        void (async () => {
          try {
            const res = await completeAuthFromUrl(url);
            if (res?.session) {
              const hydrated = await hydrateAllFromCloud();
              if (!active) return;
              if (hydrated.profile) setInitialProfile(hydrated.profile);
              if (hydrated.config) setInitialConfig(hydrated.config);
              if (hydrated.onboardingCompleted) {
                setShowFlow(false);
              }
            }
          } catch {
            // Ignore failed deep link exchange
          }
        })();
      }
    });

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        void (async () => {
          const [cfg, prof] = await Promise.all([fetchConfig(), getUserProfile()]);
          if (!active) return;
          setInitialConfig(cfg);
          setInitialProfile(prof);
        })();
      } else if (event === 'SIGNED_IN' && session) {
        void (async () => {
          const hydrated = await hydrateAllFromCloud();
          if (!active) return;
          if (hydrated.profile) setInitialProfile(hydrated.profile);
          if (hydrated.config) setInitialConfig(hydrated.config);
        })();
      }
    });

    return () => {
      active = false;
      urlSub.remove();
      authSub.unsubscribe();
    };
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerShown: false,
        }}
        tabBar={(props) => <SnitchFloatingTabBar {...props} />}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="recipes" />
        <Tabs.Screen name="setup" />
        <Tabs.Screen name="auth/callback" options={{ href: null }} />
      </Tabs>

      <AuthOnboardingFlow
        visible={showFlow}
        initialProfile={initialProfile}
        initialConfig={initialConfig}
        startStep={flowStartStep}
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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <TabBarVisibilityProvider>
          <AppNavigator />
        </TabBarVisibilityProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  floatingDockWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  floatingCapsule: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    padding: 5,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: 999,
  },
  tabPillActive: {
    backgroundColor: SnitchTheme.lime,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.muted,
  },
  tabLabelActive: {
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
