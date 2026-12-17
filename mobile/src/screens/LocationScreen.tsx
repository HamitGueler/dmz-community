import * as Location from 'expo-location';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { Button, Card, Chip, Field, InlineError, Notice, SectionTitle, Text } from '../components/ui';
import { useSettings } from '../data/settings';
import { Loc, PLACES, locFromPlace, validCoords } from '../domain/places';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

async function nameFor(lat: number, lon: number): Promise<string> {
  try {
    const [r] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    const parts = [r?.district || r?.city || r?.subregion, r?.country].filter(Boolean);
    if (parts.length) return parts.join(', ');
  } catch { /* Name ist nur Anzeige; ohne Namen zeigen wir die Koordinaten */ }
  return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
}

/** Standort für Gebetszeiten und besondere Tage: Handy-Standort oder selbst gewählter Ort. Er bleibt auf dem Handy. */
export function LocationScreen() {
  const { colors } = useTheme();
  const nav = useNav();
  const toast = useToast();
  const { settings, update } = useSettings();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Loc[]>([]);
  const [busy, setBusy] = useState<'gps' | 'search' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = (loc: Loc) => { update((s) => ({ ...s, location: loc })); toast.notify(tr('Standort: {0}', loc.name)); nav.pop(); };

  const applyGps = async () => {
    setError(null); setBusy('gps');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { setError('Der Standort ist für die App nicht erlaubt. Du kannst ihn in den Handy-Einstellungen freigeben oder unten einen Ort suchen.'); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude: lat, longitude: lon } = pos.coords;
      if (!validCoords(lat, lon)) { setError('Der Standort konnte nicht bestimmt werden. Bitte später erneut versuchen oder einen Ort suchen.'); return; }
      choose({ name: await nameFor(lat, lon), lat, lon, source: 'gps' });
    } catch { setError('Der Standort konnte nicht bestimmt werden. Ist die Ortung am Handy eingeschaltet?'); } finally { setBusy(null); }
  };

  const search = async () => {
    const q = query.trim();
    if (q.length < 2) { setError('Bitte einen Ort eingeben, zum Beispiel „Köln“ oder „Istanbul“.'); return; }
    setError(null); setBusy('search'); setResults([]);
    try {
      const found = await Location.geocodeAsync(q);
      const list: Loc[] = [];
      for (const f of found.slice(0, 4)) if (validCoords(f.latitude, f.longitude)) list.push({ name: await nameFor(f.latitude, f.longitude), lat: f.latitude, lon: f.longitude, source: 'manual' });
      setResults(list);
      if (list.length === 0) setError(`Zu „${q}“ wurde kein Ort gefunden. Bitte anders schreiben oder einen Bezirk unten wählen.`);
    } catch { setError('Die Ortssuche hat nicht geklappt. Bitte die Internetverbindung prüfen oder einen Bezirk wählen.'); } finally { setBusy(null); }
  };

  return (
    <Screen header={<SubHeader title="Standort" onBack={nav.pop} />}>
      <Card style={{ gap: 6 }}>
        <Text v="caption" color={colors.muted}>Aktuell</Text>
        <Text v="h3">{settings.location.name}</Text>
        <Text v="caption" color={colors.muted}>{settings.location.source === 'gps' ? 'Vom Handy ermittelt' : settings.location.source === 'manual' ? 'Selbst gewählt' : 'Berliner Bezirk'}</Text>
      </Card>
      <Button label="Aktuellen Standort verwenden" icon="pin" busy={busy === 'gps'} onPress={() => void applyGps()} />
      <InlineError message={error} />
      <View style={{ gap: 10 }}>
        <SectionTitle>Oder Ort suchen</SectionTitle>
        <Field label="Ort oder Stadt" value={query} onChangeText={setQuery} placeholder="zum Beispiel Köln" autoCapitalize="words" />
        <Button label="Suchen" kind="outline" busy={busy === 'search'} onPress={() => void search()} />
        {results.map((r, i) => <Button key={`${r.lat},${r.lon},${i}`} label={r.name} kind="outline" onPress={() => choose(r)} />)}
      </View>
      <View style={{ gap: 10 }}>
        <SectionTitle>Berliner Bezirke</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PLACES.map((p) => <Chip key={p.id} label={p.name} active={settings.location.source === 'preset' && settings.location.name === locFromPlace(p.id).name} onPress={() => choose(locFromPlace(p.id))} />)}
        </View>
      </View>
      <Notice icon="lock" text="Der Standort bleibt auf deinem Handy und wird nicht an uns gesendet. Gebetszeiten und besondere Tage werden dort berechnet. Die Uhrzeiten richten sich nach der Zeitzone deines Handys." />
    </Screen>
  );
}
