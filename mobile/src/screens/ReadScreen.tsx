import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { PageTitle, Screen, SubHeader } from '../components/Screen';
import { Button, Card, Chip, Empty, ErrorState, Field, Loading, Notice, SectionTitle, Select, Switch, Text } from '../components/ui';
import { syncSpecialDayAlerts } from '../data/specialDayAlerts';
import { alertsSupported } from '../data/prayerAlerts';
import { useSettings } from '../data/settings';
import { Icon } from '../components/Icon';
import { useQuranFonts } from '../components/quranFonts';
import { verseTranslations } from '../data/quranApi';
import { updateQuranSettings, useQuranSettings } from '../data/quranSettings';
import { cutTranslation, duaSource, DUAS, segmentArabic } from '../domain/duas';
import { SURAHS, parseRef, quranCredits, surahName, verseText } from '../domain/quran';
import { arabicDigits, JUZ_START, juzOf, pageOf, versesOnPage } from '../domain/quranPages';
import { fontFamily, translationInfo, TRANSLATIONS } from '../domain/quranSettings';
import { MushafScreen } from './MushafScreen';
import { dayKey, formatDate } from '../domain/time';
import { SpecialDay } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

type Section = 'quran' | 'dua' | 'days';
const marker = (n: number) => `\u00A0﴿${arabicDigits(n)}﴾`;

/** Lesen: Koran als Mushaf, Bittgebete aus dem Koran und besondere Tage (README, Abschnitt 14). */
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
  const { lastPage } = useQuranSettings();
  const [q, setQ] = useState('');
  const [by, setBy] = useState<'surah' | 'juz'>('surah');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? SURAHS.filter((s) => s.tr.toLowerCase().includes(t) || String(s.n) === t || s.ar.includes(t)) : SURAHS;
  }, [q]);
  const last = versesOnPage(lastPage)[0];
  const row = { minHeight: 56, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 };
  return (
    <View style={{ gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Weiterlesen auf Seite {0}, {1}', lastPage, surahName(last.surah))} onPress={() => nav.push({ name: 'surah', n: last.surah, page: lastPage })}
        style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.fill, borderRadius: 16, paddingHorizontal: 16 }}>
        <Icon name="book" size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '600' }} color={colors.onFill}>{lastPage > 1 ? 'Weiterlesen' : 'Mushaf öffnen'}</Text>
          <Text v="caption" color={colors.onHeaderSoft}>Seite {lastPage} · {surahName(last.surah)} · Juz {juzOf(last.surah, last.ayah)}</Text>
        </View>
        <Icon name="chevron" size={18} color={colors.accent} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Suren" active={by === 'surah'} onPress={() => setBy('surah')} />
        <Chip label="Juz" active={by === 'juz'} onPress={() => setBy('juz')} />
      </View>
      {by === 'juz' ? JUZ_START.map((k, i) => {
        const r = parseRef(k)!; const p = pageOf(r.surah, r.ayah);
        return (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={`Juz ${i + 1}, ab Seite ${p}`} onPress={() => nav.push({ name: 'surah', n: r.surah, page: p })} style={row}>
            <Text color={colors.muted} style={{ width: 32 }}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>Juz {i + 1}</Text>
              <Text v="caption" color={colors.muted}>ab {surahName(r.surah)} {k} · Seite {p}</Text>
            </View>
            <Icon name="chevron" size={18} color={colors.muted} />
          </Pressable>
        );
      }) : (
        <>
          <Field label="Sure suchen" value={q} onChangeText={setQ} placeholder="Name oder Nummer, zum Beispiel Yasin oder 36" />
          {list.length === 0 ? <Empty title="Keine Sure gefunden" hint="Bitte die Schreibweise prüfen, zum Beispiel „Fatihah“." /> : null}
          {list.map((s) => (
            <Pressable key={s.n} accessibilityRole="button" accessibilityLabel={`Sure ${s.n}, ${s.tr}, ${s.v.length} Verse, Seite ${pageOf(s.n, 1)}`} onPress={() => nav.push({ name: 'surah', n: s.n })} style={row}>
              <Text color={colors.muted} style={{ width: 32 }}>{s.n}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{s.tr}</Text>
                <Text v="caption" color={colors.muted}>{s.v.length} Verse · {s.t === 'meccan' ? 'mekkanisch' : 'medinensisch'} · Seite {pageOf(s.n, 1)}</Text>
              </View>
              <Text arabic style={{ fontSize: 22 }}>{s.ar}</Text>
            </Pressable>
          ))}
        </>
      )}
      <Text v="caption" color={colors.muted}>{quranCredits} Übersetzungen und Rezitationen: Quran.com.</Text>
    </View>
  );
}

