import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

interface TabBarVisibilityContextValue {
  translateY: Animated.Value;
  opacity: Animated.Value;
  isVisible: boolean;
  showTabBar: () => void;
  hideTabBar: () => void;
  handleScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

const TabBarVisibilityContext = createContext<TabBarVisibilityContextValue | null>(null);

export function TabBarVisibilityProvider({ children }: { children: React.ReactNode }) {
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [isVisible, setIsVisible] = useState(true);
  const visibleRef = useRef(true);
  const lastScrollYRef = useRef(0);

  const showTabBar = useCallback(() => {
    if (!visibleRef.current) {
      visibleRef.current = true;
      setIsVisible(true);
    }
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        friction: 9,
        tension: 85,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY]);

  const hideTabBar = useCallback(() => {
    if (visibleRef.current) {
      visibleRef.current = false;
      setIsVisible(false);
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 110,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 170,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const dy = y - lastScrollYRef.current;

      if (y <= 14) {
        if (!visibleRef.current) {
          showTabBar();
        }
        lastScrollYRef.current = y;
        return;
      }

      if (dy > 8 && y > 36) {
        if (visibleRef.current) {
          hideTabBar();
        }
        lastScrollYRef.current = y;
      } else if (dy < -6) {
        if (!visibleRef.current) {
          showTabBar();
        }
        lastScrollYRef.current = y;
      } else if (Math.abs(dy) >= 4) {
        lastScrollYRef.current = y;
      }
    },
    [hideTabBar, showTabBar]
  );

  const value = useMemo<TabBarVisibilityContextValue>(
    () => ({
      translateY,
      opacity,
      isVisible,
      showTabBar,
      hideTabBar,
      handleScroll,
    }),
    [translateY, opacity, isVisible, showTabBar, hideTabBar, handleScroll]
  );

  return (
    <TabBarVisibilityContext.Provider value={value}>
      {children}
    </TabBarVisibilityContext.Provider>
  );
}

export function useTabBarVisibility(): TabBarVisibilityContextValue {
  const ctx = useContext(TabBarVisibilityContext);
  if (!ctx) {
    throw new Error('useTabBarVisibility must be used inside TabBarVisibilityProvider');
  }
  return ctx;
}
