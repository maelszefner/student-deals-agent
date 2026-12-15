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

import {
  CURRENCY_OPTIONS,
  DEFAULT_CONFIG,
  GITHUB_OWNER,
  GITHUB_REPO,
  PRESET_SUPERMARKETS,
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
import type { ScheduleFrequency, UserConfig } from '@/types';

const FREQUENCY_OPTIONS: Array<{ value: ScheduleFrequency; label: string; hint: string }> = [
  { value: 'daily', label: 'Daily', hint: 'Every day' },
  { value: 'twice_weekly', label: '2x / Week', hint: 'Mon & Thu' },
  { value: 'weekly', label: 'Weekly', hint: 'Mondays' },
];

export default function SetupScreen() {
  const [config, setConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [customMarket, setCustomMarket] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [checkingOta, setCheckingOta] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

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
      setStatusBanner({ type: 'error', text: 'Please enter both your city and postal code.' });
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
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {statusBanner ? (
        <View
          style={[
            styles.banner,
            statusBanner.type === 'success'
              ? styles.bannerSuccess
              : statusBanner.type === 'error'
                ? styles.bannerError
                : styles.bannerInfo,
          ]}>
          <Text style={styles.bannerText}>{statusBanner.text}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Location & Currency</Text>
        <Text style={styles.label}>City</Text>
        <TextInput
          style={styles.input}
          value={config.city}
          onChangeText={(city) => setConfig((prev) => ({ ...prev, city }))}
          placeholder="e.g. Madrid"
          placeholderTextColor="#94A3B8"
        />

        <View style={styles.rowInputs}>
          <View style={styles.halfInput}>
            <Text style={styles.label}>Postal Code</Text>
            <TextInput
              style={styles.input}
              value={config.postalCode}
              onChangeText={(postalCode) => setConfig((prev) => ({ ...prev, postalCode }))}
              placeholder="e.g. 28015"
              placeholderTextColor="#94A3B8"
            />
          </View>
          <View style={styles.halfInput}>
            <Text style={styles.label}>Country</Text>
            <TextInput
              style={styles.input}
              value={config.country}
              onChangeText={(country) => setConfig((prev) => ({ ...prev, country }))}
              placeholder="e.g. Spain"
              placeholderTextColor="#94A3B8"
            />
          </View>
        </View>

        <Text style={styles.label}>Currency</Text>
        <View style={styles.segmentedRow}>
          {CURRENCY_OPTIONS.map((opt) => {
            const active = config.currency === opt.code;
            return (
              <Pressable
                key={opt.code}
                onPress={() => setConfig((prev) => ({ ...prev, currency: opt.code }))}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}>
                <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Nearby Supermarkets</Text>
        <Text style={styles.cardSub}>
          The cloud agent searches weekly flyers for your selected stores.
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
                  color={selected ? '#FFFFFF' : '#475569'}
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
            placeholderTextColor="#94A3B8"
          />
          <Pressable onPress={addCustomMarket} style={styles.addBtn}>
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Agent Schedule Frequency</Text>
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

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Push Alerts & GitHub Sync</Text>
        <Text style={styles.cardSub}>
          Target repo: {GITHUB_OWNER}/{GITHUB_REPO} (data/config.json)
        </Text>

        <Pressable onPress={handleEnablePush} style={styles.secondaryBtn}>
          <Ionicons name="notifications-outline" size={18} color="#059669" />
          <Text style={styles.secondaryBtnText}>
            {config.expoPushToken ? 'Refresh Expo Push Token' : 'Enable Push Notifications'}
          </Text>
        </Pressable>
        {config.expoPushToken ? (
          <Text style={styles.tokenText} numberOfLines={1}>
            Token: {config.expoPushToken}
          </Text>
        ) : null}

        <Text style={[styles.label, { marginTop: 12 }]}>GitHub Personal Access Token (stored locally)</Text>
        <TextInput
          style={styles.input}
          value={githubToken}
          onChangeText={setGithubToken}
          placeholder="github_pat_... (Contents & Actions: Read/Write)"
          placeholderTextColor="#94A3B8"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Pressable onPress={handleSave} disabled={saving} style={styles.primaryBtn}>
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Save & Sync Settings to GitHub</Text>
            </>
          )}
        </Pressable>

        <View style={styles.actionRow}>
          <Pressable
            onPress={handleTriggerCloudAgent}
            disabled={triggering}
            style={[styles.secondaryBtn, styles.flexBtn]}>
            {triggering ? (
              <ActivityIndicator size="small" color="#059669" />
            ) : (
              <>
                <Ionicons name="play-outline" size={16} color="#059669" />
                <Text style={styles.secondaryBtnText}>Run Cloud Agent</Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={handleCheckOta}
            disabled={checkingOta}
            style={[styles.secondaryBtn, styles.flexBtn]}>
            {checkingOta ? (
              <ActivityIndicator size="small" color="#059669" />
            ) : (
              <>
                <Ionicons name="refresh-outline" size={16} color="#059669" />
                <Text style={styles.secondaryBtnText}>Check OTA Update</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  banner: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
  },
  bannerSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  bannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  bannerInfo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    marginTop: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 14,
    color: '#0F172A',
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
    gap: 8,
    marginTop: 4,
  },
  segmentBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  segmentLabelActive: {
    color: '#FFFFFF',
  },
  segmentHint: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  segmentHintActive: {
    color: '#D1FAE5',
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  marketChipSelected: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  marketChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  marketChipTextSelected: {
    color: '#FFFFFF',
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
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  primaryBtn: {
    flexDirection: 'row',
    backgroundColor: '#059669',
    borderRadius: 12,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryBtn: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  secondaryBtnText: {
    color: '#059669',
    fontWeight: '700',
    fontSize: 13,
  },
  tokenText: {
    fontSize: 11,
    color: '#64748B',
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
