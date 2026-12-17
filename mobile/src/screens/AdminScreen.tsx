import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Icon, IconName } from '../components/Icon';
import { HeaderBand, Screen } from '../components/Screen';
import { Badge, Button, Card, Empty, ErrorState, Group, Loading, Row, SectionTitle, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { pollStatusText, votersText } from '../components/PollCard';
import { challengePercent, challengeWhenText, progressText } from '../domain/challenges';
import { formatCents } from '../domain/format';
import { canEdit, isAdmin, kindLabel, roleLabel } from '../domain/rules';
import { formatDate } from '../domain/time';
import { Member } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

/** Verwaltung: wenige große Knöpfe. Beiträge und Termine anlegen, neue Mitglieder freischalten. */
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
  const drafts = (posts.data ?? []).filter((p) => p.draft);
  const published = (posts.data ?? []).filter((p) => !p.draft);
  const [busyId, setBusyId] = useState<string | null>(null);

  const decide = async (m: Member, status: 'active' | 'blocked') => {
    setBusyId(m.id);
    try {
      await api.admin.setStatus(m.id, status);
      toast.notify(status === 'active' ? `${m.displayName} ist jetzt aktives Mitglied.` : `${m.displayName} wurde abgelehnt.`);
      pending.reload(); summary.reload();
    } catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); } finally { setBusyId(null); }
  };

  const actions: { label: string; icon: IconName; run: () => void }[] = [
    ...(canEdit(profile) ? [
      { label: 'Beitrag', icon: 'plus' as IconName, run: () => nav.push({ name: 'post', kind: 'news' }) },
      { label: 'Termin', icon: 'calendar' as IconName, run: () => nav.push({ name: 'post', kind: 'event' }) },
      { label: 'Familie', icon: 'rings' as IconName, run: () => nav.push({ name: 'post', kind: 'family' }) },
      { label: 'Trauer', icon: 'heart' as IconName, run: () => nav.push({ name: 'post', kind: 'condolence' }) },
      { label: 'Spendenaktion', icon: 'heart' as IconName, run: () => nav.push({ name: 'campaign' }) },
      { label: 'Umfrage', icon: 'poll' as IconName, run: () => nav.push({ name: 'poll' }) },
      { label: 'Challenge', icon: 'target' as IconName, run: () => nav.push({ name: 'challenge' }) },
    ] : []),
    ...(isAdmin(profile) ? [
      { label: 'Mitglieder', icon: 'people' as IconName, run: () => nav.push({ name: 'members' }) },
      { label: 'Fehler', icon: 'clock' as IconName, run: () => nav.push({ name: 'errors' }) },
    ] : []),
  ];

  const header = (
    <HeaderBand onBack={nav.pop}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <Text color="#FFFFFF" style={{ fontSize: 26, fontWeight: '700' }} accessibilityRole="header">Verwaltung</Text>
        <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.accent }}><Text v="caption" color="#222C33" style={{ fontWeight: '700' }}>{profile ? roleLabel[profile.role] : ''}</Text></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {[['Mitglieder', summary.data?.members], ['zur Freigabe', summary.data?.pending], ['Beiträge', summary.data?.posts]].map(([l, v]) => (
          <View key={String(l)} accessible accessibilityLabel={`${l}: ${v ?? 'unbekannt'}`} style={{ flex: 1, backgroundColor: colors.headerGlass, borderRadius: 12, padding: 10 }}>
            <Text color="#FFFFFF" style={{ fontSize: 20, fontWeight: '700' }}>{v ?? '–'}</Text>
            <Text v="caption" color={colors.onHeaderSoft}>{l}</Text>
          </View>
        ))}
      </View>
    </HeaderBand>
  );

  return (
    <Screen header={header} gap={18}>
      <View style={{ paddingTop: 6 }}>
        <SectionTitle>Neu anlegen</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {actions.map((a) => (
            <Pressable key={a.label} accessibilityRole="button" accessibilityLabel={a.label} onPress={a.run}
              style={{ width: '30.8%', minHeight: 80, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name={a.icon} size={16} color="#2F404C" stroke={2.2} /></View>
              <Text v="caption" style={{ fontWeight: '600', textAlign: 'center' }}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {isAdmin(profile) ? <View style={{ gap: 8 }}>
        <SectionTitle>Neue Mitglieder zur Freigabe</SectionTitle>
        {pending.loading && !pending.data ? <Loading /> : null}
        {pending.error && !pending.data ? <ErrorState message={pending.error} onRetry={pending.reload} /> : null}
        {pending.data && pending.data.length === 0 ? <Empty title="Niemand wartet." hint="Neue Registrierungen erscheinen hier." /> : null}
        {pending.data?.map((m) => (
          <Card key={m.id} style={{ gap: 10 }}>
            <View><Text v="bodyLg" style={{ fontWeight: '600' }}>{m.displayName}</Text><Text v="small" color={colors.muted}>{m.email} · {tr('registriert am {0}', formatDate(m.createdAt))}</Text></View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Freischalten" busy={busyId === m.id} onPress={() => decide(m, 'active')} style={{ flex: 1 }} accessibilityLabel={`${m.displayName} freischalten`} />
              <Button label="Ablehnen" kind="danger" disabled={busyId === m.id} onPress={() => decide(m, 'blocked')} accessibilityLabel={`${m.displayName} ablehnen`} />
            </View>
          </Card>
        ))}
      </View> : null}

      {canEdit(profile) && drafts.length > 0 ? <View style={{ gap: 8 }}>
        <SectionTitle>Entwürfe</SectionTitle>
        <Group>
          {drafts.map((p, i, arr) => (
            <Row key={p.id} label={p.title} hint={`${tr(kindLabel[p.kind])} · ${tr('Entwurf')} · ${tr('angelegt am {0}', formatDate(p.publishedAt))}`} last={i === arr.length - 1}
              onPress={() => nav.push({ name: 'post', id: p.id })} icon="edit" />
          ))}
        </Group>
        <Text v="caption" color={colors.muted} style={{ marginHorizontal: 4 }}>{tr('Nur die Verwaltung sieht Entwürfe. Antippen zum Bearbeiten und Veröffentlichen.')}</Text>
      </View> : null}

      {canEdit(profile) ? <View style={{ gap: 8 }}>
        <SectionTitle>Zuletzt veröffentlicht</SectionTitle>
        {posts.loading && !posts.data ? <Loading /> : null}
        {posts.error && !posts.data ? <ErrorState message={posts.error} onRetry={posts.reload} /> : null}
        {posts.data && published.length === 0 ? <Empty title="Noch nichts veröffentlicht." hint="Lege oben den ersten Beitrag an." /> : null}
        {published.length > 0 ? (
          <Group>
            {published.slice(0, 15).map((p, i, arr) => (
              <Row key={p.id} label={p.title} hint={`${tr(kindLabel[p.kind])} · ${tr(p.visibility === 'members' ? 'nur Mitglieder' : 'öffentlich')} · ${formatDate(p.publishedAt)}`} last={i === arr.length - 1}
                onPress={() => nav.push({ name: 'postDetail', id: p.id })} icon={p.visibility === 'members' ? 'lock' : undefined} />
            ))}
          </Group>
        ) : null}
      </View> : null}

      {canEdit(profile) ? <View style={{ gap: 8 }}>
        <SectionTitle>Umfragen</SectionTitle>
        {polls.loading && !polls.data ? <Loading /> : null}
        {polls.error && !polls.data ? <ErrorState message={polls.error} onRetry={polls.reload} /> : null}
        {polls.data && polls.data.length === 0 ? <Empty title="Noch keine Umfrage." hint="Zum Beispiel für einen Termin oder Themenwünsche: oben „Umfrage“ wählen." /> : null}
        {polls.data && polls.data.length > 0 ? (
          <Group>
            {polls.data.slice(0, 15).map((p, i, arr) => (
              <Row key={p.id} label={p.question} hint={[pollStatusText(p), votersText(p.voters ?? 0), tr(p.visibility === 'members' ? 'nur Mitglieder' : 'öffentlich')].join(' · ')} last={i === arr.length - 1}
                onPress={() => nav.push({ name: 'poll', id: p.id })} icon={p.visibility === 'members' ? 'lock' : undefined} />
            ))}
          </Group>
        ) : null}
      </View> : null}

      {canEdit(profile) ? <View style={{ gap: 8 }}>
        <SectionTitle>Challenges</SectionTitle>
        {challenges.loading && !challenges.data ? <Loading /> : null}
        {challenges.error && !challenges.data ? <ErrorState message={challenges.error} onRetry={challenges.reload} /> : null}
        {challenges.data && challenges.data.length === 0 ? <Empty title="Noch keine Challenge." hint="Zum Beispiel 1.000 Seiten Koran in drei Wochen: oben „Challenge“ wählen." /> : null}
        {challenges.data && challenges.data.length > 0 ? (
          <Group>
            {challenges.data.slice(0, 15).map((c, i, arr) => (
              <Row key={c.id} label={c.title} last={i === arr.length - 1} icon={c.draft ? 'edit' : c.visibility === 'members' ? 'lock' : undefined}
                hint={c.draft ? `${tr('Entwurf')} · ${tr('angelegt am {0}', formatDate(c.publishedAt))}` : [progressText(c), `${challengePercent(c.total, c.goal)} %`, challengeWhenText(c, Date.now(), formatDate)].join(' · ')}
                onPress={() => nav.push({ name: 'challenge', id: c.id })} />
            ))}
          </Group>
        ) : null}
      </View> : null}

      <View style={{ gap: 8 }}>
        <SectionTitle>Spendenaktionen</SectionTitle>
        {campaigns.data && campaigns.data.length === 0 ? <Empty title="Keine Spendenaktion angelegt." /> : null}
        {campaigns.error && !campaigns.data ? <ErrorState message={campaigns.error} onRetry={campaigns.reload} /> : null}
        {campaigns.data && campaigns.data.length > 0 ? (
          <Group>
            {campaigns.data.map((c, i, arr) => (
              <Row key={c.id} label={c.title} hint={`${tr('{0} von {1}', formatCents(c.raisedCents), formatCents(c.goalCents))}${c.active ? '' : ` · ${tr('beendet')}`}`} last={i === arr.length - 1}
                onPress={() => (canEdit(profile) ? nav.push({ name: 'campaignDetail', id: c.id }) : undefined)} />
            ))}
          </Group>
        ) : null}
      </View>
      <Badge label="Beiträge und Termine veröffentlichst du hier; Mitglieder können nichts einreichen." tone="muted" />
    </Screen>
  );
}
