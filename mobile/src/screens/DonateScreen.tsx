import { tr } from '../i18n/lang';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useSession } from '../auth/session';
import { useNav } from '../navigation/navigation';
import { useToast } from '../components/feedback';
import { PageTitle, Screen } from '../components/Screen';
import { Button, Card, Chip, Empty, ErrorState, Field, Loading, Progress, Select, Text } from '../components/ui';
import { Icon } from '../components/Icon';
import { useLoad } from '../data/useLoad';
import { formatCents, parseEuroToCents, percent } from '../domain/format';
import { remainingText } from '../domain/time';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';

/** Spenden: allgemeine Spende per Überweisung/PayPal und laufende Aktionen mit Fortschritt. Es wird kein Geld in der App bewegt. */
export function DonateScreen() {
  const { colors } = useTheme();
  const { api, epoch } = useSession();
  const toast = useToast();
  const nav = useNav();
  const info = useLoad(() => api.info(), [api]);
  const campaigns = useLoad(() => api.campaigns(), [api, epoch]);
  const i = info.data;
  // Spendenformular: Betrag und Zweck wählen, die Überweisungsdaten stehen danach fertig bereit. Es wird kein Geld in der App bewegt.
  const [preset, setPreset] = useState<number | 'other'>(25);
  const [other, setOther] = useState('');
  const [purposeId, setPurposeId] = useState('general');
  const cents = preset === 'other' ? parseEuroToCents(other) : preset * 100;
  const amountOk = cents !== null && cents > 0;
  const purposeTitle = purposeId === 'general' ? null : campaigns.data?.find((c) => c.id === purposeId)?.title ?? null;
  const reference = purposeTitle ? `${i?.purpose ?? 'Spende'} ${purposeTitle}` : i?.purpose ?? 'Spende Gemeinde';
  const purposeOptions = [{ value: 'general', label: 'Allgemeine Spende' }, ...(campaigns.data ?? []).map((c) => ({ value: c.id, label: c.title }))];
  const paypalWithAmount = (url: string) => (amountOk ? `${url.replace(/\/+$/, '')}/${((cents as number) / 100).toFixed(2)}EUR` : url);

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
        <Text v="label" color={colors.accent}>Jetzt spenden</Text>
        <Text v="bodyLg" color={colors.onHeaderSoft}>Wähle den Betrag und spende sicher online (SEPA, Karte oder PayPal). Alternativ stehen darunter die Überweisungsdaten bereit.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[10, 25, 50, 100].map((v) => <Chip key={v} onDark label={`${v} €`} active={preset === v} onPress={() => setPreset(v)} />)}
          <Chip onDark label="Anderer Betrag" active={preset === 'other'} onPress={() => setPreset('other')} />
        </View>
        {preset === 'other' ? <Field labelColor={colors.onHeaderSoft} label="Betrag in Euro" value={other} onChangeText={setOther} keyboard="numeric" placeholder="35" error={other && !amountOk ? 'Bitte einen Betrag wie 35 oder 12,50 eingeben.' : null} /> : null}
        <Select labelColor={colors.onHeaderSoft} label="Wofür?" value={purposeId} options={purposeOptions} onChange={setPurposeId} />
        <Button label={amountOk ? tr('{0} online spenden', formatCents(cents as number)) : 'Online spenden'} kind="accent" icon="heart" disabled={!amountOk} onPress={() => nav.push({ name: 'donateForm', amount: (cents as number) / 100 })} />
        <Text v="label" color={colors.accent} style={{ marginTop: 6 }}>Oder per Überweisung</Text>
        {info.loading && !i ? <Loading /> : null}
        {info.error && !i ? <ErrorState message={info.error} onRetry={info.reload} /> : null}
        {i && i.iban ? (
          <View style={{ gap: 8 }}>
            {amountOk ? <Detail label="Betrag" value={formatCents(cents as number)} onCopy={() => copy('Betrag', ((cents as number) / 100).toFixed(2).replace('.', ','))} /> : null}
            <Detail label="Empfänger" value={i.accountHolder ?? i.name} onCopy={() => copy('Empfänger', i.accountHolder ?? i.name)} />
            <Detail label="IBAN" value={i.iban} onCopy={() => copy('IBAN', i.iban!)} />
            <Detail label="Verwendungszweck" value={reference} onCopy={() => copy('Verwendungszweck', reference)} />
          </View>
        ) : i ? <Text v="body" color={colors.onHeaderSoft}>Die Bankverbindung wird bald hier eingetragen.</Text> : null}
        {i?.paypalUrl ? <Button label={amountOk ? `${formatCents(cents as number)} per PayPal spenden` : 'Per PayPal spenden'} kind="accent" onPress={() => openPaypal(paypalWithAmount(i.paypalUrl!))} /> : null}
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
                <Text v="small" color={colors.muted}>{[c.endsAt ? remainingText(c.endsAt) : tr('Langfristiger Fonds'), tr('{0} Spender', c.donorCount)].join(' · ')}</Text>
              </View>
            </View>
            {c.description ? <Text v="body" color={colors.textSoft}>{c.description}</Text> : null}
            <Progress percent={pct} height={10} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text v="body" style={{ flexShrink: 1, textAlign: 'right' }}>{tr('{0} von {1}', formatCents(c.raisedCents), formatCents(c.goalCents))}</Text>
              <Text v="body" color={colors.brand} style={{ fontWeight: '700' }}>{pct} %</Text>
            </View>
          </Card>
        );
      })}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: space.lg }}>Das Online-Formular ist das der Gemeinde-Webseite; die Zahlung läuft über FundraisingBox. Die Zweckauswahl gilt nur für die Überweisung.</Text>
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
