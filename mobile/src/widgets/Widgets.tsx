import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetInfo } from 'react-native-android-widget';
import { duaFit, eventRows, fitsWidth, prayerListFits, widgetShape, WidgetModel, WidgetPrayer, WidgetShape, WidgetSize } from '../domain/widgets';
import { isRtl, Lang, translateTo } from '../i18n/lang';
import { duaLink, looks, WIDGET_PAD_H, WIDGET_PAD_V, WIDGET_RADIUS, wfont, widgetLink, WidgetLook } from './look';

// Keine Fragmente (<>…</>) und keine Hooks: die Bibliothek ruft die Komponenten als reine Funktionen auf.

/**
 * Die Homescreen- und Sperrbildschirm-Widgets (README, Abschnitt 15): Gebetszeiten, Spendenziel, nächste Termine und das
 * Bittgebet des Tages. Jedes Widget wählt sein Layout nach der Größe, die der Launcher meldet (`widgetShape`): klein zeigt
 * das Wichtigste, größer mehr. Texte kommen fertig aus `buildWidgetModel`, Beschriftungen in der Sprache der App;
 * Arabisch wird von Hand gespiegelt, weil die App-Sprache nicht die Handysprache sein muss.
 */
export const WIDGET_NAMES = ['DmzGebetszeiten', 'DmzSpende', 'DmzTermine', 'DmzDua'] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

/** Größe, mit der ein Widget ohne Angabe des Launchers gezeichnet wird (Standardgröße aus app.json, 1 Zelle ≈ 73 dp). */
export const DEFAULT_SIZE: Record<WidgetName, WidgetSize> = {
  DmzGebetszeiten: { width: 300, height: 73 },
  DmzSpende: { width: 146, height: 73 },
  DmzTermine: { width: 300, height: 73 },
  DmzDua: { width: 300, height: 73 },
};

const MARK = require('../../assets/brand/mark-white.png');

type Ctx = { look: WidgetLook; t: (s: string, ...a: (string | number)[]) => string; rtl: boolean; shape: WidgetShape };
type Props = { model: WidgetModel | null; c: Ctx };
type Link = ReturnType<typeof widgetLink> | ReturnType<typeof duaLink>;

/** Kinder einer Zeile in Leserichtung. */
const dir = <T,>(c: Ctx, items: T[]): T[] => (c.rtl ? [...items].reverse() : items);
/** Abstand vor einem Element am Ende einer Zeile (in Leserichtung). */
const gap = (c: Ctx, n: number) => (c.rtl ? { marginRight: n } : { marginLeft: n });
const align = (c: Ctx) => (c.rtl ? ('right' as const) : ('left' as const));

function Frame({ c, bg, children, link, label, row = false }: { c: Ctx; bg?: WidgetLook['card']; children: React.ReactNode; link: Link; label: string; row?: boolean }) {
  return (
    <FlexWidget
      {...link}
      accessibilityLabel={label}
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: bg ?? c.look.card, borderRadius: WIDGET_RADIUS, paddingHorizontal: WIDGET_PAD_H, paddingVertical: WIDGET_PAD_V, flexDirection: row ? 'row' : 'column', justifyContent: 'center', ...(row ? { alignItems: 'center' } : {}) }}
    >
      {children}
    </FlexWidget>
  );
}

/** Nimmt den freien Platz einer Zeile; Inhalt am Anfang der Leserichtung. */
function Grow({ c, children, column = false }: { c: Ctx; children: React.ReactNode; column?: boolean }) {
  return (
    <FlexWidget style={{ flex: 1, flexDirection: column ? 'column' : 'row', ...(column ? { alignItems: c.rtl ? 'flex-end' : 'flex-start' } : { justifyContent: c.rtl ? 'flex-end' : 'flex-start' }) }}>
      {children}
    </FlexWidget>
  );
}

function Row({ c, children, center = true, style = {} }: { c: Ctx; children: React.JSX.Element[]; center?: boolean; style?: Record<string, unknown> }) {
  return <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', ...(center ? { alignItems: 'center' } : {}), ...style }}>{dir(c, children)}</FlexWidget>;
}

