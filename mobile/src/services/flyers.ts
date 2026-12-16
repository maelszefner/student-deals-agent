import AsyncStorage from '@react-native-async-storage/async-storage';

import { convertAmount, FLYERS_CDN_BASE, FLYERS_RAW_BASE } from '@/config';
import { FALLBACK_DEALS, FALLBACK_FLYERS } from '@/data/fallbackFlyers';
import { fetchLatestDeals } from '@/storage';
import type { Deal, Flyer, Recipe, RegionFlyersPayload, UserConfig } from '@/types';

export type FlyerRegionCode = 'ch' | 'fr' | 'es' | 'de' | 'global';

export interface FlyersAndDealsResult {
  deals: Deal[];
  flyers: Flyer[];
  recipes: Recipe[];
  currency: string;
  generatedAt: string;
  source: 'remote' | 'cache' | 'bundled';
}

const REGION_CACHE_PREFIX = 'snatch_flyers_region_v2_';
const REGION_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const NON_EDIBLE_REGEX =
  /l'or[eé]al|loreal|schwarzkopf|gliss|goldwell|moroccanoil|nivea|\bdove\b|pantene|garnier|maybelline|revlon|rituals|weleda|eucerin|cerave|neutrogena|\bpalmolive\b|duschcreme|\bconditioner\b|\bshampoo\b|sp[uü]lung|haarmaske|gesichtspflege|feuchtigkeitspflege|tagespflege|nachtpflege|reinigungsgel|waschgel|\bmascara\b|lippenstift|lipstick|foundation|concealer|nagellack|parf[uü]m|bodylotion|duschgel|shower gel|\bdeodorant\b|zahnpasta|oral-b|sensodyne|gillette|ersatzklingen|rasierer|kosmetik|make-?up|waschmittel|waschmaschine|maschinenreiniger|sp[uü]lglanz|sp[uü]lmittel|putzmittel|durgol|\bvanish\b|oxi action|color pulver|kopierpapier|geschenkpapier|toilettenpapier|haushaltst[uü]cher|k[uü]chenpapier|\bplenty\b|\bglade\b|duftspray|fleeceshirt|polsterstuhl|\bsheba\b|\bwhiskas\b|\btoaster\b|kapselmaschine|kaffeemaschine|k[uü]chenmaschine|\btassimo\b|\bcafissimo\b|saugroboter|staubsauger|bluetooth|\bspeaker\b|matratze|\btisch\b|gartenlounge|trekkingstock|maga color|pampers|windeln|katzenfutter|hundefutter/i;

