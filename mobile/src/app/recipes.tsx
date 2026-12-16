import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CustomRecipeModal } from '@/components/CustomRecipeModal';
import { RecipeSwipeDeck } from '@/components/RecipeSwipeDeck';
import { DEFAULT_DEALS_PAYLOAD, formatMoney } from '@/config';
import {
  getLovedRecipes,
  getSavedCustomRecipes,
  saveCustomRecipes,
  saveLovedRecipes,
} from '@/services/customRecipes';
import {
  buildPersonalizedMealDeck,
  EMPTY_SWIPE_SIGNALS,
  getSwipeSignals,
  recordRecipeSwipe,
  undoRecipeSwipe,
} from '@/services/mealEngine';
import { DEFAULT_USER_PROFILE, getUserProfile } from '@/services/profile';
import { fetchLatestDeals } from '@/storage';
import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { DealsPayload, Recipe, SwipeSignals, UserProfile } from '@/types';

export default function RecipesScreen() {
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [lovedRecipes, setLovedRecipes] = useState<Recipe[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [signals, setSignals] = useState<SwipeSignals>(EMPTY_SWIPE_SIGNALS);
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
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecipes(false);
    }, [loadRecipes])
  );

  const deckRecipes = useMemo(() => {
    return buildPersonalizedMealDeck(
      payload.deals,
      payload.recipes,
      customRecipes,
      profile.foodLikes,
      signals
    );
  }, [payload.deals, payload.recipes, customRecipes, profile.foodLikes, signals]);

  const lovedIds = useMemo(() => {
    return new Set(lovedRecipes.map((r) => r.id));
  }, [lovedRecipes]);

  const handleCreatedCustom = async (recipe: Recipe) => {
    const updated = [recipe, ...customRecipes];
    setCustomRecipes(updated);
    await saveCustomRecipes(updated);
    setShowGenerator(false);
    setViewMode('swipe');
    setStatusNote(`Added "${recipe.title}" to the top of your swipe deck!`);
  };

  const handleSwipeRight = async (recipe: Recipe) => {
    const nextSignals = await recordRecipeSwipe(recipe, 'right');
    setSignals(nextSignals);
    if (!lovedIds.has(recipe.id)) {
      const updated = [recipe, ...lovedRecipes];
      setLovedRecipes(updated);
      await saveLovedRecipes(updated);
    }
  };

  const handleSwipeLeft = async (recipe: Recipe) => {
    const nextSignals = await recordRecipeSwipe(recipe, 'left');
    setSignals(nextSignals);
  };

  const handleUndoLast = async (recipe: Recipe, dir: 'left' | 'right') => {
    const nextSignals = await undoRecipeSwipe(recipe, dir);
    setSignals(nextSignals);
    if (dir === 'right') {
      const updated = lovedRecipes.filter((r) => r.id !== recipe.id);
      setLovedRecipes(updated);
      await saveLovedRecipes(updated);
    }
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
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadRecipes(true)}
            tintColor={SnitchTheme.ink}
          />
        }>
        <View style={[styles.modeSwitchRow, STICKER_CARD]}>
          <Pressable
            onPress={() => setViewMode('swipe')}
            style={[styles.modeBtn, viewMode === 'swipe' && styles.modeBtnActive]}>
            <Ionicons name="flame" size={16} color={SnitchTheme.ink} />
            <Text style={styles.modeBtnText}>Swipe deck ({deckRecipes.length})</Text>
          </Pressable>

          <Pressable
            onPress={() => setViewMode('loved')}
            style={[styles.modeBtn, viewMode === 'loved' && styles.modeBtnLovedActive]}>
            <Ionicons
              name="heart"
              size={16}
              color={viewMode === 'loved' ? '#FFFFFF' : SnitchTheme.ink}
            />
            <Text
              style={[
                styles.modeBtnText,
                viewMode === 'loved' && { color: '#FFFFFF' },
              ]}>
              Loved ({lovedRecipes.length})
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => setShowGenerator(true)}
          style={[styles.customCtaCard, STICKER_CARD]}>
          <View style={styles.customCtaLeft}>
            <Text style={styles.customCtaTitle}>Generate custom recipe</Text>
            <Text style={styles.customCtaSub}>
              Craving Japanese, Mexican, or high-protein? Build one from this week’s deals.
            </Text>
          </View>
          <View style={[styles.customCtaIcon, STICKER_SM]}>
            <Ionicons name="sparkles" size={20} color={SnitchTheme.ink} />
          </View>
        </Pressable>

        {statusNote ? (
          <View style={[styles.statusBox, STICKER_SM]}>
            <Text style={styles.statusBoxText}>{statusNote}</Text>
          </View>
        ) : null}

        {viewMode === 'swipe' ? (
          <RecipeSwipeDeck
            recipes={deckRecipes}
            currency={payload.currency}
            lovedIds={lovedIds}
            onSwipeRight={(r) => void handleSwipeRight(r)}
            onSwipeLeft={(r) => void handleSwipeLeft(r)}
            onUndoLast={(r, dir) => void handleUndoLast(r, dir)}
            onReshuffle={() => setStatusNote(null)}
            onOpenGenerator={() => setShowGenerator(true)}
          />
        ) : lovedRecipes.length > 0 ? (
          <View>{lovedRecipes.map(renderLovedCard)}</View>
        ) : (
          <View style={[styles.emptyLovedBox, STICKER_CARD]}>
            <Ionicons name="heart-outline" size={40} color={SnitchTheme.pink} />
            <Text style={styles.emptyLovedTitle}>No loved recipes yet</Text>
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
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  modeSwitchRow: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
  },
  modeBtnActive: {
    backgroundColor: SnitchTheme.lime,
  },
  modeBtnLovedActive: {
    backgroundColor: SnitchTheme.pink,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  customCtaCard: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 24,
    padding: 15,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customCtaLeft: {
    flex: 1,
    paddingRight: 10,
  },
  customCtaTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 2,
  },
  customCtaSub: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  customCtaIcon: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBox: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 20,
    padding: 12,
    marginBottom: 12,
  },
  statusBoxText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  lovedCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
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
