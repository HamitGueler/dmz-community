import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, FlatList, LayoutChangeEvent, Platform, Pressable, ScrollView, TextStyle, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { useToast } from '../components/feedback';
import { Icon, IconName } from '../components/Icon';
import { PauseIcon, PlayIcon, StopIcon } from '../components/MediaIcons';
import { BookmarkSheet } from '../components/QuranHistory';
import { useQuranFonts } from '../components/quranFonts';
import { BottomSheet, ReadingSettingsSheet } from '../components/ReadingSettings';
import { Button, ErrorState, Field, Select, Text } from '../components/ui';
import { pageTranslations } from '../data/quranApi';
import { recordVisit, useQuranLog } from '../data/quranHistory';
import { updateQuranSettings, useQuranSettings } from '../data/quranSettings';
import { Recitation, useRecitation } from '../data/recitation';
import { cleanTranslation } from '../domain/duas';
import { isLafzAllah, SURAHS , parseRef } from '../domain/quran';
import { EXTRA_GAP_EM, kashidaCounts, stretchWord, TATWEEL_EM } from '../domain/kashida';
import { baseWidthEm, LineWord, lineWidthEm, MushafLine, pageLines, pageWidthEm } from '../domain/quranLines';
import { arabicDigits, clampPage, JUZ_START, juzOf, PAGE_COUNT, pageBlocks, pageOf, versesOnPage } from '../domain/quranPages';
import { fontFamily, QuranFont, QuranMode, QuranSettings, reciterName, translationInfo } from '../domain/quranSettings';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { track } from '../data/usage';

const PAGES = Array.from({ length: PAGE_COUNT }, (_, i) => i + 1);
const BISMILLAH = SURAHS[0].v[0];
const LINES = 15;
const marker = (n: number) => ` ﴿${arabicDigits(n)}﴾ `;

/**
 * Zeilenhöhe je Schrift in Vielfachen der Schriftgröße, damit Zeichen über und unter der Zeile (Vokalzeichen, Pausenzeichen) Platz haben.
 * Abgeleitet aus Aufstieg und Abstieg der Schriften (hhea), etwas enger als die volle Höhe, wie im gedruckten Mushaf.
 */
const LINE_FACTOR: Record<QuranFont, number> = { amiriQuran: 1.75, amiri: 1.75, scheherazade: 1.7, naskh: 1.75 };

/**
 * Schriftgröße für die Seitenansicht. Seite 1 und 2 (Fatiha, Anfang al-Baqara) sind wie im Druck größer und mittig gesetzt.
 * Alle anderen Seiten nutzen dieselbe Größe: 15 Zeilen füllen die Höhe, und 90 % aller Zeilen passen in die Breite
 * (vorher hatte jede Seite ihre eigene Größe, was beim Blättern unruhig wirkte). Breitere Zeilen werden einzeln verkleinert (`lineSize`).
 */
function fitSize(page: number, font: QuranFont, width: number, height: number): { size: number; lineH: number } {
  const lineH = height / LINES;
  const byHeight = lineH / LINE_FACTOR[font];
  const ref = page <= 2 ? pageWidthEm(page, font) : baseWidthEm(font);
  const byWidth = width / Math.max(8, ref);
  return { size: Math.max(12, Math.floor(Math.min(byHeight, byWidth) * 10) / 10), lineH };
}

/** Größe einer einzelnen Zeile: die Seitengröße, nur wenn die Zeile sonst nicht passt, so viel kleiner wie nötig. */
const lineSize = (size: number, widthEm: number, width: number) => (widthEm * size > width ? Math.floor((width / widthEm) * 10) / 10 : size);

/** Übersetzung einer Seite laden (nur wenn eine gewählt ist). */
function usePageTranslation(page: number, translationId: string, enabled: boolean) {
  const [data, setData] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled || translationId === '0') { setData(null); setError(null); return; }
    let alive = true;
    setData(null); setError(null);
    pageTranslations(page, translationId).then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) setError(e instanceof Error ? e.message : tr('Übersetzung nicht geladen.')); });
    return () => { alive = false; };
  }, [page, translationId, enabled, tick]);
  return { data, error, retry: () => setTick((t) => t + 1) };
}

