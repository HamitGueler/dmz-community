import type { HexColor } from 'react-native-android-widget';
import { Colors, dark, fonts, light } from '../theme';

/**
 * Farben und Schrift der Homescreen-Widgets, abgeleitet aus dem Designsystem (src/theme), hell und dunkel.
 * Android wählt die Variante selbst nach dem Systemmodus.
 */
export type WidgetLook = {
  card: HexColor; text: HexColor; muted: HexColor; brand: HexColor; onBrand: HexColor; onBrandSoft: HexColor;
  accent: HexColor; border: HexColor; track: HexColor; progress: HexColor; label: HexColor;
};

const hex = (s: string) => s as HexColor;
const make = (c: Colors, card: string): WidgetLook => ({
  card: hex(card), text: hex(c.text), muted: hex(c.muted), brand: hex(c.header), onBrand: hex(c.onHeader), onBrandSoft: hex(c.onHeaderSoft),
  accent: hex(c.accent), border: hex(c.border), track: hex(c.track), progress: hex(c.progress), label: hex(c.tintInk),
});

export const looks = { light: make(light, light.page), dark: make(dark, dark.card) } as const;

/** Schriftdateien liegen als Android-Assets im Widget (app.json, Plugin react-native-android-widget). */
export const wfont = { regular: fonts.regular, semibold: fonts.semibold, bold: fonts.bold } as const;

/** Kompakt (Rückmeldung vom Handy-Test): kleinere Ecken und Innenabstände, damit 1 Zeile Höhe reicht. */
export const WIDGET_RADIUS = 18;
export const WIDGET_PAD_H = 12;
export const WIDGET_PAD_V = 8;

/** Links in die App (Schema aus app.json); App.tsx wertet sie über useWidgetLinks aus. */
export const widgetLink = (tab: 'prayer' | 'donate' | 'calendar' | 'start') => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `dmz-community://tab/${tab}` } });

/** Das Widget „Bittgebet des Tages“ öffnet das Gebet direkt (`duaFromWidgetUrl`). */
export const duaLink = (id: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `dmz-community://dua/${id}` } });
