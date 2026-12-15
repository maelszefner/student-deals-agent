import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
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

import { InteractiveMapPicker } from '@/components/InteractiveMapPicker';
import { CURRENCY_OPTIONS, DEFAULT_CONFIG, RADIUS_OPTIONS } from '@/config';
import {
  findNearbySupermarkets,
  findNearbySupermarketsByCoords,
  reverseGeocodeCoords,
  type MapSupermarketPin,
} from '@/services/places';
import { getSavedGitHubToken, saveConfig, setOnboardingCompleted } from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD } from '@/theme';
import type { NearbySupermarket, ScheduleFrequency, UserConfig } from '@/types';

const FREQUENCY_OPTIONS: Array<{ value: ScheduleFrequency; label: string; hint: string }> = [
  { value: 'daily', label: 'DAILY', hint: 'Every day' },
  { value: 'twice_weekly', label: '2X / WK', hint: 'Mon & Thu' },
  { value: 'weekly', label: 'WEEKLY', hint: 'Mondays' },
];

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
  const [frequency, setFrequency] = useState<ScheduleFrequency>(seed.frequency || 'weekly');
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: seed.latitude ?? 40.4289,
    lon: seed.longitude ?? -3.7089,
  });
  const [resolvedLocation, setResolvedLocation] = useState({
    city: seed.city,
    postalCode: seed.postalCode,
    country: seed.country,
  });
  const [mapPins, setMapPins] = useState<MapSupermarketPin[]>([]);
  const [detectedStores, setDetectedStores] = useState<NearbySupermarket[]>([]);
  const [selectedStores, setSelectedStores] = useState<string[]>(seed.supermarkets);
  const [customStore, setCustomStore] = useState('');
  const [scanning, setScanning] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible && initialConfig) {
      setLocationQuery([initialConfig.city, initialConfig.postalCode].filter(Boolean).join(' '));
      setRadiusKm(initialConfig.radiusKm || 5);
      setCurrency(initialConfig.currency || 'EUR');
      setFrequency(initialConfig.frequency || 'weekly');
      setSelectedStores(initialConfig.supermarkets);
      setCenter({
        lat: initialConfig.latitude ?? 40.4289,
        lon: initialConfig.longitude ?? -3.7089,
      });
      setResolvedLocation({
        city: initialConfig.city,
        postalCode: initialConfig.postalCode,
        country: initialConfig.country,
      });
    }
  }, [visible, initialConfig]);

  const applyScanResult = (
    lat: number,
    lon: number,
    city: string,
    postalCode: string,
    country: string,
    pins: MapSupermarketPin[],
    supermarkets: NearbySupermarket[],
    fallbackUsed: boolean,
    km: number
  ) => {
    setCenter({ lat, lon });
    setResolvedLocation({ city, postalCode, country });
    setMapPins(pins);
    setDetectedStores(supermarkets);
    if (supermarkets.length > 0 && !fallbackUsed) {
      setSelectedStores(supermarkets.slice(0, 4).map((s) => s.name));
    }
    setScanMessage(
      fallbackUsed
        ? `Centered on ${city}. Live OSM returned 0 pins—loaded common chains or tap the map to adjust.`
        : `Found ${supermarkets.length} supermarkets (${pins.length} pins) within ${km} km of ${city}! Tap dots on the map or list below.`
    );
  };

  const scanAtCoordinates = async (lat: number, lon: number, km: number, autoSelect = true) => {
    setScanning(true);
    setErrorMsg(null);
    try {
      const [rev, scan] = await Promise.all([
        reverseGeocodeCoords(lat, lon),
        findNearbySupermarketsByCoords(lat, lon, km),
      ]);
      setLocationQuery([rev.city, rev.postalCode].filter(Boolean).join(' '));
      setCenter({ lat, lon });
      setResolvedLocation({
        city: rev.city,
        postalCode: rev.postalCode || seed.postalCode,
        country: rev.country || seed.country,
      });
      setMapPins(scan.pins);
      setDetectedStores(scan.supermarkets);
      if (autoSelect && scan.supermarkets.length > 0 && !scan.fallbackUsed) {
        setSelectedStores(scan.supermarkets.slice(0, 4).map((s) => s.name));
      }
      setScanMessage(
        scan.fallbackUsed
          ? `Centered on ${rev.city}. No live OSM pins found here—select from common chains or tap another spot.`
          : `Found ${scan.supermarkets.length} supermarkets within ${km} km of ${rev.city}!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scan failed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  const handleUseMyLocation = async () => {
    setLocatingGps(true);
    setErrorMsg(null);
    setScanMessage(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Location permission denied. Type your city or tap anywhere on the map instead.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      await scanAtCoordinates(pos.coords.latitude, pos.coords.longitude, radiusKm, true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not read GPS location. Type your city or tap the map.'
      );
    } finally {
      setLocatingGps(false);
    }
  };

  const handleSearchAddress = async () => {
    if (!locationQuery.trim()) {
      setErrorMsg('Type your city, neighborhood, or postal code first.');
      return;
    }
    setScanning(true);
    setErrorMsg(null);
    setScanMessage(null);
    try {
      const result = await findNearbySupermarkets(locationQuery, radiusKm);
      applyScanResult(
        result.location.lat,
        result.location.lon,
        result.location.city,
        result.location.postalCode || seed.postalCode,
        result.location.country || seed.country,
        result.pins,
        result.supermarkets,
        result.fallbackUsed,
        radiusKm
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scan failed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  const handleRadiusChange = (km: number) => {
    setRadiusKm(km);
    void scanAtCoordinates(center.lat, center.lon, km, false);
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
          lat: center.lat,
          lon: center.lon,
        },
        ...prev,
      ]);
    }
    setCustomStore('');
  };

  const handleConfirm = async () => {
    if (selectedStores.length === 0) {
      setErrorMsg('Tap at least one supermarket on the map or list.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const nextConfig: UserConfig = {
        ...seed,
        city: resolvedLocation.city || locationQuery.trim() || seed.city,
        postalCode: resolvedLocation.postalCode || seed.postalCode,
        country: resolvedLocation.country || seed.country,
        currency,
        frequency,
        radiusKm,
        latitude: center.lat,
        longitude: center.lon,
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
          lat: center.lat,
          lon: center.lon,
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
            <Text style={styles.brandBadgeText}>DEAL SNITCH · MAP RADAR</Text>
          </View>
          {onDismiss ? (
            <Pressable onPress={onDismiss} style={[styles.closeBtn, STICKER_CARD]} hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.text} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
          <Text style={styles.heroTitle}>WHERE DO YOU SHOP?</Text>
          <Text style={styles.heroSub}>
            Share your phone location or type an address, pick your radius, and tap the supermarkets right on the map.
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

          <Pressable
            onPress={handleUseMyLocation}
            disabled={locatingGps || scanning}
            style={[styles.gpsBtn, STICKER_CARD]}>
            {locatingGps ? (
              <ActivityIndicator color={SnitchTheme.textDark} />
            ) : (
              <>
                <Ionicons name="locate" size={20} color={SnitchTheme.textDark} />
                <Text style={styles.gpsBtnText}>USE MY CURRENT LOCATION</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.label}>OR SEARCH CITY / POSTAL CODE</Text>
          <View style={styles.searchRow}>
            <TextInput
              value={locationQuery}
              onChangeText={setLocationQuery}
              placeholder="e.g. Madrid 28015, Spain"
              placeholderTextColor={SnitchTheme.dim}
              style={[styles.input, styles.searchInput, STICKER_CARD]}
            />
            <Pressable
              onPress={handleSearchAddress}
              disabled={scanning}
              style={[styles.searchBtn, STICKER_CARD]}>
              {scanning ? (
                <ActivityIndicator size="small" color={SnitchTheme.textDark} />
              ) : (
                <Ionicons name="search" size={20} color={SnitchTheme.textDark} />
              )}
            </Pressable>
          </View>

          <Text style={styles.label}>RADIUS ({radiusKm} KM)</Text>
          <View style={styles.radiusRow}>
            {RADIUS_OPTIONS.map((opt) => {
              const active = radiusKm === opt.km;
              return (
                <Pressable
                  key={opt.km}
                  onPress={() => handleRadiusChange(opt.km)}
                  style={[styles.radiusPill, STICKER_CARD, active && styles.radiusPillActive]}>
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

          <InteractiveMapPicker
            center={center}
            radiusKm={radiusKm}
            pins={mapPins}
            selectedNames={selectedStores}
            onToggleStore={toggleStore}
            onMoveCenter={(lat, lon) => void scanAtCoordinates(lat, lon, radiusKm, false)}
          />

          <Text style={styles.label}>
            NEARBY SUPERMARKETS ({selectedStores.length} SELECTED)
          </Text>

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
                          : 'Selected store'}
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

          <Text style={styles.label}>CURRENCY & CHECK SCHEDULE</Text>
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

          <View style={[styles.currencyRow, { marginTop: 8 }]}>
            {FREQUENCY_OPTIONS.map((opt) => {
              const active = frequency === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setFrequency(opt.value)}
                  style={[
                    styles.currencyPill,
                    STICKER_CARD,
                    active && styles.radiusPillActive,
                  ]}>
                  <Text style={[styles.currencyText, active && styles.radiusTextActive]}>
                    {opt.label}
                  </Text>
                  <Text style={[styles.radiusHint, active && styles.radiusHintActive]}>
                    {opt.hint}
                  </Text>
                </Pressable>
              );
            })}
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
                  SAVE & START SNITCHING ({selectedStores.length})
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
    marginBottom: 10,
  },
  brandBadge: {
    backgroundColor: SnitchTheme.yellow,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  brandBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.textDark,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 20,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 4,
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
    marginBottom: 14,
  },
  alertBox: {
    borderRadius: 20,
    padding: 14,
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
  gpsBtn: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  gpsBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.textDark,
    letterSpacing: 0.4,
  },
  label: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.muted,
    marginBottom: 8,
    marginTop: 12,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 20,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    fontWeight: '700',
    color: SnitchTheme.text,
  },
  searchInput: {
    flex: 1,
  },
  searchBtn: {
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 999,
    width: 52,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusRow: {
    flexDirection: 'row',
    gap: 6,
  },
  radiusPill: {
    flex: 1,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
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
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
  },
  currencyPillActive: {
    backgroundColor: SnitchTheme.cyan,
  },
  currencyText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.text,
  },
  storesList: {
    gap: 8,
  },
  storeRow: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 22,
    padding: 13,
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
    width: 36,
    height: 36,
    borderRadius: 999,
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
    borderRadius: 999,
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
    borderRadius: 999,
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
