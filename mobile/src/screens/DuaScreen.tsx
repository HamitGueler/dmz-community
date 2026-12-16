import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { PauseIcon, PlayIcon, StopIcon } from '../components/MediaIcons';
import { useQuranFonts } from '../components/quranFonts';
import { ReadingSettingsButton } from '../components/ReadingSettings';
import { HeaderBand, Screen } from '../components/Screen';
import { Button, Card, ErrorState, Loading, Text } from '../components/ui';
import { useDuaAudio } from '../data/duaAudio';
import { verseTranslations } from '../data/quranApi';
import { useQuranSettings } from '../data/quranSettings';
import { cutTranslation, Dua, duaSource, DUAS, segmentArabic, segmentIsPartial } from '../domain/duas';
import { parseRef, quranCredits } from '../domain/quran';
import { arabicDigits } from '../domain/quranPages';
import { fontFamily, reciterName, translationInfo } from '../domain/quranSettings';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';

const marker = (n: number) => ` ﴿${arabicDigits(n)}﴾`;

/** Arabischer Wortlaut eines Bittgebets mit Versmarkern. */
export const duaArabic = (d: Dua): string =>
  d.segments.map((s, i) => `${segmentArabic(s)}${marker(Number(s.ref.split(':')[1]))}${i < d.segments.length - 1 ? ' ' : ''}`).join('');

/** Versbereich für Hinweise, z. B. „2:201“ oder „20:25–28“. */
function refRange(d: Dua): string {
  const a = d.segments[0].ref; const b = d.segments[d.segments.length - 1].ref;
  if (a === b) return a;
  const ra = parseRef(a); const rb = parseRef(b);
  return ra && rb && ra.surah === rb.surah ? `${a}–${rb.ayah}` : `${a}–${b}`;
}

/** Ein Bittgebet: Arabisch in Schrift und Größe der Leseeinstellungen, Umschrift, Übersetzung, Quelle, Audio, voriges und nächstes Gebet. */
export function DuaScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const nav = useNav();
  const [currentId, setCurrentId] = useState(id);
  const index = DUAS.findIndex((d) => d.id === currentId);
  const dua = DUAS[index];
  return (
    <Screen header={
      <HeaderBand onBack={nav.pop} backLabel={tr('Bittgebete')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Text v="h1" color={colors.onHeader} accessibilityRole="header" style={{ fontWeight: '700' }}>{dua ? tr(dua.title) : tr('Bittgebet')}</Text>
            {dua ? <Text v="caption" color={colors.onHeaderSoft}>{tr('Bittgebet {0} von {1}', index + 1, DUAS.length)}</Text> : null}
          </View>
          <ReadingSettingsButton />
        </View>
      </HeaderBand>
    }>
      {!dua ? <ErrorState message={tr('Dieses Bittgebet gibt es nicht.')} onRetry={nav.pop} /> : (
        <>
          <DuaDetail key={dua.id} dua={dua} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button label={tr('Voriges')} kind="outline" disabled={index <= 0} accessibilityLabel={index > 0 ? tr('Voriges Bittgebet: {0}', tr(DUAS[index - 1].title)) : tr('Kein voriges Bittgebet')}
                onPress={() => setCurrentId(DUAS[index - 1].id)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={tr('Nächstes')} kind="outline" disabled={index >= DUAS.length - 1} accessibilityLabel={index < DUAS.length - 1 ? tr('Nächstes Bittgebet: {0}', tr(DUAS[index + 1].title)) : tr('Kein nächstes Bittgebet')}
                onPress={() => setCurrentId(DUAS[index + 1].id)} />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

function DuaDetail({ dua }: { dua: Dua }) {
  const { colors } = useTheme();
  const settings = useQuranSettings();
  const fonts = useQuranFonts();
  const info = translationInfo(settings.translation);
  const keys = useMemo(() => Array.from(new Set(dua.segments.map((s) => s.ref))), [dua]);
  const [data, setData] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const none = settings.translation === '0';
  useEffect(() => {
    if (none) { setData(null); setError(null); return; }
    let alive = true;
    setData(null); setError(null);
    verseTranslations(keys, settings.translation)
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : tr('Übersetzung nicht geladen.')); });
    return () => { alive = false; };
  }, [keys, settings.translation, none, tick]);

  const lang = info.lang || 'de';
  const parts: { text: string; exact: boolean }[] = [];
  if (data) {
    let prevRaw = '';
    for (const s of dua.segments) {
      const raw = data[s.ref] ?? '';
      if (!raw || raw === prevRaw) continue; // manche Übersetzungen fassen mehrere Verse in einem Text zusammen
      prevRaw = raw;
      parts.push(cutTranslation(raw, lang, (s.from ?? 1) > 1, dua.end?.[lang]));
    }
  }
  const size = settings.size;
  const audio = useDuaAudio(keys, settings.reciter);
  const partial = dua.segments.some(segmentIsPartial);
  const active = !!audio.current;

  return (
    <>
      <Card style={{ gap: 10 }}>
        {fonts.ready ? (
          <Text style={{ fontFamily: fontFamily(settings.font), fontSize: size, lineHeight: Math.round(size * 1.9), textAlign: 'right', writingDirection: 'rtl' }}>{duaArabic(dua)}</Text>
        ) : <Loading />}
        <Text v="small" color={colors.muted} style={{ fontStyle: 'italic' }}>{dua.translit}</Text>
        <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 }}>
          {none ? <Text v="small" color={colors.muted}>{tr('Übersetzung in den Leseeinstellungen (Aa) wählen.')}</Text>
            : error ? <ErrorState message={tr('{0} Der arabische Text ist trotzdem da.', error)} onRetry={() => setTick((t) => t + 1)} />
            : !data ? <Loading />
            : (
              <>
                <Text v="bodyLg">{parts.map((p) => p.text).join(' ')}</Text>
                {parts.some((p) => !p.exact) ? <Text v="caption" color={colors.muted}>{tr('Hinweis: Hier steht die Übersetzung des ganzen Verses.')}</Text> : null}
              </>
            )}
        </View>
        <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr('Quelle: {0}', duaSource(dua))}</Text>
      </Card>

      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Pressable accessibilityRole="button" accessibilityLabel={active && audio.playing ? tr('Pause') : active ? tr('Weiter abspielen') : tr('Bittgebet anhören')}
            onPress={audio.toggle} disabled={audio.loading && !active}
            style={{ width: touch, height: touch, borderRadius: touch / 2, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' }}>
            {audio.loading ? <ActivityIndicator color={colors.onFill} /> : active && audio.playing ? <PauseIcon color={colors.onFill} /> : <PlayIcon color={colors.onFill} />}
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600' }} numberOfLines={1}>{active ? tr('Vers {0}', audio.current ?? '') : tr('Bittgebet anhören')}</Text>
            <Text v="caption" color={colors.muted} numberOfLines={1}>{reciterName(settings.reciter)}</Text>
          </View>
          {active ? (
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Wiedergabe beenden')} onPress={audio.stop}
              style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md }}>
              <StopIcon color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        {partial ? <Text v="caption" color={colors.muted}>{tr('Audio: ganze Verse {0}', refRange(dua))}</Text> : null}
        {audio.error ? <ErrorState message={audio.error} onRetry={audio.play} /> : null}
      </Card>

      <Text v="caption" color={colors.muted}>
        {tr('Arabischer Text:')} {quranCredits}{none ? '' : ` ${tr('Übersetzung: {0}, über Quran.com.', info.credit)}`} {tr('Audio: Quran.com.')}
      </Text>
    </>
  );
}
