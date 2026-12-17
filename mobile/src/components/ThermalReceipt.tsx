import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';

const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

interface ThermalReceiptProps {
  name: string;
  city: string;
  currencySymbol: string;
  weeklySpend: number;
  flightCost?: number;
  revealedSavings: boolean;
  active?: boolean;
}

const BURST_PARTICLES = [
  { emoji: '💸', dx: -112, dy: -56, rot: '-24deg' },
  { emoji: '✨', dx: 108, dy: -54, rot: '20deg' },
  { emoji: '🔥', dx: -128, dy: 4, rot: '-14deg' },
  { emoji: '🎉', dx: 126, dy: 6, rot: '18deg' },
  { emoji: '⚡', dx: -86, dy: 58, rot: '-26deg' },
  { emoji: '🛒', dx: 88, dy: 58, rot: '22deg' },
  { emoji: '💰', dx: -44, dy: -74, rot: '-12deg' },
  { emoji: '🚀', dx: 46, dy: -72, rot: '14deg' },
  { emoji: '💥', dx: -16, dy: 68, rot: '-8deg' },
  { emoji: '✨', dx: 22, dy: 66, rot: '12deg' },
];

const SERRATED_COUNT = 22;

function SerratedEdge({ position }: { position: 'top' | 'bottom' }) {
  return (
    <View
      pointerEvents="none"
      style={[styles.serratedRow, position === 'top' ? styles.serratedTop : styles.serratedBottom]}>
      {Array.from({ length: SERRATED_COUNT }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.serratedTooth,
            position === 'top' ? styles.serratedToothTop : styles.serratedToothBottom,
          ]}
        />
      ))}
    </View>
  );
}

interface ReceiptRowSpec {
  left: string;
  right: string;
}

interface TypedRowState {
  visible: boolean;
  leftText: string;
  rightText: string;
  cursorSide: 'left' | 'right' | null;
  done: boolean;
}

function formatReceiptMoney(amount: number, symbol: string, compact: boolean): string {
  const rounded = Math.round(amount);
  return compact ? `${symbol}${rounded.toLocaleString()}` : `${symbol}${rounded.toLocaleString()}.00`;
}

function useRowTypewriter(
  rows: ReceiptRowSpec[],
  active: boolean,
  speedMs = 15
): { typedRows: TypedRowState[]; count: number; done: boolean } {
  const totalChars = useMemo(
    () => rows.reduce((sum, r) => sum + r.left.length + r.right.length, 0),
    [rows]
  );
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!active) {
      setCount(0);
      return;
    }
    let idx = 0;
    setCount(0);
    const timer = setInterval(() => {
      idx += 1;
      if (idx >= totalChars) {
        setCount(totalChars);
        clearInterval(timer);
      } else {
        setCount(idx);
      }
    }, speedMs);

    return () => clearInterval(timer);
  }, [totalChars, active, speedMs]);

  const typedRows = useMemo<TypedRowState[]>(() => {
    let offset = 0;
    return rows.map((row, idx) => {
      const rowLen = row.left.length + row.right.length;
      const start = offset;
      offset += rowLen;

      const localChars = Math.max(0, Math.min(rowLen, count - start));
      const rowStarted = active && (idx === 0 || count >= start);
      const rowDone = localChars >= rowLen;
      const isCurrentlyTyping = rowStarted && !rowDone;
      const cursorSide: 'left' | 'right' | null = isCurrentlyTyping
        ? localChars < row.left.length
          ? 'left'
          : 'right'
        : null;

      return {
        visible: rowStarted,
        leftText: row.left.slice(0, Math.min(row.left.length, localChars)),
        rightText:
          localChars > row.left.length
            ? row.right.slice(0, localChars - row.left.length)
            : '',
        cursorSide,
        done: rowDone,
      };
    });
  }, [rows, count, active]);

  return { typedRows, count, done: count >= totalChars };
}

