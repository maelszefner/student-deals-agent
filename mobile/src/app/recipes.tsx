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
import { DealDetailModal } from '@/components/DealDetailModal';
import { RecipeDetailModal } from '@/components/RecipeDetailModal';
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
  buildUserPreferencesPayload,
  EMPTY_SWIPE_SIGNALS,
  enrichRecipe,
  getSwipeSignals,
  recordRecipeSwipe,
  undoRecipeSwipe,
} from '@/services/mealEngine';
import { fetchFlyersAndDeals } from '@/services/flyers';
import { DEFAULT_USER_PROFILE, getUserProfile, saveUserProfile } from '@/services/profile';
import { getFavoriteDeals, toggleFavoriteDeal } from '@/services/savedDeals';
import {
  fetchConfig,
  getSavedGitHubToken,
  saveUserPreferencesSnapshot,
} from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Deal, DealsPayload, Recipe, SwipeSignals, UserProfile } from '@/types';

interface AggregatedGroceryItem {
  key: string;
  name: string;
  amounts: string[];
  supermarket: string | null;
  onSale: boolean;
  discountPercent?: number | null;
}

export default function RecipesScreen() {
  const insets = useSafeAreaInsets();
  const { handleScroll, showTabBar } = useTabBarVisibility();
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [lovedRecipes, setLovedRecipes] = useState<Recipe[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [signals, setSignals] = useState<SwipeSignals>(EMPTY_SWIPE_SIGNALS);
  const signalsRef = useRef<SwipeSignals>(EMPTY_SWIPE_SIGNALS);
  const seenTitlesRef = useRef<Set<string>>(new Set());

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
  const [cookbookSubTab, setCookbookSubTab] = useState<'cookbook' | 'grocery'>('cookbook');
  const [checkedGrocery, setCheckedGrocery] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [inspectingCookbookRecipe, setInspectingCookbookRecipe] = useState<Recipe | null>(null);
  const [inspectingDeal, setInspectingDeal] = useState<Deal | null>(null);
  const [favoriteDeals, setFavoriteDeals] = useState<Deal[]>([]);

  const loadRecipes = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const [cfg, savedCustom, savedLoved, userProf, swipeSig, favDeals] = await Promise.all([
        fetchConfig(),
        getSavedCustomRecipes(),
        getLovedRecipes(),
        getUserProfile(),
        getSwipeSignals(),
        getFavoriteDeals(),
      ]);
      setFavoriteDeals(favDeals);
      const flyersRes = await fetchFlyersAndDeals(cfg, {
        forceRefresh: isRefresh,
        includeAlcohol: userProf.alcoholOffersUnlocked,
      });

      const resolvedPayload: DealsPayload = {
        generatedAt: flyersRes.generatedAt,
        location: { city: cfg.city, postalCode: cfg.postalCode },
        currency: cfg.currency || flyersRes.currency,
        summary: `Using ${flyersRes.deals.length} deals across ${flyersRes.flyers.length} flyers.`,
        deals: flyersRes.deals,
        recipes: flyersRes.recipes,
      };
      setPayload(resolvedPayload);
      setCustomRecipes(savedCustom);
      setLovedRecipes(savedLoved);
      setProfile(userProf);
      setSignals(swipeSig);
      signalsRef.current = swipeSig;

      const initialDeck = buildPersonalizedMealDeck(
        resolvedPayload.deals,
        resolvedPayload.recipes,
        savedCustom,
        userProf.foodLikes,
        userProf.goals,
        swipeSig,
        0
      );
      seenTitlesRef.current = new Set(initialDeck.map((r) => r.title.toLowerCase()));
      setActiveDeck(initialDeck);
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

  const syncPrefsSnapshot = useCallback(
    async (foodLikes: string[], goals: string[], nextSignals: SwipeSignals) => {
      const prefs = buildUserPreferencesPayload(foodLikes, goals, nextSignals);
      const token = await getSavedGitHubToken();
      await saveUserPreferencesSnapshot(prefs, token);
    },
    []
  );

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
    const { signals: nextSignals, unlockedStyle } = await recordRecipeSwipe(recipe, 'right');
    signalsRef.current = nextSignals;
    setSignals(nextSignals);

    if (!lovedIds.has(recipe.id)) {
      const updated = [recipe, ...lovedRecipes];
      setLovedRecipes(updated);
      await saveLovedRecipes(updated);
    }

    let updatedFoodLikes = profile.foodLikes;
    if (unlockedStyle && !profile.foodLikes.includes(unlockedStyle)) {
      updatedFoodLikes = [...profile.foodLikes, unlockedStyle];
      const nextProf: UserProfile = { ...profile, foodLikes: updatedFoodLikes };
      setProfile(nextProf);
      await saveUserProfile(nextProf);
      setStatusNote(`Unlocked "${unlockedStyle}" in your taste profile!`);
    }

    void syncPrefsSnapshot(updatedFoodLikes, profile.goals, nextSignals);
  };

  const handleSwipeLeft = async (recipe: Recipe) => {
    const { signals: nextSignals } = await recordRecipeSwipe(recipe, 'left');
    signalsRef.current = nextSignals;
    setSignals(nextSignals);
    void syncPrefsSnapshot(profile.foodLikes, profile.goals, nextSignals);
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
    void syncPrefsSnapshot(profile.foodLikes, profile.goals, nextSignals);
  };

  const handleLoadMoreBatch = () => {
    const nextBatch = batchNumber + 1;
    setBatchNumber(nextBatch);
    setStatusNote(null);

    if (seenTitlesRef.current.size >= 48) {
      seenTitlesRef.current.clear();
    }

    const nextDeck = buildPersonalizedMealDeck(
      payload.deals,
      payload.recipes,
      customRecipes,
      profile.foodLikes,
      profile.goals,
      signalsRef.current,
      nextBatch,
      seenTitlesRef.current
    );
    for (const r of nextDeck) {
      seenTitlesRef.current.add(r.title.toLowerCase());
    }
    setActiveDeck(nextDeck);
  };

  const handleRemoveLoved = async (id: string) => {
    const updated = lovedRecipes.filter((r) => r.id !== id);
    setLovedRecipes(updated);
    await saveLovedRecipes(updated);
  };

  const groceryGroups = useMemo(() => {
    const map = new Map<string, AggregatedGroceryItem>();

    for (const recipe of lovedRecipes) {
      for (const ing of recipe.ingredients) {
        const cleanName = ing.name.trim();
        const store = ing.onSale && ing.supermarket ? ing.supermarket.trim() : null;
        const key = `${store ?? 'pantry'}::${cleanName.toLowerCase()}`;
        const existing = map.get(key);
        if (existing) {
          if (!existing.amounts.includes(ing.amount)) {
            existing.amounts.push(ing.amount);
          }
        } else {
          map.set(key, {
            key,
            name: cleanName,
            amounts: [ing.amount],
            supermarket: store,
            onSale: Boolean(ing.onSale),
            discountPercent: ing.discountPercent ?? null,
          });
        }
      }
    }

    const byStore: Record<string, AggregatedGroceryItem[]> = {};
    const pantry: AggregatedGroceryItem[] = [];

    for (const item of map.values()) {
      if (item.onSale && item.supermarket) {
        if (!byStore[item.supermarket]) byStore[item.supermarket] = [];
        byStore[item.supermarket].push(item);
      } else {
        pantry.push(item);
      }
    }

    return {
      storeEntries: Object.entries(byStore).sort((a, b) => b[1].length - a[1].length),
      pantry,
      totalCount: map.size,
    };
  }, [lovedRecipes]);

  const toggleGroceryCheck = (key: string) => {
    setCheckedGrocery((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderLovedCard = (recipe: Recipe) => {
    const macros = recipe.macros;
    const saleItems = recipe.ingredients.filter((i) => i.onSale);
    const dealCount = saleItems.length;

    return (
      <Pressable
        key={recipe.id}
        onPress={() => setInspectingCookbookRecipe(recipe)}
        style={({ pressed }) => [
          styles.lovedCard,
          STICKER_CARD,
          pressed && { opacity: 0.92 },
        ]}>
        <View style={styles.lovedHeaderRow}>
          <View style={styles.lovedBadgesRow}>
            <View style={[styles.costBadge, STICKER_SM]}>
              <Text style={styles.costBadgeText}>
                {formatMoney(recipe.estimatedCostPerServing, payload.currency)} / serv
              </Text>
            </View>
            <View style={[styles.dealsBadge, STICKER_SM]}>
              <Text style={styles.costBadgeText}>
                {dealCount === 0
                  ? 'Fresh bonus'
                  : `${dealCount} ${dealCount === 1 ? 'deal' : 'deals'}`}
              </Text>
            </View>
            {recipe.isWildcard && recipe.wildcardStyle ? (
              <View style={[styles.wildcardMiniPill, STICKER_SM]}>
                <Text style={styles.wildcardMiniText}>✨ {recipe.wildcardStyle}</Text>
              </View>
            ) : null}
          </View>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void handleRemoveLoved(recipe.id);
            }}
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

        {saleItems.length > 0 ? (
          <View style={styles.cookbookDealsPreview}>
            {saleItems.slice(0, 3).map((ing, idx) => {
              const stStyle = ing.supermarket ? getStoreStickerStyle(ing.supermarket) : null;
              return (
                <View key={`${recipe.id}-deal-${idx}`} style={styles.cookbookDealChip}>
                  <Text style={styles.cookbookDealChipText} numberOfLines={1}>
                    {ing.name}
                  </Text>
                  {typeof ing.discountPercent === 'number' && ing.discountPercent > 0 ? (
                    <View style={styles.cookbookPctPill}>
                      <Text style={styles.cookbookPctText}>-{ing.discountPercent}%</Text>
                    </View>
                  ) : null}
                  {ing.supermarket && stStyle ? (
                    <View style={[styles.cookbookStorePill, { backgroundColor: stStyle.bg }]}>
                      <Text style={[styles.cookbookStoreText, { color: stStyle.text }]}>
                        {ing.supermarket.toUpperCase()}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.stepsToggle}>
          <Text style={styles.sectionLabel}>View deals, macros & steps ({recipe.steps.length})</Text>
          <Ionicons name="arrow-forward" size={16} color={SnitchTheme.ink} />
        </View>
      </Pressable>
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
            deals={payload.deals}
            currency={payload.currency}
            lovedIds={lovedIds}
            signals={signals}
            onSwipeRight={(r) => void handleSwipeRight(r)}
            onSwipeLeft={(r) => void handleSwipeLeft(r)}
            onUndoLast={(r, dir) => void handleUndoLast(r, dir)}
            onLoadMore={handleLoadMoreBatch}
            onOpenGenerator={() => setShowGenerator(true)}
            onInspectDeal={(deal) => setInspectingDeal(deal)}
          />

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
              <Text style={styles.dockBtnText}>Cookbook ({lovedRecipes.length})</Text>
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

          <View style={styles.subTabsRow}>
            <Pressable
              onPress={() => setCookbookSubTab('cookbook')}
              style={[
                styles.subTabPill,
                STICKER_SM,
                cookbookSubTab === 'cookbook' && styles.subTabPillActive,
              ]}>
              <Ionicons name="book-outline" size={15} color={SnitchTheme.ink} />
              <Text style={styles.subTabText}>Cookbook ({lovedRecipes.length})</Text>
            </Pressable>

            <Pressable
              onPress={() => setCookbookSubTab('grocery')}
              style={[
                styles.subTabPill,
                STICKER_SM,
                cookbookSubTab === 'grocery' && styles.subTabPillActive,
              ]}>
              <Ionicons name="cart-outline" size={15} color={SnitchTheme.ink} />
              <Text style={styles.subTabText}>Grocery List ({groceryGroups.totalCount})</Text>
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
            {lovedRecipes.length === 0 ? (
              <View style={[styles.emptyLovedBox, STICKER_CARD]}>
                <Ionicons name="heart-outline" size={40} color={SnitchTheme.pink} />
                <Text style={styles.emptyLovedTitle}>Your Cookbook is empty</Text>
                <Text style={styles.emptyLovedSub}>
                  Swipe right on recipes you love to save them here and auto-build your supermarket grocery list.
                </Text>
                <Pressable
                  onPress={() => setViewMode('swipe')}
                  style={[styles.backToDeckBtn, STICKER_CARD]}>
                  <Text style={styles.backToDeckText}>Start swiping</Text>
                </Pressable>
              </View>
            ) : cookbookSubTab === 'cookbook' ? (
              lovedRecipes.map(renderLovedCard)
            ) : (
              <View style={styles.groceryWrap}>
                {groceryGroups.storeEntries.map(([store, items]) => (
                  <View key={store} style={[styles.groceryCard, STICKER_CARD]}>
                    <View style={styles.groceryHeader}>
                      <View style={[styles.storeHeaderBadge, STICKER_SM]}>
                        <Text style={styles.storeHeaderBadgeText}>{store.toUpperCase()}</Text>
                      </View>
                      <Text style={styles.groceryCount}>{items.length} discounted</Text>
                    </View>

                    {items.map((item) => {
                      const checked = Boolean(checkedGrocery[item.key]);
                      return (
                        <Pressable
                          key={item.key}
                          onPress={() => toggleGroceryCheck(item.key)}
                          style={styles.groceryRow}>
                          <Ionicons
                            name={checked ? 'checkbox' : 'square-outline'}
                            size={20}
                            color={checked ? SnitchTheme.muted : SnitchTheme.ink}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.groceryName, checked && styles.groceryChecked]}>
                              {item.name}
                              {typeof item.discountPercent === 'number' && item.discountPercent > 0
                                ? ` (-${item.discountPercent}%)`
                                : ''}
                            </Text>
                            <Text style={styles.groceryAmt}>{item.amounts.join(' + ')}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}

                {groceryGroups.pantry.length > 0 ? (
                  <View style={[styles.groceryCard, STICKER_CARD]}>
                    <View style={styles.groceryHeader}>
                      <View style={[styles.storeHeaderBadge, STICKER_SM, { backgroundColor: SnitchTheme.lavender }]}>
                        <Text style={styles.storeHeaderBadgeText}>PANTRY STAPLES</Text>
                      </View>
                      <Text style={styles.groceryCount}>{groceryGroups.pantry.length} items</Text>
                    </View>

                    {groceryGroups.pantry.map((item) => {
                      const checked = Boolean(checkedGrocery[item.key]);
                      return (
                        <Pressable
                          key={item.key}
                          onPress={() => toggleGroceryCheck(item.key)}
                          style={styles.groceryRow}>
                          <Ionicons
                            name={checked ? 'checkbox' : 'square-outline'}
                            size={20}
                            color={checked ? SnitchTheme.muted : SnitchTheme.ink}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.groceryName, checked && styles.groceryChecked]}>
                              {item.name}
                              {typeof item.discountPercent === 'number' && item.discountPercent > 0
                                ? ` (-${item.discountPercent}%)`
                                : ''}
                            </Text>
                            <Text style={styles.groceryAmt}>{item.amounts.join(' + ')}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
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

      <RecipeDetailModal
        recipe={inspectingCookbookRecipe}
        currency={payload.currency}
        deals={payload.deals}
        isLoved={Boolean(
          inspectingCookbookRecipe && lovedIds.has(inspectingCookbookRecipe.id)
        )}
        onToggleLove={(r) => {
          void handleRemoveLoved(r.id);
          setInspectingCookbookRecipe(null);
        }}
        onInspectDeal={(deal) => {
          setInspectingCookbookRecipe(null);
          setInspectingDeal(deal);
        }}
        onClose={() => setInspectingCookbookRecipe(null)}
        backLabel="Back to Cookbook"
      />

      <DealDetailModal
        deal={inspectingDeal}
        currency={payload.currency}
        isSaved={Boolean(
          inspectingDeal && favoriteDeals.some((d) => d.id === inspectingDeal.id)
        )}
        onToggleSave={(deal) => {
          void toggleFavoriteDeal(deal).then(setFavoriteDeals);
        }}
        onClose={() => setInspectingDeal(null)}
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
    paddingBottom: 8,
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
  subTabsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  subTabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
  },
  subTabPillActive: {
    backgroundColor: SnitchTheme.lavender,
  },
  subTabText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
  lovedBadgesRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    flexWrap: 'wrap',
    flex: 1,
  },
  costBadge: {
    backgroundColor: SnitchTheme.lime,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dealsBadge: {
    backgroundColor: SnitchTheme.yellow,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  wildcardMiniPill: {
    backgroundColor: '#9B6BFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  wildcardMiniText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#FFFFFF',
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
  groceryWrap: {
    gap: 12,
  },
  groceryCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    gap: 10,
  },
  groceryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  storeHeaderBadge: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  storeHeaderBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  groceryCount: {
    fontSize: 11.5,
    fontWeight: '800',
    color: SnitchTheme.muted,
  },
  groceryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  groceryName: {
    fontSize: 14,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  groceryChecked: {
    textDecorationLine: 'line-through',
    color: SnitchTheme.muted,
  },
  groceryAmt: {
    fontSize: 11.5,
    fontWeight: '600',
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
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  backToDeckText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  cookbookDealsPreview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  cookbookDealChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  cookbookDealChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.ink,
    flexShrink: 1,
  },
  cookbookPctPill: {
    backgroundColor: SnitchTheme.pink,
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  cookbookPctText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  cookbookStorePill: {
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  cookbookStoreText: {
    fontSize: 9,
    fontWeight: '900',
  },
});
