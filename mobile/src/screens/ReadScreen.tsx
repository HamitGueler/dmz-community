import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { PageTitle, Screen, SubHeader } from '../components/Screen';
import { Empty, ErrorState, Field, Group, Segmented, Select, Text, UnderlineTabs } from '../components/ui';
import { radius } from '../theme';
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
import { getLang, tr } from '../i18n/lang';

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
      <Segmented<Section> label="Bereich" value={section} onChange={setSection} options={[{ value: 'quran', label: tr('Koran') }, { value: 'dua', label: tr('Bittgebete') }]} />
      {section === 'quran' ? <QuranList /> : <Duas />}
    </Screen>
  );
}

function QuranList() {
  const { colors } = useTheme();
  const nav = useNav();
  const ar = getLang() === 'ar'; // auf Arabisch nur der arabische Surenname, ohne lateinische Umschrift
  const { lastPage } = useQuranSettings();
  const [q, setQ] = useState('');
  const [by, setByState] = useState<QuranBy>(remembered.by);
  const setBy = (b: QuranBy) => { remembered.by = b; setByState(b); };
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? SURAHS.filter((s) => s.tr.toLowerCase().includes(t) || String(s.n) === t || s.ar.includes(t)) : SURAHS;
  }, [q]);
  const last = versesOnPage(lastPage)[0];
  const readPct = Math.round((lastPage / 604) * 100);
  const sep = { borderTopWidth: 1, borderTopColor: colors.divider };
  const row = { minHeight: 64, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 14, paddingVertical: 8 };
  return (
    <View style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Weiterlesen auf Seite {0}, {1}', lastPage, surahName(last.surah))} onPress={() => nav.push({ name: 'surah', n: last.surah, page: lastPage })}
        style={{ backgroundColor: colors.header, borderRadius: radius.xl, padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text v="label" color={colors.accent}>{lastPage > 1 ? 'Weiterlesen' : 'Mushaf öffnen'}</Text>
            <Text color={colors.onHeader} style={{ fontSize: 18, fontWeight: '700', lineHeight: 24 }}>{tr('{0} · Vers {1}', ar ? SURAHS[last.surah - 1].ar : surahName(last.surah), last.ayah)}</Text>
            <Text v="small" color={colors.onHeaderSoft}>{tr('Seite {0} · Juz {1}', lastPage, juzOf(last.surah, last.ayah))}</Text>
          </View>
          {ar ? null : <Text arabic color={colors.accent} style={{ fontSize: 26, lineHeight: 44 }}>{SURAHS[last.surah - 1].ar}</Text>}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.16)', overflow: 'hidden' }}>
            <View style={{ width: `${readPct}%`, height: '100%', backgroundColor: colors.accent }} />
          </View>
          <Text v="caption" color={colors.onHeaderSoft}>{tr('{0} % des Korans', readPct)}</Text>
        </View>
      </Pressable>
      <UnderlineTabs<QuranBy> label="Koran ordnen nach" value={by} onChange={setBy}
        options={[{ value: 'surah', label: tr('Suren') }, { value: 'juz', label: tr('Juz') }, { value: 'history', label: tr('Verlauf') }]} />
      {by === 'history' ? <QuranHistory onOpen={(page) => nav.push({ name: 'surah', n: versesOnPage(page)[0].surah, page })} /> : by === 'juz' ? (
        <Group>
          {JUZ_START.map((k, i) => {
            const r = parseRef(k)!; const p = pageOf(r.surah, r.ayah);
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={tr('Juz {0}, ab Seite {1}', i + 1, p)} onPress={() => nav.push({ name: 'surah', n: r.surah, page: p })} style={[row, i ? sep : null]}>
                <NumberBadge n={i + 1} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', fontSize: 16 }}>Juz {i + 1}</Text>
                  <Text v="small" color={colors.muted}>{tr('ab {0} {1} · Seite {2}', surahName(r.surah), k, p)}</Text>
                </View>
                <Icon name="chevron" size={18} color={colors.muted} />
              </Pressable>
            );
          })}
        </Group>
      ) : (
        <>
          <Field label="Sure suchen" value={q} onChangeText={setQ} placeholder="z. B. Yasin oder 36" />
          {list.length === 0 ? <Empty title="Keine Sure gefunden" hint="Bitte die Schreibweise prüfen, zum Beispiel „Fatihah“." /> : (
            <Group>
              {list.map((s, i) => (
                <Pressable key={s.n} accessibilityRole="button" accessibilityLabel={tr('Sure {0}, {1}, {2} Verse, Seite {3}', s.n, s.tr, s.v.length, pageOf(s.n, 1))} onPress={() => nav.push({ name: 'surah', n: s.n })} style={[row, i ? sep : null]}>
                  <NumberBadge n={s.n} />
                  <View style={{ flex: 1 }}>
                    {ar ? <Text arabic style={{ fontSize: 22, lineHeight: 38 }}>{s.ar}</Text> : <Text style={{ fontWeight: '600', fontSize: 16 }}>{s.tr}</Text>}
                    <Text v="small" color={colors.muted}>{tr('{0} Verse · {1} · Seite {2}', s.v.length, tr(s.t === 'meccan' ? 'mekkanisch' : 'medinensisch'), pageOf(s.n, 1))}</Text>
                  </View>
                  {ar ? null : <Text arabic style={{ fontSize: 22, lineHeight: 38 }}>{s.ar}</Text>}
                </Pressable>
              ))}
            </Group>
          )}
        </>
      )}
      <Text v="caption" color={colors.muted}>{quranCredits} Übersetzungen und Rezitationen: Quran.com.</Text>
    </View>
  );
}

