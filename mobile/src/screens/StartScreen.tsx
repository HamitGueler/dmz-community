import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../auth/session';
import { SpecialDayCard } from '../components/SpecialDayCard';
import { CampaignTeaser, PostCard } from '../components/PostCards';
import { PollCard } from '../components/PollCard';
import { ChallengeCard } from '../components/ChallengeCard';
import { challengeFeedAt } from '../domain/challenges';
import { DuaOfDayCard } from '../components/DuaOfDayCard';
import { SupportHint } from '../components/SupportHint';
import { hideHint, showSupportHint, withFirstSeen } from '../domain/support';
import { Icon } from '../components/Icon';
import { HeaderBand, Screen } from '../components/Screen';
import { Avatar, Chip, Empty, ErrorState, Loading, Notice, Text } from '../components/ui';
import { NewEntrySheet, createRoute } from '../components/NewEntry';
import { choices } from '../theme/choices';
import { radius } from '../theme';
import { useToast } from '../components/feedback';
import { useLoad } from '../data/useLoad';
import { useSettings } from '../data/settings';
import { initials } from '../domain/format';
import { nextPrayer, prayerProgress } from '../domain/prayer';
import { FeedFilter, feedFilters, canEdit, matchesFilter } from '../domain/rules';
import { dayKey, untilText } from '../domain/time';
import { Poll, Post, PrayerDay } from '../domain/types';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';
import { ApiError } from '../data/api';
import { isRtl, tr } from '../i18n/lang';
import { track } from '../data/usage';

/** Gast-Hinweis „Mitglieder sehen mehr“: bis zum nächsten Start ausgeblendet, wenn man ihn wegklickt. */
let hiddenGuestHint = false;

