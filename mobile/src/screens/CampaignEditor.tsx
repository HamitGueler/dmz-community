import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { EditorScreen, FormSection, PreviewSheet, QuickPicks } from '../components/EditorKit';
import { useToast } from '../components/feedback';
import { Markdown } from '../components/Markdown';
import { CampaignTeaser } from '../components/PostCards';
import { DetailsEditor, MediaFields, RepeatFields, RichForm, richFormFrom, richFormToInput } from '../components/RichFields';
import { Button, Card, ConfirmDialog, ErrorState, Field, Loading, Notice, Progress, Switch, Text } from '../components/ui';
import { useTheme } from '../theme/appearance';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { autoFormatDate, detailsSummary, mediaSummary } from '../domain/editorForm';
import { formatCents, parseEuroToCents, percent } from '../domain/format';
import { richFromInput, repeatLabel } from '../domain/rich';
import { berlinParts, berlinToIso, formatDate, parseDateInput } from '../domain/time';
import { Campaign, CampaignInput, EMPTY_RICH } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { tr } from '../i18n/lang';

const plain = (cents: number) => formatCents(cents).replace(' €', '');
const GOALS = ['1.000', '5.000', '10.000', '20.000', '50.000'].map((v) => ({ label: `${v} €`, value: v }));
const pad = (n: number) => String(n).padStart(2, '0');

/** Schnellwahl für „Läuft bis“: Monatsende, Jahresende und in drei Monaten (Berliner Zeit). */
function endOptions(now = Date.now()): { label: string; value: string }[] {
  const p = berlinParts(now);
  const lastOfMonth = new Date(Date.UTC(p.year, p.month0 + 1, 0)).getUTCDate();
  const in3 = new Date(Date.UTC(p.year, p.month0 + 3, Math.min(p.day, new Date(Date.UTC(p.year, p.month0 + 4, 0)).getUTCDate())));
  return [
    { label: tr('Ende des Monats'), value: `${lastOfMonth}.${pad(p.month0 + 1)}.${p.year}` },
    { label: tr('In 3 Monaten'), value: `${pad(in3.getUTCDate())}.${pad(in3.getUTCMonth() + 1)}.${in3.getUTCFullYear()}` },
    { label: tr('Ende des Jahres'), value: `31.12.${p.year}` },
  ];
}

type Form = { title: string; description: string; goal: string; endsAt: string; active: boolean; raised: string; donors: string; rich: RichForm };
type SectionKey = 'progress' | 'media' | 'details' | 'more';
const blank = (): Form => ({ title: '', description: '', goal: '', endsAt: '', active: true, raised: '', donors: '', rich: richFormFrom() });

/**
 * Spendenaktion anlegen und den Spendenstand pflegen (README Abschnitt 6). Beträge als Euro eingeben, gespeichert wird in Cent.
 * Als Entwurf speicherbar: erscheint erst nach „Veröffentlichen“ unter Spenden und auf der Startseite.
 */
