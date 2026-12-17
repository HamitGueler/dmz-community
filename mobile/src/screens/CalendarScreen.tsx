import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../auth/session';
import { Screen, PageTitle } from '../components/Screen';
import { Badge, Card, Chip, Empty, ErrorState, Loading, Notice, Text } from '../components/ui';
import { useLoad } from '../data/useLoad';
import { berlinParts, berlinToIso, daysInMonth, dayKey, firstWeekdayMonday0, formatDayLong, formatTime, monthName, todayKey } from '../domain/time';
import { hijriText } from '../domain/hijri';
import { Day, specialDaysBetween } from '../domain/specialDays';
import { Post } from '../domain/types';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';
import { VerseSheet, verseSource } from '../components/VerseSheet';

const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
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
  const selectedIso = berlinToIso(Number(selected.slice(0, 4)), Number(selected.slice(5, 7)) - 1, Number(selected.slice(8, 10)), 12, 0)!;

  return (
    <Screen header={<PageTitle title="Kalender" />} onRefresh={events.refresh} refreshing={events.refreshing}>
      {categories.length > 2 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {categories.map((c) => <Chip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />)}
        </ScrollView>
      ) : null}
      {!profile ? <Notice text="Hier stehen die öffentlichen Termine. Termine für aktive Mitglieder siehst du nach der Anmeldung." /> : null}

      <Card style={{ paddingHorizontal: 12, paddingTop: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Vorheriger Monat')} onPress={() => shiftMonth(-1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 24 }} color={colors.brand}>‹</Text></Pressable>
          <Text v="h2" accessibilityRole="header" style={{ fontWeight: '700' }}>{monthName(ym.m)} {ym.y}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Nächster Monat')} onPress={() => shiftMonth(1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 24 }} color={colors.brand}>›</Text></Pressable>
        </View>
        <View style={{ flexDirection: 'row' }}>{WD.map((d) => <Text key={d} v="caption" color={colors.muted} style={{ flex: 1, textAlign: 'center', fontWeight: '600', paddingBottom: 6 }}>{d}</Text>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <View key={row} style={{ flexDirection: 'row', marginBottom: 4 }}>
            {cells.slice(row * 7, row * 7 + 7).map((d, i) => {
              if (d === null) return <View key={i} style={{ flex: 1, height: 48 }} />;
              const k = keyFor(d), sel = k === selected, isToday = k === today;
              const evs = byDay.get(k) ?? [];
              return (
                <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: sel }} accessibilityLabel={`${tr('{0}. {1}, {2} Termine', d, monthName(ym.m), evs.length)}${(special.get(k) ?? []).some(isMajor) ? `, ${tr('besonderer Tag')}` : ''}`}
                  onPress={() => setSelected(k)} style={{ flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: radius.md, backgroundColor: sel ? colors.fill : 'transparent', borderWidth: isToday && !sel ? 2 : 0, borderColor: colors.gold }}>
                  <Text style={{ fontSize: 15, fontWeight: sel || isToday ? '700' : '400', fontVariant: ['tabular-nums'] }} color={sel ? colors.onFill : isToday ? colors.brand : colors.text}>{d}</Text>
                  <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                    {(special.get(k) ?? []).some(isMajor) ? <View style={{ width: 5, height: 5, borderRadius: 1, transform: [{ rotate: '45deg' }], backgroundColor: sel ? colors.onFill : colors.success }} /> : null}
                    {evs.slice(0, 3).map((e, j) => <View key={j} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: sel ? colors.onFill : e.visibility === 'members' ? colors.gold : colors.brand }} />)}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'center', paddingTop: 6 }}>
          <Legend color={colors.brand} label="Öffentlich" />
          <Legend color={colors.gold} label="Nur Mitglieder" />
          <Legend color={colors.success} label="Besonderer Tag" />
        </View>
      </Card>

      <Text v="h3" style={{ marginHorizontal: 4, marginTop: 4 }} accessibilityRole="header">{formatDayLong(selectedIso)}{selected === today ? ` · ${tr('Heute')}` : ''}</Text>
      <Text v="small" color={colors.muted} style={{ marginHorizontal: 4, marginTop: -8 }}>{hijriText(Number(selected.slice(0, 4)), Number(selected.slice(5, 7)), Number(selected.slice(8, 10)))}</Text>
      {daySpecial.map((d) => (
        <Card key={`${d.date}-${d.id}`} tone="muted" style={{ gap: 4, padding: 14 }}>
          <Text v="bodyLg" style={{ fontWeight: '600' }}>{d.title}</Text>
          <Text v="small" color={colors.textSoft}>{d.hint}</Text>
          {d.verse ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${tr('Vers zum Tag')}: ${verseSource(d.verse)}. ${tr('Antippen für die Übersetzung')}`} onPress={() => setVerse(d.verse)} style={{ minHeight: 48, justifyContent: 'center' }}>
              <Text v="caption" color={colors.brand} style={{ fontWeight: '600' }}>{tr('Vers zum Tag')}: {verseSource(d.verse)} ›</Text>
            </Pressable>
          ) : null}
        </Card>
      ))}
      {events.loading && !events.data ? <Loading /> : null}
      {events.error && !events.data ? <ErrorState message={events.error} onRetry={events.reload} /> : null}
      {events.data && dayEvents.length === 0 && daySpecial.length === 0 ? <Empty title="An diesem Tag ist nichts geplant." /> : null}
      {dayEvents.map((e) => (
        <Card key={e.id} style={{ flexDirection: 'row', gap: 14, padding: 14 }}>
          <View style={{ width: 56 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatTime(e.startsAt!)}</Text>
            {e.endsAt ? <Text v="caption" color={colors.muted}>{tr('bis {0} Uhr', formatTime(e.endsAt))}</Text> : null}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text v="bodyLg" style={{ fontWeight: '600' }}>{e.title}</Text>
            {e.place ? <Text v="small" color={colors.muted}>{e.place}</Text> : null}
            {e.body ? <Text v="small" color={colors.textSoft}>{e.body}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
              {e.category ? <Badge label={e.category} tone={e.visibility === 'members' ? 'tint' : 'muted'} /> : null}
              {e.visibility === 'members' ? <Badge label="Nur Mitglieder" icon="lock" /> : null}
            </View>
          </View>
        </Card>
      ))}
      <VerseSheet verseKey={verse} onClose={() => setVerse(null)} />
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const { colors } = useTheme();
  return (<View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} /><Text v="caption" color={colors.muted}>{label}</Text></View>);
}
