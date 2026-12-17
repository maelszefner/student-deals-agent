import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthOnboardingFlow, type FlowStep } from '@/components/AuthOnboardingFlow';
import { DEFAULT_CONFIG, GITHUB_OWNER, GITHUB_REPO } from '@/config';
import { useTabBarVisibility } from '@/context/TabBarVisibilityContext';
import { supabase } from '@/lib/supabase';
import { sendPasswordReset } from '@/services/auth';
import { hydrateAllFromCloud } from '@/services/cloudSync';
import {
  DEFAULT_USER_PROFILE,
  FOOD_LIKE_OPTIONS,
  deleteUserAccount,
  getUserProfile,
  signOutUser,
} from '@/services/profile';
import {
  checkOtaUpdateAsync,
  fetchConfig,
  getSavedGitHubToken,
  registerForPushNotificationsAsync,
  saveConfig,
  saveGitHubToken,
  triggerWorkflowRun,
} from '@/storage';
import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { ScheduleFrequency, UserConfig, UserProfile } from '@/types';

const ADMIN_EMAIL = 'maelszefner@gmail.com';

const FREQUENCY_LABEL: Record<ScheduleFrequency, string> = {
  daily: 'Every day (Daily drops)',
  twice_weekly: 'Twice a week (Mon & Thu)',
  weekly: 'Once a week (Mondays)',
};

