import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../auth/session';
import { SpecialDayCard } from '../components/SpecialDayCard';
import { CampaignTeaser, PostCard } from '../components/PostCards';
import { PollCard } from '../components/PollCard';
import { ChallengeCard } from '../components/ChallengeCard';
import { challengeFeedAt } from '../domain/challenges';
import { DuaOfDayCard } from '../components/DuaOfDayCard';
import { Icon } from '../components/Icon';
import { HeaderBand, Screen } from '../components/Screen';
import { Avatar, Chip, Empty, ErrorState, Loading, Notice, Text } from '../components/ui';
import { useToast } from '../components/feedback';
import { useLoad } from '../data/useLoad';
import { useSettings } from '../data/settings';
import { initials } from '../domain/format';
import { nextPrayer } from '../domain/prayer';
import { FeedFilter, feedFilters, canEdit, matchesFilter } from '../domain/rules';
import { dayKey, untilText } from '../domain/time';
import { Poll, Post, PrayerDay } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { ApiError } from '../data/api';
import { tr } from '../i18n/lang';

/** Start: Neuigkeiten der Gemeinde, nächstes Gebet im Kopf (README, Abschnitt 3). */
export function StartScreen() {
  const { colors } = useTheme();
  const { api, profile, epoch } = useSession();
  const nav = useNav();
  const toast = useToast();
  const [filter, setFilter] = useState<FeedFilter>('all');
  const posts = useLoad(() => api.posts(), [api, epoch]);
  const campaigns = useLoad(() => api.campaigns(), [api, epoch]);
  const polls = useLoad(() => api.polls(), [api, epoch]);
  const challenges = useLoad(() => api.challenges(), [api, epoch]);
  // Nach dem Abstimmen die Antwort des Servers zeigen, ohne die ganze Liste neu zu laden.
  const [votedPolls, setVotedPolls] = useState<Record<string, Poll>>({});
  useEffect(() => setVotedPolls({}), [polls.data]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);

  const { settings } = useSettings();
  const place = settings.location;
  const at = useMemo(() => ({ lat: place.lat, lon: place.lon }), [place.lat, place.lon]);
  const today = dayKey(new Date(now).toISOString());
  const prayer = useLoad<{ day: PrayerDay; tomorrow: PrayerDay | null }>(async () => {
    const day = await api.prayerTimes(today, at);
    const done = nextPrayer(day, Date.now()) === null;
    if (!done) return { day, tomorrow: null };
    const t = new Date(Date.now() + 24 * 3600_000);
    return { day, tomorrow: await api.prayerTimes(dayKey(t.toISOString()), at) };
  }, [api, today, at.lat, at.lon]);

  const tomorrow = dayKey(new Date(now + 24 * 3600_000).toISOString());
  const special = useLoad(() => api.specialDays(today, tomorrow), [api, today]);
  // Montag/Donnerstag nur am Tag selbst, nicht schon als „Morgen“-Karte.
  const specialAll = (special.data ?? []).filter((d) => d.kind !== 'info' && !(d.id === 'mon-thu' && d.date !== today));
  // Eine Karte genügt: der heutige Tag, sonst der morgige (bei den weißen Tagen nicht zwei Karten übereinander).
  const specialToday = (specialAll.some((d) => d.date === today) ? specialAll.filter((d) => d.date === today) : specialAll).slice(0, 1);

  const next = useMemo(() => {
    if (!prayer.data) return null;
    return nextPrayer(prayer.data.day, now) ?? (prayer.data.tomorrow ? nextPrayer(prayer.data.tomorrow, now) : null);
  }, [prayer.data, now]);

  const react = useCallback(async (post: Post) => {
    try { await api.toggleReaction(post.id); posts.refresh(); }
    catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); }
  }, [api, profile, nav, toast, posts]);

  const items = (posts.data ?? []).filter((p) => matchesFilter(p, filter));
  const showCampaigns = filter === 'all' || filter === 'donate';
  const showPolls = filter === 'all' || filter === 'poll';
  const showChallenges = filter === 'all' || filter === 'challenge';
  const challengeList = challenges.data ?? [];
  const nowIso = new Date(now).toISOString();
  const pollList = (polls.data ?? []).map((p) => votedPolls[p.id] ?? p);
  const camp = campaigns.data ?? [];
  // Beiträge und Spendenaktionen in einer Liste nach Veröffentlichung; „Erneut anzeigen“ setzt den Eintrag wieder nach oben.
  const feed = [
    ...items.map((post) => ({ type: 'post' as const, at: post.publishedAt, post })),
    ...(showCampaigns ? camp.map((campaign) => ({ type: 'campaign' as const, at: campaign.publishedAt, campaign })) : []),
    ...(showPolls ? pollList.map((poll) => ({ type: 'poll' as const, at: poll.publishedAt, poll })) : []),
    // Laufende Challenges stehen oben (README, Abschnitt 19), beendete und kommende nach Veröffentlichung.
    ...(showChallenges ? challengeList.map((challenge) => ({ type: 'challenge' as const, at: challengeFeedAt(challenge, nowIso), challenge })) : []),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const header = (
    <HeaderBand>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View>
          <Text arabic color={colors.accent} style={{ fontSize: 20, lineHeight: 28 }}>السلام عليكم</Text>
          <Text color="#FFFFFF" style={{ fontSize: 26, fontWeight: '600', lineHeight: 32 }} accessibilityRole="header">DMZ Gemeinde</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={profile ? 'Profil öffnen' : 'Anmelden'} onPress={() => (profile ? nav.switchTab('profile') : nav.push({ name: 'login' }))}
          style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
          {profile ? <Avatar text={initials(profile.displayName)} /> : (
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="user" size={22} color="#2F404C" /></View>
          )}
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={next ? tr('Nächstes Gebet {0} um {1} Uhr, {2}', tr(next.name), next.time, untilText(next.at, now)) : tr('Gebetszeiten öffnen')} onPress={() => nav.switchTab('prayer')}
        style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.headerGlass, borderRadius: 14, padding: 12, minHeight: 56 }}>
        <Icon name="clock" size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text v="caption" color={colors.onHeaderSoft} style={{ fontSize: 12 }}>Nächstes Gebet</Text>
          <Text color="#FFFFFF" style={{ fontSize: 16, fontWeight: '600' }}>{next ? `${tr(next.name)} · ${next.time} ${tr('Uhr')}`.trim() : prayer.error ? 'Zeiten nicht verfügbar' : '…'}</Text>
        </View>
        {next ? <Text color={colors.accent} style={{ fontSize: 13, fontWeight: '600' }}>{untilText(next.at, now)}</Text> : null}
      </Pressable>
    </HeaderBand>
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen header={header} onRefresh={() => { posts.refresh(); campaigns.refresh(); polls.refresh(); challenges.refresh(); prayer.reload(); }} refreshing={posts.refreshing}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 6 }}>
          {feedFilters.map((f) => <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />)}
        </ScrollView>

        {specialToday.map((d) => <SpecialDayCard key={`${d.date}-${d.id}`} day={d} when={d.date === today ? 'Heute' : 'Morgen'} />)}
        {filter === 'all' ? <DuaOfDayCard dateKey={today} /> : null}
        {!profile ? <Notice text="Du siehst die öffentlichen Beiträge. Aktive Mitglieder sehen nach der Anmeldung mehr, zum Beispiel die Gemeindereise und die Unterrichtskreise." /> : null}
        {profile?.status === 'pending' ? <Notice icon="clock" text="Dein Konto wartet auf Freischaltung durch die Verwaltung. Danach siehst du hier auch die Beiträge für aktive Mitglieder." /> : null}

        {posts.loading && !posts.data ? <Loading /> : null}
        {posts.error && !posts.data ? <ErrorState message={posts.error} onRetry={posts.reload} /> : null}
        {polls.error && !polls.data && showPolls ? <ErrorState message={polls.error} onRetry={polls.reload} /> : null}
        {challenges.error && !challenges.data && showChallenges ? <ErrorState message={challenges.error} onRetry={challenges.reload} /> : null}
        {posts.data && items.length === 0 && !(showCampaigns && camp.length) && !(showPolls && pollList.length) && !(showChallenges && challengeList.length) ? <Empty title="Noch nichts hier" hint="Neue Beiträge der Gemeinde erscheinen an dieser Stelle." /> : null}

        {feed.map((f) => f.type === 'post' ? (
          <PostCard key={f.post.id} post={f.post} onReact={() => react(f.post)} onOpen={() => nav.push({ name: 'postDetail', id: f.post.id })} />
        ) : f.type === 'challenge' ? (
          <ChallengeCard key={f.challenge.id} challenge={f.challenge} now={now} onOpen={() => nav.push({ name: 'challengeDetail', id: f.challenge.id })} />
        ) : f.type === 'poll' ? (
          <PollCard key={f.poll.id} poll={f.poll} onChanged={(p) => setVotedPolls((m) => ({ ...m, [p.id]: p }))} />
        ) : (
          <CampaignTeaser key={f.campaign.id} campaign={f.campaign} onPress={() => nav.push({ name: 'campaignDetail', id: f.campaign.id })} />
        ))}
        <View style={{ height: canEdit(profile) ? 72 : 0 }} />
      </Screen>
      {canEdit(profile) ? (
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Beitrag veröffentlichen')} onPress={() => nav.push({ name: 'post' })}
          style={{ position: 'absolute', right: 18, bottom: 18, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}>
          <Icon name="plus" size={24} color="#2F404C" />
        </Pressable>
      ) : null}
    </View>
  );
}
