import React, { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { Button, Card, ConfirmDialog, Empty, ErrorState, Field, Group, InlineError, Loading, Row, SectionTitle, Select, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { formatCents, parseEuroToCents } from '../domain/format';
import { formatDate } from '../domain/time';
import { Donation } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';

const GENERAL = 'general';

/** Eingegangene Spenden erfassen. Stand und Zahl der Spenden einer Aktion ergeben sich daraus; sie werden nie von Hand eingetragen. */
export function DonationsScreen({ campaignId }: { campaignId?: string }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const campaigns = useLoad(() => api.admin.campaigns(), [api]);
  const [target, setTarget] = useState<string>(campaignId ?? GENERAL);
  const list = useLoad<Donation[]>(() => api.admin.donations(target === GENERAL ? null : target), [api, target]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<Donation | null>(null);

  const options = [{ value: GENERAL, label: 'Allgemeine Spende' }, ...(campaigns.data ?? []).map((c) => ({ value: c.id, label: c.title }))];
  const current = campaigns.data?.find((c) => c.id === target);

  const add = async () => {
    setError(null);
    const cents = parseEuroToCents(amount);
    if (cents === null || cents <= 0) { setError('Bitte den Betrag in Euro eingeben, zum Beispiel 25 oder 12,50.'); return; }
    setBusy(true);
    try {
      await api.admin.addDonation({ campaignId: target === GENERAL ? null : target, amountCents: cents, donatedAt: null, note: note.trim() || null });
      setAmount(''); setNote(''); toast.notify(`${formatCents(cents)} erfasst.`);
      list.reload(); campaigns.reload();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Das hat nicht geklappt. Bitte erneut versuchen.'); } finally { setBusy(false); }
  };

  const remove = async () => {
    const d = toDelete; setToDelete(null); if (!d) return;
    try { await api.admin.deleteDonation(d.id); toast.notify('Spende entfernt.'); list.reload(); campaigns.reload(); }
    catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Entfernen hat nicht geklappt.'); }
  };

  return (
    <Screen header={<SubHeader title="Spende erfassen" onBack={nav.pop} />}>
      {campaigns.error && !campaigns.data ? <ErrorState message={campaigns.error} onRetry={campaigns.reload} /> : null}
      {campaigns.loading && !campaigns.data ? <Loading /> : null}
      {campaigns.data ? (
        <Card style={{ gap: 14 }}>
          <Select label="Wofür?" value={target} options={options} onChange={setTarget} />
          <Field label="Betrag in Euro" value={amount} onChangeText={setAmount} keyboard="numeric" placeholder="25" />
          <Field label="Notiz (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" maxLength={200} hint="Zum Beispiel „Sammlung Freitagsgebet“. Keine Namen von Spendern eintragen." />
          <InlineError message={error} />
          <Button label="Spende erfassen" busy={busy} onPress={add} />
          {current ? <Text v="small" color={colors.muted}>Stand der Aktion: {formatCents(current.raisedCents)} von {formatCents(current.goalCents)} ({current.donorCount} Spenden)</Text> : null}
        </Card>
      ) : null}

      <View style={{ gap: 8 }}>
        <SectionTitle>Zuletzt erfasst</SectionTitle>
        {list.loading && !list.data ? <Loading /> : null}
        {list.error && !list.data ? <ErrorState message={list.error} onRetry={list.reload} /> : null}
        {list.data && list.data.length === 0 ? <Empty title="Noch keine Spenden erfasst." hint="Erfasse oben die erste Spende." /> : null}
        {list.data && list.data.length > 0 ? (
          <Group>
            {list.data.slice(0, 30).map((d, i, arr) => (
              <Row key={d.id} label={formatCents(d.amountCents)} hint={[formatDate(d.donatedAt), d.note].filter(Boolean).join(' · ')} last={i === arr.length - 1} icon="trash" onPress={() => setToDelete(d)} />
            ))}
          </Group>
        ) : null}
        <Text v="caption" color={colors.muted}>Tippe auf eine Spende, um sie zu entfernen (zum Beispiel bei einer Falscheingabe).</Text>
      </View>
      <ConfirmDialog visible={!!toDelete} title="Spende entfernen?" message={toDelete ? `${formatCents(toDelete.amountCents)} wird aus dem Stand herausgerechnet.` : ''} confirmLabel="Entfernen" onConfirm={remove} onCancel={() => setToDelete(null)} />
    </Screen>
  );
}
