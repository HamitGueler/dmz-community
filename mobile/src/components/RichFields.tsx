import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSession } from '../auth/session';
import { ApiError } from '../data/api';
import { autoFormatDate, autoFormatTime, classifyPastedUrl, insertSnippet, quickDates } from '../domain/editorForm';
import { inputFromRich, isWebUrl, parseYoutube, repeatLabel, youtubeThumb } from '../domain/rich';
import { berlinParts, berlinToIso, formatDate, parseDateInput, parseTimeInput } from '../domain/time';
import { EMPTY_RICH, LinkItem, Rich, RichInput } from '../domain/types';
import { fonts, radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { QuickPicks } from './EditorKit';
import { Icon } from './Icon';
import { Button, Field, InlineError, Select, Text } from './ui';
import { tr } from '../i18n/lang';

/** Eingabestand der ausführlichen Felder; Zahlen und Zeiten bleiben Text, bis gespeichert wird. */
export type RichForm = { details: string; imageId: string | null; links: LinkItem[]; youtube: string; repeatDays: string; nextDate: string; nextTime: string };

const pad = (n: number) => String(n).padStart(2, '0');
export const REPEAT_OPTIONS = ['', '1', '7', '14', '21', '28'] as const;

export function richFormFrom(r: Rich = EMPTY_RICH): RichForm {
  const i = inputFromRich(r);
  const next = r.nextRepeatAt ? berlinParts(r.nextRepeatAt) : null;
  return {
    details: i.details ?? '', imageId: i.imageId, links: i.links, youtube: i.youtube ?? '',
    repeatDays: r.repeatEveryDays ? String(r.repeatEveryDays) : '',
    nextDate: r.nextRepeatAt ? formatDate(r.nextRepeatAt) : '', nextTime: next ? `${pad(next.hour)}:${pad(next.minute)}` : '18:00',
  };
}

/** Prüft die Eingabe und baut die Anfrage; bei einem Fehler kommt eine verständliche Meldung zurück. */
export function richFormToInput(f: RichForm): RichInput | string {
  if (f.youtube.trim() && !parseYoutube(f.youtube)) return 'Der YouTube-Link ist nicht gültig. Bitte den Link aus der Adressleiste oder „Teilen“ einfügen.';
  const links = f.links.filter((l) => (l.url ?? '').trim() || (l.title ?? '').trim());
  for (const l of links) if (!isWebUrl(l.url)) return tr('Der Link „{0}“ muss mit https:// beginnen.', l.title || l.url || '');
  let repeatEveryDays: number | null = null; let nextRepeatAt: string | null = null;
  if (f.repeatDays) {
    repeatEveryDays = Number(f.repeatDays);
    const d = parseDateInput(f.nextDate); const t = parseTimeInput(f.nextTime);
    if (!d) return 'Bitte angeben, wann es das nächste Mal erscheint (TT.MM.JJJJ).';
    if (!t) return 'Bitte die Uhrzeit der Wiederholung als HH:MM angeben.';
    nextRepeatAt = berlinToIso(d[0], d[1], d[2], t[0], t[1]);
    if (!nextRepeatAt) return 'Diese Uhrzeit gibt es an dem Tag nicht (Zeitumstellung).';
  }
  return {
    details: f.details.trim() || null, imageId: f.imageId,
    links: links.map((l) => ({ title: (l.title ?? '').trim() || null, url: (l.url ?? '').trim() })),
    youtube: f.youtube.trim() || null, repeatEveryDays, nextRepeatAt,
  };
}

/** Wählt ein Bild aus der Galerie und lädt es hoch. Liefert die Bild-ID oder null, wenn abgebrochen wurde. */
export async function pickAndUpload(upload: (uri: string, mime: string | null) => Promise<string>): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: false });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  return upload(a.uri, a.mimeType ?? null);
}