/** Kopfzeile: kleine Überschrift und das DMZ-Zeichen (auf Dunkelblau) oder ein Wert am Ende. */
function Head({ c, text, color, end, mark = false, space = 3 }: { c: Ctx; text: string; color: WidgetLook['card']; end?: string; mark?: boolean; space?: number }) {
  const items = [
    <Grow key="t" c={c}><TextWidget text={text} maxLines={1} truncate="END" style={{ fontSize: 10, fontFamily: wfont.semibold, color }} /></Grow>,
    ...(end ? [<TextWidget key="e" text={end} maxLines={1} style={{ fontSize: 10, fontFamily: wfont.semibold, color, ...gap(c, 6) }} />] : []),
    ...(mark ? [<ImageWidget key="m" image={MARK} imageWidth={12} imageHeight={14} />] : []),
  ];
  return <Row c={c} style={{ marginBottom: space }}>{items}</Row>;
}

/** Leerzustand kompakt: Titel in einer Zeile, Hinweis in höchstens zwei. */
function Hint({ c, title, text, onBrand = false }: { c: Ctx; title: string; text: string; onBrand?: boolean }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', alignItems: c.rtl ? 'flex-end' : 'flex-start' }}>
      <TextWidget text={c.t(title)} maxLines={1} truncate="END" style={{ fontSize: 12, fontFamily: wfont.semibold, color: onBrand ? c.look.onBrand : c.look.text, textAlign: align(c) }} />
      <TextWidget text={c.t(text)} maxLines={2} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: onBrand ? c.look.onBrandSoft : c.look.muted, textAlign: align(c) }} />
    </FlexWidget>
  );
}

// ---------- Gebetszeiten: ein Widget, das je nach Größe das nächste Gebet, die Liste oder die ganze Zeile zeigt ----------

const nextLabel = (c: Ctx, p: NonNullable<WidgetModel['prayer']>) => c.t(p.nextIsTomorrow ? 'Morgen früh' : 'Nächstes Gebet');

/** Name und Uhrzeit des nächsten Gebets groß in einer Zeile. */
function NextLine({ c, next, size }: { c: Ctx; next: WidgetPrayer; size: number }) {
  return (
    <Row c={c} center={false} style={{ alignItems: 'flex-end' }}>
      {[
        <Grow key="n" c={c}><TextWidget text={c.t(next.name)} maxLines={1} style={{ adjustsFontSizeToFit: true, fontSize: size, fontFamily: wfont.bold, color: c.look.onBrand }} /></Grow>,
        <TextWidget key="t" text={next.time} maxLines={1} style={{ fontSize: size, fontFamily: wfont.semibold, color: c.look.onBrand, ...gap(c, 6) }} />,
      ]}
    </Row>
  );
}

/** Klein (2 × 1): nächstes Gebet mit Uhrzeit, darunter das übernächste. */
function PrayerSmall({ c, p }: { c: Ctx; p: NonNullable<WidgetModel['prayer']> }) {
  const next = p.next!;
  const full = p.after ? c.t('danach {0} {1}', c.t(p.after.name), p.after.time) : p.placeName;
  const after = p.after && !fitsWidth(full, 10, c.shape) ? `${c.t(p.after.name)} ${p.after.time}` : full;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
      <Head c={c} text={nextLabel(c, p)} color={c.look.accent} mark space={1} />
      <NextLine c={c} next={next} size={c.shape.tall ? 22 : 17} />
      <Row c={c}>{[<Grow key="a" c={c}><TextWidget text={after} maxLines={1} truncate="END" style={{ fontSize: 10, fontFamily: wfont.regular, color: c.look.onBrandSoft }} /></Grow>]}</Row>
    </FlexWidget>
  );
}

/** Schmal und hoch (2 × 2, z. B. Sperrbildschirm): nächstes Gebet groß, darunter alle fünf Zeiten untereinander. */
function PrayerList({ c, p }: { c: Ctx; p: NonNullable<WidgetModel['prayer']> }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
      <Head c={c} text={nextLabel(c, p)} color={c.look.accent} mark space={1} />
      <NextLine c={c} next={p.next!} size={20} />
      <FlexWidget style={{ width: 'match_parent', height: 1, backgroundColor: c.look.onBrandSoft, marginTop: 4, marginBottom: 3 }} />
      {p.times.map((t) => (
        <Row key={t.id} c={c} style={{ height: 17 }}>
          {[
            <Grow key="n" c={c}><TextWidget text={c.t(t.name)} maxLines={1} style={{ fontSize: 12, fontFamily: t.isNext ? wfont.bold : wfont.regular, color: t.isNext ? c.look.accent : c.look.onBrandSoft }} /></Grow>,
            <TextWidget key="t" text={t.time} maxLines={1} style={{ fontSize: 12, fontFamily: t.isNext ? wfont.bold : wfont.semibold, color: t.isNext ? c.look.accent : c.look.onBrand }} />,
          ]}
        </Row>
      ))}
    </FlexWidget>
  );
}

