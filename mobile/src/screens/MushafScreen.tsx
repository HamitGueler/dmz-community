import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '../components/feedback';
import { Icon } from '../components/Icon';
import { PauseIcon, PlayIcon, StopIcon } from '../components/MediaIcons';
import { useQuranFonts } from '../components/quranFonts';
import { Button, ErrorState, Field, Select, Text } from '../components/ui';
import { pageTranslations } from '../data/quranApi';
import { updateQuranSettings, useQuranSettings } from '../data/quranSettings';
import { Recitation, useRecitation } from '../data/recitation';
import { cleanTranslation } from '../domain/duas';
import { quranCredits, SURAHS } from '../domain/quran';
import { arabicDigits, clampPage, juzOf, PAGE_COUNT, pageBlocks, pageOf, versesOnPage } from '../domain/quranPages';
import {
  fontFamily, FONT_SIZES, QURAN_FONTS, QuranFont, QuranMode, QuranSettings, RECITERS, reciterName, stepSize, translationInfo, TRANSLATIONS,
} from '../domain/quranSettings';
import { useNav } from '../navigation/navigation';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { tr as tx } from '../i18n/lang';

const PAGES = Array.from({ length: PAGE_COUNT }, (_, i) => i + 1);
const BISMILLAH = SURAHS[0].v[0];
const marker = (n: number) => ` ﴿${arabicDigits(n)}﴾ `;

/** Übersetzung einer Seite laden (nur wenn eine gewählt ist). */
function usePageTranslation(page: number, translationId: string, enabled: boolean) {
  const [data, setData] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled || translationId === '0') { setData(null); setError(null); return; }
    let alive = true;
    setData(null); setError(null);
    pageTranslations(page, translationId).then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) setError(e instanceof Error ? e.message : 'Übersetzung nicht geladen.'); });
    return () => { alive = false; };
  }, [page, translationId, enabled, tick]);
  return { data, error, retry: () => setTick((t) => t + 1) };
}

/**
 * Koran wie ein aufgeschlagener Mushaf (README, Abschnitt 14): 604 Seiten nach Medina-Einteilung, von rechts nach links blättern,
 * Seitenzahl, Surenköpfe mit Bismillah, Versmarker ﴿١﴾. Wahlweise Vers für Vers mit Übersetzung. Rezitation Vers für Vers.
 */
