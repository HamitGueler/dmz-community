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
  error: string; success: string; successTint: string; shadow: string;
};

export const light: Colors = {
  page: '#FAFBF9', card: '#FFFFFF', text: '#222C33', textSoft: '#3F4C54', muted: '#566670', border: '#E9E3D5', divider: '#EFEAE0',
  header: '#2F404C', onHeader: '#FFFFFF', onHeaderSoft: '#CDD5DA', headerGlass: 'rgba(255,255,255,0.12)',
  accent: '#EFDDB3', onAccent: '#222C33', brand: '#2F404C', fill: '#2F404C', onFill: '#FFFFFF',
  tint: '#F7EEDA', tintInk: '#735A2A', tintBorder: '#E6CD95', tintStrong: '#2F404C',
  surfaceMuted: '#F3F2EC', surfaceMutedBorder: '#E4E1D6', track: '#E6EAEB', progress: '#2F404C',
  navPill: '#EFDDB3', navActive: '#2F404C', navInactive: '#566670', dateTile: '#F3F2EC',
  switchOn: '#2F404C', switchOff: '#D3D8DA', gold: '#B8913F', quranRed: '#C0262D',
  paperEdge: '#E4DAC4', paper: '#FBF5E6', paperFrame: '#9A7A42', paperInk: '#1C1813', paperMuted: '#6B5326', paperBanner: '#EEE0BA', error: '#9A1F18', success: '#255A3B', successTint: '#E3F0E6', shadow: '#2F404C',
};

export const dark: Colors = {
  page: '#0F1519', card: '#172026', text: '#EEF1F3', textSoft: '#C6CED3', muted: '#9DA9B1', border: '#27343C', divider: '#222E35',
  header: '#18222A', onHeader: '#FFFFFF', onHeaderSoft: '#C6CED3', headerGlass: 'rgba(255,255,255,0.08)',
  accent: '#EFDDB3', onAccent: '#222C33', brand: '#EFDDB3', fill: '#EFDDB3', onFill: '#222C33',
  tint: '#2B2920', tintInk: '#E3C98F', tintBorder: '#5C5034', tintStrong: '#EFDDB3',
  surfaceMuted: '#1E2930', surfaceMutedBorder: '#2B3840', track: '#27343C', progress: '#E3C98F',
  navPill: '#2B3840', navActive: '#EFDDB3', navInactive: '#9DA9B1', dateTile: '#1E2930',
  switchOn: '#C9A762', switchOff: '#3B4852', gold: '#D9BA7A', quranRed: '#EE8F8F',
  paperEdge: '#0F1519', paper: '#172026', paperFrame: '#C9A762', paperInk: '#EEF1F3', paperMuted: '#D9BA7A', paperBanner: '#27343C', error: '#E0928C', success: '#74B48D', successTint: '#1D2E24', shadow: '#000000',
};

export const palettes: Record<ColorMode, Colors> = { light, dark };

/**
 * Diagrammfarben (README, Abschnitt 20): Kategorien für Anteile nach Bereich, feste Reihenfolge, die Farbe folgt dem
 * Bereich. Geprüft mit einem Palette-Validator (Farbsehschwäche-Abstand, Helligkeitsband) auf Karte hell (#FFFFFF) und
 * dunkel (#172026). Orange, Türkis und Gelb liegen hell unter 3:1 Kontrast, deshalb stehen Zahl und Prozent immer als
 * Text in der Legende. Einzelne Datenreihen (Säulen, Verlauf) nutzen `progress` (Marineblau bzw. Beige).
 */
export const chartSeries: Record<ColorMode, readonly [string, string, string, string]> = {
  light: ['#257DE0', '#F47230', '#00B894', '#F2A600'],
  dark: ['#338CED', '#E76624', '#00A888', '#D28E05'],
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { sm: 10, md: 12, lg: 14, xl: 16, xxl: 20, pill: 999 } as const;
/** Mindestgröße für Touch-Ziele (dp). */
export const touch = 48;

/** Schriftfamilien nach Gewicht (Inter) und Arabisch (Amiri); geladen in App.tsx. */
export const fonts = {
  regular: 'Inter_400Regular', medium: 'Inter_500Medium', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold', arabic: 'Amiri_400Regular',
} as const;

/** Oberfläche auf Arabisch (Wahlpunkt D, `choices.ts`): Noto Sans Arabic in denselben Gewichten wie Inter. Koran und Bittgebete bleiben bei Amiri. */
export const arabicUiFonts = {
  regular: 'NotoSansArabic_400Regular', medium: 'NotoSansArabic_500Medium', semibold: 'NotoSansArabic_600SemiBold', bold: 'NotoSansArabic_700Bold',
} as const;

export const fontForWeight = (w: TextStyle['fontWeight'], set: Record<'regular' | 'medium' | 'semibold' | 'bold', string> = fonts): string =>
  w === '700' || w === 'bold' || w === '800' || w === '900' ? set.bold : w === '600' ? set.semibold : w === '500' ? set.medium : set.regular;

export const type = {
  title: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
  h1: { fontSize: 26, fontWeight: '600', lineHeight: 32 },
  h2: { fontSize: 17, fontWeight: '600', lineHeight: 22 },
  h3: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  bodyLg: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  small: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '400', lineHeight: 16 },
  label: { fontSize: 12, fontWeight: '600', lineHeight: 16, letterSpacing: 0.7, textTransform: 'uppercase' },
} as const satisfies Record<string, TextStyle>;
