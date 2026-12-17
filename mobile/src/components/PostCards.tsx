import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { formatCents, percent } from '../domain/format';
import { cardTime, postedLabel, berlinParts, weekdayShort, formatTime } from '../domain/time';
import { choices } from '../theme/choices';
import { Campaign, Post } from '../domain/types';
import { tr } from '../i18n/lang';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Burst, Calm } from './Burst';
import { useSession } from '../auth/session';
import { HeaderPattern, Icon } from './Icon';
import { Badge, Card, Progress, Text } from './ui';

const MONTHS_SHORT = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
type IconKey = React.ComponentProps<typeof Icon>['name'];

/**
 * Kopfzeile jeder Karte (README, Abschnitt 3): Art mit Symbol links, rechts klein und grau die Zeit (Wahlpunkt A).
 * Alle Karten haben denselben Aufbau: Kopfzeile, Titel, Text, Aktion.
 */
function CardLabel({ icon, label, at, color, extra }: { icon?: IconKey; label: string; at?: string; color?: string; extra?: React.ReactNode }) {
  const { colors } = useTheme();
  const c = color ?? colors.tintInk;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        {icon ? <Icon name={icon} size={15} color={c} stroke={2} /> : null}
        <Text v="label" color={c} style={{ flexShrink: 1 }}>{label}</Text>
      </View>
      {extra}
      {at ? <Posted at={at} style={{ marginLeft: 'auto' }} /> : null}
    </View>
  );
}

/** Zeit an der Karte klein und zurückhaltend (Wahlpunkt A, `theme/choices.ts`); Vorlesen immer mit ganzem Datum. */
export function Posted({ at, style }: { at: string; style?: React.ComponentProps<typeof Text>['style'] }) {
  const { colors } = useTheme();
  const text = cardTime(at, choices.postTime);
  if (!text) return null;
  return <Text v="caption" color={colors.muted} style={[{ fontSize: 12, fontVariant: ['tabular-nums'] }, style]} accessibilityLabel={postedLabel(at)}>{text}</Text>;
}

const MembersOnly = () => <Badge label="Nur Mitglieder" icon="lock" tone="muted" />;

/** Titelbild randlos oben in der Karte, falls der Beitrag eines hat. */
function CardCover({ imageId, height = 148 }: { imageId: string | null; height?: number }) {
  const { api } = useSession();
  const { colors } = useTheme();
  const uri = imageId ? api.imageUrl(imageId) : null;
  if (!uri) return null;
  return <Image source={{ uri }} accessibilityIgnoresInvertColors resizeMode="cover" accessible={false} style={{ width: '100%', height, backgroundColor: colors.surfaceMuted }} />;
}

/** Fuß der Karte: was die Detailseite zusätzlich bietet (Video, Links) und „Weiterlesen“. */
function MoreHints({ post }: { post: Post }) {
  const { colors } = useTheme();
  const r = post.rich;
  const items = [
    r.youtubeId ? tr('▶ Video') : null,
    r.links.length === 1 ? tr('1 Link') : r.links.length > 1 ? tr('{0} Links', r.links.length) : null,
  ].filter(Boolean) as string[];
  if (!items.length && !r.details) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.sm, flexWrap: 'wrap', minHeight: 32 }}>
      {items.map((t) => (
        <View key={t} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 13, backgroundColor: colors.surfaceMuted }}><Text v="caption" color={colors.textSoft} style={{ fontWeight: '500' }}>{t}</Text></View>
      ))}
      <Text v="small" color={colors.brand} style={{ fontWeight: '600', marginLeft: 'auto' }}>Weiterlesen ›</Text>
    </View>
  );
}

