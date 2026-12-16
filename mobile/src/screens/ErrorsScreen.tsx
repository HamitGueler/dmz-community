import React, { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { Badge, Button, Card, ConfirmDialog, Empty, ErrorState, Loading, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { formatDate, formatTime } from '../domain/time';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';

/** Fehlerprotokoll (nur Admin): Fehler der App und des Servers, neueste zuerst. */
export function ErrorsScreen() {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const list = useLoad(() => api.admin.errors(), [api]);
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const clear = async () => {
    setConfirm(false);
    try { await api.admin.clearErrors(); toast.notify('Protokoll geleert.'); list.reload(); }
    catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); }
  };

  return (
    <Screen header={<SubHeader title="Fehlerprotokoll" onBack={nav.pop} />} onRefresh={list.refresh} refreshing={list.refreshing}>
      {list.loading && !list.data ? <Loading /> : null}
      {list.error && !list.data ? <ErrorState message={list.error} onRetry={list.reload} /> : null}
      {list.data && list.data.length === 0 ? <Empty title="Keine Fehler gemeldet." hint="Fehler der App und des Servers erscheinen hier." /> : null}
      {list.data?.map((e) => (
        <Card key={e.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Badge label={e.source === 'server' ? 'Server' : 'App'} tone={e.source === 'server' ? 'error' : 'muted'} />
            <Text v="caption" color={colors.muted}>{formatDate(e.at)} · {formatTime(e.at)} Uhr</Text>
          </View>
          <Text v="body" style={{ fontWeight: '600' }}>{e.message}</Text>
          {e.where ? <Text v="small" color={colors.muted}>{e.where}</Text> : null}
          {e.detail ? (
            <>
              <Button label={open === e.id ? 'Details ausblenden' : 'Details anzeigen'} kind="text" onPress={() => setOpen(open === e.id ? null : e.id)} />
              {open === e.id ? <Text v="caption" color={colors.textSoft} selectable>{e.detail}</Text> : null}
            </>
          ) : null}
        </Card>
      ))}
      {list.data && list.data.length > 0 ? <Button label="Protokoll leeren" kind="danger" onPress={() => setConfirm(true)} /> : null}
      <ConfirmDialog visible={confirm} title="Protokoll leeren?" message="Alle Einträge werden gelöscht." confirmLabel="Leeren" onConfirm={clear} onCancel={() => setConfirm(false)} />
    </Screen>
  );
}