export function CampaignEditor({ id }: { id?: string }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const existing = useLoad<Campaign | null>(async () => (id ? (await api.admin.campaigns()).find((c) => c.id === id) ?? null : null), [api, id]);
  const [form, setForm] = useState<Form>(blank);
  const [saved, setSaved] = useState(() => JSON.stringify(blank()));
  const [loaded, setLoaded] = useState(!id);
  // Beim Bearbeiten geht es meist um den Spendenstand: dann ist dieser Abschnitt offen.
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ progress: !!id, media: false, details: false, more: false });
  const [version, setVersion] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Bearbeitet gerade einen Entwurf (noch nicht veröffentlicht)? */
  const [isDraft, setIsDraft] = useState(false);
  const [busy, setBusy] = useState<'draft' | 'publish' | 'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [preview, setPreview] = useState(false);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const toggle = (k: SectionKey) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  useEffect(() => {
    const c = existing.data;
    if (!id || !c) return;
    const f: Form = {
      title: c.title, description: c.description ?? '', goal: plain(c.goalCents), endsAt: c.endsAt ? formatDate(c.endsAt) : '', active: c.active,
      raised: plain(c.raisedCents), donors: c.donorCount ? String(c.donorCount) : '', rich: richFormFrom(c.rich),
    };
    setForm(f); setSaved(JSON.stringify(f)); setVersion(c.version); setIsDraft(!!c.draft); setLoaded(true);
  }, [existing.data, id]);

  const dirty = loaded && JSON.stringify(form) !== saved;
  const firstPublish = !id || isDraft;

  /** Speichern: als Entwurf (nur in der Verwaltung sichtbar) oder veröffentlichen; ein Entwurf wird dabei veröffentlicht. */
  const save = async (asDraft: boolean) => {
    setError(null);
    if (!form.title.trim()) { setError('Bitte einen Titel eingeben.'); return; }
    const goalCents = parseEuroToCents(form.goal);
    if (goalCents === null || goalCents <= 0) { setError('Bitte das Ziel in Euro eingeben, zum Beispiel 20.000.'); return; }
    let end: string | null = null;
    if (form.endsAt.trim()) {
      const d = parseDateInput(form.endsAt);
      if (!d) { setError('Bitte das Enddatum als TT.MM.JJJJ eingeben oder leer lassen.'); setOpen((o) => ({ ...o, more: true })); return; }
      end = berlinToIso(d[0], d[1], d[2], 23, 59);
    }
    // Leeres Feld lässt den Stand unverändert; nur Zahlen ab 0.
    let raisedCents: number | null = null;
    if (form.raised.trim()) {
      raisedCents = parseEuroToCents(form.raised);
      if (raisedCents === null || raisedCents < 0) { setError('Bitte bei „Bisher gesammelt“ einen Betrag in Euro eingeben, zum Beispiel 12.450.'); setOpen((o) => ({ ...o, progress: true })); return; }
    }
    let donorCount: number | null = null;
    if (form.donors.trim()) {
      donorCount = /^\d{1,7}$/.test(form.donors.trim()) ? Number(form.donors.trim()) : null;
      if (donorCount === null) { setError('Bitte bei „Anzahl Spenden“ eine ganze Zahl eingeben oder das Feld leer lassen.'); setOpen((o) => ({ ...o, progress: true })); return; }
    }
    const richInput = richFormToInput(form.rich);
    if (typeof richInput === 'string') { setError(richInput); return; }
    const input: CampaignInput = { rich: richInput, title: form.title.trim(), description: form.description.trim() || null, goalCents, endsAt: end, active: form.active, version, raisedCents, donorCount, draft: asDraft };
    setBusy(asDraft ? 'draft' : 'publish');
    try {
      if (id) await api.admin.updateCampaign(id, input); else await api.admin.createCampaign(input);
      toast.notify(asDraft ? 'Als Entwurf gespeichert. Du findest ihn in der Verwaltung unter „Entwürfe“.' : firstPublish ? 'Spendenaktion veröffentlicht.' : 'Änderung gespeichert.');
      setSaved(JSON.stringify(form)); nav.pop();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Das hat nicht geklappt. Bitte erneut versuchen.'); } finally { setBusy(null); }
  };

  const remove = async () => {
    setConfirmDelete(false); setBusy('delete');
    try { await api.admin.deleteCampaign(id!); toast.notify(isDraft ? 'Entwurf gelöscht.' : 'Gelöscht.'); nav.pop(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Löschen hat nicht geklappt.'); } finally { setBusy(null); }
  };

  /** Vorschau auch bei unfertiger Eingabe. */
  const previewCampaign = useMemo<Campaign>(() => {
    const d = parseDateInput(form.endsAt);
    const rich = richFormToInput(form.rich);
    return {
      id: 'vorschau', title: form.title.trim() || tr('Titel'), description: form.description.trim() || null,
      goalCents: Math.max(parseEuroToCents(form.goal) ?? 0, 0), raisedCents: Math.max(parseEuroToCents(form.raised) ?? existing.data?.raisedCents ?? 0, 0),
      donorCount: Number(form.donors) || 0, endsAt: d ? berlinToIso(d[0], d[1], d[2], 23, 59) : null, active: form.active, version: 0, publishedAt: new Date().toISOString(),
      rich: typeof rich === 'string' ? { ...EMPTY_RICH, imageId: form.rich.imageId, details: form.rich.details.trim() || null } : richFromInput(rich),
    };
  }, [form, existing.data]);

  const goalCents = parseEuroToCents(form.goal);
  const raisedCents = parseEuroToCents(form.raised);
  const progressSummary = goalCents ? tr('{0} von {1}', formatCents(raisedCents ?? 0), formatCents(goalCents)) : tr('Noch kein Ziel');
  const moreSummary = [form.endsAt ? tr('bis {0}', form.endsAt) : tr('ohne Enddatum'), form.active ? tr('aktiv') : tr('pausiert'), form.rich.repeatDays ? repeatLabel(Number(form.rich.repeatDays)) : null].filter(Boolean).join(' · ');

  return (
    <EditorScreen title={id && isDraft ? 'Entwurf bearbeiten' : id ? 'Spendenaktion bearbeiten' : 'Neue Spendenaktion'} dirty={dirty} error={error}
      footer={loaded ? (
        <>
          <Button label="Vorschau" kind="outline" onPress={() => setPreview(true)} style={{ paddingHorizontal: 12 }} />
          {firstPublish ? <Button label="Entwurf" kind="outline" busy={busy === 'draft'} disabled={!!busy} accessibilityLabel={tr('Als Entwurf speichern')} onPress={() => save(true)} style={{ paddingHorizontal: 12 }} /> : null}
          <Button label={firstPublish ? 'Veröffentlichen' : 'Speichern'} busy={busy === 'publish'} disabled={!!busy} onPress={() => save(false)} style={{ flex: 1 }} />
        </>
      ) : null}>
      {existing.loading && id ? <Loading /> : null}
      {existing.error ? <ErrorState message={existing.error} onRetry={existing.reload} /> : null}
      {id && existing.data === null && !existing.loading && !existing.error ? <ErrorState message="Die Spendenaktion existiert nicht mehr." onRetry={nav.pop} /> : null}
      {loaded ? (
        <>
          {isDraft ? <Notice icon="edit" text="Entwurf: nur die Verwaltung sieht ihn. Mit „Veröffentlichen“ erscheint er für alle, die ihn sehen dürfen." /> : null}
          <FormSection step={1} title="Worum geht es?" open>
            <Field label="Titel" value={form.title} onChangeText={(t) => set({ title: t })} autoCapitalize="sentences" autoCorrect maxLength={200} placeholder="z. B. Neue Küche" />
            <Field label="Kurzbeschreibung (optional)" value={form.description} onChangeText={(t) => set({ description: t })} multiline autoCapitalize="sentences" autoCorrect maxLength={2000} />
            <Field label="Ziel in Euro" value={form.goal} onChangeText={(t) => set({ goal: t })} keyboard="numeric" placeholder="20.000" />
            <QuickPicks options={GOALS} value={form.goal} onPick={(v) => set({ goal: v })} />
          </FormSection>

          <FormSection step={2} title="Spendenstand" summary={progressSummary} open={open.progress} onToggle={() => toggle('progress')}>
            <Field label="Bisher gesammelt in Euro" value={form.raised} onChangeText={(t) => set({ raised: t })} keyboard="numeric" placeholder="0"
              hint="Den aktuellen Stand aus FundraisingBox oder dem Kontoauszug übertragen, zum Beispiel einmal pro Woche. Die App zeigt das Datum der letzten Änderung." />
            <Field label="Anzahl Spenden (optional)" value={form.donors} onChangeText={(t) => set({ donors: t })} keyboard="numeric" placeholder="0" />
            {goalCents ? <Progress percent={percent(raisedCents ?? 0, goalCents)} height={10} /> : null}
            {id && existing.data ? (
              <Text v="caption" color={colors.muted}>{[tr('Zuletzt gespeichert: {0} von {1}', formatCents(existing.data.raisedCents), formatCents(existing.data.goalCents)),
                existing.data.raisedUpdatedAt ? tr('Stand vom {0}', formatDate(existing.data.raisedUpdatedAt)) : null].filter(Boolean).join(' · ')}</Text>
            ) : null}
          </FormSection>

          <FormSection step={3} title="Bild, Links, Video" summary={mediaSummary(form.rich)} open={open.media} onToggle={() => toggle('media')}>
            <MediaFields value={form.rich} onChange={(r) => set({ rich: r })} />
          </FormSection>

          <FormSection step={4} title="Ausführlicher Text" summary={tr('Für die Detailseite · {0}', detailsSummary(form.rich.details))} open={open.details} onToggle={() => toggle('details')}>
            <DetailsEditor value={form.rich} onChange={(r) => set({ rich: r })} />
          </FormSection>

          <FormSection step={5} title="Laufzeit und Wiederholung" summary={moreSummary} open={open.more} onToggle={() => toggle('more')}>
            <Field label="Läuft bis (optional)" value={form.endsAt} onChangeText={(t) => set({ endsAt: autoFormatDate(t) })} keyboard="numeric" placeholder="TT.MM.JJJJ" maxLength={10} />
            <QuickPicks options={endOptions()} value={form.endsAt} onPick={(v) => set({ endsAt: v })} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text v="bodyLg" style={{ fontWeight: '500' }}>Aktion ist aktiv</Text>
              <Switch label="Aktion ist aktiv" value={form.active} onChange={(v) => set({ active: v })} />
            </View>
            <RepeatFields value={form.rich} onChange={(r) => set({ rich: r })} />
          </FormSection>

          {id ? <Button label={isDraft ? 'Entwurf löschen' : 'Spendenaktion löschen'} kind="danger" busy={busy === 'delete'} disabled={!!busy} onPress={() => setConfirmDelete(true)} /> : null}
        </>
      ) : null}
      <ConfirmDialog visible={confirmDelete} title="Spendenaktion löschen?" message="Die Aktion verschwindet für alle. Das lässt sich nicht rückgängig machen." confirmLabel="Löschen" onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
      <PreviewSheet visible={preview} onClose={() => setPreview(false)}>
        <Text v="label" color={colors.muted}>Auf der Startseite</Text>
        <CampaignTeaser campaign={previewCampaign} onPress={() => undefined} />
        {previewCampaign.rich.details ? (
          <>
            <Text v="label" color={colors.muted} style={{ marginTop: 8 }}>Auf der Detailseite</Text>
            <Card><Markdown source={previewCampaign.rich.details} /></Card>
          </>
        ) : null}
      </PreviewSheet>
    </EditorScreen>
  );
}