/** Reaktionsknopf: „Zusagen“, „Mabruk“. */
export function ReactButton({ label, activeLabel, post, onPress, filled = false, calm = false }: { label: string; activeLabel?: string; post: Post; onPress: () => void; filled?: boolean; calm?: boolean }) {
  const { colors } = useTheme();
  const on = post.reacted;
  const text = on ? activeLabel ?? label : label;
  const [plays, setPlays] = React.useState(0);
  // Die Feier läuft nur beim Zusagen oder Gratulieren, nicht beim Zurücknehmen.
  const press = () => { if (!on) setPlays((n) => n + 1); onPress(); };
  // Beileid bekommt eine ruhige Rückmeldung statt Konfetti.
  const Wrap = calm ? Calm : Burst;
  return (
    <Wrap play={plays}>
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${text}, ${post.reactionCount}`} onPress={press}
      style={{ minHeight: 48, justifyContent: 'center' }}>
      <View style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? colors.tint : filled ? colors.fill : colors.card, borderWidth: 1, borderColor: on ? colors.tintBorder : filled ? colors.fill : colors.border }}>
        {filled ? null : <Icon name="heart" size={18} color={on ? colors.tintInk : colors.text} fill={on ? colors.tintInk : 'none'} />}
        <Text style={{ fontWeight: on || filled ? '600' : '500', fontSize: 14 }} color={on ? colors.tintInk : filled ? colors.onFill : colors.text}>{text}{filled ? '' : ` · ${post.reactionCount}`}</Text>
      </View>
    </Pressable>
    </Wrap>
  );
}

export function EventCard({ post, onReact }: { post: Post; onReact: () => void }) {
  const { colors } = useTheme();
  const p = post.startsAt ? berlinParts(post.startsAt) : null;
  const when = post.startsAt ? `${weekdayShort(berlinParts(post.startsAt).weekday)}, ${formatTime(post.startsAt)}${post.endsAt ? '–' + formatTime(post.endsAt) : ''} ${tr('Uhr')}`.trim() : '';
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <CardCover imageId={post.rich.imageId} height={130} />
      <View style={{ padding: space.lg }}>
        <CardLabel icon="calendar" label="Termin" at={post.publishedAt} extra={post.visibility === 'members' ? <MembersOnly /> : null} />
        <View style={{ flexDirection: 'row', gap: 14, marginTop: space.md }}>
          {p ? (
            <View style={{ width: 56, borderRadius: radius.md, backgroundColor: colors.dateTile, alignItems: 'center', paddingVertical: 8, alignSelf: 'flex-start' }} accessibilityLabel={`${p.day}. ${tr(MONTHS_SHORT[p.month0])}`}>
              <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr(MONTHS_SHORT[p.month0])}</Text>
              <Text color={colors.brand} style={{ fontSize: 24, fontWeight: '700', lineHeight: 28 }}>{p.day}</Text>
              <Text v="caption" color={colors.muted}>{weekdayShort(p.weekday)}</Text>
            </View>
          ) : null}
          <View style={{ flex: 1, gap: 6 }}>
            <Text v="h2">{post.title}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
              {when ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="clock" size={15} color={colors.muted} /><Text v="small" color={colors.muted}>{when}</Text></View> : null}
              {post.place ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}><Icon name="pin" size={15} color={colors.muted} /><Text v="small" color={colors.muted} style={{ flexShrink: 1 }}>{post.place}</Text></View> : null}
            </View>
            {post.body ? <Text v="body" color={colors.textSoft}>{post.body}</Text> : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.sm, flexWrap: 'wrap' }}>
          <ReactButton label="Zusagen" activeLabel="Ich komme ✓" filled post={post} onPress={onReact} />
          <Text v="small" color={colors.muted}>{tr('{0} kommen', post.reactionCount)}</Text>
        </View>
        <MoreHints post={post} />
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
        <View style={{ height: 88, backgroundColor: colors.header, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 14 }}>
          <Icon name="rings" size={38} color={colors.accent} stroke={1.4} />
          <Text arabic color={colors.accent} style={{ fontSize: 26, lineHeight: 40 }}>بارك الله لكما</Text>
        </View>
      ) : <CardCover imageId={post.rich.imageId} />}
      <View style={{ padding: space.lg, gap: 6 }}>
        <CardLabel icon="people" label={post.category ? `${tr('Familie')} · ${tr(wedding ? 'Eheschließung' : post.category)}` : 'Familie'} at={post.publishedAt} extra={post.visibility === 'members' ? <MembersOnly /> : null} />
        <Text v="h2" style={{ marginTop: 2 }}>{post.title}</Text>
        {post.body ? <Text v="body" color={colors.textSoft}>{post.body}</Text> : null}
        <View style={{ flexDirection: 'row', marginTop: space.xs }}>
          <ReactButton label="Mabruk" post={post} onPress={onReact} />
        </View>
        <MoreHints post={post} />
      </View>
    </Card>
  );
}

export function NewsCard({ post }: { post: Post }) {
  const { colors } = useTheme();
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <CardCover imageId={post.rich.imageId} />
      <View style={{ padding: space.lg, gap: 6 }}>
        <CardLabel icon="megaphone" label={post.category ?? 'Neuigkeit'} at={post.publishedAt} extra={post.visibility === 'members' ? <MembersOnly /> : null} />
        <Text v="h2" style={{ marginTop: 2 }}>{post.title}</Text>
        {post.body ? <Text v="body" color={colors.textSoft}>{post.body}</Text> : null}
        <MoreHints post={post} />
      </View>
    </Card>
  );
}

export function CondolenceCard({ post, onReact }: { post: Post; onReact: () => void }) {
  const { colors } = useTheme();
  const [plays, setPlays] = React.useState(0);
  const press = () => { if (!post.reacted) setPlays((n) => n + 1); onReact(); };
  return (
    <Card tone="muted" style={{ gap: 6 }}>
      <CardLabel icon="info" label="Trauer" at={post.publishedAt} color={colors.textSoft} extra={post.visibility === 'members' ? <MembersOnly /> : null} />
      <Text arabic style={{ fontSize: 22, textAlign: 'center', lineHeight: 36, marginTop: 6 }}>إنا لله وإنا إليه راجعون</Text>
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center' }}>Wir gehören Allah, und zu Ihm kehren wir zurück.</Text>
      <Text v="h3" style={{ textAlign: 'center', marginTop: 8 }}>{post.title}</Text>
      {post.body ? <Text v="small" color={colors.textSoft} style={{ textAlign: 'center' }}>{post.body}</Text> : null}
      <Calm play={plays}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: post.reacted }} accessibilityLabel={`${tr('Beileid aussprechen')}, ${post.reactionCount}`} onPress={press}
        style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: post.reacted ? colors.tintBorder : colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 8, backgroundColor: post.reacted ? colors.tint : colors.card }}>
        <Text style={{ fontWeight: '600', fontSize: 15 }} color={post.reacted ? colors.tintInk : colors.text}>{post.reacted ? 'Beileid ausgesprochen' : 'Beileid aussprechen'} · {post.reactionCount}</Text>
      </Pressable>
      </Calm>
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

/** Spendenaktion auf Start: Bild, Kopfzeile, Titel, Balken, Stand und ein klarer Knopf. Antippen öffnet die Detailseite. */
export function CampaignTeaser({ campaign, onPress }: { campaign: Campaign; onPress: () => void }) {
  const { colors } = useTheme();
  const pct = percent(campaign.raisedCents, campaign.goalCents);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr('Spendenaktion {0}, {1} Prozent. Details öffnen', campaign.title, pct)} onPress={onPress}>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <CardCover imageId={campaign.rich.imageId} height={112} />
        <View style={{ padding: space.lg, gap: 6 }}>
          <CardLabel icon="heart" label="Spendenaktion" at={campaign.publishedAt} />
          <Text v="h2" style={{ marginTop: 2 }}>{campaign.title}</Text>
          <View style={{ marginTop: 6 }}><Progress percent={pct} /></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text v="small" color={colors.muted} style={{ flexShrink: 1 }}>{tr('{0} von {1}', formatCents(campaign.raisedCents), formatCents(campaign.goalCents))}</Text>
            <Text v="small" color={colors.muted}>{pct} %</Text>
          </View>
          <View style={{ marginTop: 6, minHeight: 48, borderRadius: radius.md, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon name="heart" size={18} color={colors.onAccent} />
            <Text style={{ fontWeight: '600', fontSize: 15 }} color={colors.onAccent}>Jetzt spenden</Text>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export { HeaderPattern };
