import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CustomRecipeModal } from '@/components/CustomRecipeModal';
import { RecipeSwipeDeck } from '@/components/RecipeSwipeDeck';
import { DEFAULT_DEALS_PAYLOAD, formatMoney } from '@/config';
import { useTabBarVisibility } from '@/context/TabBarVisibilityContext';
import {
  getLovedRecipes,
  getSavedCustomRecipes,
  saveCustomRecipes,
  saveLovedRecipes,
} from '@/services/customRecipes';
import {
  buildPersonalizedMealDeck,
  EMPTY_SWIPE_SIGNALS,
  enrichRecipe,
  getSwipeSignals,
  recordRecipeSwipe,
  undoRecipeSwipe,
} from '@/services/mealEngine';
import { DEFAULT_USER_PROFILE, getUserProfile } from '@/services/profile';
import { fetchLatestDeals } from '@/storage';
import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { DealsPayload, Recipe, SwipeSignals, UserProfile } from '@/types';

export default function RecipesScreen() {
  const insets = useSafeAreaInsets();
  const { handleScroll, showTabBar } = useTabBarVisibility();
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [lovedRecipes, setLovedRecipes] = useState<Recipe[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [signals, setSignals] = useState<SwipeSignals>(EMPTY_SWIPE_SIGNALS);
  const signalsRef = useRef<SwipeSignals>(EMPTY_SWIPE_SIGNALS);

  const [activeDeck, setActiveDeck] = useState<Recipe[]>(() =>
    buildPersonalizedMealDeck(
      DEFAULT_DEALS_PAYLOAD.deals,
      DEFAULT_DEALS_PAYLOAD.recipes,
      [],
      [],
      [],
      EMPTY_SWIPE_SIGNALS,
      0
    )
  );
  const [batchNumber, setBatchNumber] = useState(0);
  const [viewMode, setViewMode] = useState<'swipe' | 'loved'>('swipe');
  const [refreshing, setRefreshing] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});

  const loadRecipes = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const [result, savedCustom, savedLoved, userProf, swipeSig] = await Promise.all([
        fetchLatestDeals(),
        getSavedCustomRecipes(),
        getLovedRecipes(),
        getUserProfile(),
        getSwipeSignals(),
      ]);
      setPayload(result.payload);
      setCustomRecipes(savedCustom);
      setLovedRecipes(savedLoved);
      setProfile(userProf);
      setSignals(swipeSig);
      signalsRef.current = swipeSig;

      setActiveDeck(
        buildPersonalizedMealDeck(
          result.payload.deals,
          result.payload.recipes,
          savedCustom,
          userProf.foodLikes,
          userProf.goals,
          swipeSig,
          0
        )
      );
      setBatchNumber(0);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecipes(false);
    }, [loadRecipes])
  );

  useEffect(() => {
    if (viewMode === 'swipe') {
      showTabBar();
    }
  }, [viewMode, showTabBar]);

  const lovedIds = useMemo(() => {
    return new Set(lovedRecipes.map((r) => r.id));
  }, [lovedRecipes]);

  const handleCreatedCustom = async (recipe: Recipe) => {
    const enriched = enrichRecipe(recipe, payload.deals);
    const updatedCustom = [enriched, ...customRecipes];
    setCustomRecipes(updatedCustom);
    await saveCustomRecipes(updatedCustom);
    setActiveDeck((prev) => [enriched, ...prev]);
    setShowGenerator(false);
    setViewMode('swipe');
    setStatusNote(`Added "${enriched.title}" to your deck!`);
  };

  const handleSwipeRight = async (recipe: Recipe) => {
    const nextSignals = await recordRecipeSwipe(recipe, 'right');
    signalsRef.current = nextSignals;
    setSignals(nextSignals);
    if (!lovedIds.has(recipe.id)) {
      const updated = [recipe, ...lovedRecipes];
      setLovedRecipes(updated);
      await saveLovedRecipes(updated);
    }
  };

  const handleSwipeLeft = async (recipe: Recipe) => {
    const nextSignals = await recordRecipeSwipe(recipe, 'left');
    signalsRef.current = nextSignals;
    setSignals(nextSignals);
  };

  const handleUndoLast = async (recipe: Recipe, dir: 'left' | 'right') => {
    const nextSignals = await undoRecipeSwipe(recipe, dir);
    signalsRef.current = nextSignals;
    setSignals(nextSignals);
    if (dir === 'right') {
      const updated = lovedRecipes.filter((r) => r.id !== recipe.id);
      setLovedRecipes(updated);
      await saveLovedRecipes(updated);
    }
  };

  const handleLoadMoreBatch = () => {
    const nextBatch = batchNumber + 1;
    setBatchNumber(nextBatch);
    setStatusNote(null);
    const nextDeck = buildPersonalizedMealDeck(
      payload.deals,
      payload.recipes,
      customRecipes,
      profile.foodLikes,
      profile.goals,
      signalsRef.current,
      nextBatch
    );
    setActiveDeck(nextDeck);
  };

  const handleRemoveLoved = async (id: string) => {
    const updated = lovedRecipes.filter((r) => r.id !== id);
    setLovedRecipes(updated);
    await saveLovedRecipes(updated);
  };

  const toggleSteps = (id: string) => {
    setExpandedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderLovedCard = (recipe: Recipe) => {
    const isExpanded = Boolean(expandedSteps[recipe.id]);
    const macros = recipe.macros;

    return (
      <View key={recipe.id} style={[styles.lovedCard, STICKER_CARD]}>
        <View style={styles.lovedHeaderRow}>
          <View style={[styles.costBadge, STICKER_SM]}>
            <Text style={styles.costBadgeText}>
              {formatMoney(recipe.estimatedCostPerServing, payload.currency)} / serv
            </Text>
          </View>
          <Pressable
            onPress={() => void handleRemoveLoved(recipe.id)}
            style={styles.removeBtn}
            hitSlop={8}>
            <Ionicons name="heart-dislike-outline" size={18} color={SnitchTheme.pink} />
          </Pressable>
        </View>

        <Text style={styles.lovedTitle}>{recipe.title}</Text>
        <Text style={styles.lovedMeta}>
          {recipe.prepTimeMinutes}m · {recipe.servings} servings ·{' '}
          {formatMoney(recipe.totalEstimatedCost, payload.currency)} total
          {macros ? ` · ${macros.caloriesPerServing} kcal · ${macros.proteinG}g P` : ''}
        </Text>

        <Pressable onPress={() => toggleSteps(recipe.id)} style={styles.stepsToggle}>
          <Text style={styles.sectionLabel}>
            Ingredients & steps ({recipe.steps.length})
          </Text>
          <Ionicons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={SnitchTheme.ink}
          />
        </Pressable>

        {isExpanded ? (
          <View style={styles.expandedWrap}>
            {recipe.ingredients.map((ing, idx) => (
              <Text key={`${recipe.id}-ing-${idx}`} style={styles.ingText}>
                • {ing.name} ({ing.amount})
                {ing.onSale && ing.supermarket ? ` · ${ing.supermarket}` : ''}
              </Text>
            ))}
            <View style={styles.stepsDivider} />
            {recipe.steps.map((step, sIdx) => (
              <Text key={`${recipe.id}-step-${sIdx}`} style={styles.stepText}>
                {sIdx + 1}. {step}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {viewMode === 'swipe' ? (
        <View
          style={[
            styles.swipeLayout,
            {
              paddingTop: Math.max(insets.top, 16) + 6,
              paddingBottom: Math.max(insets.bottom, 16) + 78,
            },
          ]}>
          {statusNote ? (
            <Pressable
              onPress={() => setStatusNote(null)}
              style={[styles.statusBox, STICKER_SM]}>
              <Text style={styles.statusBoxText}>{statusNote}</Text>
              <Ionicons name="close" size={14} color={SnitchTheme.ink} />
            </Pressable>
          ) : null}

          <RecipeSwipeDeck
            recipes={activeDeck}
            currency={payload.currency}
            lovedIds={lovedIds}
            signals={signals}
            onSwipeRight={(r) => void handleSwipeRight(r)}
            onSwipeLeft={(r) => void handleSwipeLeft(r)}
            onUndoLast={(r, dir) => void handleUndoLast(r, dir)}
            onLoadMore={handleLoadMoreBatch}
            onOpenGenerator={() => setShowGenerator(true)}
          />

          {/* Compact bottom dock — cleanly replaces stacked selectors */}
          <View style={styles.bottomDock}>
            <Pressable
              onPress={() => setShowGenerator(true)}
              style={[styles.dockCustomBtn, STICKER_CARD]}>
              <Ionicons name="sparkles" size={17} color={SnitchTheme.ink} />
              <Text style={styles.dockBtnText}>Custom recipe</Text>
            </Pressable>

            <Pressable
              onPress={() => setViewMode('loved')}
              style={[styles.dockSavedBtn, STICKER_CARD]}>
              <View style={styles.heartBadge}>
                <Ionicons name="heart" size={13} color="#FFFFFF" />
              </View>
              <Text style={styles.dockBtnText}>Saved ({lovedRecipes.length})</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.lovedLayout,
            {
              paddingTop: Math.max(insets.top, 16) + 6,
            },
          ]}>
          <View style={styles.lovedTopDock}>
            <Pressable
              onPress={() => setViewMode('swipe')}
              style={[styles.dockBackBtn, STICKER_SM]}>
              <Ionicons name="arrow-back" size={16} color={SnitchTheme.ink} />
              <Text style={styles.dockBtnText}>Back to swipe</Text>
            </Pressable>

            <Pressable
              onPress={() => setShowGenerator(true)}
              style={[styles.dockCustomCompact, STICKER_SM]}>
              <Ionicons name="sparkles" size={16} color={SnitchTheme.ink} />
              <Text style={styles.dockBtnText}>Custom</Text>
            </Pressable>
          </View>

          <ScrollView
            onScroll={handleScroll}
            scrollEventThrottle={16}
            contentContainerStyle={[
              styles.lovedScroll,
              { paddingBottom: Math.max(insets.bottom, 16) + 84 },
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadRecipes(true)}
                tintColor={SnitchTheme.ink}
              />
            }>
            {lovedRecipes.length > 0 ? (
              lovedRecipes.map(renderLovedCard)
            ) : (
              <View style={[styles.emptyLovedBox, STICKER_CARD]}>
                <Ionicons name="heart-outline" size={40} color={SnitchTheme.pink} />
                <Text style={styles.emptyLovedTitle}>No saved recipes yet</Text>
                <Text style={styles.emptyLovedSub}>
                  Swipe right on meals you want to cook this week and we’ll learn your taste too.
                </Text>
                <Pressable
                  onPress={() => setViewMode('swipe')}
                  style={[styles.backToDeckBtn, STICKER_CARD]}>
                  <Text style={styles.backToDeckText}>Start swiping</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      <CustomRecipeModal
        visible={showGenerator}
        deals={payload.deals}
        variantCount={customRecipes.length}
        onCreated={(r) => void handleCreatedCustom(r)}
        onClose={() => setShowGenerator(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
  },
  swipeLayout: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 8,
  },
  statusBoxText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
    flex: 1,
  },
  bottomDock: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 4,
  },
  dockCustomBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 48,
  },
  dockSavedBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    height: 48,
  },
  heartBadge: {
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: SnitchTheme.pink,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  lovedLayout: {
    flex: 1,
  },
  lovedTopDock: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  dockBackBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 44,
  },
  dockCustomCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    height: 44,
    paddingHorizontal: 18,
  },
  lovedScroll: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  lovedCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    marginBottom: 12,
  },
  lovedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  costBadge: {
    backgroundColor: SnitchTheme.lime,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  costBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  removeBtn: {
    padding: 4,
  },
  lovedTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 4,
  },
  lovedMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginBottom: 10,
  },
  stepsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 2,
    borderTopColor: SnitchTheme.softBorder,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  expandedWrap: {
    marginTop: 10,
    gap: 6,
  },
  ingText: {
    fontSize: 13,
    color: SnitchTheme.ink,
    fontWeight: '700',
  },
  stepsDivider: {
    height: 1.5,
    backgroundColor: SnitchTheme.softBorder,
    marginVertical: 6,
  },
  stepText: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
    fontWeight: '600',
  },
  emptyLovedBox: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  emptyLovedTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  emptyLovedSub: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
    textAlign: 'center',
  },
  backToDeckBtn: {
    marginTop: 6,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backToDeckText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
