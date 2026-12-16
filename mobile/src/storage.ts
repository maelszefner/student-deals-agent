import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as Updates from 'expo-updates';
import { PermissionsAndroid, Platform } from 'react-native';

import {
  DEFAULT_CONFIG,
  DEFAULT_DEALS_PAYLOAD,
  GITHUB_BRANCH,
  GITHUB_CONTENTS_CONFIG_URL,
  GITHUB_CONTENTS_PREFS_URL,
  GITHUB_WORKFLOW_DISPATCH_URL,
  RAW_CONFIG_URL,
  RAW_LATEST_URL,
} from '@/config';
import { supabase } from '@/lib/supabase';
import { syncConfigToCloud, syncOnboardingFlagToCloud } from '@/services/cloudSync';
import type {
  DealsPayload,
  SaveConfigResult,
  UserConfig,
  UserPreferencesPayload,
} from '@/types';

const CONFIG_STORAGE_KEY = 'student_deals_config_v1';
const DEALS_STORAGE_KEY = 'student_deals_latest_v1';
const GITHUB_TOKEN_STORAGE_KEY = 'student_deals_github_pat_v1';
const ONBOARDED_STORAGE_KEY = 'student_deals_onboarded_v1';
const USER_PREFS_STORAGE_KEY = 'student_deals_user_prefs_v1';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Pure-JS UTF-8 safe base64 encoder (avoids btoa failures on accented city names).
 */
export function encodeUtf8ToBase64(input: string): string {
  const utf8Bytes: number[] = [];
  for (let i = 0; i < input.length; i += 1) {
    let codePoint = input.charCodeAt(i);
    if (codePoint < 0x80) {
      utf8Bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      utf8Bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < input.length) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00);
        i += 1;
        utf8Bytes.push(
          0xf0 | (codePoint >> 18),
          0x80 | ((codePoint >> 12) & 0x3f),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f)
        );
      }
    } else {
      utf8Bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f)
      );
    }
  }

  let output = '';
  for (let i = 0; i < utf8Bytes.length; i += 3) {
    const b1 = utf8Bytes[i];
    const hasB2 = i + 1 < utf8Bytes.length;
    const hasB3 = i + 2 < utf8Bytes.length;
    const b2 = hasB2 ? utf8Bytes[i + 1] : 0;
    const b3 = hasB3 ? utf8Bytes[i + 2] : 0;
    const triplet = (b1 << 16) | (b2 << 8) | b3;

    output += BASE64_CHARS[(triplet >> 18) & 0x3f];
    output += BASE64_CHARS[(triplet >> 12) & 0x3f];
    output += hasB2 ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    output += hasB3 ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return output;
}

export async function fetchLatestDeals(): Promise<{ payload: DealsPayload; source: 'remote' | 'cache' | 'bundled' }> {
  try {
    const res = await fetch(`${RAW_LATEST_URL}?t=${Date.now()}`);
    if (res.ok) {
      const data = (await res.json()) as DealsPayload;
      if (Array.isArray(data.deals) && Array.isArray(data.recipes)) {
        await AsyncStorage.setItem(DEALS_STORAGE_KEY, JSON.stringify(data));
        return { payload: data, source: 'remote' };
      }
    }
  } catch {
    // Fall back to local cache or bundled sample data.
  }

  try {
    const cached = await AsyncStorage.getItem(DEALS_STORAGE_KEY);
    if (cached) {
      return { payload: JSON.parse(cached) as DealsPayload, source: 'cache' };
    }
  } catch {
    // Ignore storage read errors.
  }

  return { payload: DEFAULT_DEALS_PAYLOAD, source: 'bundled' };
}

