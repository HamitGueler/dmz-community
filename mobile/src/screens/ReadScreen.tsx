import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { PageTitle, Screen, SubHeader } from '../components/Screen';
import { Button, Card, Chip, Empty, ErrorState, Field, Loading, Notice, SectionTitle, Switch, Text } from '../components/ui';
import { syncSpecialDayAlerts } from '../data/specialDayAlerts';
import { alertsSupported } from '../data/prayerAlerts';
import { useSettings } from '../data/settings';
import { QURAN_DUAS, SURAHS, quranComUrl, quranCredits, surahName, verseText } from '../domain/quran';
import { dayKey, formatDate } from '../domain/time';
import { SpecialDay } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';

type Section = 'quran' | 'dua' | 'days';
const BISMILLAH = SURAHS[0].v[0];

async function open(url: string, toast: { notify: (m: string) => void }) {
  try { await Linking.openURL(url); } catch { toast.notify('Der Link ließ sich nicht öffnen.'); }
}

/** Lesen: Koran (arabisch), Bittgebete aus dem Koran, Hadith-Quellen und besondere Tage (README, Abschnitt 14). */
export function ReadScreen() {
  const [section, setSection] = useState<Section>('quran');
  return (
    <Screen header={<PageTitle title="Lesen" subtitle="Koran, Bittgebete und besondere Tage" />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {([['quran', 'Koran'], ['dua', 'Bittgebete'], ['days', 'Besondere Tage']] as [Section, string][]).map(([id, label]) => (
          <Chip key={id} label={label} active={section === id} onPress={() => setSection(id)} />
        ))}
      </View>
      {section === 'quran' ? <QuranList /> : section === 'dua' ? <Duas /> : <Days />}
    </Screen>
  );
}

function QuranList() {
  const { colors } = useTheme();
  const nav = useNav();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? SURAHS.filter((s) => s.tr.toLowerCase().includes(t) || String(s.n) === t || s.ar.includes(t)) : SURAHS;
  }, [q]);
  return (
    <View style={{ gap: 10 }}>
      <Field label="Sure suchen" value={q} onChangeText={setQ} placeholder="Name oder Nummer, zum Beispiel Yasin oder 36" />
      {list.length === 0 ? <Empty title="Keine Sure gefunden" hint="Bitte die Schreibweise prüfen, zum Beispiel „Fatihah“." /> : null}
      {list.map((s) => (
        <Pressable key={s.n} accessibilityRole="button" accessibilityLabel={`Sure ${s.n}, ${s.tr}, ${s.v.length} Verse`} onPress={() => nav.push({ name: 'surah', n: s.n })}
          style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 }}>
          <Text color={colors.muted} style={{ width: 32 }}>{s.n}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600' }}>{s.tr}</Text>
            <Text v="caption" color={colors.muted}>{s.v.length} Verse · {s.t === 'meccan' ? 'mekkanisch' : 'medinensisch'}</Text>
          </View>
          <Text arabic style={{ fontSize: 22 }}>{s.ar}</Text>
        </Pressable>
      ))}
      <Text v="caption" color={colors.muted}>{quranCredits}</Text>
    </View>
  );
}

/** Eine Sure lesen; die Übersetzung gibt es über den Link auf quran.com. */
export function SurahScreen({ n }: { n: number }) {
  const { colors } = useTheme();
  const nav = useNav();
  const toast = useToast();
  const s = SURAHS[n - 1];
  if (!s) return <Screen header={<SubHeader title="Sure" onBack={nav.pop} />}><ErrorState message="Diese Sure gibt es nicht." onRetry={nav.pop} /></Screen>;
  return (
    <Screen header={<SubHeader title={`${s.n}. ${s.tr}`} onBack={nav.pop} />}>
      <Button label="Mit Übersetzung auf quran.com lesen" kind="outline" onPress={() => void open(quranComUrl(s.n), toast)} />
      {s.n !== 1 && s.n !== 9 ? <Text arabic style={{ fontSize: 26, lineHeight: 46, textAlign: 'center' }}>{BISMILLAH}</Text> : null}
      <Card style={{ gap: 4 }}>
        {s.v.map((v, i) => (
          <Pressable key={i} accessibilityLabel={`Vers ${i + 1}: ${v}`} onLongPress={() => void open(quranComUrl(s.n, i + 1), toast)}
            style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.divider }}>
            <Text arabic style={{ fontSize: 26, lineHeight: 48, textAlign: 'right', writingDirection: 'rtl' }}>{v} <Text arabic color={colors.muted} style={{ fontSize: 18 }}>﴿{i + 1}﴾</Text></Text>
          </Pressable>
        ))}
      </Card>
      <Text v="caption" color={colors.muted}>Langes Drücken auf einen Vers öffnet ihn mit Übersetzung auf quran.com. {quranCredits}</Text>
    </Screen>
  );
}