export function MushafScreen({ page: initialPage }: { page: number }) {
  const { colors } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const settings = useQuranSettings();
  const fontsState = useQuranFonts();
  const [page, setPage] = useState(clampPage(initialPage));
  const [sheet, setSheet] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const list = useRef<FlatList<number>>(null);

  const goTo = useCallback((p: number, animated = true) => {
    const target = clampPage(p);
    setPage(target);
    updateQuranSettings({ lastPage: target });
    list.current?.scrollToIndex({ index: target - 1, animated });
  }, []);
  const recitation = useRecitation(settings.reciter, (p) => goTo(p));
  const { stop } = recitation;
  useEffect(() => { stop(); }, [settings.reciter, stop]);
  useEffect(() => { updateQuranSettings({ lastPage: clampPage(initialPage) }); }, [initialPage]);

  const first = versesOnPage(page)[0];
  const title = `${SURAHS[first.surah - 1].tr} · Juz ${juzOf(first.surah, first.ayah)}`;

  if (!fontsState.ready) return <View style={{ flex: 1, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.brand} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <View style={{ backgroundColor: colors.header, paddingTop: insets.top + 4, paddingHorizontal: space.md, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tx('Zurück')} onPress={nav.pop} style={{ minWidth: touch, minHeight: touch, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" size={22} color={colors.accent} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text v="h2" color={colors.onHeader} numberOfLines={1}>{title}</Text>
          <Text v="caption" color={colors.onHeaderSoft}>Seite {page} von {PAGE_COUNT}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tx('Leseeinstellungen: Schrift, Größe, Übersetzung, Rezitator')} onPress={() => setSheet(true)}
          style={{ minWidth: touch, minHeight: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.headerGlass }}>
          <Text v="h2" color={colors.accent}>Aa</Text>
        </Pressable>
      </View>

      <FlatList
        ref={list}
        data={PAGES}
        horizontal
        inverted
        pagingEnabled
        keyExtractor={(p) => String(p)}
        initialScrollIndex={page - 1}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => { const p = clampPage(Math.round(e.nativeEvent.contentOffset.x / width) + 1); if (p !== page) { setPage(p); updateQuranSettings({ lastPage: p }); } }}
        renderItem={({ item }) => (
          <View style={{ width }}>
            <MushafPage page={item} settings={settings} active={item === page} playing={recitation.current} onVerse={setSelected} />
          </View>
        )}
      />

      <PlayerBar recitation={recitation} page={page} reciter={reciterName(settings.reciter)} bottom={insets.bottom} />

      <VerseSheet verseKey={selected} settings={settings} onClose={() => setSelected(null)}
        onPlay={(k) => { setSelected(null); recitation.start(page, k); }} />
      <SettingsSheet visible={sheet} settings={settings} page={page} onClose={() => setSheet(false)} onGo={(p) => { setSheet(false); goTo(p, false); }} />
    </View>
  );
}

function MushafPage({ page, settings, active, playing, onVerse }: { page: number; settings: QuranSettings; active: boolean; playing: string | null; onVerse: (k: string) => void }) {
  const { colors } = useTheme();
  const family = fontFamily(settings.font);
  const size = settings.size;
  const withTranslation = settings.mode === 'translation' && settings.translation !== '0';
  const tr = usePageTranslation(page, settings.translation, withTranslation && active);
  const blocks = useMemo(() => pageBlocks(page), [page]);
  const first = versesOnPage(page)[0];
  const arabic = { fontFamily: family, fontSize: size, lineHeight: Math.round(size * 1.95), writingDirection: 'rtl' as const };

  return (
    <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: space.xxl }}>
      <View style={{ backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 2, borderColor: colors.tintBorder, padding: space.md, gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.divider, paddingBottom: 6 }}>
          <Text v="caption" color={colors.muted}>Juz {juzOf(first.surah, first.ayah)}</Text>
          <Text v="caption" color={colors.muted}>{SURAHS[first.surah - 1].tr}</Text>
        </View>
        {blocks.map((b, bi) => b.kind === 'header' ? (
          <View key={`h${b.surah}`} style={{ alignItems: 'center', gap: 4, marginVertical: 6 }}>
            <View accessibilityRole="header" accessibilityLabel={tx('Sure {0}, {1}', b.surah, SURAHS[b.surah - 1].tr)}
              style={{ alignSelf: 'stretch', alignItems: 'center', borderWidth: 1.5, borderColor: colors.gold, borderRadius: radius.lg, backgroundColor: colors.tint, paddingVertical: 6 }}>
              <Text style={{ fontFamily: family, fontSize: Math.round(size * 0.85), lineHeight: Math.round(size * 1.5) }} color={colors.tintInk}>سُورَةُ {SURAHS[b.surah - 1].ar}</Text>
              <Text v="caption" color={colors.tintInk}>{b.surah}. {SURAHS[b.surah - 1].tr} · {SURAHS[b.surah - 1].v.length} Verse</Text>
            </View>
            {b.bismillah ? <Text style={{ ...arabic, textAlign: 'center' }}>{BISMILLAH}</Text> : null}
          </View>
        ) : withTranslation ? (
          <View key={`v${bi}`} style={{ gap: 2 }}>
            {b.verses.map((v) => (
              <Pressable key={v.key} accessibilityRole="button" accessibilityLabel={tx('Vers {0}. Antippen für Wiedergabe und Übersetzung', v.key)} onPress={() => onVerse(v.key)}
                style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: playing === v.key ? colors.tint : 'transparent', borderRadius: radius.sm, paddingHorizontal: 4, gap: 6 }}>
                <Text style={{ ...arabic, textAlign: 'right' }}>{SURAHS[v.surah - 1].v[v.ayah - 1]}<Text style={{ fontFamily: family, fontSize: size * 0.8 }} color={colors.tintInk}>{marker(v.ayah)}</Text></Text>
                <Text v="caption" color={colors.muted}>{v.key}</Text>
                {tr.data ? <Text v="bodyLg" color={colors.textSoft}>{cleanTranslation(tr.data[v.key] ?? '')}</Text> : null}
              </Pressable>
            ))}
            {tr.error ? <ErrorState message={tr.error} onRetry={tr.retry} /> : !tr.data ? <ActivityIndicator color={colors.brand} /> : null}
          </View>
        ) : (
          <Text key={`v${bi}`} style={{ ...arabic, textAlign: page <= 2 ? 'center' : 'justify' }}>
            {b.verses.map((v) => (
              <Text key={v.key} onPress={() => onVerse(v.key)} accessibilityLabel={tx('Vers {0}', v.key)}
                style={{ fontFamily: family, backgroundColor: playing === v.key ? colors.tint : undefined }}>
                {SURAHS[v.surah - 1].v[v.ayah - 1]}<Text color={colors.tintInk} style={{ fontFamily: family }}>{marker(v.ayah)}</Text>
              </Text>
            ))}
          </Text>
        ))}
        <View style={{ alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 6 }}>
          <Text color={colors.tintInk} style={{ fontFamily: family, fontSize: 18, lineHeight: 30 }}>{arabicDigits(page)}</Text>
          <Text v="caption" color={colors.muted}>Seite {page}</Text>
        </View>
      </View>
      {withTranslation && active ? <Text v="caption" color={colors.muted} style={{ marginTop: space.sm }}>Übersetzung: {translationInfo(settings.translation).credit}, über Quran.com.</Text> : null}
    </ScrollView>
  );
}

