import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../auth/session';
import { Screen, PageTitle } from '../components/Screen';
import { Badge, Card, Chip, Empty, ErrorState, Group, Loading, Notice, Segmented, Text } from '../components/ui';
import { Icon } from '../components/Icon';
import { KIND_ICON } from '../components/SpecialDayCard';
import { useLoad } from '../data/useLoad';
import { berlinParts, berlinToIso, daysInMonth, dayKey, firstWeekdayMonday0, formatDayLong, formatTime, monthName, todayKey } from '../domain/time';
import { hijriMonthSpan, hijriText } from '../domain/hijri';
import { Day, specialDaysBetween } from '../domain/specialDays';
import { Post } from '../domain/types';
import { radius } from '../theme';
import { useTheme } from '../theme/appearance';
import { isRtl, tr } from '../i18n/lang';
import { VerseSheet, verseSource } from '../components/VerseSheet';

const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
type CalView = 'month' | 'list';
const pad = (n: number) => String(n).padStart(2, '0');

/** Kalender: Monatsansicht mit Punkten, darunter die Termine des gewählten Tages. Mitglieder-Termine nur für aktive Mitglieder. */
export function CalendarScreen() {
  const { colors } = useTheme();
  const { api, profile, epoch } = useSession();
  const now = berlinParts(Date.now());
  const [ym, setYm] = useState({ y: now.year, m: now.month0 });
  const [selected, setSelected] = useState(todayKey());
  const [category, setCategory] = useState<string>('Alle');
  const [verse, setVerse] = useState<string | null>(null);
  const [view, setView] = useState<CalView>('month');

  const range = useMemo(() => {
    const from = berlinToIso(ym.y, ym.m, 1, 0, 0)!;
    const next = ym.m === 11 ? [ym.y + 1, 0] : [ym.y, ym.m + 1];
    return { from, to: berlinToIso(next[0], next[1], 1, 0, 0)! };
  }, [ym]);
  const events = useLoad(() => api.events(range.from, range.to), [api, epoch, range.from]);

  const all = events.data ?? [];
  const categories = ['Alle', ...Array.from(new Set(all.map((e) => e.category).filter((c): c is string => !!c)))];
  const shown = category === 'Alle' ? all : all.filter((e) => e.category === category);
  const byDay = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const e of shown) { const k = dayKey(e.startsAt!); m.set(k, [...(m.get(k) ?? []), e]); }
    return m;
  }, [shown]);

  const special = useMemo(() => {
    const m = new Map<string, Day[]>();
    for (const d of specialDaysBetween(`${ym.y}-${pad(ym.m + 1)}-01`, `${ym.y}-${pad(ym.m + 1)}-${pad(daysInMonth(ym.y, ym.m))}`)) m.set(d.date, [...(m.get(d.date) ?? []), d]);
    return m;
  }, [ym]);
  const isMajor = (d: Day) => d.id !== 'mon-thu' && d.id !== 'friday';

  const lead = firstWeekdayMonday0(ym.y, ym.m);
  const count = daysInMonth(ym.y, ym.m);
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const today = todayKey();
  const shiftMonth = (d: number) => { const t = ym.y * 12 + ym.m + d; setYm({ y: Math.floor(t / 12), m: t % 12 }); setCategory('Alle'); };
  const dayEvents = byDay.get(selected) ?? [];
  const daySpecial = special.get(selected) ?? [];
  const keyFor = (d: number) => `${ym.y}-${pad(ym.m + 1)}-${pad(d)}`;

  const label = (k: string) => { const iso = berlinToIso(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)), 12, 0)!; return `${formatDayLong(iso)}${k === today ? ` · ${tr('Heute')}` : ''}`; };
  // Liste: alle Tage des Monats mit Terminen oder einem besonderen Tag (ohne Montag/Donnerstag und Freitag, die jede Woche kommen).
  const listDays = Array.from(new Set([...byDay.keys(), ...[...special.entries()].filter(([, ds]) => ds.some(isMajor)).map(([k]) => k)])).sort();

  return (
    <Screen header={<PageTitle title="Kalender" right={<View style={{ width: 168 }}><Segmented<CalView> label="Ansicht" value={view} onChange={setView} options={[{ value: 'month', label: tr('Monat') }, { value: 'list', label: tr('Liste') }]} /></View>} />}
      onRefresh={events.refresh} refreshing={events.refreshing}>
      {categories.length > 2 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {categories.map((c) => <Chip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />)}
        </ScrollView>
      ) : null}
      {!profile ? <Notice text="Hier stehen die öffentlichen Termine. Termine für aktive Mitglieder siehst du nach der Anmeldung." /> : null}

      <Card style={{ paddingHorizontal: 12, paddingTop: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Vorheriger Monat')} onPress={() => shiftMonth(-1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon name={isRtl() ? 'chevron' : 'back'} size={20} color={colors.text} /></Pressable>
          <View style={{ alignItems: 'center', flex: 1 }}>
            <Text v="h2" accessibilityRole="header" style={{ fontWeight: '700', textAlign: 'center' }}>{monthName(ym.m)} {ym.y}</Text>
            <Text v="caption" color={colors.muted} style={{ textAlign: 'center' }}>{hijriMonthSpan(ym.y, ym.m + 1, count)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Nächster Monat')} onPress={() => shiftMonth(1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon name={isRtl() ? 'back' : 'chevron'} size={20} color={colors.text} /></Pressable>
        </View>
        {view === 'month' ? (
          <>
            <View style={{ flexDirection: 'row' }}>{WD.map((d) => <Text key={d} v="caption" color={colors.muted} style={{ flex: 1, textAlign: 'center', fontWeight: '600', paddingBottom: 6 }}>{tr(d)}</Text>)}</View>
            {Array.from({ length: cells.length / 7 }, (_, row) => (
              <View key={row} style={{ flexDirection: 'row', marginBottom: 2 }}>
                {cells.slice(row * 7, row * 7 + 7).map((d, i) => {
                  if (d === null) return <View key={i} style={{ flex: 1, height: 48 }} />;
                  const k = keyFor(d), sel = k === selected, isToday = k === today;
                  const evs = byDay.get(k) ?? [];
                  const major = (special.get(k) ?? []).some(isMajor);
                  const pub = evs.some((e) => e.visibility !== 'members'), mem = evs.some((e) => e.visibility === 'members');
                  const ink = sel ? colors.onFill : null;
                  return (
                    <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: sel }} accessibilityLabel={`${tr('{0}. {1}, {2} Termine', d, monthName(ym.m), evs.length)}${major ? `, ${tr('besonderer Tag')}` : ''}`}
                      onPress={() => setSelected(k)} style={{ flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: radius.md, backgroundColor: sel ? colors.fill : 'transparent', borderWidth: isToday && !sel ? 1.5 : 0, borderColor: colors.tintBorder }}>
                      <Text style={{ fontSize: 16, fontWeight: sel || isToday ? '700' : '400', fontVariant: ['tabular-nums'] }} color={sel ? colors.onFill : colors.text}>{d}</Text>
                      <View style={{ flexDirection: 'row', gap: 3, height: 6, alignItems: 'center' }}>
                        {pub ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ink ?? colors.brand }} /> : null}
                        {mem ? <View style={{ width: 6, height: 6, borderRadius: 3, borderWidth: 1.5, borderColor: ink ?? colors.gold }} /> : null}
                        {major ? <View style={{ width: 10, height: 2, borderRadius: 1, backgroundColor: ink ?? colors.gold }} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', paddingTop: 8, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.divider }}>
              <Legend shape="dot" color={colors.brand} label="Öffentlich" />
              <Legend shape="ring" color={colors.gold} label="Nur Mitglieder" />
              <Legend shape="dash" color={colors.gold} label="Besonderer Tag" />
            </View>
          </>
        ) : null}
      </Card>

      {events.loading && !events.data ? <Loading /> : null}
      {events.error && !events.data ? <ErrorState message={events.error} onRetry={events.reload} /> : null}
      {view === 'month' ? (
        <DaySection title={label(selected)} hijri={hijriText(Number(selected.slice(0, 4)), Number(selected.slice(5, 7)), Number(selected.slice(8, 10)))} specials={daySpecial} events={dayEvents} onVerse={setVerse}
          empty={events.data && dayEvents.length === 0 && daySpecial.length === 0 ? 'An diesem Tag ist nichts geplant.' : null} />
      ) : events.data && listDays.length === 0 ? <Empty title="In diesem Monat ist nichts geplant." /> : listDays.map((k) => (
        <DaySection key={k} title={label(k)} specials={(special.get(k) ?? []).filter(isMajor)} events={byDay.get(k) ?? []} onVerse={setVerse} empty={null} />
      ))}
      <VerseSheet verseKey={verse} onClose={() => setVerse(null)} />
    </Screen>
  );
}

/** Ein Tag: Überschrift, besondere Tage als beige Zeile, Termine mit Uhrzeit-Spalte in einer Karte. */
function DaySection({ title, hijri, specials, events, onVerse, empty }: { title: string; hijri?: string; specials: Day[]; events: Post[]; onVerse: (v: string) => void; empty: string | null }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ marginHorizontal: 4 }}>
        <Text v="label" color={colors.muted} accessibilityRole="header">{title}</Text>
        {hijri ? <Text v="caption" color={colors.muted}>{hijri}</Text> : null}
      </View>
      {specials.map((d) => (
        <View key={`${d.date}-${d.id}`} style={{ backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.tintBorder, borderRadius: radius.lg, padding: 14, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name={KIND_ICON[d.kind]} size={20} color={colors.tintInk} />
            <Text v="bodyLg" style={{ fontWeight: '600', flex: 1 }}>{d.title}</Text>
          </View>
          <Text v="small" color={colors.textSoft}>{d.hint}</Text>
          {d.verse ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${tr('Vers zum Tag')}: ${verseSource(d.verse)}. ${tr('Antippen für die Übersetzung')}`} onPress={() => onVerse(d.verse!)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text v="small" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr('Vers zum Tag')}: {verseSource(d.verse)} ›</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      {empty ? <Empty title={empty} /> : null}
      {events.length ? (
        <Group>
          {events.map((e, i) => (
            <View key={e.id} style={{ flexDirection: 'row', gap: 14, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.divider }}>
              <View style={{ width: 56, borderEndWidth: 2, borderEndColor: colors.tintBorder, paddingEnd: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatTime(e.startsAt!)}</Text>
                {e.endsAt ? <Text v="caption" color={colors.muted} style={{ fontVariant: ['tabular-nums'] }}>{formatTime(e.endsAt)}</Text> : null}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text v="bodyLg" style={{ fontWeight: '600' }}>{e.title}</Text>
                {e.place ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="pin" size={14} color={colors.muted} /><Text v="small" color={colors.muted} style={{ flexShrink: 1 }}>{e.place}</Text></View> : null}
                {e.body ? <Text v="small" color={colors.textSoft}>{e.body}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                  {e.category ? <Badge label={e.category} tone="tint" /> : null}
                  {e.visibility === 'members' ? <Badge label="Nur Mitglieder" icon="lock" tone="muted" /> : null}
                </View>
              </View>
            </View>
          ))}
        </Group>
      ) : null}
    </View>
  );
}

function Legend({ color, label, shape }: { color: string; label: string; shape: 'dot' | 'ring' | 'dash' }) {
  const { colors } = useTheme();
  const mark = shape === 'dot' ? { width: 8, height: 8, borderRadius: 4, backgroundColor: color } : shape === 'ring' ? { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: color } : { width: 12, height: 2, borderRadius: 1, backgroundColor: color };
  return (<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 }}><View style={mark} /><Text v="caption" color={colors.muted}>{label}</Text></View>);
}
