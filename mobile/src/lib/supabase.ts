import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://jlsfrrsgzlcxmhkmdgpb.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_ixjh45kpO-mgAB7DGLsZAw_RQY540Oa';

const isServerRender = Platform.OS === 'web' && typeof window === 'undefined';

const safeAuthStorage = isServerRender
  ? {
      getItem: async () => null,
      setItem: async () => {},
      removeItem: async () => {},
    }
  : AsyncStorage;

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: safeAuthStorage,
    autoRefreshToken: !isServerRender,
    persistSession: !isServerRender,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

/**
 * Implicit-flow helper client used for email signup & resend OTP requests.
 * With `flowType: 'pkce'`, GoTrue attaches a `code_challenge` and stores a
 * `pkce_`-prefixed confirmation token hash, which causes 6-digit `verifyOtp`
 * calls to fail with "token has expired or is invalid".
 */
export const supabaseEmailOtp = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: safeAuthStorage,
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    flowType: 'implicit',
    storageKey: 'snatch-email-otp-helper',
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
