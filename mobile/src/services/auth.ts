import * as WebBrowser from 'expo-web-browser';
import type { Session, User } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { supabase, supabaseEmailOtp } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export const AUTH_REDIRECT_URI = 'studentdeals://auth/callback';

export function getAuthRedirectUri(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const prefix = window.location.pathname.startsWith('/student-deals-agent')
      ? '/student-deals-agent'
      : '';
    return `${window.location.origin}${prefix}/auth/callback`;
  }
  return AUTH_REDIRECT_URI;
}

export interface AuthOutcome {
  user?: User;
  session?: Session | null;
  needsEmailConfirmation?: boolean;
  cancelled?: boolean;
}

export function extractAuthParamsFromUrl(url: string): {
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  error: string | null;
  errorDescription: string | null;
} {
  try {
    const parsed = new URL(url);
    const queryParams = parsed.searchParams;
    const hashRaw = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
    const hashParams = new URLSearchParams(hashRaw);

    return {
      code: queryParams.get('code') ?? hashParams.get('code'),
      accessToken: hashParams.get('access_token') ?? queryParams.get('access_token'),
      refreshToken: hashParams.get('refresh_token') ?? queryParams.get('refresh_token'),
      error: queryParams.get('error') ?? hashParams.get('error'),
      errorDescription:
        queryParams.get('error_description') ?? hashParams.get('error_description'),
    };
  } catch {
    return {
      code: null,
      accessToken: null,
      refreshToken: null,
      error: null,
      errorDescription: null,
    };
  }
}

const handledAuthCodes = new Set<string>();

export async function completeAuthFromUrl(url: string): Promise<AuthOutcome | null> {
  const params = extractAuthParamsFromUrl(url);

  if (params.error) {
    throw new Error(params.errorDescription || params.error);
  }

  if (params.code) {
    if (handledAuthCodes.has(params.code)) {
      const { data } = await supabase.auth.getSession();
      return { user: data.session?.user, session: data.session };
    }
    handledAuthCodes.add(params.code);
    const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error) {
      handledAuthCodes.delete(params.code);
      throw new Error(error.message);
    }
    return { user: data.user ?? undefined, session: data.session };
  }

  if (params.accessToken && params.refreshToken) {
    const { data, error } = await supabase.auth.setSession({
      access_token: params.accessToken,
      refresh_token: params.refreshToken,
    });
    if (error) {
      throw new Error(error.message);
    }
    return { user: data.user ?? undefined, session: data.session };
  }

  return null;
}

export async function signInWithGoogle(): Promise<AuthOutcome> {
  const redirectTo = getAuthRedirectUri();

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }
    if (!data?.url) {
      throw new Error('Could not generate Google sign-in link.');
    }

    window.location.assign(data.url);
    return { cancelled: true };
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes('provider') && error.message.toLowerCase().includes('enabled')) {
      throw new Error(
        'Google Sign-In is ready in the app — enable the Google provider in your Supabase Auth dashboard with your Google Client ID & Secret.'
      );
    }
    throw new Error(error.message);
  }

  if (!data?.url) {
    throw new Error('Could not generate Google sign-in link.');
  }

  // Pre-flight check so an unconfigured provider surfaces a clean error instead of a raw 400 JSON page
  try {
    const preflight = await fetch(data.url, { method: 'GET', redirect: 'manual' });
    if (preflight.status === 400) {
      const errBody = await preflight.text().catch(() => '');
      if (errBody.toLowerCase().includes('not enabled') || errBody.toLowerCase().includes('unsupported provider')) {
        throw new Error(
          'Google Sign-In is not enabled in Supabase yet. Enable Google under Supabase Auth → Providers and add your Google OAuth Client ID & Secret.'
        );
      }
      throw new Error('Google Sign-In returned HTTP 400. Check your Supabase Google OAuth configuration.');
    }
  } catch (preErr) {
    if (preErr instanceof Error && (preErr.message.includes('Google Sign-In') || preErr.message.includes('Supabase'))) {
      throw preErr;
    }
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, AUTH_REDIRECT_URI, {
    showInRecents: true,
  });

  if (result.type === 'cancel' || result.type === 'dismiss') {
    return { cancelled: true };
  }

  if (result.type === 'success' && result.url) {
    const completed = await completeAuthFromUrl(result.url);
    if (completed?.user || completed?.session) {
      return completed;
    }
  }

  // Fallback: check whether session was updated via Auth state or URL handler
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session) {
    return { user: sessionData.session.user, session: sessionData.session };
  }

  throw new Error('Google sign-in did not complete. Check your Supabase Google OAuth credentials.');
}

export async function signUpWithEmail(
  email: string,
  password: string,
  name?: string
): Promise<AuthOutcome> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = (name ?? '').trim();

  const { data, error } = await supabaseEmailOtp.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: cleanName ? { full_name: cleanName } : undefined,
      emailRedirectTo: getAuthRedirectUri(),
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  if (data.session?.access_token && data.session?.refresh_token) {
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  }

  return {
    user: data.user ?? undefined,
    session: data.session,
    needsEmailConfirmation: Boolean(data.user && !data.session),
  };
}

export async function verifyEmailSignupCode(
  email: string,
  code: string
): Promise<AuthOutcome> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = code.replace(/\s+/g, '').trim();
  if (cleanToken.length < 6) {
    throw new Error('Enter the 6-digit verification code sent to your email.');
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'signup',
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    user: data.user ?? undefined,
    session: data.session,
  };
}

export async function resendSignupCode(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const { error } = await supabaseEmailOtp.auth.resend({
    type: 'signup',
    email: cleanEmail,
    options: { emailRedirectTo: getAuthRedirectUri() },
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthOutcome> {
  const cleanEmail = email.trim().toLowerCase();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    user: data.user ?? undefined,
    session: data.session,
  };
}

export async function sendPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Enter your account email first to reset your password.');
  }
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: getAuthRedirectUri(),
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function signOutSupabase(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } catch {
    // Allow local sign-out even when offline
  }
}

export async function deleteSupabaseAccount(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    const { error } = await supabase.functions.invoke('delete-account', {
      method: 'POST',
    });
    if (error) {
      throw new Error(error.message || 'Could not delete cloud account.');
    }
  }
  await signOutSupabase();
}

export async function getCurrentAuthUser(): Promise<User | null> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const userRes = await supabase.auth.getUser();
  return userRes.data.user ?? data.session.user;
}
