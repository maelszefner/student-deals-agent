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
  revealedSavings: boolean;
}

const BURST_PARTICLES = [
  { emoji: '💸', dx: -95, dy: -46, rot: '-18deg' },
  { emoji: '✨', dx: 92, dy: -44, rot: '16deg' },
  { emoji: '🔥', dx: -110, dy: 8, rot: '-10deg' },
  { emoji: '🎉', dx: 108, dy: 10, rot: '14deg' },
  { emoji: '⚡', dx: -68, dy: 48, rot: '-22deg' },
  { emoji: '🛒', dx: 70, dy: 48, rot: '20deg' },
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

function useTypewriter(target: string, active: boolean, speedMs = 18) {
  const [text, setText] = useState('');

  useEffect(() => {
    if (!active) {
      setText('');
      return;
    }
    let idx = 0;
    setText('');
    const timer = setInterval(() => {
      idx += 2;
      if (idx >= target.length) {
        setText(target);
        clearInterval(timer);
      } else {
        setText(target.slice(0, idx));
      }
    }, speedMs);

    return () => clearInterval(timer);
  }, [target, active, speedMs]);

  return { text, done: text.length >= target.length };
}

export function ThermalReceipt({
  name,
  city,
  currencySymbol,
  weeklySpend,
  revealedSavings,
}: ThermalReceiptProps) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const paperFeedY = useRef(new Animated.Value(-42)).current;
  const paperOpacity = useRef(new Animated.Value(0)).current;
  const paperShakeX = useRef(new Animated.Value(0)).current;

  const logoScale = useRef(new Animated.Value(0.4)).current;
  const logoRotate = useRef(new Animated.Value(-1)).current;

  const cursorOpacity = useRef(new Animated.Value(1)).current;

  const ouchScale = useRef(new Animated.Value(0)).current;
  const ouchOpacity = useRef(new Animated.Value(0)).current;

  const savedStampScale = useRef(new Animated.Value(0)).current;
  const savedStampRotate = useRef(new Animated.Value(-1)).current;
  const savedPulse = useRef(new Animated.Value(1)).current;

  const burstProgress = useRef(new Animated.Value(0)).current;
  const burstOpacity = useRef(new Animated.Value(0)).current;

  const hasShakenRef = useRef(false);
  const hasSlammedRef = useRef(false);

  const threeYearTotal = weeklySpend * 52 * 3;
  const withSnitchTotal = Math.round(threeYearTotal * 0.7);
  const totalSaved = threeYearTotal - withSnitchTotal;
  const freeWeeks = Math.max(8, Math.round(totalSaved / Math.max(1, weeklySpend)));
  const flights = Math.max(5, Math.round(totalSaved / 95));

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

  const block1Target = [
    `WEEKLY GROCERIES        ${currencySymbol}${weeklySpend}.00`,
    `x WEEKS IN A YEAR          x 52`,
    `x YEARS OF UNI              x 3`,
  ].join('\n');

  const totalLineTarget = `TOTAL SPENT          ${currencySymbol}${threeYearTotal.toLocaleString()}.00`;

  const savingsBlockTarget = [
    `SNITCH BUDGET (-30%) -${currencySymbol}${withSnitchTotal.toLocaleString()}.00`,
    `--------------------------------`,
    `YOU SAVED             ${currencySymbol}${totalSaved.toLocaleString()}.00`,
  ].join('\n');

  const line1 = useTypewriter(block1Target, true, 14);
  const line2 = useTypewriter(totalLineTarget, line1.done, 16);
  const line3 = useTypewriter(savingsBlockTarget, revealedSavings, 15);

  // Initial thermal printer paper feed + blinking cursor + logo bounce
  useEffect(() => {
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
  }, [cursorOpacity, logoRotate, logoScale, paperFeedY, paperOpacity]);

  // Shock impact shake + FULL PRICE rubber stamp slam when TOTAL SPENT finishes printing
  useEffect(() => {
    if (!line2.done || hasShakenRef.current) return;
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
    }, 120);

    return () => clearTimeout(delayTimer);
  }, [line2.done, ouchOpacity, ouchScale, paperShakeX]);

  // Keep scrolling cleanly right away as savings reveal begins and types out
  useEffect(() => {
    if (!revealedSavings) return;
    const rafId = requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(t);
    };
  }, [revealedSavings, line3.text, line3.done]);

  // High-energy savings slam + 6-particle burst + living pulse (after scrolling down)
  useEffect(() => {
    if (!revealedSavings || !line3.done || hasSlammedRef.current) return;
    hasSlammedRef.current = true;

    let pulseLoop: Animated.CompositeAnimation | null = null;
    scrollRef.current?.scrollToEnd({ animated: true });

    const slamTimer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
      savedStampScale.setValue(2.3);
      savedStampRotate.setValue(-1);
      burstProgress.setValue(0);
      burstOpacity.setValue(1);

      Animated.parallel([
        Animated.spring(savedStampScale, {
          toValue: 0.94,
          friction: 5,
          tension: 160,
          useNativeDriver: true,
        }),
        Animated.timing(savedStampRotate, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.back(1.6)),
          useNativeDriver: true,
        }),
        Animated.timing(burstProgress, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(280),
          Animated.timing(burstOpacity, {
            toValue: 0,
            duration: 380,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        Animated.spring(savedStampScale, {
          toValue: 1,
          friction: 6,
          tension: 120,
          useNativeDriver: true,
        }).start(() => {
          pulseLoop = Animated.loop(
            Animated.sequence([
              Animated.timing(savedPulse, {
                toValue: 1.028,
                duration: 700,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
              Animated.timing(savedPulse, {
                toValue: 1,
                duration: 700,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
            ])
          );
          pulseLoop.start();
        });
      });
    }, 240);

    return () => {
      clearTimeout(slamTimer);
      pulseLoop?.stop();
    };
  }, [
    burstOpacity,
    burstProgress,
    line3.done,
    revealedSavings,
    savedPulse,
    savedStampRotate,
    savedStampScale,
  ]);

  const logoSpinDeg = logoRotate.interpolate({
    inputRange: [-1, 0],
    outputRange: ['-16deg', '0deg'],
  });

  const savedStampTiltDeg = savedStampRotate.interpolate({
    inputRange: [-1, 0],
    outputRange: ['-5deg', '-1.5deg'],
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
            transform: [{ translateY: paperFeedY }, { translateX: paperShakeX }],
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
            <Text style={styles.bistroTitle}>DEAL SNITCH</Text>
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

          <Text style={styles.monoBody}>
            {line1.text}
            {!line1.done ? (
              <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
            ) : null}
          </Text>

          {line1.done ? (
            <>
              <View style={styles.solidLine} />
              <View style={styles.totalRow}>
                <Text style={styles.monoTotal}>
                  {line2.text}
                  {!line2.done ? (
                    <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                  ) : null}
                </Text>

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

          {revealedSavings ? (
            <View style={styles.savingsSection}>
              <View style={styles.dashedLine} />
              <Text style={styles.monoSavings}>
                {line3.text}
                {!line3.done ? (
                  <Animated.Text style={{ opacity: cursorOpacity }}>▌</Animated.Text>
                ) : null}
              </Text>

              {line3.done ? (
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
                        outputRange: [0.3, 1.3, 0.9],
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
                          transform: [
                            { scale: Animated.multiply(savedStampScale, savedPulse) },
                            { rotate: savedStampTiltDeg },
                          ],
                        },
                      ]}>
                      <Text style={styles.savedStampAmount}>
                        {currencySymbol}
                        {totalSaved.toLocaleString()} SAVED
                      </Text>
                      <Text style={styles.savedStampSub}>WITH DEAL SNITCH</Text>
                    </Animated.View>
                  </View>

                  <View style={styles.guideBox}>
                    <Text style={styles.dashedText}>--------------------------------</Text>
                    <Text style={styles.guideTitle}>SAVINGS GUIDE:</Text>
                    <Text style={styles.guideBody}>
                      {flights} weekend flights  ·  {freeWeeks} free grocery weeks
                    </Text>
                    <Text style={styles.dashedText}>--------------------------------</Text>
                  </View>

                  <Text style={styles.signatureLine}>
                    SIGNATURE: _______________________
                  </Text>
                </View>
              ) : null}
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
  monoBody: {
    fontFamily: MONO,
    fontSize: 13.5,
    lineHeight: 22,
    color: SnitchTheme.ink,
    fontWeight: '700',
  },
  totalRow: {
    gap: 8,
    alignItems: 'flex-start',
  },
  monoTotal: {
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
  monoSavings: {
    fontFamily: MONO,
    fontSize: 13.5,
    lineHeight: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
    paddingVertical: 12,
    alignItems: 'center',
  },
  savedStampAmount: {
    fontFamily: MONO,
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  savedStampSub: {
    fontFamily: MONO,
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginTop: 2,
  },
  guideBox: {
    width: '100%',
    alignItems: 'center',
  },
  dashedText: {
    fontFamily: MONO,
    fontSize: 12,
    color: SnitchTheme.muted,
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