/** Eine Sure öffnen: Mushaf ab der Seite, auf der sie beginnt (oder der übergebenen Seite). */
export function SurahScreen({ n, page }: { n: number; page?: number }) {
  const nav = useNav();
  if (!SURAHS[n - 1]) return <Screen header={<SubHeader title="Sure" onBack={nav.pop} />}><ErrorState message="Diese Sure gibt es nicht." onRetry={nav.pop} /></Screen>;
  return <MushafScreen page={page ?? pageOf(n, 1)} />;
}

/** Bittgebete aus dem Koran: nur der Wortlaut der Bitte, mit Übersetzung direkt darunter und Quelle. */
function Duas() {
  const { colors } = useTheme();
  const settings = useQuranSettings();
  const fontsState = useQuranFonts();
  const info = translationInfo(settings.translation);
  const lang = info.lang || 'de';
  const translationId = settings.translation === '0' ? '27' : settings.translation;
  const keys = useMemo(() => Array.from(new Set(DUAS.flatMap((d) => d.segments.map((s) => s.ref)))), []);
  const [data, setData] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setData(null); setError(null);
    verseTranslations(keys, translationId).then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) setError(e instanceof Error ? e.message : 'Übersetzung nicht geladen.'); });
    return () => { alive = false; };
  }, [keys, translationId, tick]);
  const family = fontFamily(settings.font);
  const size = Math.max(24, settings.size - 4);
  const usedInfo = translationInfo(translationId);
  return (
    <View style={{ gap: 12 }}>
      <Notice icon="book" text="Bittgebete, die im Koran stehen. Gezeigt wird nur der Wortlaut der Bitte, vom ersten bis zum letzten Wort, mit Sure und Vers. Schrift und Übersetzung folgen den Leseeinstellungen im Mushaf („Aa“)." />
      <Select label="Übersetzung" value={translationId} onChange={(translation) => updateQuranSettings({ translation })}
        options={TRANSLATIONS.filter((t) => t.value !== '0').map((t) => ({ value: t.value, label: t.label }))} />
      {error ? <ErrorState message={`${error} Der arabische Text ist trotzdem da.`} onRetry={() => setTick((t) => t + 1)} /> : null}
      {DUAS.map((d) => {
        let prevRaw = '';
        const parts: { text: string; exact: boolean }[] = [];
        if (data) for (const s of d.segments) {
          const raw = data[s.ref] ?? '';
          if (!raw || raw === prevRaw) continue; // manche Übersetzungen fassen mehrere Verse in einem Text zusammen
          prevRaw = raw;
          parts.push(cutTranslation(raw, usedInfo.lang || lang, (s.from ?? 1) > 1, d.end?.[usedInfo.lang || lang]));
        }
        return (
          <Card key={d.id} style={{ gap: 10 }}>
            <Text v="h3">{d.title}</Text>
            {fontsState.ready ? (
              <Text style={{ fontFamily: family, fontSize: size, lineHeight: Math.round(size * 1.9), textAlign: 'right', writingDirection: 'rtl' }}>
                {d.segments.map((s, i) => `${segmentArabic(s)}${marker(Number(s.ref.split(':')[1]))}${i < d.segments.length - 1 ? ' ' : ''}`).join('')}
              </Text>
            ) : <Loading />}
            <Text v="small" color={colors.muted} style={{ fontStyle: 'italic' }}>{d.translit}</Text>
            {data ? (
              <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 }}>
                <Text v="bodyLg">{parts.map((p) => p.text).join(' ')}</Text>
                {parts.some((p) => !p.exact) ? <Text v="caption" color={colors.muted}>Hinweis: Hier steht die Übersetzung des ganzen Verses.</Text> : null}
              </View>
            ) : !error ? <Loading /> : null}
            <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>Quelle: {duaSource(d)}</Text>
          </Card>
        );
      })}
      <Text v="caption" color={colors.muted}>Arabischer Text: {quranCredits} Übersetzung: {usedInfo.credit}, über Quran.com.</Text>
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
      {loadedWindows > 0 ? <Button label={tr('Weitere Tage anzeigen (bis {0})', horizon)} kind="outline" busy={busy} onPress={() => setWindows((w) => w + 1)} /> : null}
      <Text v="caption" color={colors.muted}>Die Daten folgen dem Umm-al-Qura-Kalender. Beginn von Ramadan und Festen kann je nach Mondsichtung um einen Tag abweichen; maßgeblich ist die Ankündigung der Gemeinde.</Text>
    </View>
  );
}