export async function fetchConfig(): Promise<UserConfig> {
  let localConfig: Partial<UserConfig> | null = null;
  try {
    const raw = await AsyncStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      localConfig = JSON.parse(raw) as Partial<UserConfig>;
    }
  } catch {
    // Ignore local read error.
  }

  try {
    const res = await fetch(`${RAW_CONFIG_URL}?t=${Date.now()}`);
    if (res.ok) {
      const remoteConfig = (await res.json()) as UserConfig;
      const merged: UserConfig = {
        ...DEFAULT_CONFIG,
        ...remoteConfig,
        ...(localConfig ?? {}),
        // Preserve remote expoPushToken only if local doesn't have one yet
        expoPushToken: localConfig?.expoPushToken || remoteConfig.expoPushToken || '',
      };
      await AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch {
    // Fall back to local cache or default.
  }

  return {
    ...DEFAULT_CONFIG,
    ...(localConfig ?? {}),
  };
}

export async function getSavedGitHubToken(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(GITHUB_TOKEN_STORAGE_KEY)) ?? '';
  } catch {
    return '';
  }
}

export async function saveGitHubToken(token: string): Promise<void> {
  const trimmed = token.trim();
  if (!trimmed) {
    await AsyncStorage.removeItem(GITHUB_TOKEN_STORAGE_KEY);
    return;
  }
  await AsyncStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, trimmed);
}

async function putRepoJsonFile(
  contentsUrl: string,
  payload: unknown,
  commitMessage: string,
  token: string
): Promise<void> {
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  let existingSha: string | undefined;
  const getResp = await fetch(`${contentsUrl}?ref=${GITHUB_BRANCH}`, { headers });
  if (getResp.ok) {
    const existing = (await getResp.json()) as { sha?: string };
    existingSha = existing.sha;
  } else if (getResp.status !== 404) {
    const errText = await getResp.text();
    throw new Error(`GitHub read failed (${getResp.status}): ${errText}`);
  }

  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  const putBody: Record<string, string> = {
    message: commitMessage,
    content: encodeUtf8ToBase64(serialized),
    branch: GITHUB_BRANCH,
  };
  if (existingSha) {
    putBody.sha = existingSha;
  }

  const putResp = await fetch(contentsUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify(putBody),
  });

  if (!putResp.ok) {
    const errText = await putResp.text();
    throw new Error(`GitHub sync failed (${putResp.status}): ${errText}`);
  }
}

export async function saveConfig(config: UserConfig, githubToken?: string): Promise<SaveConfigResult> {
  const nextConfig: UserConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };

  await AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(nextConfig));
  await syncConfigToCloud(nextConfig);

  const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
  const isCloudSignedIn = Boolean(sessionData.session);

  const token = (githubToken ?? '').trim();
  if (!token) {
    return {
      savedLocally: true,
      syncedToGitHub: false,
      message: isCloudSignedIn
        ? 'Saved to device & synced to your Snatch cloud account!'
        : 'Saved locally on device. Sign in to sync across devices.',
    };
  }

  await putRepoJsonFile(
    GITHUB_CONTENTS_CONFIG_URL,
    nextConfig,
    'chore(config): update student deals settings from mobile app',
    token
  );

  return {
    savedLocally: true,
    syncedToGitHub: true,
    message: isCloudSignedIn
      ? 'Saved to Snatch cloud and synced to data/config.json on GitHub!'
      : 'Saved locally and synced to data/config.json on GitHub!',
  };
}

export async function saveUserPreferencesSnapshot(
  prefs: UserPreferencesPayload,
  githubToken?: string
): Promise<boolean> {
  await AsyncStorage.setItem(USER_PREFS_STORAGE_KEY, JSON.stringify(prefs));

  const token = (githubToken ?? '').trim();
  if (!token) return false;

  try {
    await putRepoJsonFile(
      GITHUB_CONTENTS_PREFS_URL,
      prefs,
      'chore(prefs): update taste weights and exploration candidates',
      token
    );
    return true;
  } catch {
    return false;
  }
}

