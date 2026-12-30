import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Icon, IconName } from '../components/Icon';
import { HeaderBand, Screen } from '../components/Screen';
import { Avatar, Badge, Button, Card, Chip, Empty, ErrorState, Group, Loading, Row, SectionTitle, Text } from '../components/ui';
import { CreateTile, createRoute } from '../components/NewEntry';
import { ADMIN_STATUS_LABEL, AdminFilter, AdminStatus, adminItems, filterAdminItems } from '../domain/adminList';
import { initials } from '../domain/format';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { CREATE_KINDS, canCash, canEdit, isAdmin, roleLabel } from '../domain/rules';
import { formatDate } from '../domain/time';
import { Member } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

/** Verwaltung: wenige große Knöpfe. Inhalte anlegen, Entwürfe fertigstellen, neue Mitglieder freischalten. */
export function AdminScreen() {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const toast = useToast();
  const summary = useLoad(() => api.admin.summary(), [api]);
  const pending = useLoad(() => (isAdmin(profile) ? api.admin.members('pending') : Promise.resolve([] as Member[])), [api, profile]);
  const posts = useLoad(() => (canEdit(profile) ? api.admin.posts() : Promise.resolve([])), [api, profile]);
  const campaigns = useLoad(() => api.admin.campaigns(), [api]);
  const polls = useLoad(() => (canEdit(profile) ? api.admin.polls() : Promise.resolve([])), [api, profile]);
  const challenges = useLoad(() => (canEdit(profile) ? api.admin.challenges() : Promise.resolve([])), [api, profile]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const decide = async (m: Member, status: 'active' | 'blocked') => {
    setBusyId(m.id);
    try {
      await api.admin.setStatus(m.id, status);
      toast.notify(status === 'active' ? `${m.displayName} ist jetzt aktives Mitglied.` : `${m.displayName} wurde abgelehnt.`);
      pending.reload(); summary.reload();
    } catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); } finally { setBusyId(null); }
  };

  const [filter, setFilter] = useState<AdminFilter>('all');
  const items = adminItems({ posts: posts.data ?? [], polls: polls.data ?? [], challenges: challenges.data ?? [], campaigns: campaigns.data ?? [] });
  const shown = filterAdminItems(items, filter).slice(0, 30);
  const count = (f: AdminFilter) => filterAdminItems(items, f).length;
  // Entwürfe aller Arten in einem eigenen Abschnitt; erst „leer“ melden, wenn alle Listen geladen sind.
  const drafts = filterAdminItems(items, 'draft');
  const allLoaded = !!(posts.data && polls.data && challenges.data && campaigns.data);
  const runningPolls = (polls.data ?? []).filter((p) => !p.closed && !p.draft).length;
  const tone = (st: AdminStatus) => (st === 'draft' ? 'tint' : st === 'public' ? 'ok' : 'muted') as 'tint' | 'ok' | 'muted';
  const filters: { id: AdminFilter; label: string }[] = [
    { id: 'all', label: 'Alle' }, { id: 'post', label: 'Beiträge' }, { id: 'poll', label: 'Umfragen' },
    { id: 'challenge', label: 'Challenges' }, { id: 'campaign', label: 'Spenden' },
  ];
  const stats: { label: string; value: number | undefined; icon: IconName }[] = [
    ...(isAdmin(profile) ? [{ label: tr('warten auf Freischaltung'), value: summary.data?.pending, icon: 'people' as IconName }] : []),
    ...(canEdit(profile) ? [{ label: tr('Entwürfe'), value: allLoaded ? drafts.length : undefined, icon: 'edit' as IconName },
      { label: tr('Umfragen laufen'), value: polls.data ? runningPolls : undefined, icon: 'poll' as IconName }] : []),
  ];

  const header = (
    <HeaderBand onBack={nav.pop} backLabel={tr('Profil')}>
      <Text color={colors.onHeader} style={{ fontSize: 28, fontWeight: '700', lineHeight: 34, paddingHorizontal: 4 }} accessibilityRole="header">Verwaltung</Text>
      {profile ? <Text v="small" color={colors.onHeaderSoft} style={{ paddingHorizontal: 4 }}>{tr('Angemeldet als {0} · {1}', profile.displayName, tr(roleLabel[profile.role]))}</Text> : null}
    </HeaderBand>
  );

  return (
    <Screen header={header} gap={18}>
      <View style={{ flexDirection: 'row', gap: 8, paddingTop: 14 }}>
        {stats.map((st) => (
          <Card key={st.label} style={{ flex: 1, padding: 12, gap: 4 }}>
            <Icon name={st.icon} size={18} color={colors.tintInk} />
            <Text style={{ fontSize: 24, fontWeight: '700', lineHeight: 30, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${st.label}: ${st.value ?? tr('unbekannt')}`}>{st.value ?? '–'}</Text>
            <Text v="caption" color={colors.muted}>{st.label}</Text>
          </Card>
        ))}
      </View>

      {canEdit(profile) ? (
        <View>
          <SectionTitle>Neu anlegen</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CREATE_KINDS.map((k) => <CreateTile key={k.id} kind={k.id} onPress={() => nav.push(createRoute(k.id))} />)}
          </View>
        </View>
      ) : null}

      {canEdit(profile) ? (
        <View style={{ gap: 8 }}>
          <SectionTitle>{drafts.length > 0 ? tr('Entwürfe ({0})', drafts.length) : tr('Entwürfe')}</SectionTitle>
          {!allLoaded && drafts.length === 0 && !(posts.error || polls.error || challenges.error || campaigns.error) ? <Loading /> : null}
          {allLoaded && drafts.length === 0 ? <Empty title="Keine Entwürfe." hint="Beim Anlegen „Entwurf“ antippen: Der Eintrag wartet hier, bis du ihn veröffentlichst." /> : null}
          {drafts.length > 0 ? (
            <>
              <Group>
                {drafts.map((it, i, arr) => (
                  <Row key={it.key} icon="edit" label={it.title} last={i === arr.length - 1}
                    hint={tr('{0} · gespeichert am {1}', it.type, formatDate(it.at))}
                    onPress={() => nav.push(it.open)} />
                ))}
              </Group>
              <Text v="caption" color={colors.muted} style={{ marginHorizontal: 4 }}>{tr('Nur die Verwaltung sieht Entwürfe. Antippen zum Bearbeiten und Veröffentlichen.')}</Text>
            </>
          ) : null}
        </View>
      ) : null}

      {isAdmin(profile) ? <View style={{ gap: 8 }}>
        <SectionTitle right={pending.data && pending.data.length > 0 ? <Pressable accessibilityRole="button" accessibilityLabel={tr('Alle Mitglieder')} onPress={() => nav.push({ name: 'members' })} style={{ minHeight: 44, justifyContent: 'center' }}><Text v="small" style={{ fontWeight: '600' }}>{tr('Alle {0}', pending.data.length)}</Text></Pressable> : undefined}>Wartet auf Freischaltung</SectionTitle>
        {pending.loading && !pending.data ? <Loading /> : null}
        {pending.error && !pending.data ? <ErrorState message={pending.error} onRetry={pending.reload} /> : null}
        {pending.data && pending.data.length === 0 ? <Empty title="Niemand wartet." hint="Neue Registrierungen erscheinen hier." /> : null}
        {pending.data?.map((m) => (
          <Card key={m.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar text={initials(m.displayName)} size={40} bg={colors.surfaceMuted} fg={colors.text} />
              <View style={{ flex: 1 }}><Text v="bodyLg" style={{ fontWeight: '600' }}>{m.displayName}</Text><Text v="small" color={colors.muted}>{tr('registriert am {0}', formatDate(m.createdAt))}</Text></View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Freischalten" busy={busyId === m.id} onPress={() => decide(m, 'active')} style={{ flex: 1 }} accessibilityLabel={tr('{0} freischalten', m.displayName)} />
              <Button label="Ablehnen" kind="danger" disabled={busyId === m.id} onPress={() => decide(m, 'blocked')} accessibilityLabel={tr('{0} ablehnen', m.displayName)} />
            </View>
          </Card>
        ))}
      </View> : null}

      <View style={{ gap: 8 }}>
        <SectionTitle>Inhalte</SectionTitle>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {filters.filter((f) => f.id === 'all' || count(f.id) > 0).map((f) => <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />)}
        </ScrollView>
        {(posts.loading && !posts.data) || (campaigns.loading && !campaigns.data) ? <Loading /> : null}
        {posts.error && !posts.data ? <ErrorState message={posts.error} onRetry={posts.reload} /> : null}
        {polls.error && !polls.data ? <ErrorState message={polls.error} onRetry={polls.reload} /> : null}
        {challenges.error && !challenges.data ? <ErrorState message={challenges.error} onRetry={challenges.reload} /> : null}
        {campaigns.error && !campaigns.data ? <ErrorState message={campaigns.error} onRetry={campaigns.reload} /> : null}
        {posts.data && campaigns.data && shown.length === 0 ? <Empty title="Noch nichts angelegt." hint="Oben unter „Neu anlegen“ die Art wählen." /> : null}
        {shown.length > 0 ? (
          <Group>
            {shown.map((it, i, arr) => (
              <Row key={it.key} label={it.title} last={i === arr.length - 1}
                badges={<>{it.status.map((st) => <Badge key={st} label={ADMIN_STATUS_LABEL[st]} tone={tone(st)} icon={st === 'members' ? 'lock' : undefined} />)}<Text v="caption" color={colors.muted}>{[it.type, formatDate(it.at), it.detail].filter(Boolean).join(' · ')}</Text></>}
                onPress={it.open.name === 'campaignDetail' && !canEdit(profile) ? undefined : () => nav.push(it.open)} />
            ))}
          </Group>
        ) : null}
      </View>

      {isAdmin(profile) ? (
        <View>
          <SectionTitle>Werkzeuge</SectionTitle>
          <Group>
            <Row icon="people" label="Mitglieder" hint={summary.data ? tr('{0} Mitglieder', summary.data.members) : undefined} onPress={() => nav.push({ name: 'members' })} />
            <Row icon="chart" label="Nutzung" hint="Anonyme Zahlen: wie oft die App genutzt wird" onPress={() => nav.push({ name: 'usage' })} />
            <Row icon="heart" label="Unterstützer" hint="Wer die App freiwillig unterstützt, Summe und Verlauf" onPress={() => nav.push({ name: 'supportStats' })} />
            <Row icon="info" label="Fehlerprotokoll" hint="Für Rückfragen und zur Fehlersuche" last onPress={() => nav.push({ name: 'errors' })} />
          </Group>
        </View>
      ) : canCash(profile) ? (
        <View>
          <SectionTitle>Kasse</SectionTitle>
          <Group>
            <Row icon="heart" label="Unterstützer" hint="Wer die App freiwillig unterstützt, Summe und Verlauf" last onPress={() => nav.push({ name: 'supportStats' })} />
          </Group>
        </View>
      ) : null}
      <Badge label="Beiträge und Termine veröffentlichst du hier; Mitglieder können nichts einreichen." tone="muted" />
    </Screen>
  );
}
