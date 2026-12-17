import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

import {
  PRESET_SUPERMARKETS,
  STORE_TILES_CDN_BASE,
  STORE_TILES_RAW_BASE,
} from '@/config';
import { SUPERMARKETS_SEED } from '@/data/supermarketsSeed';
import type { NearbySupermarket } from '@/types';

export interface GeocodedLocation {
  lat: number;
  lon: number;
  city: string;
  postalCode: string;
  country: string;
  countryCode?: string;
  displayName: string;
}

export interface LocationSuggestion {
  id: string;
  primaryText: string;
  secondaryText: string;
  lat: number;
  lon: number;
  city: string;
  postalCode: string;
  country: string;
}

export interface MapSupermarketPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distanceKm: number;
  address?: string;
}

const CACHE_PREFIX = 'supermarkets_15km_v3_';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MANIFEST_CACHE_KEY = 'store_tiles_manifest_v1';
const MANIFEST_TTL_MS = 24 * 60 * 60 * 1000;
const TILE_CACHE_PREFIX = 'store_tile_v1_';

let memoryManifestTiles: Set<string> | null = null;
let memoryManifestFetchedAt = 0;

interface CompactTilePayload {
  b: string[];
  s: Array<[number, number, number, string?]>;
}

interface TileManifestPayload {
  tiles?: string[];
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 7500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOpenMeteoLocations(
  query: string,
  limit = 6
): Promise<LocationSuggestion[]> {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=${limit}&language=en&format=json`;
    const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 3500);
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      results?: Array<{
        id?: number;
        name: string;
        admin1?: string;
        admin2?: string;
        country?: string;
        postcodes?: string[];
        latitude: number;
        longitude: number;
      }>;
    };
    return (data.results ?? [])
      .filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude) && Boolean(r.name))
      .map((r, i) => ({
        id: `om-${r.id ?? i}-${r.latitude.toFixed(4)}-${r.longitude.toFixed(4)}`,
        primaryText: r.name,
        secondaryText: [r.postcodes?.[0], r.admin1, r.country].filter(Boolean).join(', '),
        lat: r.latitude,
        lon: r.longitude,
        city: r.name,
        postalCode: r.postcodes?.[0] ?? '',
        country: r.country ?? '',
      }));
  } catch {
    return [];
  }
}

async function fetchArcGisLocations(
  query: string,
  limit = 5,
  bias?: { lat: number; lon: number }
): Promise<LocationSuggestion[]> {
  try {
    const biasParam = bias ? `&location=${bias.lon.toFixed(4)},${bias.lat.toFixed(4)}` : '';
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(query)}&f=json&maxLocations=${limit}&outFields=Match_addr,City,Postal,Region,Country,Addr_type&category=City,Subregion,Neighborhood,Postal,Street+Address${biasParam}`;
    const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 4000);
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      candidates?: Array<{
        address?: string;
        location?: { x?: number; y?: number };
        attributes?: {
          Match_addr?: string;
          City?: string;
          Postal?: string;
          Region?: string;
          Country?: string;
          Addr_type?: string;
        };
      }>;
    };

    const items: LocationSuggestion[] = [];
    for (let i = 0; i < (data.candidates?.length ?? 0); i++) {
      const c = data.candidates![i];
      const lat = c.location?.y;
      const lon = c.location?.x;
      if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
        continue;
      }
      const attrs = c.attributes ?? {};
      const addrFirst = (c.address ?? '').split(',')[0]?.trim() || '';
      const primaryText = attrs.City || addrFirst || query;
      const city = attrs.City || primaryText;
      const secondaryParts = [
        attrs.Postal && attrs.Postal !== primaryText ? attrs.Postal : '',
        attrs.Region && attrs.Region !== primaryText ? attrs.Region : '',
        attrs.Country && attrs.Country !== primaryText ? attrs.Country : '',
      ].filter(Boolean);
      const secondaryText =
        secondaryParts.length > 0
          ? secondaryParts.join(', ')
          : (c.address ?? '').split(',').slice(1).join(',').trim();

      items.push({
        id: `ag-${i}-${lat.toFixed(4)}-${lon.toFixed(4)}`,
        primaryText,
        secondaryText,
        lat,
        lon,
        city,
        postalCode: attrs.Postal || '',
        country: attrs.Country || '',
      });
    }
    return items;
  } catch {
    return [];
  }
}

