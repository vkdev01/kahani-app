import { Platform } from 'react-native';

export const C = {
  bg: '#0B1026',
  bgDeep: '#070A1A',
  card: '#141A3A',
  cardHi: '#1C2452',
  line: '#262F63',
  text: '#F4F2FF',
  sub: '#A7AED6',
  faint: '#6B739E',
  amber: '#FFB547',
  pink: '#FF7AA8',
  violet: '#8C7CFF',
  teal: '#4FD1C5',
  green: '#5BD6A0',
  red: '#FF6B6B',
} as const;

export const GRADIENTS = {
  primary: ['#FFB547', '#FF7AA8'] as const,
  night: ['#0B1026', '#151447', '#0B1026'] as const,
  card: ['#1C2452', '#141A3A'] as const,
};

/** Stable colour per speaker for the script view. */
export const SPEAKER_COLORS = ['#8C7CFF', '#4FD1C5', '#FF7AA8', '#FFB547', '#7CC4FF', '#B4E06A'];

export const R = { sm: 10, md: 16, lg: 24, pill: 999 } as const;
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Squircle corners: iOS draws the continuous (superellipse) curve; Android ignores it. */
export const SQUIRCLE = { borderCurve: 'continuous' } as const;

export const F = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
};
