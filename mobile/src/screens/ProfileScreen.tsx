import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../components/Icon';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { PageTitle, Screen } from '../components/Screen';
import { Avatar, Badge, Button, Card, Group, Notice, OptionSheet, Row, SectionTitle, Select, Switch, Text } from '../components/ui';
import { APP_VERSION, isDemo } from '../data/config';
import { disablePush, enablePush, pushAvailable, pushEnabled } from '../data/push';
import { useLoad } from '../data/useLoad';
import { useSettings } from '../data/settings';
import { syncSpecialDayAlerts } from '../data/specialDayAlerts';
import { syncIftarAlerts } from '../data/iftarAlerts';
import { IFTAR_MODES, IftarMode } from '../domain/settings';
import { alertsSupported } from '../data/prayerAlerts';
import { WidgetSection } from '../components/WidgetSection';
import { initials } from '../domain/format';
import { isStaff, roleLabel, statusLabel } from '../domain/rules';
import { useNav } from '../navigation/navigation';
import { Appearance, useTheme } from '../theme/appearance';
import { space } from '../theme';
import { LANG_NAMES, LANGS, LangPref, tr } from '../i18n/lang';

const IFTAR_LABEL: Record<IftarMode, string> = { off: 'Aus', sound: 'Ton', vibrate: 'Nur Vibration', silent: 'Lautlos' };

