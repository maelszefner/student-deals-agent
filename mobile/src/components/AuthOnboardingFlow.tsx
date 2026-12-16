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
  | 'receipt'
  | 'goals'
  | 'foodLikes'
  | 'radarMap'
  | 'radarStores'
  | 'frequency';

const ONBOARDING_STEPS: FlowStep[] = [
  'name',
  'dob',
  'spend',
  'receipt',
  'goals',
  'foodLikes',
  'radarMap',
  'radarStores',
  'frequency',
];

const FREQUENCY_CARDS: Array<{
  value: ScheduleFrequency;
  title: string;
  subtitle: string;
  badge?: string;
}> = [
  {
    value: 'daily',
    title: 'Every day',
    subtitle: 'Fresh flash deals & daily recipe refresh at 08:00 UTC.',
  },
  {
    value: 'twice_weekly',
    title: 'Twice a week',
    subtitle: 'Monday & Thursday drops — matches supermarket flyer resets.',
    badge: 'RECOMMENDED',
  },
  {
    value: 'weekly',
    title: 'Once a week',
    subtitle: 'One clean Monday morning roundup of deals + 3 meals.',
  },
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

function AnimatedGroceryReceipt({
  currencySymbol,
  weeklySpend,
  revealedSavings,
}: {
  currencySymbol: string;
  weeklySpend: number;
  revealedSavings: boolean;
}) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lineAnims = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;
  const savingsAnim = useRef(new Animated.Value(0)).current;

  const threeYearTotal = weeklySpend * 52 * 3;
  const withSnitchTotal = Math.round(threeYearTotal * 0.7);
  const totalSaved = threeYearTotal - withSnitchTotal;
  const freeWeeks = Math.max(8, Math.round(totalSaved / Math.max(1, weeklySpend)));
  const flights = Math.max(5, Math.round(totalSaved / 95));

  const [displayTotal, setDisplayTotal] = useState(0);
  const [displaySaved, setDisplaySaved] = useState(0);

  useEffect(() => {
    lineAnims.forEach((a) => a.setValue(0));
    savingsAnim.setValue(0);
    setDisplaySaved(0);

    Animated.stagger(
      210,
      lineAnims.map((a) =>
        Animated.spring(a, {
          toValue: 1,
          friction: 7,
          tension: 70,
          useNativeDriver: true,
        })
      )
    ).start();

    let frame = 0;
    const frames = 26;
    const timer = setInterval(() => {
      frame += 1;
      setDisplayTotal(Math.round((threeYearTotal * Math.min(1, frame / frames))));
      if (frame >= frames) clearInterval(timer);
    }, 34);

    return () => clearInterval(timer);
  }, [threeYearTotal, lineAnims, savingsAnim]);

  useEffect(() => {
    if (!revealedSavings) return;

    Animated.spring(savingsAnim, {
      toValue: 1,
      friction: 6,
      tension: 65,
      useNativeDriver: true,
    }).start();

    const scrollTimer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);

    let frame = 0;
    const frames = 22;
    const timer = setInterval(() => {
      frame += 1;
      setDisplaySaved(Math.round(totalSaved * Math.min(1, frame / frames)));
      if (frame >= frames) clearInterval(timer);
    }, 32);

    return () => {
      clearTimeout(scrollTimer);
      clearInterval(timer);
    };
  }, [revealedSavings, totalSaved, savingsAnim]);

  const animRowStyle = (a: Animated.Value) => ({
    opacity: a,
    transform: [
      {
        translateY: a.interpolate({
          inputRange: [0, 1],
          outputRange: [14, 0],
        }),
      },
    ],
  });

  return (
    <View style={[styles.receiptOuter, STICKER_CARD]}>
      <View style={styles.receiptTopBar}>
        <Text style={styles.receiptStoreName}>UNI GROCERY CHECK #001</Text>
        <Text style={styles.receiptStoreSub}>3 YEARS · FULL PRICE RECEIPT</Text>
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.receiptScroll}>
        <Animated.View style={[styles.receiptRow, animRowStyle(lineAnims[0])]}>
          <Text style={styles.receiptItem}>Weekly spend</Text>
          <Text style={styles.receiptAmount}>
            {currencySymbol}
            {weeklySpend} / wk
          </Text>
        </Animated.View>

        <Animated.View style={[styles.receiptRow, animRowStyle(lineAnims[1])]}>
          <Text style={styles.receiptItem}>× Weeks in a year</Text>
          <Text style={styles.receiptAmount}>× 52 wks</Text>
        </Animated.View>

        <Animated.View style={[styles.receiptRow, animRowStyle(lineAnims[2])]}>
          <Text style={styles.receiptItem}>× Years of uni</Text>
          <Text style={styles.receiptAmount}>× 3 yrs</Text>
        </Animated.View>

        <View style={styles.receiptDashedDivider} />

        <Animated.View style={[styles.receiptTotalRow, animRowStyle(lineAnims[3])]}>
          <Text style={styles.receiptTotalLabel}>3-YR TOTAL BILL</Text>
          <Text style={styles.receiptTotalVal}>
            {currencySymbol}
            {displayTotal.toLocaleString()}
          </Text>
        </Animated.View>

        {revealedSavings ? (
          <Animated.View
            style={[
              styles.receiptSavingsSection,
              {
                opacity: savingsAnim,
                transform: [
                  {
                    translateY: savingsAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              },
            ]}>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptItem}>With Deal Snitch (-30%)</Text>
              <Text style={styles.receiptMinus}>
                - {currencySymbol}
                {withSnitchTotal.toLocaleString()}
              </Text>
            </View>

            <View style={styles.receiptDashedDivider} />

            <View style={[styles.receiptSavedStamp, STICKER_SM]}>
              <Text style={styles.receiptSavedAmount}>
                {currencySymbol}
                {displaySaved.toLocaleString()} SAVED
              </Text>
              <Text style={styles.receiptSavedTag}>with Deal Snitch!</Text>
            </View>

            <Text style={styles.receiptPerkNote}>
              ≈ {flights} weekend flights or {freeWeeks} free weeks of groceries
            </Text>
          </Animated.View>
        ) : null}
      </ScrollView>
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
  const [receiptRevealed, setReceiptRevealed] = useState(false);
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideDirRef = useRef<1 | -1>(1);
  const hasAutoScannedMapRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setStep(startStep);
      setErrorMsg(null);
      setShowGoogleChooser(false);
      setReceiptRevealed(false);
      hasAutoScannedMapRef.current = false;
    }
  }, [visible, startStep]);

  const navigateStep = (next: FlowStep, dir: 1 | -1 = 1) => {
    setErrorMsg(null);
    if (next === 'receipt') setReceiptRevealed(false);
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
      'receipt',
      'goals',
      'foodLikes',
      'radarMap',
      'radarStores',
      'frequency',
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
    }, 300);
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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scan failed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (visible && step === 'radarMap' && !hasAutoScannedMapRef.current) {
      hasAutoScannedMapRef.current = true;
      void scanAtCoordinates(center.lat, center.lon, radiusKm, mapPins.length === 0);
    }
  }, [visible, step]);

  const handleUseMyLocation = async () => {
    setLocatingGps(true);
    setErrorMsg(null);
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
    setSaving(true);
    setErrorMsg(null);
    try {
      const nextProfile: UserProfile = {
        isSignedIn: true,
        authProvider,
        email: emailInput.trim() || googleEmailDraft || 'student@gmail.com',
        name: name.trim() || 'Student Chef',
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

            {/* STEP 1: LOGIN */}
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

            {/* STEP 2: NAME */}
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

            {/* STEP 3: BIRTHDAY */}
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

            {/* STEP 4: GROCERY SPEND */}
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
                  onPress={() => navigateStep('receipt', 1)}
                  style={[styles.btnLimeFull, STICKER_CARD]}>
                  <Text style={styles.btnPillText}>Please don’t judge me</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 5: ANIMATED GROCERY RECEIPT + AUTO-SCROLL SAVINGS SUBTRACTION */}
            {step === 'receipt' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.receiptStepBody}>
                  <Text style={styles.kicker}>Here’s your 3-year grocery bill...</Text>
                  <Text style={styles.headline}>
                    {receiptRevealed ? 'Look what Snitch' : 'Your uni'}
                  </Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>
                      {receiptRevealed ? 'puts back!' : 'receipt check'}
                    </Text>
                  </View>

                  <AnimatedGroceryReceipt
                    currencySymbol={currencySymbol}
                    weeklySpend={weeklySpend}
                    revealedSavings={receiptRevealed}
                  />
                </View>

                <Pressable
                  onPress={() => {
                    if (!receiptRevealed) {
                      setReceiptRevealed(true);
                    } else {
                      navigateStep('goals', 1);
                    }
                  }}
                  style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 10 }]}>
                  <Text style={styles.btnPillText}>
                    {receiptRevealed ? 'Let’s get it back →' : 'What can I do?'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 6: GOALS */}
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

            {/* STEP 7: FOOD LIKES */}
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

            {/* STEP 8A: NON-SCROLLING MAP + RADIUS SLIDER */}
            {step === 'radarMap' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.mapFixedBody}>
                  <View style={styles.mapTitleRow}>
                    <Text style={styles.mapHeadline}>Where do you live?</Text>
                    {scanning ? <ActivityIndicator size="small" color={SnitchTheme.ink} /> : null}
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM, { marginTop: 4, marginBottom: 4 }]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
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
                          <Text style={styles.gpsCompactText}>GPS</Text>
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
                      <Ionicons name="search" size={18} color={SnitchTheme.ink} />
                    </Pressable>
                  </View>

                  <InteractiveMapPicker
                    center={center}
                    radiusKm={radiusKm}
                    pins={mapPins}
                    selectedNames={selectedStores}
                    style={{ flex: 1 }}
                    onToggleStore={toggleStore}
                    onMoveCenter={(lat, lon) => void scanAtCoordinates(lat, lon, radiusKm, false)}
                  />

                  <RadiusSlider
                    value={radiusKm}
                    onChange={setRadiusKm}
                    onRelease={(km) => void scanAtCoordinates(center.lat, center.lon, km, false)}
                  />
                </View>

                <Pressable
                  onPress={() => navigateStep('radarStores', 1)}
                  style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 10 }]}>
                  <Text style={styles.btnPillText}>
                    Next: Pick supermarkets ({detectedStores.length || selectedStores.length})
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 8B: PICK YOUR SUPERMARKETS & CURRENCY */}
            {step === 'radarStores' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollStep}>
                  <Text style={styles.kicker}>Nearby stores</Text>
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
                    Around {resolvedLocation.city} ({radiusKm} km · {selectedStores.length} selected)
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
                </ScrollView>

                <Pressable
                  onPress={() => {
                    if (selectedStores.length === 0) {
                      setErrorMsg('Pick at least 1 supermarket before continuing.');
                      return;
                    }
                    navigateStep('frequency', 1);
                  }}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    selectedStores.length === 0 && styles.btnDisabled,
                    { marginTop: 8 },
                  ]}>
                  <Text style={styles.btnPillText}>
                    Next: Update schedule ({selectedStores.length})
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 8C: DEDICATED AGENT FREQUENCY SCREEN */}
            {step === 'frequency' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollStep}>
                  <Text style={styles.kicker}>Final touch</Text>
                  <Text style={styles.headline}>How often should we</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>snitch deals?</Text>
                  </View>
                  <Text style={styles.subExplain}>
                    Our cloud agent searches weekly flyers and updates your recipes automatically.
                  </Text>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <View style={styles.freqStack}>
                    {FREQUENCY_CARDS.map((opt) => {
                      const active = frequency === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setFrequency(opt.value)}
                          style={[
                            styles.freqCard,
                            STICKER_CARD,
                            active && { backgroundColor: SnitchTheme.lime },
                          ]}>
                          <View style={styles.freqTopRow}>
                            <Text style={styles.freqTitle}>{opt.title}</Text>
                            {opt.badge ? (
                              <View style={[styles.freqBadge, STICKER_SM]}>
                                <Text style={styles.freqBadgeText}>{opt.badge}</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.freqSub}>{opt.subtitle}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>

                <Pressable
                  onPress={() => void handleFinishAll()}
                  disabled={saving}
                  style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 8 }]}>
                  {saving ? (
                    <ActivityIndicator color={SnitchTheme.ink} />
                  ) : (
                    <Text style={styles.btnPillText}>Start snitching deals!</Text>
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
    marginBottom: 10,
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
  receiptStepBody: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 4,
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
    fontSize: 28,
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
    fontSize: 28,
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
    paddingHorizontal: 16,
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
  receiptOuter: {
    flex: 1,
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 28,
    marginTop: 14,
    overflow: 'hidden',
  },
  receiptTopBar: {
    backgroundColor: SnitchTheme.bg,
    borderBottomWidth: 2,
    borderStyle: 'dashed',
    borderBottomColor: SnitchTheme.ink,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  receiptStoreName: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.ink,
  },
  receiptStoreSub: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.muted,
    marginTop: 2,
  },
  receiptScroll: {
    padding: 18,
    gap: 12,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptItem: {
    fontSize: 15,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  receiptAmount: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.ink,
    fontVariant: ['tabular-nums'],
  },
  receiptDashedDivider: {
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderTopColor: SnitchTheme.ink,
    marginVertical: 4,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingVertical: 4,
  },
  receiptTotalLabel: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
    letterSpacing: 0.6,
  },
  receiptTotalVal: {
    fontSize: 30,
    fontWeight: '900',
    color: SnitchTheme.ink,
    fontVariant: ['tabular-nums'],
  },
  receiptSavingsSection: {
    gap: 12,
    marginTop: 4,
  },
  receiptMinus: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.pink,
    fontVariant: ['tabular-nums'],
  },
  receiptSavedStamp: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  receiptSavedAmount: {
    fontSize: 28,
    fontWeight: '900',
    color: SnitchTheme.ink,
    fontVariant: ['tabular-nums'],
  },
  receiptSavedTag: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 2,
  },
  receiptPerkNote: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.muted,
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
  mapFixedBody: {
    flex: 1,
  },
  mapTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  mapHeadline: {
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  mapActionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  gpsCompactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 44,
    paddingHorizontal: 13,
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
    height: 44,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.ink,
  },
  addChipBtn: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 44,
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
    paddingVertical: 10,
    alignItems: 'center',
  },
  radiusLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
  freqStack: {
    gap: 12,
    marginTop: 20,
  },
  freqCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  freqTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  freqTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  freqBadge: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  freqBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  freqSub: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: SnitchTheme.muted,
  },
});
