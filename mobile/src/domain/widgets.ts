import { formatCents, percent } from './format';
import { isPrayer } from './prayer';
import { berlinParts, formatTime, monthName, weekdayShort } from './time';
import { Campaign, PrayerDay, Post } from './types';
import { Dua } from './duas';
import { parseRef } from './quran';
import { getLang, tr } from '../i18n/lang';
import type { Lang } from '../i18n/lang';

/**
 * Inhalte der Homescreen-Widgets (README, Abschnitt 15), ohne UI und ohne Android-Bezug, damit sie testbar sind.
 * Die Widgets zeigen nur fertige Texte; gerechnet wird ausschließlich hier.
 */
export type WidgetPrayer = { id: string; name: string; time: string; isNext: boolean };
/** `until`: Ende (sonst Beginn) als ISO, damit ein gespeicherter Stand vergangene Termine aussortieren kann. */
export type WidgetEvent = { id: string; until: string; title: string; weekday: string; day: string; month: string; time: string; place: string | null };
export type WidgetModel = {
  /** Zeitpunkt der Berechnung (ISO), zur Fehlersuche und für die Anzeige „Stand“. */
  computedAt: string;
  prayer: {
    placeName: string;
    /** „Di, 15.12.“ */
    dateLabel: string;
    next: WidgetPrayer | null;
    /** Wahr, wenn das nächste Gebet schon zum Folgetag gehört (nach Ischa). */
    nextIsTomorrow: boolean;
    /** Das Gebet nach dem nächsten, z. B. „danach Maghrib 16:23“. */
    after: WidgetPrayer | null;
    /** Die fünf Gebete des Tages, an dem das nächste Gebet liegt. */
    times: WidgetPrayer[];
  } | null;
  campaign: { id: string; title: string; percent: number; raisedText: string; goalText: string } | null;
  events: WidgetEvent[];
  /** Bittgebet des Tages (README, Abschnitt 18); fehlt in alten gespeicherten Ständen. */
  dua?: WidgetDua | null;
  /** Sprache, in der die Texte berechnet wurden (Einstellung der App); fehlt in alten Ständen, dann Deutsch. */
  lang?: Lang;
};

/** `text`: Übersetzung, ohne Netz die Umschrift (`translated: false`). `source`: „Sure 2, Vers 201“. */
export type WidgetDua = { id: string; date: string; title: string; text: string; translated: boolean; source: string };

export type WidgetInput = {
  now: number;
  placeName: string;
  today: PrayerDay | null;
  tomorrow: PrayerDay | null;
  campaigns: Campaign[] | null;
  events: Post[] | null;
};

const p2 = (n: number) => String(n).padStart(2, '0');
const MAX_EVENTS = 3;

function prayerPart(input: WidgetInput): WidgetModel['prayer'] {
  const { today, tomorrow, now } = input;
  if (!today) return null;
  const upcoming = (day: PrayerDay) => day.times.filter(isPrayer).filter((t) => new Date(t.at).getTime() > now);
  let day = today;
  let rest = upcoming(today);
  let nextIsTomorrow = false;
  if (rest.length === 0 && tomorrow) { day = tomorrow; rest = upcoming(tomorrow); nextIsTomorrow = true; }
  const next = rest[0] ?? null;
  const after = rest[1] ?? (nextIsTomorrow || !tomorrow ? null : tomorrow.times.filter(isPrayer)[0] ?? null);
  const [y, m, d] = day.date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const toWidget = (t: { id: string; name: string; time: string }): WidgetPrayer => ({ id: t.id, name: t.name, time: t.time, isNext: t.id === next?.id });
  return {
    placeName: input.placeName,
    dateLabel: `${weekdayShort(wd)}, ${p2(d)}.${p2(m)}.`,
    next: next ? toWidget(next) : null,
    nextIsTomorrow,
    after: after ? { ...toWidget(after), isNext: false } : null,
    times: day.times.filter(isPrayer).map(toWidget),
  };
}

