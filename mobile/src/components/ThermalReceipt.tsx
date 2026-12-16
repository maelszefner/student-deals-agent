import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';

const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

interface ThermalReceiptProps {
  name: string;
  city: string;
  currencySymbol: string;
  weeklySpend: number;
  revealedSavings: boolean;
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

  const threeYearTotal = weeklySpend * 52 * 3;
  const withSnitchTotal = Math.round(threeYearTotal * 0.7);
  const totalSaved = threeYearTotal - withSnitchTotal;
  const freeWeeks = Math.max(8, Math.round(totalSaved / Math.max(1, weeklySpend)));
  const flights = Math.max(5, Math.round(totalSaved / 95));

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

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

  const line1 = useTypewriter(block1Target, true, 16);
  const line2 = useTypewriter(totalLineTarget, line1.done, 18);
  const line3 = useTypewriter(savingsBlockTarget, revealedSavings, 16);

  useEffect(() => {
    if (revealedSavings) {
      const t = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 150);
      return () => clearTimeout(t);
    }
  }, [revealedSavings, line3.text]);

  return (
    <View style={[styles.paper, STICKER_CARD]}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}>
        <View style={styles.logoWrap}>
          <View style={styles.utensilCircle}>
            <Ionicons name="restaurant-outline" size={26} color={SnitchTheme.ink} />
          </View>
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
          {!line1.done ? '▌' : ''}
        </Text>

        {line1.done ? (
          <>
            <View style={styles.solidLine} />
            <Text style={styles.monoTotal}>
              {line2.text}
              {!line2.done ? '▌' : ''}
            </Text>
          </>
        ) : null}

        {revealedSavings ? (
          <View style={styles.savingsSection}>
            <View style={styles.dashedLine} />
            <Text style={styles.monoSavings}>
              {line3.text}
              {!line3.done ? '▌' : ''}
            </Text>

            {line3.done ? (
              <View style={styles.afterTyping}>
                <View style={[styles.savedStamp, STICKER_SM]}>
                  <Text style={styles.savedStampAmount}>
                    {currencySymbol}
                    {totalSaved.toLocaleString()} SAVED
                  </Text>
                  <Text style={styles.savedStampSub}>WITH DEAL SNITCH</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    marginTop: 12,
    overflow: 'hidden',
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 10,
  },
  utensilCircle: {
    width: 52,
    height: 52,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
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
    marginVertical: 10,
  },
  solidLine: {
    borderTopWidth: 1.5,
    borderTopColor: SnitchTheme.ink,
    marginVertical: 10,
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
  monoTotal: {
    fontFamily: MONO,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
