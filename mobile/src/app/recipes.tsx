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
      <View key={recipe.id} style={styles.recipeCard}>
        <View style={styles.recipeHeaderRow}>
          <View style={styles.recipeNumberBadge}>
            <Text style={styles.recipeNumberText}>Meal #{index + 1}</Text>
          </View>
          <View style={styles.costBadge}>
            <Text style={styles.costBadgeText}>
              {formatMoney(recipe.estimatedCostPerServing, payload.currency)} / serving
            </Text>
          </View>
        </View>

        <Text style={styles.recipeTitle}>{recipe.title}</Text>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={14} color="#64748B" />
            <Text style={styles.metaText}>{recipe.prepTimeMinutes} min</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="people-outline" size={14} color="#64748B" />
            <Text style={styles.metaText}>{recipe.servings} servings</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="flame-outline" size={14} color="#64748B" />
            <Text style={styles.metaText}>{recipe.difficulty}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="wallet-outline" size={14} color="#059669" />
            <Text style={styles.metaTextGreen}>
              {formatMoney(recipe.totalEstimatedCost, payload.currency)} total
            </Text>
          </View>
        </View>

        <View style={styles.overlapBox}>
          <Text style={styles.sectionLabel}>Overlapping Deals Used</Text>
          <View style={styles.overlapChips}>
            {recipe.overlappingDealItems.map((dealName) => (
              <View key={dealName} style={styles.overlapChip}>
                <Ionicons name="checkmark-circle" size={13} color="#059669" />
                <Text style={styles.overlapChipText}>{dealName}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.sectionLabel}>Ingredients</Text>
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
                    ON SALE{ing.supermarket ? ` · ${ing.supermarket}` : ''}
                  </Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <Pressable onPress={() => toggleSteps(recipe.id)} style={styles.stepsToggle}>
          <Text style={styles.sectionLabel}>Preparation Steps ({recipe.steps.length})</Text>
          <Ionicons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color="#475569"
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

        <View style={styles.tipBox}>
          <Ionicons name="bulb-outline" size={16} color="#B45309" />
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
        <RefreshControl refreshing={refreshing} onRefresh={() => loadRecipes(true)} tintColor="#059669" />
      }>
      <View style={styles.bannerCard}>
        <Text style={styles.bannerTitle}>3 Budget Recipes · Shared Deals</Text>
        <Text style={styles.bannerSubtitle}>
          Built for {payload.location.city} using overlapping weekly supermarket discounts so you buy fewer packs and waste less.
        </Text>
        <View style={styles.bannerStats}>
          <View style={styles.bannerStat}>
            <Text style={styles.bannerStatValue}>
              {formatMoney(mealStats.totalCost, payload.currency)}
            </Text>
            <Text style={styles.bannerStatLabel}>All 3 Meals</Text>
          </View>
          <View style={styles.bannerStat}>
            <Text style={styles.bannerStatValue}>{mealStats.totalServings}</Text>
            <Text style={styles.bannerStatLabel}>Total Servings</Text>
          </View>
          <View style={styles.bannerStat}>
            <Text style={styles.bannerStatValue}>
              {formatMoney(mealStats.avgPerServing, payload.currency)}
            </Text>
            <Text style={styles.bannerStatLabel}>Avg / Serving</Text>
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
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  bannerCard: {
    backgroundColor: '#059669',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  bannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  bannerSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: '#D1FAE5',
    marginBottom: 14,
  },
  bannerStats: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 12,
    paddingVertical: 10,
  },
  bannerStat: {
    flex: 1,
    alignItems: 'center',
  },
  bannerStatValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bannerStatLabel: {
    fontSize: 11,
    color: '#ECFDF5',
    marginTop: 2,
  },
  recipeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recipeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recipeNumberBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  recipeNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  costBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  costBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  recipeTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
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
    color: '#475569',
    fontWeight: '600',
  },
  metaTextGreen: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '700',
  },
  overlapBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  overlapChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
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
    backgroundColor: '#059669',
  },
  dotRegular: {
    backgroundColor: '#CBD5E1',
  },
  ingredientTextWrap: {
    flex: 1,
  },
  ingredientName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  ingredientAmount: {
    fontSize: 12,
    color: '#64748B',
  },
  onSaleTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  onSaleTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
  },
  stepsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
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
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: '#334155',
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#92400E',
    fontWeight: '500',
  },
});