/** Laufende Aktion mit dem größten offenen Rest zuerst; abgelaufene und erreichte Ziele treten zurück. */
function campaignPart(campaigns: Campaign[] | null, now: number): WidgetModel['campaign'] {
  const open = (campaigns ?? []).filter((c) => c.active && c.goalCents > 0 && (!c.endsAt || new Date(c.endsAt).getTime() > now));
  if (open.length === 0) return null;
  const unfinished = open.filter((c) => c.raisedCents < c.goalCents);
  const c = (unfinished.length ? unfinished : open)[0];
  return { id: c.id, title: c.title, percent: percent(c.raisedCents, c.goalCents), raisedText: formatCents(c.raisedCents), goalText: formatCents(c.goalCents) };
}

function eventsPart(events: Post[] | null, now: number): WidgetEvent[] {
  return (events ?? [])
    .filter((e) => e.startsAt && new Date(e.endsAt ?? e.startsAt).getTime() > now)
    .sort((a, b) => new Date(a.startsAt!).getTime() - new Date(b.startsAt!).getTime())
    .slice(0, MAX_EVENTS)
    .map((e) => {
      const p = berlinParts(e.startsAt!);
      return { id: e.id, until: e.endsAt ?? e.startsAt!, title: e.title, weekday: weekdayShort(p.weekday).toUpperCase(), day: String(p.day), month: monthName(p.month0).slice(0, 3), time: formatTime(e.startsAt!), place: e.place };
    });
}

/** Kurze Quelle für das Widget: „Sure 2, Vers 201“ oder „Sure 20, Verse 25–28“. */
export function shortDuaSource(d: Dua): string {
  const a = parseRef(d.segments[0].ref)!; const b = parseRef(d.segments[d.segments.length - 1].ref)!;
  return a.ayah === b.ayah ? tr('Sure {0}, Vers {1}', a.surah, a.ayah) : tr('Sure {0}, Verse {1}–{2}', a.surah, a.ayah, b.ayah);
}

/** Widget-Text des Tagesgebets: Übersetzung, wenn sie geladen wurde, sonst die Umschrift. */
export function duaWidgetPart(d: Dua, date: string, translation: string | null): WidgetDua {
  const t = translation?.trim();
  return { id: d.id, date, title: d.title, text: t || d.translit, translated: !!t, source: shortDuaSource(d) };
}

/**
 * Größe eines Widgets in dp (vom Launcher; Sperrbildschirm und Startbildschirm melden verschieden) und die Schriftgröße des Handys.
 * Die Widgets wählen ihr Layout danach (README, Abschnitt 15). Gerechnet wird mit „wirksamen“ dp: Größe geteilt durch die Schriftgröße,
 * damit bei großer Schrift früher die knappere Fassung kommt statt abgeschnittener Zeilen.
 */
export type WidgetSize = { width: number; height: number; fontScale?: number };
export type WidgetShape = { w: number; h: number; wide: boolean; tall: boolean };

/** Ab dieser wirksamen Breite gilt ein Widget als breit (etwa 3 Zellen), ab dieser Höhe als hoch (etwa 2 Zeilen). */
export const WIDE_DP = 200;
export const TALL_DP = 100;
/** Innenabstände aus widgets/look.ts, hier für die Platzrechnung. */
const PAD_H = 12;
const PAD_V = 8;

export function widgetShape(size: WidgetSize | null | undefined, fallback: WidgetSize): WidgetShape {
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
  const s = size && ok(size.width) && ok(size.height) ? size : fallback;
  const fs = ok(s.fontScale) ? Math.min(2, Math.max(0.8, s.fontScale)) : 1;
  const w = s.width / fs; const h = s.height / fs;
  return { w, h, wide: w >= WIDE_DP, tall: h >= TALL_DP };
}

/** Gebet, schmal und hoch (z. B. 2 × 2 auf dem Sperrbildschirm): passen alle fünf Zeiten untereinander? */
export const prayerListFits = (s: WidgetShape) => !s.wide && s.h >= 2 * PAD_V + 16 + 28 + 5 * 17;

/** Termine, hoch: so viele Zeilen (höchstens 3), wie unter die Überschrift passen. */
export const eventRows = (s: WidgetShape) => (s.tall ? Math.max(1, Math.min(3, Math.floor((s.h - 2 * PAD_V - 18) / 40))) : 1);

/**
 * Bittgebet: größte Schrift (hoch 17, flach 13, bis 11), bei der der ganze Text in die freie Höhe passt; sonst 11 mit so vielen Zeilen wie möglich, ohne Fußzeile, wenn der Text nur so ganz passt oder sonst keine zwei Zeilen blieben
 * (Rest mit „…“, ein Tipp öffnet das ganze Gebet). Breite pro Zeichen grob 0,57 em (Inter), Zeilenhöhe 1,3 em, 10 % Zuschlag für Umbrüche.
 */