export async function triggerWorkflowRun(githubToken: string): Promise<void> {
  const token = githubToken.trim();
  if (!token) {
    throw new Error('A GitHub token with Actions write permission is required to trigger the cloud agent.');
  }

  const resp = await fetch(GITHUB_WORKFLOW_DISPATCH_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ ref: GITHUB_BRANCH }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Workflow dispatch failed (${resp.status}): ${errText}`);
  }
}

export async function registerForPushNotificationsAsync(): Promise<{
  token: string | null;
  permissionGranted: boolean;
  canAskAgain: boolean;
  fcmConfigured: boolean;
  message: string;
}> {
  if (Platform.OS === 'web') {
    return {
      token: 'web-enabled',
      permissionGranted: true,
      canAskAgain: true,
      fcmConfigured: false,
      message: 'Deal alerts ready! Add Snatch to your iPhone Home Screen for the best experience.',
    };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('deals-alerts', {
      name: 'Weekly Deal Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#D2FF00',
    }).catch(() => {});
  }

  const existing = await Notifications.getPermissionsAsync();
  let finalStatus = existing.status;
  let canAskAgain = existing.canAskAgain ?? true;

  if (finalStatus !== 'granted') {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      try {
        const androidRes = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        if (androidRes === PermissionsAndroid.RESULTS.GRANTED) {
          finalStatus = Notifications.PermissionStatus.GRANTED;
        } else if (androidRes === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
          canAskAgain = false;
        }
      } catch {
        // Fall through to Expo Notifications request
      }
    }

    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
      canAskAgain = requested.canAskAgain ?? canAskAgain;
    }
  }

  if (finalStatus !== 'granted') {
    return {
      token: null,
      permissionGranted: false,
      canAskAgain,
      fcmConfigured: false,
      message: canAskAgain
        ? 'Notification permission was denied.'
        : 'Notifications are blocked in Android settings. Open Settings to enable them.',
    };
  }

  if (!Device.isDevice) {
    return {
      token: 'local-enabled',
      permissionGranted: true,
      canAskAgain: true,
      fcmConfigured: false,
      message: 'Notification permission granted! (Remote push token requires a physical device.)',
    };
  }

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) {
    return {
      token: 'local-enabled',
      permissionGranted: true,
      canAskAgain: true,
      fcmConfigured: false,
      message: 'Notifications enabled on this device!',
    };
  }

  try {
    const tokenData = await Promise.race([
      Notifications.getExpoPushTokenAsync({ projectId }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Push token request timed out')), 5000)
      ),
    ]);
    return {
      token: tokenData.data,
      permissionGranted: true,
      canAskAgain: true,
      fcmConfigured: true,
      message: 'Push notifications enabled! You will receive live drop alerts.',
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : '';
    const isFirebaseMissing =
      raw.toLowerCase().includes('firebase') ||
      raw.toLowerCase().includes('google services') ||
      raw.toLowerCase().includes('fcm');

    // Trigger a local confirmation notification so the user sees OS alerts work right away
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Snatch Deal Alerts Active',
        body: 'We will notify you when fresh supermarket discounts drop!',
      },
      trigger: null,
    }).catch(() => {});

    return {
      token: 'local-enabled',
      permissionGranted: true,
      canAskAgain: true,
      fcmConfigured: false,
      message: isFirebaseMissing
        ? 'Deal notifications enabled on this device! (Remote cloud push requires adding Firebase google-services.json in a future APK build.)'
        : 'Deal notifications enabled on this device!',
    };
  }
}

export async function checkOtaUpdateAsync(): Promise<string> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
    return 'Reloading latest web version...';
  }
  if (__DEV__) {
    return 'OTA updates are disabled in local development mode; available in EAS preview/production builds.';
  }

  const result = await Updates.checkForUpdateAsync();
  if (!result.isAvailable) {
    return 'You are already running the latest over-the-air update.';
  }

  await Updates.fetchUpdateAsync();
  await Updates.reloadAsync();
  return 'Update downloaded and restarting app...';
}

export async function hasCompletedOnboarding(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(ONBOARDED_STORAGE_KEY);
    return val === 'true';
  } catch {
    return false;
  }
}

export async function setOnboardingCompleted(done: boolean): Promise<void> {
  if (done) {
    await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, 'true');
  } else {
    await AsyncStorage.removeItem(ONBOARDED_STORAGE_KEY);
  }
  await syncOnboardingFlagToCloud(done);
}
