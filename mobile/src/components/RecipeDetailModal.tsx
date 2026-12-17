import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMoney } from '@/config';
import { storesMatch } from '@/services/flyers';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Deal, Recipe, RecipeIngredient } from '@/types';

interface RecipeDetailModalProps {
  recipe: Recipe | null;
  currency: string;
  deals?: Deal[];
  isLoved?: boolean;
  onToggleLove?: (recipe: Recipe) => void;
  onInspectDeal?: (deal: Deal) => void;
  onClose: () => void;
  backLabel?: string;
}

function findMatchingDeal(ing: RecipeIngredient, deals: Deal[]): Deal | null {
  if (!ing.onSale || deals.length === 0) return null;
  const ingLower = ing.name.toLowerCase();
  const ingWords = ingLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  let best: Deal | null = null;
  let bestScore = 0;

  for (const deal of deals) {
    const storeMatches = ing.supermarket ? storesMatch(deal.supermarket, ing.supermarket) : true;
    const itemLower = deal.item.toLowerCase();
    let score = 0;
    if (itemLower === ingLower) score += 100;
    else if (itemLower.includes(ingLower) || ingLower.includes(itemLower)) score += 60;
    else {
      for (const word of ingWords) {
        if (itemLower.includes(word)) score += 18;
      }
    }
    if (score > 0 && storeMatches) score += 25;
    if (score > bestScore) {
      bestScore = score;
      best = deal;
    }
  }
  return bestScore >= 18 ? best : null;
}

