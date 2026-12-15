import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerStyle: {
            backgroundColor: '#FFFFFF',
          },
          headerTitleStyle: {
            fontWeight: '700',
            color: '#0F172A',
            fontSize: 18,
          },
          headerShadowVisible: false,
          tabBarActiveTintColor: '#059669',
          tabBarInactiveTintColor: '#64748B',
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopColor: '#E2E8F0',
            height: 62,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Current Deals',
            tabBarLabel: 'Deals',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'pricetag' : 'pricetag-outline'}
                size={size}
                color={typeof color === 'string' ? color : focused ? '#059669' : '#64748B'}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="recipes"
          options={{
            title: 'Student Recipes',
            tabBarLabel: 'Recipes',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'restaurant' : 'restaurant-outline'}
                size={size}
                color={typeof color === 'string' ? color : focused ? '#059669' : '#64748B'}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="setup"
          options={{
            title: 'Setup & Sync',
            tabBarLabel: 'Setup',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'settings' : 'settings-outline'}
                size={size}
                color={typeof color === 'string' ? color : focused ? '#059669' : '#64748B'}
              />
            ),
          }}
        />
      </Tabs>
    </>
  );
}
