import React, { useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Platform,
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
  onRelease?: (km: number) => void;
}

export function RadiusSlider({
  value,
  min = 0.5,
  max = 15,
  onChange,
  onRelease,
}: RadiusSliderProps) {
  const [trackWidth, setTrackWidth] = useState(260);
  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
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
    const raw = min + clamped * (max - min);
    return Math.round(raw * 10) / 10;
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
          const nativeEvt = evt.nativeEvent as unknown as {
            locationX?: number;
            offsetX?: number;
            pageX?: number;
          };
          let localX = nativeEvt.locationX;
          if (typeof localX !== 'number' || Number.isNaN(localX)) {
            if (typeof nativeEvt.offsetX === 'number' && !Number.isNaN(nativeEvt.offsetX)) {
              localX = nativeEvt.offsetX;
            } else if (Platform.OS === 'web' && typeof nativeEvt.pageX === 'number') {
              const rect = (
                trackRef.current as unknown as { getBoundingClientRect?: () => { left: number } } | null
              )?.getBoundingClientRect?.();
              localX = rect ? nativeEvt.pageX - rect.left : w * 0.5;
            } else {
              localX = 0;
            }
          }
          const tapRatio = Math.max(0, Math.min(1, localX / w));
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
          onReleaseRef.current?.(latestValueRef.current);
        },
        onPanResponderTerminate: () => {
          onReleaseRef.current?.(latestValueRef.current);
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

  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(0.1, max - min)) * 100));
  const thumbLeft = Math.max(0, Math.min(trackWidth - 30, (pct / 100) * (trackWidth - 30)));

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>SEARCH RADIUS</Text>
        <View style={[styles.badge, STICKER_SM]}>
          <Text style={styles.badgeText}>{value.toFixed(1)} km</Text>
        </View>
      </View>

      <View
        ref={trackRef}
        onLayout={handleTrackLayout}
        {...panResponder.panHandlers}
        style={[
          styles.trackTouchArea,
          Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'pointer' } as never) : null,
        ]}>
        <View pointerEvents="none" style={styles.trackBg}>
          <View style={[styles.trackFill, { width: `${pct}%` }]} />
        </View>
        <View pointerEvents="none" style={[styles.thumb, STICKER_SM, { left: thumbLeft }]} />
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
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
    fontVariant: ['tabular-nums'],
  },
  trackTouchArea: {
    height: 40,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 15,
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
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: SnitchTheme.yellow,
    top: 5,
  },
});
