import * as Location from 'expo-location';

import { PRESET_SUPERMARKETS } from '@/config';
import type { NearbySupermarket } from '@/types';

export interface GeocodedLocation {
  lat: number;
  lon: number;
  city: string;
  postalCode: string;
  country: string;
  displayName: string;
}

export interface MapSupermarketPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distanceKm: number;
  address?: string;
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
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeLocation(query: string): Promise<GeocodedLocation> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Enter a city, neighborhood, or postal code.');
  }

  // Primary: Photon (fast, resilient on mobile without strict User-Agent blocks)
  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=1`;
    const resp = await fetchWithTimeout(photonUrl, { headers: { Accept: 'application/json' } }, 8000);
    if (resp.ok) {
      const data = (await resp.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            name?: string;
            city?: string;
            town?: string;
            village?: string;
            state?: string;
            postcode?: string;
            country?: string;
          };
        }>;
      };
      const feature = data.features?.[0];
      const coords = feature?.geometry?.coordinates;
      if (coords && coords.length >= 2) {
        const props = feature?.properties ?? {};
        const city =
          props.city || props.town || props.village || props.name || props.state || trimmed;
        return {
          lat: coords[1],
          lon: coords[0],
          city,
          postalCode: props.postcode || '',
          country: props.country || '',
          displayName: [city, props.postcode, props.country].filter(Boolean).join(', '),
        };
      }
    }
  } catch {
    // Fall through to Nominatim fallback.
  }

  // Fallback: Nominatim
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(trimmed)}`;
  const resp = await fetchWithTimeout(
    nomUrl,
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'StudentDealsApp/1.0 (student-deals-agent)',
      },
    },
    9000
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
    throw new Error(`Could not find "${trimmed}". Try adding your country (e.g. "Madrid 28015, Spain").`);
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
        displayName: [city, first.postalCode, first.country].filter(Boolean).join(', '),
      };
    }
  } catch {
    // Fall back to Photon reverse.
  }

  try {
    const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`;
    const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 8000);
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

async function queryOverpass(lat: number, lon: number, radiusKm: number): Promise<OverpassElement[]> {
  const radiusMeters = Math.max(500, Math.round(radiusKm * 1000));
  const query = `[out:json][timeout:14];nwr["shop"~"supermarket|convenience|grocery|discount|greengrocer|department_store"](around:${radiusMeters},${lat},${lon});out center 100;`;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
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
        14000
      );
      if (!resp.ok) continue;
      const data = (await resp.json()) as { elements?: OverpassElement[] };
      if (Array.isArray(data.elements) && data.elements.length > 0) {
        return data.elements;
      }
    } catch {
      // Try next Overpass mirror.
    }
  }
  return [];
}

const PHOTON_SUPERMARKET_TERMS = [
  'supermarket',
  'supermercado',
  'Mercadona',
  'Lidl',
  'Aldi',
  'Carrefour',
  'Condis',
  'Bonpreu',
  'Dia',
  'Consum',
  'Caprabo',
  'Spar',
];

async function queryPhotonSupermarkets(
  lat: number,
  lon: number,
  radiusKm: number
): Promise<MapSupermarketPin[]> {
  const seenIds = new Set<string>();
  const pins: MapSupermarketPin[] = [];

  await Promise.all(
    PHOTON_SUPERMARKET_TERMS.map(async (term) => {
      try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&lat=${lat}&lon=${lon}&limit=15`;
        const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 8000);
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: {
              osm_id?: number;
              name?: string;
              street?: string;
              housenumber?: string;
              osm_key?: string;
              osm_value?: string;
            };
          }>;
        };

        for (const feat of data.features ?? []) {
          const coords = feat.geometry?.coordinates;
          const props = feat.properties ?? {};
          const name = (props.name || '').trim();
          if (!coords || coords.length < 2 || !name) continue;
          const storeLon = coords[0];
          const storeLat = coords[1];
          const distanceKm = haversineKm(lat, lon, storeLat, storeLon);
          if (distanceKm > radiusKm + 0.5) continue;

          const dedupKey = `${props.osm_id ?? ''}-${name.toLowerCase()}-${storeLat.toFixed(4)}`;
          if (seenIds.has(dedupKey)) continue;
          seenIds.add(dedupKey);

          pins.push({
            id: `photon-${props.osm_id ?? dedupKey}`,
            name,
            lat: storeLat,
            lon: storeLon,
            distanceKm,
            address: [props.street, props.housenumber].filter(Boolean).join(' ') || undefined,
          });
        }
      } catch {
        // Ignore single-term network failures.
      }
    })
  );

  return pins;
}

function normalizeStoreName(tags: Record<string, string>): string | null {
  const raw = (tags.brand || tags.name || '').trim();
  if (!raw) return null;
  return raw.replace(/\s+/g, ' ');
}

function aggregatePins(pins: MapSupermarketPin[]): NearbySupermarket[] {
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
  return Array.from(byKey.values())
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 25);
}

export async function findNearbySupermarketsByCoords(
  lat: number,
  lon: number,
  radiusKm: number
): Promise<{
  pins: MapSupermarketPin[];
  supermarkets: NearbySupermarket[];
  fallbackUsed: boolean;
}> {
  const elements = await queryOverpass(lat, lon, radiusKm);
  let pins: MapSupermarketPin[] = [];

  for (const el of elements) {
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

  if (pins.length === 0) {
    pins = await queryPhotonSupermarkets(lat, lon, radiusKm);
  }

  if (pins.length > 0) {
    const sortedPins = pins.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 45);
    return {
      pins: sortedPins,
      supermarkets: aggregatePins(sortedPins),
      fallbackUsed: false,
    };
  }

  const fallback: NearbySupermarket[] = PRESET_SUPERMARKETS.slice(0, 6).map((name, idx) => ({
    id: `fallback-${idx}`,
    name,
    distanceKm: Math.min(radiusKm, idx + 1),
    branchCount: 1,
    lat,
    lon,
  }));

  return { pins: [], supermarkets: fallback, fallbackUsed: true };
}

export async function findNearbySupermarkets(
  query: string,
  radiusKm: number
): Promise<{
  location: GeocodedLocation;
  pins: MapSupermarketPin[];
  supermarkets: NearbySupermarket[];
  fallbackUsed: boolean;
}> {
  const location = await geocodeLocation(query);
  const res = await findNearbySupermarketsByCoords(location.lat, location.lon, radiusKm);
  return {
    location,
    ...res,
  };
}