function dedupeSuggestions(items: LocationSuggestion[], max = 5): LocationSuggestion[] {
  const seen = new Set<string>();
  const out: LocationSuggestion[] = [];
  for (const item of items) {
    const key = `${item.primaryText.toLowerCase()}|${item.secondaryText.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

export async function geocodeLocation(query: string): Promise<GeocodedLocation> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Enter a city, neighborhood, or postal code.');
  }

  const quick = await suggestLocations(trimmed);
  if (quick.length > 0) {
    const first = quick[0];
    return {
      lat: first.lat,
      lon: first.lon,
      city: first.city,
      postalCode: first.postalCode,
      country: first.country,
      displayName: [first.primaryText, first.secondaryText].filter(Boolean).join(', '),
    };
  }

  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(trimmed)}`;
  const resp = await fetchWithTimeout(
    nomUrl,
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'StudentDealsApp/1.0 (student-deals-agent)',
      },
    },
    5500
  );

  if (!resp.ok) {
    throw new Error(`Location lookup failed (${resp.status}).`);
  }

  const results = (await resp.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
    address?: {
      city?: string;
      town?: string;
      village?: string;
      municipality?: string;
      state?: string;
      postcode?: string;
      country?: string;
    };
  }>;

  if (!results.length) {
    throw new Error(`Could not find "${trimmed}". Try adding your country.`);
  }

  const first = results[0];
  const addr = first.address ?? {};
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.state || trimmed;

  return {
    lat: parseFloat(first.lat),
    lon: parseFloat(first.lon),
    city,
    postalCode: addr.postcode || '',
    country: addr.country || '',
    displayName: first.display_name,
  };
}

export async function suggestLocations(
  query: string,
  bias?: { lat: number; lon: number }
): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const hasDigits = /\d/.test(trimmed);

  if (!hasDigits) {
    const omResults = await fetchOpenMeteoLocations(trimmed, 6);
    if (omResults.length >= 2) {
      return dedupeSuggestions(omResults, 5);
    }
    const agResults = await fetchArcGisLocations(trimmed, 5, bias);
    const combined = dedupeSuggestions([...omResults, ...agResults], 5);
    if (combined.length > 0) return combined;
  } else {
    const agResults = await fetchArcGisLocations(trimmed, 5, bias);
    if (agResults.length > 0) {
      return dedupeSuggestions(agResults, 5);
    }
    const omResults = await fetchOpenMeteoLocations(trimmed, 5);
    if (omResults.length > 0) {
      return dedupeSuggestions(omResults, 5);
    }
  }

  const results: LocationSuggestion[] = [];
  const seen = new Set<string>();
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(trimmed)}`;
    const resp = await fetchWithTimeout(
      nomUrl,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'StudentDealsApp/1.0 (student-deals-agent)',
        },
      },
      4000
    );
    if (!resp.ok) return results;

    const rows = (await resp.json()) as Array<{
      place_id?: number;
      lat: string;
      lon: string;
      class?: string;
      display_name: string;
      address?: {
        road?: string;
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
        state?: string;
        postcode?: string;
        country?: string;
      };
    }>;

    const nomRejectedClasses = new Set(['shop', 'amenity', 'tourism', 'leisure', 'office']);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (row.class && nomRejectedClasses.has(row.class.toLowerCase())) continue;

      const addr = row.address ?? {};
      const city = addr.city || addr.town || addr.village || addr.municipality || addr.state || trimmed;
      const primaryText =
        addr.road || addr.suburb || addr.neighbourhood || city || row.display_name.split(',')[0] || trimmed;
      const secondaryText = [
        addr.postcode,
        city !== primaryText ? city : '',
        addr.state,
        addr.country,
      ]
        .filter(Boolean)
        .join(', ');

      const candidate: LocationSuggestion = {
        id: `nm-${row.place_id ?? i}-${row.lat}-${row.lon}`,
        primaryText,
        secondaryText,
        lat: parseFloat(row.lat),
        lon: parseFloat(row.lon),
        city,
        postalCode: addr.postcode || '',
        country: addr.country || '',
      };
      const key = `${candidate.primaryText.toLowerCase()}|${candidate.secondaryText.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push(candidate);
      }
      if (results.length >= 5) break;
    }
  } catch {
    return [];
  }

  return results;
}

