import * as Clipboard from 'expo-clipboard';
import React from 'react';
import { Linking, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { PageTitle, Screen } from '../components/Screen';
import { Button, Card, Empty, ErrorState, Loading, Progress, Text } from '../components/ui';
import { Icon } from '../components/Icon';
import { useLoad } from '../data/useLoad';
import { formatCents, percent } from '../domain/format';
import { remainingText } from '../domain/time';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';

/** Spenden: allgemeine Spende per Überweisung/PayPal und laufende Aktionen mit Fortschritt. Es wird kein Geld in der App bewegt. */
export function DonateScreen() {
  const { colors } = useTheme();
  const { api, epoch } = useSession();
  const toast = useToast();
  const info = useLoad(() => api.info(), [api]);
  const campaigns = useLoad(() => api.campaigns(), [api, epoch]);
  const i = info.data;

  const copy = async (label: string, value: string) => {
    try { await Clipboard.setStringAsync(value); toast.notify(`${label} kopiert.`); } catch { toast.notify('Kopieren hat nicht geklappt.'); }
  };
  const openPaypal = async (url: string) => {
    try { await Linking.openURL(url); } catch { toast.notify('Der Link ließ sich nicht öffnen.'); }
  };

  return (
    <Screen header={<PageTitle title="Spenden" subtitle="„Wer für Allahs Sache spendet, gleicht einem Korn, das sieben Ähren wachsen lässt.“ (2:261)" />}
      onRefresh={() => { campaigns.refresh(); info.refresh(); }} refreshing={campaigns.refreshing}>
      <View style={{ backgroundColor: colors.header, borderRadius: 20, padding: 18, gap: 10 }}>
        <Text v="label" color={colors.accent}>Allgemeine Spende</Text>
        <Text v="bodyLg" color={colors.onHeaderSoft}>Für Miete, Strom, Unterricht und laufende Kosten</Text>
        {info.loading && !i ? <Loading /> : null}
        {info.error && !i ? <ErrorState message={info.error} onRetry={info.reload} /> : null}
        {i && i.iban ? (
          <View style={{ gap: 8 }}>
            <Detail label="Empfänger" value={i.accountHolder ?? i.name} onCopy={() => copy('Empfänger', i.accountHolder ?? i.name)} />
            <Detail label="IBAN" value={i.iban} onCopy={() => copy('IBAN', i.iban!)} />
            {i.purpose ? <Detail label="Verwendungszweck" value={i.purpose} onCopy={() => copy('Verwendungszweck', i.purpose!)} /> : null}
          </View>
        ) : i ? <Text v="body" color={colors.onHeaderSoft}>Die Bankverbindung wird bald hier eingetragen.</Text> : null}
        {i?.paypalUrl ? <Button label="Per PayPal spenden" kind="accent" onPress={() => openPaypal(i.paypalUrl!)} /> : null}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 6, paddingHorizontal: 4 }}>
        <Text v="h2" style={{ fontSize: 18 }} accessibilityRole="header">Laufende Spendenaktionen</Text>
        {campaigns.data ? <Text v="small" color={colors.muted}>{campaigns.data.length} aktiv</Text> : null}
      </View>
      {campaigns.loading && !campaigns.data ? <Loading /> : null}
      {campaigns.error && !campaigns.data ? <ErrorState message={campaigns.error} onRetry={campaigns.reload} /> : null}
      {campaigns.data && campaigns.data.length === 0 ? <Empty title="Zurzeit läuft keine Aktion." hint="Neue Spendenaktionen erscheinen hier." /> : null}
      {campaigns.data?.map((c) => {
        const pct = percent(c.raisedCents, c.goalCents);
        return (
          <Card key={c.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name="heart" size={26} color={colors.tintInk} /></View>
              <View style={{ flex: 1 }}>
                <Text v="h3" accessibilityRole="header">{c.title}</Text>
                <Text v="small" color={colors.muted}>{[c.endsAt ? remainingText(c.endsAt) : 'Langfristiger Fonds', `${c.donorCount} Spender`].join(' · ')}</Text>
              </View>
            </View>
            {c.description ? <Text v="body" color={colors.textSoft}>{c.description}</Text> : null}
            <Progress percent={pct} height={10} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text v="body"><Text style={{ fontWeight: '700' }}>{formatCents(c.raisedCents)}</Text> <Text v="body" color={colors.muted}>von {formatCents(c.goalCents)}</Text></Text>
              <Text v="body" color={colors.brand} style={{ fontWeight: '700' }}>{pct} %</Text>
            </View>
          </Card>
        );
      })}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: space.lg }}>Spenden gehen per Überweisung oder PayPal an die Gemeinde. In der App wird kein Geld bewegt.</Text>
    </Screen>
  );

  function Detail({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.headerGlass, borderRadius: 12, paddingLeft: 12 }}>
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Text v="caption" color={colors.onHeaderSoft}>{label}</Text>
          <Text color="#FFFFFF" selectable style={{ fontSize: 15, fontWeight: '600' }}>{value}</Text>
        </View>
        <Button label="Kopieren" kind="accent" icon="copy" onPress={onCopy} style={{ marginRight: 6, minHeight: 44, paddingHorizontal: 12 }} accessibilityLabel={`${label} kopieren`} />
      </View>
    );
  }
}
