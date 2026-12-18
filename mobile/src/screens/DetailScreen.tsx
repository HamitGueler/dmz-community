import React from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { Icon, IconName } from '../components/Icon';
import { PlayIcon } from '../components/MediaIcons';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Markdown } from '../components/Markdown';
import { ReactButton } from '../components/PostCards';
import { Screen, SubHeader } from '../components/Screen';
import { Badge, Button, Card, ErrorState, Loading, Progress, Row, Group, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { formatCents, percent } from '../domain/format';
import { canEdit, kindLabel } from '../domain/rules';
import { youtubeThumb, youtubeUrl } from '../domain/rich';
import { formatDate, formatDayLong, formatTime, postedLabel } from '../domain/time';
import { Campaign, Post, Rich } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { track } from '../data/usage';
import { radius } from '../theme';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

/** Titelbild, Links und Video eines Eintrags, gemeinsam für Beiträge und Spendenaktionen. */
function RichExtras({ rich, refId }: { rich: Rich; refId: string }) {
  const open = (url: string, video = false) => { track(video ? 'videoOpen' : 'linkOpen', refId); Linking.openURL(url).catch(() => undefined); };
  return (
    <View style={{ gap: 12 }}>
      {rich.youtubeId ? <VideoCard id={rich.youtubeId} onPress={() => open(youtubeUrl(rich.youtubeId!), true)} /> : null}
      {rich.links.length ? (
        <Group>
          {rich.links.map((l, i, arr) => <Row key={`${l.url}${i}`} label={l.title || l.url || ''} hint={l.title ? l.url ?? undefined : undefined} last={i === arr.length - 1} onPress={() => l.url && open(l.url)} />)}
        </Group>
      ) : null}
    </View>
  );
}


/** Vorschaubild des YouTube-Videos mit Play-Knopf; Antippen öffnet YouTube. Ohne Internet bleibt eine dunkle Fläche mit Knopf. */
function VideoCard({ id, onPress }: { id: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr('Video auf YouTube ansehen')} onPress={onPress}
      style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.header }}>
      <Image source={{ uri: youtubeThumb(id) }} accessible={false} resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 9 }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center', paddingLeft: 4 }}>
          <PlayIcon size={30} color={colors.brand} />
        </View>
      </View>
      <View style={{ position: 'absolute', left: 12, bottom: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)' }}>
        <Text v="caption" color="#FFFFFF" style={{ fontWeight: '600' }}>Video auf YouTube ansehen</Text>
      </View>
    </Pressable>
  );
}

/** Wann und wo, gut lesbar oben auf der Detailseite einer Veranstaltung. */
function EventFacts({ post }: { post: Post }) {
  const { colors } = useTheme();
  if (!post.startsAt) return null;
  const time = `${formatTime(post.startsAt)}${post.endsAt ? '–' + formatTime(post.endsAt) : ''} ${tr('Uhr')}`.trim();
  const rows: { icon: IconName; label: string }[] = [
    { icon: 'calendar', label: formatDayLong(post.startsAt) },
    { icon: 'clock', label: time },
    ...(post.place ? [{ icon: 'pin' as IconName, label: post.place }] : []),
  ];
  return (
    <Card style={{ gap: 10 }}>
      {rows.map((r) => (
        <View key={r.icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={r.icon} size={18} color={colors.tintInk} /></View>
          <Text v="bodyLg" style={{ flex: 1, fontWeight: '500' }}>{r.label}</Text>
        </View>
      ))}
    </Card>
  );
}

function Cover({ id }: { id: string | null }) {
  const { api } = useSession();
  const { colors } = useTheme();
  const uri = id ? api.imageUrl(id) : null;
  if (!uri) return null;
  return <Image source={{ uri }} accessibilityLabel={tr('Titelbild')} resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg, backgroundColor: colors.surfaceMuted }} />;
}

export function PostDetailScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const toast = useToast();
  const q = useLoad<Post>(() => api.post(id), [api, id]);
  const p = q.data;
  const react = async () => {
    try { if ((await api.toggleReaction(id)).reacted) track('reaction'); q.reload(); } catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); }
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
            {p.category || (p.kind !== 'event' && when) ? <Text v="small" color={colors.muted}>{[p.category, p.kind === 'event' ? null : when].filter(Boolean).join(' · ')}</Text> : null}
            <Text v="caption" color={colors.muted}>{postedLabel(p.publishedAt)}</Text>
            {p.visibility === 'members' ? <Badge label="Nur Mitglieder" icon="lock" /> : null}
          </View>
          {p.kind === 'event' ? <EventFacts post={p} /> : null}
          {p.body ? <Text v="bodyLg" color={colors.textSoft}>{p.body}</Text> : null}
          <Markdown source={p.rich.details} onLink={() => track('linkOpen', id)} />
          <RichExtras rich={p.rich} refId={id} />
          {p.kind !== 'news' ? <View style={{ flexDirection: 'row' }}><ReactButton label={p.kind === 'event' ? 'Zusagen' : p.kind === 'family' ? 'Mabruk' : 'Beileid aussprechen'} activeLabel={p.kind === 'event' ? '✓ Ich komme' : p.kind === 'condolence' ? 'Beileid ausgesprochen' : undefined} calm={p.kind === 'condolence'} post={p} onPress={react} /></View> : null}
          {canEdit(profile) ? <Button label="Bearbeiten" kind="outline" onPress={() => nav.push({ name: 'post', id })} /> : null}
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
              <Text v="body"><Text v="body" style={{ fontWeight: '700' }}>{formatCents(c.raisedCents)}</Text> {tr('von {0}', formatCents(c.goalCents))}</Text>
              <Text v="small" color={colors.muted}>{c.donorCount ? `${tr('{0} Spenden', c.donorCount)} · ` : ''}{percent(c.raisedCents, c.goalCents)} %</Text>
            </View>
            <Text v="caption" color={colors.muted}>{[
              c.goalCents > c.raisedCents ? tr('Noch {0} bis zum Ziel', formatCents(c.goalCents - c.raisedCents)) : tr('Ziel erreicht, alhamdulillah!'),
              c.endsAt ? tr('Läuft bis {0}', formatDate(c.endsAt)) : null,
              c.raisedUpdatedAt ? tr('Stand vom {0}', formatDate(c.raisedUpdatedAt)) : null,
            ].filter(Boolean).join(' · ')}</Text>
            <Button label="Jetzt spenden" kind="accent" icon="heart" onPress={() => nav.push({ name: 'donateForm' })} style={{ marginTop: 6 }} />
          </Card>
          {c.description ? <Text v="bodyLg" color={colors.textSoft}>{c.description}</Text> : null}
          <Markdown source={c.rich.details} onLink={() => track('linkOpen', id)} />
          <RichExtras rich={c.rich} refId={id} />
          <Button label="Jetzt spenden" onPress={() => nav.push({ name: 'donateForm' })} />
          {canEdit(profile) ? <Button label="Bearbeiten" kind="outline" onPress={() => nav.push({ name: 'campaign', id })} /> : null}
        </View>
      ) : null}
    </Screen>
  );
}
