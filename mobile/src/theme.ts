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
  Lidl: { bg: '#FFE500', text: '#070924' },
  Aldi: { bg: '#38BDF8', text: '#070924' },
  Mercadona: { bg: '#D2FF00', text: '#070924' },
  Carrefour: { bg: '#D5CEFF', text: '#070924' },
  Dia: { bg: '#FF4D8D', text: '#FFFFFF' },
  Alcampo: { bg: '#FDBA74', text: '#070924' },
};

export function getStoreStickerStyle(store: string): { bg: string; text: string } {
  const key = Object.keys(STORE_STICKER_STYLES).find(
    (k) => k.toLowerCase() === store.trim().toLowerCase()
  );
  return key ? STORE_STICKER_STYLES[key] : { bg: '#D5CEFF', text: '#070924' };
}
