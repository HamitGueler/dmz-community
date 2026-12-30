import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { Celebration } from '../components/Celebration';
import { ChallengeProgress } from '../components/ChallengeCard';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { Badge, Button, Card, Chip, ErrorState, Field, InlineError, Loading, Notice, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { claimCelebration, loadTaps, saveTaps } from '../data/challengeLocal';
import { useLoad } from '../data/useLoad';
import { celebrationKey, challengeWhenText, entryError, formatCount, MAX_ENTRY, parseCount, participantsText, quickAmounts, unitLabel } from '../domain/challenges';
import { canEdit } from '../domain/rules';
import { formatDate, relativeTime } from '../domain/time';
import { Challenge } from '../domain/types';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { track } from '../data/usage';

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : tr('Das hat nicht geklappt. Bitte erneut versuchen.'));

/**
 * Detailseite einer Gemeinde-Challenge (README, Abschnitt 19): großer Balken, Resttage, Beschreibung. Aktive Mitglieder tragen ihren Teil ein:
 * eine Zahl (beliebig oft), bei Dhikr zusätzlich mit Tippzähler; der letzte Eintrag lässt sich ändern oder rückgängig machen.
 * Sichtbar ist nur der Gesamtstand; den eigenen Beitrag sieht nur man selbst.
 */
