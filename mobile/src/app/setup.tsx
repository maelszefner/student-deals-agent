import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { OnboardingModal } from '@/components/OnboardingModal';
import {
  CURRENCY_OPTIONS,
  DEFAULT_CONFIG,
  GITHUB_OWNER,
  GITHUB_REPO,
  PRESET_SUPERMARKETS,
  RADIUS_OPTIONS,
} from '@/config';
import {
  checkOtaUpdateAsync,
  fetchConfig,
  getSavedGitHubToken,
  registerForPushNotificationsAsync,
  saveConfig,
  saveGitHubToken,
  triggerWorkflowRun,
} from '@/storage';
import { SnitchTheme, STICKER_CARD } from '@/theme';
import type { ScheduleFrequency, UserConfig } from '@/types';

const FREQUENCY_OPTIONS: Array<{ value: ScheduleFrequency; label: string; hint: string }> = [
  { value: 'daily', label: 'DAILY', hint: 'Every day' },
  { value: 'twice_weekly', label: '2X / WK', hint: 'Mon & Thu' },
  { value: 'weekly', label: 'WEEKLY', hint: 'Mondays' },
];

export default function SetupScreen() {
  const [config, setConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [customMarket, setCustomMarket] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [checkingOta, setCheckingOta] = useState(false);
  const [showRadarModal, setShowRadarModal] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedConfig, savedPat] = await Promise.all([fetchConfig(), getSavedGitHubToken()]);
        if (active) {
          setConfig(loadedConfig);
          setGithubToken(savedPat);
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
      return { ...prev, supermarkets: next };
    });
  };

  const addCustomMarket = () => {
    const cleaned = customMarket.trim();
    if (!cleaned) return;
    if (!config.supermarkets.includes(cleaned)) {
      setConfig((prev) => ({ ...prev, supermarkets: [...prev.supermarkets, cleaned] }));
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
        text: 'Cloud agent triggered on GitHub Actions! Pull to refresh Deals in ~1-2 minutes.',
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

  if (loading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={SnitchTheme.lime} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {statusBanner ? (
        <View
          style={[
            styles.banner,
            STICKER_CARD,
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

      <Pressable
        onPress={() => setShowRadarModal(true)}
        style={[styles.radarCtaCard, STICKER_CARD]}>
        <View style={styles.radarCtaLeft}>
          <Text style={styles.radarCtaTitle}>SUPERMARKET RADAR</Text>
          <Text style={styles.radarCtaSub}>
            Scan nearby stores within {config.radiusKm || 5} km of {config.city}
          </Text>
        </View>
        <View style={styles.radarIconBox}>
          <Ionicons name="radio" size={22} color={SnitchTheme.lime} />
        </View>
      </Pressable>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>LOCATION, RADIUS & CURRENCY</Text>
        <Text style={styles.label}>CITY</Text>
        <TextInput
          style={styles.input}
          value={config.city}
          onChangeText={(city) => setConfig((prev) => ({ ...prev, city }))}
          placeholder="e.g. Madrid"
          placeholderTextColor={SnitchTheme.dim}
        />

        <View style={styles.rowInputs}>
          <View style={styles.halfInput}>
            <Text style={styles.label}>POSTAL CODE</Text>
            <TextInput
              style={styles.input}
              value={config.postalCode}
              onChangeText={(postalCode) => setConfig((prev) => ({ ...prev, postalCode }))}
              placeholder="e.g. 28015"
              placeholderTextColor={SnitchTheme.dim}
            />
          </View>
          <View style={styles.halfInput}>
            <Text style={styles.label}>COUNTRY</Text>
            <TextInput
              style={styles.input}
              value={config.country}
              onChangeText={(country) => setConfig((prev) => ({ ...prev, country }))}
              placeholder="e.g. Spain"
              placeholderTextColor={SnitchTheme.dim}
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
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}>
                <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
                  {opt.label}
                </Text>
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
                style={[styles.segmentBtn, active && styles.segmentBtnCyan]}>
                <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>SELECTED SUPERMARKETS</Text>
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
                style={[styles.marketChip, selected && styles.marketChipSelected]}>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'add-circle-outline'}
                  size={15}
                  color={selected ? SnitchTheme.textDark : SnitchTheme.muted}
                />
                <Text style={[styles.marketChipText, selected && styles.marketChipTextSelected]}>
                  {market}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.addRow}>
          <TextInput
            style={[styles.input, styles.addInput]}
            value={customMarket}
            onChangeText={setCustomMarket}
            placeholder="Add another supermarket..."
            placeholderTextColor={SnitchTheme.dim}
          />
          <Pressable onPress={addCustomMarket} style={[styles.addBtn, STICKER_CARD]}>
            <Text style={styles.addBtnText}>ADD</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>AGENT SCHEDULE</Text>
        <View style={styles.segmentedRow}>
          {FREQUENCY_OPTIONS.map((opt) => {
            const active = config.frequency === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setConfig((prev) => ({ ...prev, frequency: opt.value }))}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}>
                <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
                  {opt.label}
                </Text>
                <Text style={[styles.segmentHint, active && styles.segmentHintActive]}>
                  {opt.hint}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, STICKER_CARD]}>
        <Text style={styles.cardTitle}>PUSH ALERTS & GITHUB SYNC</Text>
        <Text style={styles.cardSub}>
          Repo: {GITHUB_OWNER}/{GITHUB_REPO} (data/config.json)
        </Text>

        <Pressable onPress={handleEnablePush} style={[styles.secondaryBtn, STICKER_CARD]}>
          <Ionicons name="notifications-outline" size={18} color={SnitchTheme.lime} />
          <Text style={styles.secondaryBtnText}>
            {config.expoPushToken ? 'REFRESH EXPO PUSH TOKEN' : 'ENABLE PUSH ALERTS'}
          </Text>
        </Pressable>
        {config.expoPushToken ? (
          <Text style={styles.tokenText} numberOfLines={1}>
            Token: {config.expoPushToken}
          </Text>
        ) : null}

        <Text style={[styles.label, { marginTop: 12 }]}>GITHUB TOKEN (LOCAL ONLY)</Text>
        <TextInput
          style={styles.input}
          value={githubToken}
          onChangeText={setGithubToken}
          placeholder="github_pat_... (Contents & Actions: Read/Write)"
          placeholderTextColor={SnitchTheme.dim}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Pressable onPress={handleSave} disabled={saving} style={[styles.primaryBtn, STICKER_CARD]}>
          {saving ? (
            <ActivityIndicator color={SnitchTheme.textDark} />
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={18} color={SnitchTheme.textDark} />
              <Text style={styles.primaryBtnText}>SAVE & SYNC TO GITHUB</Text>
            </>
          )}
        </Pressable>

        <View style={styles.actionRow}>
          <Pressable
            onPress={handleTriggerCloudAgent}
            disabled={triggering}
            style={[styles.secondaryBtn, STICKER_CARD, styles.flexBtn]}>
            {triggering ? (
              <ActivityIndicator size="small" color={SnitchTheme.lime} />
            ) : (
              <>
                <Ionicons name="play-outline" size={16} color={SnitchTheme.lime} />
                <Text style={styles.secondaryBtnText}>RUN AGENT</Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={handleCheckOta}
            disabled={checkingOta}
            style={[styles.secondaryBtn, STICKER_CARD, styles.flexBtn]}>
            {checkingOta ? (
              <ActivityIndicator size="small" color={SnitchTheme.lime} />
            ) : (
              <>
                <Ionicons name="refresh-outline" size={16} color={SnitchTheme.lime} />
                <Text style={styles.secondaryBtnText}>OTA UPDATE</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>

      <OnboardingModal
        visible={showRadarModal}
        initialConfig={config}
        onComplete={(saved) => {
          setConfig(saved);
          setShowRadarModal(false);
          setStatusBanner({
            type: 'success',
            text: `Updated area to ${saved.city} (${saved.radiusKm} km) with ${saved.supermarkets.length} supermarkets!`,
          });
        }}
        onDismiss={() => setShowRadarModal(false)}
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
    backgroundColor: SnitchTheme.cyan,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.textDark,
    lineHeight: 18,
  },
  radarCtaCard: {
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 24,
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
    color: SnitchTheme.textDark,
    marginBottom: 2,
  },
  radarCtaSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1F2937',
  },
  radarIconBox: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: SnitchTheme.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 4,
    letterSpacing: 0.4,
  },
  cardSub: {
    fontSize: 12,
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
    borderWidth: 2,
    borderColor: SnitchTheme.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    height: 46,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.text,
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
    borderWidth: 2,
    borderColor: SnitchTheme.border,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: SnitchTheme.lime,
    borderColor: SnitchTheme.hardBorder,
  },
  segmentBtnCyan: {
    backgroundColor: SnitchTheme.cyan,
    borderColor: SnitchTheme.hardBorder,
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.muted,
  },
  segmentLabelActive: {
    color: SnitchTheme.textDark,
  },
  segmentHint: {
    fontSize: 10,
    color: SnitchTheme.dim,
    marginTop: 2,
  },
  segmentHintActive: {
    color: SnitchTheme.textDark,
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
    borderWidth: 2,
    borderColor: SnitchTheme.border,
  },
  marketChipSelected: {
    backgroundColor: SnitchTheme.lime,
    borderColor: SnitchTheme.hardBorder,
  },
  marketChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.muted,
  },
  marketChipTextSelected: {
    color: SnitchTheme.textDark,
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
    backgroundColor: SnitchTheme.yellow,
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: {
    color: SnitchTheme.textDark,
    fontWeight: '900',
    fontSize: 13,
  },
  primaryBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  primaryBtnText: {
    color: SnitchTheme.textDark,
    fontWeight: '900',
    fontSize: 14,
  },
  secondaryBtn: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.surfaceAlt,
    borderRadius: 999,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    color: SnitchTheme.lime,
    fontWeight: '900',
    fontSize: 12,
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
});