/** Die fünf Zeiten nebeneinander, das nächste Gebet als helle Kachel. */
function TimesRow({ c, p, big }: { c: Ctx; p: NonNullable<WidgetModel['prayer']>; big: boolean }) {
  return (
    <Row c={c} center={false}>
      {p.times.map((t, i) => (
        <FlexWidget key={t.id} style={{ flex: 1, flexDirection: 'column', alignItems: 'center', paddingVertical: big ? 4 : 2, borderRadius: 8, ...(i === 0 ? {} : gap(c, 3)), ...(t.isNext ? { backgroundColor: c.look.accent } : {}) }}>
          <TextWidget text={c.t(t.name)} maxLines={1} style={{ adjustsFontSizeToFit: true, fontSize: 10, fontFamily: t.isNext ? wfont.semibold : wfont.regular, color: t.isNext ? c.look.brand : c.look.onBrandSoft }} />
          <TextWidget text={t.time} maxLines={1} style={{ adjustsFontSizeToFit: true, fontSize: big ? 15 : 13, fontFamily: wfont.bold, color: t.isNext ? c.look.brand : c.look.onBrand }} />
        </FlexWidget>
      ))}
    </Row>
  );
}

/** Breit (4 × 1): Überschrift mit Datum, darunter die fünf Zeiten. Breit und hoch: zusätzlich das nächste Gebet groß. */
function PrayerWide({ c, p }: { c: Ctx; p: NonNullable<WidgetModel['prayer']> }) {
  const tall = c.shape.tall && p.next;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
      {tall ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', marginBottom: 6 }}>
          <Head c={c} text={`${nextLabel(c, p)} · ${p.placeName}`} color={c.look.accent} end={p.dateLabel} space={1} />
          <NextLine c={c} next={p.next!} size={22} />
        </FlexWidget>
      ) : (
        <Head c={c} text={c.t(p.nextIsTomorrow ? 'Gebetszeiten morgen' : 'Gebetszeiten heute')} color={c.look.accent} end={p.dateLabel} />
      )}
      <TimesRow c={c} p={p} big={!!tall} />
    </FlexWidget>
  );
}

function PrayerWidget({ model, c }: Props) {
  const p = model?.prayer;
  const label = p?.next
    ? c.t('Nächstes Gebet {0} um {1} Uhr, {2}', c.t(p.next.name), p.next.time, p.times.map((t) => `${c.t(t.name)} ${t.time}`).join(', '))
    : c.t('Gebetszeiten öffnen');
  let body: React.JSX.Element;
  if (!p || !p.next) body = <Hint c={c} onBrand title="Noch keine Gebetszeiten" text="Tippe, um die App zu öffnen." />;
  else if (c.shape.wide) body = <PrayerWide c={c} p={p} />;
  else if (prayerListFits(c.shape)) body = <PrayerList c={c} p={p} />;
  else body = <PrayerSmall c={c} p={p} />;
  return <Frame c={c} bg={c.look.brand} link={widgetLink('prayer')} label={label}>{body}</Frame>;
}

// ---------- Spendenziel ----------

/** Fortschrittsbalken über Gewichte, damit er jede Breite füllt. Gewichte sind ganze Zahlen (Android liest sie als int). */
function Bar({ c, pct, height = 6 }: { c: Ctx; pct: number; height?: number }) {
  const done = Math.round(Math.max(0, Math.min(100, pct)));
  const parts = [
    ...(done > 0 ? [<FlexWidget key="d" style={{ flex: done, height, backgroundColor: c.look.progress, borderRadius: height / 2 }} />] : []),
    ...(done < 100 ? [<FlexWidget key="r" style={{ flex: 100 - done, height }} />] : []),
  ];
  return (
    <FlexWidget style={{ width: 'match_parent', height, flexDirection: 'row', backgroundColor: c.look.track, borderRadius: height / 2, marginVertical: 5 }}>
      {dir(c, parts)}
    </FlexWidget>
  );
}

/**
 * Klein: Titel mit Prozent, Balken, Betrag (ohne Ziel, wenn es nicht passt). Hoch: Überschrift mit Prozent, Titel in zwei Zeilen
 * über die ganze Breite, dickerer Balken.
 */
