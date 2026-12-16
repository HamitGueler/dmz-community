import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { RichFields, RichForm, richFormFrom, richFormToInput } from '../components/RichFields';
import { Button, ConfirmDialog, ErrorState, Field, InlineError, Loading, Notice, Select, Switch, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { EVENT_CATEGORIES, FAMILY_CATEGORIES, kindLabel, visibilityLabel } from '../domain/rules';
import { berlinParts, berlinToIso, formatDate, parseDateInput, parseTimeInput, todayKey } from '../domain/time';
import { Post, PostInput, PostKind, Visibility } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (iso: string) => { const p = berlinParts(iso); return `${pad(p.hour)}:${pad(p.minute)}`; };

/** Beitrag oder Termin anlegen und ändern. Wichtigste Frage: wer darf es sehen (öffentlich oder nur aktive Mitglieder). */
export function PostEditor({ id, kind: initialKind }: { id?: string; kind?: PostKind }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const existing = useLoad<Post | null>(async () => (id ? (await api.admin.posts()).find((p) => p.id === id) ?? null : null), [api, id]);

  const [loaded, setLoaded] = useState(!id);
  const [kind, setKind] = useState<PostKind>(initialKind ?? 'news');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [category, setCategory] = useState('');
  const [place, setPlace] = useState('');
  const [date, setDate] = useState(() => { const p = berlinParts(Date.now()); return `${pad(p.day)}.${pad(p.month0 + 1)}.${p.year}`; });
  const [start, setStart] = useState('19:00');
  const [end, setEnd] = useState('');
  const [notify, setNotify] = useState(false);
  const [rich, setRich] = useState<RichForm>(() => richFormFrom());
  const [version, setVersion] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const p = existing.data;
    if (!id || !p) return;
    setKind(p.kind); setTitle(p.title); setBody(p.body); setVisibility(p.visibility); setCategory(p.category ?? ''); setPlace(p.place ?? ''); setVersion(p.version); setRich(richFormFrom(p.rich));
    if (p.startsAt) { setDate(formatDate(p.startsAt)); setStart(hhmm(p.startsAt)); }
    setEnd(p.endsAt ? hhmm(p.endsAt) : '');
    setLoaded(true);
  }, [existing.data, id]);

  const categoryOptions = kind === 'event' ? EVENT_CATEGORIES : kind === 'family' ? FAMILY_CATEGORIES : [];

  const buildInput = (): PostInput | string => {
    if (!title.trim()) return 'Bitte einen Titel eingeben.';
    let startsAt: string | null = null, endsAt: string | null = null;
    if (kind === 'event') {
      const d = parseDateInput(date); const s = parseTimeInput(start);
      if (!d) return 'Bitte das Datum als TT.MM.JJJJ eingeben, zum Beispiel 19.12.2026.';
      if (!s) return 'Bitte die Uhrzeit als HH:MM eingeben, zum Beispiel 19:00.';
      startsAt = berlinToIso(d[0], d[1], d[2], s[0], s[1]);
      if (!startsAt) return 'Diese Uhrzeit gibt es an dem Tag nicht (Zeitumstellung).';
      if (end.trim()) {
        const e = parseTimeInput(end);
        if (!e) return 'Bitte das Ende als HH:MM eingeben oder leer lassen.';
        endsAt = berlinToIso(d[0], d[1], d[2], e[0], e[1]);
        if (!endsAt || endsAt < startsAt) return 'Das Ende liegt vor dem Beginn.';
      }
    }
    const richInput = richFormToInput(rich);
    if (typeof richInput === 'string') return richInput;
    return { rich: richInput, kind, title: title.trim(), body: body.trim(), visibility, startsAt, endsAt, place: kind === 'event' ? place.trim() || null : null, category: category || null, version, notify };
  };

  const save = async () => {
    setError(null);
    const input = buildInput();
    if (typeof input === 'string') { setError(input); return; }
    setBusy(true);
    try {
      if (id) await api.admin.updatePost(id, input); else await api.admin.createPost(input);
      toast.notify(id ? 'Änderung gespeichert.' : visibility === 'members' ? 'Veröffentlicht für aktive Mitglieder.' : 'Veröffentlicht.');
      nav.pop();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Das hat nicht geklappt. Bitte erneut versuchen.'); } finally { setBusy(false); }
  };

  const remove = async () => {
    setConfirmDelete(false); setBusy(true);
    try { await api.admin.deletePost(id!); toast.notify('Gelöscht.'); nav.pop(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Löschen hat nicht geklappt.'); } finally { setBusy(false); }
  };

  const heading = id ? 'Eintrag bearbeiten' : kind === 'event' ? 'Neuer Termin' : kind === 'family' ? 'Neue Familiennachricht' : kind === 'condolence' ? 'Neue Trauernachricht' : 'Neuer Beitrag';

  return (
    <Screen header={<SubHeader title={heading} onBack={nav.pop} />}>
      {existing.loading && id ? <Loading /> : null}
      {existing.error ? <ErrorState message={existing.error} onRetry={existing.reload} /> : null}
      {id && existing.data === null && !existing.loading && !existing.error ? <ErrorState message="Der Eintrag existiert nicht mehr." onRetry={nav.pop} /> : null}
      {loaded ? (
        <View style={{ gap: 16, paddingTop: 6 }}>
          <Select<Visibility> label="Wer darf das sehen?" value={visibility} onChange={setVisibility}
            options={[{ value: 'public', label: visibilityLabel.public }, { value: 'members', label: visibilityLabel.members }]} />
          {visibility === 'members' ? <Notice text="Nur angemeldete, aktive Mitglieder sehen diesen Eintrag. Alle anderen sehen ihn nicht." /> : null}
          {!id ? <Select<PostKind> label="Art" value={kind} onChange={(k) => { setKind(k); setCategory(''); }}
            options={(['news', 'event', 'family', 'condolence'] as PostKind[]).map((k) => ({ value: k, label: kindLabel[k] }))} /> : null}
          <Field label="Titel" value={title} onChangeText={setTitle} autoCapitalize="sentences" maxLength={200} />
          <Field label={kind === 'condolence' ? 'Details (Totengebet, Ort)' : 'Text'} value={body} onChangeText={setBody} multiline autoCapitalize="sentences" maxLength={4000} />
          {categoryOptions.length ? (
            <Select<string> label={kind === 'event' ? 'Kategorie' : 'Anlass'} value={category} onChange={setCategory}
              options={[{ value: '', label: kind === 'event' ? 'Keine Kategorie' : 'Allgemein' }, ...categoryOptions.map((c) => ({ value: c, label: c }))]} />
          ) : null}
          {kind === 'event' ? (
            <View style={{ gap: 16 }}>
              <Field label="Datum" value={date} onChangeText={setDate} keyboard="numeric" placeholder="TT.MM.JJJJ" />
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}><Field label="Beginn" value={start} onChangeText={setStart} keyboard="numeric" placeholder="HH:MM" /></View>
                <View style={{ flex: 1 }}><Field label="Ende (optional)" value={end} onChangeText={setEnd} keyboard="numeric" placeholder="HH:MM" /></View>
              </View>
              <Field label="Ort" value={place} onChangeText={setPlace} autoCapitalize="sentences" maxLength={200} />
              <Text v="caption" color={colors.muted}>Zeiten in Berliner Zeit. Heute ist der {todayKey().split('-').reverse().join('.')}.</Text>
            </View>
          ) : null}
          <RichFields value={rich} onChange={setRich} />
          {!id ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text v="bodyLg" style={{ fontWeight: '500' }}>Nachricht aufs Handy senden</Text>
                <Text v="caption" color={colors.muted}>{visibility === 'members' ? 'Geht nur an aktive Mitglieder.' : 'Geht an alle, die Nachrichten eingeschaltet haben.'}</Text>
              </View>
              <Switch label="Nachricht aufs Handy senden" value={notify} onChange={setNotify} />
            </View>
          ) : null}
          <InlineError message={error} />
          <Button label={id ? 'Speichern' : 'Veröffentlichen'} busy={busy} onPress={save} />
          {id ? <Button label="Löschen" kind="danger" disabled={busy} onPress={() => setConfirmDelete(true)} /> : null}
        </View>
      ) : null}
      <ConfirmDialog visible={confirmDelete} title="Eintrag löschen?" message="Der Eintrag verschwindet für alle. Das lässt sich nicht rückgängig machen." confirmLabel="Löschen" onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
    </Screen>
  );
}
