import React from 'react';
import { Pressable, View } from 'react-native';
import { formatCents, percent } from '../domain/format';
import { relativeTime, berlinParts, weekdayShort, formatTime } from '../domain/time';
import { Campaign, Post } from '../domain/types';
import { tr } from '../i18n/lang';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Burst } from './Burst';
import { HeaderPattern, Icon } from './Icon';
import { Badge, Card, Progress, Text } from './ui';

const MONTHS_SHORT = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];

function CardLabel({ icon, label, right, color }: { icon?: React.ComponentProps<typeof Icon>['name']; label: string; right?: string; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {icon ? <Icon name={icon} size={16} color={color ?? colors.brand} stroke={2} /> : null}
      <Text v="label" color={color ?? colors.brand}>{label}</Text>
      {right ? <Text v="caption" color={colors.muted} style={{ marginLeft: 'auto', fontSize: 12 }}>{right}</Text> : null}
    </View>
  );
}

const MembersOnly = () => <Badge label="Nur Mitglieder" icon="lock" />;

/** Reaktionsknopf: „Zusagen“, „Mabruk“, „Beileid aussprechen“. */
export function ReactButton({ label, activeLabel, post, onPress, filled = false }: { label: string; activeLabel?: string; post: Post; onPress: () => void; filled?: boolean }) {
  const { colors } = useTheme();
  const on = post.reacted;
  const text = on ? activeLabel ?? label : label;
  const [plays, setPlays] = React.useState(0);
  // Die Feier läuft nur beim Zusagen oder Gratulieren, nicht beim Zurücknehmen.
  const press = () => { if (!on) setPlays((n) => n + 1); onPress(); };
  return (
    <Burst play={plays}>
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${text}, ${post.reactionCount}`} onPress={press}
      style={{ minHeight: 48, justifyContent: 'center' }}>
      <View style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? colors.tint : filled ? colors.fill : colors.card, borderWidth: 1, borderColor: on ? colors.tintBorder : filled ? colors.fill : colors.border }}>
        {filled ? null : <Icon name="heart" size={18} color={on ? colors.tintInk : colors.text} fill={on ? colors.tintInk : 'none'} />}
        <Text style={{ fontWeight: on ? '600' : '500', fontSize: 14 }} color={on ? colors.tintInk : filled ? colors.onFill : colors.text}>{text}{filled ? '' : ` · ${post.reactionCount}`}</Text>
      </View>
    </Pressable>
    </Burst>
  );
}

export function EventCard({ post, onReact }: { post: Post; onReact: () => void }) {
  const { colors } = useTheme();
  const p = post.startsAt ? berlinParts(post.startsAt) : null;
  const when = post.startsAt ? `${formatTime(post.startsAt)}${post.endsAt ? '–' + formatTime(post.endsAt) : ''} ${tr('Uhr')}`.trim() : '';
  return (
    <Card>
      <CardLabel icon="calendar" label="Veranstaltung" right={relativeTime(post.publishedAt)} />
      <View style={{ flexDirection: 'row', gap: 14, marginTop: space.md }}>
        {p ? (
          <View style={{ width: 56, borderRadius: radius.md, backgroundColor: colors.dateTile, alignItems: 'center', paddingVertical: 8 }} accessibilityLabel={`${p.day}. ${tr(MONTHS_SHORT[p.month0])}`}>
            <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr(MONTHS_SHORT[p.month0])}</Text>
            <Text color={colors.brand} style={{ fontSize: 24, fontWeight: '700', lineHeight: 28 }}>{p.day}</Text>
            <Text color={colors.muted} style={{ fontSize: 11 }}>{weekdayShort(p.weekday)}</Text>
          </View>
        ) : null}
        <View style={{ flex: 1, gap: 4 }}>
          <Text v="h2">{post.title}</Text>
          {post.body ? <Text v="body" color={colors.textSoft}>{post.body}</Text> : null}
          <Text v="small" color={colors.muted}>{[when, post.place].filter(Boolean).join(' · ')}</Text>
          {post.visibility === 'members' ? <MembersOnly /> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.sm }}>
        <ReactButton label="Zusagen" activeLabel="✓ Ich komme" filled post={post} onPress={onReact} />
        <Text v="small" color={colors.muted}>{post.reactionCount} Zusagen</Text>
      </View>
    </Card>
  );
}

export function FamilyCard({ post, onReact }: { post: Post; onReact: () => void }) {
  const { colors } = useTheme();
  const wedding = post.category === 'Hochzeit';
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {wedding ? (
        <View style={{ height: 92, backgroundColor: colors.header, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 14 }}>
          <Icon name="rings" size={40} color={colors.accent} stroke={1.4} />
          <Text arabic color={colors.accent} style={{ fontSize: 26, lineHeight: 40 }}>بارك الله لكما</Text>
        </View>
      ) : null}
      <View style={{ padding: space.lg, paddingTop: wedding ? 14 : space.lg, gap: 6 }}>
        <Text v="label" color={colors.tintInk}>{wedding ? 'Eheschließung' : post.category ?? 'Familie'}</Text>
        <Text v="h2">{post.title}</Text>
        {post.body ? <Text v="body" color={colors.textSoft}>{post.body}</Text> : null}
        {post.visibility === 'members' ? <MembersOnly /> : null}
        <View style={{ flexDirection: 'row', marginTop: space.sm }}>
          <ReactButton label="Mabruk" post={post} onPress={onReact} />
        </View>
      </View>
    </Card>
  );
}

export function NewsCard({ post }: { post: Post }) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: 6 }}>
      <CardLabel label={post.category ?? 'Neuigkeit'} right={relativeTime(post.publishedAt)} />
      <Text v="h2">{post.title}</Text>
      {post.body ? <Text v="body" color={colors.textSoft}>{post.body}</Text> : null}
      {post.visibility === 'members' ? <MembersOnly /> : null}
    </Card>
  );
}

export function CondolenceCard({ post, onReact }: { post: Post; onReact: () => void }) {
  const { colors } = useTheme();
  return (
    <Card tone="muted" style={{ paddingVertical: 18, gap: 6 }}>
      <Text arabic style={{ fontSize: 22, textAlign: 'center', lineHeight: 36 }}>إنا لله وإنا إليه راجعون</Text>
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center' }}>Wir gehören Allah, und zu Ihm kehren wir zurück.</Text>
      <Text v="h3" style={{ textAlign: 'center', marginTop: 8 }}>{post.title}</Text>
      {post.body ? (
        <View style={{ backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, marginTop: 8 }}>
          <Text v="body" style={{ lineHeight: 22 }}>{post.body}</Text>
        </View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityState={{ selected: post.reacted }} accessibilityLabel={`Beileid aussprechen, ${post.reactionCount}`} onPress={onReact}
        style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center', marginTop: 8, backgroundColor: post.reacted ? colors.tint : 'transparent' }}>
        <Text style={{ fontWeight: '600', fontSize: 14 }}>{post.reacted ? 'Beileid ausgesprochen' : 'Beileid aussprechen'} · {post.reactionCount}</Text>
      </Pressable>
    </Card>
  );
}

/** Antippen öffnet die Detailseite; Zusagen und Mabruk bleiben eigene Knöpfe. */
export function PostCard({ post, onReact, onOpen }: { post: Post; onReact: () => void; onOpen?: () => void }) {
  const card = <PostCardBody post={post} onReact={onReact} />;
  if (!onOpen) return card;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${post.title}. Details öffnen`} onPress={onOpen}>{card}</Pressable>;
}

function PostCardBody({ post, onReact }: { post: Post; onReact: () => void }) {
  switch (post.kind) {
    case 'event': return <EventCard post={post} onReact={onReact} />;
    case 'family': return <FamilyCard post={post} onReact={onReact} />;
    case 'condolence': return <CondolenceCard post={post} onReact={onReact} />;
    default: return <NewsCard post={post} />;
  }
}

export function CampaignTeaser({ campaign, onPress }: { campaign: Campaign; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Spendenaktion ${campaign.title}`} onPress={onPress}>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text v="label" color={colors.brand}>Spendenaktion</Text>
          <Text v="small" color={colors.brand} style={{ fontWeight: '600' }}>Spenden ›</Text>
        </View>
        <Text v="h2">{campaign.title}</Text>
        <View style={{ marginTop: 6 }}><Progress percent={percent(campaign.raisedCents, campaign.goalCents)} /></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
          <Text v="small" color={colors.muted}><Text v="small" style={{ fontWeight: '700' }}>{formatCents(campaign.raisedCents)}</Text> von {formatCents(campaign.goalCents)}</Text>
          <Text v="small" color={colors.muted}>{campaign.donorCount} Spender</Text>
        </View>
      </Card>
    </Pressable>
  );
}

export { HeaderPattern };
