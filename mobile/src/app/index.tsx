import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthOnboardingFlow } from '@/components/AuthOnboardingFlow';
import { DealDetailModal } from '@/components/DealDetailModal';
import { DEFAULT_CONFIG, DEFAULT_DEALS_PAYLOAD, formatMoney } from '@/config';
import { useTabBarVisibility } from '@/context/TabBarVisibilityContext';
import { DEFAULT_USER_PROFILE, getUserProfile } from '@/services/profile';
import { fetchConfig, fetchLatestDeals } from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Deal, DealsPayload, UserConfig, UserProfile } from '@/types';

function storeMatchesSelected(dealStore: string, selectedStores: string[]): boolean {
  const a = dealStore.trim().toLowerCase();
  if (!a || selectedStores.length === 0) return false;
  return selectedStores.some((s) => {
    const b = s.trim().toLowerCase();
    if (!b) return false;
    return a === b || a.includes(b) || b.includes(a);
  });
}

export default function DealsScreen() {
  const insets = useSafeAreaInsets();
  const { handleScroll } = useTabBarVisibility();
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [userConfig, setUserConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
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
      const [dealsRes, cfg, prof] = await Promise.all([
        fetchLatestDeals(),
        fetchConfig(),
        getUserProfile(),
      ]);
      setPayload(dealsRes.payload);
      setSourceLabel(dealsRes.source);
      setUserConfig(cfg);
      setUserProfile(prof);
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

  const activeCurrency = userConfig.currency || payload.currency;

  const selectedStoreDeals = useMemo(
    () => payload.deals.filter((d) => storeMatchesSelected(d.supermarket, userConfig.supermarkets)),
    [payload.deals, userConfig.supermarkets]
  );

  const supermarkets = useMemo(() => {
    const unique = Array.from(
      new Set(userConfig.supermarkets.map((s) => s.trim()).filter(Boolean))
    );
    return ['All', ...unique];
  }, [userConfig.supermarkets]);

  useEffect(() => {
    if (selectedStore !== 'All' && !supermarkets.includes(selectedStore)) {
      setSelectedStore('All');
    }
  }, [supermarkets, selectedStore]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return selectedStoreDeals.filter((deal) => {
      const matchesStore =
        selectedStore === 'All' || storeMatchesSelected(deal.supermarket, [selectedStore]);
      const matchesQuery =
        !q ||
        deal.item.toLowerCase().includes(q) ||
        deal.supermarket.toLowerCase().includes(q) ||
        deal.category.toLowerCase().includes(q);
      return matchesStore && matchesQuery;
    });
  }, [selectedStoreDeals, selectedStore, searchQuery]);

  const averageDiscount = useMemo(() => {
    if (selectedStoreDeals.length === 0) return 0;
    const total = selectedStoreDeals.reduce((sum, d) => sum + d.discountPercent, 0);
    return Math.round(total / selectedStoreDeals.length);
  }, [selectedStoreDeals]);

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
          <View style={[styles.storeSticker, STICKER_SM, { backgroundColor: storeSticker.bg }]}>
            <Text style={[styles.storeStickerText, { color: storeSticker.text }]}>
              {item.supermarket.toUpperCase()}
            </Text>
          </View>

          <View
            style={[
              styles.discountStamp,
              STICKER_SM,
              { backgroundColor: isHot ? SnitchTheme.pink : SnitchTheme.lime },
            ]}>
            <Text
              style={[
                styles.discountStampText,
                { color: isHot ? '#FFFFFF' : SnitchTheme.ink },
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
            <Text style={styles.salePrice}>{formatMoney(item.salePrice, activeCurrency)}</Text>
            <Text style={styles.originalPrice}>
              {formatMoney(item.originalPrice, activeCurrency)}
            </Text>
          </View>

          {item.macros ? (
            <View style={[styles.macroChip, STICKER_SM]}>
              <Text style={styles.macroChipText}>
                {item.macros.proteinG}g P · {item.macros.caloriesPer100g} kcal
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.validUntil}>Ends {item.validUntil}</Text>
          <View style={styles.inspectRow}>
            <Text style={styles.inspectText}>Specs, macros & flyer</Text>
            <Ionicons name="arrow-forward" size={14} color={SnitchTheme.ink} />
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
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: Math.max(insets.top, 16) + 8,
            paddingBottom: Math.max(insets.bottom, 16) + 84,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={SnitchTheme.ink}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerWrapper}>
            <View style={[styles.heroCard, STICKER_CARD]}>
              <View style={styles.heroTopRow}>
                <Pressable
                  onPress={() => setShowRadarModal(true)}
                  style={[styles.locationSticker, STICKER_SM]}>
                  <Ionicons name="radio" size={14} color={SnitchTheme.ink} />
                  <Text style={styles.locationStickerText}>
                    {userConfig.city} · {userConfig.radiusKm || 5} km
                  </Text>
                  <Ionicons name="chevron-down" size={14} color={SnitchTheme.ink} />
                </Pressable>

                <View style={[styles.sourceBadge, STICKER_SM]}>
                  <Text style={styles.sourceBadgeText}>
                    {sourceLabel === 'remote'
                      ? 'LIVE REPO'
                      : sourceLabel === 'cache'
                        ? 'CACHED'
                        : 'STARTER'}
                  </Text>
                </View>
              </View>

              <Text style={styles.heroTitle}>
                {userProfile.name ? `Hey ${userProfile.name}, here's ` : "This week's "}
                <Text style={styles.heroHighlight}>the drop</Text>
              </Text>
              <Text style={styles.heroSummary}>
                We snatched {selectedStoreDeals.length}{' '}
                {selectedStoreDeals.length === 1 ? 'deal' : 'deals'} for you today.
              </Text>

              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{selectedStoreDeals.length}</Text>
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
                  <Text style={styles.statValue}>{formattedDate}</Text>
                  <Text style={styles.statLabel}>UPDATED</Text>
                </View>
              </View>
            </View>

            <View style={[styles.searchContainer, STICKER_CARD]}>
              <Ionicons name="search" size={18} color={SnitchTheme.ink} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search deals, stores, categories..."
                placeholderTextColor={SnitchTheme.muted}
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
                      STICKER_SM,
                      active && styles.filterPillActive,
                    ]}>
                    <Text style={styles.filterPillText}>{store}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loading ? (
              <View style={styles.loadingBanner}>
                <ActivityIndicator size="small" color={SnitchTheme.ink} />
                <Text style={styles.loadingText}>Syncing latest supermarket deals...</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={[styles.emptyBox, STICKER_CARD]}>
            <Ionicons name="basket-outline" size={38} color={SnitchTheme.muted} />
            <Text style={styles.emptyTitle}>
              {selectedStoreDeals.length === 0
                ? 'No deals for your picked supermarkets'
                : 'No matching deals'}
            </Text>
            <Text style={styles.emptySub}>
              {selectedStoreDeals.length === 0
                ? 'Add Lidl, Aldi, Mercadona, or Carrefour — or adjust your stores.'
                : 'Clear your search or switch to All stores.'}
            </Text>
            {selectedStoreDeals.length === 0 ? (
              <Pressable
                onPress={() => setShowRadarModal(true)}
                style={[styles.emptyPickBtn, STICKER_SM]}>
                <Text style={styles.emptyPickBtnText}>Pick supermarkets</Text>
              </Pressable>
            ) : null}
          </View>
        }
      />

      <DealDetailModal
        deal={selectedDeal}
        currency={activeCurrency}
        onClose={() => setSelectedDeal(null)}
      />

      <AuthOnboardingFlow
        visible={showRadarModal}
        initialProfile={userProfile}
        initialConfig={userConfig}
        startStep="radarMap"
        mode="radarOnly"
        onComplete={(prof, cfg) => {
          setUserProfile(prof);
          setUserConfig(cfg);
          setSelectedStore('All');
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
    borderRadius: 26,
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
    backgroundColor: SnitchTheme.lime,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  locationStickerText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  sourceBadge: {
    backgroundColor: SnitchTheme.lavender,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  sourceBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 6,
  },
  heroHighlight: {
    backgroundColor: SnitchTheme.lavender,
  },
  heroSummary: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: SnitchTheme.muted,
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SnitchTheme.bg,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 2,
    height: 26,
    backgroundColor: SnitchTheme.softBorder,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.muted,
    marginTop: 2,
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
    color: SnitchTheme.ink,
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
    color: SnitchTheme.ink,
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
    borderRadius: 26,
    padding: 16,
    marginBottom: 12,
  },
  dealCardPressed: {
    opacity: 0.9,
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
  },
  storeStickerText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  discountStamp: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  discountStampText: {
    fontSize: 11,
    fontWeight: '900',
  },
  itemTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 3,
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
    color: SnitchTheme.ink,
  },
  originalPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: SnitchTheme.dim,
    textDecorationLine: 'line-through',
  },
  macroChip: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  macroChipText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 2,
    borderTopColor: SnitchTheme.softBorder,
    paddingTop: 10,
  },
  validUntil: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  inspectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inspectText: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  emptyBox: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    alignItems: 'center',
    paddingVertical: 40,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  emptySub: {
    fontSize: 13,
    color: SnitchTheme.muted,
    textAlign: 'center',
    paddingHorizontal: 18,
  },
  emptyPickBtn: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 8,
  },
  emptyPickBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
