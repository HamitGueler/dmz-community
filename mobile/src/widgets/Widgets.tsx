import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetModel } from '../domain/widgets';
import { duaLink, looks, WIDGET_PAD_H, WIDGET_PAD_V, WIDGET_RADIUS, wfont, widgetLink, WidgetLook } from './look';

// Keine Fragmente (<>…</>) und keine Hooks: die Bibliothek ruft die Komponenten als reine Funktionen auf.

/**
 * Die Homescreen-Widgets nach der UI-Vorschau (README, Abschnitt 15): nächstes Gebet, Spendenziel,
 * nächste Termine, Gebetszeiten heute, dazu das Bittgebet des Tages (Abschnitt 18). Sie zeigen nur Texte aus `buildWidgetModel`; ohne Daten den Leerzustand.
 */
export const WIDGET_NAMES = ['DmzGebet', 'DmzSpende', 'DmzTermine', 'DmzGebetszeiten', 'DmzDua'] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

const MARK = require('../../assets/brand/mark-white.png');

type Props = { model: WidgetModel | null; look: WidgetLook };

function Frame({ look, bg, children, link, label, row = false }: { look: WidgetLook; bg?: WidgetLook['card']; children: React.ReactNode; link: ReturnType<typeof widgetLink> | ReturnType<typeof duaLink>; label: string; row?: boolean }) {
  return (
    <FlexWidget
      {...link}
      accessibilityLabel={label}
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: bg ?? look.card, borderRadius: WIDGET_RADIUS, paddingHorizontal: WIDGET_PAD_H, paddingVertical: WIDGET_PAD_V, flexDirection: row ? 'row' : 'column', justifyContent: 'center', ...(row ? { alignItems: 'center' } : {}) }}
    >
      {children}
    </FlexWidget>
  );
}

/** Leerzustand kompakt: Titel in einer Zeile, Hinweis in höchstens zwei. */
function Hint({ look, title, text, onBrand = false }: { look: WidgetLook; title: string; text: string; onBrand?: boolean }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
      <TextWidget text={title} maxLines={1} truncate="END" style={{ fontSize: 12, fontFamily: wfont.semibold, color: onBrand ? look.onBrand : look.text }} />
      <TextWidget text={text} maxLines={2} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: onBrand ? look.onBrandSoft : look.muted }} />
    </FlexWidget>
  );
}

/** 2×1, dunkelblau: Name und Uhrzeit des nächsten Gebets, darunter das übernächste. */
function PrayerWidget({ model, look }: Props) {
  const p = model?.prayer;
  const next = p?.next;
  return (
    <Frame look={look} bg={look.brand} link={widgetLink('prayer')} label={next ? `Nächstes Gebet: ${next.name} um ${next.time}` : 'Gebetszeiten öffnen'}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'row' }}>
          <TextWidget text={p?.nextIsTomorrow ? 'Morgen früh' : 'Nächstes Gebet'} maxLines={1} truncate="END" style={{ fontSize: 10, fontFamily: wfont.semibold, color: look.accent }} />
        </FlexWidget>
        <ImageWidget image={MARK} imageWidth={12} imageHeight={14} />
      </FlexWidget>
      {next ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'flex-end' }}>
            <FlexWidget style={{ flex: 1, flexDirection: 'row' }}>
              <TextWidget text={next.name} maxLines={1} style={{ adjustsFontSizeToFit: true, fontSize: 17, fontFamily: wfont.bold, color: look.onBrand }} />
            </FlexWidget>
            <TextWidget text={next.time} maxLines={1} style={{ fontSize: 17, fontFamily: wfont.semibold, color: look.onBrand, marginLeft: 4 }} />
          </FlexWidget>
          <TextWidget text={p?.after ? `danach ${p.after.name} ${p.after.time}` : p?.placeName ?? ''} maxLines={1} truncate="END" style={{ fontSize: 10, fontFamily: wfont.regular, color: look.onBrandSoft }} />
        </FlexWidget>
      ) : (
        <Hint look={look} onBrand title="Keine Gebetszeiten" text="Tippe, um die App zu öffnen." />
      )}
    </Frame>
  );
}