function DonationWidget({ model, c }: Props) {
  const d = model?.campaign;
  const tall = c.shape.tall;
  const goal = c.rtl ? `${d?.goalText} / ` : ` / ${d?.goalText}`;
  const showGoal = d ? fitsWidth(`${d.raisedText}${goal}`, 11, c.shape) : false;
  return (
    <Frame c={c} link={widgetLink('donate')} label={d ? c.t('Spendenziel {0}: {1} Prozent, {2} von {3}', d.title, d.percent, d.raisedText, d.goalText) : c.t('Spenden öffnen')}>
      {d ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          {tall ? (
            <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
              <Row c={c} style={{ marginBottom: 2 }}>
                {[
                  <Grow key="h" c={c}><TextWidget text={c.t('Spendenziel')} maxLines={1} truncate="END" style={{ fontSize: 10, fontFamily: wfont.semibold, color: c.look.label }} /></Grow>,
                  <TextWidget key="p" text={`${d.percent} %`} maxLines={1} style={{ fontSize: 18, fontFamily: wfont.bold, color: c.look.text, ...gap(c, 6) }} />,
                ]}
              </Row>
              <TextWidget text={d.title} maxLines={2} truncate="END" style={{ width: 'match_parent', fontSize: 14, fontFamily: wfont.bold, color: c.look.text, textAlign: align(c) }} />
            </FlexWidget>
          ) : (
            <Row c={c}>
              {[
                <Grow key="t" c={c}><TextWidget text={d.title} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.semibold, color: c.look.muted }} /></Grow>,
                <TextWidget key="p" text={`${d.percent} %`} maxLines={1} style={{ fontSize: 13, fontFamily: wfont.bold, color: c.look.text, ...gap(c, 6) }} />,
              ]}
            </Row>
          )}
          <Bar c={c} pct={d.percent} height={tall ? 8 : 6} />
          <Row c={c}>
            {[
              <TextWidget key="r" text={d.raisedText} maxLines={1} style={{ fontSize: 11, fontFamily: wfont.bold, color: c.look.text }} />,
              ...(showGoal ? [<TextWidget key="g" text={goal} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: c.look.muted }} />] : []),
            ]}
          </Row>
        </FlexWidget>
      ) : (
        <Hint c={c} title="Keine Aktion" text="Tippe, um allgemein zu spenden." />
      )}
    </Frame>
  );
}

// ---------- Nächste Termine ----------

type Ev = WidgetModel['events'][number];
const meta = (e: Ev) => (e.place ? `${e.time} · ${e.place}` : e.time);

function DateTile({ c, e, size }: { c: Ctx; e: Ev; size: number }) {
  const small = size < 44;
  return (
    <FlexWidget style={{ width: size, height: small ? 'wrap_content' : 'match_parent', ...(small ? { paddingVertical: 3 } : {}), backgroundColor: c.look.brand, borderRadius: 10, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      {small ? null : <TextWidget text={e.weekday} style={{ fontSize: 9, fontFamily: wfont.semibold, color: c.look.accent }} />}
      <TextWidget text={e.day} style={{ fontSize: small ? 14 : 16, fontFamily: wfont.bold, color: c.look.onBrand }} />
      <TextWidget text={small ? e.weekday : e.month} style={{ fontSize: 9, fontFamily: wfont.regular, color: small ? c.look.accent : c.look.onBrandSoft }} />
    </FlexWidget>
  );
}

function EventText({ c, e, extra }: { c: Ctx; e: Ev; extra?: string }) {
  return (
    <FlexWidget style={{ flex: 1, flexDirection: 'column', alignItems: c.rtl ? 'flex-end' : 'flex-start', ...gap(c, 10) }}>
      <TextWidget text={e.title} maxLines={1} truncate="END" style={{ fontSize: 13, fontFamily: wfont.bold, color: c.look.text }} />
      <TextWidget text={meta(e)} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: c.look.muted }} />
      {extra ? <TextWidget text={extra} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: c.look.label, marginTop: 1 }} /> : null}
    </FlexWidget>
  );
}