/** Gast-Hinweis in einer Zeile mit „Anmelden“ und Schließen (statt vier Zeilen Text). */
function GuestHint({ onLogin, onClose }: { onLogin: () => void; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="summary" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surfaceMuted, borderRadius: radius.lg, paddingVertical: 6, paddingStart: 14, paddingEnd: 4 }}>
      <Icon name="lock" size={18} color={colors.muted} />
      <Text v="small" color={colors.textSoft} style={{ flex: 1 }}>Mitglieder sehen nach der Anmeldung mehr.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Anmelden')} onPress={onLogin} style={{ minHeight: 48, justifyContent: 'center' }}>
        <View style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.fill, justifyContent: 'center' }}><Text color={colors.onFill} style={{ fontSize: 14, fontWeight: '600' }}>Anmelden</Text></View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Hinweis ausblenden')} onPress={onClose} style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="close" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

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
  const [creating, setCreating] = useState(false);
  const [guestHint, setGuestHint] = useState(!hiddenGuestHint);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);

  const { settings, ready, update } = useSettings();
  const place = settings.location;
  const at = useMemo(() => ({ lat: place.lat, lon: place.lon }), [place.lat, place.lon]);
  const today = dayKey(new Date(now).toISOString());
  // Ersten Tag merken, ab dem der Hinweis auf die freiwillige Unterstützung frühestens nach einer Woche erscheint.
  useEffect(() => { if (ready && !settings.support.firstSeen) update((x) => ({ ...x, support: withFirstSeen(x.support, today) })); }, [ready, settings.support.firstSeen, today, update]);
  const guestHintShown = !profile && guestHint;
  const supportHint = ready && !guestHintShown && showSupportHint(settings.support, today);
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
    try { if ((await api.toggleReaction(post.id)).reacted) track('reaction'); posts.refresh(); }
    catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); }
  }, [api, toast, posts]);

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

  const progress = next && prayer.data ? prayerProgress([...prayer.data.day.times, ...(prayer.data.tomorrow?.times ?? [])], next, now) : 0;
  const header = (
    <HeaderBand>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text arabic color={colors.accent} style={{ fontSize: 18, lineHeight: 26, textAlign: isRtl() ? 'right' : 'left' }}>السلام عليكم</Text>
          <Text color={colors.onHeader} style={{ fontSize: 24, fontWeight: '700', lineHeight: 30 }} accessibilityRole="header">DMZ Gemeinde</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr(profile ? 'Profil öffnen' : 'Anmelden')} onPress={() => (profile ? (choices.profileTab ? nav.switchTab('profile') : nav.push({ name: 'profile' })) : nav.push({ name: 'login' }))}
          style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
          {profile ? <Avatar text={initials(profile.displayName)} size={48} /> : (
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="user" size={22} color={colors.onAccent} /></View>
          )}
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={next ? tr('Nächstes Gebet {0} um {1} Uhr, {2}', tr(next.name), next.time, untilText(next.at, now)) : tr('Gebetszeiten öffnen')} onPress={() => nav.switchTab('prayer')}
        style={{ marginTop: 14, backgroundColor: colors.headerGlass, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="clock" size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text v="caption" color={colors.onHeaderSoft}>Nächstes Gebet</Text>
            <Text color={colors.onHeader} style={{ fontSize: 17, fontWeight: '600', lineHeight: 22, fontVariant: ['tabular-nums'] }}>{next ? `${tr(next.name)} · ${next.time}` : prayer.error ? 'Zeiten nicht verfügbar' : '…'}</Text>
          </View>
          {next ? <Text color={colors.accent} style={{ fontSize: 14, fontWeight: '600', flexShrink: 1, maxWidth: '42%', textAlign: 'right' }}>{untilText(next.at, now)}</Text> : null}
          <Icon name="chevron" size={18} color={colors.onHeaderSoft} />
        </View>
        {next ? (
          <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.16)', marginTop: 10, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={{ width: `${progress}%`, height: '100%', backgroundColor: colors.accent, borderRadius: 2 }} />
          </View>
        ) : null}
      </Pressable>
    </HeaderBand>
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen header={header} onRefresh={() => { posts.refresh(); campaigns.refresh(); polls.refresh(); challenges.refresh(); prayer.reload(); }} refreshing={posts.refreshing}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingTop: 2, paddingHorizontal: 16 }}>
          {feedFilters.map((f) => <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />)}
        </ScrollView>

        {filter === 'all' ? specialToday.map((d) => <SpecialDayCard key={`${d.date}-${d.id}`} day={d} when={d.date === today ? 'Heute' : 'Morgen'} />) : null}
        {!profile && guestHint && filter === 'all' ? <GuestHint onLogin={() => nav.push({ name: 'login' })} onClose={() => { hiddenGuestHint = true; setGuestHint(false); }} /> : null}
        {filter === 'all' ? <DuaOfDayCard dateKey={today} /> : null}
        {filter === 'all' && supportHint ? <SupportHint onOpen={() => nav.push({ name: 'support' })} onClose={() => update((x) => ({ ...x, support: hideHint(x.support, today) }))} /> : null}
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
        <View style={{ height: canEdit(profile) ? 76 : 0 }} />
      </Screen>
      {canEdit(profile) ? (
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Neu anlegen: Beitrag, Termin, Spendenaktion und mehr')} onPress={() => setCreating(true)}
          style={{ position: 'absolute', end: 16, bottom: 16, minHeight: 52, paddingStart: 14, paddingEnd: 18, borderRadius: 26, backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center', gap: 6, elevation: 6, shadowColor: colors.shadow, shadowOpacity: 0.25, shadowRadius: 9, shadowOffset: { width: 0, height: 6 } }}>
          <Icon name="plus" size={22} color={colors.onFill} />
          <Text color={colors.onFill} style={{ fontSize: 15, fontWeight: '600' }}>Neu</Text>
        </Pressable>
      ) : null}
      <NewEntrySheet visible={creating} onClose={() => setCreating(false)} onPick={(k) => { setCreating(false); nav.push(createRoute(k)); }} />
    </View>
  );
}
