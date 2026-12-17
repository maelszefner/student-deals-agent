import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  Keyboard,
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
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InteractiveMapPicker } from '@/components/InteractiveMapPicker';
import { RadiusSlider } from '@/components/RadiusSlider';
import { ThermalReceipt } from '@/components/ThermalReceipt';
import { WatchHoneycombPicker } from '@/components/WatchHoneycombPicker';
import { WheelPicker, type WheelItem } from '@/components/WheelPicker';
import { getCurrencySymbol, getWeeklySpendProfile, DEFAULT_CONFIG } from '@/config';
import {
  findExactCountry,
  searchCountries,
  type CountryOption,
} from '@/data/countries';
import {
  resendSignupCode,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  verifyEmailSignupCode,
} from '@/services/auth';
import {
  clearOnboardingDraft,
  hydrateAllFromCloud,
  loadOnboardingDraft,
  saveOnboardingDraft,
} from '@/services/cloudSync';
import {
  fetchAreaSupermarkets15km,
  filterSupermarketsByRadius,
  getSeedPinsNear,
  reverseGeocodeCoords,
  type MapSupermarketPin,
} from '@/services/places';
import {
  buildUserPreferencesPayload,
  getSwipeSignals,
  reconcileDeselectedFoodLikes,
} from '@/services/mealEngine';
import {
  DEFAULT_USER_PROFILE,
  FOOD_LIKE_OPTIONS,
  SAVINGS_REWARD_OPTIONS,
  saveUserProfile,
} from '@/services/profile';
import {
  getSavedGitHubToken,
  registerForPushNotificationsAsync,
  saveConfig,
  saveUserPreferencesSnapshot,
  setOnboardingCompleted,
} from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { NearbySupermarket, ScheduleFrequency, UserConfig, UserProfile } from '@/types';

export type FlowStep =
  | 'splash'
  | 'intro'
  | 'login'
  | 'name'
  | 'country'
  | 'spend'
  | 'receipt'
  | 'goals'
  | 'foodLikes'
  | 'radarMap'
  | 'radarStores'
  | 'frequency'
  | 'notifications'
  | 'handoff';

const ONBOARDING_STEPS: FlowStep[] = [
  'name',
  'intro',
  'radarMap',
  'radarStores',
  'spend',
  'receipt',
  'goals',
  'foodLikes',
  'login',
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
    subtitle: 'Fresh flash deals & daily recipe drops every morning.',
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
    subtitle: 'One clean Monday morning roundup of deals + meals.',
  },
];

const SPLASH_RAMEN_IMG = require('../../assets/images/splash-meal-ramen.jpg');
const SPLASH_PASTA_IMG = require('../../assets/images/splash-meal-pasta.jpg');
const SPLASH_TACOS_IMG = require('../../assets/images/splash-meal-tacos.jpg');
const SPLASH_BOWL_IMG = require('../../assets/images/splash-meal-bowl.jpg');

interface AuthOnboardingFlowProps {
  visible: boolean;
  initialProfile?: UserProfile;
  initialConfig?: UserConfig;
  startStep?: FlowStep;
  mode?: 'onboarding' | 'radarOnly' | 'foodLikesOnly' | 'countryOnly' | 'frequencyOnly';
  onComplete: (profile: UserProfile, config: UserConfig) => void;
  onDismiss?: () => void;
}

