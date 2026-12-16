import React, { useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { SnitchTheme, STICKER_SM } from '@/theme';

interface RadiusSliderProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (km: number) => void;
  onRelease: (km: number) => void;
}

const QUICK_STOPS = [1, 3, 5, 10, 15];

export function RadiusSlider({
  value,
  min = 1,
  max = 15,
  onChange,
  onRelease,
}: RadiusSliderProps) {
  const [trackWidth, setTrackWidth] = useState(260);
  const trackWidthRef = useRef(260);
  const startRatioRef = useRef(0);
  const latestValueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const onReleaseRef = useRef(onRelease);

  latestValueRef.current = value;
  onChangeRef.current = onChange;
  onReleaseRef.current = onRelease;

  const ratioToKm = (ratio: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    return Math.round(min + clamped * (max - min));
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (evt) => {
          const w = Math.max(120, trackWidthRef.current);
          const tapRatio = Math.max(0, Math.min(1, evt.nativeEvent.locationX / w));
          startRatioRef.current = tapRatio;
          const nextKm = ratioToKm(tapRatio);
          if (nextKm !== latestValueRef.current) {
            latestValueRef.current = nextKm;
            onChangeRef.current(nextKm);
          }
        },
        onPanResponderMove: (_, gesture) => {
          const w = Math.max(120, trackWidthRef.current);
          const nextRatio = startRatioRef.current + gesture.dx / w;
          const nextKm = ratioToKm(nextRatio);
          if (nextKm !== latestValueRef.current) {
            latestValueRef.current = nextKm;
            onChangeRef.current(nextKm);
          }
        },
        onPanResponderRelease: () => {
          onReleaseRef.current(latestValueRef.current);
        },
        onPanResponderTerminate: () => {
          onReleaseRef.current(latestValueRef.current);
        },
      }),
    [min, max]
  );

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      setTrackWidth(w);
      trackWidthRef.current = w;
    }
  };

  const pct = ((value - min) / Math.max(1, max - min)) * 100;
  const thumbLeft = Math.max(0, Math.min(trackWidth - 28, (pct / 100) * (trackWidth - 28)));

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>SEARCH RADIUS</Text>
        <View style={[styles.badge, STICKER_SM]}>
          <Text style={styles.badgeText}>{value} km</Text>
        </View>
      </View>

      <View
        onLayout={handleTrackLayout}
        {...panResponder.panHandlers}
        style={styles.trackTouchArea}>
        <View pointerEvents="none" style={styles.trackBg}>
          <View style={[styles.trackFill, { width: `${pct}%` }]} />
        </View>
        <View pointerEvents="none" style={[styles.thumb, STICKER_SM, { left: thumbLeft }]} />
      </View>

      <View style={styles.stopsRow}>
        {QUICK_STOPS.map((km) => {
          const active = value === km;
          return (
            <Pressable
              key={km}
              onPress={() => {
                onChange(km);
                onRelease(km);
              }}
              style={[styles.stopPill, active && styles.stopPillActive]}>
              <Text style={[styles.stopText, active && styles.stopTextActive]}>{km} km</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.9,
    color: SnitchTheme.muted,
  },
  badge: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  trackTouchArea: {
    height: 38,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 14,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    backgroundColor: SnitchTheme.lime,
  },
  thumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: SnitchTheme.yellow,
    top: 5,
  },
  stopsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  stopPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    borderWidth: 1.5,
    borderColor: SnitchTheme.softBorder,
  },
  stopPillActive: {
    backgroundColor: SnitchTheme.lavender,
    borderColor: SnitchTheme.ink,
  },
  stopText: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.muted,
  },
  stopTextActive: {
    color: SnitchTheme.ink,
    fontWeight: '900',
  },
});
