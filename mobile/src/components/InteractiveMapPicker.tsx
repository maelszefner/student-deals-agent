import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import type { WebView as WebViewType, WebViewMessageEvent } from 'react-native-webview';

const NativeWebView =
  Platform.OS === 'web'
    ? null
    : (require('react-native-webview') as typeof import('react-native-webview')).WebView;

import type { MapSupermarketPin } from '@/services/places';
import { SnitchTheme, STICKER_CARD, STICKER_SM } from '@/theme';

interface InteractiveMapPickerProps {
  center: { lat: number; lon: number };
  radiusKm: number;
  pins: MapSupermarketPin[];
  selectedNames: string[];
  userGps?: { lat: number; lon: number; accuracyM?: number } | null;
  locatingGps?: boolean;
  height?: number;
  style?: ViewStyle;
  onToggleStore: (name: string) => void;
  onPressLocate?: () => void;
}

export function InteractiveMapPicker({
  center,
  radiusKm,
  pins,
  selectedNames,
  userGps = null,
  locatingGps = false,
  height,
  style,
  onToggleStore,
  onPressLocate,
}: InteractiveMapPickerProps) {
  const webViewRef = useRef<WebViewType<Record<string, unknown>>>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [inspectedPin, setInspectedPin] = useState<MapSupermarketPin | null>(null);

  const html = useMemo(() => {
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #EBF5CE;
      -webkit-user-select: none;
      user-select: none;
    }
    .leaflet-control-attribution {
      font-size: 9px !important;
      background: rgba(255,255,255,0.85) !important;
      color: #070924 !important;
    }
    .leaflet-control-attribution a {
      color: #070924 !important;
      font-weight: 700;
    }
    .snitch-pin-hit {
      width: 42px;
      height: 42px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      cursor: pointer;
    }
    .snitch-pin-dot {
      width: 24px;
      height: 24px;
      border-radius: 999px;
      border: 3px solid #070924;
      box-shadow: 0 3px 0 #070924;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: sans-serif;
      font-weight: 900;
      font-size: 12px;
      color: #070924;
    }
    .snitch-pin-dot.selected {
      background: #D2FF00;
      width: 26px;
      height: 26px;
    }
    .snitch-pin-dot.unselected {
      background: #9B6BFF;
      color: #FFFFFF;
    }
    @keyframes snatch-gps-pulse {
      0% { transform: scale(0.7); opacity: 0.9; }
      70% { transform: scale(2.15); opacity: 0; }
      100% { transform: scale(2.15); opacity: 0; }
    }
    .snitch-you-wrap {
      position: relative;
      width: 58px;
      height: 58px;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .snitch-you-pulse {
      position: absolute;
      width: 24px;
      height: 24px;
      border-radius: 999px;
      background: rgba(37, 99, 235, 0.35);
      border: 2px solid rgba(37, 99, 235, 0.75);
      animation: snatch-gps-pulse 1.9s ease-out infinite;
    }
    .snitch-you-core {
      position: relative;
      z-index: 2;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      background: #2563EB;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 2.5px #070924, 0 3px 6px rgba(7, 9, 36, 0.35);
    }
    .snitch-you-tag {
      position: absolute;
      top: -4px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 3;
      background: #070924;
      color: #D2FF00;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.6px;
      padding: 2px 6px;
      border-radius: 999px;
      border: 1.5px solid #D2FF00;
      white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.25);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([${center.lat}, ${center.lon}], 13);

    const providers = [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        opts: { maxZoom: 19, attribution: 'Tiles &copy; Esri' }
      },
      {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        opts: { maxZoom: 19, attribution: '&copy; OpenStreetMap' }
      }
    ];

    let providerIdx = 0;
    let activeTileLayer = null;
    let errorCount = 0;

    function attachProvider(idx) {
      if (idx >= providers.length) return;
      if (activeTileLayer) map.removeLayer(activeTileLayer);
      errorCount = 0;
      const p = providers[idx];
      activeTileLayer = L.tileLayer(p.url, p.opts);
      activeTileLayer.on('tileerror', function() {
        errorCount += 1;
        if (errorCount >= 3 && providerIdx === idx && idx + 1 < providers.length) {
          providerIdx += 1;
          attachProvider(providerIdx);
        }
      });
      activeTileLayer.addTo(map);
    }

    attachProvider(0);

    let centerMarker = null;
    let accuracyCircle = null;
    let radiusCircle = null;
    let pinsLayer = L.layerGroup().addTo(map);
    let lastPinSignature = '';
    let lastCenterLat = null;
    let lastCenterLon = null;

    function postToApp(msg) {
      var str = JSON.stringify(msg);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(str);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage({ __snatchMap: true, payload: str }, '*');
      }
    }

    window.addEventListener('message', function(ev) {
      if (ev.data && ev.data.__snatchMapUpdate && window.updateMapState) {
        window.updateMapState(ev.data.state);
      }
    });

    window.updateMapState = function(state) {
      const lat = state.center.lat;
      const lon = state.center.lon;
      const radiusMeters = Math.max(300, state.radiusKm * 1000);
      const selectedSet = new Set((state.selectedNames || []).map(s => s.toLowerCase()));
      const centerChanged = lastCenterLat === null ||
        Math.abs(lastCenterLat - lat) > 0.0001 ||
        Math.abs(lastCenterLon - lon) > 0.0001;
      if (centerChanged) {
        lastCenterLat = lat;
        lastCenterLon = lon;
      }

      if (!radiusCircle) {
        radiusCircle = L.circle([lat, lon], {
          radius: radiusMeters,
          color: '#070924',
          weight: 2.5,
          fillColor: '#D2FF00',
          fillOpacity: 0.22,
        }).addTo(map);
      } else {
        radiusCircle.setLatLng([lat, lon]);
        radiusCircle.setRadius(radiusMeters);
      }

      const youLat = state.userGps ? state.userGps.lat : lat;
      const youLon = state.userGps ? state.userGps.lon : lon;
      const youLabel = state.userGps ? 'YOU' : 'AREA';
      const youIconHtml =
        '<div class="snitch-you-wrap">' +
          '<div class="snitch-you-tag">' + youLabel + '</div>' +
          '<div class="snitch-you-pulse"></div>' +
          '<div class="snitch-you-core"></div>' +
        '</div>';

      if (!centerMarker) {
        centerMarker = L.marker([youLat, youLon], {
          zIndexOffset: 2500,
          interactive: false,
          icon: L.divIcon({
            className: '',
            html: youIconHtml,
            iconSize: [58, 58],
            iconAnchor: [29, 29],
          }),
        }).addTo(map);
      } else {
        centerMarker.setLatLng([youLat, youLon]);
        centerMarker.setIcon(L.divIcon({
          className: '',
          html: youIconHtml,
          iconSize: [58, 58],
          iconAnchor: [29, 29],
        }));
      }

      if (state.userGps && state.userGps.accuracyM && state.userGps.accuracyM > 0) {
        const accRadius = Math.min(250, Math.max(18, state.userGps.accuracyM));
        if (!accuracyCircle) {
          accuracyCircle = L.circle([youLat, youLon], {
            radius: accRadius,
            color: '#2563EB',
            weight: 1.5,
            dashArray: '4 4',
            fillColor: '#3B82F6',
            fillOpacity: 0.14,
            interactive: false,
          }).addTo(map);
        } else {
          accuracyCircle.setLatLng([youLat, youLon]);
          accuracyCircle.setRadius(accRadius);
        }
      } else if (accuracyCircle) {
        map.removeLayer(accuracyCircle);
        accuracyCircle = null;
      }

      const pinSig = (state.pins || []).map(p => p.id).join(',') + '|' + (state.selectedNames || []).join(',');
      if (pinSig !== lastPinSignature) {
        lastPinSignature = pinSig;
        pinsLayer.clearLayers();
        (state.pins || []).forEach(function(pin) {
          const isSelected = selectedSet.has(pin.name.toLowerCase());
          const iconHtml = '<div class="snitch-pin-hit"><div class="snitch-pin-dot ' +
            (isSelected ? 'selected' : 'unselected') + '">' +
            (isSelected ? '✓' : '') + '</div></div>';

          const marker = L.marker([pin.lat, pin.lon], {
            icon: L.divIcon({
              className: '',
              html: iconHtml,
              iconSize: [42, 42],
              iconAnchor: [21, 21]
            })
          });

          marker.on('add', function() {
            const el = marker.getElement();
            if (!el) return;
            let holdTimer = null;
            let didHold = false;
            let lastTouchEndTs = 0;

            el.addEventListener('touchstart', function(e) {
              e.stopPropagation();
              didHold = false;
              holdTimer = setTimeout(function() {
                didHold = true;
                postToApp({ type: 'inspectStore', pin: pin });
              }, 340);
            }, { passive: true });

            el.addEventListener('touchend', function(e) {
              e.stopPropagation();
              lastTouchEndTs = Date.now();
              if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
              if (!didHold) {
                postToApp({ type: 'toggleStore', name: pin.name });
              }
            });

            el.addEventListener('touchcancel', function() {
              if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
            });

            el.addEventListener('click', function(e) {
              e.stopPropagation();
              if (Date.now() - lastTouchEndTs < 450) return;
              postToApp({ type: 'toggleStore', name: pin.name });
            });

            el.addEventListener('contextmenu', function(e) {
              e.preventDefault();
              e.stopPropagation();
              postToApp({ type: 'inspectStore', pin: pin });
            });
          });

          marker.on('click', function(e) {
            L.DomEvent.stopPropagation(e);
          });

          marker.addTo(pinsLayer);
        });
      }

      if (state.refit || centerChanged) {
        map.invalidateSize(false);
        map.setView([lat, lon], 13, { animate: false });
        map.fitBounds(radiusCircle.getBounds(), { padding: [18, 18], animate: false });
      }
    };

    let resizeTimer = null;
    window.addEventListener('resize', function() {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function() {
        map.invalidateSize(false);
        if (radiusCircle) {
          map.fitBounds(radiusCircle.getBounds(), { padding: [18, 18], animate: false });
        }
      }, 80);
    });
  </script>