export function ThermalReceipt({
  name,
  city,
  currencySymbol,
  weeklySpend,
  flightCost = 95,
  revealedSavings,
  active = true,
}: ThermalReceiptProps) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const paperFeedY = useRef(new Animated.Value(-48)).current;
  const paperRecoilY = useRef(new Animated.Value(0)).current;
  const paperOpacity = useRef(new Animated.Value(0)).current;
  const paperShakeX = useRef(new Animated.Value(0)).current;

  const logoScale = useRef(new Animated.Value(0.4)).current;
  const logoRotate = useRef(new Animated.Value(-1)).current;

  const cursorOpacity = useRef(new Animated.Value(1)).current;

  const ouchScale = useRef(new Animated.Value(0)).current;
  const ouchOpacity = useRef(new Animated.Value(0)).current;

  const savedStampScale = useRef(new Animated.Value(0)).current;
  const savedStampOpacity = useRef(new Animated.Value(0)).current;
  const savedStampRotate = useRef(new Animated.Value(-1)).current;
  const savedPulse = useRef(new Animated.Value(1)).current;
  const shineX = useRef(new Animated.Value(-220)).current;
  const guideOpacity = useRef(new Animated.Value(0)).current;
  const guideTranslateY = useRef(new Animated.Value(16)).current;

  const burstProgress = useRef(new Animated.Value(0)).current;
  const burstOpacity = useRef(new Animated.Value(0)).current;

  const [savingsTypeActive, setSavingsTypeActive] = useState(false);
  const [displaySaved, setDisplaySaved] = useState(0);

  const hasShakenRef = useRef(false);
  const hasSlammedRef = useRef(false);

  const threeYearTotal = weeklySpend * 52 * 3;
  const withSnitchTotal = Math.round(threeYearTotal * 0.7);
  const totalSaved = threeYearTotal - withSnitchTotal;
  const freeWeeks = Math.max(8, Math.round(totalSaved / Math.max(1, weeklySpend)));
  const flights = Math.max(4, Math.round(totalSaved / Math.max(1, flightCost)));
  const isCompactMoney = weeklySpend >= 500 || threeYearTotal >= 10000;

  const { dateStr, timeStr } = useMemo(() => {
    const now = new Date();
    return {
      dateStr: now.toLocaleDateString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric',
      }),
      timeStr: now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }, []);

  const block1Rows = useMemo<ReceiptRowSpec[]>(
    () => [
      {
        left: 'WEEKLY GROCERIES',
        right: formatReceiptMoney(weeklySpend, currencySymbol, isCompactMoney),
      },
      { left: 'x WEEKS IN A YEAR', right: 'x 52' },
      { left: 'x YEARS OF UNI', right: 'x 3' },
    ],
    [weeklySpend, currencySymbol, isCompactMoney]
  );

  const totalRows = useMemo<ReceiptRowSpec[]>(
    () => [
      {
        left: 'TOTAL SPENT',
        right: formatReceiptMoney(threeYearTotal, currencySymbol, isCompactMoney),
      },
    ],
    [threeYearTotal, currencySymbol, isCompactMoney]
  );

  const savingsRows = useMemo<ReceiptRowSpec[]>(
    () => [
      {
        left: 'EST. WITH SNATCH',
        right: formatReceiptMoney(withSnitchTotal, currencySymbol, isCompactMoney),
      },
      {
        left: 'SAVE UP TO (-30%)',
        right: `-${formatReceiptMoney(totalSaved, currencySymbol, isCompactMoney)}`,
      },
    ],
    [withSnitchTotal, totalSaved, currencySymbol, isCompactMoney]
  );

  const line1 = useRowTypewriter(block1Rows, active, 24);
  const line2 = useRowTypewriter(totalRows, active && line1.done, 28);
  const line3 = useRowTypewriter(savingsRows, active && savingsTypeActive, 24);

  // Initial thermal printer paper feed + blinking cursor + logo bounce (gated by `active`)
  useEffect(() => {
    if (!active) {
      paperFeedY.setValue(-48);
      paperRecoilY.setValue(0);
      paperOpacity.setValue(0);
      paperShakeX.setValue(0);
      logoScale.setValue(0.4);
      logoRotate.setValue(-1);
      ouchOpacity.setValue(0);
      ouchScale.setValue(0);
      hasShakenRef.current = false;
      hasSlammedRef.current = false;
      setSavingsTypeActive(false);
      setDisplaySaved(0);
      return;
    }

    Animated.parallel([
      Animated.spring(paperFeedY, {
        toValue: 0,
        friction: 7,
        tension: 75,
        useNativeDriver: true,
      }),
      Animated.timing(paperOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 5,
        tension: 120,
        delay: 90,
        useNativeDriver: true,
      }),
      Animated.spring(logoRotate, {
        toValue: 0,
        friction: 5,
        tension: 110,
        delay: 90,
        useNativeDriver: true,
      }),
    ]).start();

    const cursorLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, {
          toValue: 0.15,
          duration: 340,
          useNativeDriver: true,
        }),
        Animated.timing(cursorOpacity, {
          toValue: 1,
          duration: 340,
          useNativeDriver: true,
        }),
      ])
    );
    cursorLoop.start();

    return () => {
      cursorLoop.stop();
    };
  }, [
    active,
    cursorOpacity,
    logoRotate,
    logoScale,
    ouchOpacity,
    ouchScale,
    paperFeedY,
    paperOpacity,
    paperRecoilY,
    paperShakeX,
  ]);

  // Shock impact shake + FULL PRICE rubber stamp slam when TOTAL SPENT finishes printing
  useEffect(() => {
    if (!active || !line2.done || hasShakenRef.current) return;
    hasShakenRef.current = true;

    scrollRef.current?.scrollToEnd({ animated: true });
    const delayTimer = setTimeout(() => {
      Animated.parallel([
        Animated.sequence([
          Animated.timing(paperShakeX, { toValue: -6, duration: 45, useNativeDriver: true }),
          Animated.timing(paperShakeX, { toValue: 6, duration: 45, useNativeDriver: true }),
          Animated.timing(paperShakeX, { toValue: -4, duration: 40, useNativeDriver: true }),
          Animated.timing(paperShakeX, { toValue: 4, duration: 40, useNativeDriver: true }),
          Animated.timing(paperShakeX, { toValue: 0, duration: 35, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.parallel([
            Animated.timing(ouchOpacity, { toValue: 1, duration: 90, useNativeDriver: true }),
            Animated.timing(ouchScale, { toValue: 2.2, duration: 1, useNativeDriver: true }),
          ]),
          Animated.spring(ouchScale, {
            toValue: 1,
            friction: 5,
            tension: 140,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    }, 220);

    return () => clearTimeout(delayTimer);
  }, [active, line2.done, ouchOpacity, ouchScale, paperShakeX]);

  // Scroll down immediately on "What can I do?" BEFORE typing the -30% subtraction
  useEffect(() => {
    if (!revealedSavings || !active) {
      setSavingsTypeActive(false);
      setDisplaySaved(0);
      hasSlammedRef.current = false;
      savedStampScale.setValue(0);
      savedStampOpacity.setValue(0);
      savedPulse.setValue(1);
      shineX.setValue(-220);
      guideOpacity.setValue(0);
      guideTranslateY.setValue(16);
      paperRecoilY.setValue(0);
      return;
    }

    const rafId = requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    const immediateScrollTimer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 40);
    const typeDelayTimer = setTimeout(() => {
      setSavingsTypeActive(true);
    }, 340);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(immediateScrollTimer);
      clearTimeout(typeDelayTimer);
    };
  }, [
    active,
    guideOpacity,
    guideTranslateY,
    paperRecoilY,
    revealedSavings,
    savedPulse,
    savedStampOpacity,
    savedStampScale,
    shineX,
  ]);

  // Keep scrolling cleanly as savings subtraction types out and reveals
  useEffect(() => {
    if (!revealedSavings || !active) return;
    const rafId = requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 50);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(t);
    };
  }, [active, revealedSavings, savingsTypeActive, line3.count, line3.done]);

  // High-energy savings slam + odometer count-up + receipt recoil + 10-particle burst + shine sweep
  useEffect(() => {
    if (!active || !revealedSavings || !savingsTypeActive || !line3.done || hasSlammedRef.current) {
      return;
    }
    hasSlammedRef.current = true;

    let pulseLoop: Animated.CompositeAnimation | null = null;
    let shineLoop: Animated.CompositeAnimation | null = null;
    let countRafId: number | null = null;

    scrollRef.current?.scrollToEnd({ animated: true });

    const slamTimer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });

      const countStart = Date.now();
      const countDuration = 720;
      const tickCount = () => {
        const elapsed = Date.now() - countStart;
        const progress = Math.min(1, elapsed / countDuration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplaySaved(Math.round(totalSaved * eased));
        if (progress < 1) {
          countRafId = requestAnimationFrame(tickCount);
        } else {
          setDisplaySaved(totalSaved);
        }
      };
      countRafId = requestAnimationFrame(tickCount);

      savedStampOpacity.setValue(1);
      savedStampScale.setValue(1.75);
      savedStampRotate.setValue(-1);
      burstProgress.setValue(0);
      burstOpacity.setValue(1);
      shineX.setValue(-220);

      Animated.parallel([
        Animated.spring(savedStampScale, {
          toValue: 0.9,
          friction: 4,
          tension: 200,
          useNativeDriver: true,
        }),
        Animated.timing(savedStampRotate, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.back(2.0)),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(paperRecoilY, { toValue: 9, duration: 45, useNativeDriver: true }),
          Animated.timing(paperRecoilY, { toValue: -4, duration: 55, useNativeDriver: true }),
          Animated.timing(paperRecoilY, { toValue: 2, duration: 50, useNativeDriver: true }),
          Animated.timing(paperRecoilY, { toValue: 0, duration: 60, useNativeDriver: true }),
        ]),
        Animated.timing(burstProgress, {
          toValue: 1,
          duration: 720,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(320),
          Animated.timing(burstOpacity, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.delay(180),
          Animated.parallel([
            Animated.timing(guideOpacity, {
              toValue: 1,
              duration: 240,
              useNativeDriver: true,
            }),
            Animated.spring(guideTranslateY, {
              toValue: 0,
              friction: 7,
              tension: 110,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]).start(() => {
        Animated.spring(savedStampScale, {
          toValue: 1.04,
          friction: 5,
          tension: 160,
          useNativeDriver: true,
        }).start(() => {
          Animated.spring(savedStampScale, {
            toValue: 1,
            friction: 6,
            tension: 130,
            useNativeDriver: true,
          }).start(() => {
            pulseLoop = Animated.loop(
              Animated.sequence([
                Animated.timing(savedPulse, {
                  toValue: 1.038,
                  duration: 600,
                  easing: Easing.inOut(Easing.ease),
                  useNativeDriver: true,
                }),
                Animated.timing(savedPulse, {
                  toValue: 1,
                  duration: 600,
                  easing: Easing.inOut(Easing.ease),
                  useNativeDriver: true,
                }),
              ])
            );
            pulseLoop.start();

            shineLoop = Animated.loop(
              Animated.sequence([
                Animated.timing(shineX, {
                  toValue: 340,
                  duration: 720,
                  easing: Easing.inOut(Easing.ease),
                  useNativeDriver: true,
                }),
                Animated.delay(1500),
                Animated.timing(shineX, {
                  toValue: -220,
                  duration: 0,
                  useNativeDriver: true,
                }),
              ])
            );
            shineLoop.start();
          });
        });
      });
    }, 60);

    return () => {
      clearTimeout(slamTimer);
      if (countRafId !== null) cancelAnimationFrame(countRafId);
      pulseLoop?.stop();
      shineLoop?.stop();
    };
  }, [
    active,
    burstOpacity,
    burstProgress,
    guideOpacity,
    guideTranslateY,
    line3.done,
    paperRecoilY,
    revealedSavings,
    savedPulse,
    savedStampOpacity,
    savedStampRotate,
    savedStampScale,
    savingsTypeActive,
    shineX,
    totalSaved,
  ]);

  const logoSpinDeg = logoRotate.interpolate({
    inputRange: [-1, 0],
    outputRange: ['-16deg', '0deg'],
  });

  const savedStampTiltDeg = savedStampRotate.interpolate({
    inputRange: [-1, 0],
    outputRange: ['-8deg', '-2deg'],
  });

  return (
    <View style={styles.printerStage}>
      <View style={styles.printerSlot}>
        <View style={styles.printerSlotInner} />
      </View>

      <Animated.View
        style={[
          styles.paper,
          STICKER_CARD,
          {
            opacity: paperOpacity,
            transform: [
              { translateY: Animated.add(paperFeedY, paperRecoilY) },
              { translateX: paperShakeX },
            ],
          },
        ]}>
        <SerratedEdge position="top" />

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={styles.scrollBody}>
          <View style={styles.logoWrap}>
            <Animated.View
              style={[
                styles.utensilCircle,
                {
                  transform: [{ scale: logoScale }, { rotate: logoSpinDeg }],
                },
              ]}>
              <Ionicons name="restaurant-outline" size={26} color={SnitchTheme.ink} />
            </Animated.View>
            <Text style={styles.bistroTitle}>SNATCH</Text>
            <Text style={styles.addressLine}>{city || 'Campus Market'} · Uni District</Text>
            <Text style={styles.addressLine}>3-YEAR GROCERY CHECK #042</Text>
          </View>

          <View style={styles.dashedLine} />

          <View style={styles.metaRow}>
            <Text style={styles.monoSmall}>DATE: {dateStr}</Text>
            <Text style={styles.monoSmall}>TIME: {timeStr}</Text>
          </View>
          <Text style={styles.monoSmall}>STUDENT: {(name || 'CHEF').toUpperCase()}</Text>
          <Text style={styles.monoSmall}>STATUS: FULL-PRICE CHECK</Text>

          <View style={styles.dashedLine} />

          <View style={styles.rowsBlock}>
            {line1.typedRows.map((row, idx) =>
              row.visible ? (
                <View key={`b1-${idx}`} style={styles.receiptRow}>
                  <Text
                    style={styles.receiptRowLeft}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}>
                    {row.leftText}
                    {row.cursorSide === 'left' ? (
                      <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                    ) : null}
                  </Text>
                  <Text
                    style={styles.receiptRowRight}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.62}>
                    {row.rightText}
                    {row.cursorSide === 'right' ? (
                      <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                    ) : null}
                  </Text>
                </View>
              ) : null
            )}
          </View>

          {active && line1.done ? (
            <>
              <View style={styles.solidLine} />
              <View style={styles.totalRow}>
                {line2.typedRows[0]?.visible ? (
                  <View style={styles.receiptRow}>
                    <Text
                      style={styles.totalRowLeft}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.72}>
                      {line2.typedRows[0].leftText}
                      {line2.typedRows[0].cursorSide === 'left' ? (
                        <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                      ) : null}
                    </Text>
                    <Text
                      style={styles.totalRowRight}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}>
                      {line2.typedRows[0].rightText}
                      {line2.typedRows[0].cursorSide === 'right' ? (
                        <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                      ) : null}
                    </Text>
                  </View>
                ) : null}

                {line2.done ? (
                  <Animated.View
                    style={[
                      styles.fullPriceStamp,
                      STICKER_SM,
                      {
                        opacity: ouchOpacity,
                        transform: [{ scale: ouchScale }, { rotate: '-4deg' }],
                      },
                    ]}>
                    <Text style={styles.fullPriceStampText}>FULL PRICE</Text>
                  </Animated.View>
                ) : null}
              </View>
            </>
          ) : null}

          {active && revealedSavings ? (
            <View style={styles.savingsSection}>
              <View style={styles.dashedLine} />
              {line3.typedRows[0]?.visible ? (
                <View style={styles.receiptRow}>
                  <Text
                    style={styles.savingsRowLeft}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}>
                    {line3.typedRows[0].leftText}
                    {line3.typedRows[0].cursorSide === 'left' ? (
                      <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                    ) : null}
                  </Text>
                  <Text
                    style={styles.savingsRowRight}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}>
                    {line3.typedRows[0].rightText}
                    {line3.typedRows[0].cursorSide === 'right' ? (
                      <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                    ) : null}
                  </Text>
                </View>
              ) : null}

              {line3.typedRows[1]?.visible ? (
                <>
                  <View style={styles.dashedLine} />
                  <View style={styles.receiptRow}>
                    <Text
                      style={styles.savingsRowLeft}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.72}>
                      {line3.typedRows[1].leftText}
                      {line3.typedRows[1].cursorSide === 'left' ? (
                        <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                      ) : null}
                    </Text>
                    <Text
                      style={styles.savingsRowRight}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}>
                      {line3.typedRows[1].rightText}
                      {line3.typedRows[1].cursorSide === 'right' ? (
                        <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                      ) : null}
                    </Text>
                  </View>
                </>
              ) : null}

              <View style={styles.savingsStage}>
                {savingsTypeActive && line3.done ? (
                  <View style={styles.afterTyping}>
                    <View style={styles.stampBurstContainer}>
                      {BURST_PARTICLES.map((p, idx) => {
                        const tx = burstProgress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, p.dx],
                        });
                        const ty = burstProgress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, p.dy],
                        });
                        const pScale = burstProgress.interpolate({
                          inputRange: [0, 0.35, 1],
                          outputRange: [0.3, 1.35, 0.9],
                        });
                        return (
                          <Animated.Text
                            key={idx}
                            pointerEvents="none"
                            style={[
                              styles.burstParticle,
                              {
                                opacity: burstOpacity,
                                transform: [
                                  { translateX: tx },
                                  { translateY: ty },
                                  { scale: pScale },
                                  { rotate: p.rot },
                                ],
                              },
                            ]}>
                            {p.emoji}
                          </Animated.Text>
                        );
                      })}

                      <Animated.View
                        style={[
                          styles.savedStamp,
                          STICKER_SM,
                          {
                            opacity: savedStampOpacity,
                            transform: [
                              { scale: Animated.multiply(savedStampScale, savedPulse) },
                              { rotate: savedStampTiltDeg },
                            ],
                          },
                        ]}>
                        <View style={styles.savedStampClip}>
                          <Animated.View
                            pointerEvents="none"
                            style={[
                              styles.shineBar,
                              {
                                transform: [{ translateX: shineX }, { rotate: '22deg' }],
                              },
                            ]}
                          />
                          <Text style={styles.savedStampKicker}>YOU CAN SAVE UP TO</Text>
                          <Text
                            style={styles.savedStampAmount}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.52}>
                            {currencySymbol}
                            {displaySaved.toLocaleString()}
                          </Text>
                          <View style={styles.savedStampBadge}>
                            <Text style={styles.savedStampBadgeText}>WITH SNATCH</Text>
                          </View>
                        </View>
                      </Animated.View>
                    </View>

                    <Animated.View
                      style={[
                        styles.guideWrap,
                        {
                          opacity: guideOpacity,
                          transform: [{ translateY: guideTranslateY }],
                        },
                      ]}>
                      <View style={styles.guideBox}>
                        <View style={styles.dashedLineFull} />
                        <Text style={styles.guideTitle}>SAVINGS GUIDE:</Text>
                        <Text style={styles.guideBody}>
                          {flights} weekend flights  ·  {freeWeeks} free grocery weeks
                        </Text>
                        <View style={styles.dashedLineFull} />
                      </View>

                      <Text style={styles.signatureLine}>
                        SIGNATURE: _______________________
                      </Text>
                    </Animated.View>
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}
        </ScrollView>

        <SerratedEdge position="bottom" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  printerStage: {
    flex: 1,
    width: '100%',
    marginTop: 8,
    alignItems: 'center',
  },
  printerSlot: {
    width: '92%',
    height: 12,
    borderRadius: 999,
    backgroundColor: SnitchTheme.ink,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    marginBottom: -6,
  },
  printerSlotInner: {
    width: '88%',
    height: 4,
    borderRadius: 999,
    backgroundColor: '#25284E',
  },
  paper: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
  },
  serratedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    overflow: 'hidden',
    height: 7,
  },
  serratedTop: {
    backgroundColor: SnitchTheme.bg,
  },
  serratedBottom: {
    backgroundColor: SnitchTheme.bg,
  },
  serratedTooth: {
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
  },
  serratedToothTop: {
    marginTop: 3,
  },
  serratedToothBottom: {
    marginTop: -8,
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 24,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 8,
  },
  utensilCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: SnitchTheme.ink,
    backgroundColor: SnitchTheme.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  bistroTitle: {
    fontFamily: MONO,
    fontSize: 19,
    fontWeight: '900',
    color: SnitchTheme.ink,
    letterSpacing: 1,
  },
  addressLine: {
    fontFamily: MONO,
    fontSize: 12,
    color: SnitchTheme.muted,
    marginTop: 2,
  },
  dashedLine: {
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderTopColor: '#9CA3AF',
    marginVertical: 9,
  },
  solidLine: {
    borderTopWidth: 1.5,
    borderTopColor: SnitchTheme.ink,
    marginVertical: 9,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  monoSmall: {
    fontFamily: MONO,
    fontSize: 11.5,
    lineHeight: 18,
    color: SnitchTheme.ink,
  },
  rowsBlock: {
    gap: 2,
  },
  receiptRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 10,
  },
  receiptRowLeft: {
    flexShrink: 1,
    fontFamily: MONO,
    fontSize: 13,
    lineHeight: 22,
    color: SnitchTheme.ink,
    fontWeight: '700',
  },
  receiptRowRight: {
    flexShrink: 0,
    maxWidth: '52%',
    textAlign: 'right',
    fontFamily: MONO,
    fontSize: 13,
    lineHeight: 22,
    color: SnitchTheme.ink,
    fontWeight: '800',
  },
  totalRow: {
    width: '100%',
    gap: 8,
    alignItems: 'stretch',
  },
  totalRowLeft: {
    flexShrink: 1,
    fontFamily: MONO,
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  totalRowRight: {
    flexShrink: 0,
    maxWidth: '58%',
    textAlign: 'right',
    fontFamily: MONO,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  fullPriceStamp: {
    alignSelf: 'flex-end',
    backgroundColor: SnitchTheme.pink,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  fullPriceStampText: {
    fontFamily: MONO,
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  savingsSection: {
    marginTop: 4,
  },
  savingsRowLeft: {
    flexShrink: 1,
    fontFamily: MONO,
    fontSize: 13,
    lineHeight: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  savingsRowRight: {
    flexShrink: 0,
    maxWidth: '58%',
    textAlign: 'right',
    fontFamily: MONO,
    fontSize: 13.5,
    lineHeight: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  savingsStage: {
    minHeight: 265,
    width: '100%',
  },
  afterTyping: {
    marginTop: 12,
    gap: 10,
    alignItems: 'center',
  },
  stampBurstContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  burstParticle: {
    position: 'absolute',
    fontSize: 22,
    zIndex: 5,
  },
  savedStamp: {
    width: '100%',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 18,
  },
  savedStampClip: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  shineBar: {
    position: 'absolute',
    top: -30,
    bottom: -30,
    left: 0,
    width: 54,
    backgroundColor: 'rgba(255,255,255,0.52)',
  },
  savedStampKicker: {
    fontFamily: MONO,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
    color: SnitchTheme.ink,
    marginBottom: 2,
  },
  savedStampAmount: {
    fontFamily: MONO,
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: SnitchTheme.ink,
  },
  savedStampBadge: {
    backgroundColor: SnitchTheme.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginTop: 6,
  },
  savedStampBadgeText: {
    fontFamily: MONO,
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.lime,
    letterSpacing: 1.4,
  },
  guideWrap: {
    width: '100%',
    alignItems: 'center',
  },
  guideBox: {
    width: '100%',
    alignItems: 'center',
  },
  dashedLineFull: {
    width: '100%',
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderTopColor: '#9CA3AF',
    marginVertical: 4,
  },
  guideTitle: {
    fontFamily: MONO,
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 3,
  },
  guideBody: {
    fontFamily: MONO,
    fontSize: 11.5,
    color: SnitchTheme.ink,
    textAlign: 'center',
    marginVertical: 3,
  },
  signatureLine: {
    fontFamily: MONO,
    fontSize: 12,
    color: SnitchTheme.ink,
    marginTop: 4,
  },
});
