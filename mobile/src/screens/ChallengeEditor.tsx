import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { ChallengeProgress } from '../components/ChallengeCard';
import { EditorScreen, FormSection, QuickPicks } from '../components/EditorKit';
import { useToast } from '../components/feedback';
import { Button, ConfirmDialog, ErrorState, Field, Loading, Notice, Select, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { challengeInputError, challengeTemplates, challengeWhenText, COUNTER_UNITS, DURATION_PRESETS, formatCount, parseCount, participantsText, UNIT_PRESETS, unitLabel } from '../domain/challenges';
import { autoFormatDate, autoFormatTime, quickDates } from '../domain/editorForm';
import { visibilityLabel } from '../domain/rules';
import { berlinToIso, formatDate, formatTime, parseDateInput, parseTimeInput } from '../domain/time';
import { Challenge, ChallengeInput, Visibility } from '../domain/types';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { ToggleRow } from './PollEditor';

const OTHER = '__other';
type Form = {
  title: string; description: string; unitChoice: string; customUnit: string; goal: string; counter: boolean;
  startDate: string; endDate: string; endTime: string; visibility: Visibility; notify: boolean; notifyOnGoal: boolean;
};

const DAY = 24 * 60 * 60 * 1000;
/** „TT.MM.JJJJ“ plus n Tage, für die Dauer-Schnellwahl. */
function plusDays(date: string, days: number): string {
  const d = parseDateInput(date);
  if (!d) return '';
  return formatDate(new Date(Date.UTC(d[0], d[1], d[2], 12) + days * DAY).toISOString());
}

const blank = (): Form => {
  const today = formatDate(new Date().toISOString());
  return { title: '', description: '', unitChoice: 'Seiten', customUnit: '', goal: '', counter: false, startDate: today, endDate: plusDays(today, 21), endTime: '23:59',
    visibility: 'members', notify: true, notifyOnGoal: true };
};

/**
 * Gemeinde-Challenge anlegen und ändern (README, Abschnitt 19): Titel, Ziel mit Einheit, Zeitraum, Tippzähler, wer sie sieht,
 * Nachricht beim Veröffentlichen und beim Erreichen des Ziels. Als Entwurf speicherbar. Einträge der Mitglieder bleiben bei jeder Änderung erhalten.
 */
export function ChallengeEditor({ id }: { id?: string }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const existing = useLoad<Challenge | null>(async () => (id ? (await api.admin.challenges()).find((c) => c.id === id) ?? null : null), [api, id]);

  const [form, setForm] = useState<Form>(blank);
  const [saved, setSaved] = useState(() => JSON.stringify(form));
  const [loaded, setLoaded] = useState(!id);
  const [version, setVersion] = useState<number | null>(null);
  const [isDraft, setIsDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'draft' | 'publish' | 'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    const c = existing.data;
    if (!id || !c) return;
    const preset = (UNIT_PRESETS as readonly string[]).includes(c.unit);
    const f: Form = {
      title: c.title, description: c.description ?? '', unitChoice: preset ? c.unit : OTHER, customUnit: preset ? '' : c.unit, goal: formatCount(c.goal), counter: c.counter,
      startDate: formatDate(c.startsAt), endDate: formatDate(c.endsAt), endTime: formatTime(c.endsAt), visibility: c.visibility, notify: c.draft, notifyOnGoal: c.notifyOnGoal,
    };
    setForm(f); setSaved(JSON.stringify(f)); setVersion(c.version); setIsDraft(c.draft); setLoaded(true);
  }, [existing.data, id]);

  const dirty = loaded && JSON.stringify(form) !== saved;
  const unit = form.unitChoice === OTHER ? form.customUnit.trim() : form.unitChoice;
  const firstPublish = !id || isDraft;

  const buildInput = (asDraft: boolean): ChallengeInput | string => {
    const goal = parseCount(form.goal);
    if (goal === null) return 'Bitte ein Ziel von 1 bis 10.000.000 eingeben.';
    const sd = parseDateInput(form.startDate);
    if (!sd) return 'Bitte den Beginn als TT.MM.JJJJ eingeben.';
    const ed = parseDateInput(form.endDate); const et = parseTimeInput(form.endTime || '23:59');
    if (!ed) return 'Bitte das Ende als TT.MM.JJJJ eingeben.';
    if (!et) return 'Bitte die Uhrzeit als HH:MM eingeben.';
    const endsAt = berlinToIso(ed[0], ed[1], ed[2], et[0], et[1]);
    if (!endsAt) return 'Diese Uhrzeit gibt es an dem Tag nicht (Zeitumstellung).';
    // Beginn: unverändert bleibt der gespeicherte Zeitpunkt; heute bei einer neuen Challenge heißt „sofort“; sonst 0 Uhr Berliner Zeit.
    const original = existing.data;
    let startsAt: string | null;
    if (original && form.startDate === formatDate(original.startsAt)) startsAt = original.startsAt;
    else {
      startsAt = berlinToIso(sd[0], sd[1], sd[2], 0, 0);
      if (!original && startsAt && Date.parse(startsAt) <= Date.now()) startsAt = null;
    }
    const input: ChallengeInput = {
      title: form.title.trim(), description: form.description.trim() || null, unit, goal, startsAt, endsAt, visibility: form.visibility,
      counter: form.counter, notifyOnGoal: form.notifyOnGoal, version, notify: !asDraft && firstPublish && form.notify, draft: asDraft,
    };
    return challengeInputError(input, Date.now()) ?? input;
  };

  const save = async (asDraft: boolean) => {
    setError(null);
    const input = buildInput(asDraft);
    if (typeof input === 'string') { setError(tr(input)); return; }
    setBusy(asDraft ? 'draft' : 'publish');
    try {
      if (id) await api.admin.updateChallenge(id, input); else await api.admin.createChallenge(input);
      toast.notify(asDraft ? 'Als Entwurf gespeichert. Du findest ihn in der Verwaltung unter „Challenges“.'
        : id && !isDraft ? 'Challenge gespeichert.' : form.visibility === 'members' ? 'Challenge veröffentlicht für aktive Mitglieder.' : 'Challenge veröffentlicht.');
      setSaved(JSON.stringify(form)); nav.pop();
    } catch (e) { setError(e instanceof ApiError ? e.message : tr('Das hat nicht geklappt. Bitte erneut versuchen.')); } finally { setBusy(null); }
  };

  const remove = async () => {
    setConfirmDelete(false); setBusy('delete');
    try { await api.admin.deleteChallenge(id!); toast.notify('Challenge gelöscht.'); nav.pop(); }
    catch (e) { setError(e instanceof ApiError ? e.message : tr('Löschen hat nicht geklappt.')); } finally { setBusy(null); }
  };

  const unitOptions = [...UNIT_PRESETS.map((u) => ({ value: u as string, label: unitLabel(u) })), { value: OTHER, label: tr('Andere Einheit') }];
  const heading = id && isDraft ? 'Entwurf bearbeiten' : id ? 'Challenge bearbeiten' : 'Neue Challenge';
  const c = existing.data;

  return (
    <EditorScreen title={heading} dirty={dirty} error={error}
      footer={loaded ? (
        <>
          {firstPublish ? <Button label="Entwurf" kind="outline" busy={busy === 'draft'} disabled={!!busy} accessibilityLabel={tr('Als Entwurf speichern')} onPress={() => save(true)} style={{ paddingHorizontal: 12 }} /> : null}
          <Button label={firstPublish ? 'Veröffentlichen' : 'Speichern'} busy={busy === 'publish'} disabled={!!busy} onPress={() => save(false)} style={{ flex: 1 }} />
        </>
      ) : null}>
      {existing.loading && id ? <Loading /> : null}
      {existing.error ? <ErrorState message={existing.error} onRetry={existing.reload} /> : null}
      {id && existing.data === null && !existing.loading && !existing.error ? <ErrorState message="Die Challenge existiert nicht mehr." onRetry={nav.pop} /> : null}
      {loaded ? (
        <>
          {c && !c.draft ? (
            <FormSection title={tr('Stand')} open>
              <ChallengeProgress challenge={c} />
              <Text v="small" color={colors.muted}>{[challengeWhenText(c, Date.now(), formatDate), participantsText(c.participants)].join(' · ')}</Text>
            </FormSection>
          ) : null}
          {isDraft ? <Notice icon="edit" text="Entwurf: nur die Verwaltung sieht ihn. Mit „Veröffentlichen“ erscheint er für alle, die ihn sehen dürfen." /> : null}

          <FormSection step={1} title="Was?" open>
            {!id ? (
              <View style={{ gap: 6 }}>
                <Text v="small" color={colors.muted} style={{ fontWeight: '600' }}>Vorlage</Text>
                <QuickPicks options={challengeTemplates()} value="" onPick={(v) => {
                  const t = challengeTemplates().find((x) => x.value === v);
                  if (t) set({ title: t.title, unitChoice: t.unit, customUnit: '', goal: formatCount(t.goal), counter: t.counter, endDate: plusDays(form.startDate, t.days) });
                }} />
              </View>
            ) : null}
            <Field label="Titel" value={form.title} onChangeText={(t) => set({ title: t })} autoCapitalize="sentences" autoCorrect maxLength={120} placeholder="z. B. 1.000 Seiten Koran" />
            <Field label="Beschreibung (optional)" value={form.description} onChangeText={(t) => set({ description: t })} multiline autoCapitalize="sentences" autoCorrect maxLength={1000}
              hint="Worum es geht und was zählt, z. B. welcher Dhikr." />
          </FormSection>

          <FormSection step={2} title="Ziel" summary={unit && form.goal ? `${form.goal} ${unitLabel(unit)}` : undefined} open>
            <Select label="Einheit" value={form.unitChoice} options={unitOptions}
              onChange={(v) => set({ unitChoice: v, counter: v === OTHER ? form.counter : COUNTER_UNITS.has(v) })} />
            {form.unitChoice === OTHER ? <Field label="Eigene Einheit" value={form.customUnit} onChangeText={(t) => set({ customUnit: t })} autoCapitalize="sentences" maxLength={30} placeholder="z. B. Bittgebete" /> : null}
            <Field label="Gemeinsames Ziel" value={form.goal} onChangeText={(t) => set({ goal: t.replace(/[^\d.]/g, '') })} keyboard="numeric" maxLength={11} placeholder="z. B. 1.000" />
            <ToggleRow label="Tippzähler anbieten" hint="Für Dhikr und Salawat: Mitglieder zählen mit Tippen und tragen dann ein. Eine Zahl eintragen geht immer."
              value={form.counter} onChange={(v) => set({ counter: v })} />
          </FormSection>

          <FormSection step={3} title="Zeitraum" summary={tr('{0} bis {1}', form.startDate, form.endDate)} open>
            <Field label="Beginn" value={form.startDate} onChangeText={(t) => set({ startDate: autoFormatDate(t) })} keyboard="numeric" placeholder="TT.MM.JJJJ" maxLength={10} />
            <QuickPicks options={quickDates().slice(0, 2)} value={form.startDate} onPick={(v) => set({ startDate: v })} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 3 }}><Field label="Ende" value={form.endDate} onChangeText={(t) => set({ endDate: autoFormatDate(t) })} keyboard="numeric" placeholder="TT.MM.JJJJ" maxLength={10} /></View>
              <View style={{ flex: 2 }}><Field label="Uhrzeit" value={form.endTime} onChangeText={(t) => set({ endTime: autoFormatTime(t) })} keyboard="numeric" placeholder="HH:MM" maxLength={5} /></View>
            </View>
            <QuickPicks options={DURATION_PRESETS.map((d) => ({ label: d % 7 === 0 ? (d === 7 ? tr('1 Woche') : tr('{0} Wochen', d / 7)) : tr('{0} Tage', d), value: plusDays(form.startDate, d) }))}
              value={form.endDate} onPick={(v) => set({ endDate: v })} />
          </FormSection>

          <FormSection step={4} title="Wer und Nachrichten" summary={tr(visibilityLabel[form.visibility])} open>
            <Select<Visibility> label="Wer darf das sehen?" value={form.visibility} onChange={(v) => set({ visibility: v })}
              options={[{ value: 'public', label: visibilityLabel.public }, { value: 'members', label: visibilityLabel.members }]} />
            <Text v="caption" color={colors.muted} style={{ marginTop: -space.sm }}>Mitmachen können immer nur angemeldete, aktive Mitglieder. Sichtbar ist nur der Gesamtstand, keine Namen.</Text>
            {firstPublish ? <ToggleRow label="Nachricht aufs Handy senden" hint={tr(form.visibility === 'members' ? 'Geht nur an aktive Mitglieder.' : 'Geht an alle, die Nachrichten eingeschaltet haben.') + ' ' + tr('Erst beim Veröffentlichen, nicht beim Entwurf.')}
              value={form.notify} onChange={(v) => set({ notify: v })} /> : null}
            <ToggleRow label="Mabruk-Nachricht beim Ziel" hint="Wenn das Ziel erreicht ist, geht einmal eine Nachricht an alle, die die Challenge sehen dürfen."
              value={form.notifyOnGoal} onChange={(v) => set({ notifyOnGoal: v })} />
          </FormSection>

          {id ? <Button label={isDraft ? 'Entwurf löschen' : 'Challenge löschen'} kind="danger" busy={busy === 'delete'} disabled={!!busy} onPress={() => setConfirmDelete(true)} /> : null}
        </>
      ) : null}
      <ConfirmDialog visible={confirmDelete} title="Challenge löschen?" message="Die Challenge und alle Einträge verschwinden. Das lässt sich nicht rückgängig machen." confirmLabel="Löschen" onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
    </EditorScreen>
  );
}
