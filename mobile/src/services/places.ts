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

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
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

export async function geocodeLocation(query: string): Promise<GeocodedLocation> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Enter a city, neighborhood, or postal code.');
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(trimmed)}`;
  const resp = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'StudentDealsApp/1.0 (student-deals-agent)',
    },
  });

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
  const postalCode = addr.postcode || '';
  const country = addr.country || '';

  return {
    lat: parseFloat(first.lat),
    lon: parseFloat(first.lon),
    city,
    postalCode,
    country,
    displayName: first.display_name,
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
  const query = `[out:json][timeout:15];(node["shop"~"supermarket|grocery|discount"](around:${radiusMeters},${lat},${lon});way["shop"~"supermarket|grocery|discount"](around:${radiusMeters},${lat},${lon}););out center 80;`;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!resp.ok) continue;
      const data = (await resp.json()) as { elements?: OverpassElement[] };
      if (Array.isArray(data.elements)) {
        return data.elements;
      }
    } catch {
      // Try next Overpass mirror.
    }
  }
  return [];
}

function normalizeStoreName(tags: Record<string, string>): string | null {
  const raw = (tags.brand || tags.name || '').trim();
  if (!raw) return null;
  // Clean branch suffixes like "Carrefour Express" vs "Mercadona"
  return raw.replace(/\s+/g, ' ');
}

export async function findNearbySupermarkets(
  query: string,
  radiusKm: number
): Promise<{
  location: GeocodedLocation;
  supermarkets: NearbySupermarket[];
  fallbackUsed: boolean;
}> {
  const location = await geocodeLocation(query);
  const elements = await queryOverpass(location.lat, location.lon, radiusKm);

  const byKey = new Map<string, NearbySupermarket>();

  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = normalizeStoreName(tags);
    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    if (!name || elLat === undefined || elLon === undefined) continue;

    const distanceKm = haversineKm(location.lat, location.lon, elLat, elLon);
    const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
    const key = name.toLowerCase();

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        id: `${el.id}`,
        name,
        distanceKm,
        branchCount: 1,
        address: street || undefined,
        lat: elLat,
        lon: elLon,
      });
    } else {
      existing.branchCount += 1;
      if (distanceKm < existing.distanceKm) {
        existing.distanceKm = distanceKm;
        existing.lat = elLat;
        existing.lon = elLon;
        if (street) existing.address = street;
      }
    }
  }

  const sorted = Array.from(byKey.values())
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 25);

  if (sorted.length > 0) {
    return { location, supermarkets: sorted, fallbackUsed: false };
  }

  const fallback: NearbySupermarket[] = PRESET_SUPERMARKETS.slice(0, 6).map((name, idx) => ({
    id: `fallback-${idx}`,
    name,
    distanceKm: Math.min(radiusKm, idx + 1),
    branchCount: 1,
    lat: location.lat,
    lon: location.lon,
  }));

  return { location, supermarkets: fallback, fallbackUsed: true };
}