export function duaFit(text: string, s: WidgetShape): { fontSize: number; maxLines: number; footer: boolean } {
  const sizes = s.tall ? [17, 16, 15, 14, 13, 12, 11] : [13, 12, 11];
  const attempt = (footer: boolean) => {
    const free = s.h - 2 * PAD_V - (footer ? 18 : 0);
    const linesAt = (f: number) => Math.max(1, Math.floor(free / (f * 1.3)));
    for (const f of sizes) {
      const perLine = Math.max(8, Math.floor((s.w - 2 * PAD_H) / (f * 0.57)));
      if (Math.ceil((text.length * 1.1) / perLine) <= linesAt(f)) return { fontSize: f, maxLines: linesAt(f), footer, fits: true };
    }
    return { fontSize: 11, maxLines: linesAt(11), footer, fits: false };
  };
  // Mit Fußzeile (Überschrift und Quelle), wenn der Text so ganz passt; sonst ohne, wenn er dann passt oder mit Fußzeile keine zwei Zeilen blieben.
  const withFooter = attempt(true);
  const without = attempt(false);
  const pick = withFooter.fits ? withFooter : without.fits || withFooter.maxLines < 2 ? without : withFooter;
  return { fontSize: pick.fontSize, maxLines: pick.maxLines, footer: pick.footer };
}

/** Passt ein einzeiliger Text bei dieser Schriftgröße grob in die Breite (Inter, etwa 0,55 em pro Zeichen)? */
export const fitsWidth = (text: string, fontSize: number, s: WidgetShape) => text.length * fontSize * 0.55 <= s.w - 2 * PAD_H;

/** Termine eines gespeicherten Stands, die noch nicht vorbei sind. */
export const upcomingEvents = (events: WidgetEvent[], now: number) => events.filter((e) => new Date(e.until).getTime() > now);

export function buildWidgetModel(input: WidgetInput): WidgetModel {
  return {
    computedAt: new Date(input.now).toISOString(),
    prayer: prayerPart(input),
    campaign: campaignPart(input.campaigns, input.now),
    events: eventsPart(input.events, input.now),
    lang: getLang(),
  };
}

/** Gespeicherten Stand prüfen; unlesbar oder unvollständig → null (dann zeigt das Widget den Leerzustand). */
export function parseWidgetModel(raw: string | null): WidgetModel | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<WidgetModel>;
    if (typeof v.computedAt !== 'string' || !Array.isArray(v.events) || !('campaign' in v) || !('prayer' in v)) return null;
    return v as WidgetModel;
  } catch { return null; }
}

/** Ein Tipp auf ein Widget öffnet `dmz-community://tab/<reiter>`; liefert den Reiter oder null. */
export type WidgetTab = 'prayer' | 'donate' | 'calendar' | 'start';
export function tabFromWidgetUrl(url: string | null | undefined): WidgetTab | null {
  const m = url?.match(/^dmz-community:\/\/tab\/(prayer|donate|calendar|start)(?:[/?#]|$)/);
  return m ? (m[1] as WidgetTab) : null;
}

/** Das Widget „Bittgebet des Tages“ öffnet `dmz-community://dua/<id>`; liefert die ID (nur Buchstaben, Ziffern, Bindestrich) oder null. */
export function duaFromWidgetUrl(url: string | null | undefined): string | null {
  const m = url?.match(/^dmz-community:\/\/dua\/([a-z0-9-]{1,40})(?:[/?#]|$)/);
  return m ? m[1] : null;
}

/** Kategorie der Familiennachrichten (Backend: PushLink.FamilyCategory) mit den Schnellaktionen. */
export const FAMILY_CATEGORY = 'family';
export const ACTION_MABRUK = 'mabruk';
export const ACTION_OPEN = 'open';

/** Beitrags-ID aus den Daten einer Mitteilung, nur für Familiennachrichten; sonst null. */
export function mabrukPostId(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  return d.kind === 'family' && typeof d.postId === 'string' && d.postId.length > 0 && d.postId.length <= 64 ? d.postId : null;
}
