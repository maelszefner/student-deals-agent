import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type DimensionValue,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { SnitchTheme } from '@/theme';

const ITEM_HEIGHT = 46;
const VISIBLE_ITEMS = 5;
const LOOP_CYCLES = 5;
const MIDDLE_CYCLE = 2;

export interface WheelItem<T> {
  label: string;
  value: T;
}

interface WheelPickerProps<T> {
  items: Array<WheelItem<T>>;
  selectedValue: T;
  onValueChange: (value: T) => void;
  width?: DimensionValue;
  loop?: boolean;
}

export function WheelPicker<T extends string | number>({
  items,
  selectedValue,
  onValueChange,
  width = '100%',
  loop = false,
}: WheelPickerProps<T>) {
  const isLoop = Boolean(loop && items.length >= 3);
  const renderedItems = useMemo(
    () => (isLoop ? Array.from({ length: LOOP_CYCLES }, () => items).flat() : items),
    [items, isLoop]
  );

  const selectedIndex = Math.max(
    0,
    items.findIndex((it) => it.value === selectedValue)
  );
  const initialVirtualIndex = isLoop ? MIDDLE_CYCLE * items.length + selectedIndex : selectedIndex;

  const scrollY = useRef(new Animated.Value(initialVirtualIndex * ITEM_HEIGHT)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const webSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isProgrammaticSnapRef = useRef(false);

  useEffect(() => {
    const startY = initialVirtualIndex * ITEM_HEIGHT;
    scrollY.setValue(startY);
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: startY,
        animated: false,
      });
      scrollY.setValue(startY);
    }, 30);
    return () => {
      clearTimeout(timer);
      if (webSettleTimerRef.current) clearTimeout(webSettleTimerRef.current);
    };
  }, []);

  const commitOffset = (offsetY: number) => {
    const rawIdx = Math.round(offsetY / ITEM_HEIGHT);
    if (isLoop) {
      const n = items.length;
      const clampedVirtual = Math.max(0, Math.min(renderedItems.length - 1, rawIdx));
      const realIdx = ((clampedVirtual % n) + n) % n;
      const item = items[realIdx];
      if (item && item.value !== selectedValue) {
        onValueChange(item.value);
      }
      if (Math.floor(clampedVirtual / n) !== MIDDLE_CYCLE) {
        const recenterY = (MIDDLE_CYCLE * n + realIdx) * ITEM_HEIGHT;
        scrollRef.current?.scrollTo({ y: recenterY, animated: false });
        scrollY.setValue(recenterY);
      }
      return;
    }

    const idx = Math.max(0, Math.min(items.length - 1, rawIdx));
    const item = items[idx];
    if (item && item.value !== selectedValue) {
      onValueChange(item.value);
    }
  };

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    commitOffset(e.nativeEvent.contentOffset.y);
  };

  const handleScrollEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const vy = e.nativeEvent.velocity?.y ?? 0;
    if (Math.abs(vy) < 0.05) {
      commitOffset(e.nativeEvent.contentOffset.y);
    }
  };

  const handleWebScrollSettle = (offsetY: number) => {
    if (Platform.OS !== 'web') return;
    if (webSettleTimerRef.current) {
      clearTimeout(webSettleTimerRef.current);
    }
    webSettleTimerRef.current = setTimeout(() => {
      if (isProgrammaticSnapRef.current) return;
      const snappedIdx = Math.round(offsetY / ITEM_HEIGHT);
      const snappedY = snappedIdx * ITEM_HEIGHT;
      if (Math.abs(offsetY - snappedY) > 1.5) {
        isProgrammaticSnapRef.current = true;
        scrollRef.current?.scrollTo({ y: snappedY, animated: true });
        setTimeout(() => {
          isProgrammaticSnapRef.current = false;
        }, 160);
      }
      commitOffset(snappedY);
    }, 120);
  };

  return (
    <View style={[styles.container, { width, height: ITEM_HEIGHT * VISIBLE_ITEMS }]}>
      <View pointerEvents="none" style={styles.highlightBand} />

      <Animated.ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        bounces={false}
        onMomentumScrollEnd={handleMomentumEnd}
        onScrollEndDrag={handleScrollEndDrag}
        scrollEventThrottle={16}
        style={Platform.OS === 'web' ? ({ scrollSnapType: 'y mandatory' } as never) : undefined}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          {
            useNativeDriver: Platform.OS !== 'web',
            listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
              handleWebScrollSettle(e.nativeEvent.contentOffset.y);
            },
          }
        )}>
        <View style={{ height: ITEM_HEIGHT * 2 }} />
        {renderedItems.map((item, virtualIndex) => {
          const centerOffset = virtualIndex * ITEM_HEIGHT;
          const inputRange = [
            centerOffset - ITEM_HEIGHT * 2,
            centerOffset - ITEM_HEIGHT,
            centerOffset,
            centerOffset + ITEM_HEIGHT,
            centerOffset + ITEM_HEIGHT * 2,
          ];

          const scale = scrollY.interpolate({
            inputRange,
            outputRange: [0.78, 0.9, 1.08, 0.9, 0.78],
            extrapolate: 'clamp',
          });

          const opacity = scrollY.interpolate({
            inputRange,
            outputRange: [0.22, 0.5, 1, 0.5, 0.22],
            extrapolate: 'clamp',
          });

          return (
            <Pressable
              key={`${String(item.value)}-${virtualIndex}`}
              onPress={() => {
                scrollRef.current?.scrollTo({
                  y: virtualIndex * ITEM_HEIGHT,
                  animated: true,
                });
                onValueChange(item.value);
              }}
              style={styles.itemRow}>
              <Animated.Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
                style={[
                  styles.itemText,
                  {
                    opacity,
                    transform: [{ scale }],
                  },
                ]}>
                {item.label}
              </Animated.Text>
            </Pressable>
          );
        })}
        <View style={{ height: ITEM_HEIGHT * 2 }} />
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  highlightBand: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: ITEM_HEIGHT * 2,
    height: ITEM_HEIGHT,
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    borderWidth: 2.5,
    borderBottomWidth: 4.5,
    borderColor: SnitchTheme.ink,
  },
  itemRow: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    fontSize: 21,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
