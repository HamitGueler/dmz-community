import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetModel } from '../domain/widgets';
import { looks, WIDGET_RADIUS, wfont, widgetLink, WidgetLook } from './look';

// Keine Fragmente (<>…</>) und keine Hooks: die Bibliothek ruft die Komponenten als reine Funktionen auf.

/**
 * Die vier Homescreen-Widgets nach der UI-Vorschau (README, Abschnitt 15): nächstes Gebet, Spendenziel,
 * nächste Termine, Gebetszeiten heute. Sie zeigen nur Texte aus `buildWidgetModel`; ohne Daten den Leerzustand.
 */
export const WIDGET_NAMES = ['DmzGebet', 'DmzSpende', 'DmzTermine', 'DmzGebetszeiten'] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

const MARK = require('../../assets/brand/mark-white.png');

type Props = { model: WidgetModel | null; look: WidgetLook };

function Frame({ look, bg, children, link, label, row = false }: { look: WidgetLook; bg?: WidgetLook['card']; children: React.ReactNode; link: ReturnType<typeof widgetLink>; label: string; row?: boolean }) {
  return (
    <FlexWidget
      {...link}
      accessibilityLabel={label}
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: bg ?? look.card, borderRadius: WIDGET_RADIUS, padding: 14, flexDirection: row ? 'row' : 'column' }}
    >
      {children}
    </FlexWidget>
  );
}

const Spacer = () => <FlexWidget style={{ flex: 1 }} />;

function Hint({ look, title, text, onBrand = false }: { look: WidgetLook; title: string; text: string; onBrand?: boolean }) {
  return (
    <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', justifyContent: 'center' }}>
      <TextWidget text={title} maxLines={2} style={{ fontSize: 14, fontFamily: wfont.semibold, color: onBrand ? look.onBrand : look.text }} />
      <TextWidget text={text} maxLines={3} style={{ fontSize: 12, fontFamily: wfont.regular, color: onBrand ? look.onBrandSoft : look.muted, marginTop: 4 }} />
    </FlexWidget>
  );
}

/** 2×2, dunkelblau: Name und Uhrzeit des nächsten Gebets. */
function PrayerWidget({ model, look }: Props) {
  const p = model?.prayer;
  const next = p?.next;
  return (
    <Frame look={look} bg={look.brand} link={widgetLink('prayer')} label={next ? `Nächstes Gebet: ${next.name} um ${next.time}` : 'Gebetszeiten öffnen'}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <TextWidget text={p?.nextIsTomorrow ? 'Nächstes Gebet, morgen' : 'Nächstes Gebet'} maxLines={1} style={{ fontSize: 12, fontFamily: wfont.semibold, color: look.accent }} />
        <Spacer />
        <ImageWidget image={MARK} imageWidth={21} imageHeight={24} />
      </FlexWidget>
      {next ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column' }}>
          <TextWidget text={next.name} maxLines={1} style={{ adjustsFontSizeToFit: true, fontSize: 28, fontFamily: wfont.bold, color: look.onBrand, marginTop: 4 }} />
          <TextWidget text={next.time} style={{ fontSize: 22, fontFamily: wfont.semibold, color: look.onBrand }} />
          <Spacer />
          <TextWidget text={p?.after ? `danach ${p.after.name} ${p.after.time}` : p?.placeName ?? ''} maxLines={1} style={{ fontSize: 12, fontFamily: wfont.regular, color: look.onBrandSoft }} />
        </FlexWidget>
      ) : (
        <Hint look={look} onBrand title="Noch keine Gebetszeiten" text="Tippe, um die App zu öffnen. Danach erscheinen die Zeiten hier." />
      )}
    </Frame>
  );
}

const CIRC = 2 * Math.PI * 35;
const ring = (pct: number, track: string, bar: string) => {
  const dash = Math.max(0, Math.min(100, pct)) / 100 * CIRC;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84"><circle cx="42" cy="42" r="35" fill="none" stroke="${track}" stroke-width="10"/>${dash > 0 ? `<circle cx="42" cy="42" r="35" fill="none" stroke="${bar}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${CIRC.toFixed(1)}" transform="rotate(-90 42 42)"/>` : ''}</svg>`;
};

/** 2×2, hell: Fortschritt der laufenden Spendenaktion als Ring. */
function DonationWidget({ model, look }: Props) {
  const c = model?.campaign;
  return (
    <Frame look={look} link={widgetLink('donate')} label={c ? `Spendenziel ${c.title}: ${c.percent} Prozent, ${c.raisedText} von ${c.goalText}` : 'Spenden öffnen'}>
      {c ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', alignItems: 'center' }}>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
            <TextWidget text={c.title} maxLines={1} truncate="END" style={{ fontSize: 12, fontFamily: wfont.semibold, color: look.muted }} />
          </FlexWidget>
          <Spacer />
          <OverlapWidget style={{ width: 84, height: 84 }}>
            <SvgWidget svg={ring(c.percent, look.track, look.progress)} style={{ width: 84, height: 84 }} />
            <FlexWidget style={{ width: 84, height: 84, justifyContent: 'center', alignItems: 'center' }}>
              <TextWidget text={`${c.percent} %`} style={{ fontSize: 20, fontFamily: wfont.bold, color: look.text }} />
            </FlexWidget>
          </OverlapWidget>
          <Spacer />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextWidget text={c.raisedText} maxLines={1} style={{ fontSize: 12, fontFamily: wfont.bold, color: look.text }} />
            <TextWidget text={` / ${c.goalText}`} maxLines={1} style={{ fontSize: 12, fontFamily: wfont.regular, color: look.muted }} />
          </FlexWidget>
        </FlexWidget>
      ) : (
        <Hint look={look} title="Gerade keine Spendenaktion" text="Tippe, um allgemein zu spenden." />
      )}
    </Frame>
  );
}

