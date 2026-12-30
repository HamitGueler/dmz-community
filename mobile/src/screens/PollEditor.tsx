import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { EditorScreen, FormSection, QuickPicks } from '../components/EditorKit';
import { useToast } from '../components/feedback';
import { Icon } from '../components/Icon';
import { PollResults, votersText } from '../components/PollCard';
import { Button, ConfirmDialog, ErrorState, Field, Loading, Notice, Select, Switch, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { autoFormatDate, autoFormatTime, quickDates } from '../domain/editorForm';
import { MAX_OPTIONS, MIN_OPTIONS, pollInputError } from '../domain/polls';
import { visibilityLabel } from '../domain/rules';
import { berlinToIso, formatDate, formatTime, parseDateInput, parseTimeInput, weekdayName } from '../domain/time';
import { Poll, PollInput, Visibility } from '../domain/types';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { space, touch } from '../theme';
import { useTheme } from '../theme/appearance';

type Option = { key: string; id: string | null; text: string };
type Form = {
  question: string; description: string; options: Option[]; visibility: Visibility; multipleChoice: boolean; showResults: boolean;
  endDate: string; endTime: string; closed: boolean; notify: boolean;
};

let keySeq = 0;
const newOption = (text = ''): Option => ({ key: `n${++keySeq}`, id: null, text });
const blank = (): Form => ({
  question: '', description: '', options: [newOption(), newOption()], visibility: 'members', multipleChoice: false, showResults: true,
  endDate: '', endTime: '20:00', closed: false, notify: false,
});

/** Datum als Antwort: „Freitag, 18.12.2026“ (Wochentag statt „Morgen“, damit die Antwort auch später stimmt). */
function dateAnswer(value: string): string {
  const d = parseDateInput(value);
  if (!d) return value;
  return `${weekdayName(new Date(Date.UTC(d[0], d[1], d[2])).getUTCDay())}, ${value}`;
}

/** Vorlage Themenwunsch; füllt nur die Felder, alles bleibt änderbar. Termine fragt man mit einer normalen Umfrage ab (Datum-Antworten unten). */
function templates(): { label: string; value: string; apply: (f: Form) => Form }[] {
  return [
    { label: tr('Themenwunsch'), value: 'thema', apply: (f) => ({ ...f, question: tr('Welches Thema wünscht ihr euch?'), multipleChoice: false, options: [newOption(), newOption(), newOption()] }) },
  ];
}

/**
 * Umfrage anlegen und ändern (README, Abschnitt 18): Frage, Antworten, wer sie sieht, Mehrfachauswahl, ob Teilnehmende das Ergebnis sehen,
 * optionales Ende. Beim Bearbeiten steht das aktuelle Ergebnis oben; entfernte Antworten verlieren ihre Stimmen.
 * Als Entwurf speicherbar: keine Abstimmung und keine Nachricht bis zum Veröffentlichen.
 */
export function PollEditor({ id }: { id?: string }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const existing = useLoad<Poll | null>(async () => (id ? (await api.admin.polls()).find((p) => p.id === id) ?? null : null), [api, id]);

  const [form, setForm] = useState<Form>(blank);
  const [saved, setSaved] = useState(() => JSON.stringify(form));
  const [loaded, setLoaded] = useState(!id);
  const [version, setVersion] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Bearbeitet gerade einen Entwurf (noch nicht veröffentlicht)? */
  const [isDraft, setIsDraft] = useState(false);
  const [busy, setBusy] = useState<'draft' | 'publish' | 'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openMore, setOpenMore] = useState(!!id);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    const p = existing.data;
    if (!id || !p) return;
    const f: Form = {
      question: p.question, description: p.description ?? '', options: p.options.map((o) => ({ key: o.id, id: o.id, text: o.text })),
      visibility: p.visibility, multipleChoice: p.multipleChoice, showResults: p.showResults,
      endDate: p.closesAt ? formatDate(p.closesAt) : '', endTime: p.closesAt ? formatTime(p.closesAt) : '20:00', closed: p.closed && !(p.closesAt && new Date(p.closesAt).getTime() <= Date.now()), notify: !!p.draft,
    };
    setForm(f); setSaved(JSON.stringify(f)); setVersion(p.version); setIsDraft(!!p.draft); setLoaded(true);
  }, [existing.data, id]);

  const dirty = loaded && JSON.stringify(form) !== saved;
  // Nachricht aufs Handy gibt es beim ersten Veröffentlichen: neu oder aus einem Entwurf.
  const firstPublish = !id || isDraft;
  const setOption = (key: string, text: string) => set({ options: form.options.map((o) => (o.key === key ? { ...o, text } : o)) });
  const removeOption = (key: string) => set({ options: form.options.filter((o) => o.key !== key) });
  /** Neue Antwort; mit Text (z. B. Datum aus der Schnellwahl) füllt sie zuerst ein leeres Feld. */
  const addOption = (text = '') => {
    const empty = form.options.find((o) => !o.id && !o.text.trim());
    if (text && empty) { setOption(empty.key, text); return; }
    if (form.options.length < MAX_OPTIONS) set({ options: [...form.options, newOption(text)] });
  };
  const votesOf = (oid: string | null) => (oid ? existing.data?.options.find((o) => o.id === oid)?.votes ?? 0 : 0);

  const buildInput = (asDraft: boolean): PollInput | string => {
    let closesAt: string | null = null;
    if (form.endDate.trim()) {
      const d = parseDateInput(form.endDate); const t = parseTimeInput(form.endTime || '20:00');
      if (!d) return 'Bitte das Ende als TT.MM.JJJJ eingeben oder leer lassen.';
      if (!t) return 'Bitte die Uhrzeit als HH:MM eingeben.';
      closesAt = berlinToIso(d[0], d[1], d[2], t[0], t[1]);
      if (!closesAt) return 'Diese Uhrzeit gibt es an dem Tag nicht (Zeitumstellung).';
    }
    const input: PollInput = {
      question: form.question.trim(), description: form.description.trim() || null, visibility: form.visibility, multipleChoice: form.multipleChoice,
      showResults: form.showResults, closesAt, closed: form.closed, version, notify: !asDraft && firstPublish && form.notify, draft: asDraft,
      options: form.options.filter((o) => o.text.trim()).map((o) => ({ id: o.id, text: o.text.trim() })),
    };
    return pollInputError(input) ?? input;
  };

  /** Speichern: als Entwurf (nur in der Verwaltung sichtbar) oder veröffentlichen; ein Entwurf wird dabei veröffentlicht. */
  const save = async (asDraft: boolean) => {
    setError(null);
    const input = buildInput(asDraft);
    if (typeof input === 'string') { setError(tr(input)); return; }
    setBusy(asDraft ? 'draft' : 'publish');
    try {
      if (id) await api.admin.updatePoll(id, input); else await api.admin.createPoll(input);
      toast.notify(asDraft ? 'Als Entwurf gespeichert. Du findest ihn in der Verwaltung unter „Entwürfe“.'
        : !firstPublish ? 'Umfrage gespeichert.' : form.visibility === 'members' ? 'Umfrage veröffentlicht für aktive Mitglieder.' : 'Umfrage veröffentlicht.');
      setSaved(JSON.stringify(form)); nav.pop();
    } catch (e) { setError(e instanceof ApiError ? e.message : tr('Das hat nicht geklappt. Bitte erneut versuchen.')); } finally { setBusy(null); }
  };

  const remove = async () => {
    setConfirmDelete(false); setBusy('delete');
    try { await api.admin.deletePoll(id!); toast.notify(isDraft ? 'Entwurf gelöscht.' : 'Umfrage gelöscht.'); nav.pop(); }
    catch (e) { setError(e instanceof ApiError ? e.message : tr('Löschen hat nicht geklappt.')); } finally { setBusy(null); }
  };

  const filled = form.options.filter((o) => o.text.trim()).length;
  const moreSummary = [tr(visibilityLabel[form.visibility]), form.multipleChoice ? tr('mehrere Antworten') : tr('eine Antwort'), form.endDate ? tr('bis {0}', form.endDate) : null].filter(Boolean).join(' · ');

  return (
    <EditorScreen title={id && isDraft ? 'Entwurf bearbeiten' : id ? 'Umfrage bearbeiten' : 'Neue Umfrage'} dirty={dirty} error={error}
      footer={loaded ? (
        <>
          {firstPublish ? <Button label="Entwurf" kind="outline" busy={busy === 'draft'} disabled={!!busy} accessibilityLabel={tr('Als Entwurf speichern')} onPress={() => save(true)} style={{ paddingHorizontal: 12 }} /> : null}
          <Button label={firstPublish ? 'Veröffentlichen' : 'Speichern'} busy={busy === 'publish'} disabled={!!busy} onPress={() => save(false)} style={{ flex: 1 }} />
        </>
      ) : null}>
      {existing.loading && id ? <Loading /> : null}
      {existing.error ? <ErrorState message={existing.error} onRetry={existing.reload} /> : null}
      {id && existing.data === null && !existing.loading && !existing.error ? <ErrorState message="Die Umfrage existiert nicht mehr." onRetry={nav.pop} /> : null}
      {loaded ? (
        <>
          {isDraft ? <Notice icon="edit" text="Entwurf: nur die Verwaltung sieht ihn. Mit „Veröffentlichen“ erscheint er für alle, die ihn sehen dürfen." /> : null}
          {existing.data && !isDraft ? (
            <FormSection title={tr('Ergebnis · {0}', votersText(existing.data.voters ?? 0))} open>
              {(existing.data.voters ?? 0) > 0 ? <PollResults poll={existing.data} /> : <Text v="small" color={colors.muted}>Noch hat niemand abgestimmt.</Text>}
              <Text v="caption" color={colors.muted}>{tr('Prozent der Teilnehmenden; bei mehreren Antworten kann die Summe über 100 liegen.')}</Text>
            </FormSection>
          ) : null}

          <FormSection step={1} title="Frage" open>
            {!id ? (
              <View style={{ gap: 6 }}>
                <Text v="small" color={colors.muted} style={{ fontWeight: '600' }}>Vorlage</Text>
                <QuickPicks options={templates()} value="" onPick={(v) => { const t = templates().find((x) => x.value === v); if (t) setForm((f) => t.apply(f)); }} />
              </View>
            ) : null}
            <Field label="Frage" value={form.question} onChangeText={(t) => set({ question: t })} autoCapitalize="sentences" autoCorrect maxLength={200} placeholder="z. B. Welcher Abend passt euch?" />
            <Field label="Erklärung (optional)" value={form.description} onChangeText={(t) => set({ description: t })} multiline autoCapitalize="sentences" autoCorrect maxLength={1000}
              hint="Ein, zwei Sätze, worum es geht." />
          </FormSection>

          <FormSection step={2} title="Antworten" summary={tr('{0} Antworten', filled)} open>
            {form.options.map((o, i) => (
              <View key={o.key} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Field label={tr('Antwort {0}', i + 1) + (o.id && votesOf(o.id) > 0 ? ` · ${votersText(votesOf(o.id))}` : '')} value={o.text} onChangeText={(t) => setOption(o.key, t)} autoCapitalize="sentences" autoCorrect maxLength={120} />
                </View>
                {form.options.length > MIN_OPTIONS ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={tr('Antwort {0} entfernen', i + 1)} onPress={() => removeOption(o.key)}
                    style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="trash" size={20} color={colors.muted} />
                  </Pressable>
                ) : null}
              </View>
            ))}
            {form.options.length < MAX_OPTIONS ? <Button label="Antwort hinzufügen" kind="outline" icon="plus" onPress={() => addOption()} /> : null}
            <View style={{ gap: 6 }}>
              <Text v="caption" color={colors.muted}>Datum als Antwort hinzufügen (für Terminfindung):</Text>
              <QuickPicks options={quickDates().map((d) => ({ label: d.label, value: dateAnswer(d.value) }))} value="" onPick={(v) => addOption(v)} />
            </View>
            {id && existing.data && (existing.data.voters ?? 0) > 0 ? <Notice icon="clock" text="Wer eine Antwort entfernt, löscht auch ihre Stimmen. Text ändern geht, die Stimmen bleiben." /> : null}
          </FormSection>

          <FormSection step={3} title="Wer, wie, wie lange?" summary={moreSummary} open={openMore} onToggle={() => setOpenMore((x) => !x)}>
            <Select<Visibility> label="Wer darf das sehen?" value={form.visibility} onChange={(v) => set({ visibility: v })}
              options={[{ value: 'public', label: visibilityLabel.public }, { value: 'members', label: visibilityLabel.members }]} />
            <Text v="caption" color={colors.muted} style={{ marginTop: -space.sm }}>Abstimmen können immer nur angemeldete, aktive Mitglieder.</Text>
            <ToggleRow label="Mehrere Antworten erlauben" hint="Sinnvoll bei Terminfindung: alle passenden Tage ankreuzen." value={form.multipleChoice} onChange={(v) => set({ multipleChoice: v })} />
            <ToggleRow label="Ergebnis für Teilnehmende" hint="Nach der eigenen Stimme sehen sie den Zwischenstand. Aus: nur die Verwaltung sieht es." value={form.showResults} onChange={(v) => set({ showResults: v })} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 3 }}><Field label="Ende (optional)" value={form.endDate} onChangeText={(t) => set({ endDate: autoFormatDate(t) })} keyboard="numeric" placeholder="TT.MM.JJJJ" maxLength={10} /></View>
              <View style={{ flex: 2 }}><Field label="Uhrzeit" value={form.endTime} onChangeText={(t) => set({ endTime: autoFormatTime(t) })} keyboard="numeric" placeholder="HH:MM" maxLength={5} /></View>
            </View>
            <QuickPicks options={[{ label: tr('Kein Ende'), value: '' }, ...quickDates()]} value={form.endDate} onPick={(v) => set({ endDate: v })} />
            {id && !isDraft ? <ToggleRow label="Umfrage beenden" hint="Danach kann niemand mehr abstimmen; Teilnehmende sehen das Ergebnis, wenn es oben erlaubt ist." value={form.closed} onChange={(v) => set({ closed: v })} /> : null}
            {firstPublish ? <ToggleRow label="Nachricht aufs Handy senden" hint={tr(form.visibility === 'members' ? 'Geht nur an aktive Mitglieder.' : 'Geht an alle, die Nachrichten eingeschaltet haben.') + ' ' + tr('Erst beim Veröffentlichen, nicht beim Entwurf.')} value={form.notify} onChange={(v) => set({ notify: v })} /> : null}
          </FormSection>

          {id ? <Button label={isDraft ? 'Entwurf löschen' : 'Umfrage löschen'} kind="danger" busy={busy === 'delete'} disabled={!!busy} onPress={() => setConfirmDelete(true)} /> : null}
        </>
      ) : null}
      <ConfirmDialog visible={confirmDelete} title="Umfrage löschen?" message="Die Umfrage und alle Stimmen verschwinden. Das lässt sich nicht rückgängig machen." confirmLabel="Löschen" onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
    </EditorScreen>
  );
}

export function ToggleRow({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text v="bodyLg" style={{ fontWeight: '500' }}>{label}</Text>
        <Text v="caption" color={colors.muted}>{hint}</Text>
      </View>
      <Switch label={label} value={value} onChange={onChange} />
    </View>
  );
}
