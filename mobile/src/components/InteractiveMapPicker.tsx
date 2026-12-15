import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';

import type { MapSupermarketPin } from '@/services/places';
import { SnitchTheme, STICKER_CARD } from '@/theme';

interface InteractiveMapPickerProps {
  center: { lat: number; lon: number };
  radiusKm: number;
  pins: MapSupermarketPin[];
  selectedNames: string[];
  onToggleStore: (name: string) => void;
  onMoveCenter: (lat: number, lon: number) => void;
}

export function InteractiveMapPicker({
  center,
  radiusKm,
  pins,
  selectedNames,
  onToggleStore,
  onMoveCenter,
}: InteractiveMapPickerProps) {
  const webViewRef = useRef<WebView<Record<string, unknown>>>(null);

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
      background: #0D0D11;
    }
    .osm-dark-filter .leaflet-tile-pane {
      filter: invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%);
    }
    .leaflet-control-attribution {
      font-size: 9px !important;
      background: rgba(13,13,17,0.75) !important;
      color: #9CA3AF !important;
    }
    .leaflet-control-attribution a {
      color: #C6FF00 !important;
    }
    .store-tooltip {
      background: #17171F;
      color: #FAFAFA;
      border: 2px solid #000000;
      border-radius: 999px;
      font-family: sans-serif;
      font-weight: 800;
      font-size: 11px;
      padding: 3px 9px;
      box-shadow: 2px 2px 0 #000;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([${center.lat}, ${center.lon}], 13);
    const mapEl = document.getElementById('map');

    const providers = [
      {
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        opts: { maxZoom: 19, subdomains: 'abcd', attribution: '&copy; OSM &copy; CARTO' },
        darkFilter: false
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        opts: { maxZoom: 16, attribution: '&copy; Esri' },
        darkFilter: false
      },
      {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        opts: { maxZoom: 19, attribution: '&copy; OpenStreetMap' },
        darkFilter: true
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
      if (p.darkFilter) {
        mapEl.classList.add('osm-dark-filter');
      } else {
        mapEl.classList.remove('osm-dark-filter');
      }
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
    let radiusCircle = null;
    let pinsLayer = L.layerGroup().addTo(map);

    window.updateMapState = function(state) {
      const lat = state.center.lat;
      const lon = state.center.lon;
      const radiusMeters = Math.max(300, state.radiusKm * 1000);
      const selectedSet = new Set((state.selectedNames || []).map(s => s.toLowerCase()));

      if (centerMarker) map.removeLayer(centerMarker);
      if (radiusCircle) map.removeLayer(radiusCircle);

      radiusCircle = L.circle([lat, lon], {
        radius: radiusMeters,
        color: '#C6FF00',
        weight: 2.5,
        fillColor: '#C6FF00',
        fillOpacity: 0.12,
      }).addTo(map);

      centerMarker = L.circleMarker([lat, lon], {
        radius: 8,
        color: '#000000',
        weight: 3,
        fillColor: '#FFE500',
        fillOpacity: 1,
      }).addTo(map);

      pinsLayer.clearLayers();
      (state.pins || []).forEach(function(pin) {
        const isSelected = selectedSet.has(pin.name.toLowerCase());
        const marker = L.circleMarker([pin.lat, pin.lon], {
          radius: isSelected ? 10 : 7.5,
          color: '#000000',
          weight: 2.5,
          fillColor: isSelected ? '#C6FF00' : '#38BDF8',
          fillOpacity: 1,
        });
        marker.bindTooltip(pin.name + ' (' + pin.distanceKm + ' km)', {
          direction: 'top',
          offset: [0, -6],
          className: 'store-tooltip',
        });
        marker.on('click', function(e) {
          L.DomEvent.stopPropagation(e);
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggleStore', name: pin.name }));
        });
        marker.addTo(pinsLayer);
      });

      if (state.refit) {
        map.fitBounds(radiusCircle.getBounds(), { padding: [18, 18] });
      }
    };

    map.on('click', function(e) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'moveCenter',
        lat: e.latlng.lat,
        lon: e.latlng.lng
      }));
    });
  </script>
</body>
</html>`;
  }, []);

  const prevCenterRef = useRef<{ lat: number; lon: number; radiusKm: number } | null>(null);

  useEffect(() => {
    const prev = prevCenterRef.current;
    const refit =
      !prev ||
      Math.abs(prev.lat - center.lat) > 0.0001 ||
      Math.abs(prev.lon - center.lon) > 0.0001 ||
      prev.radiusKm !== radiusKm;
    prevCenterRef.current = { lat: center.lat, lon: center.lon, radiusKm };

    const payload = JSON.stringify({
      center,
      radiusKm,
      pins,
      selectedNames,
      refit,
    });
    webViewRef.current?.injectJavaScript(`if (window.updateMapState) { window.updateMapState(${payload}); } true;`);
  }, [center, radiusKm, pins, selectedNames]);

  const handleLoadEnd = () => {
    const payload = JSON.stringify({
      center,
      radiusKm,
      pins,
      selectedNames,
      refit: true,
    });
    webViewRef.current?.injectJavaScript(`if (window.updateMapState) { window.updateMapState(${payload}); } true;`);
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as
        | { type: 'toggleStore'; name: string }
        | { type: 'moveCenter'; lat: number; lon: number };

      if (msg.type === 'toggleStore' && msg.name) {
        onToggleStore(msg.name);
      } else if (msg.type === 'moveCenter') {
        onMoveCenter(msg.lat, msg.lon);
      }
    } catch {
      // Ignore malformed messages.
    }
  };

  return (
    <View style={[styles.wrapper, STICKER_CARD]}>
      <WebView<Record<string, unknown>>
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
      <View style={styles.legendBar}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: SnitchTheme.yellow }]} />
          <Text style={styles.legendText}>You</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: SnitchTheme.lime }]} />
          <Text style={styles.legendText}>Selected</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: SnitchTheme.cyan }]} />
          <Text style={styles.legendText}>Tap pin to pick</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: 260,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: SnitchTheme.surface,
    marginTop: 12,
  },
  webview: {
    flex: 1,
    backgroundColor: SnitchTheme.bg,
  },
  legendBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: SnitchTheme.surfaceAlt,
    borderTopWidth: 2,
    borderTopColor: SnitchTheme.hardBorder,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: SnitchTheme.hardBorder,
  },
  legendText: {
    fontSize: 10,
    fontWeight: '800',
    color: SnitchTheme.text,
  },
});
