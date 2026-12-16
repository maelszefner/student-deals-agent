import { Ionicons } from '@expo/vector-icons';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMoney } from '@/config';
import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Recipe, SwipeSignals } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.23;

interface RecipeSwipeDeckProps {
  recipes: Recipe[];
  currency: string;
  lovedIds: Set<string>;
  signals: SwipeSignals;
  onSwipeRight: (recipe: Recipe) => void;
  onSwipeLeft: (recipe: Recipe) => void;
  onUndoLast: (recipe: Recipe, direction: 'left' | 'right') => void;
  onLoadMore: () => void;
  onOpenGenerator: () => void;
}

function MacroTile({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: number;
  unit: string;
  accent: string;
}) {
  return (
    <View style={[styles.macroTile, STICKER_SM, { backgroundColor: accent }]}>
      <Text style={styles.macroTileVal}>
        {value}
        {unit}
      </Text>
      <Text style={styles.macroTileLabel}>{label}</Text>
    </View>
  );
}

export function RecipeSwipeDeck({
  recipes,
  currency,
  lovedIds,
  signals,
  onSwipeRight,
  onSwipeLeft,
  onUndoLast,
  onLoadMore,
  onOpenGenerator,
}: RecipeSwipeDeckProps) {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [history, setHistory] = useState<Array<{ recipe: Recipe; dir: 'left' | 'right' }>>([]);
  const [inspectingRecipe, setInspectingRecipe] = useState<Recipe | null>(null);

  const position = useRef(new Animated.ValueXY()).current;
  const isAnimating = useRef(false);
  const pendingUndoOriginRef = useRef<number | null>(null);

  const deckSignature = recipes.map((r) => r.id).join('|');
  const prevSigRef = useRef(deckSignature);

  useLayoutEffect(() => {
    if (deckSignature !== prevSigRef.current) {
      prevSigRef.current = deckSignature;
      pendingUndoOriginRef.current = null;
      setCurrentIndex(0);
      setHistory([]);
    }

    if (pendingUndoOriginRef.current !== null) {
      const originX = pendingUndoOriginRef.current;
      pendingUndoOriginRef.current = null;
      isAnimating.current = true;
      position.setValue({ x: originX, y: 18 });
      Animated.spring(position, {
        toValue: { x: 0, y: 0 },
        friction: 7,
        tension: 65,
        useNativeDriver: true,
      }).start(() => {
        isAnimating.current = false;
      });
    } else {
      // Reset translation synchronously with index commit so there is zero 1-frame snap-back flash
      position.setValue({ x: 0, y: 0 });
      isAnimating.current = false;
    }
  }, [currentIndex, deckSignature, position]);

  const currentRecipe = recipes[currentIndex];
  const nextRecipe = recipes[currentIndex + 1];

  const completeSwipeRef = useRef<(dir: 'left' | 'right') => void>(() => {});
  completeSwipeRef.current = (dir: 'left' | 'right') => {
    if (!currentRecipe || isAnimating.current) return;
    isAnimating.current = true;
    const swiped = currentRecipe;
    const toX = dir === 'right' ? SCREEN_WIDTH * 1.35 : -SCREEN_WIDTH * 1.35;

    Animated.timing(position, {
      toValue: { x: toX, y: 18 },
      duration: 210,
      useNativeDriver: true,
    }).start(() => {
      setHistory((prev) => [...prev, { recipe: swiped, dir }]);
      setCurrentIndex((prev) => prev + 1);
      if (dir === 'right') {
        onSwipeRight(swiped);
      } else {
        onSwipeLeft(swiped);
      }
    });
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          !isAnimating.current && Math.abs(gesture.dx) > 8,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, gesture) => {
          position.setValue({ x: gesture.dx, y: gesture.dy * 0.25 });
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx > SWIPE_THRESHOLD || gesture.vx > 0.6) {
            completeSwipeRef.current('right');
          } else if (gesture.dx < -SWIPE_THRESHOLD || gesture.vx < -0.6) {
            completeSwipeRef.current('left');
          } else {
            Animated.spring(position, {
              toValue: { x: 0, y: 0 },
              friction: 6,
              tension: 80,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(position, {
            toValue: { x: 0, y: 0 },
            friction: 6,
            useNativeDriver: true,
          }).start();
        },
      }),
    [position]
  );

  const handleUndo = () => {
    if (isAnimating.current || history.length === 0 || currentIndex === 0) return;
    const last = history[history.length - 1];
    pendingUndoOriginRef.current =
      last.dir === 'right' ? SCREEN_WIDTH * 1.25 : -SCREEN_WIDTH * 1.25;
    setHistory((prev) => prev.slice(0, -1));
    setCurrentIndex((prev) => Math.max(0, prev - 1));
    onUndoLast(last.recipe, last.dir);
  };

  const rotate = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH * 0.7, 0, SCREEN_WIDTH * 0.7],
    outputRange: ['-10deg', '0deg', '10deg'],
    extrapolate: 'clamp',
  });

  const loveOpacity = position.x.interpolate({
    inputRange: [18, SWIPE_THRESHOLD],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const nopeOpacity = position.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD, -18],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const nextCardScale = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH * 0.8, 0, SCREEN_WIDTH * 0.8],
    outputRange: [1, 0.95, 1],
    extrapolate: 'clamp',
  });

  const nextCardTranslateY = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH * 0.8, 0, SCREEN_WIDTH * 0.8],
    outputRange: [0, 10, 0],
    extrapolate: 'clamp',
  });

  const renderCardFace = (recipe: Recipe, isTop: boolean) => {
    const isCustom = recipe.id.startsWith('custom-');
    const isWildcard = Boolean(recipe.isWildcard);
    const isAlreadyLoved = lovedIds.has(recipe.id);
    const stores = recipe.supermarketsUsed ?? [];
    const dealCount = recipe.ingredients.filter((i) => i.onSale).length;
    const singleStoreLabel =
      stores.length === 1
        ? `1 STORE · ${stores[0].toUpperCase()}`
        : stores.length > 1
          ? `${stores.length} STORES · MIXED`
          : 'DEAL MATCH';

    const macros = recipe.macros ?? {
      caloriesPerServing: 460,
      proteinG: 26,
      carbsG: 52,
      fatG: 14,
      fiberG: 6,
    };

    const body = (
      <View style={styles.cardInner}>
        <View style={styles.cardTopRow}>
          <View style={styles.badgesLeft}>
            {isWildcard ? (
              <View
                style={[
                  styles.pillBadge,
                  STICKER_SM,
                  { backgroundColor: '#9B6BFF' },
                ]}>
                <Text style={[styles.pillBadgeText, { color: '#FFFFFF' }]}>
                  ✨ WILDCARD · TRY {(recipe.wildcardStyle ?? 'NEW').toUpperCase()}
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.pillBadge,
                  STICKER_SM,
                  {
                    backgroundColor: isCustom
                      ? SnitchTheme.pink
                      : dealCount === 0
                        ? SnitchTheme.lavender
                        : stores.length <= 1
                          ? SnitchTheme.lime
                          : SnitchTheme.lavender,
                  },
                ]}>
                <Text
                  style={[
                    styles.pillBadgeText,
                    { color: isCustom ? '#FFFFFF' : SnitchTheme.ink },
                  ]}>
                  {isCustom
                    ? 'CUSTOM'
                    : dealCount === 0
                      ? 'FRESH BONUS'
                      : singleStoreLabel}
                </Text>
              </View>
            )}

            <View
              style={[
                styles.pillBadge,
                STICKER_SM,
                { backgroundColor: SnitchTheme.yellow },
              ]}>
              <Text style={styles.pillBadgeText}>
                {dealCount === 0
                  ? 'EVERYDAY ALIMENTS'
                  : `${dealCount} ${dealCount === 1 ? 'DEAL ITEM' : 'DEAL ITEMS'}`}
              </Text>
            </View>

            <View
              style={[
                styles.pillBadge,
                STICKER_SM,
                { backgroundColor: SnitchTheme.surfaceAlt },
              ]}>
              <Text style={styles.pillBadgeText}>
                {formatMoney(recipe.estimatedCostPerServing, currency)} / serv
              </Text>
            </View>
          </View>

          {isAlreadyLoved ? (
            <View style={styles.lovedMiniBadge}>
              <Ionicons name="heart" size={15} color={SnitchTheme.pink} />
            </View>
          ) : null}
        </View>

        <Text style={styles.cardTitle} numberOfLines={2}>
          {recipe.title}
        </Text>

        {isWildcard ? (
          <View style={[styles.wildcardBanner, STICKER_SM]}>
            <Ionicons name="compass" size={17} color={SnitchTheme.ink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.wildcardBannerTitle} numberOfLines={1}>
                {recipe.wildcardHighlight || 'Cheap discounted deals make this style easy to try'}
              </Text>
              <Text style={styles.wildcardBannerSub}>
                Swipe right to unlock {recipe.wildcardStyle || 'this cuisine'} in your taste profile
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.metaPillsRow}>
          <View style={[styles.metaPill, STICKER_SM]}>
            <Ionicons name="time-outline" size={13} color={SnitchTheme.ink} />
            <Text style={styles.metaPillText}>{recipe.prepTimeMinutes} min</Text>
          </View>
          <View style={[styles.metaPill, STICKER_SM]}>
            <Ionicons name="people-outline" size={13} color={SnitchTheme.ink} />
            <Text style={styles.metaPillText}>{recipe.servings} serv</Text>
          </View>
          <View style={[styles.metaPill, STICKER_SM, { backgroundColor: SnitchTheme.yellow }]}>
            <Ionicons name="flame" size={13} color={SnitchTheme.ink} />
            <Text style={styles.metaPillText}>{macros.caloriesPerServing} kcal/serv</Text>
          </View>
        </View>

        <View style={[styles.macrosCardBox, STICKER_SM]}>
          <View style={styles.macrosHeader}>
            <Text style={styles.boxHeading}>MACROS PER SERVING</Text>
            <Text style={styles.totalCostText}>
              {formatMoney(recipe.totalEstimatedCost, currency)} total
            </Text>
          </View>
          <View style={styles.macroGrid}>
            <MacroTile label="PROTEIN" value={macros.proteinG} unit="g" accent={SnitchTheme.lime} />
            <MacroTile label="CARBS" value={macros.carbsG} unit="g" accent={SnitchTheme.lavender} />
            <MacroTile label="FAT" value={macros.fatG} unit="g" accent={SnitchTheme.yellow} />
            <MacroTile label="FIBER" value={macros.fiberG} unit="g" accent="#FFD6E5" />
          </View>
        </View>

        {!isWildcard ? (
          <View style={[styles.tipBox, STICKER_SM]}>
            <Ionicons name="bulb" size={16} color={SnitchTheme.ink} />
            <Text style={styles.tipText} numberOfLines={2}>
              {recipe.studentTip}
            </Text>
          </View>
        ) : null}

        {isTop ? (
          <Pressable
            onPress={() => setInspectingRecipe(recipe)}
            style={[styles.stepsBtn, STICKER_SM]}>
            <Text style={styles.stepsBtnText}>
              Tap anywhere · {recipe.steps.length} steps &amp; deal breakdown
            </Text>
            <Ionicons name="chevron-up" size={16} color={SnitchTheme.ink} />
          </Pressable>
        ) : null}
      </View>
    );

    if (!isTop) return body;

    return (
      <Pressable
        onPress={() => setInspectingRecipe(recipe)}
        style={{ flex: 1 }}>
        {body}
      </Pressable>
    );
  };

  if (!currentRecipe) {
    return (
      <View style={styles.container}>
        <View style={styles.deckHintRow}>
          <Text style={styles.deckHintText}>BATCH COMPLETE</Text>
          <Text style={styles.deckCounter}>
            {signals.totalRight} ♥ · {signals.totalLeft} ✕
          </Text>
        </View>

        <View style={[styles.moreCardShell, STICKER_CARD]}>
          <View style={[styles.moreBadge, STICKER_SM]}>
            <Text style={styles.moreBadgeText}>TASTE UPDATED</Text>
          </View>

          <Ionicons name="sparkles" size={44} color={SnitchTheme.ink} />
          <Text style={styles.moreTitle}>Want more meal ideas?</Text>
          <Text style={styles.moreSub}>
            We’ve tuned the next batch using your goals, food likes, and {signals.totalRight} right swipes + {signals.totalLeft} passes.
          </Text>

          <Pressable onPress={onLoadMore} style={[styles.moreBtnPrimary, STICKER_CARD]}>
            <Ionicons name="flame" size={20} color={SnitchTheme.ink} />
            <Text style={styles.moreBtnPrimaryText}>Swipe more recipes →</Text>
          </Pressable>

          <Pressable onPress={onOpenGenerator} style={[styles.moreBtnSecondary, STICKER_SM]}>
            <Ionicons name="add-circle-outline" size={18} color={SnitchTheme.ink} />
            <Text style={styles.moreBtnSecondaryText}>Or generate custom craving</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.deckHintRow}>
        <Text style={styles.deckHintText}>← PASS · SWIPE RIGHT TO LOVE →</Text>
        <Text style={styles.deckCounter}>
          {currentIndex + 1}/{recipes.length}
        </Text>
      </View>

      <View style={styles.deckStage}>
        {nextRecipe ? (
          <Animated.View
            key={nextRecipe.id}
            pointerEvents="none"
            style={[
              styles.cardShell,
              STICKER_CARD,
              {
                transform: [{ scale: nextCardScale }, { translateY: nextCardTranslateY }],
              },
            ]}>
            {renderCardFace(nextRecipe, false)}
          </Animated.View>
        ) : null}

        <Animated.View
          key={currentRecipe.id}
          {...panResponder.panHandlers}
          style={[
            styles.cardShell,
            STICKER_CARD,
            Platform.OS === 'web' ? ({ touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } as never) : null,
            {
              transform: [
                { translateX: position.x },
                { translateY: position.y },
                { rotate },
              ],
            },
          ]}>
          <Animated.View style={[styles.stampOverlay, styles.loveStamp, { opacity: loveOpacity }]}>
            <Text style={styles.loveStampText}>LOVE IT ♥</Text>
          </Animated.View>
          <Animated.View style={[styles.stampOverlay, styles.nopeStamp, { opacity: nopeOpacity }]}>
            <Text style={styles.nopeStampText}>NOPE ✕</Text>
          </Animated.View>

          {renderCardFace(currentRecipe, true)}
        </Animated.View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => completeSwipeRef.current('left')}
          style={[styles.circleBtn, styles.nopeBtn, STICKER_CARD]}>
          <Ionicons name="close" size={28} color="#FFFFFF" />
        </Pressable>

        <Pressable
          onPress={handleUndo}
          disabled={history.length === 0}
          style={[
            styles.undoBtn,
            STICKER_CARD,
            history.length === 0 && { opacity: 0.4 },
          ]}>
          <Ionicons name="arrow-undo" size={19} color={SnitchTheme.ink} />
        </Pressable>

        <Pressable
          onPress={() => completeSwipeRef.current('right')}
          style={[styles.circleBtn, styles.loveBtn, STICKER_CARD]}>
          <Ionicons name="heart" size={26} color={SnitchTheme.ink} />
        </Pressable>
      </View>

      <Modal
        visible={Boolean(inspectingRecipe)}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setInspectingRecipe(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              {
                paddingTop: Math.max(insets.top, 20) + 8,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}>
            <View style={styles.modalTopBar}>
              <View style={[styles.pillBadge, STICKER_SM, { backgroundColor: SnitchTheme.lime }]}>
                <Text style={styles.pillBadgeText}>Full Recipe</Text>
              </View>
              <Pressable
                onPress={() => setInspectingRecipe(null)}
                style={[styles.modalCloseBtn, STICKER_SM]}>
                <Ionicons name="close" size={20} color={SnitchTheme.ink} />
              </Pressable>
            </View>

            {inspectingRecipe ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.modalTitle}>{inspectingRecipe.title}</Text>
                <Text style={styles.modalSub}>
                  {inspectingRecipe.prepTimeMinutes} min · {inspectingRecipe.servings} servings ·{' '}
                  {formatMoney(inspectingRecipe.totalEstimatedCost, currency)} total
                </Text>

                <Text style={styles.modalHeading}>INGREDIENTS</Text>
                <View style={[styles.modalBox, STICKER_SM]}>
                  {inspectingRecipe.ingredients.map((ing, idx) => (
                    <View key={`m-ing-${idx}`} style={styles.modalIngRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.ingName}>{ing.name}</Text>
                        <Text style={styles.ingAmt}>{ing.amount}</Text>
                      </View>
                      {ing.onSale ? (
                        <View style={styles.saleBadgeGroup}>
                          {typeof ing.discountPercent === 'number' && ing.discountPercent > 0 ? (
                            <View style={styles.discountPctPill}>
                              <Text style={styles.discountPctPillText}>-{ing.discountPercent}%</Text>
                            </View>
                          ) : null}
                          {ing.supermarket ? (
                            <View style={styles.salePill}>
                              <Text style={styles.salePillText}>
                                {ing.supermarket.toUpperCase()}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : (
                        <View style={styles.regularPill}>
                          <Text style={styles.regularPillText}>Regular</Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>

                <Text style={styles.modalHeading}>STEPS</Text>
                <View style={styles.modalStepsList}>
                  {inspectingRecipe.steps.map((step, sIdx) => (
                    <View key={`m-step-${sIdx}`} style={[styles.modalStepRow, STICKER_SM]}>
                      <View style={styles.stepNum}>
                        <Text style={styles.stepNumText}>{sIdx + 1}</Text>
                      </View>
                      <Text style={styles.modalStepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : null}

            <Pressable
              onPress={() => setInspectingRecipe(null)}
              style={[styles.modalBackPill, STICKER_CARD]}>
              <Ionicons name="arrow-back" size={18} color={SnitchTheme.ink} />
              <Text style={styles.modalBackPillText}>Back to recipes</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  deckHintRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  deckHintText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: SnitchTheme.muted,
  },
  deckCounter: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  deckStage: {
    flex: 1,
    minHeight: 370,
    position: 'relative',
    marginBottom: 12,
  },
  cardShell: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 28,
    padding: 18,
    overflow: 'hidden',
  },
  cardInner: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgesLeft: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  pillBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  lovedMiniBadge: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  wildcardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  wildcardBannerTitle: {
    fontSize: 11.5,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  wildcardBannerSub: {
    fontSize: 10.5,
    fontWeight: '700',
    color: SnitchTheme.ink,
    marginTop: 1,
  },
  metaPillsRow: {
    flexDirection: 'row',
    gap: 7,
    flexWrap: 'wrap',
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  macrosCardBox: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 22,
    padding: 12,
  },
  macrosHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  boxHeading: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.muted,
  },
  totalCostText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  macroGrid: {
    flexDirection: 'row',
    gap: 7,
  },
  macroTile: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 10,
    alignItems: 'center',
  },
  macroTileVal: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  macroTileLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 2,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  tipText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  stepsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingVertical: 11,
  },
  stepsBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  stampOverlay: {
    position: 'absolute',
    top: 26,
    zIndex: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: SnitchTheme.ink,
  },
  loveStamp: {
    left: 20,
    backgroundColor: SnitchTheme.lime,
    transform: [{ rotate: '-10deg' }],
  },
  loveStampText: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  nopeStamp: {
    right: 20,
    backgroundColor: SnitchTheme.pink,
    transform: [{ rotate: '10deg' }],
  },
  nopeStampText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    marginBottom: 8,
  },
  circleBtn: {
    width: 60,
    height: 60,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nopeBtn: {
    backgroundColor: SnitchTheme.pink,
  },
  loveBtn: {
    backgroundColor: SnitchTheme.lime,
  },
  undoBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreCardShell: {
    flex: 1,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
    justifyContent: 'center',
  },
  moreBadge: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  moreBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  moreTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
    textAlign: 'center',
  },
  moreSub: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: SnitchTheme.muted,
    textAlign: 'center',
    marginBottom: 6,
  },
  moreBtnPrimary: {
    width: '100%',
    height: 54,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  moreBtnPrimaryText: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  moreBtnSecondary: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lavender,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  moreBtnSecondaryText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7,9,36,0.5)',
  },
  modalSheet: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    paddingHorizontal: 18,
  },
  modalTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalCloseBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginBottom: 16,
  },
  modalHeading: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.muted,
    marginBottom: 8,
    marginTop: 8,
  },
  modalBox: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    gap: 10,
    marginBottom: 14,
  },
  modalIngRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ingName: {
    fontSize: 14,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  ingAmt: {
    fontSize: 12,
    fontWeight: '600',
    color: SnitchTheme.muted,
  },
  saleBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  discountPctPill: {
    backgroundColor: SnitchTheme.pink,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  discountPctPillText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  salePill: {
    backgroundColor: SnitchTheme.lime,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  salePillText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  regularPill: {
    backgroundColor: SnitchTheme.bg,
    borderWidth: 1.5,
    borderColor: SnitchTheme.softBorder,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  regularPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.muted,
  },
  modalStepsList: {
    gap: 10,
    paddingBottom: 18,
  },
  modalStepRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 22,
    padding: 14,
  },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  modalStepText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: SnitchTheme.ink,
  },
  modalBackPill: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  modalBackPillText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