/** Profil: Konto, Benachrichtigungen, Darstellung, Verwaltung (nur Admins) und Abmelden. */
export function ProfileScreen() {
  const { colors, mode, appearance, setAppearance } = useTheme();
  const { api, profile, signOut, refresh } = useSession();
  const nav = useNav();
  const { settings, update } = useSettings();
  const toast = useToast();
  const [push, setPush] = useState(false);
  const [busy, setBusy] = useState(false);
  const [iftarOpen, setIftarOpen] = useState(false);
  const info = useLoad(() => api.info(), [api]);
  useEffect(() => { pushEnabled().then(setPush).catch(() => undefined); }, []);

  const togglePush = async (on: boolean) => {
    try {
      if (on) {
        const r = await enablePush(api);
        if (r === 'denied') { toast.notify('Benachrichtigungen sind in den Handy-Einstellungen ausgeschaltet.'); return; }
        if (r === 'unavailable') { toast.notify('Benachrichtigungen sind auf diesem Gerät nicht verfügbar.'); return; }
        setPush(true);
      } else { await disablePush(); setPush(false); }
    } catch { toast.notify('Das hat nicht geklappt. Bitte später erneut versuchen.'); }
  };

  const toggleSpecial = async (on: boolean) => {
    const next = { ...settings, specialDayAlerts: on };
    update(() => next);
    try {
      const r = await syncSpecialDayAlerts(api, next, true);
      if (r === 'denied') toast.notify('Benachrichtigungen sind für die App ausgeschaltet. Bitte in den Handy-Einstellungen erlauben.');
    } catch { toast.notify('Die Erinnerungen konnten nicht eingeplant werden.'); }
  };

  const setIftar = async (iftar: IftarMode) => {
    setIftarOpen(false);
    const next = { ...settings, iftar };
    update(() => next);
    try {
      const r = await syncIftarAlerts(api, next, true);
      if (r === 'denied') toast.notify('Benachrichtigungen sind für die App ausgeschaltet. Bitte in den Handy-Einstellungen erlauben.');
    } catch { toast.notify('Die Erinnerungen konnten nicht eingeplant werden.'); }
  };

  const checkStatus = async () => {
    setBusy(true);
    try { await refresh(); toast.notify('Status aktualisiert.'); } catch { toast.notify('Keine Verbindung zum Server.'); } finally { setBusy(false); }
  };

  return (
    <Screen header={<PageTitle title="Profil" />}>
      {isDemo ? <Notice icon="bell" text="Demo-Modus: Die App zeigt Beispieldaten. Nichts wird gespeichert oder an einen Server gesendet." /> : null}

      {profile ? (
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar text={initials(profile.displayName)} size={56} bg={colors.header} fg={colors.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 20, fontWeight: '600' }} color={colors.brand}>{profile.displayName}</Text>
              <Text v="small" color={colors.muted}>{profile.email}</Text>
            </View>
          </View>
          <Badge label={isStaff(profile) ? roleLabel[profile.role] : statusLabel[profile.status]} tone={profile.status === 'active' ? 'ok' : profile.status === 'blocked' ? 'error' : 'tint'} icon={profile.status === 'active' ? 'check' : 'clock'} />
          {profile.status === 'pending' ? (
            <>
              <Text v="body" color={colors.textSoft}>Die Verwaltung schaltet neue Konten frei. Bis dahin siehst du die öffentlichen Inhalte. Du musst dich nach der Freischaltung nicht neu anmelden.</Text>
              <Button label="Status prüfen" kind="outline" busy={busy} onPress={checkStatus} />
            </>
          ) : null}
        </Card>
      ) : (
        <Card style={{ gap: space.md }}>
          <Text v="h2">Für aktive Mitglieder</Text>
          <Text v="body" color={colors.textSoft}>Die App ist für alle offen. Wenn du dich registrierst und die Verwaltung dich freischaltet, siehst du zusätzlich Inhalte nur für aktive Mitglieder, zum Beispiel die Gemeindereise und die Unterrichtskreise.</Text>
          <Button label="Anmelden" onPress={() => nav.push({ name: 'login', mode: 'login' })} />
          <Button label="Registrieren" kind="outline" onPress={() => nav.push({ name: 'login', mode: 'register' })} />
        </Card>
      )}

      {isStaff(profile) ? (
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Verwaltung öffnen')} onPress={() => nav.push({ name: 'admin' })}
          style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 16, backgroundColor: mode === 'dark' ? colors.header : colors.accent }}>
          <View style={{ flex: 1 }}>
            <Text v="h3" color={mode === 'dark' ? '#FFFFFF' : '#222C33'}>Verwaltung öffnen</Text>
            <Text v="small" color={mode === 'dark' ? colors.onHeaderSoft : '#3F4C54'}>Beiträge, Termine, Spendenaktionen und Mitglieder</Text>
          </View>
          <Icon name="chevron" size={20} color={mode === 'dark' ? colors.accent : '#2F404C'} />
        </Pressable>
      ) : null}

      <View>
        <SectionTitle>Benachrichtigungen</SectionTitle>
        <Group>
          <Row label="Neuigkeiten als Nachricht" hint={pushAvailable ? 'Neue Beiträge der Gemeinde aufs Handy' : 'Auf diesem Gerät noch nicht eingerichtet'} last={!alertsSupported}
            right={<Switch label="Neuigkeiten als Nachricht" value={push} onChange={togglePush} />} />
          {alertsSupported ? (
            <Row label="Besondere Tage" hint="Fastentage am Vorabend, Feste und besondere Nächte am Tag selbst"
              right={<Switch label="Erinnerungen an besondere Tage" value={settings.specialDayAlerts} onChange={(v) => void toggleSpecial(v)} />} />
          ) : null}
          {alertsSupported ? (
            <Row label="Iftar an Fastentagen" hint={tr('Zum Maghrib, mit Bittgebet oder Vers aus dem Koran: {0}', tr(IFTAR_LABEL[settings.iftar]))} last onPress={() => setIftarOpen(true)} />
          ) : null}
        </Group>
      </View>

      <OptionSheet visible={iftarOpen} title={tr('Iftar an Fastentagen')} value={settings.iftar} onSelect={(v) => void setIftar(v)} onClose={() => setIftarOpen(false)}
        options={IFTAR_MODES.map((m) => ({ value: m, label: IFTAR_LABEL[m] }))} />

      <WidgetSection />

      <View>
        <SectionTitle>Standort für die Gebetszeiten</SectionTitle>
        <Group>
          <Row label="Standort" hint={settings.location.name} icon="pin" last onPress={() => nav.push({ name: 'location' })} />
        </Group>
        <Text v="caption" color={colors.muted} style={{ marginTop: 6, marginHorizontal: 4 }}>Gebetszeiten und besondere Tage richten sich nach deinem Standort. Er bleibt auf dem Handy.</Text>
      </View>

      <View style={{ gap: 12 }}>
        <SectionTitle>Sprache</SectionTitle>
        <Select<LangPref> label="Sprache" value={settings.language} onChange={(language) => update((s) => ({ ...s, language }))}
          options={[{ value: 'auto', label: 'Wie das Handy' }, ...LANGS.map((l) => ({ value: l as LangPref, label: LANG_NAMES[l] }))]} />
      </View>

      <View>
        <SectionTitle>Darstellung</SectionTitle>
        <Select<Appearance> label="Darstellung" value={appearance} onChange={setAppearance}
          options={[{ value: 'system', label: 'Wie das Handy' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
      </View>

      {info.data && (info.data.address || info.data.contact) ? (
        <Card style={{ gap: 6 }}>
          <Text v="h3">Kontakt</Text>
          {info.data.address ? <Text v="body" color={colors.textSoft}>{info.data.address}</Text> : null}
          {info.data.contact ? <Text v="body" color={colors.textSoft}>{info.data.contact}</Text> : null}
        </Card>
      ) : null}

      {profile ? <Button label="Abmelden" kind="danger" onPress={() => { void signOut(); }} /> : null}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center' }}>{tr('DMZ Gemeinde · Version {0}', APP_VERSION)}{isDemo ? ` · ${tr('Demo')}` : ''}</Text>
    </Screen>
  );
}
