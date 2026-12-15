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

import { DEFAULT_DEALS_PAYLOAD, formatMoney } from '@/config';
import { fetchLatestDeals } from '@/storage';
import { SnitchTheme, STICKER_CARD } from '@/theme';
import type { DealsPayload, Recipe } from '@/types';

export default function RecipesScreen() {
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({
    'recipe-1': true,
  });

  const loadRecipes = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const result = await fetchLatestDeals();
      setPayload(result.payload);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecipes(false);
    }, [loadRecipes])
  );

  const mealStats = useMemo(() => {
    const recipes = payload.recipes;
    const totalCost = recipes.reduce((sum, r) => sum + r.totalEstimatedCost, 0);
    const totalServings = recipes.reduce((sum, r) => sum + r.servings, 0);
    const avgPerServing = totalServings > 0 ? totalCost / totalServings : 0;
    return {
      totalCost,
      totalServings,
      avgPerServing,
    };
  }, [payload.recipes]);

  const toggleSteps = (id: string) => {
    setExpandedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderRecipeCard = (recipe: Recipe, index: number) => {
    const isExpanded = Boolean(expandedSteps[recipe.id]);

    return (
      <View key={recipe.id} style={[styles.recipeCard, STICKER_CARD]}>
        <View style={styles.recipeHeaderRow}>
          <View style={[styles.recipeNumberBadge, STICKER_CARD]}>
            <Text style={styles.recipeNumberText}>MEAL #{index + 1}</Text>
          </View>
          <View style={[styles.costBadge, STICKER_CARD]}>
            <Text style={styles.costBadgeText}>
              {formatMoney(recipe.estimatedCostPerServing, payload.currency)} / SERVING
            </Text>
          </View>
        </View>

        <Text style={styles.recipeTitle}>{recipe.title}</Text>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={14} color={SnitchTheme.cyan} />
            <Text style={styles.metaText}>{recipe.prepTimeMinutes}m</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="people-outline" size={14} color={SnitchTheme.cyan} />
            <Text style={styles.metaText}>{recipe.servings} servings</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="flame-outline" size={14} color={SnitchTheme.pink} />
            <Text style={styles.metaText}>{recipe.difficulty}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="wallet-outline" size={14} color={SnitchTheme.lime} />
            <Text style={styles.metaTextLime}>
              {formatMoney(recipe.totalEstimatedCost, payload.currency)} total
            </Text>
          </View>
        </View>

        <View style={styles.overlapBox}>
          <Text style={styles.sectionLabel}>OVERLAPPING DEALS USED</Text>
          <View style={styles.overlapChips}>
            {recipe.overlappingDealItems.map((dealName) => (
              <View key={dealName} style={styles.overlapChip}>
                <Ionicons name="checkmark-circle" size={13} color={SnitchTheme.lime} />
                <Text style={styles.overlapChipText}>{dealName}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.sectionLabel}>INGREDIENTS</Text>
        <View style={styles.ingredientsList}>
          {recipe.ingredients.map((ing, idx) => (
            <View key={`${recipe.id}-ing-${idx}`} style={styles.ingredientRow}>
              <View style={styles.ingredientLeft}>
                <View style={[styles.dot, ing.onSale ? styles.dotSale : styles.dotRegular]} />
                <View style={styles.ingredientTextWrap}>
                  <Text style={styles.ingredientName}>{ing.name}</Text>
                  <Text style={styles.ingredientAmount}>{ing.amount}</Text>
                </View>
              </View>
              {ing.onSale ? (
                <View style={styles.onSaleTag}>
                  <Text style={styles.onSaleTagText}>
                    DEAL{ing.supermarket ? ` · ${ing.supermarket.toUpperCase()}` : ''}
                  </Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <Pressable onPress={() => toggleSteps(recipe.id)} style={styles.stepsToggle}>
          <Text style={styles.sectionLabel}>STEPS ({recipe.steps.length})</Text>
          <Ionicons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={SnitchTheme.lime}
          />
        </Pressable>

        {isExpanded ? (
          <View style={styles.stepsList}>
            {recipe.steps.map((step, sIdx) => (
              <View key={`${recipe.id}-step-${sIdx}`} style={styles.stepRow}>
                <View style={styles.stepNumberCircle}>
                  <Text style={styles.stepNumberText}>{sIdx + 1}</Text>
                </View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.tipBox, STICKER_CARD]}>
          <Ionicons name="bulb" size={16} color={SnitchTheme.textDark} />
          <Text style={styles.tipText}>{recipe.studentTip}</Text>
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadRecipes(true)}
          tintColor={SnitchTheme.lime}
        />
      }>
      <View style={[styles.bannerCard, STICKER_CARD]}>
        <Text style={styles.bannerTitle}>3 BUDGET RECIPES · ZERO WASTE</Text>
        <Text style={styles.bannerSubtitle}>
          Built for {payload.location.city} using overlapping discounted packs so you spend less and waste nothing.
        </Text>
        <View style={styles.bannerStats}>
          <View style={styles.bannerStat}>
            <Text style={styles.bannerStatValue}>
              {formatMoney(mealStats.totalCost, payload.currency)}
            </Text>
            <Text style={styles.bannerStatLabel}>ALL 3 MEALS</Text>
          </View>
          <View style={styles.bannerStat}>
            <Text style={styles.bannerStatValue}>{mealStats.totalServings}</Text>
            <Text style={styles.bannerStatLabel}>SERVINGS</Text>
          </View>
          <View style={styles.bannerStat}>
            <Text style={styles.bannerStatValue}>
              {formatMoney(mealStats.avgPerServing, payload.currency)}
            </Text>
            <Text style={styles.bannerStatLabel}>AVG / SERVING</Text>
          </View>
        </View>
      </View>

      {payload.recipes.map((recipe, index) => renderRecipeCard(recipe, index))}
    </ScrollView>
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
  bannerCard: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  bannerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.textDark,
    marginBottom: 4,
  },
  bannerSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 14,
  },
  bannerStats: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.bg,
    borderRadius: 12,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: SnitchTheme.hardBorder,
  },
  bannerStat: {
    flex: 1,
    alignItems: 'center',
  },
  bannerStatValue: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  bannerStatLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.muted,
    marginTop: 2,
  },
  recipeCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  recipeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  recipeNumberBadge: {
    backgroundColor: SnitchTheme.yellow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  recipeNumberText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.textDark,
  },
  costBadge: {
    backgroundColor: SnitchTheme.lime,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  costBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.textDark,
  },
  recipeTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 14,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: SnitchTheme.muted,
    fontWeight: '700',
  },
  metaTextLime: {
    fontSize: 12,
    color: SnitchTheme.lime,
    fontWeight: '900',
  },
  overlapBox: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: SnitchTheme.border,
    padding: 12,
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.muted,
    marginBottom: 8,
  },
  overlapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  overlapChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SnitchTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: SnitchTheme.lime,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  overlapChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.text,
  },
  ingredientsList: {
    gap: 8,
    marginBottom: 14,
  },
  ingredientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  ingredientLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotSale: {
    backgroundColor: SnitchTheme.lime,
  },
  dotRegular: {
    backgroundColor: SnitchTheme.dim,
  },
  ingredientTextWrap: {
    flex: 1,
  },
  ingredientName: {
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.text,
  },
  ingredientAmount: {
    fontSize: 12,
    color: SnitchTheme.muted,
  },
  onSaleTag: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: SnitchTheme.lime,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  onSaleTagText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  stepsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 2,
    borderTopColor: SnitchTheme.border,
  },
  stepsList: {
    gap: 10,
    marginTop: 4,
    marginBottom: 12,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  stepNumberCircle: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: SnitchTheme.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.textDark,
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.text,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: SnitchTheme.textDark,
    fontWeight: '800',
  },
});