export async function reverseGeocodeCoords(lat: number, lon: number): Promise<GeocodedLocation> {
  try {
    const places = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    const first = places[0];
    if (first) {
      const city = first.city || first.subregion || first.region || 'Current Area';
      return {
        lat,
        lon,
        city,
        postalCode: first.postalCode || '',
        country: first.country || '',
        countryCode: first.isoCountryCode || '',
        displayName: [city, first.postalCode, first.country].filter(Boolean).join(', '),
      };
    }
  } catch {
    // Fall back to Photon reverse.
  }

  try {
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const resp = await fetchWithTimeout(bdcUrl, { headers: { Accept: 'application/json' } }, 5000);
    if (resp.ok) {
      const data = (await resp.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        postcode?: string;
        countryName?: string;
        countryCode?: string;
      };
      const city = data.city || data.locality || data.principalSubdivision || 'Current Area';
      if (data.countryCode || data.countryName) {
        return {
          lat,
          lon,
          city,
          postalCode: data.postcode || '',
          country: data.countryName || '',
          countryCode: data.countryCode || '',
          displayName: [city, data.postcode, data.countryName].filter(Boolean).join(', '),
        };
      }
    }
  } catch {
    // Fall back to Photon reverse.
  }

  try {
    const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`;
    const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 5000);
    if (resp.ok) {
      const data = (await resp.json()) as {
        features?: Array<{
          properties?: {
            city?: string;
            town?: string;
            village?: string;
            name?: string;
            postcode?: string;
            country?: string;
            countrycode?: string;
          };
        }>;
      };
      const props = data.features?.[0]?.properties ?? {};
      const city = props.city || props.town || props.village || props.name || 'Current Area';
      return {
        lat,
        lon,
        city,
        postalCode: props.postcode || '',
        country: props.country || '',
        countryCode: props.countrycode || '',
        displayName: [city, props.postcode, props.country].filter(Boolean).join(', '),
      };
    }
  } catch {
    // Ignore reverse lookup error.
  }

  return {
    lat,
    lon,
    city: 'Current Area',
    postalCode: '',
    country: '',
    displayName: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
  };
}

interface OverpassElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function normalizeStoreName(tags: Record<string, string>): string | null {
  const raw = (tags.brand || tags.name || '').trim();
  if (!raw) return null;
  return raw.replace(/\s+/g, ' ');
}

async function raceOverpassQuery(
  query: string,
  lat: number,
  lon: number,
  timeoutMs = 8000
): Promise<MapSupermarketPin[]> {
  const attempts = OVERPASS_ENDPOINTS.map(async (endpoint) => {
    const resp = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(query)}`,
      },
      timeoutMs
    );
    if (!resp.ok) throw new Error('Overpass HTTP error');
    const data = (await resp.json()) as { elements?: OverpassElement[] };
    const elems = data.elements ?? [];
    if (elems.length === 0) throw new Error('No elements');

    const pins: MapSupermarketPin[] = [];
    for (const el of elems) {
      const tags = el.tags ?? {};
      const name = normalizeStoreName(tags);
      const elLat = el.lat ?? el.center?.lat;
      const elLon = el.lon ?? el.center?.lon;
      if (!name || elLat === undefined || elLon === undefined) continue;
      const distanceKm = haversineKm(lat, lon, elLat, elLon);
      const address = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
      pins.push({
        id: `osm-${el.id}`,
        name,
        lat: elLat,
        lon: elLon,
        distanceKm,
        address: address || undefined,
      });
    }
    return pins;
  });

  try {
    return await Promise.any(attempts);
  } catch {
    return [];
  }
}

/**
 * Optional Google Places API (New) lookup when EXPO_PUBLIC_GOOGLE_PLACES_API_KEY is configured.
 * If unset, returns [] immediately so worldwide OSM 2-ring discovery works with zero setup.
 */
