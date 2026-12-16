import React, { useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Markdown } from '../components/Markdown';
import { ReactButton } from '../components/PostCards';
import { Screen, SubHeader } from '../components/Screen';
import { Badge, Button, Card, ErrorState, Loading, Progress, Row, Group, Switch, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { formatCents, percent } from '../domain/format';
import { canEdit, kindLabel } from '../domain/rules';
import { repeatLabel, youtubeUrl } from '../domain/rich';
import { formatDate, formatTime } from '../domain/time';
import { Campaign, Post, Rich } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { radius } from '../theme';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

/** Titelbild, Links und Video eines Eintrags, gemeinsam für Beiträge und Spendenaktionen. */
function RichExtras({ rich }: { rich: Rich }) {
  const { colors } = useTheme();
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };
  return (
    <View style={{ gap: 12 }}>
      {rich.youtubeId ? (
        <Button label="Video auf YouTube ansehen" kind="outline" onPress={() => open(youtubeUrl(rich.youtubeId!))} accessibilityLabel={tr('Video auf YouTube ansehen')} />
      ) : null}
      {rich.links.length ? (
        <Group>
          {rich.links.map((l, i, arr) => <Row key={`${l.url}${i}`} label={l.title || l.url || ''} hint={l.title ? l.url ?? undefined : undefined} last={i === arr.length - 1} onPress={() => l.url && open(l.url)} />)}
        </Group>
      ) : null}
      {rich.repeatEveryDays ? <Text v="caption" color={colors.muted}>Wird wiederholt: {repeatLabel(rich.repeatEveryDays).toLowerCase()}.</Text> : null}
    </View>
  );
}

function Cover({ id }: { id: string | null }) {
  const { api } = useSession();
  const { colors } = useTheme();
  const uri = id ? api.imageUrl(id) : null;
  if (!uri) return null;
  return <Image source={{ uri }} accessibilityLabel={tr('Titelbild')} resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg, backgroundColor: colors.surfaceMuted }} />;
}

/** „Erneut anzeigen“: Eintrag rückt wieder nach oben; nichts wird zurückgesetzt. Nur Redaktion und Admin. */
function RepublishBox({ onDone, run }: { onDone: () => void; run: (notify: boolean) => Promise<unknown> }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await run(notify); toast.notify(notify ? 'Wieder oben auf der Startseite, Nachricht gesendet.' : 'Wieder oben auf der Startseite.'); onDone(); }
    catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); } finally { setBusy(false); }
  };
  return (
    <Card tone="muted" style={{ gap: 10 }}>
      <Text v="bodyLg" style={{ fontWeight: '600' }}>Nochmal nach oben holen</Text>
      <Text v="small" color={colors.muted}>Holt diesen Eintrag wieder ganz nach oben auf die Startseite, damit ihn alle noch einmal sehen. Am Inhalt ändert sich nichts.</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text v="body" style={{ flex: 1 }}>Zusätzlich eine Nachricht aufs Handy senden</Text>
        <Switch label="Zusätzlich eine Nachricht aufs Handy senden" value={notify} onChange={setNotify} />
      </View>
      <Button label="Nach oben holen" kind="outline" busy={busy} onPress={go} />
    </Card>
  );
}

export function PostDetailScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const toast = useToast();
  const q = useLoad<Post>(() => api.post(id), [api, id]);
  const p = q.data;
  const react = async () => {
    try { await api.toggleReaction(id); q.reload(); } catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); }
  };
  const when = p?.startsAt ? `${formatDate(p.startsAt)}, ${formatTime(p.startsAt)}${p.endsAt ? '–' + formatTime(p.endsAt) : ''} ${tr('Uhr')}`.trim() : null;
  return (
    <Screen header={<SubHeader title={p ? kindLabel[p.kind] : 'Beitrag'} onBack={nav.pop} />}>
      {q.loading && !p ? <Loading /> : null}
      {q.error && !p ? <ErrorState message={q.error} onRetry={q.reload} /> : null}
      {p ? (
        <View style={{ gap: 14, paddingTop: 6 }}>
          <Cover id={p.rich.imageId} />
          <View style={{ gap: 6 }}>
            <Text v="h1" accessibilityRole="header">{p.title}</Text>
            <Text v="small" color={colors.muted}>{[p.category, when, p.place, formatDate(p.publishedAt)].filter(Boolean).join(' · ')}</Text>
            {p.visibility === 'members' ? <Badge label="Nur Mitglieder" icon="lock" /> : null}
          </View>
          {p.body ? <Text v="body" color={colors.textSoft}>{p.body}</Text> : null}
          <Markdown source={p.rich.details} />
          <RichExtras rich={p.rich} />
          {p.kind !== 'news' ? <View style={{ flexDirection: 'row' }}><ReactButton label={p.kind === 'event' ? 'Zusagen' : p.kind === 'family' ? 'Mabruk' : 'Beileid aussprechen'} post={p} onPress={react} /></View> : null}
          {canEdit(profile) ? (
            <View style={{ gap: 10 }}>
              <RepublishBox run={(n) => api.admin.republishPost(id, n)} onDone={q.reload} />
              <Button label="Bearbeiten" kind="outline" onPress={() => nav.push({ name: 'post', id })} />
            </View>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

export function CampaignDetailScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const q = useLoad<Campaign>(() => api.campaign(id), [api, id]);
  const c = q.data;
  return (
    <Screen header={<SubHeader title="Spendenaktion" onBack={nav.pop} />}>
      {q.loading && !c ? <Loading /> : null}
      {q.error && !c ? <ErrorState message={q.error} onRetry={q.reload} /> : null}
      {c ? (
        <View style={{ gap: 14, paddingTop: 6 }}>
          <Cover id={c.rich.imageId} />
          <Text v="h1" accessibilityRole="header">{c.title}</Text>
          <Card style={{ gap: 8 }}>
            <Progress percent={percent(c.raisedCents, c.goalCents)} height={10} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text v="body"><Text v="body" style={{ fontWeight: '700' }}>{formatCents(c.raisedCents)}</Text> von {formatCents(c.goalCents)}</Text>
              <Text v="small" color={colors.muted}>{c.donorCount} Spender · {percent(c.raisedCents, c.goalCents)} %</Text>
            </View>
            {c.endsAt ? <Text v="caption" color={colors.muted}>Läuft bis {formatDate(c.endsAt)}</Text> : null}
          </Card>
          {c.description ? <Text v="body" color={colors.textSoft}>{c.description}</Text> : null}
          <Markdown source={c.rich.details} />
          <RichExtras rich={c.rich} />
          <Button label="Online spenden" onPress={() => nav.push({ name: 'donateForm' })} />
          {canEdit(profile) ? (
            <View style={{ gap: 10 }}>
              <RepublishBox run={(n) => api.admin.republishCampaign(id, n)} onDone={q.reload} />
              <Button label="Bearbeiten" kind="outline" onPress={() => nav.push({ name: 'campaign', id })} />
            </View>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