function PlayerBar({ recitation, page, reciter, bottom }: { recitation: Recitation; page: number; reciter: string; bottom: number }) {
  const { colors } = useTheme();
  const active = !!recitation.current;
  return (
    <View style={{ backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: space.md, paddingTop: 6, paddingBottom: bottom + 6, gap: 4 }}>
      {recitation.error ? <Text v="caption" color={colors.error}>{recitation.error}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Pressable accessibilityRole="button" accessibilityLabel={active && recitation.playing ? 'Pause' : active ? 'Weiter abspielen' : tx('Seite {0} abspielen', page)}
          onPress={() => (active ? recitation.toggle() : recitation.start(page))}
          style={{ width: touch, height: touch, borderRadius: touch / 2, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' }}>
          {recitation.loading ? <ActivityIndicator color={colors.onFill} /> : active && recitation.playing ? <PauseIcon color={colors.onFill} /> : <PlayIcon color={colors.onFill} />}
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '600' }} numberOfLines={1}>{active ? `Vers ${recitation.current}` : `Seite ${page} anhören`}</Text>
          <Text v="caption" color={colors.muted} numberOfLines={1}>{reciter}</Text>
        </View>
        {active ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tx('Wiedergabe beenden')} onPress={recitation.stop} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
            <StopIcon color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function BottomSheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel={tx('Schließen')} style={{ flex: 1 }} onPress={onClose} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: insets.bottom + space.md, maxHeight: '85%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm }}>
            <Text v="h3" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tx('Schließen')} onPress={onClose} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function VerseSheet({ verseKey, settings, onClose, onPlay }: { verseKey: string | null; settings: QuranSettings; onClose: () => void; onPlay: (k: string) => void }) {
  const { colors } = useTheme();
  const [s, a] = (verseKey ?? '1:1').split(':').map(Number);
  const pageOfVerse = verseKey ? pageOf(s, a) : 1;
  const tr = usePageTranslation(pageOfVerse, settings.translation, !!verseKey);
  const family = fontFamily(settings.font);
  return (
    <BottomSheet visible={!!verseKey} title={tx('Sure {0} ({1}), Vers {2}', s, SURAHS[s - 1]?.tr ?? '', a)} onClose={onClose}>
      <Text style={{ fontFamily: family, fontSize: settings.size * 0.85, lineHeight: settings.size * 1.7, textAlign: 'right', writingDirection: 'rtl' }}>{SURAHS[s - 1]?.v[a - 1]}</Text>
      {settings.translation === '0' ? <Text v="small" color={colors.muted}>Keine Übersetzung gewählt. Über „Aa“ lässt sich eine einstellen.</Text>
        : tr.error ? <ErrorState message={tr.error} onRetry={tr.retry} />
        : !tr.data ? <ActivityIndicator color={colors.brand} />
        : <View style={{ gap: 4 }}><Text v="bodyLg">{cleanTranslation(tr.data[verseKey ?? ''] ?? '')}</Text><Text v="caption" color={colors.muted}>{translationInfo(settings.translation).credit}, über Quran.com</Text></View>}
      {verseKey ? <Button label="Ab diesem Vers anhören" onPress={() => onPlay(verseKey)} /> : null}
    </BottomSheet>
  );
}

function SettingsSheet({ visible, settings, page, onClose, onGo }: { visible: boolean; settings: QuranSettings; page: number; onClose: () => void; onGo: (p: number) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [target, setTarget] = useState('');
  const go = () => {
    const n = Number(target);
    if (!Number.isInteger(n) || n < 1 || n > PAGE_COUNT) { toast.notify(tx('Bitte eine Seite von 1 bis {0} eingeben.', PAGE_COUNT)); return; }
    setTarget(''); onGo(n);
  };
  return (
    <BottomSheet visible={visible} title="Leseeinstellungen" onClose={onClose}>
      <Select<QuranMode> label="Ansicht" value={settings.mode} onChange={(mode) => updateQuranSettings({ mode })}
        options={[{ value: 'mushaf', label: 'Mushaf-Seite (nur Arabisch)' }, { value: 'translation', label: 'Vers für Vers mit Übersetzung' }]} />
      <Select<QuranFont> label="Schriftstil" value={settings.font} onChange={(font) => updateQuranSettings({ font })} options={QURAN_FONTS.map((f) => ({ value: f.value, label: f.label }))} />
      <View style={{ gap: 6 }}>
        <Text v="small" color={colors.muted} style={{ fontWeight: '600' }}>Schriftgröße</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Button label="A−" kind="outline" accessibilityLabel={tx('Schrift kleiner')} disabled={settings.size <= FONT_SIZES[0]} onPress={() => updateQuranSettings({ size: stepSize(settings.size, -1) })} />
          <Text style={{ flex: 1, textAlign: 'center', fontFamily: fontFamily(settings.font), fontSize: settings.size, lineHeight: settings.size * 1.7 }}>بِسْمِ ٱللَّهِ</Text>
          <Button label="A+" kind="outline" accessibilityLabel={tx('Schrift größer')} disabled={settings.size >= FONT_SIZES[FONT_SIZES.length - 1]} onPress={() => updateQuranSettings({ size: stepSize(settings.size, 1) })} />
        </View>
      </View>
      <Select label="Übersetzung" value={settings.translation} onChange={(translation) => updateQuranSettings({ translation })}
        options={TRANSLATIONS.map((t) => ({ value: t.value, label: t.label }))} />
      {settings.mode === 'mushaf' && settings.translation !== '0' ? <Text v="caption" color={colors.muted}>In der Mushaf-Seite erscheint die Übersetzung beim Antippen eines Verses. Für alle Verse untereinander „Vers für Vers mit Übersetzung“ wählen.</Text> : null}
      <Select label="Rezitator" value={settings.reciter} onChange={(reciter) => updateQuranSettings({ reciter })} options={RECITERS} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
        <View style={{ flex: 1 }}><Field label={`Zu Seite springen (jetzt ${page})`} value={target} onChangeText={setTarget} placeholder="1 bis 604" keyboard="numeric" /></View>
        <Button label="Öffnen" onPress={go} />
      </View>
      <Text v="caption" color={colors.muted}>{quranCredits} Übersetzungen und Rezitationen werden von Quran.com geladen und bleiben danach auf dem Gerät gespeichert. Schriften: SIL Open Font License.</Text>
    </BottomSheet>
  );
}