function Duas() {
  const { colors } = useTheme();
  const toast = useToast();
  return (
    <View style={{ gap: 12 }}>
      <Notice icon="book" text="Diese Bittgebete stehen im Koran selbst. Der Text kommt unverändert aus dem Koran-Datensatz, mit Suren- und Versnummer." />
      {QURAN_DUAS.map((d) => (
        <Card key={d.title} style={{ gap: 8 }}>
          <Text v="h3">{d.title}</Text>
          {d.refs.map((r) => <Text key={r} arabic style={{ fontSize: 24, lineHeight: 44, textAlign: 'right', writingDirection: 'rtl' }}>{verseText(r)}</Text>)}
          <Text v="caption" color={colors.muted}>{d.hint}</Text>
          <Text v="caption" color={colors.muted}>Koran {d.refs[0]}{d.refs.length > 1 ? `–${d.refs[d.refs.length - 1].split(':')[1]}` : ''} ({surahName(Number(d.refs[0].split(':')[0]))})</Text>
          <Button label="Mit Übersetzung ansehen" kind="outline" onPress={() => { const [a, b] = d.refs[0].split(':').map(Number); void open(quranComUrl(a, b), toast); }} />
        </Card>
      ))}
    </View>
  );
}

const KIND_LABEL: Record<SpecialDay['kind'], string> = { fasten: 'Fasten', fest: 'Fest', nacht: 'Besondere Nacht', info: 'Hinweis' };

function Days() {
  const { colors } = useTheme();
  const { api } = useSession();
  const toast = useToast();
  const { settings, update } = useSettings();
  const [windows, setWindows] = useState(1); // jedes Fenster umfasst 90 Tage; „Weitere anzeigen“ hängt das nächste an
  const start = useMemo(() => Date.now(), []);
  const [list, setList] = useState<SpecialDay[]>([]);
  const [loadedWindows, setLoadedWindows] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const key = (offsetDays: number) => dayKey(new Date(start + offsetDays * 24 * 3600_000).toISOString());
  useEffect(() => {
    let alive = true;
    if (windows === loadedWindows) return;
    setBusy(true);
    const w = windows - 1;
    api.specialDays(key(w * 90 + (w ? 1 : 0)), key(w * 90 + 90))
      .then((d) => { if (alive) { setList((old) => [...old, ...d]); setLoadedWindows(windows); setError(null); } })
      .catch((e) => { if (alive) { setError(e instanceof Error ? e.message : 'Unbekannter Fehler.'); } })
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windows, tick, api]);
  const horizon = formatDate(`${key(windows * 90)}T12:00:00Z`);
  const toggle = async (on: boolean) => {
    const next = { ...settings, specialDayAlerts: on };
    update(() => next);
    try {
      const r = await syncSpecialDayAlerts(api, next, true);
      if (r === 'denied') toast.notify('Benachrichtigungen sind für die App ausgeschaltet. Bitte in den Handy-Einstellungen erlauben.');
    } catch { toast.notify('Die Erinnerungen konnten nicht eingeplant werden.'); }
  };
  return (
    <View style={{ gap: 12 }}>
      {alertsSupported ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}><Text style={{ fontWeight: '600' }}>Erinnerungen</Text><Text v="caption" color={colors.muted}>Fastentage am Vorabend, Feste und besondere Nächte morgens.</Text></View>
          <Switch value={settings.specialDayAlerts} onChange={(v) => void toggle(v)} label="Erinnerungen an besondere Tage" />
        </Card>
      ) : null}
      <SectionTitle>Kommende Tage</SectionTitle>
      {busy && list.length === 0 ? <Loading /> : null}
      {error ? <ErrorState message={error} onRetry={() => setTick((t) => t + 1)} /> : null}
      {!busy && !error && list.length === 0 ? <Empty title="Keine besonderen Tage" /> : null}
      {list.map((d) => (
        <Card key={`${d.date}-${d.id}`} style={{ gap: 6 }}>
          <Text v="caption" color={colors.muted}>{formatDate(`${d.date}T12:00:00Z`)} · {KIND_LABEL[d.kind]}</Text>
          <Text v="h3">{d.title}</Text>
          <Text v="small" color={colors.textSoft}>{d.hint}</Text>
          {d.verse && verseText(d.verse) ? (
            <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 }}>
              <Text arabic style={{ fontSize: 22, lineHeight: 40, textAlign: 'right', writingDirection: 'rtl' }}>{verseText(d.verse)}</Text>
              <Text v="caption" color={colors.muted}>Empfohlener Vers: Koran {d.verse}</Text>
            </View>
          ) : null}
        </Card>
      ))}
      {loadedWindows > 0 ? <Button label={`Weitere Tage anzeigen (bis ${horizon})`} kind="outline" busy={busy} onPress={() => setWindows((w) => w + 1)} /> : null}
      <Text v="caption" color={colors.muted}>Die Daten folgen dem Umm-al-Qura-Kalender. Beginn von Ramadan und Festen kann je nach Mondsichtung um einen Tag abweichen; maßgeblich ist die Ankündigung der Gemeinde.</Text>
    </View>
  );
}