async function queryGooglePlacesSupermarkets(
  lat: number,
  lon: number
): Promise<MapSupermarketPin[]> {
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) return [];

  try {
    const resp = await fetchWithTimeout(
      'https://places.googleapis.com/v1/places:searchNearby',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location',
        },
        body: JSON.stringify({
          includedTypes: ['supermarket', 'grocery_store'],
          maxResultCount: 20,
          rankPreference: 'DISTANCE',
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lon },
              radius: 5000.0,
            },
          },
        }),
      },
      6000
    );

    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
      }>;
    };

    const pins: MapSupermarketPin[] = [];
    for (const p of data.places ?? []) {
      const name = p.displayName?.text?.trim();
      const pLat = p.location?.latitude;
      const pLon = p.location?.longitude;
      if (!name || pLat === undefined || pLon === undefined) continue;
      pins.push({
        id: `gplaces-${p.id ?? `${pLat}-${pLon}`}`,
        name,
        lat: pLat,
        lon: pLon,
        distanceKm: haversineKm(lat, lon, pLat, pLon),
        address: p.formattedAddress || undefined,
      });
    }
    return pins;
  } catch {
    return [];
  }
}

async function queryPhotonFallback15km(lat: number, lon: number): Promise<MapSupermarketPin[]> {
  const seen = new Set<string>();
  const pins: MapSupermarketPin[] = [];

  await Promise.all(
    ['supermarket', 'grocery', 'Lidl', 'Aldi', 'Carrefour', 'Mercadona', 'Tesco'].map(
      async (term) => {
        try {
          const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&lat=${lat}&lon=${lon}&limit=15`;
          const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 5000);
          if (!resp.ok) return;
          const data = (await resp.json()) as {
            features?: Array<{
              geometry?: { coordinates?: [number, number] };
              properties?: {
                osm_id?: number;
                name?: string;
                street?: string;
                housenumber?: string;
              };
            }>;
          };
          for (const feat of data.features ?? []) {
            const coords = feat.geometry?.coordinates;
            const props = feat.properties ?? {};
            const name = (props.name || '').trim();
            if (!coords || coords.length < 2 || !name) continue;
            const distanceKm = haversineKm(lat, lon, coords[1], coords[0]);
            if (distanceKm > 15.5) continue;
            const k = `${name.toLowerCase()}-${coords[1].toFixed(3)}-${coords[0].toFixed(3)}`;
            if (seen.has(k)) continue;
            seen.add(k);
            pins.push({
              id: `photon-${props.osm_id ?? k}`,
              name,
              lat: coords[1],
              lon: coords[0],
              distanceKm,
              address: [props.street, props.housenumber].filter(Boolean).join(' ') || undefined,
            });
          }
        } catch {
          // Ignore single-term failure.
        }
      }
    )
  );

  return pins;
}

export function getSeedPinsNear(lat: number, lon: number, maxKm = 15): MapSupermarketPin[] {
  return SUPERMARKETS_SEED.map((s) => ({
    ...s,
    distanceKm: haversineKm(lat, lon, s.lat, s.lon),
  }))
    .filter((s) => s.distanceKm <= maxKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

function mergePinLists(...lists: MapSupermarketPin[][]): MapSupermarketPin[] {
  const seen = new Set<string>();
  const merged: MapSupermarketPin[] = [];

  for (const list of lists) {
    for (const pin of list) {
      const key = `${pin.name.toLowerCase()}-${pin.lat.toFixed(3)}-${pin.lon.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(pin);
    }
  }
  return merged.sort((a, b) => a.distanceKm - b.distanceKm);
}

function getCacheKey(lat: number, lon: number): string {
  const gLat = (Math.round(lat * 50) / 50).toFixed(2);
  const gLon = (Math.round(lon * 50) / 50).toFixed(2);
  return `${CACHE_PREFIX}${gLat}_${gLon}`;
}

export function getNeededTileKeys(lat: number, lon: number, radiusKm = 15): string[] {
  const latDelta = radiusKm / 111;
  const lonDelta = radiusKm / Math.max(20, 111 * Math.cos(toRadians(lat)));

  const minLatIdx = Math.floor((lat - latDelta) * 2);
  const maxLatIdx = Math.floor((lat + latDelta) * 2);
  const minLonIdx = Math.floor((lon - lonDelta) * 2);
  const maxLonIdx = Math.floor((lon + lonDelta) * 2);

  const keys: string[] = [];
  for (let latIdx = minLatIdx; latIdx <= maxLatIdx; latIdx += 1) {
    const latBand = Math.floor(latIdx / 4);
    for (let lonIdx = minLonIdx; lonIdx <= maxLonIdx; lonIdx += 1) {
      keys.push(`b${latBand}/${latIdx}_${lonIdx}`);
    }
  }
  return keys;
}

async function fetchJsonWithFallback<T>(cdnUrl: string, rawUrl: string, timeoutMs = 4500): Promise<T | null> {
  for (const url of [cdnUrl, rawUrl]) {
    try {
      const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, timeoutMs);
      if (resp.ok) {
        return (await resp.json()) as T;
      }
    } catch {
      // Try fallback mirror.
    }
  }
  return null;
}

async function fetchTileManifest(): Promise<Set<string> | null> {
  if (memoryManifestTiles && Date.now() - memoryManifestFetchedAt < MANIFEST_TTL_MS) {
    return memoryManifestTiles;
  }

  try {
    const cachedRaw = await AsyncStorage.getItem(MANIFEST_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as { savedAt: number; tiles: string[] };
      if (Date.now() - parsed.savedAt < MANIFEST_TTL_MS && Array.isArray(parsed.tiles)) {
        memoryManifestTiles = new Set(parsed.tiles);
        memoryManifestFetchedAt = parsed.savedAt;
        return memoryManifestTiles;
      }
    }
  } catch {
    // Ignore manifest cache read error.
  }

  const data = await fetchJsonWithFallback<TileManifestPayload>(
    `${STORE_TILES_CDN_BASE}/manifest.json`,
    `${STORE_TILES_RAW_BASE}/manifest.json`,
    5000
  );
  if (!data || !Array.isArray(data.tiles)) {
    return null;
  }

  const now = Date.now();
  memoryManifestTiles = new Set(data.tiles);
  memoryManifestFetchedAt = now;
  AsyncStorage.setItem(
    MANIFEST_CACHE_KEY,
    JSON.stringify({ savedAt: now, tiles: data.tiles })
  ).catch(() => {});

  return memoryManifestTiles;
}

function expandTilePayload(
  tileKey: string,
  payload: CompactTilePayload,
  centerLat: number,
  centerLon: number
): MapSupermarketPin[] {
  const brands = Array.isArray(payload.b) ? payload.b : [];
  const rows = Array.isArray(payload.s) ? payload.s : [];
  const pins: MapSupermarketPin[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length < 3) continue;
    const brandName = brands[row[0]];
    const sLat = row[1];
    const sLon = row[2];
    if (!brandName || typeof sLat !== 'number' || typeof sLon !== 'number') continue;
    const distanceKm = haversineKm(centerLat, centerLon, sLat, sLon);
    if (distanceKm > 15.5) continue;
    pins.push({
      id: `tile-${tileKey}-${i}`,
      name: brandName,
      lat: sLat,
      lon: sLon,
      distanceKm,
      address: typeof row[3] === 'string' && row[3] ? row[3] : undefined,
    });
  }
  return pins;
}

async function fetchSingleTile(
  tileKey: string,
  centerLat: number,
  centerLon: number
): Promise<MapSupermarketPin[]> {
  const cacheKey = `${TILE_CACHE_PREFIX}${tileKey.replace(/\//g, '_')}`;
  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { savedAt: number; payload: CompactTilePayload };
      if (Date.now() - parsed.savedAt < CACHE_TTL_MS && parsed.payload) {
        return expandTilePayload(tileKey, parsed.payload, centerLat, centerLon);
      }
    }
  } catch {
    // Ignore tile cache error.
  }

  const payload = await fetchJsonWithFallback<CompactTilePayload>(
    `${STORE_TILES_CDN_BASE}/tiles/${tileKey}.json`,
    `${STORE_TILES_RAW_BASE}/tiles/${tileKey}.json`,
    5000
  );
  if (!payload || !Array.isArray(payload.s)) return [];

  AsyncStorage.setItem(
    cacheKey,
    JSON.stringify({ savedAt: Date.now(), payload })
  ).catch(() => {});

  return expandTilePayload(tileKey, payload, centerLat, centerLon);
}

