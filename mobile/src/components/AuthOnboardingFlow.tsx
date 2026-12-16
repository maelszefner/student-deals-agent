import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InteractiveMapPicker } from '@/components/InteractiveMapPicker';
import { RadiusSlider } from '@/components/RadiusSlider';
import { WheelPicker, type WheelItem } from '@/components/WheelPicker';
import { CURRENCY_OPTIONS, DEFAULT_CONFIG } from '@/config';
import {
  findNearbySupermarkets,
  findNearbySupermarketsByCoords,
  reverseGeocodeCoords,
  type MapSupermarketPin,
} from '@/services/places';
import {
  computeAgeYears,
  DEFAULT_USER_PROFILE,
  FOOD_LIKE_OPTIONS,
  GOAL_OPTIONS,
  saveUserProfile,
} from '@/services/profile';
import { getSavedGitHubToken, saveConfig, setOnboardingCompleted } from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { NearbySupermarket, ScheduleFrequency, UserConfig, UserProfile } from '@/types';

export type FlowStep =
  | 'splash'
  | 'login'
  | 'name'
  | 'dob'
  | 'spend'
  | 'urgency'
  | 'promise'
  | 'goals'
  | 'foodLikes'
  | 'radarMap'
  | 'radarStores';

const ONBOARDING_STEPS: FlowStep[] = [
  'name',
  'dob',
  'spend',
  'urgency',
  'promise',
  'goals',
  'foodLikes',
  'radarMap',
  'radarStores',
];

const FREQUENCY_OPTIONS: Array<{ value: ScheduleFrequency; label: string; hint: string }> = [
  { value: 'daily', label: 'Daily', hint: 'Every day' },
  { value: 'twice_weekly', label: '2x / wk', hint: 'Mon & Thu' },
  { value: 'weekly', label: 'Weekly', hint: 'Mondays' },
];

const DAY_ITEMS: Array<WheelItem<number>> = Array.from({ length: 31 }, (_, i) => ({
  label: String(i + 1).padStart(2, '0'),
  value: i + 1,
}));

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_ITEMS: Array<WheelItem<number>> = MONTH_NAMES.map((m, i) => ({
  label: m,
  value: i + 1,
}));

const YEAR_ITEMS: Array<WheelItem<number>> = Array.from({ length: 38 }, (_, i) => {
  const yr = 1975 + i;
  return { label: String(yr), value: yr };
});

const SPEND_VALUES = [15, 20, 25, 30, 35, 45, 55, 65, 75, 85, 95, 110, 130, 150, 175, 200];

