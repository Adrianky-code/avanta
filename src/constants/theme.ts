import '@/global.css';

import { Platform } from 'react-native';

/** Avanta brand palette: forest green, sage, warm cream, muted gold, white. */
export const Colors = {
  forest: '#1F4D3A',
  forestDark: '#163829',
  sage: '#8FAF9A',
  sageLight: '#E3ECE5',
  cream: '#F7F3EA',
  gold: '#B8924A',
  goldLight: '#F3E8CF',
  white: '#FFFFFF',
  text: '#1B2420',
  textMuted: '#5E6B64',
  border: '#E4DED0',
  danger: '#B4473B',
  dangerLight: '#F6E1DD',
} as const;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: { sans: 'var(--font-display)', serif: 'var(--font-serif)', rounded: 'var(--font-rounded)', mono: 'var(--font-mono)' },
});

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const Radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;
export const MaxContentWidth = 720;