async function fetchTiledSupermarkets15km(lat: number, lon: number): Promise<MapSupermarketPin[]> {
  const needed = getNeededTileKeys(lat, lon, 15.5);
  const manifest = await fetchTileManifest();
  if (!manifest) return [];

  const available = needed.filter((k) => manifest.has(k));
  if (available.length === 0) return [];

  const chunks = await Promise.all(available.map((key) => fetchSingleTile(key, lat, lon)));
  return chunks.flat();
}

/**
 * Fetches supermarkets within 15 km:
 * 1. Instant local verified seed pins + v3 AsyncStorage area cache
 * 2. Geo-tiled CDN database (~100ms, 1-4 tiny tiles around user, zero Overpass latency) + optional Google Places
 * 3. Worldwide 2-ring Overpass + Photon fallback outside tiled countries
 */
export async function fetchAreaSupermarkets15km(
  lat: number,
  lon: number
): Promise<MapSupermarketPin[]> {
  const seedPins = getSeedPinsNear(lat, lon, 15.5);
  const cacheKey = getCacheKey(lat, lon);

  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { savedAt: number; pins: MapSupermarketPin[] };
      if (Date.now() - parsed.savedAt < CACHE_TTL_MS && Array.isArray(parsed.pins)) {
        const recalculated = parsed.pins.map((p) => ({
          ...p,
          distanceKm: haversineKm(lat, lon, p.lat, p.lon),
        }));
        return mergePinLists(recalculated, seedPins);
      }
    }
  } catch {
    // Ignore cache read error.
  }

  const [googlePins, tiledPins] = await Promise.all([
    queryGooglePlacesSupermarkets(lat, lon),
    fetchTiledSupermarkets15km(lat, lon),
  ]);

  let livePins = mergePinLists(googlePins, tiledPins);

  if (tiledPins.length === 0) {
    const nearQuery = `[out:json][timeout:8];nwr["shop"~"^(supermarket|discount|grocery|convenience)$"](around:4500,${lat},${lon});out center;`;
    const outerQuery = `[out:json][timeout:8];(node["shop"~"^(supermarket|discount)$"](around:15000,${lat},${lon});way["shop"~"^(supermarket|discount)$"](around:15000,${lat},${lon}););out center 800;`;

    const [nearPins, outerPins] = await Promise.all([
      raceOverpassQuery(nearQuery, lat, lon, 8500),
      raceOverpassQuery(outerQuery, lat, lon, 8500),
    ]);

    livePins = mergePinLists(googlePins, nearPins, outerPins);
    if (livePins.length === 0) {
      livePins = await queryPhotonFallback15km(lat, lon);
    }
  }

  const combined = mergePinLists(livePins, seedPins);
  if (combined.length > 0) {
    AsyncStorage.setItem(
      cacheKey,
      JSON.stringify({ savedAt: Date.now(), pins: combined })
    ).catch(() => {});
  }
  return combined;
}