/**
 * Koran wie ein aufgeschlagener Mushaf (README, Abschnitt 14). Drei Ansichten:
 * „Seite“ zeigt die ganze Medina-Seite mit ihren 15 Zeilen bildschirmfüllend, „Fließtext“ große Schrift mit Zeilenumbruch,
 * „Übersetzung“ Vers für Vers mit Übersetzung. Blättern von rechts nach links; die Seite wird als letzte Stelle und im Verlauf gespeichert.
 */
export function MushafScreen({ page: initialPage }: { page: number }) {
  const { colors } = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const settings = useQuranSettings();
  const log = useQuranLog();
  const fontsState = useQuranFonts();
  const [page, setPage] = useState(clampPage(initialPage));
  const [sheet, setSheet] = useState<null | 'settings' | 'jump' | 'bookmark'>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  // Seitenansicht wie ein Buch: Leisten verschwinden beim Blättern; Tippen aufs Papier (auch auf ein Wort) blendet sie ein und aus.
  // Sie liegen nie über der Seite: die Seite bekommt den Platz dazwischen, alle 15 Zeilen bleiben sichtbar.
  // Übersetzung eines Verses: lange drücken. Mit Screenreader bleiben die Leisten immer sichtbar.
  const [chrome, setChrome] = useState(true);
  const [reader, setReader] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return; // react-native-web meldet hier immer „an“
    AccessibilityInfo.isScreenReaderEnabled().then(setReader).catch(() => setReader(false));
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => sub.remove();
  }, []);
  const list = useRef<FlatList<number>>(null);
  const mode: QuranMode = settings.mode;
  const lastPlainMode = useRef<QuranMode>(mode === 'translation' ? 'page' : mode);
  if (mode !== 'translation') lastPlainMode.current = mode;

  const goTo = useCallback((p: number, animated = true) => {
    const target = clampPage(p);
    setPage(target);
    list.current?.scrollToIndex({ index: target - 1, animated });
  }, []);
  const recitation = useRecitation(settings.reciter, (p) => goTo(p));
  const { stop } = recitation;
  useEffect(() => { stop(); }, [settings.reciter, stop]);

  // Letzte Stelle sofort merken, den Verlauf erst nach kurzem Verweilen (Durchblättern füllt ihn sonst).
  useEffect(() => {
    updateQuranSettings({ lastPage: page });
    // Als gelesene Seite zählt (Nutzungsstatistik) dieselbe kurze Verweildauer.
    const t = setTimeout(() => { recordVisit(page); track('quranPage'); }, 1500);
    return () => clearTimeout(t);
  }, [page]);

  const first = versesOnPage(page)[0];
  const surahNow = SURAHS[first.surah - 1];
  const bookmarked = log.bookmarks.some((b) => b.page === page);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (!area || Math.abs(area.w - w) > 1 || Math.abs(area.h - h) > 1) setArea({ w, h });
  };

  if (!fontsState.ready) return <View style={{ flex: 1, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.brand} /></View>;

  const overlay = mode === 'page';
  const bars = !overlay || chrome || reader;

  return (
    <View style={{ flex: 1, backgroundColor: overlay ? colors.paperEdge : colors.page, paddingTop: bars ? 0 : insets.top, paddingBottom: bars ? 0 : insets.bottom }}>
      {/* Kopfzeile: Juz links, Sure in der Mitte, Seitenzahl rechts. */}
      {bars ? <View style={{ backgroundColor: colors.header, paddingTop: insets.top + 2, paddingHorizontal: space.xs, paddingBottom: 2, flexDirection: 'row', alignItems: 'center', direction: 'ltr' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Zurück')} onPress={nav.pop} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" size={22} color={colors.accent} />
        </Pressable>
        <Text v="small" color={colors.onHeader} style={{ fontWeight: '600', minWidth: 52 }}>{tr('Juz {0}', juzOf(first.surah, first.ayah))}</Text>
        <Text v="small" color={colors.onHeader} numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontWeight: '600' }}>{surahNow.tr}</Text>
        <Text v="small" color={colors.onHeader} style={{ fontWeight: '600', minWidth: 36, textAlign: 'right' }} accessibilityLabel={tr('Seite {0} von {1}', page, PAGE_COUNT)}>{page}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Leseeinstellungen: Schrift, Größe, Übersetzung, Rezitator')} onPress={() => setSheet('settings')}
          style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
          <Text v="h3" color={colors.accent}>Aa</Text>
        </Pressable>
      </View> : null}
      {bars && overlay && settings.verseHint ? (
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Hinweis ausblenden: Vers lange drücken für Übersetzung')} onPress={() => updateQuranSettings({ verseHint: false })}
          style={{ minHeight: touch, backgroundColor: colors.tint, paddingHorizontal: space.md, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Text v="small" color={colors.tintInk} style={{ flex: 1 }}>{tr('Antippen blendet die Leisten ein und aus. Für die Übersetzung einen Vers lange drücken.')}</Text>
          <Icon name="close" size={18} color={colors.tintInk} />
        </Pressable>
      ) : null}

      <View style={{ flex: 1 }} onLayout={onLayout}>
        {area ? (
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
            onScrollToIndexFailed={(info) => setTimeout(() => list.current?.scrollToIndex({ index: info.index, animated: false }), 50)}
            onMomentumScrollEnd={(e) => { const p = clampPage(Math.round(e.nativeEvent.contentOffset.x / width) + 1); if (p !== page) { setPage(p); setChrome(false); } }}
            extraData={`${mode}|${settings.font}|${settings.size}|${settings.translation}|${settings.redAllah}|${recitation.current}|${recitation.word}|${area.h}`}
            renderItem={({ item }) => (
              <View style={{ width, height: area.h }}>
                {mode === 'page'
                  ? <LinePage page={item} font={settings.font} redAllah={settings.redAllah} width={width} height={area.h} playing={recitation.current} word={recitation.word} onVerse={(k) => { setSelected(k); if (settings.verseHint) updateQuranSettings({ verseHint: false }); }} onPaper={() => setChrome((c) => !c)} />
                  : <FlowPage page={item} settings={settings} active={item === page} playing={recitation.current} word={recitation.word} onVerse={setSelected} />}
              </View>
            )}
          />
        ) : null}
      </View>

      <View>
      {recitation.current || recitation.loading || recitation.error ? <PlayerBar recitation={recitation} reciter={reciterName(settings.reciter)} /> : null}

      {/* Untere Leiste wie in der Referenz-App: Lesezeichen, Übersetzung, Abspielen, Springen, Zeilenumbruch. */}
      {bars ? <View style={{ backgroundColor: colors.header, paddingBottom: insets.bottom, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', direction: 'ltr' }}>
        <BarButton icon={bookmarked ? 'bookmarkFilled' : 'bookmark'} label={tr('Lesezeichen setzen')} onPress={() => setSheet('bookmark')} />
        <BarButton icon="globe" label={mode === 'translation' ? tr('Übersetzung ausblenden') : tr('Übersetzung Vers für Vers zeigen')} active={mode === 'translation'}
          onPress={() => updateQuranSettings({ mode: mode === 'translation' ? lastPlainMode.current : 'translation' })} />
        <Pressable accessibilityRole="button" accessibilityLabel={recitation.current ? (recitation.playing ? tr('Pause') : tr('Weiter abspielen')) : tr('Seite {0} abspielen', page)}
          onPress={() => (recitation.current ? recitation.toggle() : recitation.start(page))}
          style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            {recitation.loading ? <ActivityIndicator color={colors.accent} size="small" /> : recitation.current && recitation.playing ? <PauseIcon size={18} color={colors.accent} /> : <PlayIcon size={18} color={colors.accent} />}
          </View>
        </Pressable>
        <BarButton icon="jump" label={tr('Zu Seite, Sure oder Juz springen')} onPress={() => setSheet('jump')} />
        <BarButton icon={mode === 'flow' ? 'pages' : 'wrap'} label={mode === 'flow' ? tr('Ganze Seite zeigen') : tr('Große Schrift mit Zeilenumbruch')} active={mode === 'flow'}
          onPress={() => updateQuranSettings({ mode: mode === 'page' ? 'flow' : 'page' })} />
      </View> : null}
      </View>

      <VerseSheet verseKey={selected} settings={settings} onClose={() => setSelected(null)}
        onPlay={(k) => { setSelected(null); const r = parseRef(k); if (r) recitation.start(pageOf(r.surah, r.ayah), k); }} />
      <ReadingSettingsSheet visible={sheet === 'settings'} onClose={() => setSheet(null)} />
      <JumpSheet visible={sheet === 'jump'} page={page} onClose={() => setSheet(null)} onGo={(p) => { setSheet(null); goTo(p, false); }} />
      <BookmarkSheet visible={sheet === 'bookmark'} page={page} onClose={() => setSheet(null)} />
    </View>
  );
}

function BarButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={active !== undefined ? { selected: active } : undefined} onPress={onPress}
      style={({ pressed }) => ({ width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: active ? colors.headerGlass : pressed ? colors.headerGlass : 'transparent' })}>
      <Icon name={icon} size={24} color={colors.accent} />
    </Pressable>
  );
}

/** Schrift in der Seitenansicht leicht schmaler (wie die engeren Drucktypen), damit sie bei gleicher Breite größer sein kann. */
const CONDENSE = 0.92;

/**
 * Eine Mushaf-Seite wie ein gedrucktes Blatt (README, Abschnitt 14): Papier, Doppelrahmen, oben Sure und Juz, unten die Seitenzahl,
 * dazwischen die 15 Zeilen. Volle Zeilen im Blocksatz, gefüllt durch gedehnte Buchstaben (Kaschida) statt großer Wortlücken; kurze mittig.
 */
function LinePage({ page, font, redAllah, width, height, playing, word: spoken, onVerse, onPaper }: { page: number; font: QuranFont; redAllah: boolean; width: number; height: number; playing: string | null; word: number | null; onVerse: (k: string) => void; onPaper: () => void }) {
  const { colors } = useTheme();
  const lines = useMemo(() => pageLines(page), [page]);
  const edge = 5; const frame = 7; const padX = 10; const headH = 24; const footH = 26;
  const innerW = width - edge * 2 - frame * 2 - padX * 2;
  const opening = page <= 2;
  const wide = innerW / CONDENSE;
  const { size, lineH } = fitSize(page, font, opening ? innerW * 0.84 : wide, height - edge * 2 - frame * 2 - headH - footH);
  const family = fontFamily(font);
  const word: TextStyle = { fontFamily: family, fontSize: size, lineHeight: Math.round(lineH), color: colors.paperInk, ...(Platform.OS === 'android' ? { includeFontPadding: false } : null) };
  const first = versesOnPage(page)[0];
  const small: TextStyle = { fontFamily: family, fontSize: 14, lineHeight: 22, color: colors.paperMuted };

  return (
    <Pressable onPress={onPaper} accessibilityLabel={tr("Leisten ein- oder ausblenden")} style={{ flex: 1, padding: edge, backgroundColor: colors.paperEdge }}>
      <View style={{ flex: 1, backgroundColor: colors.paper, borderRadius: 3 }}>
        <View pointerEvents="none" style={{ position: 'absolute', top: frame - 4, bottom: frame - 4, left: frame - 4, right: frame - 4, borderWidth: 2, borderColor: colors.paperFrame }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: frame, bottom: frame, left: frame, right: frame, borderWidth: 0.8, borderColor: colors.paperFrame }} />
        <View style={{ height: headH, marginTop: frame, marginHorizontal: frame + 6, flexDirection: 'row', direction: 'ltr', justifyContent: 'space-between', alignItems: 'center' }}
          accessible accessibilityLabel={tr('Sure {0}, Juz {1}, Seite {2}', SURAHS[first.surah - 1].tr, juzOf(first.surah, first.ayah), page)}>
          <Text style={small}>الجُزْءُ {arabicDigits(juzOf(first.surah, first.ayah))}</Text>
          <Text style={small}>سُورَةُ {SURAHS[first.surah - 1].ar}</Text>
        </View>
        <View style={{ flex: 1, marginHorizontal: frame + padX, justifyContent: opening ? 'center' : 'flex-start' }}>
          {lines.map((l, i) => {
            if (l.kind !== 'text' || opening) {
              return (
                <View key={i} style={{ height: lineH, direction: 'rtl', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: opening ? innerW * 0.08 : 0 }}>
                  <Line line={l} size={size} lineH={lineH} word={word} stretch={null} redAllah={redAllah} playing={playing} spoken={spoken} onVerse={onVerse} onPaper={onPaper} />
                </View>
              );
            }
            const em = lineWidthEm(page, i, font);
            const s = lineSize(size, em, wide);
            const stretch = l.short ? null : justify(l.words, em, s, wide, font);
            return (
              <View key={i} style={{ height: lineH, width: wide, marginLeft: (innerW - wide) / 2, transform: [{ scaleX: CONDENSE }], direction: 'rtl', flexDirection: 'row', alignItems: 'center', justifyContent: l.short ? 'center' : 'space-between' }}>
                <Line line={l} size={s} lineH={lineH} word={s === size ? word : { ...word, fontSize: s }} stretch={stretch} redAllah={redAllah} playing={playing} spoken={spoken} onVerse={onVerse} onPaper={onPaper} />
              </View>
            );
          })}
        </View>
        <View style={{ height: footH, marginBottom: frame - 6, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={{ minWidth: 34, paddingHorizontal: 8, borderWidth: 1, borderColor: colors.paperFrame, borderRadius: 11, backgroundColor: colors.paper, alignItems: 'center' }}>
            <Text style={{ ...small, lineHeight: 20 }} accessibilityLabel={tr('Seite {0} von {1}', page, PAGE_COUNT)}>{arabicDigits(page)}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** Dehnungen je Wort einer vollen Zeile: so viele, dass der Wortabstand höchstens um `EXTRA_GAP_EM` wächst (domain/kashida.ts). */
function justify(words: LineWord[], widthEm: number, size: number, width: number, font: QuranFont): number[] | null {
  const gaps = words.length - 1;
  const extraEm = (width / size) - widthEm - gaps * EXTRA_GAP_EM;
  if (extraEm <= 0) return null;
  return kashidaCounts(words.map((w) => ('end' in w ? { text: '', stretchable: false } : { text: w.text, stretchable: !isLafzAllah(w.text) })), extraEm, TATWEEL_EM[font]);
}

function Line({ line, size, lineH, word, stretch, redAllah, playing, spoken, onVerse, onPaper }: { line: MushafLine; size: number; lineH: number; word: TextStyle; stretch: number[] | null; redAllah: boolean; playing: string | null; spoken: number | null; onVerse: (k: string) => void; onPaper: () => void }) {
  const { colors } = useTheme();
  if (line.kind === 'header') return <SurahFrame surah={line.surah} height={lineH} size={size} family={word.fontFamily as string} />;
  if (line.kind === 'bismillah') return <Text style={{ ...word, textAlign: 'center' }} accessibilityLabel={tr('Bismillah')}>{BISMILLAH}</Text>;
  return (
    <>
      {line.words.map((w: LineWord, i) => {
        const hl = playing === w.key ? { backgroundColor: colors.tint } : null;
        if ('end' in w) {
          const d = Math.round(size * 0.95);
          return (
            <Pressable key={i} onPress={onPaper} onLongPress={() => onVerse(w.key)} delayLongPress={350} accessibilityRole="button"
              accessibilityLabel={tr('Ende von Vers {0}. Lange drücken für Übersetzung und Wiedergabe', w.key)} accessibilityActions={[{ name: 'longpress', label: tr('Übersetzung und Wiedergabe') }]}
              onAccessibilityAction={() => onVerse(w.key)}
              style={[{ height: lineH, justifyContent: 'center', paddingHorizontal: 1 }, hl]}>
              <View style={{ width: d, height: d, borderRadius: d / 2, borderWidth: 1.5, borderColor: colors.paperFrame, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: Math.max(9, Math.round(d * (w.n > 99 ? 0.36 : 0.46))), lineHeight: Math.round(d * 0.9), color: colors.paperMuted, fontWeight: '700' }}>{arabicDigits(w.n)}</Text>
              </View>
            </Pressable>
          );
        }
        const red = redAllah && isLafzAllah(w.text) ? { color: colors.quranRed } : null;
        // Mitlaufende Markierung wie bei den Bittgebeten: das gerade gesprochene Wort hervorgehoben.
        const now = hl && spoken === w.pos ? { color: colors.onAccent, backgroundColor: colors.accent } : null;
        return <Text key={i} onPress={onPaper} onLongPress={() => onVerse(w.key)} style={[word, red, hl, now]}>{stretch && stretch[i] ? stretchWord(w.text, stretch[i]) : w.text}</Text>;
      })}
    </>
  );
}

/** Surenkopf mit Zierrahmen: doppelter Rahmen in Gold, Rauten an den Enden, Name der Sure in der Mitte. */
function SurahFrame({ surah, height, size, family }: { surah: number; height: number; size: number; family: string }) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const h = Math.max(24, height - 4);
  const s = SURAHS[surah - 1];
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="header" accessibilityLabel={tr('Sure {0}, {1}', surah, s.tr)}
      style={{ alignSelf: 'stretch', flex: 1, height: h, alignItems: 'center', justifyContent: 'center' }}>
      {w > 0 ? (
        <Svg width={w} height={h} style={{ position: 'absolute' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Rect x={1} y={1} width={w - 2} height={h - 2} rx={4} fill={colors.paperBanner} stroke={colors.paperFrame} strokeWidth={1.5} />
          <Rect x={5} y={5} width={w - 10} height={h - 10} rx={3} fill="none" stroke={colors.paperFrame} strokeWidth={0.8} />
          {[h / 2 + 6, w - h / 2 - 6].map((cx) => (
            <Path key={cx} d={`M${cx} ${h * 0.2} L${cx + h * 0.3} ${h / 2} L${cx} ${h * 0.8} L${cx - h * 0.3} ${h / 2} Z`} fill={colors.paperFrame} opacity={0.85} />
          ))}
        </Svg>
      ) : null}
      <Text style={{ fontFamily: family, fontSize: Math.min(size * 0.85, h * 0.5), lineHeight: Math.round(h * 0.95), color: colors.paperMuted }}>سُورَةُ {s.ar}</Text>
    </View>
  );
}

/** Fließtext (große Schrift, Zeilenumbruch) oder Vers für Vers mit Übersetzung; Schriftgröße aus den Leseeinstellungen. */
function FlowPage({ page, settings, active, playing, word, onVerse }: { page: number; settings: QuranSettings; active: boolean; playing: string | null; word: number | null; onVerse: (k: string) => void }) {
  const { colors } = useTheme();
  const family = fontFamily(settings.font);
  const size = settings.size;
  const withTranslation = settings.mode === 'translation';
  const tr0 = usePageTranslation(page, settings.translation, withTranslation && active);
  const blocks = useMemo(() => pageBlocks(page), [page]);
  const arabic = { fontFamily: family, fontSize: size, lineHeight: Math.round(size * 1.95), writingDirection: 'rtl' as const };

  return (
    <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: space.xxl, gap: space.sm }}>
      {blocks.map((b, bi) => b.kind === 'header' ? (
        <View key={`h${b.surah}`} style={{ alignItems: 'center', gap: 4, marginVertical: 6 }}>
          <View style={{ alignSelf: 'stretch', flexDirection: 'row' }}><SurahFrame surah={b.surah} height={Math.round(size * 2)} size={size} family={family} /></View>
          <Text v="caption" color={colors.muted}>{b.surah}. {SURAHS[b.surah - 1].tr} · {tr('{0} Verse', SURAHS[b.surah - 1].v.length)}</Text>
          {b.bismillah ? <Text style={{ ...arabic, textAlign: 'center' }}>{BISMILLAH}</Text> : null}
        </View>
      ) : withTranslation ? (
        <View key={`v${bi}`} style={{ gap: 2 }}>
          {b.verses.map((v) => (
            <Pressable key={v.key} accessibilityRole="button" accessibilityLabel={tr('Vers {0}. Antippen für Wiedergabe und Übersetzung', v.key)} onPress={() => onVerse(v.key)} onLongPress={() => onVerse(v.key)}
              style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: playing === v.key ? colors.tint : 'transparent', borderRadius: radius.sm, paddingHorizontal: 4, gap: 6 }}>
              <Text style={{ ...arabic, textAlign: 'right' }}><VerseWords text={SURAHS[v.surah - 1].v[v.ayah - 1]} style={arabic} word={playing === v.key ? word : null} /><Text style={{ ...arabic, fontSize: size * 0.8 }} color={colors.tintInk}>{marker(v.ayah)}</Text></Text>
              <Text v="caption" color={colors.muted}>{v.key}</Text>
              {settings.translation === '0' ? null : tr0.data ? <Text v="bodyLg" color={colors.textSoft}>{cleanTranslation(tr0.data[v.key] ?? '')}</Text> : null}
            </Pressable>
          ))}
          {settings.translation === '0' ? <Text v="small" color={colors.muted}>{tr('Keine Übersetzung gewählt. Über „Aa“ lässt sich eine einstellen.')}</Text>
            : tr0.error ? <ErrorState message={tr0.error} onRetry={tr0.retry} /> : !tr0.data ? <ActivityIndicator color={colors.brand} /> : null}
        </View>
      ) : (
        <Text key={`v${bi}`} style={{ ...arabic, textAlign: 'justify' }}>
          {b.verses.map((v) => (
            <Text key={v.key} onPress={() => onVerse(v.key)} onLongPress={() => onVerse(v.key)} accessibilityLabel={tr('Vers {0}', v.key)}
              style={{ ...arabic, backgroundColor: playing === v.key ? colors.tint : undefined }}>
              <VerseWords text={SURAHS[v.surah - 1].v[v.ayah - 1]} style={arabic} word={playing === v.key ? word : null} /><Text color={colors.tintInk} style={arabic}>{marker(v.ayah)}</Text>
            </Text>
          ))}
        </Text>
      ))}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center' }}>{tr('Seite {0}', page)}</Text>
      {withTranslation && active && settings.translation !== '0' ? <Text v="caption" color={colors.muted}>{tr('Übersetzung: {0}, über Quran.com.', translationInfo(settings.translation).credit)}</Text> : null}
    </ScrollView>
  );
}

/** Verstext; beim Abspielen wird nur der laufende Vers in Wörter zerlegt, damit das gesprochene Wort hervorgehoben werden kann. */
function VerseWords({ text, style, word }: { text: string; style: TextStyle; word: number | null }) {
  const { colors } = useTheme();
  if (word === null) return <>{text}</>;
  const ws = text.split(' ');
  return <>{ws.map((w, i) => <Text key={i} style={[style, i + 1 === word ? { color: colors.onAccent, backgroundColor: colors.accent } : null]}>{w}{i < ws.length - 1 ? ' ' : ''}</Text>)}</>;
}

function PlayerBar({ recitation, reciter }: { recitation: Recitation; reciter: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: space.md, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1 }}>
        {recitation.error ? <Text v="caption" color={colors.error}>{recitation.error}</Text>
          : <Text v="small" style={{ fontWeight: '600' }} numberOfLines={1}>{recitation.current ? tr('Vers {0}', recitation.current) : tr('Wird geladen …')} · <Text v="small" color={colors.muted}>{reciter}</Text></Text>}
      </View>
      {recitation.current ? (
        <Pressable accessibilityRole="button" accessibilityLabel={recitation.playing ? tr('Pause') : tr('Weiter abspielen')} onPress={recitation.toggle} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
          {recitation.playing ? <PauseIcon color={colors.text} /> : <PlayIcon color={colors.text} />}
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Wiedergabe beenden')} onPress={recitation.stop} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
        <StopIcon color={colors.muted} />
      </Pressable>
    </View>
  );
}

function VerseSheet({ verseKey, settings, onClose, onPlay }: { verseKey: string | null; settings: QuranSettings; onClose: () => void; onPlay: (k: string) => void }) {
  const { colors } = useTheme();
  const [s, a] = (verseKey ?? '1:1').split(':').map(Number);
  const pageOfVerse = verseKey ? pageOf(s, a) : 1;
  const t = usePageTranslation(pageOfVerse, settings.translation, !!verseKey);
  const family = fontFamily(settings.font);
  return (
    <BottomSheet visible={!!verseKey} title={tr('Sure {0} ({1}), Vers {2}', s, SURAHS[s - 1]?.tr ?? '', a)} onClose={onClose}>
      <Text style={{ fontFamily: family, fontSize: settings.size * 0.85, lineHeight: settings.size * 1.7, textAlign: 'right', writingDirection: 'rtl' }}>{SURAHS[s - 1]?.v[a - 1]}</Text>
      {settings.translation === '0' ? <Text v="small" color={colors.muted}>{tr('Keine Übersetzung gewählt. Über „Aa“ lässt sich eine einstellen.')}</Text>
        : t.error ? <ErrorState message={t.error} onRetry={t.retry} />
        : !t.data ? <ActivityIndicator color={colors.brand} />
        : <View style={{ gap: 4 }}><Text v="bodyLg">{cleanTranslation(t.data[verseKey ?? ''] ?? '')}</Text><Text v="caption" color={colors.muted}>{tr('{0}, über Quran.com', translationInfo(settings.translation).credit)}</Text></View>}
      {verseKey ? <Button label={tr('Ab diesem Vers anhören')} onPress={() => onPlay(verseKey)} /> : null}
    </BottomSheet>
  );
}

/** Springen: zu einer Seite, einer Sure oder einem Juz. */
function JumpSheet({ visible, page, onClose, onGo }: { visible: boolean; page: number; onClose: () => void; onGo: (p: number) => void }) {
  const toast = useToast();
  const [target, setTarget] = useState('');
  const first = versesOnPage(page)[0];
  const go = () => {
    const n = Number(target);
    if (!Number.isInteger(n) || n < 1 || n > PAGE_COUNT) { toast.notify(tr('Bitte eine Seite von 1 bis {0} eingeben.', PAGE_COUNT)); return; }
    setTarget(''); onGo(n);
  };
  return (
    <BottomSheet visible={visible} title={tr('Springen')} onClose={onClose}>
      <Select label={tr('Sure')} value={String(first.surah)} onChange={(v) => onGo(pageOf(Number(v), 1))}
        options={SURAHS.map((s) => ({ value: String(s.n), label: `${s.n}. ${s.tr}` }))} />
      <Select label={tr('Juz')} value={String(juzOf(first.surah, first.ayah))} onChange={(v) => { const r = parseRef(JUZ_START[Number(v) - 1]); if (r) onGo(pageOf(r.surah, r.ayah)); }}
        options={JUZ_START.map((_, i) => ({ value: String(i + 1), label: tr('Juz {0}', i + 1) }))} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
        <View style={{ flex: 1 }}><Field label={tr('Seite (jetzt {0})', page)} value={target} onChangeText={setTarget} placeholder={tr('1 bis 604')} keyboard="numeric" /></View>
        <Button label={tr('Öffnen')} onPress={go} />
      </View>
    </BottomSheet>
  );
}
