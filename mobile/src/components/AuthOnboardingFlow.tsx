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

type FlowStep =
  | 'splash'
  | 'login'
  | 'name'
  | 'dob'
  | 'spend'
  | 'urgency'
  | 'promise'
  | 'goals'
  | 'foodLikes'
  | 'radar';

const ONBOARDING_STEPS: FlowStep[] = [
  'name',
  'dob',
  'spend',
  'urgency',
  'promise',
  'goals',
  'foodLikes',
  'radar',
];

const FREQUENCY_OPTIONS: Array<{ value: ScheduleFrequency; label: string; hint: string }> = [
  { value: 'daily', label: 'Daily', hint: 'Every day' },
  { value: 'twice_weekly', label: '2x / wk', hint: 'Mon & Thu' },
  { value: 'weekly', label: 'Weekly', hint: 'Mondays' },
];

const SPEND_OPTIONS = [25, 35, 45, 55, 65, 80, 95, 110, 130, 150];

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
  const [name, setName] = useState(seedProfile.name);
  const [birthDay, setBirthDay] = useState(seedProfile.birthDay ?? 15);
  const [birthMonth, setBirthMonth] = useState(seedProfile.birthMonth ?? 6);
  const [birthYear, setBirthYear] = useState(seedProfile.birthYear ?? 2004);
  const [weeklySpend, setWeeklySpend] = useState(seedProfile.weeklySpend || 65);
  const [goals, setGoals] = useState<string[]>(seedProfile.goals);
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [showCustomGoal, setShowCustomGoal] = useState(false);
  const [foodLikes, setFoodLikes] = useState<string[]>(
    seedProfile.foodLikes.length > 0
      ? seedProfile.foodLikes
      : ['Japanese', 'High-Protein', '15-Min Dorm']
  );

  // Radar / Location state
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

  useEffect(() => {
    if (visible) {
      setStep(startStep);
      setErrorMsg(null);
    }
  }, [visible, startStep]);

  const currencySymbol = currency === 'USD' ? '$' : currency === 'GBP' ? '£' : '€';
  const ageYears = computeAgeYears(birthYear, birthMonth, birthDay);
  const isAdult = (ageYears ?? 0) >= 18;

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
      'radar',
    ];
    const idx = order.indexOf(step);
    if (idx > 0) {
      setStep(order[idx - 1]);
    } else if (onDismiss) {
      onDismiss();
    }
  };

  const handleGoogleSignIn = async () => {
    const cleanEmail = emailInput.trim() || 'student@gmail.com';
    setAuthProvider('google');
    setEmailInput(cleanEmail);

    if (loginIntent === 'signin' && seedProfile.name.trim()) {
      const signedProfile: UserProfile = {
        ...seedProfile,
        isSignedIn: true,
        authProvider: 'google',
        email: cleanEmail,
      };
      await saveUserProfile(signedProfile);
      await setOnboardingCompleted(true);
      onComplete(signedProfile, seedConfig);
      return;
    }
    setStep('name');
  };

  const handleEmailSignIn = async () => {
    const clean = emailInput.trim();
    if (!clean || !clean.includes('@')) {
      setErrorMsg('Enter a valid email address or tap Continue with Google.');
      return;
    }
    setErrorMsg(null);
    setAuthProvider('email');

    if (loginIntent === 'signin' && seedProfile.name.trim()) {
      const signedProfile: UserProfile = {
        ...seedProfile,
        isSignedIn: true,
        authProvider: 'email',
        email: clean,
      };
      await saveUserProfile(signedProfile);
      await setOnboardingCompleted(true);
      onComplete(signedProfile, seedConfig);
      return;
    }
    setStep('name');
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
          ? `Centered on ${rev.city}. No OSM pins found here—pick from common chains or tap the map.`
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
          ? `Found ${result.location.city}. Loaded common chains—tap to select.`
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
      setErrorMsg('Pick at least one supermarket on the map or list.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const nextProfile: UserProfile = {
        isSignedIn: true,
        authProvider,
        email: emailInput.trim() || 'student@gmail.com',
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

  // Spend calculation for Urgency & Promise screens
  const spendIndex = Math.max(0, SPEND_OPTIONS.indexOf(weeklySpend));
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
    <Modal visible={visible} animationType="fade" statusBarTranslucent>
      <View
        style={[
          styles.screen,
          {
            paddingTop: Math.max(insets.top, 20) + 10,
            paddingBottom: Math.max(insets.bottom, 18) + 12,
          },
        ]}>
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
                <Text style={styles.stickerPhotoLabel}>{currencySymbol}1.20 MEAL</Text>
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
                    setStep('login');
                  }}
                  style={[styles.btnWhitePill, STICKER_CARD, { flex: 1 }]}>
                  <Text style={styles.btnPillText}>Sign in</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setLoginIntent('signup');
                    setStep('login');
                  }}
                  style={[styles.btnLimePill, STICKER_CARD, { flex: 1 }]}>
                  <Text style={styles.btnPillText}>Get started</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        {/* STEP 1: LOGIN (WITH GOOGLE) */}
        {step === 'login' ? (
          <View style={styles.stepWrap}>
            {topHeader(false)}
            <ScrollView contentContainerStyle={styles.centeredStepBody}>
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
                onPress={() => void handleGoogleSignIn()}
                style={[styles.googleBtn, STICKER_CARD]}>
                <View style={styles.googleBadge}>
                  <Text style={styles.googleG}>G</Text>
                </View>
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </Pressable>

              <View style={styles.orRow}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>OR USE EMAIL</Text>
                <View style={styles.orLine} />
              </View>

              <TextInput
                value={emailInput}
                onChangeText={setEmailInput}
                placeholder="you@university.edu"
                placeholderTextColor={SnitchTheme.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[styles.lavenderInput, STICKER_CARD]}
              />
            </ScrollView>

            <Pressable
              onPress={() => void handleEmailSignIn()}
              style={[styles.btnLimeFull, STICKER_CARD]}>
              <Text style={styles.btnPillText}>Continue with email</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 2: NAME */}
        {step === 'name' ? (
          <View style={styles.stepWrap}>
            {topHeader(true)}
            <View style={styles.centeredStepBody}>
              <Text style={styles.kicker}>Let’s begin</Text>
              <Text style={styles.headline}>What shall we</Text>
              <View style={styles.lavenderPillTitle}>
                <Text style={styles.headlineHighlight}>call you?</Text>
              </View>

              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Name..."
                placeholderTextColor={SnitchTheme.muted}
                style={[styles.lavenderInput, STICKER_CARD, { marginTop: 24 }]}
              />
            </View>

            <Pressable
              onPress={() => {
                if (!name.trim()) {
                  setName('Chef');
                }
                setStep('dob');
              }}
              style={[styles.btnLimeFull, STICKER_CARD]}>
              <Text style={styles.btnPillText}>Yep, that’s my name</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 3: DATE OF BIRTH (18+ DRINKS UNLOCK) */}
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
                Optional — confirms 18+ to unlock exclusive student drink & party offers.
              </Text>

              <View style={[styles.dobPickerRow, STICKER_CARD]}>
                <View style={styles.dobCol}>
                  <Pressable onPress={() => setBirthDay((d) => (d >= 31 ? 1 : d + 1))}>
                    <Ionicons name="chevron-up" size={20} color={SnitchTheme.ink} />
                  </Pressable>
                  <Text style={styles.dobValue}>{String(birthDay).padStart(2, '0')}</Text>
                  <Text style={styles.dobLabel}>DAY</Text>
                  <Pressable onPress={() => setBirthDay((d) => (d <= 1 ? 31 : d - 1))}>
                    <Ionicons name="chevron-down" size={20} color={SnitchTheme.ink} />
                  </Pressable>
                </View>

                <View style={styles.dobCol}>
                  <Pressable onPress={() => setBirthMonth((m) => (m >= 12 ? 1 : m + 1))}>
                    <Ionicons name="chevron-up" size={20} color={SnitchTheme.ink} />
                  </Pressable>
                  <Text style={styles.dobValue}>{String(birthMonth).padStart(2, '0')}</Text>
                  <Text style={styles.dobLabel}>MONTH</Text>
                  <Pressable onPress={() => setBirthMonth((m) => (m <= 1 ? 12 : m - 1))}>
                    <Ionicons name="chevron-down" size={20} color={SnitchTheme.ink} />
                  </Pressable>
                </View>

                <View style={styles.dobCol}>
                  <Pressable onPress={() => setBirthYear((y) => Math.min(2012, y + 1))}>
                    <Ionicons name="chevron-up" size={20} color={SnitchTheme.ink} />
                  </Pressable>
                  <Text style={styles.dobValue}>{birthYear}</Text>
                  <Text style={styles.dobLabel}>YEAR</Text>
                  <Pressable onPress={() => setBirthYear((y) => Math.max(1975, y - 1))}>
                    <Ionicons name="chevron-down" size={20} color={SnitchTheme.ink} />
                  </Pressable>
                </View>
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
              <Pressable onPress={() => setStep('spend')} style={[styles.btnLimeFull, STICKER_CARD]}>
                <Text style={styles.btnPillText}>Continue</Text>
              </Pressable>
              <Pressable onPress={() => setStep('spend')} style={styles.skipLink}>
                <Text style={styles.skipLinkText}>Skip birthday for now</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* STEP 4: WEEKLY GROCERY SPEND (MATCHING SNITCH WHEEL) */}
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
                Your weekly supermarket + impulse takeaway average. How bad are we talking?
              </Text>

              <View style={styles.wheelContainer}>
                <Text style={styles.wheelFaded}>
                  {spendIndex > 0 ? `${currencySymbol}${SPEND_OPTIONS[spendIndex - 1]} / wk` : ' '}
                </Text>

                <View style={[styles.wheelActivePill, STICKER_CARD]}>
                  <Pressable
                    onPress={() =>
                      setWeeklySpend(SPEND_OPTIONS[Math.max(0, spendIndex - 1)])
                    }
                    style={styles.wheelStepBtn}>
                    <Ionicons name="remove" size={22} color={SnitchTheme.ink} />
                  </Pressable>
                  <Text style={styles.wheelActiveText}>
                    {currencySymbol}
                    {weeklySpend} / wk
                  </Text>
                  <Pressable
                    onPress={() =>
                      setWeeklySpend(
                        SPEND_OPTIONS[Math.min(SPEND_OPTIONS.length - 1, spendIndex + 1)]
                      )
                    }
                    style={styles.wheelStepBtn}>
                    <Ionicons name="add" size={22} color={SnitchTheme.ink} />
                  </Pressable>
                </View>

                <Text style={styles.wheelFaded}>
                  {spendIndex < SPEND_OPTIONS.length - 1
                    ? `${currencySymbol}${SPEND_OPTIONS[spendIndex + 1]} / wk`
                    : ' '}
                </Text>
              </View>
            </View>

            <Pressable onPress={() => setStep('urgency')} style={[styles.btnLimeFull, STICKER_CARD]}>
              <Text style={styles.btnPillText}>Please don’t judge me</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 5: SENSE OF URGENCY (DOT MATRIX) */}
        {step === 'urgency' ? (
          <View style={styles.stepWrap}>
            {topHeader(true)}
            <View style={styles.centeredStepBody}>
              <Text style={styles.kicker}>
                At {currencySymbol}
                {weeklySpend}/week across 3 uni years...
              </Text>
              <Text style={styles.headline}>You’re on track to waste</Text>
              <View style={styles.lavenderPillTitle}>
                <Text style={styles.headlineHighlight}>
                  {currencySymbol}
                  {fourYearOverpay}
                </Text>
              </View>
              <Text style={styles.subExplain}>
                Every violet dot is a week of paying full supermarket price instead of deals.
              </Text>

              <View style={styles.dotsGrid}>
                {Array.from({ length: 72 }).map((_, i) => {
                  const isOverpayDot = i >= 48;
                  return (
                    <View
                      key={i}
                      style={[
                        styles.gridDot,
                        {
                          backgroundColor: isOverpayDot
                            ? SnitchTheme.violet
                            : SnitchTheme.ink,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            <Pressable onPress={() => setStep('promise')} style={[styles.btnLimeFull, STICKER_CARD]}>
              <Text style={styles.btnPillText}>What can I do?</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 6: WHAT WE CAN DO (YEARLY SAVINGS REVEAL) */}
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

            <Pressable onPress={() => setStep('goals')} style={[styles.btnLimeFull, STICKER_CARD]}>
              <Text style={styles.btnPillText}>Let’s get it back</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 7: GOALS (MATCHING SNITCH PILL STACK) */}
        {step === 'goals' ? (
          <View style={styles.stepWrap}>
            {topHeader(true)}
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollStep}>
              <View style={styles.goalHeadlineRow}>
                <Text style={styles.headline}>What is your</Text>
                <View style={styles.lavenderPillTitle}>
                  <Text style={styles.headlineHighlight}>goal?</Text>
                </View>
              </View>
              <Text style={styles.sectionMiniLabel}>I want to...</Text>

              <View style={styles.goalsStack}>
                {GOAL_OPTIONS.map((g) => {
                  const selected = goals.includes(g.label);
                  return (
                    <Pressable
                      key={g.id}
                      onPress={() =>
                        setGoals((prev) =>
                          prev.includes(g.label)
                            ? prev.filter((item) => item !== g.label)
                            : [...prev, g.label]
                        )
                      }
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
                  style={[styles.goalDashedRow]}>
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

            <Pressable onPress={() => setStep('foodLikes')} style={[styles.btnLimeFull, STICKER_CARD]}>
              <Text style={styles.btnPillText}>Lock in my goals</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 8: FOOD LIKES (FEEDS RECIPE ALGORITHM) */}
        {step === 'foodLikes' ? (
          <View style={styles.stepWrap}>
            {topHeader(true)}
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollStep}>
              <Text style={styles.kicker}>Feed the meal engine</Text>
              <Text style={styles.headline}>What food do you</Text>
              <View style={styles.lavenderPillTitle}>
                <Text style={styles.headlineHighlight}>actually love?</Text>
              </View>
              <Text style={styles.subExplain}>
                Our algorithm prioritizes recipes matching your taste & same-supermarket deals.
              </Text>

              <View style={styles.foodGrid}>
                {FOOD_LIKE_OPTIONS.map((f) => {
                  const selected = foodLikes.includes(f.label);
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() =>
                        setFoodLikes((prev) =>
                          prev.includes(f.label)
                            ? prev.filter((item) => item !== f.label)
                            : [...prev, f.label]
                        )
                      }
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

            <Pressable onPress={() => setStep('radar')} style={[styles.btnLimeFull, STICKER_CARD]}>
              <Text style={styles.btnPillText}>Next: Pick my stores ({foodLikes.length})</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 9: LOCATION + RADIUS + KEYLESS MAP + SUPERMARKETS + FREQUENCY */}
        {step === 'radar' ? (
          <View style={styles.stepWrap}>
            {topHeader(true)}
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollStep}>
              <Text style={styles.kicker}>Last step</Text>
              <Text style={styles.headline}>Where do you</Text>
              <View style={styles.lavenderPillTitle}>
                <Text style={styles.headlineHighlight}>shop?</Text>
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

              <Pressable
                onPress={() => void handleUseMyLocation()}
                disabled={locatingGps || scanning}
                style={[styles.gpsPillBtn, STICKER_SM]}>
                {locatingGps ? (
                  <ActivityIndicator color={SnitchTheme.ink} />
                ) : (
                  <>
                    <Ionicons name="locate" size={18} color={SnitchTheme.ink} />
                    <Text style={styles.gpsPillText}>Use my current location</Text>
                  </>
                )}
              </Pressable>

              <View style={[styles.customRow, { marginTop: 10 }]}>
                <TextInput
                  value={locationQuery}
                  onChangeText={setLocationQuery}
                  placeholder="City or postal code (e.g. Madrid 28015)"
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

              <Text style={styles.sectionMiniLabel}>Search radius ({radiusKm} km)</Text>
              <View style={styles.radiusRow}>
                {RADIUS_OPTIONS.map((opt) => {
                  const active = radiusKm === opt.km;
                  return (
                    <Pressable
                      key={opt.km}
                      onPress={() => {
                        setRadiusKm(opt.km);
                        void scanAtCoordinates(center.lat, center.lon, opt.km, false);
                      }}
                      style={[
                        styles.radiusPill,
                        STICKER_SM,
                        active && { backgroundColor: SnitchTheme.lime },
                      ]}>
                      <Text style={styles.radiusLabel}>{opt.label}</Text>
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

              <Text style={styles.sectionMiniLabel}>
                Tap supermarkets ({selectedStores.length} selected)
              </Text>
              <View style={styles.storesList}>
                {storeListToRender.map((store) => {
                  const selected = selectedStores.includes(store.name);
                  const badge = getStoreStickerStyle(store.name);
                  return (
                    <Pressable
                      key={store.id}
                      onPress={() => toggleStore(store.name)}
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

              <Text style={styles.sectionMiniLabel}>Currency & deal checks per week</Text>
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

              <View style={[styles.radiusRow, { marginTop: 8 }]}>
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
              style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 8 }]}>
              {saving ? (
                <ActivityIndicator color={SnitchTheme.ink} />
              ) : (
                <Text style={styles.btnPillText}>Start snitching deals!</Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </View>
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
    marginBottom: 14,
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
  btnPillText: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  stepWrap: {
    flex: 1,
    justifyContent: 'space-between',
  },
  centeredStepBody: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  scrollStep: {
    paddingBottom: 20,
  },
  kicker: {
    fontSize: 16,
    fontWeight: '800',
    color: SnitchTheme.ink,
    marginBottom: 4,
    textAlign: 'center',
  },
  headline: {
    fontSize: 30,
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
    fontSize: 30,
    fontWeight: '900',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  subExplain: {
    fontSize: 14,
    lineHeight: 20,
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
    marginTop: 26,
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
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginVertical: 18,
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
    padding: 12,
    marginTop: 10,
  },
  infoPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  dobPickerRow: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 28,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginTop: 22,
    width: '100%',
    justifyContent: 'space-around',
  },
  dobCol: {
    alignItems: 'center',
    gap: 4,
  },
  dobValue: {
    fontSize: 26,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  dobLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.muted,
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
  wheelContainer: {
    alignItems: 'center',
    marginTop: 28,
    gap: 10,
    width: '100%',
  },
  wheelFaded: {
    fontSize: 20,
    fontWeight: '900',
    color: '#A3AE90',
  },
  wheelActivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 62,
    width: '86%',
  },
  wheelStepBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
  },
  wheelActiveText: {
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  dotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 9,
    marginTop: 22,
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
    marginBottom: 14,
  },
  sectionMiniLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 12,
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
  gpsPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 48,
    marginTop: 12,
  },
  gpsPillText: {
    fontSize: 14,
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
    paddingHorizontal: 16,
    height: 46,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.ink,
  },
  addChipBtn: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 46,
    paddingHorizontal: 18,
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
