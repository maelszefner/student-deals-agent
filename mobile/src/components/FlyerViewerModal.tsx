import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getStoreStickerStyle, SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';
import type { Flyer } from '@/types';

interface FlyerViewerModalProps {
  flyer: Flyer | null;
  onClose: () => void;
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const PAGE_CARD_WIDTH = Math.max(280, SCREEN_WIDTH - 36);
const PAGE_IMAGE_HEIGHT = Math.round(PAGE_CARD_WIDTH * 1.32);

export function FlyerViewerModal({ flyer, onClose }: FlyerViewerModalProps) {
  const insets = useSafeAreaInsets();
  const [loadedPages, setLoadedPages] = useState<Record<number, boolean>>({});
  const [failedPages, setFailedPages] = useState<Record<number, boolean>>({});

  if (!flyer) return null;

  const storeSticker = getStoreStickerStyle(flyer.supermarket);
  const pages = flyer.pageImages ?? [];

  const handleOpenExternal = async () => {
    const url = flyer.flyerUrl || flyer.officialUrl;
    if (!url) return;
    await WebBrowser.openBrowserAsync(url);
  };

  return (
    <Modal
      visible={Boolean(flyer)}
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
              paddingBottom: Math.max(insets.bottom, 16) + 10,
            },
          ]}>
          <View style={styles.topBar}>
            <View style={styles.badgesRow}>
              <View style={[styles.storeBadge, STICKER_SM, { backgroundColor: storeSticker.bg }]}>
                <Text style={[styles.storeBadgeText, { color: storeSticker.text }]}>
                  {flyer.supermarket.toUpperCase()}
                </Text>
              </View>
              <View style={[styles.dateBadge, STICKER_SM]}>
                <Text style={styles.dateBadgeText}>{flyer.dateLabel}</Text>
              </View>
            </View>

            <Pressable onPress={onClose} style={[styles.closeBtn, STICKER_SM]} hitSlop={10}>
              <Ionicons name="close" size={20} color={SnitchTheme.ink} />
            </Pressable>
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {flyer.title}
          </Text>
          <Text style={styles.subtitle}>
            {pages.length > 0
              ? `${pages.length} flyer pages · scroll to browse weekly specials`
              : 'Tap below to open the live weekly catalogue'}
          </Text>

          {pages.length > 0 ? (
            <FlatList
              data={pages}
              keyExtractor={(url, idx) => `${flyer.id}-p${idx}-${url}`}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pagesList}
              renderItem={({ item: pageUrl, index }) => {
                const isLoaded = Boolean(loadedPages[index]);
                const hasFailed = Boolean(failedPages[index]);

                return (
                  <View style={[styles.pageCard, STICKER_CARD]}>
                    <View style={styles.pageHeader}>
                      <View style={[styles.pagePill, STICKER_SM]}>
                        <Text style={styles.pagePillText}>
                          PAGE {index + 1} / {pages.length}
                        </Text>
                      </View>
                    </View>

                    {hasFailed ? (
                      <View style={styles.pageErrorBox}>
                        <Ionicons name="image-outline" size={32} color={SnitchTheme.muted} />
                        <Text style={styles.pageErrorText}>
                          Preview unavailable — tap below to view on web.
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.pageImageWrap}>
                        {!isLoaded ? (
                          <View style={styles.pageSpinner}>
                            <ActivityIndicator size="small" color={SnitchTheme.ink} />
                          </View>
                        ) : null}
                        <Image
                          source={{ uri: pageUrl }}
                          style={styles.pageImage}
                          resizeMode="contain"
                          onLoad={() =>
                            setLoadedPages((prev) => ({ ...prev, [index]: true }))
                          }
                          onError={() =>
                            setFailedPages((prev) => ({ ...prev, [index]: true }))
                          }
                        />
                      </View>
                    )}
                  </View>
                );
              }}
            />
          ) : (
            <View style={[styles.emptyCard, STICKER_CARD]}>
              <Ionicons name="newspaper-outline" size={44} color={SnitchTheme.ink} />
              <Text style={styles.emptyTitle}>Official Weekly Catalogue</Text>
              <Text style={styles.emptyDesc}>
                Browse {flyer.supermarket}'s interactive leaflet and weekly specials directly in the in-app viewer.
              </Text>
            </View>
          )}

          <View style={styles.footer}>
            <Pressable onPress={handleOpenExternal} style={[styles.openBtn, STICKER_CARD]}>
              <Ionicons name="open-outline" size={18} color={SnitchTheme.ink} />
              <Text style={styles.openBtnText}>Open official web flyer</Text>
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
    backgroundColor: 'rgba(7, 9, 36, 0.55)',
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
    marginBottom: 10,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  storeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  storeBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  dateBadge: {
    backgroundColor: SnitchTheme.lavender,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  dateBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: SnitchTheme.ink,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    marginBottom: 12,
  },
  pagesList: {
    paddingBottom: 16,
    gap: 14,
  },
  pageCard: {
    backgroundColor: SnitchTheme.surface,
    borderRadius: 22,
    padding: 10,
  },
  pageHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 8,
  },
  pagePill: {
    backgroundColor: SnitchTheme.bg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pagePillText: {
    fontSize: 10,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  pageImageWrap: {
    width: '100%',
    height: PAGE_IMAGE_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageSpinner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageImage: {
    width: '100%',
    height: '100%',
  },
  pageErrorBox: {
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pageErrorText: {
    fontSize: 12,
    fontWeight: '700',
    color: SnitchTheme.muted,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  emptyCard: {
    flex: 1,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  emptyDesc: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: SnitchTheme.muted,
    textAlign: 'center',
  },
  footer: {
    paddingTop: 10,
  },
  openBtn: {
    backgroundColor: SnitchTheme.lime,
    borderRadius: 999,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  openBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
});
