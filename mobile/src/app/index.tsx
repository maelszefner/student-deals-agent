import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DEFAULT_DEALS_PAYLOAD, formatMoney } from '@/config';
import { fetchLatestDeals } from '@/storage';
import type { Deal, DealsPayload } from '@/types';

const SUPERMARKET_COLORS: Record<string, { bg: string; text: string }> = {
  Lidl: { bg: '#FEF3C7', text: '#B45309' },
  Aldi: { bg: '#DBEAFE', text: '#1D4ED8' },
  Mercadona: { bg: '#DCFCE7', text: '#15803D' },
  Carrefour: { bg: '#E0E7FF', text: '#4338CA' },
  Dia: { bg: '#FFE4E6', text: '#BE123C' },
};

function getBadgeStyle(supermarket: string) {
  return SUPERMARKET_COLORS[supermarket] ?? { bg: '#F1F5F9', text: '#334155' };
}

export default function DealsScreen() {
  const [payload, setPayload] = useState<DealsPayload>(DEFAULT_DEALS_PAYLOAD);
  const [sourceLabel, setSourceLabel] = useState<'remote' | 'cache' | 'bundled'>('bundled');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStore, setSelectedStore] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDeals = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const result = await fetchLatestDeals();
      setPayload(result.payload);
      setSourceLabel(result.source);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDeals(false);
    }, [loadDeals])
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
    return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }, [payload.generatedAt]);

  const renderDeal = ({ item }: { item: Deal }) => {
    const badge = getBadgeStyle(item.supermarket);
    return (
      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <View style={[styles.storeBadge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.storeBadgeText, { color: badge.text }]}>{item.supermarket}</Text>
          </View>
          <View style={styles.discountPill}>
            <Text style={styles.discountText}>-{item.discountPercent}%</Text>
          </View>
        </View>

        <Text style={styles.itemTitle}>{item.item}</Text>
        <Text style={styles.itemMeta}>
          {item.unit} · {item.category}
        </Text>

        <View style={styles.priceRow}>
          <View style={styles.priceGroup}>
            <Text style={styles.salePrice}>{formatMoney(item.salePrice, payload.currency)}</Text>
            <Text style={styles.originalPrice}>{formatMoney(item.originalPrice, payload.currency)}</Text>
          </View>

          <View style={styles.rightMeta}>
            <Text style={styles.validUntil}>Until {item.validUntil}</Text>
            {item.sourceUrl ? (
              <Pressable
                onPress={() => Linking.openURL(item.sourceUrl!)}
                style={styles.sourceLinkBtn}
                hitSlop={8}>
                <Text style={styles.sourceLinkText}>Flyer</Text>
                <Ionicons name="open-outline" size={13} color="#059669" />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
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
          <RefreshControl refreshing={refreshing} onRefresh={() => loadDeals(true)} tintColor="#059669" />
        }
        ListHeaderComponent={
          <View style={styles.headerWrapper}>
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <View style={styles.locationRow}>
                  <Ionicons name="location" size={16} color="#059669" />
                  <Text style={styles.locationText}>
                    {payload.location.city} ({payload.location.postalCode})
                  </Text>
                </View>
                <View style={styles.sourceBadge}>
                  <Text style={styles.sourceBadgeText}>
                    {sourceLabel === 'remote' ? 'Live Repo' : sourceLabel === 'cache' ? 'Cached' : 'Sample'}
                  </Text>
                </View>
              </View>

              <Text style={styles.heroSummary}>{payload.summary}</Text>

              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{payload.deals.length}</Text>
                  <Text style={styles.statLabel}>Active Deals</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>-{averageDiscount}%</Text>
                  <Text style={styles.statLabel}>Avg. Savings</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statValueSmall}>{formattedDate}</Text>
                  <Text style={styles.statLabel}>Updated</Text>
                </View>
              </View>
            </View>

            <View style={styles.searchContainer}>
              <Ionicons name="search-outline" size={18} color="#64748B" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search deals, stores, categories..."
                placeholderTextColor="#94A3B8"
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
                    style={[styles.filterPill, active && styles.filterPillActive]}>
                    <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                      {store}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loading ? (
              <View style={styles.loadingBanner}>
                <ActivityIndicator size="small" color="#059669" />
                <Text style={styles.loadingText}>Syncing latest supermarket deals...</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="basket-outline" size={36} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No matching deals</Text>
            <Text style={styles.emptySub}>Try clearing your search or selecting All stores.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  headerWrapper: {
    marginBottom: 12,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  sourceBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sourceBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  heroSummary: {
    fontSize: 13,
    lineHeight: 19,
    color: '#475569',
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E2E8F0',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#059669',
  },
  statValueSmall: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  filterRow: {
    gap: 8,
    paddingBottom: 4,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  storeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  storeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  discountPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  discountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  itemMeta: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 12,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  salePrice: {
    fontSize: 20,
    fontWeight: '800',
    color: '#059669',
  },
  originalPrice: {
    fontSize: 14,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  rightMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  validUntil: {
    fontSize: 12,
    color: '#64748B',
  },
  sourceLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sourceLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
  },
});