export function AuthOnboardingFlow({
  visible,
  initialProfile,
  initialConfig,
  startStep = 'splash',
  mode = 'onboarding',
  onComplete,
  onDismiss,
}: AuthOnboardingFlowProps) {
  const insets = useSafeAreaInsets();
  const seedProfile = initialProfile ?? DEFAULT_USER_PROFILE;
  const seedConfig = initialConfig ?? DEFAULT_CONFIG;
  const isRadarOnly = mode === 'radarOnly' || (startStep === 'radarMap' && Boolean(onDismiss));
  const isFoodLikesOnly = mode === 'foodLikesOnly';
  const isCountryOnly = mode === 'countryOnly';
  const isFrequencyOnly = mode === 'frequencyOnly';
  const isSettingsSubflow = isRadarOnly || isFoodLikesOnly || isCountryOnly || isFrequencyOnly;

  const [step, setStep] = useState<FlowStep>(startStep);
  const [loginIntent, setLoginIntent] = useState<'signin' | 'signup'>('signup');
  const [emailInput, setEmailInput] = useState(seedProfile.email);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [authProvider, setAuthProvider] = useState<UserProfile['authProvider']>(
    seedProfile.authProvider || 'google'
  );
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [pendingOtpVerification, setPendingOtpVerification] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const [name, setName] = useState(seedProfile.name);
  const [countryInput, setCountryInput] = useState(
    seedProfile.isSignedIn ? seedConfig.country || '' : ''
  );
  const [countryFocused, setCountryFocused] = useState(false);
  const [weeklySpend, setWeeklySpend] = useState(seedProfile.weeklySpend || 65);
  const [receiptRevealed, setReceiptRevealed] = useState(false);
  const [receiptDeployed, setReceiptDeployed] = useState(false);
  const [selectedRewardId, setSelectedRewardId] = useState<string>('gym_protein');
  const [goals, setGoals] = useState<string[]>(seedProfile.goals);
  const [foodLikes, setFoodLikes] = useState<string[]>(seedProfile.foodLikes);
  const [storesDone, setStoresDone] = useState(false);
  const [tasteDone, setTasteDone] = useState(false);
  const [mapRevealed, setMapRevealed] = useState(isRadarOnly);
  const [handoffStage, setHandoffStage] = useState<0 | 1 | 2 | 3>(0);

  // Radar / Map state
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number>(seedConfig.radiusKm || 5);
  const [currency, setCurrency] = useState<UserConfig['currency']>(seedConfig.currency || 'EUR');
  const [frequency, setFrequency] = useState<ScheduleFrequency>(
    isFrequencyOnly ? seedConfig.frequency || 'twice_weekly' : 'twice_weekly'
  );
  const [expoPushToken, setExpoPushToken] = useState<string>(seedConfig.expoPushToken || '');
  const [notifBusy, setNotifBusy] = useState(false);
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: seedConfig.latitude ?? 40.4289,
    lon: seedConfig.longitude ?? -3.7089,
  });
  const [userGps, setUserGps] = useState<{ lat: number; lon: number; accuracyM?: number } | null>(
    null
  );
  const [resolvedLocation, setResolvedLocation] = useState({
    city: seedConfig.city,
    postalCode: seedConfig.postalCode,
    country: seedConfig.country,
  });
  const [allAreaPins, setAllAreaPins] = useState<MapSupermarketPin[]>([]);
  const [selectedStores, setSelectedStores] = useState<string[]>(seedConfig.supermarkets);
  const [customStoresExtra, setCustomStoresExtra] = useState<NearbySupermarket[]>([]);
  const [customStore, setCustomStore] = useState('');
  const [scanning, setScanning] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { pins: mapPins, supermarkets: filteredStores } = useMemo(
    () => filterSupermarketsByRadius(allAreaPins, radiusKm),
    [allAreaPins, radiusKm]
  );

  const detectedStores = useMemo(
    () => [...customStoresExtra, ...filteredStores],
    [customStoresExtra, filteredStores]
  );

  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideDirRef = useRef<1 | -1>(1);
  const hasAutoScannedMapRef = useRef(false);

  const receiptHeaderY = useRef(new Animated.Value(0)).current;
  const receiptHeaderScale = useRef(new Animated.Value(1)).current;
  const receiptBodyReveal = useRef(new Animated.Value(0)).current;

  const mapGpsLiftY = useRef(new Animated.Value(0)).current;
  const mapBodyReveal = useRef(new Animated.Value(isRadarOnly ? 1 : 0)).current;

  const handoffPulse = useRef(new Animated.Value(1)).current;
  const pendingAuthRef = useRef<{ authProvider: UserProfile['authProvider']; email: string } | null>(
    null
  );

  useEffect(() => {
    if (visible) {
      setStep(startStep);
      setErrorMsg(null);
      setInfoMsg(null);
      setPendingOtpVerification(false);
      setOtpCode('');
      setPasswordInput('');
      setShowPassword(false);
      setShowEmailForm(false);
      setGoogleLoading(false);
      setAuthBusy(false);
      setReceiptRevealed(false);
      setReceiptDeployed(false);
      setStoresDone(false);
      setTasteDone(false);
      setMapRevealed(isRadarOnly);
      mapGpsLiftY.setValue(0);
      mapBodyReveal.setValue(isRadarOnly ? 1 : 0);
      hasAutoScannedMapRef.current = false;
      setHandoffStage(0);
      if ((startStep === 'intro' || startStep === 'name') && seedProfile.isSignedIn && seedProfile.email) {
        pendingAuthRef.current = {
          authProvider: seedProfile.authProvider || 'google',
          email: seedProfile.email,
        };
        setLoginIntent('signup');
      } else {
        pendingAuthRef.current = null;
      }

      setAuthProvider(seedProfile.authProvider || 'google');
      setEmailInput(seedProfile.email);
      setName(seedProfile.name);
      setCountryInput(seedProfile.isSignedIn ? seedConfig.country || '' : '');
      setCountryFocused(false);
      const initCurrency = seedConfig.currency || 'EUR';
      const initSpendProfile = getWeeklySpendProfile(initCurrency);
      const seedSpend = seedProfile.weeklySpend || initSpendProfile.defaultValue;
      setWeeklySpend(
        initSpendProfile.values.includes(seedSpend) ? seedSpend : initSpendProfile.defaultValue
      );
      const matchedReward = SAVINGS_REWARD_OPTIONS.find((opt) =>
        seedProfile.goals.includes(opt.label)
      );
      setSelectedRewardId(matchedReward?.id ?? 'gym_protein');
      setGoals(seedProfile.goals);
      setFoodLikes(seedProfile.foodLikes);

      setRadiusKm(seedConfig.radiusKm || 5);
      setCurrency(seedConfig.currency || 'EUR');
      setFrequency(
        isFrequencyOnly || seedProfile.isSignedIn
          ? seedConfig.frequency || 'twice_weekly'
          : 'twice_weekly'
      );
      setExpoPushToken(seedConfig.expoPushToken || '');
      setNotifBusy(false);
      setCenter({
        lat: seedConfig.latitude ?? 40.4289,
        lon: seedConfig.longitude ?? -3.7089,
      });
      setUserGps(null);
      setResolvedLocation({
        city: seedConfig.city,
        postalCode: seedConfig.postalCode,
        country: seedConfig.country,
      });
      setSelectedStores(seedConfig.supermarkets);

      if (!isSettingsSubflow) {
        let active = true;
        void (async () => {
          const draft = await loadOnboardingDraft();
          if (!active || !draft) return;
          if (!draft.storesDone && !draft.tasteDone && draft.foodLikes.length === 0) return;

          if (draft.name.trim().length >= 2) setName(draft.name);
          if (draft.city) {
            setResolvedLocation({
              city: draft.city,
              postalCode: draft.postalCode,
              country: draft.country || seedConfig.country,
            });
          }
          if (draft.country) setCountryInput(draft.country);
          if (draft.currency) setCurrency(draft.currency);
          if (draft.radiusKm > 0) setRadiusKm(draft.radiusKm);
          if (Number.isFinite(draft.latitude) && Number.isFinite(draft.longitude)) {
            setCenter({ lat: draft.latitude, lon: draft.longitude });
          }
          if (draft.supermarkets.length > 0) setSelectedStores(draft.supermarkets);
          if (draft.frequency) setFrequency(draft.frequency);
          if (draft.weeklySpend > 0) setWeeklySpend(draft.weeklySpend);
          if (draft.selectedRewardId) setSelectedRewardId(draft.selectedRewardId);
          if (draft.goals.length > 0) setGoals(draft.goals);
          if (draft.foodLikes.length > 0) setFoodLikes(draft.foodLikes);
          setStoresDone(draft.storesDone);
          setTasteDone(draft.tasteDone);

          // If user just returned from a web OAuth redirect after completing Step 1 & Step 2,
          // seamlessly finish onboarding and save the full profile to Supabase.
          if (
            draft.storesDone &&
            draft.tasteDone &&
            seedProfile.isSignedIn &&
            seedProfile.email
          ) {
            pendingAuthRef.current = {
              authProvider: seedProfile.authProvider || 'google',
              email: seedProfile.email,
            };
            setLoginIntent('signup');
            setStep('handoff');
          }
        })();
        return () => {
          active = false;
        };
      }
    }
  }, [visible, startStep]);

  const navigateStep = (next: FlowStep, dir: 1 | -1 = 1) => {
    setErrorMsg(null);
    if (next === 'receipt') {
      setReceiptRevealed(false);
      setReceiptDeployed(false);
    }
    if (next === 'radarMap') {
      const shouldShowImmediately = isRadarOnly || storesDone || Boolean(userGps);
      setMapRevealed(shouldShowImmediately);
      if (shouldShowImmediately) {
        mapGpsLiftY.setValue(0);
        mapBodyReveal.setValue(1);
      } else {
        const liftOffset = Math.round(
          Math.min(200, Math.max(115, Dimensions.get('window').height * 0.21))
        );
        mapGpsLiftY.setValue(liftOffset);
        mapBodyReveal.setValue(0);
      }
    }
    slideDirRef.current = dir;
    setStep(next);
  };

  useEffect(() => {
    if (step !== 'receipt') {
      setReceiptDeployed(false);
      return;
    }

    const centerOffset = Math.round(
      Math.min(220, Math.max(130, Dimensions.get('window').height * 0.23))
    );
    setReceiptDeployed(false);
    receiptHeaderY.setValue(centerOffset);
    receiptHeaderScale.setValue(1.1);
    receiptBodyReveal.setValue(0);

    let deployTimer: ReturnType<typeof setTimeout> | null = null;
    const holdTimer = setTimeout(() => {
      Animated.parallel([
        Animated.spring(receiptHeaderY, {
          toValue: 0,
          friction: 9,
          tension: 45,
          useNativeDriver: true,
        }),
        Animated.spring(receiptHeaderScale, {
          toValue: 1,
          friction: 9,
          tension: 48,
          useNativeDriver: true,
        }),
      ]).start();

      deployTimer = setTimeout(() => {
        setReceiptDeployed(true);
        Animated.spring(receiptBodyReveal, {
          toValue: 1,
          friction: 8,
          tension: 52,
          useNativeDriver: true,
        }).start();
      }, 180);
    }, 850);

    return () => {
      clearTimeout(holdTimer);
      if (deployTimer) clearTimeout(deployTimer);
    };
  }, [step, receiptHeaderY, receiptHeaderScale, receiptBodyReveal]);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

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

  const currencySymbol = getCurrencySymbol(currency);
  const isNameValid = /[a-zA-Z0-9\u00C0-\u024F]{2,}/.test(name.trim());
  const savedThreeYear = Math.round(weeklySpend * 52 * 3 * 0.3);

  const matchedCountry = useMemo(() => findExactCountry(countryInput), [countryInput]);
  const countrySuggestions = useMemo(() => searchCountries(countryInput), [countryInput]);

  const savingsWheelItems = useMemo<Array<WheelItem<string>>>(
    () => SAVINGS_REWARD_OPTIONS.map((opt) => ({ label: opt.wheelLabel, value: opt.id })),
    []
  );
  const activeReward = useMemo(
    () => SAVINGS_REWARD_OPTIONS.find((o) => o.id === selectedRewardId) ?? SAVINGS_REWARD_OPTIONS[0],
    [selectedRewardId]
  );

  const spendProfile = useMemo(() => getWeeklySpendProfile(currency), [currency]);

  const spendItems = useMemo<Array<WheelItem<number>>>(
    () =>
      spendProfile.values.map((val) => ({
        label: `${currencySymbol}${val.toLocaleString()} / week`,
        value: val,
      })),
    [currencySymbol, spendProfile]
  );

  const completedHubSteps = (storesDone ? 1 : 0) + (tasteDone ? 1 : 0);
  const progressPct =
    step === 'name'
      ? 12
      : step === 'intro'
        ? Math.max(20, Math.round((completedHubSteps / 3) * 100))
        : step === 'radarMap'
          ? 30
          : step === 'radarStores'
            ? 42
            : step === 'spend'
              ? 55
              : step === 'receipt'
                ? 68
                : step === 'goals'
                  ? 78
                  : step === 'foodLikes'
                    ? 88
                    : step === 'login'
                      ? 96
                      : 100;

  const goBack = () => {
    setErrorMsg(null);
    if (isFoodLikesOnly || isCountryOnly || isFrequencyOnly) {
      onDismiss?.();
      return;
    }
    if (isRadarOnly) {
      if (step === 'radarStores') {
        navigateStep('radarMap', -1);
      } else {
        onDismiss?.();
      }
      return;
    }
    if (step === 'handoff') return;
    if (step === 'name') {
      navigateStep('splash', -1);
      return;
    }
    if (step === 'intro') {
      navigateStep('name', -1);
      return;
    }
    if (step === 'radarMap' || step === 'spend') {
      navigateStep('intro', -1);
      return;
    }
    if (step === 'radarStores') {
      navigateStep('radarMap', -1);
      return;
    }
    if (step === 'receipt') {
      navigateStep('spend', -1);
      return;
    }
    if (step === 'goals') {
      navigateStep('receipt', -1);
      return;
    }
    if (step === 'foodLikes') {
      navigateStep('goals', -1);
      return;
    }
    if (step === 'login') {
      if (loginIntent === 'signin') {
        navigateStep('splash', -1);
      } else {
        navigateStep('intro', -1);
      }
      return;
    }
    if (onDismiss) {
      onDismiss();
    }
  };

  const completeAuthenticatedFlow = async (
    provider: 'google' | 'email',
    cleanEmail: string,
    suggestedName?: string
  ) => {
    setAuthProvider(provider);
    setEmailInput(cleanEmail);
    const resolvedName = name.trim() || suggestedName?.trim() || '';
    if (!name.trim() && suggestedName?.trim()) {
      setName(suggestedName.trim());
    }

    if (loginIntent === 'signin') {
      const hydrated = await hydrateAllFromCloud();
      if (hydrated.onboardingCompleted && hydrated.profile) {
        onComplete(hydrated.profile, hydrated.config ?? seedConfig);
        return;
      }

      // Brand-new account (or incomplete onboarding in Supabase): attach auth session
      // and start at the 3-step Hub (or Name if Google didn't provide one).
      pendingAuthRef.current = { authProvider: provider, email: cleanEmail };
      setLoginIntent('signup');
      navigateStep(resolvedName.length >= 2 ? 'intro' : 'name', 1);
      return;
    }

    if (!storesDone || !tasteDone) {
      pendingAuthRef.current = { authProvider: provider, email: cleanEmail };
      navigateStep(resolvedName.length >= 2 ? 'intro' : 'name', 1);
      return;
    }

    pendingAuthRef.current = { authProvider: provider, email: cleanEmail };
    navigateStep('handoff', 1);
  };

  const persistDraftNow = async (overrides?: {
    storesDone?: boolean;
    tasteDone?: boolean;
  }) => {
    if (isSettingsSubflow) return;
    await saveOnboardingDraft({
      name: name.trim(),
      weeklySpend,
      selectedRewardId,
      goals: goals.length > 0 ? goals : [activeReward.label],
      foodLikes,
      city: resolvedLocation.city || seedConfig.city,
      postalCode: resolvedLocation.postalCode || '',
      country: resolvedLocation.country || countryInput || seedConfig.country,
      currency,
      radiusKm,
      latitude: center.lat,
      longitude: center.lon,
      supermarkets: selectedStores,
      frequency,
      storesDone: overrides?.storesDone ?? storesDone,
      tasteDone: overrides?.tasteDone ?? tasteDone,
    });
  };

  const handleGoogleOAuthPress = async () => {
    Keyboard.dismiss();
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleLoading(true);
    try {
      if (loginIntent === 'signup' || storesDone || tasteDone) {
        await persistDraftNow();
      }
      const outcome = await signInWithGoogle();
      if (outcome.cancelled) return;
      const cleanEmail = outcome.user?.email?.trim() || '';
      const fullName = String(
        outcome.user?.user_metadata?.full_name || outcome.user?.user_metadata?.name || ''
      ).trim();
      await completeAuthenticatedFlow('google', cleanEmail, fullName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailAuthSubmit = async () => {
    Keyboard.dismiss();
    setErrorMsg(null);
    setInfoMsg(null);
    const clean = emailInput.trim().toLowerCase();
    if (!clean || !clean.includes('@') || !clean.includes('.')) {
      setErrorMsg('Enter a valid email address or tap Continue with Google.');
      return;
    }
    if (passwordInput.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    try {
      if (loginIntent === 'signup') {
        const outcome = await signUpWithEmail(clean, passwordInput, name);
        if (outcome.needsEmailConfirmation) {
          // Persist local onboarding answers now so confirming email later never loses them
          const draftProfile: UserProfile = {
            ...seedProfile,
            isSignedIn: false,
            authProvider: 'email',
            email: clean,
            name: name.trim() || 'Student Chef',
            alcoholOffersUnlocked: true,
            weeklySpend,
            goals: goals.length > 0 ? goals : [activeReward.label],
            foodLikes,
          };
          await saveUserProfile(draftProfile);
          await saveConfig({
            ...seedConfig,
            city: resolvedLocation.city || seedConfig.city,
            postalCode: resolvedLocation.postalCode || seedConfig.postalCode,
            country: resolvedLocation.country || seedConfig.country,
            currency,
            frequency,
            radiusKm,
            latitude: center.lat,
            longitude: center.lon,
            supermarkets: selectedStores,
            updatedAt: new Date().toISOString(),
          });
          setPendingOtpVerification(true);
          setOtpCode('');
          setInfoMsg(`We sent a 6-digit code to ${clean}. Enter it below to finish.`);
          return;
        }
        await completeAuthenticatedFlow('email', clean, name);
      } else {
        const outcome = await signInWithEmail(clean, passwordInput);
        const fullName = String(
          outcome.user?.user_metadata?.full_name || outcome.user?.user_metadata?.name || ''
        ).trim();
        await completeAuthenticatedFlow('email', outcome.user?.email || clean, fullName);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (
        msg.toLowerCase().includes('already registered') ||
        msg.toLowerCase().includes('already exists')
      ) {
        setLoginIntent('signin');
        setErrorMsg('An account with this email already exists — sign in with Google or your password.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtpSubmit = async () => {
    Keyboard.dismiss();
    setErrorMsg(null);
    setInfoMsg(null);
    setAuthBusy(true);
    try {
      const outcome = await verifyEmailSignupCode(emailInput, otpCode);
      setPendingOtpVerification(false);
      await completeAuthenticatedFlow('email', outcome.user?.email || emailInput.trim().toLowerCase(), name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendOtp = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setAuthBusy(true);
    try {
      await resendSignupCode(emailInput);
      setInfoMsg(`Sent a fresh 6-digit code to ${emailInput.trim().toLowerCase()}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resend verification code.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    Keyboard.dismiss();
    setErrorMsg(null);
    setInfoMsg(null);
    setAuthBusy(true);
    try {
      await sendPasswordReset(emailInput);
      setInfoMsg(`Password reset email sent to ${emailInput.trim().toLowerCase()}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send password reset.');
    } finally {
      setAuthBusy(false);
    }
  };

  useEffect(() => {
    if (step !== 'handoff') {
      setHandoffStage(0);
      return;
    }

    setHandoffStage(0);
    handoffPulse.setValue(1);
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(handoffPulse, {
          toValue: 1.09,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(handoffPulse, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    const t1 = setTimeout(() => setHandoffStage(1), 250);
    const t2 = setTimeout(() => setHandoffStage(2), 720);
    const t3 = setTimeout(() => setHandoffStage(3), 1180);
    const tDone = setTimeout(() => {
      void handleFinishAll(pendingAuthRef.current ?? undefined);
    }, 1650);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(tDone);
      pulseLoop.stop();
    };
  }, [step]);

  const handleConfirmCountry = async (chosen?: CountryOption) => {
    const valid = chosen ?? findExactCountry(countryInput);
    if (!valid) {
      setErrorMsg('Pick a valid country from the suggestions.');
      return;
    }

    Keyboard.dismiss();
    setCountryFocused(false);
    setErrorMsg(null);
    setCountryInput(valid.name);
    setCurrency(valid.currency);
    const scaledSpend = getWeeklySpendProfile(valid.currency).defaultValue;
    setWeeklySpend(scaledSpend);

    if (isCountryOnly) {
      setSaving(true);
      try {
        const nextProfile: UserProfile = {
          ...seedProfile,
          isSignedIn: true,
          weeklySpend: scaledSpend,
        };
        const nextConfig: UserConfig = {
          ...seedConfig,
          country: valid.name,
          currency: valid.currency,
          updatedAt: new Date().toISOString(),
        };
        await saveUserProfile(nextProfile);
        const pat = await getSavedGitHubToken();
        await saveConfig(nextConfig, pat);
        onComplete(nextProfile, nextConfig);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not update country & currency.');
      } finally {
        setSaving(false);
      }
      return;
    }

    setResolvedLocation({
      city: valid.defaultCity,
      postalCode: '',
      country: valid.name,
    });
    setCenter({ lat: valid.defaultLat, lon: valid.defaultLon });
    setAllAreaPins([]);
    hasAutoScannedMapRef.current = false;
    navigateStep('intro', 1);
  };

  const revealMapWithAnimation = () => {
    if (mapRevealed) return;
    setMapRevealed(true);
    Animated.parallel([
      Animated.spring(mapGpsLiftY, {
        toValue: 0,
        friction: 9,
        tension: 48,
        useNativeDriver: true,
      }),
      Animated.spring(mapBodyReveal, {
        toValue: 1,
        friction: 8,
        tension: 54,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const load15kmAtCoords = async (lat: number, lon: number, autoSelect = true) => {
    setScanning(true);
    setErrorMsg(null);
    // Show local seed pins immediately (<50ms) before network completes
    const instantSeed = getSeedPinsNear(lat, lon, 15.5);
    if (instantSeed.length > 0) {
      setAllAreaPins(instantSeed);
    }

    try {
      const [rev, pins15km] = await Promise.all([
        reverseGeocodeCoords(lat, lon),
        fetchAreaSupermarkets15km(lat, lon),
      ]);
      setCenter({ lat, lon });
      const detectedCountry =
        (rev.countryCode ? findExactCountry(rev.countryCode) : undefined) ||
        (rev.country ? findExactCountry(rev.country) : undefined);

      setResolvedLocation({
        city: rev.city,
        postalCode: rev.postalCode || seedConfig.postalCode,
        country: detectedCountry?.name || rev.country || seedConfig.country,
      });

      if (detectedCountry) {
        setCountryInput(detectedCountry.name);
        setCurrency(detectedCountry.currency);
        const autoSpend = getWeeklySpendProfile(detectedCountry.currency).defaultValue;
        setWeeklySpend(autoSpend);
      }

      setAllAreaPins(pins15km);

      if (autoSelect) {
        const filtered = filterSupermarketsByRadius(pins15km, radiusKm);
        if (filtered.supermarkets.length > 0 && !filtered.fallbackUsed) {
          setSelectedStores(filtered.supermarkets.slice(0, 4).map((s) => s.name));
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scan failed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (visible && step === 'radarMap' && mapRevealed && !hasAutoScannedMapRef.current) {
      hasAutoScannedMapRef.current = true;
      void load15kmAtCoords(center.lat, center.lon, allAreaPins.length === 0);
    }
  }, [visible, step, mapRevealed]);

  const handleUseMyLocation = async () => {
    setLocatingGps(true);
    setErrorMsg(null);
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 0,
          });
        });
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const acc =
          typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : undefined;
        setUserGps({ lat, lon, accuracyM: acc });
        hasAutoScannedMapRef.current = true;
        revealMapWithAnimation();
        await load15kmAtCoords(lat, lon, true);
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Location permission denied. Enable GPS to find your nearby stores.');
        return;
      }

      let pos: Location.LocationObject;
      try {
        pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Highest,
        });
      } catch {
        pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
      }
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const acc =
        typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
          ? Math.round(pos.coords.accuracy)
          : undefined;
      setUserGps({ lat, lon, accuracyM: acc });
      hasAutoScannedMapRef.current = true;
      revealMapWithAnimation();
      await load15kmAtCoords(lat, lon, true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Could not read exact GPS location. Check location permissions and try again.'
      );
    } finally {
      setLocatingGps(false);
    }
  };

  const handleUseDefaultAreaFallback = () => {
    setErrorMsg(null);
    hasAutoScannedMapRef.current = true;
    revealMapWithAnimation();
    void load15kmAtCoords(center.lat, center.lon, true);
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
      setCustomStoresExtra((prev) => [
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

  const advanceAfterNotifications = () => {
    if (pendingAuthRef.current?.email) {
      navigateStep('handoff', 1);
      return;
    }
    setLoginIntent('signup');
    navigateStep('login', 1);
  };

  const handleEnableNotificationsStep = async () => {
    if (notifBusy) return;
    setNotifBusy(true);
    setErrorMsg(null);
    try {
      const res = await registerForPushNotificationsAsync();
      if (res.token) {
        setExpoPushToken(res.token);
      }
      if (!res.permissionGranted && !res.canAskAgain) {
        setNotifBusy(false);
        Alert.alert(
          'Notifications are turned off',
          'Android blocked the permission prompt. Open Snatch app settings to enable notifications?',
          [
            { text: 'Continue anyway', onPress: () => advanceAfterNotifications() },
            {
              text: 'Open Settings',
              onPress: () => {
                void Linking.openSettings();
                advanceAfterNotifications();
              },
            },
          ]
        );
        return;
      }
      advanceAfterNotifications();
    } catch {
      advanceAfterNotifications();
    } finally {
      setNotifBusy(false);
    }
  };

  const handleFinishAll = async (authOverride?: {
    authProvider: UserProfile['authProvider'];
    email: string;
  }) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const resolvedGoals = goals.length > 0 ? goals : [activeReward.label];
      const nextProfile: UserProfile =
        isFoodLikesOnly
          ? {
              ...seedProfile,
              isSignedIn: true,
              foodLikes,
            }
          : isRadarOnly || isFrequencyOnly
            ? {
                ...seedProfile,
                isSignedIn: true,
              }
            : {
                isSignedIn: true,
                authProvider: authOverride?.authProvider ?? authProvider,
                email: authOverride?.email ?? emailInput.trim(),
                name: name.trim() || 'Student Chef',
                alcoholOffersUnlocked: true,
                weeklySpend,
                goals: resolvedGoals,
                foodLikes,
              };

      const nextConfig: UserConfig = isFrequencyOnly
        ? {
            ...seedConfig,
            frequency,
            updatedAt: new Date().toISOString(),
          }
        : {
            ...seedConfig,
            city: resolvedLocation.city || seedConfig.city,
            postalCode: resolvedLocation.postalCode || seedConfig.postalCode,
            country: resolvedLocation.country || seedConfig.country,
            currency,
            frequency,
            expoPushToken: expoPushToken || seedConfig.expoPushToken,
            radiusKm,
            latitude: center.lat,
            longitude: center.lon,
            supermarkets: selectedStores,
            updatedAt: new Date().toISOString(),
          };

      let profileSynced = await saveUserProfile(nextProfile, true);
      if (!profileSynced) {
        profileSynced = await saveUserProfile(nextProfile, true);
      }
      const updatedSignals =
        !isRadarOnly && !isFrequencyOnly
          ? await reconcileDeselectedFoodLikes(seedProfile.foodLikes, nextProfile.foodLikes)
          : await getSwipeSignals();
      const pat = await getSavedGitHubToken();
      await saveConfig(nextConfig, pat);
      if (!isRadarOnly && !isFrequencyOnly) {
        const prefsPayload = buildUserPreferencesPayload(
          nextProfile.foodLikes,
          nextProfile.goals,
          updatedSignals
        );
        await saveUserPreferencesSnapshot(prefsPayload, pat);
      }
      if (profileSynced) {
        await setOnboardingCompleted(true);
        await clearOnboardingDraft();
      } else {
        // Keep local completion working if offline, without flipping cloud onboarding_completed
        // on a profile whose goals/food_likes didn't finish syncing yet.
        setErrorMsg('Cloud profile sync failed — please retry once connected.');
        if (!isSettingsSubflow) {
          navigateStep('intro', -1);
          return;
        }
      }
      onComplete(nextProfile, nextConfig);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save your setup.');
    } finally {
      setSaving(false);
    }
  };

  const topHeader = (showProgress: boolean) => {
    if (isFoodLikesOnly || isCountryOnly || isFrequencyOnly) {
      const pillLabel = isFoodLikesOnly
        ? 'Meal Preferences'
        : isCountryOnly
          ? 'Country & Currency'
          : 'Drop Schedule';
      return (
        <View style={styles.topNavRow}>
          <Pressable
            onPress={() => onDismiss?.()}
            style={[styles.circleBackBtn, STICKER_SM]}
            hitSlop={10}>
            <Ionicons name="close" size={20} color={SnitchTheme.ink} />
          </Pressable>

          <View style={[styles.radarHeaderPill, STICKER_SM]}>
            <Text style={styles.radarHeaderPillText}>{pillLabel}</Text>
          </View>

          <View style={{ width: 40 }} />
        </View>
      );
    }

    if (isRadarOnly) {
      return (
        <View style={styles.topNavRow}>
          {step === 'radarStores' ? (
            <Pressable onPress={goBack} style={[styles.circleBackBtn, STICKER_SM]} hitSlop={10}>
              <Ionicons name="chevron-back" size={22} color={SnitchTheme.ink} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => onDismiss?.()}
              style={[styles.circleBackBtn, STICKER_SM]}
              hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.ink} />
            </Pressable>
          )}

          <View style={[styles.radarHeaderPill, STICKER_SM]}>
            <Text style={styles.radarHeaderPillText}>
              {step === 'radarMap' ? 'Live Store Map' : 'Pick Supermarkets'}
            </Text>
          </View>

          {step === 'radarStores' && onDismiss ? (
            <Pressable onPress={onDismiss} style={[styles.circleBackBtn, STICKER_SM]} hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.ink} />
            </Pressable>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>
      );
    }

    return (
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
  };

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
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}>
        <View
          style={[
            styles.screen,
            {
              paddingTop: Math.max(insets.top, 20) + 10,
              paddingBottom: keyboardOpen ? 6 : Math.max(insets.bottom, 18) + 12,
            },
          ]}>
          <Animated.View
            style={{
              flex: 1,
              opacity: fadeAnim,
              transform: [{ translateX: slideAnim }],
            }}>
            {/* STEP 0: HERO STICKER COLLAGE + PROMINENT CTA DOCK */}
            {step === 'splash' ? (
              <View style={styles.splashWrap}>
                <View style={styles.splashHeroZone}>
                  <View style={styles.splashStickerRow}>
                    <View style={[styles.splashDishSticker, STICKER_SM, { transform: [{ rotate: '-4deg' }] }]}>
                      <Image
                        source={SPLASH_RAMEN_IMG}
                        style={styles.splashMiniThumb}
                        resizeMode="cover"
                      />
                      <View>
                        <Text style={styles.splashMiniTitle}>Teriyaki Ramen</Text>
                        <View style={styles.splashMiniMetaRow}>
                          <Text style={styles.splashMiniPrice}>{currencySymbol}1.85</Text>
                          <View style={styles.splashDiscountPink}>
                            <Text style={styles.splashDiscountPinkText}>-42%</Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.splashDishSticker,
                        STICKER_SM,
                        { marginTop: 10, transform: [{ rotate: '4deg' }] },
                      ]}>
                      <Image
                        source={SPLASH_TACOS_IMG}
                        style={styles.splashMiniThumb}
                        resizeMode="cover"
                      />
                      <View>
                        <Text style={styles.splashMiniTitle}>Crispy Tacos</Text>
                        <View style={styles.splashMiniMetaRow}>
                          <Text style={styles.splashMiniPrice}>{currencySymbol}1.60</Text>
                          <View style={styles.splashDiscountLime}>
                            <Text style={styles.splashDiscountLimeText}>-38%</Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={styles.splashCenterLogo}>
                    <View style={styles.brandLockupRow}>
                      <View style={styles.brandEmblemWrap}>
                        <View style={[styles.brandEmblemBox, STICKER_SM]}>
                          <Ionicons name="flash" size={28} color={SnitchTheme.ink} />
                        </View>
                        <View style={[styles.brandEmblemBadge, STICKER_SM]}>
                          <Text style={styles.brandEmblemBadgeText}>-40%</Text>
                        </View>
                      </View>

                      <View>
                        <Text style={styles.brandWordmark}>SNATCH</Text>
                        <View style={styles.brandUnderline} />
                      </View>
                    </View>

                    <View style={styles.taglineRow}>
                      <Text style={styles.taglinePlain}>Beat grocery prices</Text>
                      <View style={styles.lavenderHighlight}>
                        <Text style={styles.taglineBold}>on autopilot</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.splashStickerRow}>
                    <View style={[styles.splashDishSticker, STICKER_SM, { transform: [{ rotate: '3deg' }] }]}>
                      <Image
                        source={SPLASH_PASTA_IMG}
                        style={styles.splashMiniThumb}
                        resizeMode="cover"
                      />
                      <View>
                        <Text style={styles.splashMiniTitle}>Spicy Rigatoni</Text>
                        <View style={styles.splashMiniMetaRow}>
                          <Text style={styles.splashMiniPrice}>{currencySymbol}1.40</Text>
                          <View style={styles.splashDiscountLime}>
                            <Text style={styles.splashDiscountLimeText}>-35%</Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.splashDishSticker,
                        STICKER_SM,
                        { marginTop: 8, transform: [{ rotate: '-4deg' }] },
                      ]}>
                      <Image
                        source={SPLASH_BOWL_IMG}
                        style={styles.splashMiniThumb}
                        resizeMode="cover"
                      />
                      <View>
                        <Text style={styles.splashMiniTitle}>Avocado Poke</Text>
                        <View style={styles.splashMiniMetaRow}>
                          <Text style={styles.splashMiniPrice}>{currencySymbol}2.10</Text>
                          <View style={styles.splashDiscountPink}>
                            <Text style={styles.splashDiscountPinkText}>-45%</Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={[styles.splashActionCard, STICKER_CARD]}>
                  <View style={styles.splashActionHeaderRow}>
                    <View style={styles.splashSavingsPill}>
                      <Text style={styles.splashSavingsPillText}>
                        💸 Save {currencySymbol}1,000+/yr on groceries
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      setLoginIntent('signup');
                      navigateStep('name', 1);
                    }}
                    style={[styles.splashPrimaryCta, STICKER_CARD]}>
                    <Text style={styles.splashPrimaryCtaText}>Get started — it’s free</Text>
                    <Ionicons name="arrow-forward" size={20} color={SnitchTheme.ink} />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setLoginIntent('signin');
                      navigateStep('login', 1);
                    }}
                    style={[styles.splashSecondaryCta, STICKER_SM]}>
                    <Ionicons name="log-in-outline" size={18} color={SnitchTheme.ink} />
                    <Text style={styles.splashSecondaryCtaText}>Sign in to my account</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* STEP 2: INTERACTIVE 3-BUTTON "HOW SNATCH WORKS" HUB (NO BOTTOM BUTTON) */}
            {step === 'intro' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.hubContainer}>
                  <View style={styles.hubHeaderBlock}>
                    <Text style={styles.kicker}>
                      {name.trim() ? `HEY ${name.trim().toUpperCase()} · 3 QUICK STEPS` : 'HOW SNATCH WORKS'}
                    </Text>
                    <Text style={styles.headline}>Set up Snatch in</Text>
                    <View style={styles.lavenderPillTitle}>
                      <Text style={styles.headlineHighlight}>3 easy taps</Text>
                    </View>
                    <Text style={styles.hubSubtitle}>
                      Three quick steps and we’ll pull your local supermarket deals.
                    </Text>
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM, { marginBottom: 4 }]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <View style={styles.hubCardsStack}>
                    {/* CARD 1: NEARBY STORES & GPS */}
                    <Pressable
                      onPress={() => {
                        setErrorMsg(null);
                        navigateStep('radarMap', 1);
                      }}
                      style={({ pressed }) => [
                        styles.hubCardBtn,
                        STICKER_CARD,
                        !storesDone && styles.hubCardBtnActive,
                        storesDone && styles.hubCardBtnDone,
                        pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
                      ]}>
                      <View
                        style={[
                          styles.hubNumBadge,
                          STICKER_SM,
                          {
                            backgroundColor: storesDone
                              ? SnitchTheme.bg
                              : SnitchTheme.surface,
                          },
                        ]}>
                        {storesDone ? (
                          <Ionicons name="checkmark" size={22} color={SnitchTheme.muted} />
                        ) : (
                          <Text style={styles.hubNumText}>1</Text>
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.hubCardTopRow}>
                          <Text
                            style={[
                              styles.hubCardTitle,
                              storesDone && styles.hubCardTextLocked,
                            ]}>
                            Pick your nearby stores
                          </Text>
                          <View
                            style={[
                              styles.hubStatusPill,
                              storesDone ? styles.hubStatusDone : styles.hubStatusNext,
                            ]}>
                            <Text style={styles.hubStatusText}>
                              {storesDone ? 'DONE' : 'START →'}
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[
                            styles.hubCardSub,
                            storesDone && styles.hubCardTextLocked,
                          ]}>
                          {storesDone
                            ? `${resolvedLocation.city} · ${selectedStores.length} ${
                                selectedStores.length === 1 ? 'store' : 'stores'
                              } · ${currency} (tap to edit)`
                            : 'Use GPS to detect your area, currency & nearby supermarkets.'}
                        </Text>
                      </View>
                    </Pressable>

                    {/* CARD 2: BUDGET, SAVINGS BILL & TASTE BUDS */}
                    <Pressable
                      disabled={!storesDone}
                      onPress={() => {
                        if (!storesDone) return;
                        setErrorMsg(null);
                        navigateStep('spend', 1);
                      }}
                      style={({ pressed }) => [
                        styles.hubCardBtn,
                        STICKER_CARD,
                        !storesDone && styles.hubCardBtnLocked,
                        storesDone && !tasteDone && styles.hubCardBtnActive,
                        tasteDone && styles.hubCardBtnDone,
                        storesDone && pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
                      ]}>
                      <View
                        style={[
                          styles.hubNumBadge,
                          STICKER_SM,
                          {
                            backgroundColor: tasteDone
                              ? SnitchTheme.bg
                              : storesDone
                                ? SnitchTheme.surface
                                : SnitchTheme.bg,
                          },
                        ]}>
                        {tasteDone ? (
                          <Ionicons name="checkmark" size={22} color={SnitchTheme.muted} />
                        ) : !storesDone ? (
                          <Ionicons name="lock-closed" size={20} color={SnitchTheme.muted} />
                        ) : (
                          <Text style={styles.hubNumText}>2</Text>
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.hubCardTopRow}>
                          <Text
                            style={[
                              styles.hubCardTitle,
                              (!storesDone || tasteDone) && styles.hubCardTextLocked,
                            ]}>
                            Tune your budget & taste
                          </Text>
                          <View
                            style={[
                              styles.hubStatusPill,
                              tasteDone
                                ? styles.hubStatusDone
                                : storesDone
                                  ? styles.hubStatusNext
                                  : styles.hubStatusMuted,
                            ]}>
                            <Text style={styles.hubStatusText}>
                              {tasteDone ? 'DONE' : storesDone ? 'UP NEXT →' : 'LOCKED'}
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[
                            styles.hubCardSub,
                            (!storesDone || tasteDone) && styles.hubCardTextLocked,
                          ]}>
                          {tasteDone
                            ? `${currencySymbol}${weeklySpend}/wk · ${foodLikes.length} food styles saved (tap to edit)`
                            : 'Set your weekly spend, see your 3-year savings & pick what you crave.'}
                        </Text>
                      </View>
                    </Pressable>

                    {/* CARD 3: SAVE ACCOUNT & LAUNCH */}
                    <Pressable
                      disabled={!storesDone || !tasteDone}
                      onPress={() => {
                        if (!storesDone || !tasteDone) return;
                        setErrorMsg(null);
                        if (pendingAuthRef.current?.email) {
                          navigateStep('handoff', 1);
                        } else {
                          setLoginIntent('signup');
                          navigateStep('login', 1);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.hubCardBtn,
                        STICKER_CARD,
                        storesDone && tasteDone && styles.hubCardBtnActive,
                        (!storesDone || !tasteDone) && styles.hubCardBtnLocked,
                        storesDone &&
                          tasteDone &&
                          pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
                      ]}>
                      <View
                        style={[
                          styles.hubNumBadge,
                          STICKER_SM,
                          {
                            backgroundColor:
                              storesDone && tasteDone ? SnitchTheme.surface : SnitchTheme.bg,
                          },
                        ]}>
                        {!storesDone || !tasteDone ? (
                          <Ionicons name="lock-closed" size={20} color={SnitchTheme.muted} />
                        ) : (
                          <Text style={styles.hubNumText}>3</Text>
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.hubCardTopRow}>
                          <Text
                            style={[
                              styles.hubCardTitle,
                              (!storesDone || !tasteDone) && styles.hubCardTextLocked,
                            ]}>
                            {pendingAuthRef.current?.email
                              ? 'Launch Snatch'
                              : 'Sign in & unlock deals'}
                          </Text>
                          <View
                            style={[
                              styles.hubStatusPill,
                              storesDone && tasteDone
                                ? styles.hubStatusNext
                                : styles.hubStatusMuted,
                            ]}>
                            <Text style={styles.hubStatusText}>
                              {storesDone && tasteDone ? 'LAUNCH →' : 'LOCKED'}
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[
                            styles.hubCardSub,
                            (!storesDone || !tasteDone) && styles.hubCardTextLocked,
                          ]}>
                          {pendingAuthRef.current?.email
                            ? `Signed in as ${pendingAuthRef.current.email} — tap to open your deals.`
                            : 'Save your setup with Google or email and see your deals.'}
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            {/* LOGIN / END-OF-FLOW SAVE ACCOUNT */}
            {step === 'login' ? (
              <View style={styles.stepWrap}>
                {topHeader(loginIntent === 'signup')}
                <ScrollView
                  keyboardShouldPersistTaps="always"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.formTopBody}>
                  <Text style={styles.kicker}>
                    {loginIntent === 'signin'
                      ? 'Good to see you'
                      : `Your ${currencySymbol}${savedThreeYear.toLocaleString()} plan is ready`}
                  </Text>
                  <Text style={styles.headline}>
                    {loginIntent === 'signin' ? 'Welcome' : 'Save your setup,'}
                  </Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>
                      {loginIntent === 'signin' ? 'back' : `${name.trim() || 'chef'}!`}
                    </Text>
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  {infoMsg ? (
                    <View style={[styles.infoPill, STICKER_SM]}>
                      <Text style={styles.infoPillText}>{infoMsg}</Text>
                    </View>
                  ) : null}

                  {pendingOtpVerification ? (
                    <View style={{ width: '100%', marginTop: 18 }}>
                      <TextInput
                        value={otpCode}
                        onChangeText={(txt) => {
                          setErrorMsg(null);
                          setOtpCode(txt.replace(/[^0-9]/g, '').slice(0, 8));
                        }}
                        placeholder="6-digit code"
                        placeholderTextColor={SnitchTheme.muted}
                        keyboardType="number-pad"
                        maxLength={8}
                        autoFocus
                        style={[
                          styles.lavenderInput,
                          STICKER_CARD,
                          { textAlign: 'center', letterSpacing: 6, fontSize: 22 },
                        ]}
                      />

                      <View style={styles.authLinksRow}>
                        <Pressable onPress={() => void handleResendOtp()} disabled={authBusy}>
                          <Text style={styles.authSwitchText}>Resend code</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setPendingOtpVerification(false);
                            setOtpCode('');
                            setInfoMsg(null);
                            setErrorMsg(null);
                          }}>
                          <Text style={styles.authSwitchText}>Change email</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <>
                      <View style={[styles.googleHeroCard, STICKER_CARD]}>
                        <View style={styles.googleHeroBadgeRow}>
                          <View style={[styles.googleHeroTag, STICKER_SM]}>
                            <Text style={styles.googleHeroTagText}>⚡ RECOMMENDED · 1-TAP</Text>
                          </View>
                        </View>

                        <Pressable
                          onPress={() => void handleGoogleOAuthPress()}
                          disabled={googleLoading || authBusy}
                          style={[styles.googleHeroBtn, STICKER_CARD]}>
                          <View style={[styles.googleBadge, STICKER_SM]}>
                            <Text style={styles.googleG}>G</Text>
                          </View>
                          <Text style={styles.googleHeroBtnText}>
                            {googleLoading ? 'Connecting Google...' : 'Continue with Google'}
                          </Text>
                          {googleLoading ? (
                            <ActivityIndicator size="small" color={SnitchTheme.ink} />
                          ) : (
                            <Ionicons name="arrow-forward" size={20} color={SnitchTheme.ink} />
                          )}
                        </Pressable>
                      </View>

                      {!showEmailForm ? (
                        <Pressable
                          onPress={() => {
                            setErrorMsg(null);
                            setInfoMsg(null);
                            setShowEmailForm(true);
                          }}
                          style={[styles.emailSecondaryBtn, STICKER_SM]}>
                          <Ionicons name="mail-outline" size={18} color={SnitchTheme.ink} />
                          <Text style={styles.emailSecondaryBtnText}>
                            Use email & password instead
                          </Text>
                        </Pressable>
                      ) : (
                        <View style={styles.emailSecondaryWrap}>
                          <View style={styles.orRow}>
                            <View style={styles.orLine} />
                            <Text style={styles.orText}>OR USE EMAIL & PASSWORD</Text>
                            <View style={styles.orLine} />
                          </View>

                          <TextInput
                            value={emailInput}
                            onChangeText={(txt) => {
                              setErrorMsg(null);
                              setEmailInput(txt);
                            }}
                            placeholder="yourmail@mail.com"
                            placeholderTextColor={SnitchTheme.muted}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[styles.lavenderInput, STICKER_CARD]}
                          />

                          <View style={[styles.passwordRow, STICKER_CARD]}>
                            <TextInput
                              value={passwordInput}
                              onChangeText={(txt) => {
                                setErrorMsg(null);
                                setPasswordInput(txt);
                              }}
                              placeholder="Password (6+ chars)"
                              placeholderTextColor={SnitchTheme.muted}
                              secureTextEntry={!showPassword}
                              autoCapitalize="none"
                              autoCorrect={false}
                              style={styles.passwordInput}
                            />
                            <Pressable
                              onPress={() => setShowPassword((prev) => !prev)}
                              hitSlop={10}
                              style={styles.eyeBtn}>
                              <Ionicons
                                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                                size={20}
                                color={SnitchTheme.ink}
                              />
                            </Pressable>
                          </View>

                          <Pressable
                            onPress={() => void handleEmailAuthSubmit()}
                            disabled={authBusy || googleLoading}
                            style={[styles.emailSubmitSecondaryBtn, STICKER_CARD]}>
                            {authBusy ? (
                              <ActivityIndicator size="small" color={SnitchTheme.ink} />
                            ) : (
                              <Text style={styles.emailSubmitSecondaryText}>
                                {loginIntent === 'signin'
                                  ? 'Sign in with email'
                                  : 'Create account with email'}
                              </Text>
                            )}
                          </Pressable>
                        </View>
                      )}

                      <View style={styles.authLinksRow}>
                        <Pressable
                          onPress={() => {
                            setErrorMsg(null);
                            setInfoMsg(null);
                            if (loginIntent === 'signin') {
                              setLoginIntent('signup');
                              navigateStep('name', 1);
                            } else {
                              setLoginIntent('signin');
                            }
                          }}>
                          <Text style={styles.authSwitchText}>
                            {loginIntent === 'signin'
                              ? 'New here? Get started'
                              : 'Already have an account? Sign in'}
                          </Text>
                        </Pressable>

                        {loginIntent === 'signin' && showEmailForm ? (
                          <Pressable onPress={() => void handleForgotPassword()} disabled={authBusy}>
                            <Text style={styles.authSwitchText}>Forgot password?</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </>
                  )}
                </ScrollView>

                {pendingOtpVerification ? (
                  <Pressable
                    onPress={() => void handleVerifyOtpSubmit()}
                    disabled={authBusy || googleLoading}
                    style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 10 }]}>
                    {authBusy ? (
                      <ActivityIndicator size="small" color={SnitchTheme.ink} />
                    ) : (
                      <Text style={styles.btnPillText}>Verify code & continue</Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {/* STEP 2: NAME */}
            {step === 'name' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={[styles.formTopBody, { flex: 1 }]}>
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
                    returnKeyType="done"
                    onSubmitEditing={() => {
                      if (!isNameValid) {
                        setErrorMsg('Please enter a valid name (at least 2 characters).');
                        return;
                      }
                      Keyboard.dismiss();
                      navigateStep('intro', 1);
                    }}
                    style={[
                      styles.lavenderInput,
                      STICKER_CARD,
                      { backgroundColor: SnitchTheme.surface, marginTop: 22 },
                    ]}
                  />
                </View>

                <Pressable
                  onPressIn={() => {
                    if (!isNameValid) {
                      setErrorMsg('Please enter a valid name (at least 2 characters).');
                      return;
                    }
                    Keyboard.dismiss();
                    navigateStep('intro', 1);
                  }}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    { flexShrink: 0, marginTop: 6 },
                    !isNameValid && styles.btnDisabled,
                  ]}>
                  <Text style={styles.btnPillText}>Yep, that’s my name</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 2B: COUNTRY + AUTO CURRENCY (NO OVERLAP, ALL COUNTRIES) */}
            {step === 'country' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.countryBody}>
                  <Text style={styles.kicker}>Quick local setup</Text>
                  <Text style={styles.headline}>Where are you</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>from?</Text>
                  </View>
                  {!(countryInput.trim().length > 0 && !matchedCountry) ? (
                    <Text style={styles.subExplain}>
                      Auto-sets your currency & weekly budget scale.
                    </Text>
                  ) : null}

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM, { marginTop: 10 }]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <View style={[styles.countryInputWrap, STICKER_CARD]}>
                    <Text style={styles.countryInputFlag}>
                      {matchedCountry ? matchedCountry.flag : '🌍'}
                    </Text>
                    <TextInput
                      value={countryInput}
                      onChangeText={(txt) => {
                        setErrorMsg(null);
                        setCountryInput(txt);
                        setCountryFocused(true);
                      }}
                      onFocus={() => setCountryFocused(true)}
                      placeholder="Type your country (e.g. Russia, Spain)..."
                      placeholderTextColor={SnitchTheme.muted}
                      autoFocus
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={() => void handleConfirmCountry()}
                      style={styles.countryInputField}
                    />
                    {matchedCountry ? (
                      <View style={styles.countryCurrPill}>
                        <Text style={styles.countryCurrPillText}>{matchedCountry.currency}</Text>
                      </View>
                    ) : null}
                    {countryInput.length > 0 ? (
                      <Pressable
                        onPress={() => {
                          setCountryInput('');
                          setCountryFocused(true);
                          setErrorMsg(null);
                        }}
                        hitSlop={8}
                        style={styles.mapClearBtn}>
                        <Ionicons name="close-circle" size={18} color={SnitchTheme.muted} />
                      </Pressable>
                    ) : null}
                  </View>

                  {countryInput.trim().length > 0 && (!matchedCountry || countryFocused) ? (
                    <View
                      style={[
                        styles.countrySuggestionsCard,
                        STICKER_CARD,
                        { maxHeight: keyboardOpen ? 200 : 420 },
                      ]}>
                      {countrySuggestions.length === 0 ? (
                        <View style={styles.suggestionLoadingRow}>
                          <Text style={styles.suggestionSecondary}>
                            No matching country — try another spelling.
                          </Text>
                        </View>
                      ) : (
                        <ScrollView
                          keyboardShouldPersistTaps="always"
                          nestedScrollEnabled
                          showsVerticalScrollIndicator={false}>
                          {countrySuggestions.map((item, idx) => (
                            <Pressable
                              key={item.code}
                              onPress={() => {
                                setErrorMsg(null);
                                setCountryInput(item.name);
                                setCurrency(item.currency);
                                setWeeklySpend(getWeeklySpendProfile(item.currency).defaultValue);
                                setCountryFocused(false);
                                Keyboard.dismiss();
                              }}
                              style={[
                                styles.suggestionRow,
                                idx === countrySuggestions.length - 1 && { borderBottomWidth: 0 },
                              ]}>
                              <Text style={styles.countrySuggestFlag}>{item.flag}</Text>
                              <View style={{ flex: 1 }}>
                                <Text numberOfLines={1} style={styles.suggestionPrimary}>
                                  {item.name}
                                </Text>
                                <Text numberOfLines={1} style={styles.suggestionSecondary}>
                                  {item.defaultCity}
                                </Text>
                              </View>
                              <View style={[styles.countryCurrTag, STICKER_SM]}>
                                <Text style={styles.countryCurrTagText}>
                                  {item.currency} ({getCurrencySymbol(item.currency).trim()})
                                </Text>
                              </View>
                            </Pressable>
                          ))}
                        </ScrollView>
                      )}
                    </View>
                  ) : null}
                </View>

                <Pressable
                  onPress={() => void handleConfirmCountry()}
                  disabled={saving}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    { flexShrink: 0, marginTop: 2 },
                    !matchedCountry && styles.btnDisabled,
                  ]}>
                  {saving ? (
                    <ActivityIndicator color={SnitchTheme.ink} />
                  ) : (
                    <Text style={styles.btnPillText}>
                      {matchedCountry
                        ? isCountryOnly
                          ? `Save · ${matchedCountry.flag} ${matchedCountry.currency}`
                          : `Continue · ${matchedCountry.flag} ${matchedCountry.currency}`
                        : 'Select a valid country'}
                    </Text>
                  )}
                </Pressable>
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

                  <View style={{ width: '86%', marginTop: 18 }}>
                    <WheelPicker
                      key={currency}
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
                  <Animated.View
                    style={{
                      alignItems: 'center',
                      zIndex: 5,
                      transform: [{ translateY: receiptHeaderY }, { scale: receiptHeaderScale }],
                    }}>
                    <Text style={styles.kicker}>Here’s your 3-year grocery bill...</Text>
                    <Text style={styles.headline}>
                      {receiptRevealed ? 'You can save up to' : 'Your uni'}
                    </Text>
                    <View style={styles.lavenderPillTitle}>
                      <Text style={styles.headlineHighlight}>
                        {receiptRevealed ? '30% on groceries!' : 'receipt check'}
                      </Text>
                    </View>
                  </Animated.View>

                  <Animated.View
                    style={{
                      flex: 1,
                      width: '100%',
                      opacity: receiptBodyReveal,
                      transform: [
                        {
                          translateY: receiptBodyReveal.interpolate({
                            inputRange: [0, 1],
                            outputRange: [34, 0],
                          }),
                        },
                        {
                          scaleY: receiptBodyReveal.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.88, 1],
                          }),
                        },
                      ],
                    }}>
                    <ThermalReceipt
                      name={name}
                      city={resolvedLocation.city}
                      currencySymbol={currencySymbol}
                      weeklySpend={weeklySpend}
                      flightCost={spendProfile.flightCost}
                      revealedSavings={receiptRevealed}
                      active={receiptDeployed}
                    />
                  </Animated.View>
                </View>

                <Animated.View
                  pointerEvents={receiptDeployed ? 'auto' : 'none'}
                  style={{
                    opacity: receiptBodyReveal,
                    transform: [
                      {
                        translateY: receiptBodyReveal.interpolate({
                          inputRange: [0, 1],
                          outputRange: [18, 0],
                        }),
                      },
                    ],
                  }}>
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
                      {receiptRevealed ? 'Pick what you’re saving for →' : 'What can I do?'}
                    </Text>
                  </Pressable>
                </Animated.View>
              </View>
            ) : null}

            {/* STEP 6: OPTION A EMOTIONAL SAVE-FOR WHEEL */}
            {step === 'goals' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.centeredStepBody}>
                  <Text style={styles.kicker}>
                    Your {currencySymbol}
                    {savedThreeYear.toLocaleString()} could fund...
                  </Text>
                  <Text style={styles.headline}>What are you</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>saving for?</Text>
                  </View>
                  <Text style={styles.subExplain}>
                    Scroll to pick what you want Snatch to pay for first.
                  </Text>

                  <View style={{ width: '94%', marginTop: 14 }}>
                    <WheelPicker
                      loop
                      items={savingsWheelItems}
                      selectedValue={selectedRewardId}
                      onValueChange={setSelectedRewardId}
                    />
                  </View>

                  <View style={[styles.rewardTaglinePill, STICKER_SM]}>
                    <Text style={styles.rewardTaglineText}>
                      {activeReward.emoji}  {activeReward.tagline}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    setGoals([activeReward.label]);
                    navigateStep('foodLikes', 1);
                  }}
                  style={[styles.btnLimeFull, STICKER_CARD]}>
                  <Text style={styles.btnPillText}>Lock in my goal →</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 7: APPLE WATCH HONEYCOMB FOOD LIKES */}
            {step === 'foodLikes' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.watchStepBody}>
                  <View style={styles.watchTitleBlock}>
                    <Text style={styles.watchHeadline}>Pick your cooking styles</Text>
                    <Text style={styles.watchSub}>
                      Tap the styles you like — we’ll build your recipe deck around them.
                    </Text>
                  </View>

                  {errorMsg ? (
                    <View style={[styles.errorPill, STICKER_SM, { marginVertical: 4 }]}>
                      <Text style={styles.errorPillText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <WatchHoneycombPicker
                    options={FOOD_LIKE_OPTIONS}
                    selectedLabels={foodLikes}
                    onToggle={(label) => {
                      setErrorMsg(null);
                      setFoodLikes((prev) =>
                        prev.includes(label)
                          ? prev.filter((item) => item !== label)
                          : [...prev, label]
                      );
                    }}
                  />
                </View>

                <Pressable
                  onPress={() => {
                    if (foodLikes.length === 0) {
                      setErrorMsg('Pick at least 1 cooking style you enjoy.');
                      return;
                    }
                    if (isFoodLikesOnly) {
                      void handleFinishAll();
                    } else {
                      setTasteDone(true);
                      void persistDraftNow({ tasteDone: true });
                      navigateStep('intro', -1);
                    }
                  }}
                  disabled={saving}
                  style={[
                    styles.btnLimeFull,
                    STICKER_CARD,
                    foodLikes.length === 0 && styles.btnDisabled,
                    { marginTop: 8 },
                  ]}>
                  {saving ? (
                    <ActivityIndicator color={SnitchTheme.ink} />
                  ) : (
                    <Text style={styles.btnPillText}>
                      {isFoodLikesOnly
                        ? `Save preferences (${foodLikes.length})`
                        : `Done · Save taste (${foodLikes.length}) ✓`}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            {/* STEP 1A: GPS-FIRST ANIMATED MAP + RADIUS SLIDER (NO SEARCH BAR) */}
            {step === 'radarMap' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.mapFixedBody}>
                  <Animated.View
                    style={[
                      styles.gpsStageHeader,
                      {
                        transform: [{ translateY: mapGpsLiftY }],
                      },
                    ]}>
                    {!mapRevealed ? (
                      <View style={styles.gpsIntroTextBlock}>
                        <Text style={styles.kicker}>STEP 1 · YOUR AREA</Text>
                        <Text style={styles.headline}>Find supermarkets</Text>
                        <View style={styles.lavenderPillTitle}>
                          <Text style={styles.headlineHighlight}>near you</Text>
                        </View>
                        <Text style={styles.subExplain}>
                          Tap below to locate your exact area, currency & local stores.
                        </Text>
                      </View>
                    ) : null}

                    <Pressable
                      onPress={() => void handleUseMyLocation()}
                      disabled={locatingGps || scanning}
                      style={[
                        mapRevealed ? styles.gpsTopPillBtn : styles.gpsHeroBtn,
                        STICKER_CARD,
                      ]}>
                      {locatingGps || scanning ? (
                        <ActivityIndicator size="small" color={SnitchTheme.ink} />
                      ) : (
                        <Ionicons
                          name="locate"
                          size={mapRevealed ? 18 : 22}
                          color={SnitchTheme.ink}
                        />
                      )}
                      <Text
                        style={
                          mapRevealed ? styles.gpsTopPillText : styles.gpsHeroBtnText
                        }
                        numberOfLines={1}>
                        {locatingGps
                          ? 'Finding your exact location...'
                          : mapRevealed
                            ? `${resolvedLocation.city || 'Current Area'}${
                                resolvedLocation.country ? ` · ${resolvedLocation.country}` : ''
                              } (${currency})`
                            : 'Get my current area'}
                      </Text>
                      {mapRevealed ? (
                        <View style={styles.gpsRefreshTag}>
                          <Text style={styles.gpsRefreshTagText}>GPS</Text>
                        </View>
                      ) : (
                        <Ionicons name="arrow-forward" size={18} color={SnitchTheme.ink} />
                      )}
                    </Pressable>

                    {errorMsg ? (
                      <View style={[styles.errorPill, STICKER_SM, { marginTop: 10 }]}>
                        <Text style={styles.errorPillText}>{errorMsg}</Text>
                      </View>
                    ) : null}

                    {!mapRevealed && errorMsg ? (
                      <Pressable
                        onPress={handleUseDefaultAreaFallback}
                        style={styles.gpsFallbackLink}>
                        <Text style={styles.gpsFallbackLinkText}>
                          GPS blocked? Continue with default map area
                        </Text>
                      </Pressable>
                    ) : null}
                  </Animated.View>

                  <Animated.View
                    pointerEvents={mapRevealed ? 'auto' : 'none'}
                    style={[
                      styles.mapEmergingWrap,
                      {
                        opacity: mapBodyReveal,
                        transform: [
                          {
                            translateY: mapBodyReveal.interpolate({
                              inputRange: [0, 1],
                              outputRange: [44, 0],
                            }),
                          },
                          {
                            scaleY: mapBodyReveal.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.92, 1],
                            }),
                          },
                        ],
                      },
                    ]}>
                    <InteractiveMapPicker
                      center={center}
                      radiusKm={radiusKm}
                      pins={mapPins}
                      selectedNames={selectedStores}
                      userGps={userGps}
                      locatingGps={locatingGps}
                      style={{ flex: 1 }}
                      onToggleStore={toggleStore}
                      onPressLocate={() => void handleUseMyLocation()}
                    />

                    <RadiusSlider
                      value={radiusKm}
                      onChange={setRadiusKm}
                    />
                  </Animated.View>
                </View>

                <Animated.View
                  pointerEvents={mapRevealed ? 'auto' : 'none'}
                  style={{
                    opacity: mapBodyReveal,
                    transform: [
                      {
                        translateY: mapBodyReveal.interpolate({
                          inputRange: [0, 1],
                          outputRange: [20, 0],
                        }),
                      },
                    ],
                  }}>
                  {isRadarOnly ? (
                    <View style={[styles.splashBtnsRow, { marginTop: 10 }]}>
                      <Pressable
                        onPress={() => navigateStep('radarStores', 1)}
                        style={[styles.btnWhitePill, STICKER_CARD, { flex: 1 }]}>
                        <Text style={styles.btnPillText}>
                          Pick stores ({detectedStores.length || selectedStores.length})
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => void handleFinishAll()}
                        disabled={saving}
                        style={[styles.btnLimePill, STICKER_CARD, { flex: 1 }]}>
                        {saving ? (
                          <ActivityIndicator color={SnitchTheme.ink} />
                        ) : (
                          <Text style={styles.btnPillText}>Save map</Text>
                        )}
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => navigateStep('radarStores', 1)}
                      style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 10 }]}>
                      <Text style={styles.btnPillText}>
                        Next: Pick supermarkets ({detectedStores.length || selectedStores.length})
                      </Text>
                    </Pressable>
                  )}
                </Animated.View>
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
                    Around {resolvedLocation.city} ({radiusKm.toFixed(1)} km · {selectedStores.length} selected)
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
                </ScrollView>

                <Pressable
                  onPress={() => {
                    if (selectedStores.length === 0) {
                      setErrorMsg('Pick at least 1 supermarket before continuing.');
                      return;
                    }
                    if (isRadarOnly) {
                      void handleFinishAll();
                    } else {
                      setStoresDone(true);
                      void persistDraftNow({ storesDone: true });
                      navigateStep('intro', -1);
                    }
                  }}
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
                      {isRadarOnly
                        ? `Save changes (${selectedStores.length})`
                        : `Done · Save ${selectedStores.length} ${
                            selectedStores.length === 1 ? 'store' : 'stores'
                          } ✓`}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            {/* STEP 8C: DEAL DROP SCHEDULE SCREEN */}
            {step === 'frequency' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollStep}>
                  <Text style={styles.kicker}>Almost done</Text>
                  <Text style={styles.headline}>When should we</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>drop deals?</Text>
                  </View>
                  <Text style={styles.subExplain}>
                    We’ll scan your selected supermarkets and refresh your swipe deck automatically.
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
                  onPress={() => {
                    if (isFrequencyOnly) {
                      void handleFinishAll();
                    } else {
                      navigateStep('notifications', 1);
                    }
                  }}
                  disabled={saving}
                  style={[styles.btnLimeFull, STICKER_CARD, { marginTop: 8 }]}>
                  {saving ? (
                    <ActivityIndicator color={SnitchTheme.ink} />
                  ) : (
                    <Text style={styles.btnPillText}>
                      {isFrequencyOnly ? 'Save drop schedule' : 'Next: Deal alerts →'}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            {/* STEP 8D: PUSH NOTIFICATIONS PERMISSION SCREEN */}
            {step === 'notifications' ? (
              <View style={styles.stepWrap}>
                {topHeader(true)}
                <View style={styles.centeredStepBody}>
                  <View style={[styles.notifHeroBadge, STICKER_CARD]}>
                    <Ionicons name="notifications" size={38} color={SnitchTheme.ink} />
                  </View>

                  <Text style={styles.kicker}>Never miss a drop</Text>
                  <Text style={styles.headline}>We need a way to</Text>
                  <View style={styles.lavenderPillTitle}>
                    <Text style={styles.headlineHighlight}>reach you</Text>
                  </View>
                  <Text style={[styles.subExplain, { textAlign: 'center', marginTop: 10 }]}>
                    When we find a banger discount at your supermarkets, we’ll ping you right away.
                  </Text>

                  <View style={[styles.notifPerksCard, STICKER_CARD]}>
                    <View style={styles.notifPerkRow}>
                      <Ionicons name="flash" size={18} color={SnitchTheme.ink} />
                      <Text style={styles.notifPerkText}>
                        Instant alerts when -40%+ deals drop
                      </Text>
                    </View>
                    <View style={styles.notifPerkRow}>
                      <Ionicons name="calendar-outline" size={18} color={SnitchTheme.ink} />
                      <Text style={styles.notifPerkText}>
                        Matches your chosen drop schedule
                      </Text>
                    </View>
                    <View style={styles.notifPerkRow}>
                      <Ionicons name="shield-checkmark-outline" size={18} color={SnitchTheme.ink} />
                      <Text style={styles.notifPerkText}>
                        Zero spam — grocery savings only
                      </Text>
                    </View>
                  </View>
                </View>

                <Pressable
                  onPress={() => void handleEnableNotificationsStep()}
                  disabled={notifBusy}
                  style={[styles.btnLimeFull, STICKER_CARD]}>
                  {notifBusy ? (
                    <ActivityIndicator color={SnitchTheme.ink} />
                  ) : (
                    <Text style={styles.btnPillText}>Enable notifications</Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => advanceAfterNotifications()}
                  style={[styles.skipLink, { marginTop: 8 }]}>
                  <Text style={styles.skipLinkText}>Not now</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 9: ANIMATED HANDOFF SUMMARY */}
            {step === 'handoff' ? (
              <View style={styles.handoffWrap}>
                <Animated.View
                  style={[
                    styles.handoffBoltCircle,
                    STICKER_CARD,
                    { transform: [{ scale: handoffPulse }] },
                  ]}>
                  <Ionicons name="flash" size={40} color={SnitchTheme.ink} />
                </Animated.View>

                <Text style={styles.headline}>Snatching deals in</Text>
                <View style={styles.lavenderPillTitle}>
                  <Text style={styles.headlineHighlight}>
                    {resolvedLocation.city || countryInput || 'your area'}...
                  </Text>
                </View>

                <View style={styles.handoffList}>
                  <View
                    style={[
                      styles.handoffRow,
                      STICKER_SM,
                      handoffStage >= 1 && { backgroundColor: SnitchTheme.lime },
                    ]}>
                    <Ionicons
                      name={handoffStage >= 1 ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={SnitchTheme.ink}
                    />
                    <Text style={styles.handoffRowText}>
                      {selectedStores.length} supermarkets linked
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.handoffRow,
                      STICKER_SM,
                      handoffStage >= 2 && { backgroundColor: SnitchTheme.lime },
                    ]}>
                    <Ionicons
                      name={handoffStage >= 2 ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={SnitchTheme.ink}
                    />
                    <Text style={styles.handoffRowText}>
                      Currency set to {currency} ({currencySymbol.trim()})
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.handoffRow,
                      STICKER_SM,
                      handoffStage >= 3 && { backgroundColor: SnitchTheme.lime },
                    ]}>
                    <Ionicons
                      name={handoffStage >= 3 ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={SnitchTheme.ink}
                    />
                    <Text style={styles.handoffRowText}>
                      Personalizing your {foodLikes.length}-style swipe deck
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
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
  radarHeaderPill: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  radarHeaderPillText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
    paddingTop: 10,
    paddingBottom: 14,
  },
  splashHeroZone: {
    width: '100%',
    flex: 1,
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingBottom: 10,
  },
  splashActionCard: {
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 28,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
  },
  splashActionHeaderRow: {
    alignItems: 'center',
    marginBottom: 2,
  },
  splashPrimaryCta: {
    width: '100%',
    height: 58,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  splashPrimaryCtaText: {
    fontSize: 17.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
    letterSpacing: -0.2,
  },
  splashSecondaryCta: {
    width: '100%',
    height: 50,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  splashSecondaryCtaText: {
    fontSize: 15.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  splashStickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    width: '100%',
    paddingHorizontal: 2,
  },
  splashDishSticker: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 18,
    padding: 7,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  splashTagStickersRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    marginTop: 2,
  },
  splashAccentPillYellow: {
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    transform: [{ rotate: '-6deg' }],
  },
  splashAccentPillLavender: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    transform: [{ rotate: '6deg' }],
  },
  splashAccentText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  splashCenterLogo: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  brandLockupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  brandEmblemWrap: {
    position: 'relative',
  },
  brandEmblemBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: SnitchTheme.lime,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  brandEmblemBadge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: SnitchTheme.pink,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    transform: [{ rotate: '8deg' }],
  },
  brandEmblemBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  brandWordmark: {
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1.2,
    color: SnitchTheme.ink,
  },
  brandUnderline: {
    height: 7,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    marginTop: -4,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flexWrap: 'wrap',
    marginTop: 10,
  },
  taglinePlain: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  lavenderHighlight: {
    backgroundColor: SnitchTheme.lavender,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
  },
  taglineBold: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  splashMiniThumb: {
    width: 46,
    height: 46,
    borderRadius: 12,
  },
  splashMiniTitle: {
    fontSize: 11.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  splashMiniMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  splashMiniPrice: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  splashDiscountPink: {
    backgroundColor: SnitchTheme.pink,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  splashDiscountPinkText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  splashDiscountLime: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  splashDiscountLimeText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  splashSavingsPill: {
    backgroundColor: SnitchTheme.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    transform: [{ rotate: '-2deg' }],
  },
  splashSavingsPillText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  splashBottom: {
    width: '100%',
    gap: 12,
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
  watchStepBody: {
    flex: 1,
    gap: 8,
  },
  watchTitleBlock: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  watchHeadline: {
    fontSize: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  watchSub: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    textAlign: 'center',
    marginTop: 2,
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
  googleHeroCard: {
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    padding: 14,
    marginTop: 20,
    gap: 10,
  },
  googleHeroBadgeRow: {
    alignItems: 'center',
  },
  googleHeroTag: {
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  googleHeroTagText: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: SnitchTheme.ink,
  },
  googleHeroBtn: {
    width: '100%',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  googleHeroBtnText: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.ink,
    flex: 1,
    textAlign: 'center',
  },
  googleHeroHint: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    textAlign: 'center',
  },
  emailSecondaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  emailSecondaryBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  emailSecondaryWrap: {
    width: '100%',
  },
  emailSubmitSecondaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  emailSubmitSecondaryText: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
  passwordRow: {
    width: '100%',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 54,
    paddingLeft: 22,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  eyeBtn: {
    padding: 6,
  },
  authLinksRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingHorizontal: 4,
    flexWrap: 'wrap',
    gap: 8,
  },
  authSwitchText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
    textDecorationLine: 'underline',
  },
  infoPill: {
    width: '100%',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 20,
    padding: 12,
    marginTop: 12,
  },
  infoPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.ink,
    textAlign: 'center',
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
  notifHeroBadge: {
    width: 82,
    height: 82,
    borderRadius: 28,
    backgroundColor: SnitchTheme.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  notifPerksCard: {
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    gap: 12,
    marginTop: 18,
  },
  notifPerkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  notifPerkText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.ink,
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
    position: 'relative',
  },
  mapTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  mapHeadline: {
    fontSize: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  mapTitleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  mapCityPill: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    maxWidth: 135,
  },
  mapCityPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  mapActionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  mapInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingLeft: 14,
    paddingRight: 8,
    height: 44,
  },
  mapInputField: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.ink,
  },
  mapClearBtn: {
    paddingLeft: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    marginTop: 8,
    maxHeight: 195,
  },
  suggestionLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(7, 9, 36, 0.08)',
  },
  suggestionPinBadge: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionPrimary: {
    fontSize: 13.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  suggestionSecondary: {
    fontSize: 11.5,
    fontWeight: '600',
    color: SnitchTheme.muted,
    marginTop: 1,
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
  countryBody: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
    paddingTop: 10,
    paddingBottom: 4,
  },
  countryInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 58,
    marginTop: 16,
    gap: 10,
  },
  countryInputFlag: {
    fontSize: 22,
  },
  countryInputField: {
    flex: 1,
    height: '100%',
    fontSize: 17,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  countryCurrPill: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
  },
  countryCurrPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  countrySuggestionsCard: {
    flexShrink: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 10,
  },
  countrySuggestFlag: {
    fontSize: 22,
  },
  countryCurrTag: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  countryCurrTagText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  rewardTaglinePill: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 18,
  },
  missionList: {
    width: '100%',
    gap: 12,
    marginTop: 20,
  },
  missionCard: {
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  missionIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missionCardTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  missionCardSub: {
    fontSize: 13.5,
    fontWeight: '600',
    color: SnitchTheme.muted,
    marginTop: 3,
    lineHeight: 19,
  },
  introScrollBody: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  introLead: {
    fontSize: 14.5,
    fontWeight: '700',
    color: SnitchTheme.muted,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
    paddingHorizontal: 6,
  },
  introStepNum: {
    fontSize: 19,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  introTimeBadge: {
    marginTop: 18,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  introTimeText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  hubContainer: {
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 6,
    gap: 14,
  },
  hubHeaderBlock: {
    alignItems: 'center',
  },
  hubSubtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.muted,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    paddingHorizontal: 8,
  },
  hubCardsStack: {
    flex: 1,
    width: '100%',
    gap: 14,
    justifyContent: 'space-between',
  },
  hubCardBtn: {
    flex: 1,
    minHeight: 112,
    width: '100%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  hubCardBtnActive: {
    backgroundColor: SnitchTheme.lime,
  },
  hubCardBtnDone: {
    backgroundColor: SnitchTheme.bg,
    opacity: 0.52,
  },
  hubCardBtnLocked: {
    backgroundColor: SnitchTheme.bg,
    opacity: 0.52,
  },
  hubCardTextLocked: {
    color: SnitchTheme.muted,
  },
  hubNumBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  hubNumText: {
    fontSize: 21,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  hubCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hubCardTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
    flex: 1,
  },
  hubCardSub: {
    fontSize: 13,
    fontWeight: '700',
    color: SnitchTheme.ink,
    opacity: 0.74,
    marginTop: 4,
    lineHeight: 18,
  },
  hubStatusPill: {
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 9,
    paddingVertical: 3,
    flexShrink: 0,
  },
  hubStatusNext: {
    backgroundColor: SnitchTheme.surface,
  },
  hubStatusDone: {
    backgroundColor: SnitchTheme.bg,
  },
  hubStatusMuted: {
    backgroundColor: SnitchTheme.bg,
  },
  hubStatusText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
    color: SnitchTheme.ink,
  },
  gpsStageHeader: {
    width: '100%',
    alignItems: 'center',
    zIndex: 10,
  },
  gpsIntroTextBlock: {
    alignItems: 'center',
    marginBottom: 20,
  },
  gpsHeroBtn: {
    width: '100%',
    height: 62,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  gpsHeroBtnText: {
    fontSize: 17.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  gpsTopPillBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
  },
  gpsTopPillText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  gpsRefreshTag: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  gpsRefreshTagText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  gpsFallbackLink: {
    marginTop: 14,
    paddingVertical: 6,
  },
  gpsFallbackLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: SnitchTheme.muted,
    textDecorationLine: 'underline',
  },
  mapEmergingWrap: {
    flex: 1,
    width: '100%',
    marginTop: 4,
  },
  rewardTaglineText: {
    fontSize: 13,
    fontWeight: '800',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  handoffWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  handoffBoltCircle: {
    width: 84,
    height: 84,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  handoffList: {
    width: '100%',
    gap: 10,
    marginTop: 26,
  },
  handoffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  handoffRowText: {
    fontSize: 14,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
});
