import React, { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Screen, SubHeader } from '../components/Screen';
import { Button, Card, ErrorState, Loading, Notice, Text } from '../components/ui';
import { donationFormUrl } from '../domain/donation';
import { donationPrefillScript, newPledgeId, startSupport } from '../domain/support';
import { todayKey } from '../domain/time';
import { isWebPreview } from '../data/config';
import { useSettings } from '../data/settings';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';
import { track } from '../data/usage';

/**
 * Formular in der App. Im Browser (Web-Vorschau) gibt es keinen eingebetteten Bereich; dort öffnet ein Knopf die Seite.
 * Betrag (und bei `monthly` der Rhythmus „Monatlich“ für die App-Unterstützung, README Abschnitt 21) werden vorausgefüllt.
 */
export function DonationFormScreen({ amount, monthly = false }: { amount?: number; monthly?: boolean }) {
  const { update } = useSettings();
  const cents = amount && amount > 0 ? Math.round(amount * 100) : null;
  const { colors } = useTheme();
  const nav = useNav();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [thanks, setThanks] = useState(false);
  const url = donationFormUrl(amount);

  if (Platform.OS === 'web') {
    return (
      <Screen header={<SubHeader title="Online spenden" onBack={nav.pop} />}>
        <Card style={{ gap: 12 }}>
          <Text>Das Formular öffnet sich im Browser.</Text>
          {isWebPreview ? <Notice icon="heart" text="Achtung: Die Spendenaktionen in dieser Vorschau sind Beispiele, aber das Formular der Webseite ist echt. Eine Spende dort geht wirklich an die Gemeinde." /> : null}
          <Button label="Formular öffnen" onPress={() => void Linking.openURL(url)} />
        </Card>
      </Screen>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <SubHeader title={monthly ? 'App unterstützen' : 'Online spenden'} onBack={nav.pop} />
      {thanks ? <View style={{ padding: 12 }}><Notice icon="check" text={monthly ? 'Vielen Dank, dass du die App unterstützt! Die Bestätigung kommt per E-Mail.' : 'Vielen Dank für deine Spende! Die Bestätigung kommt per E-Mail.'} /></View> : null}
      {error ? <View style={{ padding: 12 }}><ErrorState message="Das Formular konnte nicht geladen werden. Bitte die Internetverbindung prüfen." onRetry={() => { setError(false); setLoading(true); }} /></View> : (
        <WebView
          source={{ uri: url }}
          style={{ flex: 1, backgroundColor: colors.page }}
          onLoadEnd={() => setLoading(false)}
          onError={() => { setError(true); setLoading(false); }}
          onHttpError={() => { setError(true); setLoading(false); }}
          injectedJavaScript={donationPrefillScript(cents, monthly)}
          onNavigationStateChange={(s) => {
            if (!s.url.includes('donation=success') || thanks) return;
            setThanks(true);
            track(monthly ? 'supportDone' : 'donateDone');
            if (monthly && cents) update((x) => ({ ...x, support: startSupport(x.support, cents, 'webform', todayKey(), newPledgeId()) }));
          }}
          // Nur die Gemeinde-Seite und der Zahlungsanbieter dürfen in der App laden; alles andere öffnet im Browser.
          onShouldStartLoadWithRequest={(r) => {
            const ok = /^https:\/\/([a-z0-9-]+\.)*(dmzberlin\.de|fundraisingbox\.com|paypal\.com|paypalobjects\.com|jquery\.com)(\/|$)/.test(r.url) || r.url === 'about:blank';
            if (!ok && r.url.startsWith('http')) void Linking.openURL(r.url);
            return ok;
          }}
          accessibilityLabel={tr('Spendenformular')}
        />
      )}
      {loading && !error ? <View style={{ position: 'absolute', top: 160, left: 0, right: 0 }}><Loading label="Formular wird geladen …" /></View> : null}
    </View>
  );
}
