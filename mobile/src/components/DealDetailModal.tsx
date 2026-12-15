import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMoney } from '@/config';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD } from '@/theme';
import type { Deal } from '@/types';

interface DealDetailModalProps {
  deal: Deal | null;
  currency: string;
  onClose: () => void;
}

function MacroBar({
  label,
  grams,
  maxGrams,
  color,
}: {
  label: string;
  grams: number;
  maxGrams: number;
  color: string;
}) {
  const pct = Math.min(100, Math.max(6, Math.round((grams / Math.max(maxGrams, 1)) * 100)));
  return (
    <View style={styles.macroRow}>
      <View style={styles.macroLabelRow}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroValue}>{grams.toFixed(1)} g</Text>
      </View>
      <View style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function DealDetailModal({ deal, currency, onClose }: DealDetailModalProps) {
  const insets = useSafeAreaInsets();

  if (!deal) return null;

  const storeSticker = getStoreStickerStyle(deal.supermarket);
  const savedAmount = Math.max(0, deal.originalPrice - deal.salePrice);

  const handleOpenFlyer = async () => {
    if (!deal.sourceUrl) {
      Alert.alert('No Flyer Link', 'No direct flyer URL was provided for this item.');
      return;
    }
    await WebBrowser.openBrowserAsync(deal.sourceUrl);
  };

  return (
    <Modal visible={Boolean(deal)} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              paddingTop: Math.max(insets.top, 16) + 8,
              paddingBottom: Math.max(insets.bottom, 20) + 12,
            },
          ]}>
          <View style={styles.topBar}>
            <View style={styles.badgesRow}>
              <View style={[styles.stickerPill, STICKER_CARD, { backgroundColor: storeSticker.bg }]}>
                <Text style={[styles.stickerPillText, { color: storeSticker.text }]}>
                  {deal.supermarket.toUpperCase()}
                </Text>
              </View>
              <View
                style={[
                  styles.stickerPill,
                  STICKER_CARD,
                  {
                    backgroundColor:
                      deal.discountPercent >= 40 ? SnitchTheme.pink : SnitchTheme.lime,
                  },
                ]}>
                <Text
                  style={[
                    styles.stickerPillText,
                    { color: deal.discountPercent >= 40 ? '#FFFFFF' : SnitchTheme.textDark },
                  ]}>
                  -{deal.discountPercent}% OFF
                </Text>
              </View>
            </View>

            <Pressable onPress={onClose} style={[styles.closeBtn, STICKER_CARD]} hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Text style={styles.itemTitle}>{deal.item}</Text>
            <Text style={styles.brandSub}>
              {deal.specs?.brand ? `${deal.specs.brand} · ` : ''}
              {deal.category}
            </Text>

            <View style={[styles.priceCard, STICKER_CARD]}>
              <View>
                <Text style={styles.priceCaption}>SNITCHED PRICE</Text>
                <View style={styles.pricePair}>
                  <Text style={styles.salePrice}>{formatMoney(deal.salePrice, currency)}</Text>
                  <Text style={styles.originalPrice}>
                    {formatMoney(deal.originalPrice, currency)}
                  </Text>
                </View>
              </View>
              <View style={styles.saveStamp}>
                <Text style={styles.saveStampText}>
                  SAVE {formatMoney(savedAmount, currency)}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionHeader}>PRODUCT SPECS</Text>
            <View style={styles.specsGrid}>
              <View style={[styles.specBox, STICKER_CARD]}>
                <Text style={styles.specLabel}>PACK SIZE</Text>
                <Text style={styles.specValue}>{deal.unit}</Text>
              </View>
              <View style={[styles.specBox, STICKER_CARD]}>
                <Text style={styles.specLabel}>UNIT PRICE</Text>
                <Text style={styles.specValue}>
                  {deal.specs?.pricePerUnit || 'See pack'}
                </Text>
              </View>
              <View style={[styles.specBox, STICKER_CARD]}>
                <Text style={styles.specLabel}>STORAGE</Text>
                <Text style={styles.specValue}>
                  {deal.specs?.storage || 'Standard'}
                </Text>
              </View>
              <View style={[styles.specBox, STICKER_CARD]}>
                <Text style={styles.specLabel}>VALID UNTIL</Text>
                <Text style={styles.specValue}>{deal.validUntil}</Text>
              </View>
            </View>

            {deal.specs?.notes ? (
              <View style={[styles.notesCard, STICKER_CARD]}>
                <Ionicons name="information-circle" size={18} color={SnitchTheme.yellow} />
                <Text style={styles.notesText}>{deal.specs.notes}</Text>
              </View>
            ) : null}

            <View style={styles.macrosHeaderRow}>
              <Text style={styles.sectionHeader}>MACROS (PER 100G)</Text>
              {deal.macros ? (
                <View style={styles.kcalBadge}>
                  <Text style={styles.kcalBadgeText}>{deal.macros.caloriesPer100g} KCAL</Text>
                </View>
              ) : null}
            </View>

            {deal.macros ? (
              <View style={[styles.macrosCard, STICKER_CARD]}>
                <MacroBar
                  label="PROTEIN"
                  grams={deal.macros.proteinG}
                  maxGrams={40}
                  color={SnitchTheme.lime}
                />
                <MacroBar
                  label="CARBS"
                  grams={deal.macros.carbsG}
                  maxGrams={80}
                  color={SnitchTheme.cyan}
                />
                <MacroBar
                  label="FAT"
                  grams={deal.macros.fatG}
                  maxGrams={40}
                  color={SnitchTheme.yellow}
                />
                <MacroBar
                  label="FIBER"
                  grams={deal.macros.fiberG}
                  maxGrams={15}
                  color={SnitchTheme.pink}
                />
              </View>
            ) : (
              <View style={[styles.notesCard, STICKER_CARD]}>
                <Ionicons name="nutrition-outline" size={18} color={SnitchTheme.muted} />
                <Text style={styles.notesText}>
                  Macro breakdown will populate on the next cloud agent refresh.
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={handleOpenFlyer}
              style={[
                styles.flyerBtn,
                STICKER_CARD,
                !deal.sourceUrl && styles.flyerBtnDisabled,
              ]}>
              <Ionicons name="newspaper-outline" size={20} color={SnitchTheme.textDark} />
              <Text style={styles.flyerBtnText}>
                {deal.sourceUrl ? `VIEW ${deal.supermarket.toUpperCase()} FLYER` : 'NO FLYER LINK'}
              </Text>
              <Ionicons name="open-outline" size={18} color={SnitchTheme.textDark} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
    paddingHorizontal: 18,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  stickerPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  stickerPillText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 20,
  },
  itemTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 4,
  },
  brandSub: {
    fontSize: 13,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginBottom: 16,
  },
  priceCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  priceCaption: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    color: SnitchTheme.muted,
    marginBottom: 4,
  },
  pricePair: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  salePrice: {
    fontSize: 30,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  originalPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: SnitchTheme.dim,
    textDecorationLine: 'line-through',
  },
  saveStamp: {
    backgroundColor: SnitchTheme.yellow,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.hardBorder,
  },
  saveStampText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.textDark,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: SnitchTheme.muted,
    marginBottom: 10,
  },
  specsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  specBox: {
    width: '48%',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 20,
    padding: 14,
  },
  specLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.dim,
    marginBottom: 4,
  },
  specValue: {
    fontSize: 14,
    fontWeight: '800',
    color: SnitchTheme.text,
  },
  notesCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: SnitchTheme.surfaceAlt,
    borderRadius: 20,
    padding: 14,
    marginBottom: 20,
  },
  notesText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.text,
    fontWeight: '600',
  },
  macrosHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  kcalBadge: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderWidth: 2,
    borderColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  kcalBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  macrosCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    gap: 12,
  },
  macroRow: {
    gap: 5,
  },
  macroLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: SnitchTheme.muted,
  },
  macroValue: {
    fontSize: 12,
    fontWeight: '800',
    color: SnitchTheme.text,
  },
  macroTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: SnitchTheme.bg,
    borderWidth: 1,
    borderColor: SnitchTheme.border,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: 4,
  },
  footer: {
    paddingTop: 10,
  },
  flyerBtn: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  flyerBtnDisabled: {
    opacity: 0.5,
  },
  flyerBtnText: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: SnitchTheme.textDark,
  },
});
