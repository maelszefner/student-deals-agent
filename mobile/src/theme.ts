import type { ViewStyle } from 'react-native';

export const SnitchTheme = {
  bg: '#0D0D11',
  surface: '#17171F',
  surfaceAlt: '#22222D',
  border: '#323242',
  hardBorder: '#000000',
  lime: '#C6FF00',
  yellow: '#FFE500',
  pink: '#FF4D8D',
  cyan: '#38BDF8',
  purple: '#A78BFA',
  text: '#FAFAFA',
  textDark: '#0D0D11',
  muted: '#9CA3AF',
  dim: '#6B7280',
};

export const Radii = {
  card: 24,
  box: 20,
  input: 20,
  pill: 999,
};

export const STICKER_CARD: ViewStyle = {
  borderWidth: 2,
  borderBottomWidth: 4,
  borderRightWidth: 4,
  borderColor: SnitchTheme.hardBorder,
};

export const STORE_STICKER_STYLES: Record<string, { bg: string; text: string }> = {
  Lidl: { bg: '#FFE500', text: '#0D0D11' },
  Aldi: { bg: '#38BDF8', text: '#0D0D11' },
  Mercadona: { bg: '#C6FF00', text: '#0D0D11' },
  Carrefour: { bg: '#A78BFA', text: '#0D0D11' },
  Dia: { bg: '#FF4D8D', text: '#FFFFFF' },
  Alcampo: { bg: '#FB923C', text: '#0D0D11' },
};

export function getStoreStickerStyle(store: string): { bg: string; text: string } {
  const key = Object.keys(STORE_STICKER_STYLES).find(
    (k) => k.toLowerCase() === store.trim().toLowerCase()
  );
  return key ? STORE_STICKER_STYLES[key] : { bg: '#E4E4E7', text: '#0D0D11' };
}
