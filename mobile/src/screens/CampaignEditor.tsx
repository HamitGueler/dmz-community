import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { RichFields, RichForm, richFormFrom, richFormToInput } from '../components/RichFields';
import { Button, ConfirmDialog, ErrorState, Field, InlineError, Loading, Progress, Switch, Text } from '../components/ui';
import { useTheme } from '../theme/appearance';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { formatCents, parseEuroToCents, percent } from '../domain/format';
import { berlinToIso, formatDate, parseDateInput } from '../domain/time';
import { Campaign, CampaignInput } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { tr } from '../i18n/lang';

const plain = (cents: number) => formatCents(cents).replace(' €', '');

/** Spendenaktion anlegen und den Spendenstand pflegen (README Abschnitt 6). Beträge als Euro eingeben, gespeichert wird in Cent. */
export function CampaignEditor({ id }: { id?: string }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const existing = useLoad<Campaign | null>(async () => (id ? (await api.admin.campaigns()).find((c) => c.id === id) ?? null : null), [api, id]);
  const [loaded, setLoaded] = useState(!id);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [goal, setGoal] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [active, setActive] = useState(true);
  const [raised, setRaised] = useState('');
  const [donors, setDonors] = useState('');
  const [rich, setRich] = useState<RichForm>(() => richFormFrom());
  const [version, setVersion] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const c = existing.data;
    if (!id || !c) return;
    setTitle(c.title); setDescription(c.description ?? ''); setGoal(plain(c.goalCents)); 
    setEndsAt(c.endsAt ? formatDate(c.endsAt) : ''); setActive(c.active); setRaised(plain(c.raisedCents)); setDonors(c.donorCount ? String(c.donorCount) : ''); setVersion(c.version); setRich(richFormFrom(c.rich)); setLoaded(true);
  }, [existing.data, id]);

  const save = async () => {
    setError(null);
    if (!title.trim()) { setError('Bitte einen Titel eingeben.'); return; }
    const goalCents = parseEuroToCents(goal);
    if (goalCents === null || goalCents <= 0) { setError('Bitte das Ziel in Euro eingeben, zum Beispiel 20.000.'); return; }
    let end: string | null = null;
    if (endsAt.trim()) {
      const d = parseDateInput(endsAt);
      if (!d) { setError('Bitte das Enddatum als TT.MM.JJJJ eingeben oder leer lassen.'); return; }
      end = berlinToIso(d[0], d[1], d[2], 23, 59);
    }
    // Leeres Feld lässt den Stand unverändert; nur Zahlen ab 0.
    let raisedCents: number | null = null;
    if (raised.trim()) {
      raisedCents = parseEuroToCents(raised);
      if (raisedCents === null || raisedCents < 0) { setError('Bitte bei „Bisher gesammelt“ einen Betrag in Euro eingeben, zum Beispiel 12.450.'); return; }
    }
    let donorCount: number | null = null;
    if (donors.trim()) {
      donorCount = /^\d{1,7}$/.test(donors.trim()) ? Number(donors.trim()) : null;
      if (donorCount === null) { setError('Bitte bei „Anzahl Spenden“ eine ganze Zahl eingeben oder das Feld leer lassen.'); return; }
    }
    const richInput = richFormToInput(rich);
    if (typeof richInput === 'string') { setError(richInput); return; }
    const input: CampaignInput = { rich: richInput, title: title.trim(), description: description.trim() || null, goalCents, endsAt: end, active, version, raisedCents, donorCount };
    setBusy(true);
    try {
      if (id) await api.admin.updateCampaign(id, input); else await api.admin.createCampaign(input);
      toast.notify(id ? 'Änderung gespeichert.' : 'Spendenaktion angelegt.'); nav.pop();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Das hat nicht geklappt. Bitte erneut versuchen.'); } finally { setBusy(false); }
  };

  const remove = async () => {
    setConfirmDelete(false); setBusy(true);
    try { await api.admin.deleteCampaign(id!); toast.notify('Gelöscht.'); nav.pop(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Löschen hat nicht geklappt.'); } finally { setBusy(false); }
  };

  return (
    <Screen header={<SubHeader title={id ? 'Spendenaktion bearbeiten' : 'Neue Spendenaktion'} onBack={nav.pop} />}>
      {existing.loading && id ? <Loading /> : null}
      {existing.error ? <ErrorState message={existing.error} onRetry={existing.reload} /> : null}
      {id && existing.data === null && !existing.loading && !existing.error ? <ErrorState message="Die Spendenaktion existiert nicht mehr." onRetry={nav.pop} /> : null}
      {loaded ? (
        <View style={{ gap: 16, paddingTop: 6 }}>
          <Field label="Titel" value={title} onChangeText={setTitle} autoCapitalize="sentences" maxLength={200} />
          <Field label="Beschreibung (optional)" value={description} onChangeText={setDescription} multiline autoCapitalize="sentences" maxLength={2000} />
          <Field label="Ziel in Euro" value={goal} onChangeText={setGoal} keyboard="numeric" placeholder="20.000" />
          <View style={{ gap: 10 }}>
            <Field label="Bisher gesammelt in Euro" value={raised} onChangeText={setRaised} keyboard="numeric" placeholder="0"
              hint="Den aktuellen Stand aus FundraisingBox oder dem Kontoauszug übertragen, zum Beispiel einmal pro Woche. Die App zeigt das Datum der letzten Änderung." />
            <Field label="Anzahl Spenden (optional)" value={donors} onChangeText={setDonors} keyboard="numeric" placeholder="0" />
            {id && existing.data ? (
              <View style={{ gap: 6 }}>
                <Progress percent={percent(existing.data.raisedCents, existing.data.goalCents)} height={10} />
                <Text v="caption" color={colors.muted}>{[tr('Zuletzt gespeichert: {0} von {1}', formatCents(existing.data.raisedCents), formatCents(existing.data.goalCents)),
                  existing.data.raisedUpdatedAt ? tr('Stand vom {0}', formatDate(existing.data.raisedUpdatedAt)) : null].filter(Boolean).join(' · ')}</Text>
              </View>
            ) : null}
          </View>
          <Field label="Läuft bis (optional)" value={endsAt} onChangeText={setEndsAt} keyboard="numeric" placeholder="TT.MM.JJJJ" />
          <RichFields value={rich} onChange={setRich} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text v="bodyLg" style={{ fontWeight: '500' }}>Aktion ist aktiv</Text>
            <Switch label="Aktion ist aktiv" value={active} onChange={setActive} />
          </View>
          <InlineError message={error} />
          <Button label={id ? 'Speichern' : 'Anlegen'} busy={busy} onPress={save} />
          {id ? <Button label="Löschen" kind="danger" disabled={busy} onPress={() => setConfirmDelete(true)} /> : null}
        </View>
      ) : null}
      <ConfirmDialog visible={confirmDelete} title="Spendenaktion löschen?" message="Die Aktion verschwindet für alle. Das lässt sich nicht rückgängig machen." confirmLabel="Löschen" onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
    </Screen>
  );
}