/** Nummer im Rautenrahmen wie in gedruckten Inhaltsverzeichnissen. */
function NumberBadge({ n }: { n: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ position: 'absolute', width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, borderColor: colors.tintBorder, transform: [{ rotate: '45deg' }] }} />
      <Text style={{ fontSize: n > 99 ? 11 : 13, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{n}</Text>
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
  const row = { minHeight: 64, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 14, paddingVertical: 8 };
  return (
    <View style={{ gap: 12 }}>
      <Text v="small" color={colors.muted}>{tr('{0} Bittgebete aus dem Koran, jeweils nur der Wortlaut der Bitte.', DUAS.length)}</Text>
      <Select label={tr('Thema')} value={cat} onChange={setCat}
        options={DUA_CATEGORIES.map((c) => ({ value: c.id, label: `${tr(c.label)} (${duasIn(c.id).length})` }))} />
      {list.length === 0 ? <Empty title={tr('Keine Bittgebete in diesem Thema.')} /> : <Group>{list.map((d, i) => {
        const r = parseRef(d.segments[0].ref)!; const last = parseRef(d.segments[d.segments.length - 1].ref)!;
        const source = r.ayah === last.ayah ? tr('Sure {0}, Vers {1}', r.surah, r.ayah) : tr('Sure {0}, Verse {1}–{2}', r.surah, r.ayah, last.ayah);
        const start = segmentArabic(d.segments[0]).split(' ').slice(0, 3).join(' ');
        return (
          <Pressable key={d.id} accessibilityRole="button" accessibilityLabel={`${tr(d.title)}, ${source}`} onPress={() => nav.push({ name: 'dua', id: d.id, cat })} style={[row, i ? { borderTopWidth: 1, borderTopColor: colors.divider } : null]}>
            <NumberBadge n={i + 1} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>{tr(d.title)}</Text>
              <Text v="small" color={colors.muted}>{source}</Text>
            </View>
            <Text arabic numberOfLines={2} style={{ fontSize: 18, lineHeight: 30, maxWidth: '38%', textAlign: 'right' }}>{start}</Text>
          </Pressable>
        );
      })}</Group>}
      <Text v="caption" color={colors.muted}>{quranCredits}</Text>
    </View>
  );
}