export function RecipeDetailModal({
  recipe,
  currency,
  deals = [],
  isLoved,
  onToggleLove,
  onInspectDeal,
  onClose,
  backLabel = 'Back to recipes',
}: RecipeDetailModalProps) {
  const insets = useSafeAreaInsets();

  const { saleIngredients, regularIngredients, storesUsed } = useMemo(() => {
    if (!recipe) {
      return { saleIngredients: [], regularIngredients: [], storesUsed: [] as string[] };
    }
    const sale = recipe.ingredients.filter((i) => i.onSale);
    const regular = recipe.ingredients.filter((i) => !i.onSale);
    const stores =
      recipe.supermarketsUsed && recipe.supermarketsUsed.length > 0
        ? recipe.supermarketsUsed
        : Array.from(new Set(sale.map((i) => i.supermarket).filter((s): s is string => Boolean(s))));
    return { saleIngredients: sale, regularIngredients: regular, storesUsed: stores };
  }, [recipe]);

  if (!recipe) return null;

  const isCustom = recipe.id.startsWith('custom-');
  const singleStoreLabel =
    storesUsed.length === 1
      ? `1-STOP · ${storesUsed[0].toUpperCase()}`
      : storesUsed.length > 1
        ? storesUsed.slice(0, 2).join(' + ').toUpperCase()
        : 'SMART PICK';

  return (
    <Modal
      visible={Boolean(recipe)}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              paddingTop: Math.max(insets.top, 16) + 8,
              paddingBottom: Math.max(insets.bottom, 20) + 12,
            },
          ]}>
          <View style={styles.topRow}>
            <View style={styles.badgesRow}>
              <View
                style={[
                  styles.pillBadge,
                  STICKER_SM,
                  {
                    backgroundColor: isCustom
                      ? SnitchTheme.pink
                      : saleIngredients.length === 0
                        ? SnitchTheme.lavender
                        : storesUsed.length <= 1
                          ? SnitchTheme.lime
                          : SnitchTheme.lavender,
                  },
                ]}>
                <Text
                  style={[
                    styles.pillBadgeText,
                    { color: isCustom ? '#FFFFFF' : SnitchTheme.ink },
                  ]}>
                  {isCustom ? 'CUSTOM' : saleIngredients.length === 0 ? 'FRESH BONUS' : singleStoreLabel}
                </Text>
              </View>

              <View style={[styles.pillBadge, STICKER_SM, { backgroundColor: SnitchTheme.yellow }]}>
                <Text style={styles.pillBadgeText}>
                  {saleIngredients.length === 0
                    ? '0 DEALS'
                    : `${saleIngredients.length} ${saleIngredients.length === 1 ? 'DEAL' : 'DEALS'} USED`}
                </Text>
              </View>
            </View>

            <View style={styles.topActions}>
              {onToggleLove ? (
                <Pressable
                  onPress={() => onToggleLove(recipe)}
                  style={[
                    styles.iconBtn,
                    STICKER_SM,
                    isLoved && { backgroundColor: SnitchTheme.pink },
                  ]}
                  hitSlop={8}>
                  <Ionicons
                    name={isLoved ? 'heart' : 'heart-outline'}
                    size={19}
                    color={isLoved ? '#FFFFFF' : SnitchTheme.ink}
                  />
                </Pressable>
              ) : null}
              <Pressable onPress={onClose} style={[styles.iconBtn, STICKER_SM]} hitSlop={8}>
                <Ionicons name="close" size={20} color={SnitchTheme.ink} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {recipe.isWildcard && recipe.wildcardStyle ? (
              <View style={[styles.wildcardBanner, STICKER_SM]}>
                <Ionicons name="sparkles" size={16} color={SnitchTheme.ink} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.wildcardTitle}>
                    TRY SOMETHING NEW · {recipe.wildcardStyle.toUpperCase()}
                  </Text>
                  {recipe.wildcardHighlight ? (
                    <Text style={styles.wildcardSub}>{recipe.wildcardHighlight}</Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            <Text style={styles.title}>{recipe.title}</Text>

            <View style={[styles.summaryStrip, STICKER_CARD]}>
              <View style={styles.summaryCell}>
                <Text style={styles.summaryVal}>
                  {formatMoney(recipe.estimatedCostPerServing, currency)}
                </Text>
                <Text style={styles.summaryLbl}>PER SERV</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCell}>
                <Text style={styles.summaryVal}>
                  {formatMoney(recipe.totalEstimatedCost, currency)}
                </Text>
                <Text style={styles.summaryLbl}>TOTAL</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCell}>
                <Text style={styles.summaryVal}>{recipe.prepTimeMinutes}m</Text>
                <Text style={styles.summaryLbl}>{recipe.servings} SERVINGS</Text>
              </View>
            </View>

            {recipe.macros ? (
              <View style={[styles.macrosRow, STICKER_SM]}>
                <View style={styles.macroItem}>
                  <Text style={styles.macroVal}>{recipe.macros.caloriesPerServing}</Text>
                  <Text style={styles.macroLbl}>KCAL</Text>
                </View>
                <View style={styles.macroItem}>
                  <Text style={[styles.macroVal, { color: SnitchTheme.ink }]}>
                    {recipe.macros.proteinG}g
                  </Text>
                  <Text style={styles.macroLbl}>PROTEIN</Text>
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroVal}>{recipe.macros.carbsG}g</Text>
                  <Text style={styles.macroLbl}>CARBS</Text>
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroVal}>{recipe.macros.fatG}g</Text>
                  <Text style={styles.macroLbl}>FAT</Text>
                </View>
              </View>
            ) : null}

            {recipe.tags && recipe.tags.length > 0 ? (
              <View style={styles.tagsRow}>
                {recipe.tags.slice(0, 5).map((tag) => (
                  <View key={tag} style={[styles.tagChip, STICKER_SM]}>
                    <Text style={styles.tagChipText}>{tag}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {saleIngredients.length > 0 ? (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeading}>DISCOUNTED DEALS USED</Text>
                  <View style={[styles.saleCountPill, STICKER_SM]}>
                    <Text style={styles.saleCountText}>{saleIngredients.length} ON SALE</Text>
                  </View>
                </View>

                <View style={styles.dealsUsedList}>
                  {saleIngredients.map((ing, idx) => {
                    const matched = findMatchingDeal(ing, deals);
                    const storeName = ing.supermarket || matched?.supermarket || 'Supermarket';
                    const storeStyle = getStoreStickerStyle(storeName);
                    const pct =
                      typeof ing.discountPercent === 'number' && ing.discountPercent > 0
                        ? ing.discountPercent
                        : matched?.discountPercent ?? 0;

                    const content = (
                      <View style={[styles.dealIngCard, STICKER_SM]}>
                        <View style={styles.dealIngTop}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.dealIngName}>{ing.name}</Text>
                            <Text style={styles.dealIngAmt}>
                              {ing.amount}
                              {matched
                                ? ` · ${formatMoney(matched.salePrice, currency)} (was ${formatMoney(matched.originalPrice, currency)})`
                                : ''}
                            </Text>
                          </View>

                          <View style={styles.saleBadgeGroup}>
                            {pct > 0 ? (
                              <View style={styles.discountPctPill}>
                                <Text style={styles.discountPctPillText}>-{pct}%</Text>
                              </View>
                            ) : null}
                            <View
                              style={[
                                styles.storePill,
                                { backgroundColor: storeStyle.bg },
                              ]}>
                              <Text style={[styles.storePillText, { color: storeStyle.text }]}>
                                {storeName.toUpperCase()}
                              </Text>
                            </View>
                          </View>
                        </View>

                        {matched && onInspectDeal ? (
                          <View style={styles.inspectDealRow}>
                            <Text style={styles.inspectDealHint}>
                              Tap to view full product specs & flyer
                            </Text>
                            <Ionicons name="arrow-forward" size={13} color={SnitchTheme.ink} />
                          </View>
                        ) : null}
                      </View>
                    );

                    return matched && onInspectDeal ? (
                      <Pressable key={`sale-${idx}`} onPress={() => onInspectDeal(matched)}>
                        {content}
                      </Pressable>
                    ) : (
                      <View key={`sale-${idx}`}>{content}</View>
                    );
                  })}
                </View>
              </>
            ) : null}

            {regularIngredients.length > 0 ? (
              <>
                <Text style={styles.sectionHeading}>PANTRY & REGULAR INGREDIENTS</Text>
                <View style={[styles.pantryBox, STICKER_SM]}>
                  {regularIngredients.map((ing, idx) => (
                    <View
                      key={`reg-${idx}`}
                      style={[
                        styles.pantryRow,
                        idx < regularIngredients.length - 1 && styles.pantryRowBorder,
                      ]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pantryName}>{ing.name}</Text>
                        <Text style={styles.pantryAmt}>{ing.amount}</Text>
                      </View>
                      <View style={styles.regularPill}>
                        <Text style={styles.regularPillText}>Regular</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {recipe.studentTip ? (
              <View style={[styles.tipBox, STICKER_SM]}>
                <Ionicons name="bulb-outline" size={18} color={SnitchTheme.ink} />
                <Text style={styles.tipText}>{recipe.studentTip}</Text>
              </View>
            ) : null}

            <Text style={styles.sectionHeading}>COOKING STEPS</Text>
            <View style={styles.stepsList}>
              {recipe.steps.map((step, sIdx) => (
                <View key={`step-${sIdx}`} style={[styles.stepCard, STICKER_SM]}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>{sIdx + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <Pressable onPress={onClose} style={[styles.backPill, STICKER_CARD]}>
            <Ionicons name="arrow-back" size={18} color={SnitchTheme.ink} />
            <Text style={styles.backPillText}>{backLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 9, 36, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    paddingHorizontal: 18,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  pillBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 18,
  },
  wildcardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  wildcardTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  wildcardSub: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.ink,
    marginTop: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.ink,
    letterSpacing: -0.4,
    marginBottom: 12,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
  },
  summaryVal: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  summaryLbl: {
    fontSize: 9.5,
    fontWeight: '800',
    color: SnitchTheme.muted,
    letterSpacing: 0.6,
    marginTop: 2,
  },
  summaryDivider: {
    width: 2,
    height: 28,
    backgroundColor: SnitchTheme.ink,
    opacity: 0.14,
  },
  macrosRow: {
    flexDirection: 'row',
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  macroItem: {
    flex: 1,
    alignItems: 'center',
  },
  macroVal: {
    fontSize: 14.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  macroLbl: {
    fontSize: 9.5,
    fontWeight: '800',
    color: SnitchTheme.ink,
    opacity: 0.72,
    marginTop: 1,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  tagChip: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.muted,
    marginTop: 14,
    marginBottom: 8,
  },
  saleCountPill: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  saleCountText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  dealsUsedList: {
    gap: 8,
  },
  dealIngCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  dealIngTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dealIngName: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  dealIngAmt: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginTop: 2,
  },
  saleBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  discountPctPill: {
    backgroundColor: SnitchTheme.pink,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  discountPctPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  storePill: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  storePillText: {
    fontSize: 10,
    fontWeight: '900',
  },
  inspectDealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: SnitchTheme.softBorder,
    paddingTop: 6,
  },
  inspectDealHint: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  pantryBox: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pantryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: 8,
  },
  pantryRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: SnitchTheme.softBorder,
  },
  pantryName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  pantryAmt: {
    fontSize: 11.5,
    fontWeight: '600',
    color: SnitchTheme.muted,
    marginTop: 1,
  },
  regularPill: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  regularPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.muted,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  tipText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '800',
    color: SnitchTheme.ink,
    lineHeight: 17,
  },
  stepsList: {
    gap: 8,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 16,
    padding: 12,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  stepText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: SnitchTheme.ink,
    lineHeight: 19,
  },
  backPill: {
    marginTop: 10,
    height: 52,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  backPillText: {
    fontSize: 15.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
