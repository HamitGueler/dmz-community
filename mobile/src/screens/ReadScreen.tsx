import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { PageTitle, Screen, SubHeader } from '../components/Screen';
import { Chip, Empty, ErrorState, Field, Select, Text } from '../components/ui';
import { Icon } from '../components/Icon';
import { QuranHistory } from '../components/QuranHistory';
import { ReadingSettingsButton } from '../components/ReadingSettings';
import { useQuranSettings } from '../data/quranSettings';
import { DUA_CATEGORIES, DuaCategory, DUAS, duasIn, segmentArabic } from '../domain/duas';
import { SURAHS, parseRef, quranCredits, surahName } from '../domain/quran';
import { JUZ_START, juzOf, pageOf, versesOnPage } from '../domain/quranPages';
import { MushafScreen } from './MushafScreen';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

type Section = 'quran' | 'dua';
type QuranBy = 'surah' | 'juz' | 'history';

/**
 * Zuletzt gewählter Bereich, Koran-Liste und Thema der Bittgebete. Der Reiter Lesen wird beim Öffnen einer Sure oder eines Gebets
 * abgebaut; beim Zurückkehren steht man so wieder dort, wo man war (z. B. in den Bittgebeten statt in der Koran-Liste).
 */
const remembered: { section: Section; by: QuranBy; cat: DuaCategory } = { section: 'quran', by: 'surah', cat: 'bekannt' };

/** Lesen: Koran als Mushaf, Bittgebete aus dem Koran (README, Abschnitt 14). */
export function ReadScreen() {
  const [section, setSectionState] = useState<Section>(remembered.section);
  const setSection = (s: Section) => { remembered.section = s; setSectionState(s); };
  return (
    <Screen header={<PageTitle title={tr('Lesen')} subtitle={tr('Koran und Bittgebete')} right={<ReadingSettingsButton tone="card" />} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {([['quran', 'Koran'], ['dua', 'Bittgebete']] as [Section, string][]).map(([id, label]) => (
          <Chip key={id} label={tr(label)} active={section === id} onPress={() => setSection(id)} />
        ))}
      </View>
      {section === 'quran' ? <QuranList /> : <Duas />}
    </Screen>
  );
}

function QuranList() {
  const { colors } = useTheme();
  const nav = useNav();
  const { lastPage } = useQuranSettings();
  const [q, setQ] = useState('');
  const [by, setByState] = useState<QuranBy>(remembered.by);
  const setBy = (b: QuranBy) => { remembered.by = b; setByState(b); };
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
          <Text v="caption" color={colors.onHeaderSoft}>{tr('Seite {0} · {1} · Juz {2}', lastPage, surahName(last.surah), juzOf(last.surah, last.ayah))}</Text>
        </View>
        <Icon name="chevron" size={18} color={colors.accent} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={tr('Sure')} active={by === 'surah'} onPress={() => setBy('surah')} />
        <Chip label={tr('Juz')} active={by === 'juz'} onPress={() => setBy('juz')} />
        <Chip label={tr('Verlauf')} active={by === 'history'} onPress={() => setBy('history')} />
      </View>
      {by === 'history' ? <QuranHistory onOpen={(page) => nav.push({ name: 'surah', n: versesOnPage(page)[0].surah, page })} /> : by === 'juz' ? JUZ_START.map((k, i) => {
        const r = parseRef(k)!; const p = pageOf(r.surah, r.ayah);
        return (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={tr('Juz {0}, ab Seite {1}', i + 1, p)} onPress={() => nav.push({ name: 'surah', n: r.surah, page: p })} style={row}>
            <Text color={colors.muted} style={{ width: 32 }}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>Juz {i + 1}</Text>
              <Text v="caption" color={colors.muted}>{tr('ab {0} {1} · Seite {2}', surahName(r.surah), k, p)}</Text>
            </View>
            <Icon name="chevron" size={18} color={colors.muted} />
          </Pressable>
        );
      }) : (
        <>
          <Field label="Sure suchen" value={q} onChangeText={setQ} placeholder="z. B. Yasin oder 36" />
          {list.length === 0 ? <Empty title="Keine Sure gefunden" hint="Bitte die Schreibweise prüfen, zum Beispiel „Fatihah“." /> : null}
          {list.map((s) => (
            <Pressable key={s.n} accessibilityRole="button" accessibilityLabel={tr('Sure {0}, {1}, {2} Verse, Seite {3}', s.n, s.tr, s.v.length, pageOf(s.n, 1))} onPress={() => nav.push({ name: 'surah', n: s.n })} style={row}>
              <Text color={colors.muted} style={{ width: 32 }}>{s.n}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{s.tr}</Text>
                <Text v="caption" color={colors.muted}>{tr('{0} Verse · {1} · Seite {2}', s.v.length, tr(s.t === 'meccan' ? 'mekkanisch' : 'medinensisch'), pageOf(s.n, 1))}</Text>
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

/**
 * Bittgebete aus dem Koran nach Themen (Bekannteste, Umrah, Familie, Rizq …); Antippen öffnet das Gebet (screens/DuaScreen.tsx).
 * Schrift und Übersetzung folgen den Leseeinstellungen („Aa“).
 */
function Duas() {
  const { colors } = useTheme();
  const nav = useNav();
  const [cat, setCatState] = useState<DuaCategory>(remembered.cat);
  const setCat = (c: DuaCategory) => { remembered.cat = c; setCatState(c); };
  const list = useMemo(() => duasIn(cat), [cat]);
  const row = { minHeight: 64, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 8 };
  return (
    <View style={{ gap: 10 }}>
      <Text v="small" color={colors.muted}>{tr('{0} Bittgebete aus dem Koran, jeweils nur der Wortlaut der Bitte.', DUAS.length)}</Text>
      <Select label={tr('Thema')} value={cat} onChange={setCat}
        options={DUA_CATEGORIES.map((c) => ({ value: c.id, label: `${tr(c.label)} (${duasIn(c.id).length})` }))} />
      {list.length === 0 ? <Empty title={tr('Keine Bittgebete in diesem Thema.')} /> : null}
      {list.map((d, i) => {
        const r = parseRef(d.segments[0].ref)!; const last = parseRef(d.segments[d.segments.length - 1].ref)!;
        const source = r.ayah === last.ayah ? tr('Sure {0}, Vers {1}', r.surah, r.ayah) : tr('Sure {0}, Verse {1}–{2}', r.surah, r.ayah, last.ayah);
        const start = segmentArabic(d.segments[0]).split(' ').slice(0, 3).join(' ');
        return (
          <Pressable key={d.id} accessibilityRole="button" accessibilityLabel={`${tr(d.title)}, ${source}`} onPress={() => nav.push({ name: 'dua', id: d.id, cat })} style={row}>
            <Text color={colors.muted} style={{ width: 28 }}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>{tr(d.title)}</Text>
              <Text v="caption" color={colors.muted}>{source}</Text>
            </View>
            <Text arabic numberOfLines={2} style={{ fontSize: 18, lineHeight: 30, maxWidth: '38%', textAlign: 'right' }}>{start}</Text>
          </Pressable>
        );
      })}
      <Text v="caption" color={colors.muted}>{quranCredits}</Text>
    </View>
  );
}
