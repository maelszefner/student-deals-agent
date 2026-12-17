import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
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
import { FlyerViewerModal } from '@/components/FlyerViewerModal';
import { DEFAULT_CONFIG, DEFAULT_DEALS_PAYLOAD, formatMoney } from '@/config';
import { useTabBarVisibility } from '@/context/TabBarVisibilityContext';
import { fetchFlyersAndDeals, storesMatch } from '@/services/flyers';
import { DEFAULT_USER_PROFILE, getUserProfile } from '@/services/profile';
import { getFavoriteDeals, toggleFavoriteDeal } from '@/services/savedDeals';
import { fetchConfig } from '@/storage';
import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Deal, DealsPayload, Flyer, UserConfig, UserProfile } from '@/types';

export default function DealsScreen() {
  const insets = useSafeAreaInsets();
  const { handleScroll } = useTabBarVisibility();
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [userConfig, setUserConfig] = useState<UserConfig>(DEFAULT_CONFIG);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [sourceLabel, setSourceLabel] = useState<'remote' | 'cache' | 'bundled'>('bundled');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStore, setSelectedStore] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [selectedFlyer, setSelectedFlyer] = useState<Flyer | null>(null);
  const [favoriteDeals, setFavoriteDeals] = useState<Deal[]>([]);
  const [showRadarModal, setShowRadarModal] = useState(false);

  const SAVED_FILTER_KEY = '__SAVED__';

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const [cfg, prof, favs] = await Promise.all([
        fetchConfig(),
        getUserProfile(),
        getFavoriteDeals(),
      ]);
      setUserConfig(cfg);
      setUserProfile(prof);
      setFavoriteDeals(favs);

      const flyersRes = await fetchFlyersAndDeals(cfg, {
        forceRefresh: isRefresh,
        includeAlcohol: prof.alcoholOffersUnlocked,
      });

      setPayload({
        generatedAt: flyersRes.generatedAt,
        location: { city: cfg.city, postalCode: cfg.postalCode },
        currency: flyersRes.currency,
        summary: `We snatched ${flyersRes.deals.length} deals across ${flyersRes.flyers.length} flyers.`,
        deals: flyersRes.deals,
        recipes: flyersRes.recipes,
      });
      setFlyers(flyersRes.flyers);
      setSourceLabel(flyersRes.source);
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

  const selectedStoreDeals = useMemo(() => {
    if (userConfig.supermarkets.length === 0) return payload.deals;
    return payload.deals.filter((d) =>
      userConfig.supermarkets.some((s) => storesMatch(d.supermarket, s))
    );
  }, [payload.deals, userConfig.supermarkets]);

  const favoriteIdSet = useMemo(
    () => new Set(favoriteDeals.map((d) => d.id)),
    [favoriteDeals]
  );

  const handleToggleFavoriteDeal = useCallback(async (deal: Deal) => {
    const updated = await toggleFavoriteDeal(deal);
    setFavoriteDeals(updated);
  }, []);

  const supermarkets = useMemo(() => {
    const unique = Array.from(
      new Set(userConfig.supermarkets.map((s) => s.trim()).filter(Boolean))
    );
    return ['All', SAVED_FILTER_KEY, ...unique];
  }, [userConfig.supermarkets]);

  useEffect(() => {
    if (selectedStore !== 'All' && selectedStore !== SAVED_FILTER_KEY && !supermarkets.includes(selectedStore)) {
      setSelectedStore('All');
    }
  }, [supermarkets, selectedStore]);

  const filteredFlyers = useMemo(() => {
    if (selectedStore === 'All' || selectedStore === SAVED_FILTER_KEY) return flyers;
    return flyers.filter((f) => storesMatch(f.supermarket, selectedStore));
  }, [flyers, selectedStore]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool = selectedStore === SAVED_FILTER_KEY ? favoriteDeals : selectedStoreDeals;
    return pool.filter((deal) => {
      const matchesStore =
        selectedStore === 'All' ||
        selectedStore === SAVED_FILTER_KEY ||
        storesMatch(deal.supermarket, selectedStore);
      const matchesQuery =
        !q ||
        deal.item.toLowerCase().includes(q) ||
        deal.supermarket.toLowerCase().includes(q) ||
        deal.category.toLowerCase().includes(q);
      return matchesStore && matchesQuery;
    });
  }, [favoriteDeals, selectedStoreDeals, selectedStore, searchQuery]);

  const matchingFlyerForSelectedDeal = useMemo(() => {
    if (!selectedDeal) return null;
    return flyers.find((f) => storesMatch(f.supermarket, selectedDeal.supermarket)) ?? null;
  }, [selectedDeal, flyers]);

  const handleOpenFlyerCard = useCallback(async (flyer: Flyer) => {
    if (flyer.pageImages && flyer.pageImages.length > 0) {
      setSelectedFlyer(flyer);
      return;
    }
    const target = flyer.flyerUrl || flyer.officialUrl;
    if (target) {
      await WebBrowser.openBrowserAsync(target);
    }
  }, []);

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
    const isSaved = favoriteIdSet.has(item.id);

    return (
      <Pressable
        onPress={() => setSelectedDeal(item)}
        style={({ pressed }) => [
          styles.dealCard,
          STICKER_CARD,
          pressed && styles.dealCardPressed,
        ]}>
        <View style={styles.cardTopRow}>
          <View style={styles.cardBadgesLeft}>
            <View style={[styles.storeSticker, STICKER_SM, { backgroundColor: storeSticker.bg }]}>
              <Text style={[styles.storeStickerText, { color: storeSticker.text }]}>
                {item.supermarket.toUpperCase()}
              </Text>
            </View>
            {item.isLiveScraped ? (
              <View style={[styles.liveDotPill, STICKER_SM]}>
                <Text style={styles.liveDotText}>LIVE</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.cardBadgesRight}>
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

            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                void handleToggleFavoriteDeal(item);
              }}
              hitSlop={8}
              style={[
                styles.favHeartBtn,
                STICKER_SM,
                isSaved && styles.favHeartBtnActive,
              ]}>
              <Ionicons
                name={isSaved ? 'heart' : 'heart-outline'}
                size={16}
                color={isSaved ? '#FFFFFF' : SnitchTheme.ink}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.dealBodyRow}>
          <View style={styles.dealTextCol}>
            <Text style={styles.itemTitle} numberOfLines={2}>
              {item.item}
            </Text>
            <Text style={styles.itemMeta}>
              {item.unit} · {item.category}
            </Text>
          </View>
          {item.imageUrl ? (
            <View style={[styles.dealThumbBox, STICKER_SM]}>
              <Image source={{ uri: item.imageUrl }} style={styles.dealThumb} resizeMode="contain" />
            </View>
          ) : null}
        </View>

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
                const isSavedTab = store === SAVED_FILTER_KEY;
                return (
                  <Pressable
                    key={store}
                    onPress={() => setSelectedStore(store)}
                    style={[
                      styles.filterPill,
                      STICKER_SM,
                      isSavedTab && styles.filterPillSaved,
                      active && (isSavedTab ? styles.filterPillSavedActive : styles.filterPillActive),
                    ]}>
                    {isSavedTab ? (
                      <Ionicons
                        name={active ? 'heart' : 'heart-outline'}
                        size={14}
                        color={active ? '#FFFFFF' : SnitchTheme.pink}
                      />
                    ) : null}
                    <Text
                      style={[
                        styles.filterPillText,
                        isSavedTab && active && { color: '#FFFFFF' },
                      ]}>
                      {isSavedTab ? `Saved (${favoriteDeals.length})` : store}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {filteredFlyers.length > 0 ? (
              <View style={styles.flyersSection}>
                <View style={styles.flyersHeaderRow}>
                  <Text style={styles.flyersSectionTitle}>WEEKLY FLYERS</Text>
                  <Text style={styles.flyersSectionHint}>
                    Tap to flip pages ({filteredFlyers.length})
                  </Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.flyersRow}>
                  {filteredFlyers.map((flyer) => {
                    const sticker = getStoreStickerStyle(flyer.supermarket);
                    const hasPages = flyer.pageImages && flyer.pageImages.length > 0;
                    return (
                      <Pressable
                        key={flyer.id}
                        onPress={() => void handleOpenFlyerCard(flyer)}
                        style={({ pressed }) => [
                          styles.flyerCard,
                          STICKER_CARD,
                          pressed && styles.dealCardPressed,
                        ]}>
                        <View
                          style={[
                            styles.flyerCoverBox,
                            !flyer.coverImage && { backgroundColor: sticker.bg },
                          ]}>
                          {flyer.coverImage ? (
                            <Image
                              source={{ uri: flyer.coverImage }}
                              style={styles.flyerCoverImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <Ionicons name="newspaper-outline" size={28} color={sticker.text} />
                          )}
                          <View style={[styles.flyerPageBadge, STICKER_SM]}>
                            <Text style={styles.flyerPageBadgeText}>
                              {hasPages ? `${flyer.pageCount}P` : 'WEB'}
                            </Text>
                          </View>
                        </View>

                        <View
                          style={[
                            styles.flyerStorePill,
                            { backgroundColor: sticker.bg },
                          ]}>
                          <Text
                            style={[styles.flyerStoreText, { color: sticker.text }]}
                            numberOfLines={1}>
                            {flyer.supermarket.toUpperCase()}
                          </Text>
                        </View>
                        <Text style={styles.flyerTitle} numberOfLines={1}>
                          {flyer.title}
                        </Text>
                        <Text style={styles.flyerDate} numberOfLines={1}>
                          {flyer.dateLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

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
            <Ionicons
              name={selectedStore === SAVED_FILTER_KEY ? 'heart-outline' : 'basket-outline'}
              size={38}
              color={selectedStore === SAVED_FILTER_KEY ? SnitchTheme.pink : SnitchTheme.muted}
            />
            <Text style={styles.emptyTitle}>
              {selectedStore === SAVED_FILTER_KEY
                ? 'No saved deals yet'
                : selectedStoreDeals.length === 0
                  ? 'No deals for your picked supermarkets'
                  : 'No matching deals'}
            </Text>
            <Text style={styles.emptySub}>
              {selectedStore === SAVED_FILTER_KEY
                ? 'Tap the heart on any deal card to save it here for your next grocery run.'
                : selectedStoreDeals.length === 0
                  ? 'Add Lidl, Aldi, Mercadona, or Carrefour — or adjust your stores.'
                  : 'Clear your search or switch to All stores.'}
            </Text>
            {selectedStore === SAVED_FILTER_KEY ? (
              <Pressable
                onPress={() => setSelectedStore('All')}
                style={[styles.emptyPickBtn, STICKER_SM]}>
                <Text style={styles.emptyPickBtnText}>Browse all deals</Text>
              </Pressable>
            ) : selectedStoreDeals.length === 0 ? (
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
        matchingFlyer={matchingFlyerForSelectedDeal}
        isSaved={selectedDeal ? favoriteIdSet.has(selectedDeal.id) : false}
        onToggleSave={(deal) => void handleToggleFavoriteDeal(deal)}
        onOpenInAppFlyer={(flyer) => setSelectedFlyer(flyer)}
        onClose={() => setSelectedDeal(null)}
      />

      <FlyerViewerModal
        flyer={selectedFlyer}
        onClose={() => setSelectedFlyer(null)}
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
          void loadData(false);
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
  flyersSection: {
    marginTop: 12,
    marginBottom: 4,
  },
  flyersHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  flyersSectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.9,
    color: SnitchTheme.ink,
  },
  flyersSectionHint: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  flyersRow: {
    gap: 10,
    paddingBottom: 4,
  },
  flyerCard: {
    width: 146,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 20,
    padding: 8,
  },
  flyerCoverBox: {
    width: '100%',
    height: 110,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: SnitchTheme.ink,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  flyerCoverImg: {
    width: '100%',
    height: '100%',
  },
  flyerPageBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  flyerPageBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  flyerStorePill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  flyerStoreText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  flyerTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  flyerDate: {
    fontSize: 10,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginTop: 1,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
  },
  filterPillActive: {
    backgroundColor: SnitchTheme.lime,
  },
  filterPillSaved: {
    backgroundColor: SnitchTheme.surface,
  },
  filterPillSavedActive: {
    backgroundColor: SnitchTheme.pink,
  },
  cardBadgesRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  favHeartBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favHeartBtnActive: {
    backgroundColor: SnitchTheme.pink,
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
  cardBadgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDotPill: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  liveDotText: {
    fontSize: 9,
    fontWeight: '900',
    color: SnitchTheme.ink,
    letterSpacing: 0.5,
  },
  dealBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  dealTextCol: {
    flex: 1,
  },
  dealThumbBox: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealThumb: {
    width: '100%',
    height: '100%',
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
