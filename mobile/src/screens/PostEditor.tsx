import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { EditorScreen, FormSection, PreviewSheet, QuickPicks } from '../components/EditorKit';
import { useToast } from '../components/feedback';
import { Markdown } from '../components/Markdown';
import { PostCard } from '../components/PostCards';
import { DetailsEditor, MediaFields, RepeatFields, RichForm, richFormFrom, richFormToInput } from '../components/RichFields';
import { Button, Card, ConfirmDialog, ErrorState, Field, Loading, Notice, Select, Switch, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { autoFormatDate, autoFormatTime, detailsSummary, mediaSummary, quickDates, recentPlaces } from '../domain/editorForm';
import { richFromInput, repeatLabel } from '../domain/rich';
import { EVENT_CATEGORIES, FAMILY_CATEGORIES, kindLabel, visibilityLabel } from '../domain/rules';
import { berlinParts, berlinToIso, formatDate, parseDateInput, parseTimeInput } from '../domain/time';
import { EMPTY_RICH, Post, PostInput, PostKind, Visibility } from '../domain/types';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (iso: string) => { const p = berlinParts(iso); return `${pad(p.hour)}:${pad(p.minute)}`; };
const START_TIMES = ['18:00', '19:00', '20:00'].map((t) => ({ label: t, value: t }));

type Form = { kind: PostKind; title: string; body: string; visibility: Visibility; category: string; place: string; date: string; start: string; end: string; notify: boolean; rich: RichForm };
type SectionKey = 'when' | 'media' | 'details' | 'repeat';

const blank = (kind: PostKind): Form => ({
  kind, title: '', body: '', visibility: 'public', category: '', place: '',
  date: quickDates()[0].value, start: '19:00', end: '', notify: false, rich: richFormFrom(),
});

/**
 * Beitrag oder Termin anlegen und ändern, auf dem Handy in Abschnitten (README Abschnitt 6):
 * zuerst Art, Sichtbarkeit und das Wichtigste; Bild/Links/Video, ausführlicher Text und Wiederholung sind eingeklappt.
 * Unten fest: Vorschau und Veröffentlichen.
 */
export function PostEditor({ id, kind: initialKind }: { id?: string; kind?: PostKind }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const existing = useLoad<Post | null>(async () => (id ? (await api.admin.posts()).find((p) => p.id === id) ?? null : null), [api, id]);
  // Orte der letzten Termine als Schnellwahl; ein Fehler hier stört das Formular nicht, dann gibt es eben keine Vorschläge.
  const recent = useLoad<string[]>(async () => recentPlaces(await api.admin.posts()), [api]);

  const [form, setForm] = useState<Form>(() => blank(initialKind ?? 'news'));
  const [saved, setSaved] = useState<string>(() => JSON.stringify(blank(initialKind ?? 'news')));
  const [loaded, setLoaded] = useState(!id);
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ when: true, media: false, details: false, repeat: false });
  const [version, setVersion] = useState<number | null>(null);
  /** Bearbeitet gerade einen Entwurf (noch nicht veröffentlicht)? */
  const [isDraft, setIsDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'draft' | 'publish' | 'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [preview, setPreview] = useState(false);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const toggle = (k: SectionKey) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  useEffect(() => {
    const p = existing.data;
    if (!id || !p) return;
    const f: Form = {
      kind: p.kind, title: p.title, body: p.body, visibility: p.visibility, category: p.category ?? '', place: p.place ?? '',
      date: p.startsAt ? formatDate(p.startsAt) : quickDates()[0].value, start: p.startsAt ? hhmm(p.startsAt) : '19:00', end: p.endsAt ? hhmm(p.endsAt) : '',
      notify: false, rich: richFormFrom(p.rich),
    };
    setForm(f); setSaved(JSON.stringify(f)); setVersion(p.version); setIsDraft(!!p.draft); setLoaded(true);
  }, [existing.data, id]);

  const dirty = loaded && JSON.stringify(form) !== saved;
  const { kind } = form;
  const categoryOptions = kind === 'event' ? EVENT_CATEGORIES : kind === 'family' ? FAMILY_CATEGORIES : [];

  const buildInput = (): PostInput | string => {
    if (!form.title.trim()) return 'Bitte einen Titel eingeben.';
    let startsAt: string | null = null, endsAt: string | null = null;
    if (kind === 'event') {
      const d = parseDateInput(form.date); const s = parseTimeInput(form.start);
      if (!d) return 'Bitte das Datum als TT.MM.JJJJ eingeben, zum Beispiel 19.12.2026.';
      if (!s) return 'Bitte die Uhrzeit als HH:MM eingeben, zum Beispiel 19:00.';
      startsAt = berlinToIso(d[0], d[1], d[2], s[0], s[1]);
      if (!startsAt) return 'Diese Uhrzeit gibt es an dem Tag nicht (Zeitumstellung).';
      if (form.end.trim()) {
        const e = parseTimeInput(form.end);
        if (!e) return 'Bitte das Ende als HH:MM eingeben oder leer lassen.';
        endsAt = berlinToIso(d[0], d[1], d[2], e[0], e[1]);
        if (!endsAt || endsAt < startsAt) return 'Das Ende liegt vor dem Beginn.';
      }
    }
    const richInput = richFormToInput(form.rich);
    if (typeof richInput === 'string') return richInput;
    return { rich: richInput, kind, title: form.title.trim(), body: form.body.trim(), visibility: form.visibility, startsAt, endsAt, place: kind === 'event' ? form.place.trim() || null : null, category: form.category || null, version, notify: form.notify };
  };

  /** Vorschau auch bei unfertiger Eingabe: was nicht passt, bleibt weg. */
  const previewPost = useMemo<Post>(() => {
    const d = parseDateInput(form.date); const s = parseTimeInput(form.start); const e = parseTimeInput(form.end);
    const startsAt = kind === 'event' && d && s ? berlinToIso(d[0], d[1], d[2], s[0], s[1]) : null;
    const endsAt = kind === 'event' && d && e ? berlinToIso(d[0], d[1], d[2], e[0], e[1]) : null;
    const rich = richFormToInput(form.rich);
    return {
      id: 'vorschau', kind, title: form.title.trim() || tr('Titel'), body: form.body.trim(), visibility: form.visibility, publishedAt: new Date().toISOString(),
      startsAt, endsAt, place: kind === 'event' ? form.place.trim() || null : null, category: form.category || null, version: 0, reactionCount: 0, reacted: false,
      rich: typeof rich === 'string' ? { ...EMPTY_RICH, imageId: form.rich.imageId, details: form.rich.details.trim() || null } : richFromInput(rich),
    };
  }, [form, kind]);

  /** Speichern: als Entwurf (nur in der Verwaltung sichtbar) oder veröffentlichen; ein Entwurf wird dabei veröffentlicht. */
  const save = async (asDraft: boolean) => {
    setError(null);
    const built = buildInput();
    if (typeof built === 'string') { setError(built); return; }
    const input: PostInput = { ...built, draft: asDraft, notify: asDraft ? false : built.notify };
    setBusy(asDraft ? 'draft' : 'publish');
    try {
      if (id) await api.admin.updatePost(id, input); else await api.admin.createPost(input);
      toast.notify(asDraft ? 'Als Entwurf gespeichert. Du findest ihn in der Verwaltung unter „Entwürfe“.'
        : id && !isDraft ? 'Änderung gespeichert.' : form.visibility === 'members' ? 'Veröffentlicht für aktive Mitglieder.' : 'Veröffentlicht.');
      setSaved(JSON.stringify(form)); nav.pop();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Das hat nicht geklappt. Bitte erneut versuchen.'); } finally { setBusy(null); }
  };

  const remove = async () => {
    setConfirmDelete(false); setBusy('delete');
    try { await api.admin.deletePost(id!); toast.notify('Gelöscht.'); nav.pop(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Löschen hat nicht geklappt.'); } finally { setBusy(null); }
  };

  // Nachricht aufs Handy gibt es beim ersten Veröffentlichen: neu oder aus einem Entwurf.
  const canNotify = !id || isDraft;
  const heading = id && isDraft ? 'Entwurf bearbeiten' : id ? 'Eintrag bearbeiten' : kind === 'event' ? 'Neuer Termin' : kind === 'family' ? 'Neue Familiennachricht' : kind === 'condolence' ? 'Neue Trauernachricht' : 'Neuer Beitrag';
  const whenSummary = [form.date, form.start ? tr('{0} Uhr', form.start) : null, form.place.trim() || null].filter(Boolean).join(' · ');
  let step = 0;

  return (
    <EditorScreen title={heading} dirty={dirty} error={error}
      footer={loaded ? (
        <>
          <Button label="Vorschau" kind="outline" onPress={() => setPreview(true)} style={{ paddingHorizontal: 12 }} />
          {!id || isDraft ? <Button label="Entwurf" kind="outline" busy={busy === 'draft'} disabled={!!busy} accessibilityLabel={tr('Als Entwurf speichern')} onPress={() => save(true)} style={{ paddingHorizontal: 12 }} /> : null}
          <Button label={id && !isDraft ? 'Speichern' : 'Veröffentlichen'} busy={busy === 'publish'} disabled={!!busy} onPress={() => save(false)} style={{ flex: 1 }} />
        </>
      ) : null}>
      {existing.loading && id ? <Loading /> : null}
      {existing.error ? <ErrorState message={existing.error} onRetry={existing.reload} /> : null}
      {id && existing.data === null && !existing.loading && !existing.error ? <ErrorState message="Der Eintrag existiert nicht mehr." onRetry={nav.pop} /> : null}
      {loaded ? (
        <>
          <FormSection step={++step} title="Worum geht es?" open>
            {!id ? <Select<PostKind> label="Art" value={kind} onChange={(k) => set({ kind: k, category: '' })}
              options={(['news', 'event', 'family', 'condolence'] as PostKind[]).map((k) => ({ value: k, label: kindLabel[k] }))} /> : null}
            <Field label="Titel" value={form.title} onChangeText={(t) => set({ title: t })} autoCapitalize="sentences" autoCorrect maxLength={200}
              placeholder={kind === 'event' ? 'z. B. Freitagsgespräch' : kind === 'family' ? 'z. B. Hochzeit von Ayşe und Murat' : kind === 'condolence' ? 'Name der verstorbenen Person' : 'z. B. Neuer Kurs ab Januar'} />
            <Field label={kind === 'condolence' ? 'Details (Totengebet, Ort)' : 'Kurztext für die Karte'} value={form.body} onChangeText={(t) => set({ body: t })} multiline autoCapitalize="sentences" autoCorrect maxLength={4000}
              hint={kind === 'condolence' ? undefined : 'Zwei, drei Sätze. Mehr passt in den ausführlichen Text weiter unten.'} />
            {categoryOptions.length ? (
              <Select<string> label={kind === 'event' ? 'Kategorie' : 'Anlass'} value={form.category} onChange={(c) => set({ category: c })}
                options={[{ value: '', label: kind === 'event' ? 'Keine Kategorie' : 'Allgemein' }, ...categoryOptions.map((c) => ({ value: c, label: c }))]} />
            ) : null}
            <Select<Visibility> label="Wer darf das sehen?" value={form.visibility} onChange={(v) => set({ visibility: v })}
              options={[{ value: 'public', label: visibilityLabel.public }, { value: 'members', label: visibilityLabel.members }]} />
            {form.visibility === 'members' ? <Notice text="Nur angemeldete, aktive Mitglieder sehen diesen Eintrag. Alle anderen sehen ihn nicht." /> : null}
          </FormSection>

          {kind === 'event' ? (
            <FormSection step={++step} title="Wann und wo?" summary={whenSummary} open={open.when} onToggle={() => toggle('when')}>
              <Field label="Datum" value={form.date} onChangeText={(t) => set({ date: autoFormatDate(t) })} keyboard="numeric" placeholder="TT.MM.JJJJ" maxLength={10} />
              <QuickPicks options={quickDates()} value={form.date} onPick={(v) => set({ date: v })} />
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}><Field label="Beginn" value={form.start} onChangeText={(t) => set({ start: autoFormatTime(t) })} keyboard="numeric" placeholder="HH:MM" maxLength={5} /></View>
                <View style={{ flex: 1 }}><Field label="Ende (optional)" value={form.end} onChangeText={(t) => set({ end: autoFormatTime(t) })} keyboard="numeric" placeholder="HH:MM" maxLength={5} /></View>
              </View>
              <QuickPicks options={START_TIMES} value={form.start} onPick={(v) => set({ start: v })} />
              <Field label="Ort" value={form.place} onChangeText={(t) => set({ place: t })} autoCapitalize="sentences" maxLength={200} />
              <QuickPicks options={(recent.data ?? []).map((p) => ({ label: p, value: p }))} value={form.place} onPick={(v) => set({ place: v })} />
              <Text v="caption" color={colors.muted}>Ziffern reichen: 19122026 wird 19.12.2026, 1930 wird 19:30. Berliner Zeit.</Text>
            </FormSection>
          ) : null}

          <FormSection step={++step} title="Bild, Links, Video" summary={mediaSummary(form.rich)} open={open.media} onToggle={() => toggle('media')}>
            <MediaFields value={form.rich} onChange={(r) => set({ rich: r })} />
          </FormSection>

          <FormSection step={++step} title="Ausführlicher Text" summary={tr('Für die Detailseite · {0}', detailsSummary(form.rich.details))} open={open.details} onToggle={() => toggle('details')}>
            <DetailsEditor value={form.rich} onChange={(r) => set({ rich: r })} />
          </FormSection>

          {isDraft ? <Notice icon="edit" text="Entwurf: nur die Verwaltung sieht ihn. Mit „Veröffentlichen“ erscheint er für alle, die ihn sehen dürfen." /> : null}

          <FormSection step={++step} title="Erinnerung und Wiederholung" summary={[canNotify && form.notify ? tr('Nachricht aufs Handy') : null, repeatLabel(form.rich.repeatDays ? Number(form.rich.repeatDays) : null)].filter(Boolean).join(' · ')}
            open={open.repeat} onToggle={() => toggle('repeat')}>
            {canNotify ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text v="bodyLg" style={{ fontWeight: '500' }}>Nachricht aufs Handy senden</Text>
                  <Text v="caption" color={colors.muted}>{tr(form.visibility === 'members' ? 'Geht nur an aktive Mitglieder.' : 'Geht an alle, die Nachrichten eingeschaltet haben.')} {tr('Erst beim Veröffentlichen, nicht beim Entwurf.')}</Text>
                </View>
                <Switch label="Nachricht aufs Handy senden" value={form.notify} onChange={(v) => set({ notify: v })} />
              </View>
            ) : null}
            <RepeatFields value={form.rich} onChange={(r) => set({ rich: r })} />
          </FormSection>

          {id ? <Button label={isDraft ? 'Entwurf löschen' : 'Eintrag löschen'} kind="danger" busy={busy === 'delete'} disabled={!!busy} onPress={() => setConfirmDelete(true)} /> : null}
        </>
      ) : null}
      <ConfirmDialog visible={confirmDelete} title="Eintrag löschen?" message="Der Eintrag verschwindet für alle. Das lässt sich nicht rückgängig machen." confirmLabel="Löschen" onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
      <PreviewSheet visible={preview} onClose={() => setPreview(false)}>
        <Text v="label" color={colors.muted}>Auf der Startseite</Text>
        <PostCard post={previewPost} onReact={() => undefined} />
        {previewPost.rich.details || previewPost.rich.links.length || previewPost.rich.youtubeId ? (
          <>
            <Text v="label" color={colors.muted} style={{ marginTop: 8 }}>Auf der Detailseite</Text>
            <Card style={{ gap: 10 }}>
              {previewPost.rich.details ? <Markdown source={previewPost.rich.details} /> : null}
              {previewPost.rich.youtubeId ? <Text v="small" color={colors.muted}>{tr('▶ Video')}</Text> : null}
              {previewPost.rich.links.map((l, i) => <Text key={i} v="small" color={colors.brand}>{l.title || l.url}</Text>)}
            </Card>
          </>
        ) : null}
        {form.visibility === 'members' ? <Notice text="Nur angemeldete, aktive Mitglieder sehen diesen Eintrag. Alle anderen sehen ihn nicht." /> : null}
      </PreviewSheet>
    </EditorScreen>
  );
}
