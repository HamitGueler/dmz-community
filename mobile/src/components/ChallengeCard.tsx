import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { claimCelebration } from '../data/challengeLocal';
import { celebrationKey, challengePercent, challengeWhenText, formatCount, participantsText, progressText, unitLabel } from '../domain/challenges';
import { formatDate } from '../domain/time';
import { Challenge } from '../domain/types';
import { tr } from '../i18n/lang';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Celebration } from './Celebration';
import { Icon } from './Icon';
import { Badge, Card, Text } from './ui';

/** Großer Balken mit Prozent und „6.240 von 10.000 Seiten“; für Karte, Detailseite und Verwaltung. */
export function ChallengeProgress({ challenge: c, big }: { challenge: Challenge; big?: boolean }) {
  const { colors } = useTheme();
  const pct = challengePercent(c.total, c.goal);
  const h = big ? 18 : 12;
  const reached = c.total >= c.goal;
  return (
    <View style={{ gap: 6 }}>
      <View accessibilityRole="progressbar" accessibilityLabel={tr('Gemeinsamer Fortschritt: {0}, {1} Prozent', progressText(c), pct)}
        accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: h, borderRadius: h / 2, backgroundColor: colors.track, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(pct, c.total > 0 ? 2 : 0)}%`, height: '100%', borderRadius: h / 2, backgroundColor: reached ? colors.gold : colors.progress }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm, rowGap: 2 }}>
        <Text v={big ? 'bodyLg' : 'body'} style={{ fontWeight: '700', flexShrink: 1 }}>{progressText(c)}</Text>
        <Text v={big ? 'bodyLg' : 'body'} color={colors.brand} style={{ fontWeight: '700', marginLeft: 'auto' }}>{pct} %</Text>
      </View>
    </View>
  );
}

/**
 * Gemeinde-Challenge auf Start (README, Abschnitt 19): Titel, Balken, Prozent, Resttage und wie viele mitmachen; antippen öffnet die
 * Detailseite zum Eintragen. Wurde das Ziel erreicht und auf diesem Gerät noch nicht gefeiert, spielt einmal die Mabruk-Feier.
 */
export function ChallengeCard({ challenge: c, onOpen, now = Date.now() }: { challenge: Challenge; onOpen: () => void; now?: number }) {
  const { colors } = useTheme();
  const [play, setPlay] = useState(0);
  const reached = c.goalReachedAt !== null || c.total >= c.goal;
  const celebrate = reached ? celebrationKey(c) : null;
  useEffect(() => {
    if (!celebrate) return;
    let live = true;
    claimCelebration(celebrate).then((fresh) => { if (fresh && live) setPlay((n) => n + 1); });
    return () => { live = false; };
  }, [celebrate]);

  const facts = [challengeWhenText(c, now, formatDate), c.participants > 0 ? participantsText(c.participants) : null].filter(Boolean).join(' · ');
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Gemeinde-Challenge {0} öffnen', c.title)} onPress={onOpen}>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="target" size={16} color={colors.brand} stroke={2} />
            <Text v="label" color={colors.brand} style={{ flexShrink: 1 }}>{tr('Gemeinde-Challenge')}</Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text v="h2">{c.title}</Text>
            {facts ? <Text v="small" color={colors.muted}>{facts}</Text> : null}
          </View>
          <ChallengeProgress challenge={c} />
          {c.visibility === 'members' ? <View style={{ flexDirection: 'row' }}><Badge label="Nur Mitglieder" icon="lock" /></View> : null}
          {reached ? (
            <View style={{ flexDirection: 'row' }}><Badge label={tr('Ziel erreicht, Mabruk!')} tone="ok" icon="check" /></View>
          ) : null}
          {c.mine > 0 || c.canContribute ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: 4 }}>
              {c.mine > 0 ? <Text v="small" color={colors.textSoft} style={{ flexShrink: 1 }}>{tr('Dein Beitrag: {0} {1}', formatCount(c.mine), unitLabel(c.unit))}</Text> : null}
              {c.canContribute ? <Text v="small" color={colors.brand} style={{ fontWeight: '600', marginLeft: 'auto' }}>{tr('Mitmachen ›')}</Text> : null}
            </View>
          ) : null}
        </Card>
      </Pressable>
      <Celebration play={play} />
    </View>
  );
}