export default function SetupScreen() {
  const insets = useSafeAreaInsets();
  const { handleScroll } = useTabBarVisibility();
  const [config, setConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [githubToken, setGithubToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [checkingOta, setCheckingOta] = useState(false);
  const [cloudSessionEmail, setCloudSessionEmail] = useState<string | null>(null);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [flowModal, setFlowModal] = useState<{
    visible: boolean;
    startStep: FlowStep;
    mode: 'onboarding' | 'radarOnly' | 'foodLikesOnly' | 'countryOnly' | 'frequencyOnly';
    locked: boolean;
  }>({
    visible: false,
    startStep: 'radarMap',
    mode: 'radarOnly',
    locked: false,
  });

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedConfig, savedPat, loadedProfile, sessionRes] = await Promise.all([
          fetchConfig(),
          getSavedGitHubToken(),
          getUserProfile(),
          supabase.auth.getSession().catch(() => ({ data: { session: null } })),
        ]);
        if (active) {
          setConfig(loadedConfig);
          setGithubToken(savedPat);
          setProfile(loadedProfile);
          setCloudSessionEmail(sessionRes.data.session?.user?.email ?? null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeEmail = (cloudSessionEmail || profile.email || '').trim().toLowerCase();
  const isAdmin = activeEmail === ADMIN_EMAIL;

  const handleEnablePush = async () => {
    try {
      const result = await registerForPushNotificationsAsync();
      if (result.permissionGranted && result.token) {
        const nextConfig: UserConfig = {
          ...config,
          expoPushToken: result.token,
          updatedAt: new Date().toISOString(),
        };
        setConfig(nextConfig);
        await saveConfig(nextConfig, githubToken);
        setStatusBanner({
          type: result.fcmConfigured ? 'success' : 'info',
          text: result.message,
        });
      } else {
        setStatusBanner({ type: 'info', text: result.message });
      }
    } catch (error) {
      setStatusBanner({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to register push notifications.',
      });
    }
  };

  const handleUpdatePassword = async () => {
    if (newPassword.length < 6) {
      setStatusBanner({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusBanner({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setUpdatingPassword(true);
    setStatusBanner(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setStatusBanner({
          type: 'error',
          text: 'Sign in with a Supabase cloud account first to update your password.',
        });
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        throw new Error(error.message);
      }
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
      setStatusBanner({ type: 'success', text: 'Password updated successfully!' });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update password.',
      });
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSendPasswordReset = async () => {
    const targetEmail = cloudSessionEmail || profile.email;
    if (!targetEmail || !targetEmail.includes('@')) {
      setStatusBanner({ type: 'error', text: 'No account email found to send a reset link.' });
      return;
    }
    setUpdatingPassword(true);
    setStatusBanner(null);
    try {
      await sendPasswordReset(targetEmail);
      setStatusBanner({
        type: 'success',
        text: `Password reset link sent to ${targetEmail}.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send reset link.',
      });
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleCloudSync = async () => {
    setSyncingCloud(true);
    setStatusBanner(null);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setCloudSessionEmail(null);
        setStatusBanner({
          type: 'info',
          text: 'No active cloud session — log out and sign in with Google or email to sync.',
        });
        return;
      }
      setCloudSessionEmail(data.session.user.email ?? null);
      const res = await hydrateAllFromCloud();
      if (res.profile) setProfile(res.profile);
      if (res.config) setConfig(res.config);
      setStatusBanner({
        type: 'success',
        text: `Synced account data from Supabase (${data.session.user.email || 'connected'})!`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cloud sync failed.',
      });
    } finally {
      setSyncingCloud(false);
    }
  };

  const executeLogOut = async () => {
    await signOutUser();
    setCloudSessionEmail(null);
    setProfile((prev) => ({ ...prev, isSignedIn: false }));
    setStatusBanner(null);
    setFlowModal({
      visible: true,
      startStep: 'splash',
      mode: 'onboarding',
      locked: true,
    });
  };

  const handleLogOut = () => {
    const message =
      'Your Supabase cloud profile, recipes, and supermarkets stay safely backed up for when you sign back in.';
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Log out of Snatch?\n\n${message}`)) {
        void executeLogOut();
      }
      return;
    }
    Alert.alert('Log out of Snatch?', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        onPress: () => {
          void executeLogOut();
        },
      },
    ]);
  };

  const executeDeleteAccount = async () => {
    try {
      await deleteUserAccount();
      setCloudSessionEmail(null);
      setProfile(DEFAULT_USER_PROFILE);
      setConfig(DEFAULT_CONFIG);
      setGithubToken('');
      setStatusBanner(null);
      setFlowModal({
        visible: true,
        startStep: 'splash',
        mode: 'onboarding',
        locked: true,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not delete cloud account.',
      });
    }
  };

  const handleDeleteAccount = () => {
    const message =
      'This permanently deletes your Snatch Supabase user, cloud profile, saved recipes, taste history, and local settings. This cannot be undone.';
    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm(`Delete account permanently?\n\n${message}`)
      ) {
        void executeDeleteAccount();
      }
      return;
    }
    Alert.alert('Delete account permanently?', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete account',
        style: 'destructive',
        onPress: () => {
          void executeDeleteAccount();
        },
      },
    ]);
  };

  // Admin-only actions
  const handleSaveGitHub = async () => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await saveGitHubToken(githubToken);
      const result = await saveConfig(config, githubToken);
      setStatusBanner({
        type: result.syncedToGitHub ? 'success' : 'info',
        text: result.message,
      });
    } catch (error) {
      setStatusBanner({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not sync GitHub settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerCloudAgent = async () => {
    setTriggering(true);
    setStatusBanner(null);
    try {
      await saveGitHubToken(githubToken);
      await triggerWorkflowRun(githubToken);
      setStatusBanner({
        type: 'success',
        text: 'Cloud agent triggered on GitHub Actions! Refresh Deals in ~1-2 minutes.',
      });
    } catch (error) {
      setStatusBanner({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to trigger workflow.',
      });
    } finally {
      setTriggering(false);
    }
  };

  const handleCheckOta = async () => {
    setCheckingOta(true);
    setStatusBanner(null);
    try {
      const msg = await checkOtaUpdateAsync();
      setStatusBanner({ type: 'info', text: msg });
    } catch (error) {
      setStatusBanner({
        type: 'error',
        text: error instanceof Error ? error.message : 'OTA update check failed.',
      });
    } finally {
      setCheckingOta(false);
    }
  };

  const handleClearFlyerCache = async () => {
    setClearingCache(true);
    setStatusBanner(null);
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter(
        (k) =>
          k.startsWith('snatch_flyers_region_') ||
          k === 'student_deals_latest_v1' ||
          k.startsWith('supermarkets_15km_')
      );
      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }
      setStatusBanner({
        type: 'success',
        text: `Cleared ${cacheKeys.length} cached flyer/store entries. Pull to refresh on Deals!`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not clear cache.',
      });
    } finally {
      setClearingCache(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={SnitchTheme.ink} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      onScroll={handleScroll}
      scrollEventThrottle={16}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, 16) + 8,
          paddingBottom: Math.max(insets.bottom, 16) + 84,
        },
      ]}>
      {statusBanner ? (
        <View
          style={[
            styles.banner,
            STICKER_SM,
            statusBanner.type === 'success'
              ? styles.bannerSuccess
              : statusBanner.type === 'error'
                ? styles.bannerError
                : styles.bannerInfo,
          ]}>
          <Text
            style={[
              styles.bannerText,
              statusBanner.type === 'error' && { color: '#FFFFFF' },
            ]}>
            {statusBanner.text}
          </Text>
        </View>
      ) : null}

      {/* PROFILE HEADER */}
      <View style={[styles.profileCard, STICKER_CARD]}>
        <View style={styles.profileRow}>
          <View style={[styles.avatarCircle, STICKER_SM]}>
            <Text style={styles.avatarLetter}>
              {(profile.name || 'S').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{profile.name || 'Student Chef'}</Text>
            <Text style={styles.profileMeta}>
              {cloudSessionEmail || profile.email || 'Signed in'} ·{' '}
              {profile.authProvider.toUpperCase()}
            </Text>
            <View style={styles.cloudPill}>
              <Ionicons
                name={cloudSessionEmail ? 'cloud-done' : 'phone-portrait-outline'}
                size={11}
                color={SnitchTheme.ink}
              />
              <Text style={styles.cloudPillText}>
                {cloudSessionEmail ? 'Supabase cloud synced' : 'Local device mode'}
              </Text>
            </View>
          </View>
          <Pressable onPress={handleLogOut} style={[styles.replayBtn, STICKER_SM]}>
            <Ionicons name="log-out-outline" size={13} color={SnitchTheme.ink} />
            <Text style={styles.replayBtnText}>Log out</Text>
          </Pressable>
        </View>
      </View>

      {/* PREFERENCES SHORTCUTS */}
      <Text style={styles.sectionKicker}>YOUR PREFERENCES</Text>

      <Pressable
        onPress={() =>
          setFlowModal({
            visible: true,
            startStep: 'radarMap',
            mode: 'radarOnly',
            locked: false,
          })
        }
        style={[styles.radarCtaCard, STICKER_CARD]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>Location & supermarkets</Text>
          <Text style={styles.radarCtaSub}>
            {config.city} · {config.radiusKm || 5} km · {config.supermarkets.length}{' '}
            {config.supermarkets.length === 1 ? 'store' : 'stores'}
          </Text>
        </View>
        <View style={[styles.radarIconBox, STICKER_SM]}>
          <Ionicons name="map-outline" size={20} color={SnitchTheme.ink} />
        </View>
      </Pressable>

      <Pressable
        onPress={() =>
          setFlowModal({
            visible: true,
            startStep: 'country',
            mode: 'countryOnly',
            locked: false,
          })
        }
        style={[styles.radarCtaCard, STICKER_CARD, { backgroundColor: SnitchTheme.surface }]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>Country & currency</Text>
          <Text style={styles.radarCtaSub}>
            {config.country || 'Spain'} · {config.currency || 'EUR'}
          </Text>
        </View>
        <View style={[styles.radarIconBox, STICKER_SM]}>
          <Ionicons name="cash-outline" size={20} color={SnitchTheme.ink} />
        </View>
      </Pressable>

      <Pressable
        onPress={() =>
          setFlowModal({
            visible: true,
            startStep: 'foodLikes',
            mode: 'foodLikesOnly',
            locked: false,
          })
        }
        style={[styles.radarCtaCard, STICKER_CARD, { backgroundColor: SnitchTheme.lavender }]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>Meal preferences</Text>
          <Text style={styles.radarCtaSub}>
            {profile.foodLikes.length > 0
              ? `${profile.foodLikes.length} cooking styles picked · ${FOOD_LIKE_OPTIONS.length} total`
              : `Explore ${FOOD_LIKE_OPTIONS.length} styles in the honeycomb wheel`}
          </Text>
        </View>
        <View style={[styles.radarIconBox, STICKER_SM]}>
          <Ionicons name="grid-outline" size={20} color={SnitchTheme.ink} />
        </View>
      </Pressable>

      <Pressable
        onPress={() =>
          setFlowModal({
            visible: true,
            startStep: 'frequency',
            mode: 'frequencyOnly',
            locked: false,
          })
        }
        style={[styles.radarCtaCard, STICKER_CARD, { backgroundColor: SnitchTheme.surface }]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>Agent drop schedule</Text>
          <Text style={styles.radarCtaSub}>
            {FREQUENCY_LABEL[config.frequency] ?? 'Once a week'}
          </Text>
        </View>
        <View style={[styles.radarIconBox, STICKER_SM]}>
          <Ionicons name="calendar-outline" size={20} color={SnitchTheme.ink} />
        </View>
      </Pressable>

      <Pressable
        onPress={() => void handleEnablePush()}
        style={[styles.radarCtaCard, STICKER_CARD, { backgroundColor: SnitchTheme.surface }]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>Deal notifications</Text>
          <Text style={styles.radarCtaSub}>
            {config.expoPushToken?.startsWith('ExponentPushToken[')
              ? 'Enabled (Cloud Push) · Tap to refresh token'
              : config.expoPushToken === 'local-enabled'
                ? 'Enabled on this device · Tap to refresh'
                : 'Tap to enable alerts for banger discounts'}
          </Text>
        </View>
        <View
          style={[
            styles.radarIconBox,
            STICKER_SM,
            config.expoPushToken ? { backgroundColor: SnitchTheme.lime } : undefined,
          ]}>
          <Ionicons
            name={config.expoPushToken ? 'notifications' : 'notifications-outline'}
            size={20}
            color={SnitchTheme.ink}
          />
        </View>
      </Pressable>

      {/* ACCOUNT MANAGER */}
      <Text style={styles.sectionKicker}>ACCOUNT MANAGER</Text>
      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>Security & cloud account</Text>
        <Text style={styles.cardSub}>
          Update your password, sync your cloud backup, or manage your Snatch account.
        </Text>

        <View style={styles.accountActionsStack}>
          <Pressable
            onPress={() => setShowPasswordForm((prev) => !prev)}
            style={[styles.accountWhiteBtn, STICKER_SM]}>
            <Ionicons name="key-outline" size={17} color={SnitchTheme.ink} />
            <Text style={styles.accountWhiteBtnText}>
              {showPasswordForm ? 'Hide password editor' : 'Change / set password'}
            </Text>
          </Pressable>

          {showPasswordForm ? (
            <View style={[styles.passwordCard, STICKER_SM]}>
              <Text style={styles.label}>NEW PASSWORD (6+ CHARS)</Text>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Enter new password"
                placeholderTextColor={SnitchTheme.muted}
                secureTextEntry
                autoCapitalize="none"
                style={[styles.input, STICKER_SM]}
              />

              <Text style={[styles.label, { marginTop: 10 }]}>CONFIRM PASSWORD</Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Repeat new password"
                placeholderTextColor={SnitchTheme.muted}
                secureTextEntry
                autoCapitalize="none"
                style={[styles.input, STICKER_SM]}
              />

              <Pressable
                onPress={() => void handleUpdatePassword()}
                disabled={updatingPassword}
                style={[styles.primaryBtn, STICKER_SM, { marginTop: 12 }]}>
                {updatingPassword ? (
                  <ActivityIndicator size="small" color={SnitchTheme.ink} />
                ) : (
                  <Text style={styles.primaryBtnText}>Update password</Text>
                )}
              </Pressable>

              <Pressable
                onPress={() => void handleSendPasswordReset()}
                disabled={updatingPassword}
                style={styles.resetLinkBtn}>
                <Text style={styles.resetLinkText}>Send password reset email instead</Text>
              </Pressable>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleCloudSync()}
            disabled={syncingCloud}
            style={[styles.accountWhiteBtn, STICKER_SM]}>
            {syncingCloud ? (
              <ActivityIndicator size="small" color={SnitchTheme.ink} />
            ) : (
              <Ionicons name="cloud-download-outline" size={17} color={SnitchTheme.ink} />
            )}
            <Text style={styles.accountWhiteBtnText}>Sync from Supabase cloud</Text>
          </Pressable>

          <Pressable onPress={handleLogOut} style={[styles.secondaryBtn, STICKER_SM]}>
            <Ionicons name="log-out-outline" size={17} color={SnitchTheme.ink} />
            <Text style={styles.secondaryBtnText}>Log out</Text>
          </Pressable>

          <Pressable onPress={handleDeleteAccount} style={[styles.deleteBtn, STICKER_SM]}>
            <Ionicons name="trash-outline" size={17} color="#FFFFFF" />
            <Text style={styles.deleteBtnText}>Delete account</Text>
          </Pressable>
        </View>
      </View>

      {/* OWNER-ONLY ADMIN PANEL */}
      {isAdmin ? (
        <>
          <View style={styles.adminHeaderRow}>
            <Text style={styles.sectionKicker}>ADMIN PANEL</Text>
            <View style={[styles.adminBadge, STICKER_SM]}>
              <Text style={styles.adminBadgeText}>OWNER ONLY</Text>
            </View>
          </View>

          <View style={[styles.card, STICKER_CARD, { backgroundColor: '#F3EEFF' }]}>
            <Text style={styles.cardTitle}>Beta controls & diagnostics</Text>
            <Text style={styles.cardSub}>
              Signed in as {activeEmail}. Runtime {Updates.runtimeVersion || 'dev'} · Channel{' '}
              {Updates.channel || 'local'}
              {Updates.updateId ? ` · ${Updates.updateId.slice(0, 8)}` : ''}
            </Text>

            <View style={styles.accountActionsStack}>
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => void handleCheckOta()}
                  disabled={checkingOta}
                  style={[styles.accountWhiteBtn, STICKER_SM, styles.flexBtn]}>
                  {checkingOta ? (
                    <ActivityIndicator size="small" color={SnitchTheme.ink} />
                  ) : (
                    <>
                      <Ionicons name="refresh-outline" size={16} color={SnitchTheme.ink} />
                      <Text style={styles.accountWhiteBtnText}>OTA update</Text>
                    </>
                  )}
                </Pressable>

                <Pressable
                  onPress={() =>
                    setFlowModal({
                      visible: true,
                      startStep: 'name',
                      mode: 'onboarding',
                      locked: false,
                    })
                  }
                  style={[styles.accountWhiteBtn, STICKER_SM, styles.flexBtn]}>
                  <Ionicons name="sparkles-outline" size={16} color={SnitchTheme.ink} />
                  <Text style={styles.accountWhiteBtnText}>Replay onboarding</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => void handleClearFlyerCache()}
                disabled={clearingCache}
                style={[styles.accountWhiteBtn, STICKER_SM]}>
                {clearingCache ? (
                  <ActivityIndicator size="small" color={SnitchTheme.ink} />
                ) : (
                  <Ionicons name="flash-outline" size={16} color={SnitchTheme.ink} />
                )}
                <Text style={styles.accountWhiteBtnText}>Clear flyer cache (force live pull)</Text>
              </Pressable>
            </View>

            <Text style={[styles.label, { marginTop: 14 }]}>
              GITHUB TOKEN ({GITHUB_OWNER}/{GITHUB_REPO})
            </Text>
            <TextInput
              style={[styles.input, STICKER_SM]}
              value={githubToken}
              onChangeText={setGithubToken}
              placeholder="github_pat_... (Contents & Actions: Read/Write)"
              placeholderTextColor={SnitchTheme.muted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={[styles.actionRow, { marginTop: 10 }]}>
              <Pressable
                onPress={() => void handleSaveGitHub()}
                disabled={saving}
                style={[styles.primaryBtn, STICKER_SM, styles.flexBtn, { marginTop: 0 }]}>
                {saving ? (
                  <ActivityIndicator size="small" color={SnitchTheme.ink} />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={16} color={SnitchTheme.ink} />
                    <Text style={styles.primaryBtnText}>Sync config</Text>
                  </>
                )}
              </Pressable>

              <Pressable
                onPress={() => void handleTriggerCloudAgent()}
                disabled={triggering}
                style={[styles.secondaryBtn, STICKER_SM, styles.flexBtn]}>
                {triggering ? (
                  <ActivityIndicator size="small" color={SnitchTheme.ink} />
                ) : (
                  <>
                    <Ionicons name="play-outline" size={16} color={SnitchTheme.ink} />
                    <Text style={styles.secondaryBtnText}>Run agent</Text>
                  </>
                )}
              </Pressable>
            </View>

            {config.expoPushToken ? (
              <Text style={styles.tokenText} numberOfLines={1}>
                Push token: {config.expoPushToken}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      <AuthOnboardingFlow
        visible={flowModal.visible}
        initialProfile={profile}
        initialConfig={config}
        startStep={flowModal.startStep}
        mode={flowModal.mode}
        onComplete={(prof, cfg) => {
          const prevMode = flowModal.mode;
          setProfile(prof);
          setConfig(cfg);
          setFlowModal({
            visible: false,
            startStep: 'radarMap',
            mode: 'radarOnly',
            locked: false,
          });
          void supabase.auth
            .getSession()
            .then(({ data }) => setCloudSessionEmail(data.session?.user?.email ?? null))
            .catch(() => {});

          const msg =
            prevMode === 'foodLikesOnly'
              ? `Saved ${prof.foodLikes.length} cooking styles to your meal engine!`
              : prevMode === 'countryOnly'
                ? `Updated country to ${cfg.country} (${cfg.currency})!`
                : prevMode === 'frequencyOnly'
                  ? `Drop schedule set to ${FREQUENCY_LABEL[cfg.frequency]}!`
                  : `Updated ${cfg.city} (${cfg.radiusKm} km) & ${cfg.supermarkets.length} supermarkets!`;
          setStatusBanner({ type: 'success', text: msg });
        }}
        onDismiss={
          flowModal.locked
            ? undefined
            : () =>
                setFlowModal({
                  visible: false,
                  startStep: 'radarMap',
                  mode: 'radarOnly',
                  locked: false,
                })
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  loadingScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: SnitchTheme.bg,
  },
  banner: {
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
  },
  bannerSuccess: {
    backgroundColor: SnitchTheme.lime,
  },
  bannerError: {
    backgroundColor: SnitchTheme.pink,
  },
  bannerInfo: {
    backgroundColor: SnitchTheme.lavender,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.ink,
    lineHeight: 18,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.muted,
    marginTop: 4,
    marginBottom: 8,
    marginLeft: 4,
  },
  profileCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    padding: 14,
    marginBottom: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  profileMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  cloudPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 5,
  },
  cloudPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  replayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  replayBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  radarCtaCard: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 24,
    padding: 15,
    marginBottom: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  radarCtaLeft: {
    flex: 1,
  },
  radarCtaTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 2,
  },
  radarCtaSub: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  radarIconBox: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    padding: 18,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    color: SnitchTheme.muted,
    marginBottom: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.muted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.ink,
  },
  passwordCard: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 22,
    padding: 14,
  },
  resetLinkBtn: {
    alignItems: 'center',
    paddingTop: 10,
  },
  resetLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.ink,
    textDecorationLine: 'underline',
  },
  tokenText: {
    fontSize: 11,
    color: SnitchTheme.muted,
    marginTop: 8,
    fontWeight: '700',
  },
  primaryBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  primaryBtnText: {
    color: SnitchTheme.ink,
    fontWeight: '900',
    fontSize: 14,
  },
  secondaryBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    color: SnitchTheme.ink,
    fontWeight: '900',
    fontSize: 13,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexBtn: {
    flex: 1,
  },
  accountActionsStack: {
    gap: 10,
  },
  accountWhiteBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  accountWhiteBtnText: {
    color: SnitchTheme.ink,
    fontWeight: '900',
    fontSize: 13,
  },
  deleteBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.pink,
    borderRadius: 999,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  deleteBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
  },
  adminHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 8,
  },
  adminBadge: {
    backgroundColor: SnitchTheme.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  adminBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.lime,
  },
});
