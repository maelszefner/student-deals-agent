import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthOnboardingFlow } from '@/components/AuthOnboardingFlow';
import {
  CURRENCY_OPTIONS,
  DEFAULT_CONFIG,
  GITHUB_OWNER,
  GITHUB_REPO,
  PRESET_SUPERMARKETS,
  RADIUS_OPTIONS,
} from '@/config';
import { useTabBarVisibility } from '@/context/TabBarVisibilityContext';
import {
  DEFAULT_USER_PROFILE,
  FOOD_LIKE_OPTIONS,
  deleteUserAccount,
  getUserProfile,
  signOutUser,
} from '@/services/profile';
import { supabase } from '@/lib/supabase';
import { hydrateAllFromCloud } from '@/services/cloudSync';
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

const FREQUENCY_OPTIONS: Array<{ value: ScheduleFrequency; label: string; hint: string }> = [
  { value: 'daily', label: 'Daily', hint: 'Every day' },
  { value: 'twice_weekly', label: '2x / wk', hint: 'Mon & Thu' },
  { value: 'weekly', label: 'Weekly', hint: 'Mondays' },
];

export default function SetupScreen() {
  const insets = useSafeAreaInsets();
  const { handleScroll } = useTabBarVisibility();
  const [config, setConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [customMarket, setCustomMarket] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [cloudSessionEmail, setCloudSessionEmail] = useState<string | null>(null);
  const [triggering, setTriggering] = useState(false);
  const [checkingOta, setCheckingOta] = useState(false);
  const [flowModal, setFlowModal] = useState<{
    visible: boolean;
    startStep: 'splash' | 'name' | 'radarMap' | 'foodLikes';
    locked: boolean;
  }>({ visible: false, startStep: 'radarMap', locked: false });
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

  const allMarkets = Array.from(new Set([...PRESET_SUPERMARKETS, ...config.supermarkets]));

  const toggleMarket = (market: string) => {
    setConfig((prev) => {
      const exists = prev.supermarkets.includes(market);
      const next = exists
        ? prev.supermarkets.filter((m) => m !== market)
        : [...prev.supermarkets, market];
      const nextConfig = { ...prev, supermarkets: next, updatedAt: new Date().toISOString() };
      void saveConfig(nextConfig);
      return nextConfig;
    });
  };

  const addCustomMarket = () => {
    const cleaned = customMarket.trim();
    if (!cleaned) return;
    if (!config.supermarkets.includes(cleaned)) {
      const nextConfig = {
        ...config,
        supermarkets: [...config.supermarkets, cleaned],
        updatedAt: new Date().toISOString(),
      };
      setConfig(nextConfig);
      void saveConfig(nextConfig);
    }
    setCustomMarket('');
  };

  const handleEnablePush = async () => {
    try {
      const result = await registerForPushNotificationsAsync();
      if (result.token) {
        setConfig((prev) => ({ ...prev, expoPushToken: result.token! }));
        setStatusBanner({ type: 'success', text: result.message });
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

  const handleSave = async () => {
    if (!config.city.trim() || !config.postalCode.trim()) {
      setStatusBanner({ type: 'error', text: 'Enter both your city and postal code.' });
      return;
    }
    if (config.supermarkets.length === 0) {
      setStatusBanner({ type: 'error', text: 'Select at least one nearby supermarket.' });
      return;
    }

    setSaving(true);
    setStatusBanner(null);
    try {
      await saveGitHubToken(githubToken);
      const result = await saveConfig(
        {
          ...config,
          city: config.city.trim(),
          postalCode: config.postalCode.trim(),
          country: config.country.trim() || 'Spain',
        },
        githubToken
      );
      setStatusBanner({
        type: result.syncedToGitHub ? 'success' : 'info',
        text: result.message,
      });
    } catch (error) {
      setStatusBanner({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not save settings.',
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

  const handleReplayOnboarding = () => {
    setFlowModal({ visible: true, startStep: 'name', locked: false });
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

  const handleLogOut = () => {
    Alert.alert(
      'Log out of Snatch?',
      'Your Supabase cloud profile, recipes, and supermarkets stay safely backed up for when you sign back in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          onPress: () => {
            void (async () => {
              await signOutUser();
              setCloudSessionEmail(null);
              setProfile((prev) => ({ ...prev, isSignedIn: false }));
              setStatusBanner(null);
              setFlowModal({ visible: true, startStep: 'splash', locked: true });
            })();
          },
        },
      ]
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account permanently?',
      'This permanently deletes your Snatch Supabase user, cloud profile, saved recipes, taste history, and local settings. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await deleteUserAccount();
                setCloudSessionEmail(null);
                setProfile(DEFAULT_USER_PROFILE);
                setConfig(DEFAULT_CONFIG);
                setGithubToken('');
                setStatusBanner(null);
                setFlowModal({ visible: true, startStep: 'splash', locked: true });
              } catch (err) {
                setStatusBanner({
                  type: 'error',
                  text: err instanceof Error ? err.message : 'Could not delete cloud account.',
                });
              }
            })();
          },
        },
      ]
    );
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
              {cloudSessionEmail || profile.email || 'Signed in'} · {profile.authProvider.toUpperCase()}
              {profile.alcoholOffersUnlocked ? ' · 18+' : ''}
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
          <Pressable
            onPress={handleLogOut}
            style={[styles.replayBtn, STICKER_SM]}>
            <Ionicons name="log-out-outline" size={13} color={SnitchTheme.ink} />
            <Text style={styles.replayBtnText}>Log out</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        onPress={() => setFlowModal({ visible: true, startStep: 'radarMap', locked: false })}
        style={[styles.radarCtaCard, STICKER_CARD]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>Open interactive store map</Text>
          <Text style={styles.radarCtaSub}>
            GPS + {config.radiusKm || 5} km radius around {config.city}
          </Text>
        </View>
        <View style={[styles.radarIconBox, STICKER_SM]}>
          <Ionicons name="radio" size={22} color={SnitchTheme.ink} />
        </View>
      </Pressable>

      <Pressable
        onPress={() => setFlowModal({ visible: true, startStep: 'foodLikes', locked: false })}
        style={[styles.radarCtaCard, STICKER_CARD, { backgroundColor: SnitchTheme.lavender }]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>Meal preferences</Text>
          <Text style={styles.radarCtaSub}>
            {profile.foodLikes.length > 0
              ? `${profile.foodLikes.length} cooking styles picked · Tap to explore ${FOOD_LIKE_OPTIONS.length} styles`
              : `Explore ${FOOD_LIKE_OPTIONS.length} cooking styles in the honeycomb picker`}
          </Text>
        </View>
        <View style={[styles.radarIconBox, STICKER_SM]}>
          <Ionicons name="grid" size={20} color={SnitchTheme.ink} />
        </View>
      </Pressable>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>Location, radius & currency</Text>
        <Text style={styles.label}>CITY</Text>
        <TextInput
          style={[styles.input, STICKER_SM]}
          value={config.city}
          onChangeText={(city) => setConfig((prev) => ({ ...prev, city }))}
          placeholder="e.g. Madrid"
          placeholderTextColor={SnitchTheme.muted}
        />

        <View style={styles.rowInputs}>
          <View style={styles.halfInput}>
            <Text style={styles.label}>POSTAL CODE</Text>
            <TextInput
              style={[styles.input, STICKER_SM]}
              value={config.postalCode}
              onChangeText={(postalCode) => setConfig((prev) => ({ ...prev, postalCode }))}
              placeholder="e.g. 28015"
              placeholderTextColor={SnitchTheme.muted}
            />
          </View>
          <View style={styles.halfInput}>
            <Text style={styles.label}>COUNTRY</Text>
            <TextInput
              style={[styles.input, STICKER_SM]}
              value={config.country}
              onChangeText={(country) => setConfig((prev) => ({ ...prev, country }))}
              placeholder="e.g. Spain"
              placeholderTextColor={SnitchTheme.muted}
            />
          </View>
        </View>

        <Text style={styles.label}>SEARCH RADIUS</Text>
        <View style={styles.segmentedRow}>
          {RADIUS_OPTIONS.map((opt) => {
            const active = (config.radiusKm || 5) === opt.km;
            return (
              <Pressable
                key={opt.km}
                onPress={() => setConfig((prev) => ({ ...prev, radiusKm: opt.km }))}
                style={[styles.segmentBtn, STICKER_SM, active && styles.segmentBtnActive]}>
                <Text style={styles.segmentLabel}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>CURRENCY</Text>
        <View style={styles.segmentedRow}>
          {CURRENCY_OPTIONS.map((opt) => {
            const active = config.currency === opt.code;
            return (
              <Pressable
                key={opt.code}
                onPress={() => setConfig((prev) => ({ ...prev, currency: opt.code }))}
                style={[styles.segmentBtn, STICKER_SM, active && styles.segmentBtnLavender]}>
                <Text style={styles.segmentLabel}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>Selected supermarkets</Text>
        <Text style={styles.cardSub}>
          The cloud agent hunts weekly flyers for these stores.
        </Text>

        <View style={styles.chipsWrap}>
          {allMarkets.map((market) => {
            const selected = config.supermarkets.includes(market);
            return (
              <Pressable
                key={market}
                onPress={() => toggleMarket(market)}
                style={[styles.marketChip, STICKER_SM, selected && styles.marketChipSelected]}>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'add-circle-outline'}
                  size={15}
                  color={SnitchTheme.ink}
                />
                <Text style={styles.marketChipText}>{market}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.addRow}>
          <TextInput
            style={[styles.input, styles.addInput, STICKER_SM]}
            value={customMarket}
            onChangeText={setCustomMarket}
            placeholder="Add another supermarket..."
            placeholderTextColor={SnitchTheme.muted}
          />
          <Pressable onPress={addCustomMarket} style={[styles.addBtn, STICKER_SM]}>
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>Agent schedule</Text>
        <View style={styles.segmentedRow}>
          {FREQUENCY_OPTIONS.map((opt) => {
            const active = config.frequency === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setConfig((prev) => ({ ...prev, frequency: opt.value }))}
                style={[styles.segmentBtn, STICKER_SM, active && styles.segmentBtnActive]}>
                <Text style={styles.segmentLabel}>{opt.label}</Text>
                <Text style={styles.segmentHint}>{opt.hint}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>Push alerts & GitHub sync</Text>
        <Text style={styles.cardSub}>
          Target: {GITHUB_OWNER}/{GITHUB_REPO} (data/config.json)
        </Text>

        <Pressable onPress={handleEnablePush} style={[styles.secondaryBtn, STICKER_SM]}>
          <Ionicons name="notifications-outline" size={18} color={SnitchTheme.ink} />
          <Text style={styles.secondaryBtnText}>
            {config.expoPushToken ? 'Refresh Expo push token' : 'Enable push alerts'}
          </Text>
        </Pressable>
        {config.expoPushToken ? (
          <Text style={styles.tokenText} numberOfLines={1}>
            Token: {config.expoPushToken}
          </Text>
        ) : null}

        <Text style={[styles.label, { marginTop: 12 }]}>GITHUB TOKEN (LOCAL ONLY)</Text>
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

        <Pressable onPress={handleSave} disabled={saving} style={[styles.primaryBtn, STICKER_CARD]}>
          {saving ? (
            <ActivityIndicator color={SnitchTheme.ink} />
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={18} color={SnitchTheme.ink} />
              <Text style={styles.primaryBtnText}>Save & sync to GitHub</Text>
            </>
          )}
        </Pressable>

        <View style={styles.actionRow}>
          <Pressable
            onPress={handleTriggerCloudAgent}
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

          <Pressable
            onPress={handleCheckOta}
            disabled={checkingOta}
            style={[styles.secondaryBtn, STICKER_SM, styles.flexBtn]}>
            {checkingOta ? (
              <ActivityIndicator size="small" color={SnitchTheme.ink} />
            ) : (
              <>
                <Ionicons name="refresh-outline" size={16} color={SnitchTheme.ink} />
                <Text style={styles.secondaryBtnText}>OTA update</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>Account</Text>
        <Text style={styles.cardSub}>
          Manage your Snatch session or wipe all local data from this device.
        </Text>

        <View style={styles.accountActionsStack}>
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

          <Pressable onPress={handleReplayOnboarding} style={[styles.accountWhiteBtn, STICKER_SM]}>
            <Ionicons name="sparkles-outline" size={17} color={SnitchTheme.ink} />
            <Text style={styles.accountWhiteBtnText}>Replay onboarding</Text>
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

      <AuthOnboardingFlow
        visible={flowModal.visible}
        initialProfile={profile}
        initialConfig={config}
        startStep={flowModal.startStep}
        mode={
          flowModal.startStep === 'radarMap'
            ? 'radarOnly'
            : flowModal.startStep === 'foodLikes'
              ? 'foodLikesOnly'
              : 'onboarding'
        }
        onComplete={(prof, cfg) => {
          const prevStep = flowModal.startStep;
          setProfile(prof);
          setConfig(cfg);
          setFlowModal({ visible: false, startStep: 'radarMap', locked: false });
          void supabase.auth
            .getSession()
            .then(({ data }) => setCloudSessionEmail(data.session?.user?.email ?? null))
            .catch(() => {});
          setStatusBanner({
            type: 'success',
            text:
              prevStep === 'foodLikes'
                ? `Saved ${prof.foodLikes.length} cooking styles to your meal engine!`
                : `Updated ${cfg.city} (${cfg.radiusKm} km) & ${cfg.supermarkets.length} supermarkets!`,
          });
        }}
        onDismiss={
          flowModal.locked
            ? undefined
            : () => setFlowModal({ visible: false, startStep: 'radarMap', locked: false })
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
  profileCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    padding: 14,
    marginBottom: 12,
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
    borderRadius: 26,
    padding: 16,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  radarCtaLeft: {
    flex: 1,
    paddingRight: 10,
  },
  radarCtaTitle: {
    fontSize: 16,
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
    width: 46,
    height: 46,
    borderRadius: 999,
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
    fontWeight: '600',
    color: SnitchTheme.muted,
    marginBottom: 12,
  },
  label: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.muted,
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 46,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.ink,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  halfInput: {
    flex: 1,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  segmentBtn: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: SnitchTheme.lime,
  },
  segmentBtnLavender: {
    backgroundColor: SnitchTheme.lavender,
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  segmentHint: {
    fontSize: 10,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginTop: 1,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  marketChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: SnitchTheme.bg,
  },
  marketChipSelected: {
    backgroundColor: SnitchTheme.lime,
  },
  marketChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  addInput: {
    flex: 1,
  },
  addBtn: {
    backgroundColor: SnitchTheme.lavender,
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: {
    color: SnitchTheme.ink,
    fontWeight: '900',
    fontSize: 13,
  },
  primaryBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  primaryBtnText: {
    color: SnitchTheme.ink,
    fontWeight: '900',
    fontSize: 15,
  },
  secondaryBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    color: SnitchTheme.ink,
    fontWeight: '900',
    fontSize: 13,
  },
  tokenText: {
    fontSize: 11,
    color: SnitchTheme.muted,
    marginTop: 6,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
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
});