/** Fortschrittsbalken über Gewichte, damit er jede Breite füllt. Gewichte sind ganze Zahlen (Android liest sie als int). */
function Bar({ look, pct }: { look: WidgetLook; pct: number }) {
  const done = Math.round(Math.max(0, Math.min(100, pct)));
  return (
    <FlexWidget style={{ width: 'match_parent', height: 6, flexDirection: 'row', backgroundColor: look.track, borderRadius: 3, marginVertical: 5 }}>
      {done > 0 ? <FlexWidget style={{ flex: done, height: 6, backgroundColor: look.progress, borderRadius: 3 }} /> : null}
      {done < 100 ? <FlexWidget style={{ flex: 100 - done, height: 6 }} /> : null}
    </FlexWidget>
  );
}

/** 2×1, hell: laufende Spendenaktion als Zeile mit Prozent, Balken und Betrag. */
function DonationWidget({ model, look }: Props) {
  const c = model?.campaign;
  return (
    <Frame look={look} link={widgetLink('donate')} label={c ? `Spendenziel ${c.title}: ${c.percent} Prozent, ${c.raisedText} von ${c.goalText}` : 'Spenden öffnen'}>
      {c ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
            <FlexWidget style={{ flex: 1, flexDirection: 'row' }}>
              <TextWidget text={c.title} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.semibold, color: look.muted }} />
            </FlexWidget>
            <TextWidget text={`${c.percent} %`} maxLines={1} style={{ fontSize: 13, fontFamily: wfont.bold, color: look.text, marginLeft: 4 }} />
          </FlexWidget>
          <Bar look={look} pct={c.percent} />
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
            <TextWidget text={c.raisedText} maxLines={1} style={{ fontSize: 11, fontFamily: wfont.bold, color: look.text }} />
            <TextWidget text={` / ${c.goalText}`} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: look.muted }} />
          </FlexWidget>
        </FlexWidget>
      ) : (
        <Hint look={look} title="Keine Aktion" text="Tippe, um allgemein zu spenden." />
      )}
    </Frame>
  );
}

/** 4×1, hell: kleine Datumskachel, Titel und Zeit des nächsten Termins, darunter knapp der übernächste. */
function EventsWidget({ model, look }: Props) {
  const [first, second] = model?.events ?? [];
  const meta = (e: { time: string; place: string | null }) => (e.place ? `${e.time} · ${e.place}` : e.time);
  return (
    <Frame look={look} row link={widgetLink('calendar')} label={first ? `Nächster Termin: ${first.title}, ${first.weekday} ${first.day}. ${first.month}, ${first.time}` : 'Kalender öffnen'}>
      {first ? (
        <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget style={{ width: 44, height: 'match_parent', backgroundColor: look.brand, borderRadius: 10, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <TextWidget text={first.weekday} style={{ fontSize: 9, fontFamily: wfont.semibold, color: look.accent }} />
            <TextWidget text={first.day} style={{ fontSize: 16, fontFamily: wfont.bold, color: look.onBrand }} />
            <TextWidget text={first.month} style={{ fontSize: 9, fontFamily: wfont.regular, color: look.onBrandSoft }} />
          </FlexWidget>
          <FlexWidget style={{ flex: 1, flexDirection: 'column', marginLeft: 10 }}>
            <TextWidget text={first.title} maxLines={1} truncate="END" style={{ fontSize: 13, fontFamily: wfont.bold, color: look.text }} />
            <TextWidget text={meta(first)} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: look.muted }} />
            {second ? (
              <TextWidget text={`${second.weekday.charAt(0)}${second.weekday.charAt(1).toLowerCase()} ${second.day}. ${second.title} · ${second.time}`} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: wfont.regular, color: look.label, marginTop: 1 }} />
            ) : null}
          </FlexWidget>
        </FlexWidget>
      ) : (
        <Hint look={look} title="Keine Termine in nächster Zeit" text="Neue Veranstaltungen erscheinen hier." />
      )}
    </Frame>
  );
}

