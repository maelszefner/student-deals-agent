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
import { fetchLatestDeals } from '@/storage';
import { SnitchTheme, STICKER_CARD } from '@/theme';
import type { DealsPayload, Recipe } from '@/types';

export default function RecipesScreen() {
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [lovedRecipes, setLovedRecipes] = useState<Recipe[]>([]);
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
      const [result, savedCustom, savedLoved] = await Promise.all([
        fetchLatestDeals(),
        getSavedCustomRecipes(),
        getLovedRecipes(),
      ]);
      setPayload(result.payload);
      setCustomRecipes(savedCustom);
      setLovedRecipes(savedLoved);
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
    return [...customRecipes, ...payload.recipes];
  }, [customRecipes, payload.recipes]);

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
    if (lovedIds.has(recipe.id)) return;
    const updated = [recipe, ...lovedRecipes];
    setLovedRecipes(updated);
    await saveLovedRecipes(updated);
  };

  const handleUndoLast = async (recipe: Recipe, dir: 'left' | 'right') => {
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

    return (
      <View key={recipe.id} style={[styles.lovedCard, STICKER_CARD]}>
        <View style={styles.lovedHeaderRow}>
          <View style={[styles.costBadge, STICKER_CARD]}>
            <Text style={styles.costBadgeText}>
              {formatMoney(recipe.estimatedCostPerServing, payload.currency)} / SERVING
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
        </Text>

        <View style={styles.overlapChips}>
          {recipe.overlappingDealItems.map((dealName) => (
            <View key={dealName} style={styles.overlapChip}>
              <Ionicons name="checkmark-circle" size={13} color={SnitchTheme.lime} />
              <Text style={styles.overlapChipText}>{dealName}</Text>
            </View>
          ))}
        </View>

        <Pressable onPress={() => toggleSteps(recipe.id)} style={styles.stepsToggle}>
          <Text style={styles.sectionLabel}>
            INGREDIENTS & STEPS ({recipe.steps.length})
          </Text>
          <Ionicons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={SnitchTheme.lime}
          />
        </Pressable>

        {isExpanded ? (
          <View style={styles.expandedWrap}>
            {recipe.ingredients.map((ing, idx) => (
              <Text key={`${recipe.id}-ing-${idx}`} style={styles.ingText}>
                • {ing.name} ({ing.amount})
                {ing.onSale && ing.supermarket ? ` · DEAL @ ${ing.supermarket}` : ''}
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
            tintColor={SnitchTheme.lime}
          />
        }>
        <View style={[styles.modeSwitchRow, STICKER_CARD]}>
          <Pressable
            onPress={() => setViewMode('swipe')}
            style={[styles.modeBtn, viewMode === 'swipe' && styles.modeBtnActive]}>
            <Ionicons
              name="flame"
              size={16}
              color={viewMode === 'swipe' ? SnitchTheme.textDark : SnitchTheme.muted}
            />
            <Text style={[styles.modeBtnText, viewMode === 'swipe' && styles.modeBtnTextActive]}>
              SWIPE DECK ({deckRecipes.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setViewMode('loved')}
            style={[styles.modeBtn, viewMode === 'loved' && styles.modeBtnLovedActive]}>
            <Ionicons
              name="heart"
              size={16}
              color={viewMode === 'loved' ? '#FFFFFF' : SnitchTheme.muted}
            />
            <Text
              style={[
                styles.modeBtnText,
                viewMode === 'loved' && { color: '#FFFFFF' },
              ]}>
              LOVED ({lovedRecipes.length})
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => setShowGenerator(true)}
          style={[styles.customCtaCard, STICKER_CARD]}>
          <View style={styles.customCtaLeft}>
            <Text style={styles.customCtaTitle}>GENERATE CUSTOM RECIPE</Text>
            <Text style={styles.customCtaSub}>
              Craving Japanese, Mexican, or high-protein? Build a custom card from this week’s deals.
            </Text>
          </View>
          <View style={styles.customCtaIcon}>
            <Ionicons name="sparkles" size={20} color={SnitchTheme.lime} />
          </View>
        </Pressable>

        {statusNote ? (
          <View style={[styles.statusBox, STICKER_CARD]}>
            <Text style={styles.statusBoxText}>{statusNote}</Text>
          </View>
        ) : null}

        {viewMode === 'swipe' ? (
          <RecipeSwipeDeck
            recipes={deckRecipes}
            currency={payload.currency}
            lovedIds={lovedIds}
            onSwipeRight={(r) => void handleSwipeRight(r)}
            onSwipeLeft={() => {}}
            onUndoLast={(r, dir) => void handleUndoLast(r, dir)}
            onReshuffle={() => setStatusNote(null)}
            onOpenGenerator={() => setShowGenerator(true)}
          />
        ) : lovedRecipes.length > 0 ? (
          <View>{lovedRecipes.map(renderLovedCard)}</View>
        ) : (
          <View style={[styles.emptyLovedBox, STICKER_CARD]}>
            <Ionicons name="heart-outline" size={40} color={SnitchTheme.pink} />
            <Text style={styles.emptyLovedTitle}>NO LOVED RECIPES YET</Text>
            <Text style={styles.emptyLovedSub}>
              Swipe right on recipes you want to cook this week and they’ll be saved right here.
            </Text>
            <Pressable
              onPress={() => setViewMode('swipe')}
              style={[styles.backToDeckBtn, STICKER_CARD]}>
              <Text style={styles.backToDeckText}>START SWIPING</Text>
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
    color: SnitchTheme.muted,
  },
  modeBtnTextActive: {
    color: SnitchTheme.textDark,
  },
  customCtaCard: {
    backgroundColor: SnitchTheme.yellow,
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
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.textDark,
    marginBottom: 2,
  },
  customCtaSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1F2937',
  },
  customCtaIcon: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: SnitchTheme.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBox: {
    backgroundColor: SnitchTheme.cyan,
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
  },
  statusBoxText: {
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.textDark,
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
    color: SnitchTheme.textDark,
  },
  removeBtn: {
    padding: 4,
  },
  lovedTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 4,
  },
  lovedMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginBottom: 10,
  },
  overlapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  overlapChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SnitchTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  overlapChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.text,
  },
  stepsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 2,
    borderTopColor: SnitchTheme.border,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.muted,
  },
  expandedWrap: {
    marginTop: 10,
    gap: 6,
  },
  ingText: {
    fontSize: 13,
    color: SnitchTheme.text,
    fontWeight: '600',
  },
  stepsDivider: {
    height: 1,
    backgroundColor: SnitchTheme.border,
    marginVertical: 6,
  },
  stepText: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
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
    color: SnitchTheme.text,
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
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  backToDeckText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.textDark,
  },
});