/** Titelbild, Links und YouTube-Video. Ein Feld „Link oder Video einfügen“ erkennt selbst, was es ist. */
export function MediaFields({ value, onChange }: { value: RichForm; onChange: (v: RichForm) => void }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const set = (patch: Partial<RichForm>) => onChange({ ...value, ...patch });
  const cover = value.imageId ? api.imageUrl(value.imageId) : null;
  const setLink = (i: number, patch: Partial<LinkItem>) => set({ links: value.links.map((l, k) => (k === i ? { ...l, ...patch } : l)) });
  const ytId = parseYoutube(value.youtube);

  const pickCover = async () => {
    setError(null); setBusy(true);
    try { const id = await pickAndUpload(api.admin.uploadImage); if (id) set({ imageId: id }); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Das Bild konnte nicht hochgeladen werden.'); } finally { setBusy(false); }
  };

  /** Fügt den Text als Video oder Link hinzu; meldet verständlich, wenn es keine Adresse ist. */
  const addUrl = (text: string) => {
    setError(null);
    const hit = classifyPastedUrl(text);
    if (!hit) { setError('Das ist keine Web-Adresse. Bitte einen Link einfügen, der mit https:// beginnt.'); return false; }
    if (hit.kind === 'youtube') set({ youtube: hit.url });
    else if (value.links.length >= 8) { setError('Höchstens 8 Links.'); return false; }
    else set({ links: [...value.links, { title: hit.title, url: hit.url }] });
    setPaste('');
    return true;
  };
  const fromClipboard = async () => {
    setError(null);
    try {
      const text = await Clipboard.getStringAsync();
      if (!text.trim()) { setError('In der Zwischenablage ist nichts. Link zuerst kopieren, zum Beispiel in YouTube über „Teilen“ › „Kopieren“.'); return; }
      addUrl(text);
    } catch { setError('Die Zwischenablage ließ sich nicht lesen. Bitte den Link ins Feld einfügen.'); }
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <Text v="small" color={colors.muted} style={{ fontWeight: '600' }}>Titelbild</Text>
        {cover ? <Image source={{ uri: cover }} accessibilityLabel={tr('Titelbild')} resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: colors.surfaceMuted }} /> : null}
        {value.imageId && !cover ? <Text v="small" color={colors.muted}>Bild ausgewählt.</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label={value.imageId ? 'Anderes Bild' : 'Bild aus der Galerie'} icon="plus" kind="outline" busy={busy} onPress={pickCover} style={{ flex: 1 }} />
          {value.imageId ? <Button label="Entfernen" kind="danger" onPress={() => set({ imageId: null })} /> : null}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Field label="Link oder YouTube-Video einfügen" value={paste} onChangeText={setPaste} placeholder="https://" keyboard="url" returnKeyType="done"
          onSubmitEditing={() => paste.trim() && addUrl(paste)} hint="YouTube-Links werden als Video erkannt, alles andere als Link." />
        {/* Leeres Feld: ein Tipp holt den kopierten Link. Mit Text im Feld: diesen hinzufügen. */}
        {paste.trim()
          ? <Button label="Hinzufügen" icon="plus" kind="outline" onPress={() => addUrl(paste)} />
          : <Button label="Kopierten Link einfügen" icon="copy" kind="outline" onPress={fromClipboard} />}
      </View>
      <InlineError message={error} />

      {value.youtube.trim() ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: ytId ? colors.border : colors.error }}>
          {ytId ? <Image source={{ uri: youtubeThumb(ytId) }} accessible={false} style={{ width: 96, height: 54, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted }} /> : null}
          <View style={{ flex: 1 }}>
            <Text v="bodyLg" style={{ fontWeight: '500' }}>YouTube-Video</Text>
            <Text v="caption" color={ytId ? colors.muted : colors.error} numberOfLines={1}>{ytId ? value.youtube.trim() : tr('Link ungültig: {0}', value.youtube.trim())}</Text>
          </View>
          <IconButton label="Video entfernen" onPress={() => set({ youtube: '' })} />
        </View>
      ) : null}

      {value.links.map((l, i) => (
        <View key={i} style={{ gap: 6, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
            <View style={{ flex: 1 }}>
              <Field label="Beschriftung" value={l.title ?? ''} onChangeText={(t) => setLink(i, { title: t })} autoCapitalize="sentences" maxLength={120} placeholder="z. B. Anmeldung" />
            </View>
            <IconButton label={tr('Link „{0}“ entfernen', l.title || l.url || '')} onPress={() => set({ links: value.links.filter((_, k) => k !== i) })} />
          </View>
          <Text v="caption" color={isWebUrl(l.url) ? colors.muted : colors.error} numberOfLines={1}>{l.url}</Text>
        </View>
      ))}
    </View>
  );
}

function IconButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr(label)} onPress={onPress} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="trash" size={20} color={colors.error} />
    </Pressable>
  );
}

