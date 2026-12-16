import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSequence,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import type { FoodStyleOption } from '@/services/profile';
import { SnitchTheme, STICKER_SM } from '@/theme';

const BUBBLE_SIZE = 84;
const HEX_SPACING = 88;
const SQRT3_OVER_2 = Math.sqrt(3) / 2;

interface PlacedBubble {
  option: FoodStyleOption;
  baseX: number;
  baseY: number;
  ring: number;
}

/**
 * Generates exact hexagonal spiral coordinates (1 + 6 + 12 + 18 + 24 = 61 cells)
 * matching Apple Watch's honeycomb app grid.
 */
function buildHexSpiralCoords(count: number): Array<{ q: number; r: number; ring: number }> {
  const coords: Array<{ q: number; r: number; ring: number }> = [];
  if (count <= 0) return coords;

  coords.push({ q: 0, r: 0, ring: 0 });
  const directions: Array<[number, number]> = [
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
    [1, 0],
    [0, 1],
  ];

  let ring = 1;
  while (coords.length < count) {
    let q = ring;
    let r = 0;
    for (let side = 0; side < 6 && coords.length < count; side += 1) {
      const [dq, dr] = directions[side];
      for (let step = 0; step < ring && coords.length < count; step += 1) {
        coords.push({ q, r, ring });
        q += dq;
        r += dr;
      }
    }
    ring += 1;
  }

  return coords;
}

interface WatchBubbleItemProps {
  item: PlacedBubble;
  selected: boolean;
  panX: SharedValue<number>;
  panY: SharedValue<number>;
  viewW: SharedValue<number>;
  viewH: SharedValue<number>;
  onSelect: (item: PlacedBubble) => void;
}