/** 4×1, hell: die fünf Gebetszeiten in einer Zeile, das nächste Gebet hervorgehoben. */
function PrayerTimesWidget({ model, look }: Props) {
  const p = model?.prayer;
  return (
    <Frame look={look} link={widgetLink('prayer')} label={p ? `Gebetszeiten ${p.nextIsTomorrow ? 'morgen' : 'heute'}: ${p.times.map((t) => `${t.name} ${t.time}`).join(', ')}` : 'Gebetszeiten öffnen'}>
      {p ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', marginBottom: 3 }}>
            <FlexWidget style={{ flex: 1, flexDirection: 'row' }}>
              <TextWidget text={p.nextIsTomorrow ? 'Gebetszeiten morgen' : 'Gebetszeiten heute'} maxLines={1} style={{ fontSize: 10, fontFamily: wfont.semibold, color: look.muted }} />
            </FlexWidget>
            <TextWidget text={p.dateLabel} maxLines={1} style={{ fontSize: 10, fontFamily: wfont.semibold, color: look.muted }} />
          </FlexWidget>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
            {p.times.map((t, i) => (
              <FlexWidget key={t.id} style={{ flex: 1, flexDirection: 'column', alignItems: 'center', paddingVertical: 2, borderRadius: 8, marginLeft: i === 0 ? 0 : 3, ...(t.isNext ? { backgroundColor: look.brand } : {}) }}>
                <TextWidget text={t.name} maxLines={1} style={{ adjustsFontSizeToFit: true, fontSize: 10, fontFamily: wfont.regular, color: t.isNext ? look.accent : look.muted }} />
                <TextWidget text={t.time} maxLines={1} style={{ fontSize: 13, fontFamily: wfont.bold, color: t.isNext ? look.onBrand : look.text }} />
              </FlexWidget>
            ))}
          </FlexWidget>
        </FlexWidget>
      ) : (
        <Hint look={look} title="Noch keine Gebetszeiten" text="Tippe, um die App zu öffnen." />
      )}
    </Frame>
  );
}

/** 4×2, dunkelblau: Bittgebet des Tages mit Übersetzung (ohne Netz Umschrift) und Quelle; Tipp öffnet das ganze Gebet. */
function DuaWidget({ model, look }: Props) {
  const d = model?.dua;
  return (
    <Frame look={look} bg={look.brand} link={d ? duaLink(d.id) : widgetLink('start')} label={d ? `Bittgebet des Tages: ${d.title}. ${d.text}. ${d.source}` : 'App öffnen'}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'row' }}>
          <TextWidget text="Bittgebet des Tages" maxLines={1} style={{ fontSize: 10, fontFamily: wfont.semibold, color: look.accent }} />
        </FlexWidget>
        <ImageWidget image={MARK} imageWidth={12} imageHeight={14} />
      </FlexWidget>
      {d ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <TextWidget text={d.text} maxLines={5} truncate="END" style={{ fontSize: 13, fontFamily: wfont.regular, color: look.onBrand }} />
          <TextWidget text={d.source} maxLines={1} truncate="END" style={{ fontSize: 10, fontFamily: wfont.semibold, color: look.onBrandSoft, marginTop: 4 }} />
        </FlexWidget>
      ) : (
        <Hint look={look} onBrand title="Noch kein Bittgebet" text="Tippe, um die App zu öffnen." />
      )}
    </Frame>
  );
}

const BY_NAME: Record<WidgetName, (p: Props) => React.JSX.Element> = {
  DmzGebet: PrayerWidget, DmzSpende: DonationWidget, DmzTermine: EventsWidget, DmzGebetszeiten: PrayerTimesWidget, DmzDua: DuaWidget,
};

export const isWidgetName = (n: string): n is WidgetName => (WIDGET_NAMES as readonly string[]).includes(n);

/** Helle und dunkle Fassung; Android wählt nach dem Systemmodus. */
export function renderWidget(name: WidgetName, model: WidgetModel | null) {
  const W = BY_NAME[name];
  return { light: <W model={model} look={looks.light} />, dark: <W model={model} look={looks.dark} /> };
}
