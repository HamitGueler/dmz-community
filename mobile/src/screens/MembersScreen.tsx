import { tr } from '../i18n/lang';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { Badge, Button, Card, Chip, Select, Empty, ErrorState, Loading, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { roleLabel, statusLabel } from '../domain/rules';
import { formatDate } from '../domain/time';
import { Member, MemberStatus, UserRole } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';

const FILTERS: { id: MemberStatus | 'all'; label: string }[] = [{ id: 'all', label: 'Alle' }, { id: 'pending', label: 'Wartend' }, { id: 'active', label: 'Aktiv' }, { id: 'blocked', label: 'Gesperrt' }];

/** Mitglieder: freischalten, sperren, Admin-Rolle vergeben. */
export function MembersScreen() {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const toast = useToast();
  const [filter, setFilter] = useState<MemberStatus | 'all'>('all');
  const list = useLoad(() => api.admin.members(filter === 'all' ? undefined : filter), [api, filter]);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (m: Member, what: () => Promise<unknown>, done: string) => {
    setBusy(m.id);
    try { await what(); toast.notify(done); list.reload(); } catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); } finally { setBusy(null); }
  };

  return (
    <Screen header={<SubHeader title="Mitglieder" onBack={nav.pop} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 6 }}>
        {FILTERS.map((f) => <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />)}
      </ScrollView>
      {list.loading && !list.data ? <Loading /> : null}
      {list.error && !list.data ? <ErrorState message={list.error} onRetry={list.reload} /> : null}
      {list.data && list.data.length === 0 ? <Empty title="Keine Mitglieder in dieser Ansicht." /> : null}
      {list.data?.map((m) => {
        const me = m.id === profile?.id;
        return (
          <Card key={m.id} style={{ gap: 10 }}>
            <View style={{ gap: 2 }}>
              <Text v="bodyLg" style={{ fontWeight: '600' }}>{m.displayName}{me ? ' (du)' : ''}</Text>
              <Text v="small" color={colors.muted}>{m.email} · {tr('seit {0}', formatDate(m.createdAt))}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Badge label={statusLabel[m.status]} tone={m.status === 'active' ? 'ok' : m.status === 'blocked' ? 'error' : 'tint'} />
              {m.role !== 'member' ? <Badge label={roleLabel[m.role]} tone="muted" /> : null}
            </View>
            {!me ? (
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {m.status !== 'active' ? <Button label={m.status === 'blocked' ? 'Entsperren' : 'Freischalten'} busy={busy === m.id} onPress={() => run(m, () => api.admin.setStatus(m.id, 'active'), `${m.displayName} ist aktiv.`)} accessibilityLabel={`${m.displayName} freischalten`} /> : null}
                {m.status === 'active' ? <Button label="Sperren" kind="danger" disabled={busy === m.id} onPress={() => run(m, () => api.admin.setStatus(m.id, 'blocked'), `${m.displayName} ist gesperrt.`)} accessibilityLabel={`${m.displayName} sperren`} /> : null}
                {m.status === 'pending' ? <Button label="Ablehnen" kind="danger" disabled={busy === m.id} onPress={() => run(m, () => api.admin.setStatus(m.id, 'blocked'), `${m.displayName} wurde abgelehnt.`)} accessibilityLabel={`${m.displayName} ablehnen`} /> : null}
              </View>
            ) : null}
            {!me && m.status === 'active' ? (
              <Select<UserRole> label="Rolle" value={m.role} onChange={(role) => run(m, () => api.admin.setRole(m.id, role), `${m.displayName}: ${roleLabel[role]}.`)}
                options={(['member', 'editor', 'treasurer', 'admin'] as UserRole[]).map((r) => ({ value: r, label: roleLabel[r] }))} />
            ) : null}
            {m.status !== 'active' ? <Text v="caption" color={colors.muted}>Normaler Nutzer: sieht nur öffentliche Inhalte. Rollen gibt es erst nach der Freischaltung.</Text> : null}
          </Card>
        );
      })}
    </Screen>
  );
}