</body>
</html>`;
  }, []);

  const latestStateRef = useRef({ center, radiusKm, pins, selectedNames, userGps });
  latestStateRef.current = { center, radiusKm, pins, selectedNames, userGps };

  const pushStateToMap = (state: {
    center: { lat: number; lon: number };
    radiusKm: number;
    pins: MapSupermarketPin[];
    selectedNames: string[];
    userGps?: { lat: number; lon: number; accuracyM?: number } | null;
    refit: boolean;
  }) => {
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage({ __snatchMapUpdate: true, state }, '*');
      return;
    }
    const payload = JSON.stringify(state);
    webViewRef.current?.injectJavaScript(`if (window.updateMapState) { window.updateMapState(${payload}); } true;`);
  };

  useEffect(() => {
    const cur = latestStateRef.current;
    pushStateToMap({
      center: cur.center,
      radiusKm: cur.radiusKm,
      pins,
      selectedNames,
      userGps: cur.userGps,
      refit: false,
    });
  }, [pins, selectedNames, userGps]);

  useEffect(() => {
    const cur = latestStateRef.current;
    pushStateToMap({
      center,
      radiusKm,
      pins: cur.pins,
      selectedNames: cur.selectedNames,
      userGps: cur.userGps,
      refit: true,
    });

    const retryTimer = setTimeout(() => {
      const latest = latestStateRef.current;
      pushStateToMap({
        center: latest.center,
        radiusKm: latest.radiusKm,
        pins: latest.pins,
        selectedNames: latest.selectedNames,
        userGps: latest.userGps,
        refit: true,
      });
    }, 280);
    return () => clearTimeout(retryTimer);
  }, [center.lat, center.lon, radiusKm]);

  const handleLoadEnd = () => {
    const latest = latestStateRef.current;
    pushStateToMap({
      center: latest.center,
      radiusKm: latest.radiusKm,
      pins: latest.pins,
      selectedNames: latest.selectedNames,
      userGps: latest.userGps,
      refit: true,
    });
  };

  const handlePayloadString = (raw: string) => {
    try {
      const msg = JSON.parse(raw) as
        | { type: 'toggleStore'; name: string }
        | { type: 'inspectStore'; pin: MapSupermarketPin };

      if (msg.type === 'toggleStore' && msg.name) {
        onToggleStore(msg.name);
      } else if (msg.type === 'inspectStore' && msg.pin) {
        setInspectedPin(msg.pin);
      }
    } catch {
      // Ignore malformed messages.
    }
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    handlePayloadString(event.nativeEvent.data);
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const listener = (ev: MessageEvent) => {
      const data = ev.data as { __snatchMap?: boolean; payload?: string } | null;
      if (data && data.__snatchMap && typeof data.payload === 'string') {
        handlePayloadString(data.payload);
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  });

  const inspectedSelected = inspectedPin
    ? selectedNames.some((n) => n.toLowerCase() === inspectedPin.name.toLowerCase())
    : false;

  return (
    <View style={[styles.wrapper, STICKER_CARD, height ? { height } : null, style]}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          srcDoc={html}
          onLoad={handleLoadEnd}
          title="Supermarket Map"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            flex: 1,
            backgroundColor: '#EBF5CE',
          }}
        />
      ) : NativeWebView ? (
        <NativeWebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html, baseUrl: 'https://maelszefner.github.io' }}
          style={styles.webview}
          onLoadEnd={handleLoadEnd}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="compatibility"
          nestedScrollEnabled
        />
      ) : null}

      {inspectedPin ? (
        <View style={[styles.calloutCard, STICKER_CARD]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.calloutName} numberOfLines={1}>
              {inspectedPin.name}
            </Text>
            <Text style={styles.calloutSub} numberOfLines={1}>
              {inspectedPin.distanceKm} km away
              {inspectedPin.address ? ` · ${inspectedPin.address}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={() => onToggleStore(inspectedPin.name)}
            style={[
              styles.calloutBtn,
              STICKER_SM,
              inspectedSelected && { backgroundColor: SnitchTheme.lime },
            ]}>
            <Text style={styles.calloutBtnText}>
              {inspectedSelected ? 'Selected ✓' : 'Select'}
            </Text>
          </Pressable>
          <Pressable onPress={() => setInspectedPin(null)} hitSlop={8}>
            <Ionicons name="close" size={18} color={SnitchTheme.ink} />
          </Pressable>
        </View>
      ) : null}

      {onPressLocate ? (
        <Pressable
          onPress={onPressLocate}
          disabled={locatingGps}
          style={[styles.locateFab, STICKER_SM]}
          hitSlop={8}>
          {locatingGps ? (
            <ActivityIndicator size="small" color={SnitchTheme.ink} />
          ) : (
            <Ionicons name="locate" size={20} color="#2563EB" />
          )}
        </Pressable>
      ) : null}

      <View style={styles.legendBar}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#2563EB' }]} />
          <Text style={styles.legendText}>
            {userGps?.accuracyM ? `You (±${userGps.accuracyM}m)` : 'You'}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: SnitchTheme.lime }]} />
          <Text style={styles.legendText}>Selected</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: SnitchTheme.violet }]} />
          <Text style={styles.legendText}>Tap: pick · Hold: info</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    minHeight: 220,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: SnitchTheme.surface,
    marginTop: 10,
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: SnitchTheme.surfaceAlt,
  },
  calloutCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 42,
    backgroundColor: SnitchTheme.surface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  calloutName: {
    fontSize: 14,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  calloutSub: {
    fontSize: 11,
    fontWeight: '700',
    color: SnitchTheme.muted,
  },
  calloutBtn: {
    backgroundColor: SnitchTheme.lavender,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  calloutBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: SnitchTheme.ink,
  },
  locateFab: {
    position: 'absolute',
    right: 12,
    bottom: 42,
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: SnitchTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: SnitchTheme.surface,
    borderTopWidth: 2,
    borderTopColor: SnitchTheme.ink,
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: SnitchTheme.ink,
  },
  legendText: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.ink,
  },
});