/** Eine Zeile hoch: Datumskachel, nächster Termin, knapp der übernächste. Höher: Überschrift und bis zu drei Termine untereinander. */
function EventsWidget({ model, c }: Props) {
  const events = model?.events ?? [];
  const [first, second] = events;
  const label = first ? c.t('Nächster Termin: {0}, {1} {2}. {3}, {4}', first.title, first.weekday, first.day, first.month, first.time) : c.t('Kalender öffnen');
  if (!first) return <Frame c={c} link={widgetLink('calendar')} label={label}><Hint c={c} title="Keine Termine in nächster Zeit" text="Neue Veranstaltungen erscheinen hier." /></Frame>;
  if (c.shape.tall) {
    const rows = events.slice(0, eventRows(c.shape));
    return (
      <Frame c={c} link={widgetLink('calendar')} label={label}>
        <Head c={c} text={c.t('Nächste Termine')} color={c.look.label} />
        {rows.map((e, i) => (
          <Row key={e.id} c={c} style={{ marginTop: i === 0 ? 0 : 6 }}>{[<DateTile key="d" c={c} e={e} size={34} />, <EventText key="x" c={c} e={e} />]}</Row>
        ))}
      </Frame>
    );
  }
  // Arabisch: Wochentag vorn, damit die Zeile rechts beginnt; Kleinschreibung gibt es dort nicht.
  const extra = !second ? undefined : c.rtl
    ? `${second.weekday} ${second.day} · ${second.title} · ${second.time}`
    : `${second.weekday.charAt(0)}${second.weekday.slice(1).toLowerCase()} ${second.day}. ${second.title} · ${second.time}`;
  return (
    <Frame c={c} row link={widgetLink('calendar')} label={label}>
      <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        {dir(c, [<DateTile key="d" c={c} e={first} size={44} />, <EventText key="x" c={c} e={first} extra={extra} />])}
      </FlexWidget>
    </Frame>
  );
}

// ---------- Bittgebet des Tages ----------

/**
 * Ohne eigene Kopfzeile: der Text nimmt den Platz, Überschrift und Quelle stehen klein in einer Zeile darunter.
 * Schriftgröße und Zeilen nach der Größe (`duaFit`), damit das Gebet möglichst ganz und ohne Leerfläche dasteht.
 */
function DuaWidget({ model, c }: Props) {
  const d = model?.dua;
  if (!d) return <Frame c={c} bg={c.look.brand} link={widgetLink('start')} label={c.t('App öffnen')}><Hint c={c} onBrand title="Noch kein Bittgebet" text="Tippe, um die App zu öffnen." /></Frame>;
  const fit = duaFit(d.text, c.shape);
  return (
    <Frame c={c} bg={c.look.brand} link={duaLink(d.id)} label={`${c.t('Bittgebet des Tages')}: ${d.text}. ${d.source}`}>
      <TextWidget text={d.text} maxLines={fit.maxLines} truncate="END" style={{ width: 'match_parent', fontSize: fit.fontSize, fontFamily: wfont.regular, color: c.look.onBrand, textAlign: align(c) }} />
      {fit.footer ? (
        <Row c={c} style={{ marginTop: 4 }}>
          {[
            <Grow key="l" c={c}><TextWidget text={c.shape.wide ? `${c.t('Bittgebet des Tages')} · ${d.source}` : d.source} maxLines={1} truncate="END" style={{ fontSize: 10, fontFamily: wfont.semibold, color: c.look.accent }} /></Grow>,
            <ImageWidget key="m" image={MARK} imageWidth={10} imageHeight={12} />,
          ]}
        </Row>
      ) : null}
    </Frame>
  );
}

const BY_NAME: Record<WidgetName, (p: Props) => React.JSX.Element> = {
  DmzGebetszeiten: PrayerWidget, DmzSpende: DonationWidget, DmzTermine: EventsWidget, DmzDua: DuaWidget,
};

/** Größe aus den Angaben des Launchers (dp und Schriftgröße des Handys). */
export const sizeOf = (info: Pick<WidgetInfo, 'width' | 'height'> & { screenInfo?: Partial<WidgetInfo['screenInfo']> }): WidgetSize => ({ width: info.width, height: info.height, fontScale: info.screenInfo?.fontScale });

export const isWidgetName = (n: string): n is WidgetName => (WIDGET_NAMES as readonly string[]).includes(n);

/**
 * Helle und dunkle Fassung; Android wählt nach dem Systemmodus. `size` meldet der Launcher (WidgetInfo), ohne Angabe gilt die Standardgröße.
 * Die Sprache steht im gespeicherten Stand (`model.lang`), damit auch der Hintergrund-Task ohne App richtig beschriftet.
 */
export function renderWidget(name: WidgetName, model: WidgetModel | null, size?: WidgetSize | null) {
  const W = BY_NAME[name];
  const lang: Lang = model?.lang ?? 'de';
  const base = { t: (s: string, ...a: (string | number)[]) => translateTo(lang, s, ...a), rtl: isRtl(lang), shape: widgetShape(size, DEFAULT_SIZE[name]) };
  return { light: <W model={model} c={{ ...base, look: looks.light }} />, dark: <W model={model} c={{ ...base, look: looks.dark }} /> };
}
