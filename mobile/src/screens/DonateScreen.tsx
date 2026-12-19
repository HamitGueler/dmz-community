import { tr } from '../i18n/lang';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { useNav } from '../navigation/navigation';
import { useToast } from '../components/feedback';
import { PageTitle, Screen } from '../components/Screen';
import { Button, Card, Empty, ErrorState, Field, Group, Loading, Progress, Row, SectionTitle, Select, Text } from '../components/ui';
import { Icon } from '../components/Icon';
import { useLoad } from '../data/useLoad';
import { formatCents, parseEuroToCents, percent } from '../domain/format';
import { formatDate, remainingText } from '../domain/time';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { track } from '../data/usage';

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
    try { await Clipboard.setStringAsync(value); toast.notify(tr('{0} kopiert.', tr(label))); } catch { toast.notify('Kopieren hat nicht geklappt.'); }
  };
  const openPaypal = async (url: string) => {
    try { await Linking.openURL(url); track('donateOpen'); } catch { toast.notify('Der Link ließ sich nicht öffnen.'); }
  };

  const [bankOpen, setBankOpen] = useState(false);
  const amountTile = (on: boolean) => ({ flexBasis: '22%' as const, flexGrow: 1, minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: on ? colors.fill : colors.border, backgroundColor: on ? colors.fill : colors.card, alignItems: 'center' as const, justifyContent: 'center' as const });

  return (
    <Screen header={<PageTitle title="Spenden" />} onRefresh={() => { campaigns.refresh(); info.refresh(); }} refreshing={campaigns.refreshing}>
      <View style={{ backgroundColor: colors.tint, borderRadius: radius.lg, padding: 14, gap: 4 }}>
        <Text v="bodyLg" style={{ fontStyle: 'italic' }}>„Wer für Allahs Sache spendet, gleicht einem Korn, das sieben Ähren wachsen lässt.“</Text>
        <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr('Sure {0}, Vers {1}', 2, 261)}</Text>
      </View>

      <Card style={{ gap: 12 }}>
        <Text v="h2" accessibilityRole="header" style={{ fontSize: 19 }}>Jetzt spenden</Text>
        <Text v="small" color={colors.textSoft}>Sicher über das Spendenformular der Webseite: SEPA, Karte oder PayPal, mit Spendenquittung.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[10, 25, 50, 100].map((v) => (
            <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: preset === v }} accessibilityLabel={tr('{0} Euro', v)} onPress={() => setPreset(v)} style={amountTile(preset === v)}>
              <Text style={{ fontSize: 16, fontWeight: '600' }} color={preset === v ? colors.onFill : colors.text}>{`${v} €`}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: preset === 'other' }} accessibilityLabel={tr('Anderer Betrag')} onPress={() => setPreset('other')}
          style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderStyle: preset === 'other' ? 'solid' : 'dashed', borderColor: preset === 'other' ? colors.fill : colors.tintBorder, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 15, fontWeight: '500' }} color={colors.textSoft}>Anderer Betrag</Text>
        </Pressable>
        {preset === 'other' ? <Field label="Betrag in Euro" value={other} onChangeText={setOther} keyboard="numeric" placeholder="35" error={other && !amountOk ? 'Bitte einen Betrag wie 35 oder 12,50 eingeben.' : null} /> : null}
        <Select label="Wofür?" value={purposeId} options={purposeOptions} onChange={setPurposeId} />
        <Button label={amountOk ? tr('{0} spenden', formatCents(cents as number)) : 'Spenden'} kind="accent" icon="heart" disabled={!amountOk} onPress={() => nav.push({ name: 'donateForm', amount: (cents as number) / 100 })} style={{ minHeight: 52 }} />
      </Card>

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: bankOpen }} accessibilityLabel={tr('Lieber per Überweisung')} onPress={() => setBankOpen((o) => !o)}
          style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg }}>
          <Icon name="bank" size={20} color={colors.textSoft} />
          <Text v="bodyLg" style={{ fontWeight: '600', flex: 1 }}>Lieber per Überweisung</Text>
          <View style={{ transform: [{ rotate: bankOpen ? '180deg' : '0deg' }] }}><Icon name="chevronDown" size={18} color={colors.muted} /></View>
        </Pressable>
        {bankOpen ? (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: 8 }}>
            {info.loading && !i ? <Loading /> : null}
            {info.error && !i ? <ErrorState message={info.error} onRetry={info.reload} /> : null}
            {i && i.iban ? (
              <>
                {amountOk ? <Detail label="Betrag" value={formatCents(cents as number)} onCopy={() => copy('Betrag', ((cents as number) / 100).toFixed(2).replace('.', ','))} /> : null}
                <Detail label="Empfänger" value={i.accountHolder ?? i.name} onCopy={() => copy('Empfänger', i.accountHolder ?? i.name)} />
                <Detail label="IBAN" value={i.iban} onCopy={() => { track('ibanCopy'); void copy('IBAN', i.iban!); }} />
                <Detail label="Verwendungszweck" value={reference} onCopy={() => copy('Verwendungszweck', reference)} />
              </>
            ) : i ? <Text v="body" color={colors.textSoft}>Die Bankverbindung wird bald hier eingetragen.</Text> : null}
            {i?.paypalUrl ? <Button label={amountOk ? tr('{0} per PayPal spenden', formatCents(cents as number)) : 'Per PayPal spenden'} kind="outline" onPress={() => openPaypal(paypalWithAmount(i.paypalUrl!))} /> : null}
          </View>
        ) : null}
      </Card>

      <View style={{ gap: 8 }}>
        <SectionTitle right={campaigns.data ? <Text v="small" color={colors.muted}>{tr('{0} aktiv', campaigns.data.length)}</Text> : undefined}>Laufende Spendenaktionen</SectionTitle>
        {campaigns.loading && !campaigns.data ? <Loading /> : null}
        {campaigns.error && !campaigns.data ? <ErrorState message={campaigns.error} onRetry={campaigns.reload} /> : null}
        {campaigns.data && campaigns.data.length === 0 ? <Empty title="Zurzeit läuft keine Aktion." hint="Neue Spendenaktionen erscheinen hier." /> : null}
        {campaigns.data && campaigns.data.length > 0 ? (
          <Group>
            {campaigns.data.map((c, n) => {
              const pct = percent(c.raisedCents, c.goalCents);
              const meta = [c.donorCount ? tr('{0} Spenden', c.donorCount) : null, c.endsAt ? remainingText(c.endsAt) : tr('Langfristiger Fonds'), c.raisedUpdatedAt ? tr('Stand {0}', formatDate(c.raisedUpdatedAt)) : null].filter(Boolean).join(' · ');
              return (
                <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={tr('Spendenaktion {0}, {1} Prozent. Details öffnen', c.title, pct)} onPress={() => nav.push({ name: 'campaignDetail', id: c.id })}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.lg, borderTopWidth: n ? 1 : 0, borderTopColor: colors.divider }}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text v="bodyLg" style={{ fontWeight: '600' }}>{c.title}</Text>
                    <Progress percent={pct} height={6} />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <Text v="small" style={{ flexShrink: 1 }}><Text v="small" style={{ fontWeight: '700' }}>{formatCents(c.raisedCents)}</Text> {tr('von {0}', formatCents(c.goalCents))}</Text>
                      <Text v="small" color={colors.brand} style={{ fontWeight: '700' }}>{pct} %</Text>
                    </View>
                    {meta ? <Text v="caption" color={colors.muted}>{meta}</Text> : null}
                  </View>
                  <Icon name="chevron" size={18} color={colors.muted} />
                </Pressable>
              );
            })}
          </Group>
        ) : null}
      </View>
      <Group>
        <Row icon="heart" label="Die App unterstützen" hint="Freiwillig, ab 1,99 € im Monat. Die App bleibt kostenlos." last onPress={() => nav.push({ name: 'support' })} />
      </Group>
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: space.lg }}>Das Online-Formular ist das der Gemeinde-Webseite; die Zahlung läuft über FundraisingBox. Die Zweckauswahl gilt nur für die Überweisung.</Text>
    </Screen>
  );

  function Detail({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceMuted, borderRadius: radius.md, paddingStart: 12 }}>
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Text v="caption" color={colors.muted}>{label}</Text>
          <Text selectable style={{ fontSize: 15, fontWeight: '600' }}>{value}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('{0} kopieren', tr(label))} onPress={onCopy} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="copy" size={20} color={colors.brand} />
        </Pressable>
      </View>
    );
  }
}
