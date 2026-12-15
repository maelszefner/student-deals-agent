import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DealDetailModal } from '@/components/DealDetailModal';
import { OnboardingModal } from '@/components/OnboardingModal';
import { DEFAULT_CONFIG, DEFAULT_DEALS_PAYLOAD, formatMoney } from '@/config';
import { fetchConfig, fetchLatestDeals } from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD } from '@/theme';
import type { Deal, DealsPayload, UserConfig } from '@/types';

export default function DealsScreen() {
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [userConfig, setUserConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [sourceLabel, setSourceLabel] = useState<'remote' | 'cache' | 'bundled'>('bundled');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStore, setSelectedStore] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [showRadarModal, setShowRadarModal] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const [dealsRes, cfg] = await Promise.all([fetchLatestDeals(), fetchConfig()]);
      setPayload(dealsRes.payload);
      setSourceLabel(dealsRes.source);
      setUserConfig(cfg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData(false);
    }, [loadData])
  );

  const supermarkets = useMemo(() => {
    const unique = Array.from(new Set(payload.deals.map((d) => d.supermarket)));
    return ['All', ...unique];
  }, [payload.deals]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payload.deals.filter((deal) => {
      const matchesStore = selectedStore === 'All' || deal.supermarket === selectedStore;
      const matchesQuery =
        !q ||
        deal.item.toLowerCase().includes(q) ||
        deal.supermarket.toLowerCase().includes(q) ||
        deal.category.toLowerCase().includes(q);
      return matchesStore && matchesQuery;
    });
  }, [payload.deals, selectedStore, searchQuery]);

  const averageDiscount = useMemo(() => {
    if (payload.deals.length === 0) return 0;
    const total = payload.deals.reduce((sum, d) => sum + d.discountPercent, 0);
    return Math.round(total / payload.deals.length);
  }, [payload.deals]);

  const formattedDate = useMemo(() => {
    const parsed = new Date(payload.generatedAt);
    if (Number.isNaN(parsed.getTime())) return payload.generatedAt;
    return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }, [payload.generatedAt]);

  const renderDeal = ({ item }: { item: Deal }) => {
    const storeSticker = getStoreStickerStyle(item.supermarket);
    const isHot = item.discountPercent >= 40;

    return (
      <Pressable
        onPress={() => setSelectedDeal(item)}
        style={({ pressed }) => [
          styles.dealCard,
          STICKER_CARD,
          pressed && styles.dealCardPressed,
        ]}>
        <View style={styles.cardTopRow}>
          <View style={[styles.storeSticker, { backgroundColor: storeSticker.bg }]}>
            <Text style={[styles.storeStickerText, { color: storeSticker.text }]}>
              {item.supermarket.toUpperCase()}
            </Text>
          </View>

          <View
            style={[
              styles.discountStamp,
              { backgroundColor: isHot ? SnitchTheme.pink : SnitchTheme.lime },
            ]}>
            <Text
              style={[
                styles.discountStampText,
                { color: isHot ? '#FFFFFF' : SnitchTheme.textDark },
              ]}>
              -{item.discountPercent}% OFF
            </Text>
          </View>
        </View>

        <Text style={styles.itemTitle}>{item.item}</Text>
        <Text style={styles.itemMeta}>
          {item.unit} · {item.category}
        </Text>

        <View style={styles.priceRow}>
          <View style={styles.priceGroup}>
            <Text style={styles.salePrice}>{formatMoney(item.salePrice, payload.currency)}</Text>
            <Text style={styles.originalPrice}>
              {formatMoney(item.originalPrice, payload.currency)}
            </Text>
          </View>

          <View style={styles.macroPreviewRow}>
            {item.macros ? (
              <View style={styles.macroChip}>
                <Text style={styles.macroChipText}>
                  {item.macros.proteinG}g P · {item.macros.caloriesPer100g} kcal
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.validUntil}>Ends {item.validUntil}</Text>
          <View style={styles.inspectRow}>
            <Text style={styles.inspectText}>SPECS, MACROS & FLYER</Text>
            <Ionicons name="arrow-forward" size={14} color={SnitchTheme.lime} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredDeals}
        keyExtractor={(item) => item.id}
        renderItem={renderDeal}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={SnitchTheme.lime}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerWrapper}>
            <View style={[styles.heroCard, STICKER_CARD]}>
              <View style={styles.heroTopRow}>
                <Pressable
                  onPress={() => setShowRadarModal(true)}
                  style={[styles.locationSticker, STICKER_CARD]}>
                  <Ionicons name="radio" size={14} color={SnitchTheme.textDark} />
                  <Text style={styles.locationStickerText}>
                    {userConfig.city.toUpperCase()} · {userConfig.radiusKm || 5} KM
                  </Text>
                  <Ionicons name="chevron-down" size={14} color={SnitchTheme.textDark} />
                </Pressable>

                <View style={styles.sourceBadge}>
                  <Text style={styles.sourceBadgeText}>
                    {sourceLabel === 'remote'
                      ? 'LIVE REPO'
                      : sourceLabel === 'cache'
                        ? 'CACHED'
                        : 'STARTER'}
                  </Text>
                </View>
              </View>

              <Text style={styles.heroTitle}>THIS WEEK'S DROP</Text>
              <Text style={styles.heroSummary}>{payload.summary}</Text>

              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{payload.deals.length}</Text>
                  <Text style={styles.statLabel}>DEALS</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={[styles.statValue, { color: SnitchTheme.pink }]}>
                    -{averageDiscount}%
                  </Text>
                  <Text style={styles.statLabel}>AVG CUT</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={[styles.statValue, { color: SnitchTheme.cyan }]}>
                    {formattedDate}
                  </Text>
                  <Text style={styles.statLabel}>UPDATED</Text>
                </View>
              </View>
            </View>

            <View style={[styles.searchContainer, STICKER_CARD]}>
              <Ionicons name="search" size={18} color={SnitchTheme.lime} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search deals, stores, categories..."
                placeholderTextColor={SnitchTheme.dim}
                style={styles.searchInput}
                clearButtonMode="while-editing"
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}>
              {supermarkets.map((store) => {
                const active = selectedStore === store;
                return (
                  <Pressable
                    key={store}
                    onPress={() => setSelectedStore(store)}
                    style={[
                      styles.filterPill,
                      STICKER_CARD,
                      active && styles.filterPillActive,
                    ]}>
                    <Text
                      style={[
                        styles.filterPillText,
                        active && styles.filterPillTextActive,
                      ]}>
                      {store.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loading ? (
              <View style={styles.loadingBanner}>
                <ActivityIndicator size="small" color={SnitchTheme.lime} />
                <Text style={styles.loadingText}>Syncing latest supermarket deals...</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="basket-outline" size={38} color={SnitchTheme.dim} />
            <Text style={styles.emptyTitle}>NOTHING SNITCHED HERE</Text>
            <Text style={styles.emptySub}>Clear your search or switch to ALL stores.</Text>
          </View>
        }
      />

      <DealDetailModal
        deal={selectedDeal}
        currency={payload.currency}
        onClose={() => setSelectedDeal(null)}
      />

      <OnboardingModal
        visible={showRadarModal}
        initialConfig={userConfig}
        onComplete={(saved) => {
          setUserConfig(saved);
          setShowRadarModal(false);
        }}
        onDismiss={() => setShowRadarModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  headerWrapper: {
    marginBottom: 14,
  },
  heroCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 18,
    marginBottom: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  locationSticker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: SnitchTheme.yellow,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  locationStickerText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.textDark,
    letterSpacing: 0.4,
  },
  sourceBadge: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderWidth: 2,
    borderColor: SnitchTheme.lime,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  sourceBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.lime,
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 4,
  },
  heroSummary: {
    fontSize: 13,
    lineHeight: 19,
    color: SnitchTheme.muted,
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SnitchTheme.bg,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: SnitchTheme.border,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 2,
    height: 28,
    backgroundColor: SnitchTheme.border,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.dim,
    marginTop: 2,
    letterSpacing: 0.6,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SnitchTheme.surface,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 48,
    gap: 8,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.text,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 4,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
  },
  filterPillActive: {
    backgroundColor: SnitchTheme.lime,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.muted,
    letterSpacing: 0.5,
  },
  filterPillTextActive: {
    color: SnitchTheme.textDark,
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  dealCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 24,
    padding: 16,
    marginBottom: 12,
  },
  dealCardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  storeSticker: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.hardBorder,
  },
  storeStickerText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  discountStamp: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.hardBorder,
  },
  discountStampText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  itemTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.text,
    marginBottom: 4,
  },
  itemMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginBottom: 12,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  salePrice: {
    fontSize: 22,
    fontWeight: '900',
    color: SnitchTheme.lime,
  },
  originalPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.dim,
    textDecorationLine: 'line-through',
  },
  macroPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  macroChip: {
    backgroundColor: SnitchTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: SnitchTheme.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  macroChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.cyan,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 2,
    borderTopColor: SnitchTheme.border,
    paddingTop: 10,
  },
  validUntil: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.dim,
  },
  inspectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inspectText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.lime,
    letterSpacing: 0.4,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.text,
  },
  emptySub: {
    fontSize: 13,
    color: SnitchTheme.muted,
  },
});
