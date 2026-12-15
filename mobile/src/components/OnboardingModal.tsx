import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CURRENCY_OPTIONS, DEFAULT_CONFIG, RADIUS_OPTIONS } from '@/config';
import { findNearbySupermarkets } from '@/services/places';
import { getSavedGitHubToken, saveConfig, setOnboardingCompleted } from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD } from '@/theme';
import type { NearbySupermarket, UserConfig } from '@/types';

interface OnboardingModalProps {
  visible: boolean;
  initialConfig?: UserConfig;
  onComplete: (savedConfig: UserConfig) => void;
  onDismiss?: () => void;
}

export function OnboardingModal({
  visible,
  initialConfig,
  onComplete,
  onDismiss,
}: OnboardingModalProps) {
  const insets = useSafeAreaInsets();
  const seed = initialConfig ?? DEFAULT_CONFIG;

  const [locationQuery, setLocationQuery] = useState(
    [seed.city, seed.postalCode].filter(Boolean).join(' ')
  );
  const [radiusKm, setRadiusKm] = useState<number>(seed.radiusKm || 5);
  const [currency, setCurrency] = useState<UserConfig['currency']>(seed.currency || 'EUR');
  const [resolvedLocation, setResolvedLocation] = useState({
    city: seed.city,
    postalCode: seed.postalCode,
    country: seed.country,
    latitude: seed.latitude ?? null,
    longitude: seed.longitude ?? null,
  });
  const [detectedStores, setDetectedStores] = useState<NearbySupermarket[]>([]);
  const [selectedStores, setSelectedStores] = useState<string[]>(seed.supermarkets);
  const [customStore, setCustomStore] = useState('');
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible && initialConfig) {
      setLocationQuery([initialConfig.city, initialConfig.postalCode].filter(Boolean).join(' '));
      setRadiusKm(initialConfig.radiusKm || 5);
      setCurrency(initialConfig.currency || 'EUR');
      setSelectedStores(initialConfig.supermarkets);
      setResolvedLocation({
        city: initialConfig.city,
        postalCode: initialConfig.postalCode,
        country: initialConfig.country,
        latitude: initialConfig.latitude ?? null,
        longitude: initialConfig.longitude ?? null,
      });
    }
  }, [visible, initialConfig]);

  const handleScan = async () => {
    if (!locationQuery.trim()) {
      setErrorMsg('Type your city, neighborhood, or postal code first.');
      return;
    }
    setScanning(true);
    setErrorMsg(null);
    setScanMessage(null);
    try {
      const result = await findNearbySupermarkets(locationQuery, radiusKm);
      setResolvedLocation({
        city: result.location.city,
        postalCode: result.location.postalCode || seed.postalCode,
        country: result.location.country || seed.country,
        latitude: result.location.lat,
        longitude: result.location.lon,
      });
      setDetectedStores(result.supermarkets);

      // Auto-select top 4 closest stores when scanning fresh
      const topDefaults = result.supermarkets.slice(0, 4).map((s) => s.name);
      if (topDefaults.length > 0) {
        setSelectedStores(topDefaults);
      }

      setScanMessage(
        result.fallbackUsed
          ? `Found ${result.location.city}. Live map returned no branches—loaded common chains to tap.`
          : `Detected ${result.supermarkets.length} supermarkets within ${radiusKm} km of ${result.location.city}!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scan failed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  const toggleStore = (name: string) => {
    setSelectedStores((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleAddCustom = () => {
    const clean = customStore.trim();
    if (!clean) return;
    if (!selectedStores.includes(clean)) {
      setSelectedStores((prev) => [...prev, clean]);
    }
    if (!detectedStores.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
      setDetectedStores((prev) => [
        {
          id: `custom-${Date.now()}`,
          name: clean,
          distanceKm: 0,
          branchCount: 1,
          lat: resolvedLocation.latitude ?? 0,
          lon: resolvedLocation.longitude ?? 0,
        },
        ...prev,
      ]);
    }
    setCustomStore('');
  };

  const handleConfirm = async () => {
    if (selectedStores.length === 0) {
      setErrorMsg('Tap at least one supermarket to track deals.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const nextConfig: UserConfig = {
        ...seed,
        city: resolvedLocation.city || locationQuery.trim(),
        postalCode: resolvedLocation.postalCode || seed.postalCode,
        country: resolvedLocation.country || seed.country,
        currency,
        radiusKm,
        latitude: resolvedLocation.latitude,
        longitude: resolvedLocation.longitude,
        supermarkets: selectedStores,
        updatedAt: new Date().toISOString(),
      };

      const pat = await getSavedGitHubToken();
      await saveConfig(nextConfig, pat);
      await setOnboardingCompleted(true);
      onComplete(nextConfig);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save location.');
    } finally {
      setSaving(false);
    }
  };

  const storeNamesToRender: NearbySupermarket[] =
    detectedStores.length > 0
      ? detectedStores
      : selectedStores.map((name, idx) => ({
          id: `preset-${idx}`,
          name,
          distanceKm: 0,
          branchCount: 1,
          lat: 0,
          lon: 0,
        }));

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent>
      <View
        style={[
          styles.container,
          {
            paddingTop: Math.max(insets.top, 20) + 8,
            paddingBottom: Math.max(insets.bottom, 20) + 12,
          },
        ]}>
        <View style={styles.headerRow}>
          <View style={[styles.brandBadge, STICKER_CARD]}>
            <Text style={styles.brandBadgeText}>DEAL SNITCH · RADAR</Text>
          </View>
          {onDismiss ? (
            <Pressable onPress={onDismiss} style={[styles.closeBtn, STICKER_CARD]} hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.text} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
          <Text style={styles.heroTitle}>WHERE DO YOU LIVE?</Text>
          <Text style={styles.heroSub}>
            Drop your neighborhood & search radius. We scan nearby supermarkets so you only track deals you can actually walk or bike to.
          </Text>

          {errorMsg ? (
            <View style={[styles.alertBox, styles.alertError, STICKER_CARD]}>
              <Text style={styles.alertText}>{errorMsg}</Text>
            </View>
          ) : null}

          {scanMessage ? (
            <View style={[styles.alertBox, styles.alertOk, STICKER_CARD]}>
              <Text style={styles.alertTextDark}>{scanMessage}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>CITY / POSTAL CODE / AREA</Text>
          <TextInput
            value={locationQuery}
            onChangeText={setLocationQuery}
            placeholder="e.g. Madrid 28015, Spain"
            placeholderTextColor={SnitchTheme.dim}
            style={[styles.input, STICKER_CARD]}
          />

          <Text style={styles.label}>SEARCH RADIUS</Text>
          <View style={styles.radiusRow}>
            {RADIUS_OPTIONS.map((opt) => {
              const active = radiusKm === opt.km;
              return (
                <Pressable
                  key={opt.km}
                  onPress={() => setRadiusKm(opt.km)}
                  style={[
                    styles.radiusPill,
                    STICKER_CARD,
                    active && styles.radiusPillActive,
                  ]}>
                  <Text style={[styles.radiusKm, active && styles.radiusTextActive]}>
                    {opt.label}
                  </Text>
                  <Text style={[styles.radiusHint, active && styles.radiusHintActive]}>
                    {opt.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>CURRENCY</Text>
          <View style={styles.currencyRow}>
            {CURRENCY_OPTIONS.map((opt) => {
              const active = currency === opt.code;
              return (
                <Pressable
                  key={opt.code}
                  onPress={() => setCurrency(opt.code)}
                  style={[
                    styles.currencyPill,
                    STICKER_CARD,
                    active && styles.currencyPillActive,
                  ]}>
                  <Text style={[styles.currencyText, active && styles.radiusTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={handleScan}
            disabled={scanning}
            style={[styles.scanBtn, STICKER_CARD]}>
            {scanning ? (
              <ActivityIndicator color={SnitchTheme.textDark} />
            ) : (
              <>
                <Ionicons name="radio" size={20} color={SnitchTheme.textDark} />
                <Text style={styles.scanBtnText}>SCAN SUPERMARKETS IN {radiusKm} KM</Text>
              </>
            )}
          </Pressable>

          <View style={styles.storesHeader}>
            <Text style={styles.label}>
              TAP SUPERMARKETS TO TRACK ({selectedStores.length} SELECTED)
            </Text>
          </View>

          <View style={styles.storesList}>
            {storeNamesToRender.map((store) => {
              const selected = selectedStores.includes(store.name);
              const badge = getStoreStickerStyle(store.name);
              return (
                <Pressable
                  key={store.id}
                  onPress={() => toggleStore(store.name)}
                  style={[
                    styles.storeRow,
                    STICKER_CARD,
                    selected && styles.storeRowSelected,
                  ]}>
                  <View style={styles.storeRowLeft}>
                    <View style={[styles.storeTag, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.storeTagText, { color: badge.text }]}>
                        {store.name.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.storeMetaWrap}>
                      <Text style={styles.storeName}>{store.name}</Text>
                      <Text style={styles.storeDetail}>
                        {store.distanceKm > 0
                          ? `${store.distanceKm} km away · ${store.branchCount} ${
                              store.branchCount === 1 ? 'branch' : 'branches'
                            }${store.address ? ` · ${store.address}` : ''}`
                          : 'Selected chain'}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.checkCircle, selected && styles.checkCircleActive]}>
                    <Ionicons
                      name={selected ? 'checkmark' : 'add'}
                      size={16}
                      color={selected ? SnitchTheme.textDark : SnitchTheme.muted}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.customRow}>
            <TextInput
              value={customStore}
              onChangeText={setCustomStore}
              placeholder="Add another store manually..."
              placeholderTextColor={SnitchTheme.dim}
              style={[styles.input, styles.customInput, STICKER_CARD]}
            />
            <Pressable onPress={handleAddCustom} style={[styles.addBtn, STICKER_CARD]}>
              <Text style={styles.addBtnText}>ADD</Text>
            </Pressable>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleConfirm}
            disabled={saving}
            style={[styles.confirmBtn, STICKER_CARD]}>
            {saving ? (
              <ActivityIndicator color={SnitchTheme.textDark} />
            ) : (
              <>
                <Text style={styles.confirmBtnText}>
                  START SNITCHING DEALS ({selectedStores.length})
                </Text>
                <Ionicons name="arrow-forward" size={20} color={SnitchTheme.textDark} />
              </>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  brandBadge: {
    backgroundColor: SnitchTheme.yellow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  brandBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.textDark,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: SnitchTheme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 20,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
    marginBottom: 16,
  },
  alertBox: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  alertError: {
    backgroundColor: SnitchTheme.pink,
  },
  alertOk: {
    backgroundColor: SnitchTheme.cyan,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  alertTextDark: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.textDark,
  },
  label: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.muted,
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    fontWeight: '700',
    color: SnitchTheme.text,
  },
  radiusRow: {
    flexDirection: 'row',
    gap: 6,
  },
  radiusPill: {
    flex: 1,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  radiusPillActive: {
    backgroundColor: SnitchTheme.lime,
  },
  radiusKm: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.text,
  },
  radiusTextActive: {
    color: SnitchTheme.textDark,
  },
  radiusHint: {
    fontSize: 9,
    fontWeight: '700',
    color: SnitchTheme.dim,
    marginTop: 2,
  },
  radiusHintActive: {
    color: SnitchTheme.textDark,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  currencyPill: {
    flex: 1,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  currencyPillActive: {
    backgroundColor: SnitchTheme.cyan,
  },
  currencyText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.text,
  },
  scanBtn: {
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 14,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  scanBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.textDark,
    letterSpacing: 0.4,
  },
  storesHeader: {
    marginTop: 8,
  },
  storesList: {
    gap: 8,
  },
  storeRow: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  storeRowSelected: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderColor: SnitchTheme.lime,
  },
  storeRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  storeTag: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: SnitchTheme.hardBorder,
  },
  storeTagText: {
    fontSize: 12,
    fontWeight: '900',
  },
  storeMetaWrap: {
    flex: 1,
  },
  storeName: {
    fontSize: 15,
    fontWeight: '800',
    color: SnitchTheme.text,
  },
  storeDetail: {
    fontSize: 11,
    color: SnitchTheme.muted,
    marginTop: 2,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: SnitchTheme.bg,
    borderWidth: 2,
    borderColor: SnitchTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: SnitchTheme.lime,
    borderColor: SnitchTheme.hardBorder,
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  customInput: {
    flex: 1,
  },
  addBtn: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  footer: {
    paddingTop: 10,
  },
  confirmBtn: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 14,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.textDark,
    letterSpacing: 0.4,
  },
});
