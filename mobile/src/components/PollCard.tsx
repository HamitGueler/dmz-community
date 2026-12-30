import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { ApiError } from '../data/api';
import { leadingOptions, optionPercent } from '../domain/polls';
import { formatDate, formatTime } from '../domain/time';
import { Posted } from './PostCards';
import { Poll } from '../domain/types';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { Badge, Button, Card, InlineError, Text } from './ui';
import { track } from '../data/usage';

/** „Beendet“, „Läuft bis 20.12.2026, 18:00 Uhr“ oder „Läuft“. */
export function pollStatusText(poll: Pick<Poll, 'closed' | 'closesAt'>): string {
  if (poll.closed) return tr('Beendet');
  return poll.closesAt ? tr('Läuft bis {0}, {1} Uhr', formatDate(poll.closesAt), formatTime(poll.closesAt)) : tr('Läuft');
}
export const votersText = (n: number) => (n === 1 ? tr('1 Stimme') : tr('{0} Stimmen', n));

/** Ergebnis als Balken je Antwort; führende Antworten hervorgehoben. Für Karte und Verwaltung. */
export function PollResults({ poll }: { poll: Poll }) {
  const { colors } = useTheme();
  const lead = new Set(leadingOptions(poll));
  return (
    <View style={{ gap: space.sm }}>
      {poll.options.map((o) => {
        const pct = optionPercent(o.votes, poll.voters);
        const mine = poll.myVotes.includes(o.id);
        const top = lead.has(o.id);
        return (
          <View key={o.id} accessible accessibilityLabel={tr('{0}: {1} Prozent, {2}', o.text, pct, votersText(o.votes ?? 0)) + (mine ? `, ${tr('deine Wahl')}` : '')} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {mine ? <Icon name="check" size={16} color={colors.brand} /> : null}
              <Text v="body" style={{ flex: 1, fontWeight: top ? '600' : '400' }}>{o.text}</Text>
              <Text v="small" color={colors.muted}>{o.votes ?? 0} · {pct} %</Text>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: top ? colors.progress : colors.gold }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Umfrage auf der Startseite (README, Abschnitt 18): Antworten antippen, „Abstimmen“. Danach (wenn erlaubt) das Ergebnis
 * mit „Stimme ändern“. Gäste und wartende Konten sehen die Frage mit einem Hinweis zur Anmeldung.
 */
export function PollCard({ poll, onChanged }: { poll: Poll; onChanged: (p: Poll) => void }) {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const [picked, setPicked] = useState<string[]>(poll.myVotes);
  const [editing, setEditing] = useState(poll.myVotes.length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Nur bei einer anderen Umfrage oder geänderter eigener Stimme zurücksetzen, nicht bei jedem neuen Array vom Server.
  const myVotesKey = poll.myVotes.join(',');
  useEffect(() => {
    const mine = myVotesKey ? myVotesKey.split(',') : [];
    setPicked(mine); setEditing(mine.length === 0);
  }, [poll.id, myVotesKey]);

  const voted = poll.myVotes.length > 0;
  const showResults = poll.voters !== null && (!editing || !poll.canVote);
  const choosing = poll.canVote && editing;

  const toggle = (id: string) => {
    setError(null);
    setPicked((p) => (poll.multipleChoice ? (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]) : [id]));
  };
  const submit = async (ids: string[]) => {
    setBusy(true); setError(null);
    try { const next = await api.vote(poll.id, ids); if (ids.length > 0) track('pollVote'); onChanged(next); }
    catch (e) { setError(e instanceof ApiError ? e.message : tr('Das hat nicht geklappt. Bitte erneut versuchen.')); }
    finally { setBusy(false); }
  };

  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="poll" size={16} color={colors.brand} stroke={2} />
        <Text v="label" color={colors.brand}>{tr('Umfrage')}</Text>
        <Posted at={poll.publishedAt} style={{ marginLeft: 'auto' }} />
      </View>
      <View style={{ gap: 4 }}>
        <Text v="h2">{poll.question}</Text>
        {poll.description ? <Text v="body" color={colors.textSoft}>{poll.description}</Text> : null}
        <Text v="small" color={colors.muted}>
          {[pollStatusText(poll), poll.multipleChoice ? tr('mehrere Antworten möglich') : null, poll.voters !== null ? votersText(poll.voters) : null].filter(Boolean).join(' · ')}
        </Text>
        {poll.visibility === 'members' ? <View style={{ flexDirection: 'row' }}><Badge label="Nur Mitglieder" icon="lock" /></View> : null}
      </View>

      {choosing ? (
        <View style={{ gap: space.sm }} accessibilityRole={poll.multipleChoice ? undefined : 'radiogroup'}>
          {poll.options.map((o) => {
            const on = picked.includes(o.id);
            return (
              <Pressable key={o.id} accessibilityRole={poll.multipleChoice ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} accessibilityLabel={o.text} onPress={() => toggle(o.id)}
                style={{ minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1,
                  borderColor: on ? colors.tintBorder : colors.border, backgroundColor: on ? colors.tint : colors.card }}>
                <View style={{ width: 22, height: 22, borderRadius: poll.multipleChoice ? 6 : 11, borderWidth: 2, borderColor: on ? colors.brand : colors.muted, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.brand : 'transparent' }}>
                  {on ? <Icon name="check" size={14} color={colors.card} stroke={2.6} /> : null}
                </View>
                <Text v="body" style={{ flex: 1, paddingVertical: 10 }} color={on ? colors.tintInk : colors.text}>{o.text}</Text>
              </Pressable>
            );
          })}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button label={voted ? 'Stimme speichern' : 'Abstimmen'} busy={busy} disabled={picked.length === 0} onPress={() => submit(picked)} />
            </View>
            {voted ? <Button label="Abbrechen" kind="outline" disabled={busy} onPress={() => { setPicked(poll.myVotes); setEditing(false); setError(null); }} /> : null}
          </View>
          {voted ? <Button label="Stimme zurücknehmen" kind="outline" disabled={busy} onPress={() => submit([])} /> : null}
        </View>
      ) : null}

      {showResults ? <PollResults poll={poll} /> : null}
      {!choosing && voted && poll.voters === null ? (
        <Text v="small" color={colors.muted}>{tr('Danke, deine Stimme ist gezählt. Das Ergebnis sieht die Verwaltung.')}</Text>
      ) : null}
      {!choosing && !voted && !poll.canVote && poll.voters === null && poll.closed ? (
        <Text v="small" color={colors.muted}>{tr('Die Umfrage ist beendet.')}</Text>
      ) : null}
      {!poll.canVote && !poll.closed ? (
        <View style={{ gap: space.sm }}>
          <Text v="small" color={colors.muted}>
            {profile?.status === 'pending' ? tr('Abstimmen kannst du, sobald die Verwaltung dein Konto freigeschaltet hat.') : tr('Abstimmen können angemeldete, aktive Mitglieder.')}
          </Text>
          {!profile ? <Button label="Anmelden" kind="outline" onPress={() => nav.push({ name: 'login' })} /> : null}
        </View>
      ) : null}
      {poll.canVote && !editing ? <Button label="Stimme ändern" kind="outline" onPress={() => setEditing(true)} /> : null}
      <InlineError message={error} />
    </Card>
  );
}