/**
 * Pure synchronous radius filter (<1ms) so dragging the continuous radius slider
 * updates both the map circle and store list instantaneously with zero network delay.
 */
export function filterSupermarketsByRadius(
  allPins: MapSupermarketPin[],
  radiusKm: number
): {
  pins: MapSupermarketPin[];
  supermarkets: NearbySupermarket[];
  fallbackUsed: boolean;
} {
  const pins = allPins
    .filter((p) => p.distanceKm <= radiusKm + 0.15)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 120);

  const byKey = new Map<string, NearbySupermarket>();
  for (const pin of pins) {
    const key = pin.name.toLowerCase();
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        id: pin.id,
        name: pin.name,
        distanceKm: pin.distanceKm,
        branchCount: 1,
        address: pin.address,
        lat: pin.lat,
        lon: pin.lon,
      });
    } else {
      existing.branchCount += 1;
      if (pin.distanceKm < existing.distanceKm) {
        existing.distanceKm = pin.distanceKm;
        existing.lat = pin.lat;
        existing.lon = pin.lon;
        if (pin.address) existing.address = pin.address;
      }
    }
  }

  const supermarkets = Array.from(byKey.values())
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 40);

  if (supermarkets.length > 0) {
    return { pins, supermarkets, fallbackUsed: false };
  }

  const fallback: NearbySupermarket[] = PRESET_SUPERMARKETS.slice(0, 6).map((name, idx) => ({
    id: `fallback-${idx}`,
    name,
    distanceKm: Math.min(radiusKm, idx + 1),
    branchCount: 1,
    lat: 0,
    lon: 0,
  }));

  return { pins: [], supermarkets: fallback, fallbackUsed: true };
}