function WatchBubbleItem({
  item,
  selected,
  panX,
  panY,
  viewW,
  viewH,
  onSelect,
}: WatchBubbleItemProps) {
  const tapScale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => {
    const halfW = viewW.value / 2;
    const halfH = viewH.value / 2;
    const radius = Math.max(120, Math.min(viewW.value, viewH.value) * 0.52);

    const dx = item.baseX + panX.value;
    const dy = item.baseY + panY.value;
    const dist = Math.sqrt(dx * dx + dy * dy);

    const clamped = Math.min(dist / radius, 1.38);
    const falloff = Math.cos((clamped / 1.38) * (Math.PI / 2));
    const domeScale = 0.18 + 1.08 * Math.pow(Math.max(0, falloff), 1.35);

    const pullFactor = 1 - 0.17 * Math.pow(Math.min(dist / (radius * 1.15), 1), 1.8);
    const renderX = dx * pullFactor;
    const renderY = dy * pullFactor;

    const opacity = 0.16 + 0.84 * Math.pow(Math.max(0, falloff), 0.72);
    const zIndex = Math.round((1.5 - clamped) * 100) + (selected ? 25 : 0);

    return {
      opacity,
      zIndex,
      transform: [
        { translateX: halfW + renderX - BUBBLE_SIZE / 2 },
        { translateY: halfH + renderY - BUBBLE_SIZE / 2 },
        { scale: domeScale * tapScale.value },
      ],
    };
  });

  const handlePress = () => {
    tapScale.value = withSequence(
      withSpring(1.18, { damping: 10, stiffness: 320 }),
      withSpring(1, { damping: 12, stiffness: 260 })
    );
    onSelect(item);
  };

  const bubbleBg = selected ? SnitchTheme.lime : item.option.color;
  const labelColor = selected ? SnitchTheme.ink : (item.option.textColor ?? '#FFFFFF');

  return (
    <Animated.View style={[styles.bubbleAnchor, animatedStyle]}>
      <Pressable
        onPress={handlePress}
        style={[
          styles.bubbleCircle,
          { backgroundColor: bubbleBg },
          selected ? styles.bubbleSelected : styles.bubbleUnselected,
        ]}>
        <Text style={styles.bubbleEmoji}>{item.option.emoji}</Text>
        <Text numberOfLines={2} style={[styles.bubbleLabel, { color: labelColor }]}>
          {item.option.label}
        </Text>

        {selected ? (
          <View style={styles.checkBadge}>
            <Ionicons name="checkmark" size={11} color="#FFFFFF" />
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

interface WatchHoneycombPickerProps {
  options: FoodStyleOption[];
  selectedLabels: string[];
  onToggle: (label: string) => void;
}

export function WatchHoneycombPicker({
  options,
  selectedLabels,
  onToggle,
}: WatchHoneycombPickerProps) {
  const [selectedSetVersion] = useState(0);
  void selectedSetVersion;

  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const viewW = useSharedValue(340);
  const viewH = useSharedValue(350);
  const lastDragEndedAtRef = useRef(0);

  const { placed, maxPanX, maxPanY } = useMemo(() => {
    const spiral = buildHexSpiralCoords(options.length);
    let mX = 160;
    let mY = 160;
    const list: PlacedBubble[] = options.map((option, idx) => {
      const { q, r, ring } = spiral[idx];
      const baseX = HEX_SPACING * (q + r / 2);
      const baseY = HEX_SPACING * SQRT3_OVER_2 * r;
      if (Math.abs(baseX) > mX) mX = Math.abs(baseX);
      if (Math.abs(baseY) > mY) mY = Math.abs(baseY);
      return { option, baseX, baseY, ring };
    });
    return {
      placed: list,
      maxPanX: Math.round(mX + 18),
      maxPanY: Math.round(mY + 18),
    };
  }, [options]);

  const markDragEnd = () => {
    lastDragEndedAtRef.current = Date.now();
  };

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(7)
        .onStart(() => {
          startX.value = panX.value;
          startY.value = panY.value;
        })
        .onUpdate((e) => {
          const rawX = startX.value + e.translationX;
          const rawY = startY.value + e.translationY;
          panX.value = Math.max(-maxPanX * 1.08, Math.min(maxPanX * 1.08, rawX));
          panY.value = Math.max(-maxPanY * 1.08, Math.min(maxPanY * 1.08, rawY));
        })
        .onEnd((e) => {
          runOnJS(markDragEnd)();
          panX.value = withDecay({
            velocity: e.velocityX * 0.9,
            deceleration: 0.994,
            clamp: [-maxPanX, maxPanX],
            rubberBandEffect: true,
            rubberBandFactor: 0.55,
          });
          panY.value = withDecay({
            velocity: e.velocityY * 0.9,
            deceleration: 0.994,
            clamp: [-maxPanY, maxPanY],
            rubberBandEffect: true,
            rubberBandFactor: 0.55,
          });
        }),
    [maxPanX, maxPanY, panX, panY, startX, startY]
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      viewW.value = width;
      viewH.value = height;
    }
  };

  const handleSelectItem = (item: PlacedBubble) => {
    if (Date.now() - lastDragEndedAtRef.current < 110) return;

    const currentDx = item.baseX + panX.value;
    const currentDy = item.baseY + panY.value;
    const dist = Math.sqrt(currentDx * currentDx + currentDy * currentDy);
    if (dist > 78) {
      panX.value = withSpring(Math.max(-maxPanX, Math.min(maxPanX, -item.baseX)), {
        damping: 18,
        stiffness: 150,
      });
      panY.value = withSpring(Math.max(-maxPanY, Math.min(maxPanY, -item.baseY)), {
        damping: 18,
        stiffness: 150,
      });
    }

    onToggle(item.option.label);
  };

  const handleRecenter = () => {
    panX.value = withSpring(0, { damping: 16, stiffness: 140 });
    panY.value = withSpring(0, { damping: 16, stiffness: 140 });
  };

  const optionByLabel = useMemo(() => {
    const map = new Map<string, FoodStyleOption>();
    for (const o of options) map.set(o.label, o);
    return map;
  }, [options]);

  return (
    <View style={styles.root}>
      <GestureDetector gesture={panGesture}>
        <View style={styles.watchFace} onLayout={handleLayout}>
          <View style={styles.canvas} pointerEvents="box-none">
            {placed.map((item) => (
              <WatchBubbleItem
                key={item.option.id}
                item={item}
                selected={selectedLabels.includes(item.option.label)}
                panX={panX}
                panY={panY}
                viewW={viewW}
                viewH={viewH}
                onSelect={handleSelectItem}
              />
            ))}
          </View>

          <View pointerEvents="box-none" style={styles.topOverlayRow}>
            <View style={styles.hintPill}>
              <Text style={styles.hintText}>
                Drag & flick · {options.length} styles
              </Text>
            </View>

            <Pressable onPress={handleRecenter} style={styles.recenterBtn} hitSlop={8}>
              <Ionicons name="scan-outline" size={14} color="#FFFFFF" />
              <Text style={styles.recenterText}>Center</Text>
            </Pressable>
          </View>
        </View>
      </GestureDetector>

      <View style={styles.selectedTrayWrap}>
        {selectedLabels.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectedTray}>
            {selectedLabels.map((label) => {
              const meta = optionByLabel.get(label);
              return (
                <Pressable
                  key={label}
                  onPress={() => onToggle(label)}
                  style={[styles.selectedPill, STICKER_SM]}>
                  <Text style={styles.selectedPillEmoji}>{meta?.emoji ?? '🍽️'}</Text>
                  <Text style={styles.selectedPillText}>{label}</Text>
                  <Ionicons name="close-circle" size={14} color={SnitchTheme.ink} />
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <View style={styles.emptyTray}>
            <Text style={styles.emptyTrayText}>
              Tap bubbles you crave to train Snatch&apos;s meal engine
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    gap: 8,
  },
  watchFace: {
    flex: 1,
    width: '100%',
    backgroundColor: '#070924',
    borderRadius: 42,
    borderWidth: 3,
    borderColor: '#1F234D',
    overflow: 'hidden',
    position: 'relative',
  },
  canvas: {
    ...StyleSheet.absoluteFill,
  },
  bubbleAnchor: {
    position: 'absolute',
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
  },
  bubbleCircle: {
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  bubbleUnselected: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  bubbleSelected: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  bubbleEmoji: {
    fontSize: 23,
    marginBottom: 2,
  },
  bubbleLabel: {
    fontSize: 10.5,
    lineHeight: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  checkBadge: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 19,
    height: 19,
    borderRadius: 999,
    backgroundColor: SnitchTheme.ink,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverlayRow: {
    position: 'absolute',
    top: 10,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hintPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  hintText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#F5FDE0',
  },
  recenterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  recenterText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  selectedTrayWrap: {
    height: 40,
    justifyContent: 'center',
  },
  selectedTray: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  selectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  selectedPillEmoji: {
    fontSize: 13,
  },
  selectedPillText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  emptyTray: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTrayText: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    textAlign: 'center',
  },
});
