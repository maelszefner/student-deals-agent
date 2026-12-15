import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMoney } from '@/config';
import { SnitchTheme, STICKER_CARD } from '@/theme';
import type { Recipe } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.25;

interface RecipeSwipeDeckProps {
  recipes: Recipe[];
  currency: string;
  lovedIds: Set<string>;
  onSwipeRight: (recipe: Recipe) => void;
  onSwipeLeft: (recipe: Recipe) => void;
  onUndoLast: (recipe: Recipe, direction: 'left' | 'right') => void;
  onReshuffle: () => void;
  onOpenGenerator: () => void;
}

export function RecipeSwipeDeck({
  recipes,
  currency,
  lovedIds,
  onSwipeRight,
  onSwipeLeft,
  onUndoLast,
  onReshuffle,
  onOpenGenerator,
}: RecipeSwipeDeckProps) {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [history, setHistory] = useState<Array<{ recipe: Recipe; dir: 'left' | 'right' }>>([]);
  const [inspectingRecipe, setInspectingRecipe] = useState<Recipe | null>(null);

  const position = useRef(new Animated.ValueXY()).current;
  const isAnimating = useRef(false);

  // Reset to top when a brand new custom recipe is prepended
  const topRecipeId = recipes[0]?.id;
  const prevTopRef = useRef<string | undefined>(topRecipeId);
  useEffect(() => {
    if (topRecipeId && topRecipeId !== prevTopRef.current) {
      prevTopRef.current = topRecipeId;
      setCurrentIndex(0);
      position.setValue({ x: 0, y: 0 });
    }
  }, [topRecipeId, position]);

  const currentRecipe = recipes[currentIndex];
  const nextRecipe = recipes[currentIndex + 1];

  const completeSwipeRef = useRef<(dir: 'left' | 'right') => void>(() => {});
  completeSwipeRef.current = (dir: 'left' | 'right') => {
    if (!currentRecipe || isAnimating.current) return;
    isAnimating.current = true;
    const toX = dir === 'right' ? SCREEN_WIDTH * 1.35 : -SCREEN_WIDTH * 1.35;

    Animated.timing(position, {
      toValue: { x: toX, y: 20 },
      duration: 240,
      useNativeDriver: false,
    }).start(() => {
      position.setValue({ x: 0, y: 0 });
      isAnimating.current = false;
      setHistory((prev) => [...prev, { recipe: currentRecipe, dir }]);
      setCurrentIndex((prev) => prev + 1);
      if (dir === 'right') {
        onSwipeRight(currentRecipe);
      } else {
        onSwipeLeft(currentRecipe);
      }
    });
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          !isAnimating.current &&
          (Math.abs(gesture.dx) > 8 || Math.abs(gesture.dy) > 8),
        onPanResponderMove: (_, gesture) => {
          position.setValue({ x: gesture.dx, y: gesture.dy * 0.35 });
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx > SWIPE_THRESHOLD) {
            completeSwipeRef.current('right');
          } else if (gesture.dx < -SWIPE_THRESHOLD) {
            completeSwipeRef.current('left');
          } else {
            Animated.spring(position, {
              toValue: { x: 0, y: 0 },
              friction: 6,
              useNativeDriver: false,
            }).start();
          }
        },
      }),
    [position]
  );

  const handleUndo = () => {
    if (isAnimating.current || history.length === 0 || currentIndex === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setCurrentIndex((prev) => Math.max(0, prev - 1));
    position.setValue({ x: 0, y: 0 });
    onUndoLast(last.recipe, last.dir);
  };

  const handleRestartDeck = () => {
    setCurrentIndex(0);
    setHistory([]);
    position.setValue({ x: 0, y: 0 });
    onReshuffle();
  };

  const rotate = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH * 0.7, 0, SCREEN_WIDTH * 0.7],
    outputRange: ['-11deg', '0deg', '11deg'],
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
    inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
    outputRange: [1, 0.94, 1],
    extrapolate: 'clamp',
  });

  const renderCardFace = (recipe: Recipe, isTop: boolean) => {
    const isCustom = recipe.id.startsWith('custom-');
    const isAlreadyLoved = lovedIds.has(recipe.id);

    return (
      <View style={styles.cardInner}>
        <View style={styles.cardTopRow}>
          <View style={styles.badgesLeft}>
            <View
              style={[
                styles.pillBadge,
                STICKER_CARD,
                { backgroundColor: isCustom ? SnitchTheme.pink : SnitchTheme.yellow },
              ]}>
              <Text
                style={[
                  styles.pillBadgeText,
                  { color: isCustom ? '#FFFFFF' : SnitchTheme.textDark },
                ]}>
                {isCustom ? 'CUSTOM' : 'DEAL DROP'}
              </Text>
            </View>
            <View style={[styles.pillBadge, STICKER_CARD, { backgroundColor: SnitchTheme.lime }]}>
              <Text style={[styles.pillBadgeText, { color: SnitchTheme.textDark }]}>
                {formatMoney(recipe.estimatedCostPerServing, currency)} / SERVING
              </Text>
            </View>
          </View>

          {isAlreadyLoved ? (
            <View style={styles.lovedMiniBadge}>
              <Ionicons name="heart" size={14} color={SnitchTheme.pink} />
            </View>
          ) : null}
        </View>

        <Text style={styles.cardTitle} numberOfLines={2}>
          {recipe.title}
        </Text>

        <View style={styles.metaPillsRow}>
          <View style={styles.metaPill}>
            <Ionicons name="time-outline" size={13} color={SnitchTheme.cyan} />
            <Text style={styles.metaPillText}>{recipe.prepTimeMinutes}m</Text>
          </View>
          <View style={styles.metaPill}>
            <Ionicons name="people-outline" size={13} color={SnitchTheme.cyan} />
            <Text style={styles.metaPillText}>{recipe.servings} serv</Text>
          </View>
          <View style={styles.metaPill}>
            <Ionicons name="wallet-outline" size={13} color={SnitchTheme.lime} />
            <Text style={[styles.metaPillText, { color: SnitchTheme.lime }]}>
              {formatMoney(recipe.totalEstimatedCost, currency)} total
            </Text>
          </View>
        </View>

        <View style={styles.overlapBox}>
          <Text style={styles.boxHeading}>ON-SALE INGREDIENTS ({recipe.overlappingDealItems.length})</Text>
          <View style={styles.chipsWrap}>
            {recipe.overlappingDealItems.slice(0, 4).map((item) => (
              <View key={item} style={styles.dealChip}>
                <Text style={styles.dealChipText} numberOfLines={1}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.ingredientsPreview}>
          {recipe.ingredients.slice(0, 4).map((ing, i) => (
            <View key={`${recipe.id}-prev-${i}`} style={styles.ingLine}>
              <View
                style={[
                  styles.ingDot,
                  { backgroundColor: ing.onSale ? SnitchTheme.lime : SnitchTheme.dim },
                ]}
              />
              <Text style={styles.ingName} numberOfLines={1}>
                {ing.name}
              </Text>
              <Text style={styles.ingAmt}>{ing.amount}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.tipBox, STICKER_CARD]}>
          <Ionicons name="bulb" size={15} color={SnitchTheme.textDark} />
          <Text style={styles.tipText} numberOfLines={2}>
            {recipe.studentTip}
          </Text>
        </View>

        {isTop ? (
          <Pressable
            onPress={() => setInspectingRecipe(recipe)}
            style={[styles.stepsBtn, STICKER_CARD]}>
            <Text style={styles.stepsBtnText}>
              VIEW ALL INGREDIENTS & {recipe.steps.length} STEPS
            </Text>
            <Ionicons name="chevron-up" size={16} color={SnitchTheme.lime} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  if (!currentRecipe) {
    return (
      <View style={[styles.emptyCard, STICKER_CARD]}>
        <Ionicons name="flame" size={44} color={SnitchTheme.lime} />
        <Text style={styles.emptyTitle}>YOU SWIPED EVERY RECIPE!</Text>
        <Text style={styles.emptySub}>
          Check your Loved tab for saved meals, reshuffle the deck, or generate a fresh custom craving.
        </Text>
        <Pressable onPress={handleRestartDeck} style={[styles.emptyBtnPrimary, STICKER_CARD]}>
          <Ionicons name="refresh" size={18} color={SnitchTheme.textDark} />
          <Text style={styles.emptyBtnPrimaryText}>RESHUFFLE DECK</Text>
        </Pressable>
        <Pressable onPress={onOpenGenerator} style={[styles.emptyBtnSecondary, STICKER_CARD]}>
          <Ionicons name="sparkles" size={18} color={SnitchTheme.lime} />
          <Text style={styles.emptyBtnSecondaryText}>GENERATE CUSTOM RECIPE</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.deckHintRow}>
        <Text style={styles.deckHintText}>
          ← SWIPE LEFT TO SKIP · SWIPE RIGHT TO LOVE →
        </Text>
        <Text style={styles.deckCounter}>
          {currentIndex + 1}/{recipes.length}
        </Text>
      </View>

      <View style={styles.deckStage}>
        {nextRecipe ? (
          <Animated.View
            style={[
              styles.cardShell,
              STICKER_CARD,
              styles.nextCard,
              { transform: [{ scale: nextCardScale }] },
            ]}>
            {renderCardFace(nextRecipe, false)}
          </Animated.View>
        ) : null}

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.cardShell,
            STICKER_CARD,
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
          <Ionicons name="close" size={30} color="#FFFFFF" />
        </Pressable>

        <Pressable
          onPress={handleUndo}
          disabled={history.length === 0}
          style={[
            styles.undoBtn,
            STICKER_CARD,
            history.length === 0 && { opacity: 0.4 },
          ]}>
          <Ionicons name="arrow-undo" size={20} color={SnitchTheme.textDark} />
        </Pressable>

        <Pressable
          onPress={() => completeSwipeRef.current('right')}
          style={[styles.circleBtn, styles.loveBtn, STICKER_CARD]}>
          <Ionicons name="heart" size={28} color={SnitchTheme.textDark} />
        </Pressable>
      </View>

      <Modal
        visible={Boolean(inspectingRecipe)}
        animationType="slide"
        transparent
        statusBarTranslucent>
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
              <View style={[styles.pillBadge, STICKER_CARD, { backgroundColor: SnitchTheme.lime }]}>
                <Text style={[styles.pillBadgeText, { color: SnitchTheme.textDark }]}>
                  FULL RECIPE
                </Text>
              </View>
              <Pressable
                onPress={() => setInspectingRecipe(null)}
                style={[styles.modalCloseBtn, STICKER_CARD]}>
                <Ionicons name="close" size={20} color={SnitchTheme.text} />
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
                <View style={styles.modalBox}>
                  {inspectingRecipe.ingredients.map((ing, idx) => (
                    <View key={`m-ing-${idx}`} style={styles.modalIngRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.ingName}>{ing.name}</Text>
                        <Text style={styles.ingAmt}>{ing.amount}</Text>
                      </View>
                      {ing.onSale ? (
                        <View style={styles.salePill}>
                          <Text style={styles.salePillText}>
                            DEAL{ing.supermarket ? ` · ${ing.supermarket.toUpperCase()}` : ''}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>

                <Text style={styles.modalHeading}>STEPS</Text>
                <View style={styles.modalStepsList}>
                  {inspectingRecipe.steps.map((step, sIdx) => (
                    <View key={`m-step-${sIdx}`} style={styles.modalStepRow}>
                      <View style={styles.stepNum}>
                        <Text style={styles.stepNumText}>{sIdx + 1}</Text>
                      </View>
                      <Text style={styles.modalStepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  deckHintRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  deckHintText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: SnitchTheme.muted,
  },
  deckCounter: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  deckStage: {
    height: 455,
    position: 'relative',
    marginBottom: 14,
  },
  cardShell: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 450,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 28,
    padding: 18,
    overflow: 'hidden',
  },
  nextCard: {
    opacity: 0.88,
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
  },
  pillBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  lovedMiniBadge: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginTop: 4,
  },
  metaPillsRow: {
    flexDirection: 'row',
    gap: 8,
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
    color: SnitchTheme.text,
  },
  overlapBox: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 20,
    padding: 12,
    borderWidth: 2,
    borderColor: SnitchTheme.border,
  },
  boxHeading: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.muted,
    marginBottom: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dealChip: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: SnitchTheme.lime,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  dealChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.text,
    maxWidth: 130,
  },
  ingredientsPreview: {
    gap: 5,
  },
  ingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ingDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  ingName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: SnitchTheme.text,
  },
  ingAmt: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  tipText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    color: SnitchTheme.textDark,
  },
  stepsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: SnitchTheme.surfaceAlt,
    borderRadius: 999,
    paddingVertical: 10,
  },
  stepsBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.lime,
    letterSpacing: 0.5,
  },
  stampOverlay: {
    position: 'absolute',
    top: 26,
    zIndex: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: SnitchTheme.hardBorder,
  },
  loveStamp: {
    left: 20,
    backgroundColor: SnitchTheme.lime,
    transform: [{ rotate: '-10deg' }],
  },
  loveStampText: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.textDark,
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
    marginBottom: 10,
  },
  circleBtn: {
    width: 66,
    height: 66,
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
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: SnitchTheme.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: SnitchTheme.text,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyBtnPrimary: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyBtnPrimaryText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.textDark,
  },
  emptyBtnSecondary: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surfaceAlt,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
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
    backgroundColor: SnitchTheme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.text,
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
    borderRadius: 22,
    padding: 14,
    gap: 10,
    marginBottom: 14,
  },
  modalIngRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  salePill: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  salePillText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  modalStepsList: {
    gap: 12,
    paddingBottom: 24,
  },
  modalStepRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 20,
    padding: 14,
  },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: SnitchTheme.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.textDark,
  },
  modalStepText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: SnitchTheme.text,
  },
});
