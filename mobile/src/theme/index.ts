/**
 * Designsystem (README, Abschnitt 3): einzige Quelle für Farben, Abstände, Radien und Schrift.
 * Werte stammen aus der Design-Vorschau (Farben der DMZ-Webseite). Screens nutzen nur diese Tokens.
 */
import { TextStyle } from 'react-native';

export type ColorMode = 'light' | 'dark';

export type Colors = {
  page: string; card: string; text: string; textSoft: string; muted: string; border: string; divider: string;
  header: string; onHeader: string; onHeaderSoft: string; headerGlass: string;
  accent: string; onAccent: string; brand: string; fill: string; onFill: string;
  tint: string; tintInk: string; tintBorder: string; tintStrong: string;
  surfaceMuted: string; surfaceMutedBorder: string; track: string; progress: string;
  navPill: string; navActive: string; navInactive: string; dateTile: string;
  switchOn: string; switchOff: string; gold: string; /** Lafzatullah im Mushaf (rot wie in türkischen Drucken). */ quranRed: string;
  /** Mushaf-Seite wie gedrucktes Papier (README, Abschnitt 14): Umgebung, Papier, Rahmen, Schrift, Kopf- und Fußzeile, Surenbanner. */
  paperEdge: string; paper: string; paperFrame: string; paperInk: string; paperMuted: string; paperBanner: string;
  error: string; success: string; shadow: string;
};

export const light: Colors = {
  page: '#FAFBF9', card: '#FFFFFF', text: '#222C33', textSoft: '#3F4C54', muted: '#566670', border: '#E9E0CB', divider: '#F0EADC',
  header: '#2F404C', onHeader: '#FFFFFF', onHeaderSoft: '#D5DCE0', headerGlass: 'rgba(255,255,255,0.14)',
  accent: '#EFDDB3', onAccent: '#222C33', brand: '#2F404C', fill: '#2F404C', onFill: '#FFFFFF',
  tint: '#F7EEDA', tintInk: '#7F6634', tintBorder: '#E6CD95', tintStrong: '#2F404C',
  surfaceMuted: '#EEF0F0', surfaceMutedBorder: '#DADDDE', track: '#EEF0F0', progress: '#2F404C',
  navPill: '#EFDDB3', navActive: '#2F404C', navInactive: '#566670', dateTile: '#FAFBF9',
  switchOn: '#2F404C', switchOff: '#DADDDE', gold: '#C9A762', quranRed: '#C0262D',
  paperEdge: '#E4DAC4', paper: '#FBF5E6', paperFrame: '#9A7A42', paperInk: '#1C1813', paperMuted: '#6B5326', paperBanner: '#EEE0BA', error: '#9A1F18', success: '#255A3B', shadow: '#2F404C',
};

export const dark: Colors = {
  page: '#11181D', card: '#1A232A', text: '#F1F4F6', textSoft: '#B5BFC6', muted: '#9AA6AE', border: '#2E3A43', divider: '#26323A',
  header: '#2E3A43', onHeader: '#FFFFFF', onHeaderSoft: '#D5DCE0', headerGlass: 'rgba(255,255,255,0.12)',
  accent: '#EFDDB3', onAccent: '#222C33', brand: '#EFDDB3', fill: '#2E3A43', onFill: '#FFFFFF',
  tint: '#3A3729', tintInk: '#D9BA7A', tintBorder: '#E6CD95', tintStrong: '#EFDDB3',
  surfaceMuted: '#26323A', surfaceMutedBorder: '#3B4852', track: '#26323A', progress: '#C9A762',
  navPill: '#3B4852', navActive: '#EFDDB3', navInactive: '#9AA6AE', dateTile: '#11181D',
  switchOn: '#C9A762', switchOff: '#3B4852', gold: '#C9A762', quranRed: '#EE8F8F',
  paperEdge: '#11181D', paper: '#1A232A', paperFrame: '#C9A762', paperInk: '#F1F4F6', paperMuted: '#D9BA7A', paperBanner: '#2E3A43', error: '#E0928C', success: '#74B48D', shadow: '#000000',
};

export const palettes: Record<ColorMode, Colors> = { light, dark };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { sm: 10, md: 12, lg: 14, xl: 18, xxl: 20, pill: 999 } as const;
/** Mindestgröße für Touch-Ziele (dp). */
export const touch = 48;

/** Schriftfamilien nach Gewicht (Inter) und Arabisch (Amiri); geladen in App.tsx. */
export const fonts = {
  regular: 'Inter_400Regular', medium: 'Inter_500Medium', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold', arabic: 'Amiri_400Regular',
} as const;

export const fontForWeight = (w: TextStyle['fontWeight']): string =>
  w === '700' || w === 'bold' || w === '800' || w === '900' ? fonts.bold : w === '600' ? fonts.semibold : w === '500' ? fonts.medium : fonts.regular;

export const type = {
  title: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
  h1: { fontSize: 26, fontWeight: '600', lineHeight: 32 },
  h2: { fontSize: 17, fontWeight: '600', lineHeight: 22 },
  h3: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  body: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
  bodyLg: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  small: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '400', lineHeight: 16 },
  label: { fontSize: 12, fontWeight: '600', lineHeight: 16, letterSpacing: 0.7, textTransform: 'uppercase' },
} as const satisfies Record<string, TextStyle>;
