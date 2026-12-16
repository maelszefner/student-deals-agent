import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { supabase } from '@/lib/supabase';
import { completeAuthFromUrl } from '@/services/auth';
import { hydrateAllFromCloud } from '@/services/cloudSync';
import { SnitchTheme } from '@/theme';

export default function AuthCallbackScreen() {
  const incomingUrl = Linking.useURL();

  useEffect(() => {
    let active = true;

    const finishCallback = async () => {
      try {
        // Give WebBrowser.openAuthSessionAsync a brief moment to complete PKCE exchange first
        await new Promise((resolve) => setTimeout(resolve, 250));

        const { data: existing } = await supabase.auth.getSession();
        if (!existing.session) {
          const webUrl =
            Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : null;
          const hasTokensInIncoming = Boolean(
            incomingUrl && (incomingUrl.includes('code=') || incomingUrl.includes('access_token='))
          );
          const urlToProcess =
            (hasTokensInIncoming ? incomingUrl : webUrl) ||
            incomingUrl ||
            (await Linking.getInitialURL().catch(() => null));
          if (urlToProcess) {
            await completeAuthFromUrl(urlToProcess).catch(() => {});
          }
        }

        const { data: after } = await supabase.auth.getSession();
        if (after.session) {
          await hydrateAllFromCloud().catch(() => {});
        }
      } finally {
        if (active) {
          router.replace('/');
        }
      }
    };

    void finishCallback();
    return () => {
      active = false;
    };
  }, [incomingUrl]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={SnitchTheme.ink} />
      <Text style={styles.label}>Finishing sign-in...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