const TOOLS: { label: string; snippet: Parameters<typeof insertSnippet>[2] }[] = [
  { label: 'Überschrift', snippet: { before: '## ', line: true, placeholder: 'Überschrift' } },
  { label: 'Fett', snippet: { before: '**', after: '**', placeholder: 'Text' } },
  { label: 'Liste', snippet: { before: '- ', line: true } },
  { label: 'Zitat', snippet: { before: '> ', line: true } },
  { label: 'Link', snippet: { before: '[', after: '](https://)', placeholder: 'Text' } },
];

/** Ausführlicher Text der Detailseite (Markdown). Die Knöpfe setzen an der Cursorstelle ein, markierter Text wird umschlossen. */
export function DetailsEditor({ value, onChange }: { value: RichForm; onChange: (v: RichForm) => void }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const [sel, setSel] = useState({ start: value.details.length, end: value.details.length });
  const [forced, setForced] = useState<{ start: number; end: number } | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const apply = (snippet: Parameters<typeof insertSnippet>[2]) => {
    const r = insertSnippet(value.details, sel, snippet);
    onChange({ ...value, details: r.text }); setSel(r.cursor); setForced(r.cursor);
  };
  const image = async () => {
    setError(null); setBusy(true);
    try { const id = await pickAndUpload(api.admin.uploadImage); if (id) apply({ before: `![Bild](dmzimg:${id})\n`, line: true }); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Das Bild konnte nicht hochgeladen werden.'); } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={{ gap: 8 }}>
        {TOOLS.map((t) => <Button key={t.label} label={t.label} kind="outline" onPress={() => apply(t.snippet)} style={{ paddingHorizontal: 12, minHeight: touch }} />)}
        <Button label="Bild" icon="plus" kind="outline" busy={busy} onPress={image} style={{ paddingHorizontal: 12, minHeight: touch }} />
      </ScrollView>
      <TextInput accessibilityLabel={tr('Ausführlicher Text (Detailseite)')} value={value.details} multiline autoCapitalize="sentences" autoCorrect maxLength={8000}
        onChangeText={(t) => { onChange({ ...value, details: t }); setForced(undefined); }}
        onSelectionChange={(e) => setSel(e.nativeEvent.selection)} selection={forced}
        placeholder={tr('Was sollen Interessierte auf der Detailseite lesen? Ablauf, Anmeldung, Hintergrund …')} placeholderTextColor={colors.muted}
        style={{ minHeight: 180, textAlignVertical: 'top', padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, color: colors.text, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 }} />
      <Text v="caption" color={colors.muted}>Überschrift mit ##, fett mit **Text**, Liste mit - am Zeilenanfang, Zitat mit &gt;. Die Vorschau zeigt, wie es aussieht.</Text>
      <InlineError message={error} />
    </View>
  );
}

/** Regelmäßig automatisch nach oben holen (README Abschnitt 6). */
export function RepeatFields({ value, onChange }: { value: RichForm; onChange: (v: RichForm) => void }) {
  const { colors } = useTheme();
  const set = (patch: Partial<RichForm>) => onChange({ ...value, ...patch });
  return (
    <View style={{ gap: 12 }}>
      <Select<string> label="Regelmäßig automatisch nach oben holen" value={value.repeatDays} onChange={(v) => set({ repeatDays: v, nextDate: v && !value.nextDate ? quickDates()[0].value : value.nextDate })}
        options={REPEAT_OPTIONS.map((d) => ({ value: d, label: repeatLabel(d ? Number(d) : null) }))} />
      {value.repeatDays ? (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 3 }}><Field label="Das nächste Mal am" value={value.nextDate} onChangeText={(t) => set({ nextDate: autoFormatDate(t) })} keyboard="numeric" placeholder="TT.MM.JJJJ" maxLength={10} /></View>
            <View style={{ flex: 2 }}><Field label="Uhrzeit" value={value.nextTime} onChangeText={(t) => set({ nextTime: autoFormatTime(t) })} keyboard="numeric" placeholder="HH:MM" maxLength={5} /></View>
          </View>
          <QuickPicks options={quickDates()} value={value.nextDate} onPick={(v) => set({ nextDate: v })} />
          <Text v="caption" color={colors.muted}>Dann steht der Eintrag wieder ganz oben auf der Startseite und eine Nachricht geht raus, zum Beispiel jeden Freitagabend. Berliner Zeit.</Text>
        </>
      ) : null}
    </View>
  );
}