export function isEdibleDeal(deal: Deal): boolean {
  const norm = `${deal.item || ''} ${deal.category || ''}`
    .replace(/[\u2018\u2019\u00B4`]/g, "'")
    .trim();
  return Boolean(norm) && !NON_EDIBLE_REGEX.test(norm);
}

interface CachedRegionEntry {
  fetchedAt: number;
  payload: RegionFlyersPayload;
}

const CHAIN_ALIASES: Array<{ match: RegExp; key: string; parent?: string }> = [
  // Switzerland
  { match: /\bmigros\b|migrolino|mm\s+migros|mmm\s+migros|migros\s+partner/i, key: 'migros' },
  { match: /\bcoop\b|coop\s+city|coop\s+pronto|coop\s+megastore/i, key: 'coop' },
  { match: /\bdenner\b|denner\s+partner|denner\s+express/i, key: 'denner' },
  { match: /\bvolg\b/i, key: 'volg' },
  { match: /\bmanor\b/i, key: 'manor' },
  { match: /\botto'?s\b/i, key: 'otto-s' },
  // France
  { match: /carrefour\s+market/i, key: 'carrefour-market', parent: 'carrefour' },
  { match: /\bcarrefour\b|carrefour\s+contact|carrefour\s+express|carrefour\s+city/i, key: 'carrefour' },
  { match: /e\.?\s*leclerc|centre\s+commercial\s+e\.?\s*leclerc/i, key: 'e-leclerc' },
  { match: /intermarch[eé]/i, key: 'intermarche' },
  { match: /\bauchan\b|my\s+auchan|auchan\s+supermarch|auchan\s+drive/i, key: 'auchan' },
  { match: /\bu\s+express\b/i, key: 'u-express', parent: 'super-u' },
  { match: /\bsuper\s+u\b|\bhyper\s+u\b|syst[eè]me\s+u|\bcoop[eé]rative\s+u\b/i, key: 'super-u' },
  { match: /\bmonoprix\b|monop'/i, key: 'monoprix' },
  { match: /\bfranprix\b/i, key: 'franprix' },
  { match: /\bpicard\b/i, key: 'picard' },
  { match: /\bgrand\s+frais\b/i, key: 'grand-frais' },
  { match: /\bbiocoop\b/i, key: 'biocoop' },
  { match: /\bnetto\b/i, key: 'netto' },
  // Spain
  { match: /\bmercadona\b/i, key: 'mercadona' },
  { match: /\bdia\b|dia\s+market|dia\s+maxi|la\s+plaza\s+de\s+dia/i, key: 'dia' },
  { match: /\balcampo\b|simply\s+market/i, key: 'alcampo' },
  { match: /\beroski\b|eroski\s+city|eroski\s+center|familia/i, key: 'eroski' },
  { match: /\bconsum\b|\bcharter\b/i, key: 'consum' },
  { match: /\bbonpreu\b|\besclat\b/i, key: 'bonpreu' },
  { match: /\bcaprabo\b/i, key: 'caprabo' },
  { match: /\bcondis\b/i, key: 'condis' },
  { match: /\bcovir[aá]n\b/i, key: 'coviran' },
  { match: /\bahorram[aá]s\b/i, key: 'ahorramas' },
  { match: /\bgadis\b/i, key: 'gadis' },
  { match: /\bbm\b|bm\s+supermercados/i, key: 'bm' },
  // Pan-European / Germany
  { match: /\blidl\b/i, key: 'lidl' },
  { match: /\baldi\b|aldi\s+s[uü]d|aldi\s+nord|aldi\s+suisse/i, key: 'aldi' },
  { match: /\bspar\b|eurospar|interspar/i, key: 'spar' },
  { match: /\brewe\b/i, key: 'rewe' },
  { match: /\bedeka\b|e-center/i, key: 'edeka' },
  { match: /\bpenny\b/i, key: 'penny' },
  { match: /\bkaufland\b/i, key: 'kaufland' },
  { match: /\bnorma\b/i, key: 'norma' },
  // Global
  { match: /\bdelhaize\b|ad\s+delhaize/i, key: 'delhaize' },
  { match: /\bcolruyt\b/i, key: 'colruyt' },
  { match: /\bconad\b/i, key: 'conad' },
  { match: /\besselunga\b/i, key: 'esselunga' },
  { match: /\beurospin\b/i, key: 'eurospin' },
  { match: /\bpingo\s+doce\b/i, key: 'pingo-doce' },
  { match: /\bcontinente\b/i, key: 'continente' },
  { match: /\btesco\b/i, key: 'tesco' },
  { match: /\bsainsbury'?s\b/i, key: 'sainsburys' },
  { match: /\basda\b/i, key: 'asda' },
  { match: /\bwalmart\b/i, key: 'walmart' },
  { match: /\btrader\s+joe'?s\b/i, key: 'trader-joes' },
];

const PARENT_MAP: Record<string, string> = {
  'carrefour-market': 'carrefour',
  'u-express': 'super-u',
};

const CHAIN_TO_REGIONS: Record<string, FlyerRegionCode[]> = {
  migros: ['ch'],
  coop: ['ch'],
  denner: ['ch'],
  volg: ['ch'],
  manor: ['ch'],
  'otto-s': ['ch'],
  'e-leclerc': ['fr'],
  intermarche: ['fr'],
  auchan: ['fr'],
  'super-u': ['fr'],
  'u-express': ['fr'],
  monoprix: ['fr'],
  franprix: ['fr'],
  picard: ['fr'],
  'grand-frais': ['fr'],
  biocoop: ['fr'],
  mercadona: ['es'],
  dia: ['es'],
  alcampo: ['es'],
  eroski: ['es'],
  consum: ['es'],
  bonpreu: ['es'],
  caprabo: ['es'],
  condis: ['es'],
  coviran: ['es'],
  ahorramas: ['es'],
  gadis: ['es'],
  bm: ['es'],
  rewe: ['de'],
  edeka: ['de'],
  penny: ['de'],
  kaufland: ['de'],
  norma: ['de'],
  netto: ['fr', 'de'],
  carrefour: ['fr', 'es'],
  'carrefour-market': ['fr', 'es'],
  spar: ['ch', 'es'],
  lidl: ['ch', 'fr', 'es', 'de'],
  aldi: ['ch', 'fr', 'es', 'de'],
  delhaize: ['global'],
  colruyt: ['global'],
  conad: ['global'],
  esselunga: ['global'],
  eurospin: ['global'],
  'pingo-doce': ['global'],
  continente: ['global'],
  tesco: ['global'],
  sainsburys: ['global'],
  asda: ['global'],
  walmart: ['global'],
  'trader-joes': ['global'],
};

function stripAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeChainKey(name: string): string {
  const raw = (name || '').trim();
  if (!raw) return '';
  for (const rule of CHAIN_ALIASES) {
    if (rule.match.test(raw)) {
      return rule.key;
    }
  }
  return stripAccents(raw)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function storesMatch(a: string, b: string): boolean {
  const sa = stripAccents(a);
  const sb = stripAccents(b);
  if (!sa || !sb) return false;

  const ka = normalizeChainKey(a);
  const kb = normalizeChainKey(b);
  if (ka && kb) {
    if (ka === kb) return true;
    if (PARENT_MAP[ka] === kb || PARENT_MAP[kb] === ka) return true;
  }

  return sa === sb || sa.includes(sb) || sb.includes(sa);
}

export function determineRegionsForConfig(config: UserConfig): FlyerRegionCode[] {
  const regions = new Set<FlyerRegionCode>();
  const c = stripAccents(config.country || '');

  let primaryRegion: FlyerRegionCode | null = null;
  if (c.includes('switz') || c.includes('suisse') || c.includes('schweiz') || c.includes('svizz')) {
    primaryRegion = 'ch';
  } else if (c.includes('franc')) {
    primaryRegion = 'fr';
  } else if (c.includes('spain') || c.includes('espan')) {
    primaryRegion = 'es';
  } else if (c.includes('german') || c.includes('deutschland') || c.includes('alemania') || c.includes('allemagne')) {
    primaryRegion = 'de';
  }

  if (primaryRegion) {
    regions.add(primaryRegion);
  }

  for (const store of config.supermarkets ?? []) {
    const key = normalizeChainKey(store);
    const mapped = CHAIN_TO_REGIONS[key];
    if (mapped) {
      if (primaryRegion && mapped.includes(primaryRegion)) {
        regions.add(primaryRegion);
      } else {
        for (const r of mapped) {
          // Avoid pulling DE Lidl deals if user is clearly in CH unless nothing else matches
          if (!primaryRegion || mapped.length === 1 || r === primaryRegion) {
            regions.add(r);
          }
        }
      }
    } else {
      regions.add('global');
    }
  }

  if (regions.size === 0) {
    regions.add('es');
    regions.add('ch');
  }

  return Array.from(regions);
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRegionPayload(
  region: FlyerRegionCode,
  forceRefresh: boolean
): Promise<{ payload: RegionFlyersPayload | null; source: 'remote' | 'cache' | 'none' }> {
  const cacheKey = `${REGION_CACHE_PREFIX}${region}`;

  if (!forceRefresh) {
    try {
      const cachedRaw = await AsyncStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as CachedRegionEntry;
        if (
          parsed?.payload &&
          Array.isArray(parsed.payload.deals) &&
          Date.now() - parsed.fetchedAt < REGION_CACHE_TTL_MS
        ) {
          return { payload: parsed.payload, source: 'cache' };
        }
      }
    } catch {
      // Ignore cache read error
    }
  }

  const urls = forceRefresh
    ? [`${FLYERS_RAW_BASE}/${region}.json?t=${Date.now()}`, `${FLYERS_CDN_BASE}/${region}.json`]
    : [`${FLYERS_CDN_BASE}/${region}.json`, `${FLYERS_RAW_BASE}/${region}.json`];

  for (const url of urls) {
    try {
      const resp = await fetchWithTimeout(url, 8000);
      if (!resp.ok) continue;
      const data = (await resp.json()) as RegionFlyersPayload;
      if (Array.isArray(data?.deals) && Array.isArray(data?.flyers)) {
        await AsyncStorage.setItem(
          cacheKey,
          JSON.stringify({ fetchedAt: Date.now(), payload: data } satisfies CachedRegionEntry)
        );
        return { payload: data, source: 'remote' };
      }
    } catch {
      // Try next endpoint
    }
  }

  // Fallback to expired cache if offline
  try {
    const cachedRaw = await AsyncStorage.getItem(cacheKey);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as CachedRegionEntry;
      if (parsed?.payload) {
        return { payload: parsed.payload, source: 'cache' };
      }
    }
  } catch {
    // Ignore cache fallback error
  }

  return { payload: null, source: 'none' };
}

function normalizeDealCurrency(deal: Deal, regionCurrency: string, targetCurrency: string): Deal {
  const sourceCurrency = (deal.currency || regionCurrency || 'EUR').trim().toUpperCase();
  const target = (targetCurrency || sourceCurrency).trim().toUpperCase();
  if (sourceCurrency === target) {
    return { ...deal, currency: target };
  }
  return {
    ...deal,
    currency: target,
    originalPrice: convertAmount(deal.originalPrice, sourceCurrency, target),
    salePrice: convertAmount(deal.salePrice, sourceCurrency, target),
  };
}

export async function fetchFlyersAndDeals(
  config: UserConfig,
  options?: { forceRefresh?: boolean; includeAlcohol?: boolean }
): Promise<FlyersAndDealsResult> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const includeAlcohol = options?.includeAlcohol ?? true;
  const targetCurrency = (config.currency || 'EUR').trim().toUpperCase();
  const regions = determineRegionsForConfig(config);

  const [regionResults, latestRes] = await Promise.all([
    Promise.all(regions.map((r) => fetchRegionPayload(r, forceRefresh))),
    fetchLatestDeals(),
  ]);

  const selectedStores = (config.supermarkets ?? []).map((s) => s.trim()).filter(Boolean);
  const hasSelection = selectedStores.length > 0;

  let anyRemote = false;
  let anyCache = false;
  let newestTimestamp = latestRes.payload.generatedAt;

  const collectedFlyers: Flyer[] = [];
  const collectedDeals: Deal[] = [];

  for (const res of regionResults) {
    if (res.source === 'remote') anyRemote = true;
    else if (res.source === 'cache') anyCache = true;
    if (!res.payload) continue;

    if (res.payload.generatedAt > newestTimestamp) {
      newestTimestamp = res.payload.generatedAt;
    }

    for (const flyer of res.payload.flyers) {
      if (!hasSelection || selectedStores.some((s) => storesMatch(flyer.supermarket, s))) {
        collectedFlyers.push(flyer);
      }
    }

    for (const deal of res.payload.deals) {
      if (!isEdibleDeal(deal)) continue;
      if (deal.isAlcohol && !includeAlcohol) continue;
      if (!hasSelection || selectedStores.some((s) => storesMatch(deal.supermarket, s))) {
        collectedDeals.push(normalizeDealCurrency(deal, res.payload.currency, targetCurrency));
      }
    }
  }

  // Merge cloud agent deals from data/latest.json
  for (const deal of latestRes.payload.deals) {
    if (!isEdibleDeal(deal)) continue;
    if (deal.isAlcohol && !includeAlcohol) continue;
    if (!hasSelection || selectedStores.some((s) => storesMatch(deal.supermarket, s))) {
      collectedDeals.push(
        normalizeDealCurrency(deal, latestRes.payload.currency, targetCurrency)
      );
    }
  }

  // Merge bundled multi-chain fallbacks when no remote/cache items exist for a selected chain
  for (const fbFlyer of FALLBACK_FLYERS) {
    const matchesUser =
      !hasSelection || selectedStores.some((s) => storesMatch(fbFlyer.supermarket, s));
    if (!matchesUser) continue;
    const alreadyHasFlyer = collectedFlyers.some((f) => storesMatch(f.supermarket, fbFlyer.supermarket));
    if (!alreadyHasFlyer) {
      collectedFlyers.push(fbFlyer);
    }
  }

  for (const fbDeal of FALLBACK_DEALS) {
    const matchesUser =
      !hasSelection || selectedStores.some((s) => storesMatch(fbDeal.supermarket, s));
    if (!matchesUser) continue;
    const storeDealsCount = collectedDeals.filter((d) =>
      storesMatch(d.supermarket, fbDeal.supermarket)
    ).length;
    if (storeDealsCount < 6) {
      collectedDeals.push(
        normalizeDealCurrency(fbDeal, fbDeal.currency || 'EUR', targetCurrency)
      );
    }
  }

  // Synthesize web-search flyer card for any independent local store with zero flyer matches
  for (const selected of selectedStores) {
    const hasFlyer = collectedFlyers.some((f) => storesMatch(f.supermarket, selected));
    if (!hasFlyer) {
      const q = encodeURIComponent(`${selected} weekly flyer offers ${config.city || ''}`.trim());
      collectedFlyers.push({
        id: `flyer-web-${normalizeChainKey(selected) || 'store'}`,
        supermarket: selected,
        chainKey: normalizeChainKey(selected) || 'store',
        country: config.country || 'Local',
        title: `${selected} Weekly Flyer`,
        validUntil: new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10),
        dateLabel: 'Live Web Search',
        coverImage: null,
        pageImages: [],
        pageCount: 0,
        flyerUrl: `https://www.google.com/search?q=${q}`,
        source: 'web-search',
      });
    }
  }

  // Deduplicate flyers by id / url
  const uniqueFlyersMap = new Map<string, Flyer>();
  for (const f of collectedFlyers) {
    const k = `${normalizeChainKey(f.supermarket)}::${f.flyerUrl}`;
    const prev = uniqueFlyersMap.get(k);
    if (!prev || f.pageImages.length > prev.pageImages.length) {
      uniqueFlyersMap.set(k, f);
    }
  }
  const uniqueFlyers = Array.from(uniqueFlyersMap.values()).sort(
    (a, b) => b.pageImages.length - a.pageImages.length
  );

  // Deduplicate deals by (chainKey, normalized title), preferring isLiveScraped
  const uniqueDealsMap = new Map<string, Deal>();
  for (const d of collectedDeals) {
    const k = `${normalizeChainKey(d.supermarket)}::${stripAccents(d.item)}`;
    const prev = uniqueDealsMap.get(k);
    if (!prev || (d.isLiveScraped && !prev.isLiveScraped)) {
      uniqueDealsMap.set(k, d);
    }
  }

  const uniqueDeals = Array.from(uniqueDealsMap.values()).sort((a, b) => {
    const liveDiff = Number(Boolean(b.isLiveScraped)) - Number(Boolean(a.isLiveScraped));
    if (liveDiff !== 0) return liveDiff;
    return b.discountPercent - a.discountPercent;
  });

  const source: 'remote' | 'cache' | 'bundled' = anyRemote
    ? 'remote'
    : anyCache
      ? 'cache'
      : latestRes.source;

  return {
    deals: uniqueDeals,
    flyers: uniqueFlyers,
    recipes: latestRes.payload.recipes,
    currency: targetCurrency,
    generatedAt: newestTimestamp,
    source,
  };
}
