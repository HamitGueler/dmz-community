import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { useSession } from '../auth/session';
import { ApiError } from '../data/api';
import { inputFromRich, isWebUrl, parseYoutube, repeatLabel } from '../domain/rich';
import { berlinParts, berlinToIso, formatDate, parseDateInput, parseTimeInput } from '../domain/time';
import { EMPTY_RICH, LinkItem, Rich, RichInput } from '../domain/types';
import { radius } from '../theme';
import { useTheme } from '../theme/appearance';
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

function Tool({ label, onPress }: { label: string; onPress: () => void }) {
  return <Button label={label} kind="outline" onPress={onPress} style={{ paddingHorizontal: 12, minHeight: 48 }} />;
}

/** Ausführlicher Text (Markdown), Titelbild, Links, YouTube und Wiederholung für Beiträge und Spendenaktionen. */
export function RichFields({ value, onChange }: { value: RichForm; onChange: (v: RichForm) => void }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const [busy, setBusy] = useState<'cover' | 'inline' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<RichForm>) => onChange({ ...value, ...patch });
  const add = (snippet: string) => set({ details: value.details + (value.details && !value.details.endsWith('\n') ? '\n' : '') + snippet });

  const upload = async (target: 'cover' | 'inline') => {
    setError(null); setBusy(target);
    try {
      const id = await pickAndUpload(api.admin.uploadImage);
      if (id) { if (target === 'cover') set({ imageId: id }); else add(`![Bild](dmzimg:${id})\n`); }
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Das Bild konnte nicht hochgeladen werden.'); } finally { setBusy(null); }
  };
  const cover = value.imageId ? api.imageUrl(value.imageId) : null;
  const setLink = (i: number, patch: Partial<LinkItem>) => set({ links: value.links.map((l, k) => (k === i ? { ...l, ...patch } : l)) });

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <Text v="small" color={colors.muted} style={{ fontWeight: '600' }}>Titelbild</Text>
        {cover ? <Image source={{ uri: cover }} accessibilityLabel={tr('Titelbild')} resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: colors.surfaceMuted }} /> : null}
        {value.imageId && !cover ? <Text v="small" color={colors.muted}>Bild ausgewählt.</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label={value.imageId ? 'Anderes Bild' : 'Bild auswählen'} kind="outline" busy={busy === 'cover'} onPress={() => upload('cover')} style={{ flex: 1 }} />
          {value.imageId ? <Button label="Entfernen" kind="danger" onPress={() => set({ imageId: null })} /> : null}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Field label="Ausführlicher Text (Detailseite)" value={value.details} onChangeText={(t) => set({ details: t })} multiline autoCapitalize="sentences" maxLength={8000}
          hint="Überschrift mit #, fett mit **Text**, Liste mit - am Zeilenanfang, Zitat mit >." />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Tool label="Überschrift" onPress={() => add('## ')} />
          <Tool label="Fett" onPress={() => add('**Text**')} />
          <Tool label="Liste" onPress={() => add('- ')} />
          <Tool label="Link" onPress={() => add('[Text](https://)')} />
          <Button label="Bild einfügen" kind="outline" busy={busy === 'inline'} onPress={() => upload('inline')} style={{ paddingHorizontal: 12, minHeight: 48 }} />
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text v="small" color={colors.muted} style={{ fontWeight: '600' }}>Links (Buch, Gelehrter, Anmeldung …)</Text>
        {value.links.map((l, i) => (
          <View key={i} style={{ gap: 8, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
            <Field label="Beschriftung" value={l.title ?? ''} onChangeText={(t) => setLink(i, { title: t })} autoCapitalize="sentences" maxLength={120} />
            <Field label="Adresse" value={l.url ?? ''} onChangeText={(t) => setLink(i, { url: t })} keyboard="default" placeholder="https://" />
            <Button label="Link entfernen" kind="danger" onPress={() => set({ links: value.links.filter((_, k) => k !== i) })} />
          </View>
        ))}
        {value.links.length < 8 ? <Button label="Link hinzufügen" kind="outline" onPress={() => set({ links: [...value.links, { title: '', url: '' }] })} /> : null}
      </View>

      <Field label="YouTube-Video (optional)" value={value.youtube} onChangeText={(t) => set({ youtube: t })} placeholder="https://www.youtube.com/watch?v=…" />

      <View style={{ gap: 12 }}>
        <Select<string> label="Regelmäßig automatisch nach oben holen" value={value.repeatDays} onChange={(v) => set({ repeatDays: v })}
          options={REPEAT_OPTIONS.map((d) => ({ value: d, label: repeatLabel(d ? Number(d) : null) }))} />
        {value.repeatDays ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 2 }}><Field label="Das nächste Mal am" value={value.nextDate} onChangeText={(t) => set({ nextDate: t })} keyboard="numeric" placeholder="TT.MM.JJJJ" /></View>
            <View style={{ flex: 1 }}><Field label="Uhrzeit" value={value.nextTime} onChangeText={(t) => set({ nextTime: t })} keyboard="numeric" placeholder="HH:MM" /></View>
          </View>
        ) : null}
        {value.repeatDays ? <Text v="caption" color={colors.muted}>Dann steht der Eintrag wieder ganz oben auf der Startseite und eine Nachricht geht raus, zum Beispiel jeden Freitagabend. Berliner Zeit.</Text> : null}
      </View>
      <InlineError message={error} />
    </View>
  );
}