/** 4×2, hell: der nächste Termin groß mit Datumskachel, darunter der übernächste. */
function EventsWidget({ model, look }: Props) {
  const [first, second] = model?.events ?? [];
  const meta = (e: { time: string; place: string | null }) => (e.place ? `${e.time} · ${e.place}` : e.time);
  return (
    <Frame look={look} row link={widgetLink('calendar')} label={first ? `Nächster Termin: ${first.title}, ${first.weekday} ${first.day}. ${first.month}, ${first.time}` : 'Kalender öffnen'}>
      {first ? (
        <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'row' }}>
          <FlexWidget style={{ width: 64, height: 'match_parent', backgroundColor: look.brand, borderRadius: 14, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <TextWidget text={first.weekday} style={{ fontSize: 12, fontFamily: wfont.semibold, color: look.accent }} />
            <TextWidget text={first.day} style={{ fontSize: 28, fontFamily: wfont.bold, color: look.onBrand }} />
            <TextWidget text={first.month} style={{ fontSize: 11, fontFamily: wfont.regular, color: look.onBrandSoft }} />
          </FlexWidget>
          <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', marginLeft: 14 }}>
            <TextWidget text="NÄCHSTE TERMINE" style={{ fontSize: 11, fontFamily: wfont.semibold, color: look.label, letterSpacing: 0.05 }} />
            <TextWidget text={first.title} maxLines={2} truncate="END" style={{ fontSize: 15, fontFamily: wfont.bold, color: look.text, marginTop: 4 }} />
            <TextWidget text={meta(first)} maxLines={1} truncate="END" style={{ fontSize: 13, fontFamily: wfont.regular, color: look.muted }} />
            <Spacer />
            {second ? (
              <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
                <FlexWidget style={{ width: 'match_parent', height: 1, backgroundColor: look.border, marginBottom: 6 }} />
                <TextWidget text={`${second.weekday.charAt(0)}${second.weekday.charAt(1).toLowerCase()} ${second.day}. ${second.title} · ${second.time}`} maxLines={1} truncate="END" style={{ fontSize: 13, fontFamily: wfont.regular, color: look.text }} />
              </FlexWidget>
            ) : null}
          </FlexWidget>
        </FlexWidget>
      ) : (
        <Hint look={look} title="Keine Termine in nächster Zeit" text="Neue Veranstaltungen erscheinen hier, sobald die Gemeinde sie einträgt." />
      )}
    </Frame>
  );
}

/** 4×2, hell: die fünf Gebetszeiten, das nächste Gebet hervorgehoben. */
function PrayerTimesWidget({ model, look }: Props) {
  const p = model?.prayer;
  return (
    <Frame look={look} link={widgetLink('prayer')} label={p ? `Gebetszeiten ${p.nextIsTomorrow ? 'morgen' : 'heute'}: ${p.times.map((t) => `${t.name} ${t.time}`).join(', ')}` : 'Gebetszeiten öffnen'}>
      {p ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column' }}>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
            <TextWidget text={p.nextIsTomorrow ? 'Gebetszeiten morgen' : 'Gebetszeiten heute'} style={{ fontSize: 12, fontFamily: wfont.semibold, color: look.muted }} />
            <Spacer />
            <TextWidget text={p.dateLabel} style={{ fontSize: 12, fontFamily: wfont.semibold, color: look.muted }} />
          </FlexWidget>
          <Spacer />
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
            {p.times.map((t, i) => (
              <FlexWidget key={t.id} style={{ flex: 1, flexDirection: 'column', alignItems: 'center', paddingVertical: 10, borderRadius: 12, marginLeft: i === 0 ? 0 : 4, ...(t.isNext ? { backgroundColor: look.brand } : {}) }}>
                <TextWidget text={t.name} maxLines={1} style={{ adjustsFontSizeToFit: true, fontSize: 11, fontFamily: wfont.regular, color: t.isNext ? look.accent : look.muted }} />
                <TextWidget text={t.time} maxLines={1} style={{ fontSize: 15, fontFamily: wfont.bold, color: t.isNext ? look.onBrand : look.text, marginTop: 2 }} />
              </FlexWidget>
            ))}
          </FlexWidget>
          <Spacer />
          <TextWidget text={p.placeName} maxLines={1} style={{ fontSize: 11, fontFamily: wfont.regular, color: look.muted }} />
        </FlexWidget>
      ) : (
        <Hint look={look} title="Noch keine Gebetszeiten" text="Tippe, um die App zu öffnen. Danach erscheinen die Zeiten hier." />
      )}
    </Frame>
  );
}

const BY_NAME: Record<WidgetName, (p: Props) => React.JSX.Element> = {
  DmzGebet: PrayerWidget, DmzSpende: DonationWidget, DmzTermine: EventsWidget, DmzGebetszeiten: PrayerTimesWidget,
};

export const isWidgetName = (n: string): n is WidgetName => (WIDGET_NAMES as readonly string[]).includes(n);

/** Helle und dunkle Fassung; Android wählt nach dem Systemmodus. */
export function renderWidget(name: WidgetName, model: WidgetModel | null) {
  const W = BY_NAME[name];
  return { light: <W model={model} look={looks.light} />, dark: <W model={model} look={looks.dark} /> };
}