export function ChallengeScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const toast = useToast();
  const q = useLoad<Challenge>(() => api.challenge(id), [api, id]);
  const [fresh, setFresh] = useState<Challenge | null>(null);
  useEffect(() => setFresh(null), [q.data]);
  const c = fresh ?? q.data;

  const [play, setPlay] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [taps, setTaps] = useState(0);
  const tapsLoaded = useRef(false);

  // Gespeicherten Zählerstand laden und jede Änderung sichern (auch wenn die App geschlossen wird).
  useEffect(() => { loadTaps(id).then((n) => { setTaps(n); tapsLoaded.current = true; }); }, [id]);
  useEffect(() => { if (tapsLoaded.current) saveTaps(id, taps).catch(() => undefined); }, [id, taps]);

  // Ziel erreicht und auf diesem Gerät noch nicht gefeiert: Mabruk-Feier.
  const reached = !!c && (c.goalReachedAt !== null || c.total >= c.goal);
  const celebrate = c && reached ? celebrationKey(c) : null;
  useEffect(() => {
    if (!celebrate) return;
    let live = true;
    claimCelebration(celebrate).then((ok) => { if (ok && live) setPlay((n) => n + 1); });
    return () => { live = false; };
  }, [celebrate]);

  const run = async (action: () => Promise<Challenge>, done: (r: Challenge) => void) => {
    setBusy(true); setError(null);
    try { const r = await action(); setFresh(r); done(r); }
    catch (e) { setError(errorText(e)); if (e instanceof ApiError && e.status === 409) q.refresh(); }
    finally { setBusy(false); }
  };

  const unit = c ? unitLabel(c.unit) : '';
  const submit = (n: number | null, after: () => void) => {
    const err = entryError(n);
    if (err) { setError(tr(err)); return; }
    run(() => api.addEntry(id, n!), () => { track('challengeEntry'); after(); toast.notify(tr('{0} {1} eingetragen. Möge Allah es annehmen.', formatCount(n!), unit)); });
  };
  const saveEdit = () => {
    const n = parseCount(editing ?? '');
    const err = entryError(n);
    if (err) { setError(tr(err)); return; }
    run(() => api.updateEntry(id, c!.myLast!.id, n!), () => { setEditing(null); toast.notify('Eintrag geändert.'); });
  };
  const undo = () => run(() => api.deleteEntry(id, c!.myLast!.id), () => toast.notify('Eintrag zurückgenommen.'));

  return (
    <View style={{ flex: 1 }}>
      <Screen header={<SubHeader title={tr('Gemeinde-Challenge')} onBack={nav.pop} />} onRefresh={q.refresh} refreshing={q.refreshing}>
        {q.loading && !c ? <Loading /> : null}
        {q.error && !c ? <ErrorState message={q.error} onRetry={q.reload} /> : null}
        {c ? (
          <View style={{ gap: 14, paddingTop: 6 }}>
            <Text v="h1" accessibilityRole="header">{c.title}</Text>
            <Card style={{ gap: space.md }}>
              <ChallengeProgress challenge={c} big />
              <Text v="small" color={colors.muted}>{[challengeWhenText(c, Date.now(), formatDate), participantsText(c.participants)].join(' · ')}</Text>
              {reached ? <View style={{ flexDirection: 'row' }}><Badge label={tr('Ziel erreicht, Mabruk!')} tone="ok" icon="check" /></View> : null}
              {c.visibility === 'members' ? <View style={{ flexDirection: 'row' }}><Badge label="Nur Mitglieder" icon="lock" /></View> : null}
            </Card>
            {c.description ? <Text v="bodyLg" color={colors.textSoft}>{c.description}</Text> : null}

            {c.canContribute ? (
              <>
                {c.counter ? (
                  <Card style={{ gap: space.md, alignItems: 'center' }}>
                    <Text v="h3" style={{ alignSelf: 'stretch' }}>{tr('Zähler')}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={tr('Zählen, bisher {0}', taps)} onPress={() => setTaps((n) => Math.min(MAX_ENTRY, n + 1))}
                      style={({ pressed }) => ({ width: 184, height: 184, borderRadius: 92, backgroundColor: colors.header, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1,
                        transform: [{ scale: pressed ? 0.97 : 1 }], borderWidth: 6, borderColor: colors.accent })}>
                      <Text color="#FFFFFF" style={{ fontSize: 48, fontWeight: '700', lineHeight: 58 }}>{formatCount(taps)}</Text>
                      <Text v="caption" color={colors.onHeaderSoft} style={{ textAlign: 'center', paddingHorizontal: 18 }}>{tr('Tippen zum Zählen')}</Text>
                    </Pressable>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' }}>
                      <Button label={'\u200E−1'} kind="outline" accessibilityLabel={tr('Einen weniger')} disabled={taps === 0 || busy} onPress={() => setTaps((n) => Math.max(0, n - 1))} />
                      <Button label="Zurücksetzen" kind="outline" disabled={taps === 0 || busy} onPress={() => setTaps(0)} />
                    </View>
                    <Button label={tr('{0} eintragen', formatCount(taps))} busy={busy} disabled={taps === 0} onPress={() => submit(taps, () => setTaps(0))} style={{ alignSelf: 'stretch' }} />
                    <Text v="caption" color={colors.muted} style={{ alignSelf: 'stretch' }}>{tr('Der Zähler bleibt auf dem Handy gespeichert, bis du ihn einträgst.')}</Text>
                  </Card>
                ) : null}

                <Card style={{ gap: space.md }}>
                  <Text v="h3">{c.counter ? tr('Oder Zahl eintragen') : tr('Deinen Teil eintragen')}</Text>
                  <Field label={tr('Wie viele {0}?', unit)} value={amount} onChangeText={(t) => { setAmount(t.replace(/[^\d.]/g, '')); setError(null); }} keyboard="numeric" maxLength={6}
                    placeholder={tr('z. B. {0}', quickAmounts(c.goal)[1])} returnKeyType="done" onSubmitEditing={() => submit(parseCount(amount), () => setAmount(''))} />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                    {quickAmounts(c.goal).map((n) => <Chip key={n} label={formatCount(n)} active={parseCount(amount) === n} onPress={() => { setAmount(String(n)); setError(null); }} />)}
                  </View>
                  <Button label="Eintragen" busy={busy} disabled={!amount.trim()} onPress={() => submit(parseCount(amount), () => setAmount(''))} />
                  <Text v="caption" color={colors.muted}>{tr('Du kannst so oft eintragen, wie du magst. Gezählt wird nur ehrlich Geschafftes, Allah weiß es.')}</Text>
                </Card>
              </>
            ) : null}

            <InlineError message={error} />

            {c.myLast ? (
              <Card style={{ gap: space.md }}>
                <Text v="h3">{tr('Dein Beitrag')}</Text>
                <Text v="body">{tr('Insgesamt {0} {1}. Nur du siehst diese Zahl.', formatCount(c.mine), unit)}</Text>
                <Text v="small" color={colors.muted}>{tr('Zuletzt eingetragen: {0} {1}, {2}', formatCount(c.myLast.amount), unit, relativeTime(c.myLast.at))}</Text>
                {c.canContribute && editing === null ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                    <Button label="Ändern" kind="outline" icon="edit" disabled={busy} onPress={() => { setEditing(String(c.myLast!.amount)); setError(null); }} />
                    <Button label="Rückgängig" kind="outline" disabled={busy} onPress={undo} />
                  </View>
                ) : null}
                {editing !== null ? (
                  <View style={{ gap: space.sm }}>
                    <Field label={tr('Letzten Eintrag ändern')} value={editing} onChangeText={(t) => setEditing(t.replace(/[^\d.]/g, ''))} keyboard="numeric" maxLength={6} />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                      <Button label="Speichern" busy={busy} onPress={saveEdit} style={{ flexGrow: 1 }} />
                      <Button label="Abbrechen" kind="outline" disabled={busy} onPress={() => { setEditing(null); setError(null); }} />
                    </View>
                  </View>
                ) : null}
              </Card>
            ) : null}

            {!c.canContribute && c.state === 'running' ? (
              <View style={{ gap: space.sm }}>
                <Notice text={profile?.status === 'pending' ? 'Mitmachen kannst du, sobald die Verwaltung dein Konto freigeschaltet hat.' : 'Mitmachen können angemeldete, aktive Mitglieder.'} />
                {!profile ? <Button label="Anmelden" kind="outline" onPress={() => nav.push({ name: 'login' })} /> : null}
              </View>
            ) : null}
            {c.state === 'upcoming' ? <Notice icon="clock" text={tr('Die Challenge beginnt am {0}. Dann kannst du eintragen.', formatDate(c.startsAt))} /> : null}
            {c.state === 'ended' ? <Notice icon="clock" text={reached ? tr('Die Challenge ist beendet. Alhamdulillah, das Ziel wurde erreicht!') : tr('Die Challenge ist beendet. Danke an alle, die mitgemacht haben.')} /> : null}
            {canEdit(profile) ? <Button label="Bearbeiten" kind="outline" onPress={() => nav.push({ name: 'challenge', id })} /> : null}
          </View>
        ) : null}
      </Screen>
      <Celebration play={play} />
    </View>
  );
}