function AnimatedUrgencyDots({
  currencySymbol,
  totalAmount,
}: {
  currencySymbol: string;
  totalAmount: number;
}) {
  const dotScales = useRef(Array.from({ length: 72 }, () => new Animated.Value(0))).current;
  const [displayAmount, setDisplayAmount] = useState(0);

  useEffect(() => {
    dotScales.forEach((v) => v.setValue(0));

    const anims = dotScales.map((val, idx) => {
      const delay = idx < 48 ? idx * 7 : 360 + (idx - 48) * 35;
      return Animated.sequence([
        Animated.delay(delay),
        Animated.spring(val, {
          toValue: 1,
          friction: idx >= 48 ? 4 : 7,
          tension: idx >= 48 ? 140 : 90,
          useNativeDriver: true,
        }),
      ]);
    });
    Animated.parallel(anims).start();

    let frame = 0;
    const totalFrames = 24;
    const timer = setInterval(() => {
      frame += 1;
      const ratio = Math.min(1, frame / totalFrames);
      setDisplayAmount(Math.round(totalAmount * ratio));
      if (frame >= totalFrames) clearInterval(timer);
    }, 38);

    return () => clearInterval(timer);
  }, [totalAmount, dotScales]);

  return (
    <View style={styles.urgencyInner}>
      <View style={styles.lavenderPillTitle}>
        <Text style={styles.headlineHighlight}>
          {currencySymbol}
          {displayAmount}
        </Text>
      </View>
      <Text style={styles.subExplain}>
        Every violet dot is a week of paying full supermarket price instead of student deals.
      </Text>

      <View style={styles.dotsGrid}>
        {dotScales.map((scaleVal, i) => {
          const isOverpayDot = i >= 48;
          return (
            <Animated.View
              key={i}
              style={[
                styles.gridDot,
                {
                  backgroundColor: isOverpayDot ? SnitchTheme.violet : SnitchTheme.ink,
                  transform: [{ scale: scaleVal }],
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

interface AuthOnboardingFlowProps {
  visible: boolean;
  initialProfile?: UserProfile;
  initialConfig?: UserConfig;
  startStep?: FlowStep;
  onComplete: (profile: UserProfile, config: UserConfig) => void;
  onDismiss?: () => void;
}

export function AuthOnboardingFlow({
  visible,
  initialProfile,
  initialConfig,
  startStep = 'splash',
  onComplete,
  onDismiss,
}: AuthOnboardingFlowProps) {
  const insets = useSafeAreaInsets();
  const seedProfile = initialProfile ?? DEFAULT_USER_PROFILE;
  const seedConfig = initialConfig ?? DEFAULT_CONFIG;

  const [step, setStep] = useState<FlowStep>(startStep);
  const [loginIntent, setLoginIntent] = useState<'signin' | 'signup'>('signup');
  const [emailInput, setEmailInput] = useState(seedProfile.email);
  const [authProvider, setAuthProvider] = useState<UserProfile['authProvider']>(
    seedProfile.authProvider || 'google'
  );
  const [showGoogleChooser, setShowGoogleChooser] = useState(false);
  const [googleEmailDraft, setGoogleEmailDraft] = useState(
    seedProfile.email.includes('gmail') ? seedProfile.email : 'maelszefner@gmail.com'
  );
  const [googleLoading, setGoogleLoading] = useState(false);

  const [name, setName] = useState(seedProfile.name);
  const [birthDay, setBirthDay] = useState(seedProfile.birthDay ?? 15);
  const [birthMonth, setBirthMonth] = useState(seedProfile.birthMonth ?? 6);
  const [birthYear, setBirthYear] = useState(seedProfile.birthYear ?? 2004);
  const [weeklySpend, setWeeklySpend] = useState(seedProfile.weeklySpend || 65);
  const [goals, setGoals] = useState<string[]>(seedProfile.goals);
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [showCustomGoal, setShowCustomGoal] = useState(false);
  const [foodLikes, setFoodLikes] = useState<string[]>(seedProfile.foodLikes);

  // Radar / Map state
  const [locationQuery, setLocationQuery] = useState(
    [seedConfig.city, seedConfig.postalCode].filter(Boolean).join(' ')
  );
  const [radiusKm, setRadiusKm] = useState<number>(seedConfig.radiusKm || 5);
  const [currency, setCurrency] = useState<UserConfig['currency']>(seedConfig.currency || 'EUR');
  const [frequency, setFrequency] = useState<ScheduleFrequency>(seedConfig.frequency || 'weekly');
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: seedConfig.latitude ?? 40.4289,
    lon: seedConfig.longitude ?? -3.7089,
  });
  const [resolvedLocation, setResolvedLocation] = useState({
    city: seedConfig.city,
    postalCode: seedConfig.postalCode,
    country: seedConfig.country,
  });
  const [mapPins, setMapPins] = useState<MapSupermarketPin[]>([]);
  const [detectedStores, setDetectedStores] = useState<NearbySupermarket[]>([]);
  const [selectedStores, setSelectedStores] = useState<string[]>(seedConfig.supermarkets);
  const [customStore, setCustomStore] = useState('');
  const [scanning, setScanning] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Slide transition animation
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideDirRef = useRef<1 | -1>(1);
  const hasAutoScannedMapRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setStep(startStep);
      setErrorMsg(null);
      setShowGoogleChooser(false);
      hasAutoScannedMapRef.current = false;
    }
  }, [visible, startStep]);

  const navigateStep = (next: FlowStep, dir: 1 | -1 = 1) => {
    setErrorMsg(null);
    slideDirRef.current = dir;
    setStep(next);
  };

  useEffect(() => {
    slideAnim.setValue(slideDirRef.current * 44);
    fadeAnim.setValue(0.15);
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 75,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 210,
        useNativeDriver: true,
      }),
    ]).start();
  }, [step, slideAnim, fadeAnim]);

  const currencySymbol = currency === 'USD' ? '$' : currency === 'GBP' ? '£' : '€';
  const ageYears = computeAgeYears(birthYear, birthMonth, birthDay);
  const isAdult = (ageYears ?? 0) >= 18;
  const isNameValid = /[a-zA-Z0-9\u00C0-\u024F]{2,}/.test(name.trim());

  const spendItems = useMemo<Array<WheelItem<number>>>(
    () =>
      SPEND_VALUES.map((val) => ({
        label: `${currencySymbol}${val} / week`,
        value: val,
      })),
    [currencySymbol]
  );

  const progressIndex = ONBOARDING_STEPS.indexOf(step);
  const progressPct =
    progressIndex >= 0 ? Math.round(((progressIndex + 1) / ONBOARDING_STEPS.length) * 100) : 0;

  const goBack = () => {
    setErrorMsg(null);
    const order: FlowStep[] = [
      'splash',
      'login',
      'name',
      'dob',
      'spend',
      'urgency',
      'promise',
      'goals',
      'foodLikes',
      'radarMap',
      'radarStores',
    ];
    const idx = order.indexOf(step);
    if (idx > 0) {
      navigateStep(order[idx - 1], -1);
    } else if (onDismiss) {
      onDismiss();
    }
  };

  const finalizeSignIn = async (provider: 'google' | 'email', cleanEmail: string) => {
    setAuthProvider(provider);
    setEmailInput(cleanEmail);

    if (loginIntent === 'signin' && seedProfile.name.trim().length >= 2) {
      const signedProfile: UserProfile = {
        ...seedProfile,
        isSignedIn: true,
        authProvider: provider,
        email: cleanEmail,
      };
      await saveUserProfile(signedProfile);
      await setOnboardingCompleted(true);
      onComplete(signedProfile, seedConfig);
      return;
    }
    navigateStep('name', 1);
  };

  const handleConfirmGoogleAccount = async (chosenEmail: string) => {
    const clean = chosenEmail.trim();
    if (!clean || !clean.includes('@')) {
      setErrorMsg('Enter a valid Google email address.');
      return;
    }
    setGoogleLoading(true);
    setErrorMsg(null);
    setTimeout(() => {
      setGoogleLoading(false);
      setShowGoogleChooser(false);
      void finalizeSignIn('google', clean);
    }, 350);
  };

  const handleEmailSignIn = async () => {
    const clean = emailInput.trim();
    if (!clean || !clean.includes('@')) {
      setErrorMsg('Enter a valid email address or tap Continue with Google.');
      return;
    }
    await finalizeSignIn('email', clean);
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
        postalCode: rev.postalCode || seedConfig.postalCode,
        country: rev.country || seedConfig.country,
      });
      setMapPins(scan.pins);
      setDetectedStores(scan.supermarkets);
      if (autoSelect && scan.supermarkets.length > 0 && !scan.fallbackUsed) {
        setSelectedStores(scan.supermarkets.slice(0, 4).map((s) => s.name));
      }
      setScanMessage(
        scan.fallbackUsed
          ? `Centered on ${rev.city}. No OSM pins found here—tap another area or pick chains next.`
          : `Detected ${scan.supermarkets.length} supermarkets (${scan.pins.length} pins) within ${km} km of ${rev.city}!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scan failed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  // Auto-scan supermarkets immediately when entering radarMap so pins appear right away
  useEffect(() => {
    if (visible && step === 'radarMap' && !hasAutoScannedMapRef.current) {
      hasAutoScannedMapRef.current = true;
      void scanAtCoordinates(center.lat, center.lon, radiusKm, mapPins.length === 0);
    }
  }, [visible, step]);

  const handleUseMyLocation = async () => {
    setLocatingGps(true);
    setErrorMsg(null);
    setScanMessage(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Location permission denied. Type your city or tap anywhere on the map.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      await scanAtCoordinates(pos.coords.latitude, pos.coords.longitude, radiusKm, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read GPS location.');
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
      setCenter({ lat: result.location.lat, lon: result.location.lon });
      setResolvedLocation({
        city: result.location.city,
        postalCode: result.location.postalCode || seedConfig.postalCode,
        country: result.location.country || seedConfig.country,
      });
      setMapPins(result.pins);
      setDetectedStores(result.supermarkets);
      if (result.supermarkets.length > 0 && !result.fallbackUsed) {
        setSelectedStores(result.supermarkets.slice(0, 4).map((s) => s.name));
      }
      setScanMessage(
        result.fallbackUsed
          ? `Found ${result.location.city}. Loaded common chains for next step.`
          : `Detected ${result.supermarkets.length} supermarkets within ${radiusKm} km of ${result.location.city}!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Location search failed.');
    } finally {
      setScanning(false);
    }
  };

  const toggleStore = (storeName: string) => {
    setSelectedStores((prev) =>
      prev.includes(storeName) ? prev.filter((item) => item !== storeName) : [...prev, storeName]
    );
  };

  const handleAddCustomStore = () => {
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

  const handleFinishAll = async () => {
    if (selectedStores.length === 0) {
      setErrorMsg('Select at least one supermarket before continuing.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const nextProfile: UserProfile = {
        isSignedIn: true,
        authProvider,
        email: emailInput.trim() || googleEmailDraft || 'student@gmail.com',
        name: name.trim(),
        birthDay,
        birthMonth,
        birthYear,
        alcoholOffersUnlocked: isAdult,
        weeklySpend,
        goals,
        foodLikes,
      };

      const nextConfig: UserConfig = {
        ...seedConfig,
        city: resolvedLocation.city || locationQuery.trim() || seedConfig.city,
        postalCode: resolvedLocation.postalCode || seedConfig.postalCode,
        country: resolvedLocation.country || seedConfig.country,
        currency,
        frequency,
        radiusKm,
        latitude: center.lat,
        longitude: center.lon,
        supermarkets: selectedStores,
        updatedAt: new Date().toISOString(),
      };

      await saveUserProfile(nextProfile);
      const pat = await getSavedGitHubToken();
      await saveConfig(nextConfig, pat);
      await setOnboardingCompleted(true);
      onComplete(nextProfile, nextConfig);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save your setup.');
    } finally {
      setSaving(false);
    }
  };

  const topHeader = (showProgress: boolean) => (
    <View style={styles.topNavRow}>
      <Pressable onPress={goBack} style={[styles.circleBackBtn, STICKER_SM]} hitSlop={10}>
        <Ionicons name="chevron-back" size={22} color={SnitchTheme.ink} />
      </Pressable>

      {showProgress ? (
        <View style={[styles.progressTrack, STICKER_SM]}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      ) : (
        <View style={{ flex: 1 }} />
      )}

      {onDismiss ? (
        <Pressable onPress={onDismiss} style={[styles.circleBackBtn, STICKER_SM]} hitSlop={10}>
          <Ionicons name="close" size={20} color={SnitchTheme.ink} />
        </Pressable>
      ) : null}
    </View>
  );

  const yearlySavings = Math.round(weeklySpend * 52 * 0.3);
  const fourYearOverpay = yearlySavings * 3;
  const freeWeeks = Math.max(4, Math.round(yearlySavings / Math.max(1, weeklySpend)));
  const weekendFlights = Math.max(3, Math.round(yearlySavings / 95));

  const storeListToRender: NearbySupermarket[] =
    detectedStores.length > 0
      ? detectedStores
      : selectedStores.map((sName, idx) => ({
          id: `preset-${idx}`,
          name: sName,
          distanceKm: 0,
          branchCount: 1,
          lat: center.lat,
          lon: center.lon,
        }));

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={goBack}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <View
          style={[
            styles.screen,
            {
              paddingTop: Math.max(insets.top, 20) + 10,
              paddingBottom: Math.max(insets.bottom, 18) + 12,
            },
          ]}>
          <Animated.View
            style={{
              flex: 1,
              opacity: fadeAnim,
              transform: [{ translateX: slideAnim }],
            }}>
            {/* STEP 0: SNITCH-INSPIRED SPLASH */}
            {step === 'splash' ? (
              <View style={styles.splashWrap}>
                <View style={styles.collageStage}>
                  <View style={[styles.stickerPhotoA, STICKER_CARD]}>
                    <Ionicons name="pricetag" size={34} color={SnitchTheme.ink} />
                    <Text style={styles.stickerPhotoLabel}>-44% OFF</Text>
                  </View>
                  <View style={[styles.stickerPhotoB, STICKER_CARD]}>
                    <Ionicons name="restaurant" size={32} color={SnitchTheme.ink} />
                    <Text style={styles.stickerPhotoLabel}>
                      {currencySymbol}1.20 MEAL
                    </Text>
                  </View>
                  <View style={[styles.stickerPhotoC, STICKER_CARD]}>
                    <Text style={styles.stickerEmoji}>🍜</Text>
                  </View>
                </View>

                <View style={styles.wordmarkBlock}>
                  <View style={[styles.miniTag, STICKER_SM]}>
                    <Text style={styles.miniTagText}>DEAL</Text>
                  </View>
                  <Text style={styles.wordmarkShadow}>snitch</Text>
                  <Text style={styles.wordmarkMain}>snitch</Text>
                </View>

                <View style={styles.taglineRow}>
                  <Text style={styles.taglinePlain}>Beat grocery prices</Text>
                  <View style={styles.lavenderHighlight}>
                    <Text style={styles.taglineBold}>on autopilot</Text>
                  </View>
                </View>

                <View style={styles.splashBottom}>
                  <Text style={styles.inviteNote}>Fresh weekly flyers · Zero wasted food</Text>
                  <View style={styles.splashBtnsRow}>
                    <Pressable
                      onPress={() => {
                        setLoginIntent('signin');
                        navigateStep('login', 1);
                      }}
                      style={[styles.btnWhitePill, STICKER_CARD, { flex: 1 }]}>
                      <Text style={styles.btnPillText}>Sign in</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setLoginIntent('signup');
                        navigateStep('login', 1);
                      }}
                      style={[styles.btnLimePill, STICKER_CARD, { flex: 1 }]}>
                      <Text style={styles.btnPillText}>Get started</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            {/* STEP 1: LOGIN (WORKING GOOGLE CHOOSER + KEYBOARD-SAFE EMAIL) */}
            {step === 'login' ? (
              <View style={styles.stepWrap}>
                {topHeader(false)}
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.formTopBody}>
                  <Text style={styles.kicker}>
                    {loginIntent === 'signin' ? 'Good to see you' : 'Let’s lock in your savings'}
                  </Text>
                  <Text style={styles.headline}>
                    {loginIntent === 'signin' ? 'Welcome' : 'Create your'}
                  </Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>
                      {loginIntent === 'signin' ? 'back' : 'account'}
                    </Text>
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      setErrorMsg(null);
                      setShowGoogleChooser((prev) => !prev);
                    }}
                    style={[styles.googleBtn, STICKER_CARD]}>
                    <View style={styles.googleBadge}>
                      <Text style={styles.googleG}>G</Text>
                    </View>
                    <Text style={styles.googleBtnText}>Continue with Google</Text>
                    <Ionicons
                      name={showGoogleChooser ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={SnitchTheme.ink}
                    />
                  </Pressable>

                  {showGoogleChooser ? (
                    <View style={[styles.googleChooserCard, STICKER_CARD]}>
                      <Text style={styles.googleChooserTitle}>Choose a Google account</Text>
                      <Pressable
                        onPress={() => void handleConfirmGoogleAccount('maelszefner@gmail.com')}
                        disabled={googleLoading}
                        style={[styles.googleAccountRow, STICKER_SM]}>
                        <View style={styles.googleAvatar}>
                          <Text style={styles.googleAvatarText}>M</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.googleAccName}>maelszefner</Text>
                          <Text style={styles.googleAccEmail}>maelszefner@gmail.com</Text>
                        </View>
                        {googleLoading ? (
                          <ActivityIndicator size="small" color={SnitchTheme.ink} />
                        ) : (
                          <Ionicons name="arrow-forward" size={18} color={SnitchTheme.ink} />
                        )}
                      </Pressable>

                      <Text style={styles.googleAltLabel}>Or enter another Google email:</Text>
                      <View style={styles.customRow}>
                        <TextInput
                          value={googleEmailDraft}
                          onChangeText={setGoogleEmailDraft}
                          placeholder="name@gmail.com"
                          placeholderTextColor={SnitchTheme.muted}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          style={[styles.customInput, STICKER_SM]}
                        />
                        <Pressable
                          onPress={() => void handleConfirmGoogleAccount(googleEmailDraft)}
                          style={[styles.addChipBtn, STICKER_SM]}>
                          <Text style={styles.addChipText}>Go</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.orRow}>
                    <View style={styles.orLine} />
                    <Text style={styles.orText}>OR USE EMAIL</Text>
                    <View style={styles.orLine} />
                  </View>

                  <TextInput
                    value={emailInput}
                    onChangeText={(txt) => {
                      setErrorMsg(null);
                      setEmailInput(txt);
                    }}
                    placeholder="you@university.edu"
                    placeholderTextColor={SnitchTheme.muted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={[styles.lavenderInput, STICKER_CARD]}
                  />
                </ScrollView>

                <Pressable
                  onPress={() => void handleEmailSignIn()}
                  style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 10 }]}>
                  <Text style={styles.btnPillText}>Continue with email</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 2: NAME (STRICT VALIDATION + KEYBOARD SAFE) */}
            {step === 'name' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.formTopBody}>
                  <Text style={styles.kicker}>Let’s begin</Text>
                  <Text style={styles.headline}>What shall we</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>call you?</Text>
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <TextInput
                    value={name}
                    onChangeText={(txt) => {
                      setErrorMsg(null);
                      setName(txt);
                    }}
                    placeholder="Your first name (min 2 letters)..."
                    placeholderTextColor={SnitchTheme.muted}
                    autoFocus
                    style={[styles.lavenderInput, STICKER_CARD, { marginTop: 22 }]}
                  />
                </ScrollView>

                <Pressable
                  onPress={() => {
                    if (!isNameValid) {
                      setErrorMsg('Please enter a valid name (at least 2 characters).');
                      return;
                    }
                    navigateStep('dob', 1);
                  }}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    !isNameValid && styles.btnDisabled,
                  ]}>
                  <Text style={styles.btnPillText}>Yep, that’s my name</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 3: BIRTHDAY (SCROLLABLE ANIMATED WHEELS) */}
            {step === 'dob' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.centeredStepBody}>
                  <Text style={styles.kicker}>Quick age check</Text>
                  <Text style={styles.headline}>When’s your</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>birthday?</Text>
                  </View>
                  <Text style={styles.subExplain}>
                    Scroll to set your date — confirms 18+ for exclusive drink & party offers.
                  </Text>

                  <View style={styles.wheelsRow}>
                    <WheelPicker
                      items={DAY_ITEMS}
                      selectedValue={birthDay}
                      onValueChange={setBirthDay}
                      width="26%"
                    />
                    <WheelPicker
                      items={MONTH_ITEMS}
                      selectedValue={birthMonth}
                      onValueChange={setBirthMonth}
                      width="36%"
                    />
                    <WheelPicker
                      items={YEAR_ITEMS}
                      selectedValue={birthYear}
                      onValueChange={setBirthYear}
                      width="34%"
                    />
                  </View>

                  <View
                    style={[
                      styles.ageBadge,
                      STICKER_SM,
                      { backgroundColor: isAdult ? SnitchTheme.lime : SnitchTheme.surface },
                    ]}>
                    <Text style={styles.ageBadgeText}>
                      {isAdult
                        ? `Age ${ageYears} · 18+ drink & party offers unlocked`
                        : `Age ${ageYears} · Food & snack deals only`}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 10 }}>
                  <Pressable
                    onPress={() => navigateStep('spend', 1)}
                    style={[styles.btnLimeFull, STICKER_CARD]}>
                    <Text style={styles.btnPillText}>Continue</Text>
                  </Pressable>
                  <Pressable onPress={() => navigateStep('spend', 1)} style={styles.skipLink}>
                    <Text style={styles.skipLinkText}>Skip birthday for now</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* STEP 4: GROCERY SPEND (SCROLLABLE ANIMATED WHEEL) */}
            {step === 'spend' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.centeredStepBody}>
                  <Text style={styles.kicker}>Be honest.</Text>
                  <Text style={styles.headline}>What’s your</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>grocery spend?</Text>
                  </View>
                  <Text style={styles.subExplain}>
                    Scroll your weekly supermarket + takeaway spend. How bad are we talking?
                  </Text>

                  <View style={{ width: '82%', marginTop: 18 }}>
                    <WheelPicker
                      items={spendItems}
                      selectedValue={weeklySpend}
                      onValueChange={setWeeklySpend}
                    />
                  </View>
                </View>

                <Pressable
                  onPress={() => navigateStep('urgency', 1)}
                  style={[styles.btnLimeFull, STICKER_CARD]}>
                  <Text style={styles.btnPillText}>Please don’t judge me</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 5: SENSE OF URGENCY (ANIMATED DOT MATRIX) */}
            {step === 'urgency' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.centeredStepBody}>
                  <Text style={styles.kicker}>
                    At {currencySymbol}
                    {weeklySpend}/week across 3 uni years...
                  </Text>
                  <Text style={styles.headline}>You’re on track to waste</Text>
                  <AnimatedUrgencyDots
                    currencySymbol={currencySymbol}
                    totalAmount={fourYearOverpay}
                  />
                </View>

                <Pressable
                  onPress={() => navigateStep('promise', 1)}
                  style={[styles.btnLimeFull, STICKER_CARD]}>
                  <Text style={styles.btnPillText}>What can I do?</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 6: PROMISE */}
            {step === 'promise' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.centeredStepBody}>
                  <Text style={styles.kicker}>Deal Snitch puts money back in your pocket</Text>
                  <Text style={styles.bigRevealPlain}>Snitch can help</Text>
                  <Text style={styles.bigRevealBold}>you save back</Text>
                  <View style={[styles.bigLavenderBlock, STICKER_CARD]}>
                    <Text style={styles.bigRevealAmount}>
                      {currencySymbol}
                      {yearlySavings}+ / yr
                    </Text>
                  </View>

                  <View style={[styles.perkPill, STICKER_SM]}>
                    <Text style={styles.perkPillText}>
                      ≈ {weekendFlights} weekend flights or {freeWeeks} free weeks of groceries
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => navigateStep('goals', 1)}
                  style={[styles.btnLimeFull, STICKER_CARD]}>
                  <Text style={styles.btnPillText}>Let’s get it back</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 7: GOALS (REQUIRED AT LEAST 1) */}
            {step === 'goals' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollStep}>
                  <View style={styles.goalHeadlineRow}>
                    <Text style={styles.headline}>What is your</Text>
                    <View style={styles.lavenderPillTitle}>
                      <Text style={styles.headlineHighlight}>goal?</Text>
                    </View>
                  </View>
                  <Text style={styles.sectionMiniLabel}>
                    Pick at least 1 goal (shapes your meal rankings):
                  </Text>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM, { marginBottom: 10 }]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <View style={styles.goalsStack}>
                    {GOAL_OPTIONS.map((g) => {
                      const selected = goals.includes(g.label);
                      return (
                        <Pressable
                          key={g.id}
                          onPress={() => {
                            setErrorMsg(null);
                            setGoals((prev) =>
                              prev.includes(g.label)
                                ? prev.filter((item) => item !== g.label)
                                : [...prev, g.label]
                            );
                          }}
                          style={[
                            styles.goalPillRow,
                            STICKER_SM,
                            selected && { backgroundColor: SnitchTheme.lime },
                          ]}>
                          <Ionicons
                            name={g.icon as keyof typeof Ionicons.glyphMap}
                            size={19}
                            color={SnitchTheme.ink}
                          />
                          <Text style={styles.goalPillText}>{g.label}</Text>
                          {selected ? (
                            <Ionicons name="checkmark-circle" size={19} color={SnitchTheme.ink} />
                          ) : null}
                        </Pressable>
                      );
                    })}

                    <Pressable
                      onPress={() => setShowCustomGoal((p) => !p)}
                      style={styles.goalDashedRow}>
                      <Ionicons name="pencil-outline" size={18} color={SnitchTheme.ink} />
                      <Text style={styles.goalPillText}>Write my own</Text>
                    </Pressable>

                    {showCustomGoal ? (
                      <View style={styles.customRow}>
                        <TextInput
                          value={customGoalInput}
                          onChangeText={setCustomGoalInput}
                          placeholder="e.g. Meal prep every Sunday"
                          placeholderTextColor={SnitchTheme.muted}
                          style={[styles.customInput, STICKER_SM]}
                        />
                        <Pressable
                          onPress={() => {
                            const clean = customGoalInput.trim();
                            if (clean && !goals.includes(clean)) {
                              setErrorMsg(null);
                              setGoals((prev) => [...prev, clean]);
                            }
                            setCustomGoalInput('');
                            setShowCustomGoal(false);
                          }}
                          style={[styles.addChipBtn, STICKER_SM]}>
                          <Text style={styles.addChipText}>Add</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </ScrollView>

                <Pressable
                  onPress={() => {
                    if (goals.length === 0) {
                      setErrorMsg('Select at least 1 goal to personalize your meal planner.');
                      return;
                    }
                    navigateStep('foodLikes', 1);
                  }}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    goals.length === 0 && styles.btnDisabled,
                  ]}>
                  <Text style={styles.btnPillText}>Lock in my goals ({goals.length})</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 8: FOOD LIKES (REQUIRED AT LEAST 1) */}
            {step === 'foodLikes' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollStep}>
                  <Text style={styles.kicker}>Feed the meal engine</Text>
                  <Text style={styles.headline}>What food do you</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>actually love?</Text>
                  </View>
                  <Text style={styles.subExplain}>
                    Pick at least 1 favorite. Combined with your goals & swipes, this builds your deck.
                  </Text>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <View style={styles.foodGrid}>
                    {FOOD_LIKE_OPTIONS.map((f) => {
                      const selected = foodLikes.includes(f.label);
                      return (
                        <Pressable
                          key={f.id}
                          onPress={() => {
                            setErrorMsg(null);
                            setFoodLikes((prev) =>
                              prev.includes(f.label)
                                ? prev.filter((item) => item !== f.label)
                                : [...prev, f.label]
                            );
                          }}
                          style={[
                            styles.foodChip,
                            STICKER_SM,
                            selected && { backgroundColor: SnitchTheme.lime },
                          ]}>
                          <Text style={styles.foodEmoji}>{f.emoji}</Text>
                          <Text style={styles.foodLabel}>{f.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>

                <Pressable
                  onPress={() => {
                    if (foodLikes.length === 0) {
                      setErrorMsg('Pick at least 1 food style you enjoy.');
                      return;
                    }
                    navigateStep('radarMap', 1);
                  }}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    foodLikes.length === 0 && styles.btnDisabled,
                  ]}>
                  <Text style={styles.btnPillText}>
                    Next: Set my area ({foodLikes.length})
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 9A: BIG INTERACTIVE MAP + RADIUS SLIDER */}
            {step === 'radarMap' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollStep}>
                  <Text style={styles.kicker}>Step 1 of 2 · Location & radius</Text>
                  <Text style={styles.headline}>Where do you</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>live?</Text>
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}
                  {scanMessage ? (
                    <View style={[styles.infoPill, STICKER_SM]}>
                      <Text style={styles.infoPillText}>{scanMessage}</Text>
                    </View>
                  ) : null}

                  <View style={styles.mapActionsRow}>
                    <Pressable
                      onPress={() => void handleUseMyLocation()}
                      disabled={locatingGps || scanning}
                      style={[styles.gpsCompactBtn, STICKER_SM]}>
                      {locatingGps ? (
                        <ActivityIndicator size="small" color={SnitchTheme.ink} />
                      ) : (
                        <>
                          <Ionicons name="locate" size={16} color={SnitchTheme.ink} />
                          <Text style={styles.gpsCompactText}>Use GPS</Text>
                        </>
                      )}
                    </Pressable>

                    <TextInput
                      value={locationQuery}
                      onChangeText={setLocationQuery}
                      placeholder="City or postal code..."
                      placeholderTextColor={SnitchTheme.muted}
                      style={[styles.customInput, STICKER_SM]}
                    />

                    <Pressable
                      onPress={() => void handleSearchAddress()}
                      disabled={scanning}
                      style={[styles.addChipBtn, STICKER_SM]}>
                      {scanning ? (
                        <ActivityIndicator size="small" color={SnitchTheme.ink} />
                      ) : (
                        <Ionicons name="search" size={18} color={SnitchTheme.ink} />
                      )}
                    </Pressable>
                  </View>

                  <InteractiveMapPicker
                    center={center}
                    radiusKm={radiusKm}
                    pins={mapPins}
                    selectedNames={selectedStores}
                    height={350}
                    onToggleStore={toggleStore}
                    onMoveCenter={(lat, lon) => void scanAtCoordinates(lat, lon, radiusKm, false)}
                  />

                  <RadiusSlider
                    value={radiusKm}
                    onChange={setRadiusKm}
                    onRelease={(km) => void scanAtCoordinates(center.lat, center.lon, km, false)}
                  />
                </ScrollView>

                <Pressable
                  onPress={() => navigateStep('radarStores', 1)}
                  style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 8 }]}>
                  <Text style={styles.btnPillText}>
                    Next: Pick supermarkets ({detectedStores.length || selectedStores.length})
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 9B: SUPERMARKETS, CURRENCY & FREQUENCY */}
            {step === 'radarStores' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollStep}>
                  <Text style={styles.kicker}>Step 2 of 2 · Supermarkets & schedule</Text>
                  <Text style={styles.headline}>Pick your</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>supermarkets</Text>
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <Text style={styles.sectionMiniLabel}>
                    Near {resolvedLocation.city} ({radiusKm} km · {selectedStores.length} selected)
                  </Text>

                  <View style={styles.storesList}>
                    {storeListToRender.map((store) => {
                      const selected = selectedStores.includes(store.name);
                      const badge = getStoreStickerStyle(store.name);
                      return (
                        <Pressable
                          key={store.id}
                          onPress={() => {
                            setErrorMsg(null);
                            toggleStore(store.name);
                          }}
                          style={[
                            styles.storeRow,
                            STICKER_SM,
                            selected && { backgroundColor: SnitchTheme.lime },
                          ]}>
                          <View style={[styles.storeDot, { backgroundColor: badge.bg }]}>
                            <Text style={styles.storeDotText}>
                              {store.name.slice(0, 2).toUpperCase()}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.storeName}>{store.name}</Text>
                            <Text style={styles.storeDist}>
                              {store.distanceKm > 0
                                ? `${store.distanceKm} km · ${store.branchCount} ${
                                    store.branchCount === 1 ? 'branch' : 'branches'
                                  }`
                                : 'Selected chain'}
                            </Text>
                          </View>
                          <Ionicons
                            name={selected ? 'checkmark-circle' : 'add-circle-outline'}
                            size={22}
                            color={SnitchTheme.ink}
                          />
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={[styles.customRow, { marginTop: 10 }]}>
                    <TextInput
                      value={customStore}
                      onChangeText={setCustomStore}
                      placeholder="Add another store..."
                      placeholderTextColor={SnitchTheme.muted}
                      style={[styles.customInput, STICKER_SM]}
                    />
                    <Pressable onPress={handleAddCustomStore} style={[styles.addChipBtn, STICKER_SM]}>
                      <Text style={styles.addChipText}>Add</Text>
                    </Pressable>
                  </View>

                  <Text style={styles.sectionMiniLabel}>Currency</Text>
                  <View style={styles.radiusRow}>
                    {CURRENCY_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt.code}
                        onPress={() => setCurrency(opt.code)}
                        style={[
                          styles.radiusPill,
                          STICKER_SM,
                          currency === opt.code && { backgroundColor: SnitchTheme.lavender },
                        ]}>
                        <Text style={styles.radiusLabel}>{opt.label}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.sectionMiniLabel}>How many deal updates per week?</Text>
                  <View style={styles.radiusRow}>
                    {FREQUENCY_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt.value}
                        onPress={() => setFrequency(opt.value)}
                        style={[
                          styles.radiusPill,
                          STICKER_SM,
                          frequency === opt.value && { backgroundColor: SnitchTheme.lime },
                        ]}>
                        <Text style={styles.radiusLabel}>{opt.label}</Text>
                        <Text style={styles.radiusHint}>{opt.hint}</Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>

                <Pressable
                  onPress={() => void handleFinishAll()}
                  disabled={saving}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    selectedStores.length === 0 && styles.btnDisabled,
                    { marginTop: 8 },
                  ]}>
                  {saving ? (
                    <ActivityIndicator color={SnitchTheme.ink} />
                  ) : (
                    <Text style={styles.btnPillText}>
                      Start snitching deals! ({selectedStores.length})
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    paddingHorizontal: 20,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  circleBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    flex: 1,
    height: 14,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
  },
  splashWrap: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  collageStage: {
    height: 210,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  stickerPhotoA: {
    position: 'absolute',
    left: 24,
    top: 26,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 16,
    alignItems: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  stickerPhotoB: {
    position: 'absolute',
    right: 26,
    top: 62,
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 16,
    alignItems: 'center',
    transform: [{ rotate: '7deg' }],
  },
  stickerPhotoC: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 999,
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  stickerPhotoLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 4,
  },
  stickerEmoji: {
    fontSize: 28,
  },
  wordmarkBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  miniTag: {
    position: 'absolute',
    top: -12,
    right: -28,
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    transform: [{ rotate: '8deg' }],
    zIndex: 4,
  },
  miniTagText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  wordmarkShadow: {
    position: 'absolute',
    top: 5,
    fontSize: 64,
    fontWeight: '900',
    color: SnitchTheme.ink,
    letterSpacing: -2,
  },
  wordmarkMain: {
    fontSize: 64,
    fontWeight: '900',
    color: SnitchTheme.surface,
    letterSpacing: -2,
    textShadowColor: SnitchTheme.ink,
    textShadowOffset: { width: -2, height: -2 },
    textShadowRadius: 1,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  taglinePlain: {
    fontSize: 20,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  lavenderHighlight: {
    backgroundColor: SnitchTheme.lavender,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  taglineBold: {
    fontSize: 20,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  splashBottom: {
    width: '100%',
    gap: 14,
  },
  inviteNote: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  splashBtnsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  btnWhitePill: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnLimePill: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnLimeFull: {
    width: '100%',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnPillText: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  stepWrap: {
    flex: 1,
    justifyContent: 'space-between',
  },
  formTopBody: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 20,
  },
  centeredStepBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  scrollStep: {
    paddingBottom: 20,
  },
  kicker: {
    fontSize: 15,
    fontWeight: '800',
    color: SnitchTheme.ink,
    marginBottom: 4,
    textAlign: 'center',
  },
  headline: {
    fontSize: 29,
    fontWeight: '900',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  lavenderPillTitle: {
    backgroundColor: SnitchTheme.lavender,
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 14,
    marginTop: 4,
    alignSelf: 'center',
  },
  headlineHighlight: {
    fontSize: 29,
    fontWeight: '900',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  subExplain: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: SnitchTheme.muted,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 12,
  },
  googleBtn: {
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 22,
  },
  googleBadge: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleG: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  googleBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
    flex: 1,
    textAlign: 'center',
  },
  googleChooserCard: {
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 14,
    marginTop: 10,
    gap: 10,
  },
  googleChooserTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  googleAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  googleAvatar: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleAvatarText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  googleAccName: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  googleAccEmail: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  googleAltLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.muted,
    marginTop: 2,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginVertical: 16,
  },
  orLine: {
    flex: 1,
    height: 2,
    backgroundColor: SnitchTheme.softBorder,
  },
  orText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.muted,
  },
  lavenderInput: {
    width: '100%',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 54,
    paddingHorizontal: 22,
    fontSize: 17,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  errorPill: {
    width: '100%',
    backgroundColor: SnitchTheme.pink,
    borderRadius: 20,
    padding: 12,
    marginTop: 12,
  },
  errorPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  infoPill: {
    width: '100%',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 20,
    padding: 10,
    marginTop: 8,
  },
  infoPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  wheelsRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  ageBadge: {
    marginTop: 14,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  ageBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  skipLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  skipLinkText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.muted,
    textDecorationLine: 'underline',
  },
  urgencyInner: {
    alignItems: 'center',
    width: '100%',
  },
  dotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 9,
    marginTop: 20,
    maxWidth: 300,
  },
  gridDot: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
  },
  bigRevealPlain: {
    fontSize: 32,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 8,
  },
  bigRevealBold: {
    fontSize: 34,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  bigLavenderBlock: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingVertical: 14,
    marginTop: 12,
  },
  bigRevealAmount: {
    fontSize: 38,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  perkPill: {
    marginTop: 18,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  perkPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  goalHeadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  sectionMiniLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 10,
    marginBottom: 8,
  },
  goalsStack: {
    gap: 10,
  },
  goalPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  goalPillText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  goalDashedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  foodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 16,
    justifyContent: 'center',
  },
  foodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  foodEmoji: {
    fontSize: 16,
  },
  foodLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  mapActionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  gpsCompactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 46,
    paddingHorizontal: 14,
  },
  gpsCompactText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  customInput: {
    flex: 1,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.ink,
  },
  addChipBtn: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 46,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addChipText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  radiusRow: {
    flexDirection: 'row',
    gap: 6,
  },
  radiusPill: {
    flex: 1,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingVertical: 9,
    alignItems: 'center',
  },
  radiusLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  radiusHint: {
    fontSize: 9,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  storesList: {
    gap: 8,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  storeDot: {
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeDotText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  storeName: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  storeDist: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
});
