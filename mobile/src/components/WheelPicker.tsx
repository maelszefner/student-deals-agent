import React, { useEffect, useRef } from 'react';
import {
  Animated,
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

export interface WheelItem<T> {
  label: string;
  value: T;
}

interface WheelPickerProps<T> {
  items: Array<WheelItem<T>>;
  selectedValue: T;
  onValueChange: (value: T) => void;
  width?: DimensionValue;
}

export function WheelPicker<T extends string | number>({
  items,
  selectedValue,
  onValueChange,
  width = '100%',
}: WheelPickerProps<T>) {
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const selectedIndex = Math.max(
    0,
    items.findIndex((it) => it.value === selectedValue)
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: selectedIndex * ITEM_HEIGHT,
        animated: false,
      });
    }, 30);
    return () => clearTimeout(timer);
  }, []);

  const commitOffset = (offsetY: number) => {
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(offsetY / ITEM_HEIGHT)));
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
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}>
        <View style={{ height: ITEM_HEIGHT * 2 }} />
        {items.map((item, realIndex) => {
          const centerOffset = realIndex * ITEM_HEIGHT;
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
              key={`${String(item.value)}-${realIndex}`}
              onPress={() => {
                scrollRef.current?.scrollTo({
                  y: realIndex * ITEM_HEIGHT,
                  animated: true,
                });
                onValueChange(item.value);
              }}
              style={styles.itemRow}>
              <Animated.Text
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
