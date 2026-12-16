import type { ViewStyle } from 'react-native';

export const SnitchTheme = {
  // True Snitch creamy lime-ivory + white + lavender + acid-lime + deep navy ink
  bg: '#F5FDE0',
  surface: '#FFFFFF',
  surfaceAlt: '#EBF5CE',
  lavender: '#D5CEFF',
  violet: '#9B6BFF',
  lime: '#D2FF00',
  yellow: '#FFE500',
  pink: '#FF4D8D',
  cyan: '#38BDF8',
  ink: '#070924',
  text: '#070924',
  textDark: '#070924',
  muted: '#4B5563',
  dim: '#6B7280',
  border: '#070924',
  softBorder: '#D1DEC0',
  hardBorder: '#070924',
};

export const Radii = {
  card: 26,
  box: 20,
  input: 999,
  pill: 999,
};

export const STICKER_CARD: ViewStyle = {
  borderWidth: 2.5,
  borderBottomWidth: 5,
  borderColor: SnitchTheme.ink,
};

export const STICKER_SM: ViewStyle = {
  borderWidth: 2,
  borderBottomWidth: 3.5,
  borderColor: SnitchTheme.ink,
};

export const STORE_STICKER_STYLES: Record<string, { bg: string; text: string }> = {
  Migros: { bg: '#FF7A00', text: '#FFFFFF' },
  Coop: { bg: '#FF5A1F', text: '#FFFFFF' },
  Denner: { bg: '#E11D48', text: '#FFFFFF' },
  Volg: { bg: '#FACC15', text: '#070924' },
  Spar: { bg: '#16A34A', text: '#FFFFFF' },
  Manor: { bg: '#1E293B', text: '#FFFFFF' },
  "Otto's": { bg: '#F97316', text: '#FFFFFF' },
  Lidl: { bg: '#FFE500', text: '#070924' },
  Aldi: { bg: '#38BDF8', text: '#070924' },
  Mercadona: { bg: '#D2FF00', text: '#070924' },
  Carrefour: { bg: '#D5CEFF', text: '#070924' },
  Dia: { bg: '#FF4D8D', text: '#FFFFFF' },
  Alcampo: { bg: '#FDBA74', text: '#070924' },
  Eroski: { bg: '#EF4444', text: '#FFFFFF' },
  Consum: { bg: '#FB923C', text: '#070924' },
  Bonpreu: { bg: '#EA580C', text: '#FFFFFF' },
  Caprabo: { bg: '#F87171', text: '#FFFFFF' },
  Condis: { bg: '#60A5FA', text: '#070924' },
  Covirán: { bg: '#84CC16', text: '#070924' },
  Ahorramás: { bg: '#DC2626', text: '#FFFFFF' },
  'E.Leclerc': { bg: '#38BDF8', text: '#070924' },
  Intermarché: { bg: '#F43F5E', text: '#FFFFFF' },
  Auchan: { bg: '#FB7185', text: '#FFFFFF' },
  'Super U': { bg: '#3B82F6', text: '#FFFFFF' },
  Monoprix: { bg: '#EC4899', text: '#FFFFFF' },
  Netto: { bg: '#FDE047', text: '#070924' },
  Picard: { bg: '#93C5FD', text: '#070924' },
  Rewe: { bg: '#EF4444', text: '#FFFFFF' },
  Edeka: { bg: '#FACC15', text: '#070924' },
  Penny: { bg: '#DC2626', text: '#FFFFFF' },
  Kaufland: { bg: '#F43F5E', text: '#FFFFFF' },
  Tesco: { bg: '#2563EB', text: '#FFFFFF' },
  "Sainsbury's": { bg: '#F97316', text: '#FFFFFF' },
  Walmart: { bg: '#38BDF8', text: '#070924' },
};

export function getStoreStickerStyle(store: string): { bg: string; text: string } {
  const norm = store.trim().toLowerCase();
  const exact = Object.keys(STORE_STICKER_STYLES).find((k) => k.toLowerCase() === norm);
  if (exact) return STORE_STICKER_STYLES[exact];
  const prefixMatch = Object.keys(STORE_STICKER_STYLES).find(
    (k) => norm.includes(k.toLowerCase()) || k.toLowerCase().includes(norm)
  );
  return prefixMatch ? STORE_STICKER_STYLES[prefixMatch] : { bg: '#D5CEFF', text: '#070924' };
}
