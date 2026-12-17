import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMoney } from '@/config';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Deal, Flyer } from '@/types';

interface DealDetailModalProps {
  deal: Deal | null;
  currency: string;
  matchingFlyer?: Flyer | null;
  isSaved?: boolean;
  onToggleSave?: (deal: Deal) => void;
  onOpenInAppFlyer?: (flyer: Flyer) => void;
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
  const pct = Math.min(100, Math.max(8, Math.round((grams / Math.max(maxGrams, 1)) * 100)));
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

export function DealDetailModal({
  deal,
  currency,
  matchingFlyer,
  isSaved = false,
  onToggleSave,
  onOpenInAppFlyer,
  onClose,
}: DealDetailModalProps) {
  const insets = useSafeAreaInsets();

  if (!deal) return null;

  const storeSticker = getStoreStickerStyle(deal.supermarket);
  const savedAmount = Math.max(0, deal.originalPrice - deal.salePrice);
  const flyerLink = deal.flyerUrl || deal.sourceUrl || matchingFlyer?.flyerUrl || '';
  const hasInAppPages = Boolean(matchingFlyer && matchingFlyer.pageImages.length > 0 && onOpenInAppFlyer);

  const handleOpenExternalFlyer = async () => {
    const targetUrl = deal.sourceUrl || flyerLink;
    if (!targetUrl) {
      Alert.alert('No Flyer Link', 'No direct flyer URL was provided for this item.');
      return;
    }
    await WebBrowser.openBrowserAsync(targetUrl);
  };

  const handlePrimaryFlyerPress = async () => {
    if (hasInAppPages && matchingFlyer && onOpenInAppFlyer) {
      onClose();
      onOpenInAppFlyer(matchingFlyer);
      return;
    }
    await handleOpenExternalFlyer();
  };

  return (
    <Modal
      visible={Boolean(deal)}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}>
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
              <View style={[styles.stickerPill, STICKER_SM, { backgroundColor: storeSticker.bg }]}>
                <Text style={[styles.stickerPillText, { color: storeSticker.text }]}>
                  {deal.supermarket.toUpperCase()}
                </Text>
              </View>
              <View
                style={[
                  styles.stickerPill,
                  STICKER_SM,
                  {
                    backgroundColor:
                      deal.discountPercent >= 40 ? SnitchTheme.pink : SnitchTheme.lime,
                  },
                ]}>
                <Text
                  style={[
                    styles.stickerPillText,
                    { color: deal.discountPercent >= 40 ? '#FFFFFF' : SnitchTheme.ink },
                  ]}>
                  -{deal.discountPercent}% OFF
                </Text>
              </View>
            </View>

            <View style={styles.topActionsRow}>
              {onToggleSave ? (
                <Pressable
                  onPress={() => onToggleSave(deal)}
                  style={[
                    styles.savePillBtn,
                    STICKER_SM,
                    isSaved && { backgroundColor: SnitchTheme.pink },
                  ]}
                  hitSlop={8}>
                  <Ionicons
                    name={isSaved ? 'heart' : 'heart-outline'}
                    size={16}
                    color={isSaved ? '#FFFFFF' : SnitchTheme.ink}
                  />
                  <Text
                    style={[
                      styles.savePillBtnText,
                      isSaved && { color: '#FFFFFF' },
                    ]}>
                    {isSaved ? 'Saved' : 'Save'}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable onPress={onClose} style={[styles.closeBtn, STICKER_SM]} hitSlop={10}>
                <Ionicons name="close" size={20} color={SnitchTheme.ink} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {deal.imageUrl ? (
              <View style={[styles.productImageCard, STICKER_CARD]}>
                <Image
                  source={{ uri: deal.imageUrl }}
                  style={styles.productImage}
                  resizeMode="contain"
                />
                {deal.isLiveScraped ? (
                  <View style={[styles.liveChip, STICKER_SM]}>
                    <Text style={styles.liveChipText}>LIVE OFFER</Text>
                  </View>
                ) : null}
              </View>
            ) : deal.isLiveScraped ? (
              <View style={[styles.liveInlineBadge, STICKER_SM]}>
                <Text style={styles.liveChipText}>LIVE FLYER OFFER</Text>
              </View>
            ) : null}

            <Text style={styles.itemTitle}>{deal.item}</Text>
            <Text style={styles.brandSub}>
              {deal.specs?.brand ? `${deal.specs.brand} · ` : ''}
              {deal.category}
            </Text>

            <View style={[styles.priceCard, STICKER_CARD]}>
              <View>
                <Text style={styles.priceCaption}>SNATCHED PRICE</Text>
                <View style={styles.pricePair}>
                  <Text style={styles.salePrice}>{formatMoney(deal.salePrice, currency)}</Text>
                  <Text style={styles.originalPrice}>
                    {formatMoney(deal.originalPrice, currency)}
                  </Text>
                </View>
              </View>
              <View style={[styles.saveStamp, STICKER_SM]}>
                <Text style={styles.saveStampText}>
                  SAVE {formatMoney(savedAmount, currency)}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionHeader}>PRODUCT SPECS</Text>
            <View style={styles.specsGrid}>
              <View style={[styles.specBox, STICKER_SM]}>
                <Text style={styles.specLabel}>PACK SIZE</Text>
                <Text style={styles.specValue}>{deal.unit}</Text>
              </View>
              <View style={[styles.specBox, STICKER_SM]}>
                <Text style={styles.specLabel}>UNIT PRICE</Text>
                <Text style={styles.specValue}>
                  {deal.specs?.pricePerUnit || 'See pack'}
                </Text>
              </View>
              <View style={[styles.specBox, STICKER_SM]}>
                <Text style={styles.specLabel}>STORAGE</Text>
                <Text style={styles.specValue}>
                  {deal.specs?.storage || 'Standard'}
                </Text>
              </View>
              <View style={[styles.specBox, STICKER_SM]}>
                <Text style={styles.specLabel}>VALID UNTIL</Text>
                <Text style={styles.specValue}>{deal.validUntil}</Text>
              </View>
            </View>

            {deal.specs?.notes ? (
              <View style={[styles.notesCard, STICKER_SM]}>
                <Ionicons name="information-circle" size={18} color={SnitchTheme.ink} />
                <Text style={styles.notesText}>{deal.specs.notes}</Text>
              </View>
            ) : null}

            <View style={styles.macrosHeaderRow}>
              <Text style={styles.sectionHeader}>MACROS (PER 100G)</Text>
              {deal.macros ? (
                <View style={[styles.kcalBadge, STICKER_SM]}>
                  <Text style={styles.kcalBadgeText}>{deal.macros.caloriesPer100g} kcal</Text>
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
                  color={SnitchTheme.violet}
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
              <View style={[styles.notesCard, STICKER_SM]}>
                <Ionicons name="nutrition-outline" size={18} color={SnitchTheme.muted} />
                <Text style={styles.notesText}>
                  Macro breakdown will populate on the next cloud agent refresh.
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <View style={styles.footerRow}>
              <Pressable
                onPress={handlePrimaryFlyerPress}
                style={[
                  styles.flyerBtn,
                  STICKER_CARD,
                  !hasInAppPages && !flyerLink && styles.flyerBtnDisabled,
                ]}>
                <Ionicons name="newspaper-outline" size={20} color={SnitchTheme.ink} />
                <Text style={styles.flyerBtnText} numberOfLines={1}>
                  {hasInAppPages && matchingFlyer
                    ? `Browse ${deal.supermarket} flyer (${matchingFlyer.pageCount}p)`
                    : flyerLink
                      ? `View ${deal.supermarket} flyer`
                      : 'No flyer link'}
                </Text>
                <Ionicons
                  name={hasInAppPages ? 'layers-outline' : 'open-outline'}
                  size={18}
                  color={SnitchTheme.ink}
                />
              </Pressable>

              {hasInAppPages && (deal.sourceUrl || flyerLink) ? (
                <Pressable
                  onPress={handleOpenExternalFlyer}
                  style={[styles.extBtn, STICKER_CARD]}
                  hitSlop={6}>
                  <Ionicons name="open-outline" size={20} color={SnitchTheme.ink} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 9, 36, 0.5)',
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
    letterSpacing: 0.4,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
  },
  savePillBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 20,
  },
  productImageCard: {
    height: 168,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 12,
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  liveChip: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveInlineBadge: {
    alignSelf: 'flex-start',
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  liveChipText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: SnitchTheme.ink,
  },
  itemTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
    color: SnitchTheme.ink,
  },
  originalPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: SnitchTheme.dim,
    textDecorationLine: 'line-through',
  },
  saveStamp: {
    backgroundColor: SnitchTheme.lime,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  saveStampText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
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
    color: SnitchTheme.muted,
    marginBottom: 4,
  },
  specValue: {
    fontSize: 14,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  notesCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 20,
    padding: 14,
    marginBottom: 20,
  },
  notesText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.ink,
    fontWeight: '700',
  },
  macrosHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  kcalBadge: {
    backgroundColor: SnitchTheme.yellow,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  kcalBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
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
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  macroTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: SnitchTheme.bg,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: 999,
  },
  footer: {
    paddingTop: 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flyerBtn: {
    flex: 1,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 54,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  extBtn: {
    width: 54,
    height: 54,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flyerBtnDisabled: {
    opacity: 0.5,
  },
  flyerBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
