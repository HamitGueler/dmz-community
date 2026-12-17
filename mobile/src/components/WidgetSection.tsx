import React from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { actionsSupported, showSampleFamilyNotification } from '../data/mabruk';
import { pinWidget, widgetsSupported } from '../widgets/bridge';
import type { WidgetName } from '../widgets/Widgets';
import { useTheme } from '../theme/appearance';
import { useToast } from './feedback';
import { Group, Row, SectionTitle, Text } from './ui';
import { tr } from '../i18n/lang';

const ITEMS: { name: WidgetName; label: string; hint: string }[] = [
  { name: 'DmzGebet', label: 'Nächstes Gebet', hint: 'Klein (2 × 1), dunkelblau' },
  { name: 'DmzGebetszeiten', label: 'Gebetszeiten heute', hint: 'Breit (4 × 1), alle fünf Zeiten in einer Zeile' },
  { name: 'DmzSpende', label: 'Spendenziel', hint: 'Klein (2 × 1), Fortschrittsbalken der Aktion' },
  { name: 'DmzTermine', label: 'Nächste Termine', hint: 'Breit (4 × 1), der nächste Termin' },
  { name: 'DmzDua', label: 'Bittgebet des Tages', hint: 'Breit (4 × 2), dunkelblau, mit Übersetzung' },
];

/** Profil: Widgets auf den Homescreen legen und eine Beispiel-Mitteilung mit „Mabruk senden“ zeigen (README, Abschnitt 15). */
export function WidgetSection() {
  const { colors } = useTheme();
  const { api } = useSession();
  const toast = useToast();
  if (!widgetsSupported && !actionsSupported) return null;

  const add = async (name: WidgetName) => {
    try {
      const ok = await pinWidget(name);
      if (!ok) toast.notify('Dein Startbildschirm erlaubt das nicht direkt. Lange auf eine freie Stelle drücken, „Widgets“ wählen und „DMZ Gemeinde“ suchen.');
    } catch { toast.notify('Das Widget konnte nicht hinzugefügt werden. Bitte über das Widget-Menü des Startbildschirms versuchen.'); }
  };
  const sample = async () => {
    try {
      const r = await showSampleFamilyNotification(api);
      if (r === 'denied') toast.notify('Benachrichtigungen sind in den Handy-Einstellungen ausgeschaltet.');
      if (r === 'none') toast.notify('Gerade gibt es keine Familiennachricht für ein Beispiel.');
    } catch { toast.notify('Die Beispiel-Mitteilung konnte nicht gezeigt werden.'); }
  };

  return (
    <View>
      <SectionTitle>Widgets und Mitteilungen</SectionTitle>
      <Group>
        {widgetsSupported ? ITEMS.map((it) => (
          <Row key={it.name} label={tr('Widget „{0}“ hinzufügen', tr(it.label))} hint={it.hint} icon="plus" onPress={() => { void add(it.name); }} />
        )) : null}
        {actionsSupported ? <Row label="Beispiel-Mitteilung zeigen" hint="Familiennachricht mit „Mabruk senden“" icon="bell" last onPress={() => { void sample(); }} /> : null}
      </Group>
      {widgetsSupported ? <Text v="caption" color={colors.muted} style={{ marginTop: 6, marginHorizontal: 4 }}>Die Widgets aktualisieren sich etwa alle 30 Minuten und immer, wenn du die App verlässt.</Text> : null}
    </View>
  );
}
