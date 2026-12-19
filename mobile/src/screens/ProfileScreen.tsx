import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../components/Icon';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { PageTitle, Screen, SubHeader } from '../components/Screen';
import { Avatar, Badge, Button, Card, Group, Notice, OptionSheet, Row, SectionTitle, Switch, Text } from '../components/ui';
import { APP_VERSION, isDemo } from '../data/config';
import { disablePush, enablePush, pushAvailable, pushEnabled } from '../data/push';
import { useLoad } from '../data/useLoad';
import { useSettings } from '../data/settings';
import { syncSpecialDayAlerts } from '../data/specialDayAlerts';
import { syncIftarAlerts } from '../data/iftarAlerts';
import { IFTAR_MODES, IftarMode } from '../domain/settings';
import { alertsSupported } from '../data/prayerAlerts';
import { WidgetSection } from '../components/WidgetSection';
import { formatCents, initials } from '../domain/format';
import { isAdmin, isStaff, roleLabel, statusLabel } from '../domain/rules';
import { useNav } from '../navigation/navigation';
import { Appearance, useTheme } from '../theme/appearance';
import { radius, space } from '../theme';
import { LANG_NAMES, LANGS, LangPref, tr } from '../i18n/lang';

const IFTAR_LABEL: Record<IftarMode, string> = { off: 'Aus', sound: 'Ton', vibrate: 'Nur Vibration', silent: 'Lautlos' };
/** „Systemstandard“ wie in den Android-Einstellungen (Wunsch HG statt „Wie das Handy“): folgt dem Hell/Dunkel des Handys. */
export const APPEARANCE_LABEL: Record<Appearance, string> = { system: 'Systemstandard', light: 'Hell', dark: 'Dunkel' };

/** Profil: Konto, Benachrichtigungen, Darstellung, Verwaltung (nur Admins) und Abmelden. */
export function ProfileScreen({ onBack }: { onBack?: () => void } = {}) {
  const { colors, appearance, setAppearance } = useTheme();
  const { api, profile, signOut, refresh } = useSession();
  const nav = useNav();
  const { settings, update } = useSettings();
  const toast = useToast();
  const [push, setPush] = useState(false);
  const [busy, setBusy] = useState(false);
  const [iftarOpen, setIftarOpen] = useState(false);
  const [sheet, setSheet] = useState<'appearance' | 'language' | null>(null);
  const summary = useLoad(() => (isAdmin(profile) ? api.admin.summary() : Promise.resolve(null)), [api, profile]);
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

  const langLabel = settings.language === 'auto' ? tr('Systemsprache') : LANG_NAMES[settings.language];
  const appearanceLabel = tr(APPEARANCE_LABEL[appearance]);

  return (
    <Screen header={onBack ? <SubHeader title="Profil" onBack={onBack} /> : <PageTitle title="Profil" />}>
      {isDemo ? <Notice icon="info" text="Demo-Modus: Die App zeigt Beispieldaten. Nichts wird gespeichert oder an einen Server gesendet." /> : null}

      {profile ? (
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar text={initials(profile.displayName)} size={56} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 19, fontWeight: '700' }}>{profile.displayName}</Text>
              <Badge label={isStaff(profile) ? roleLabel[profile.role] : statusLabel[profile.status]} tone={profile.status === 'active' ? 'ok' : profile.status === 'blocked' ? 'error' : 'tint'} icon={profile.status === 'active' ? 'check' : 'clock'} />
            </View>
          </View>
          <Text v="small" color={colors.muted}>{profile.email}</Text>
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
          style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: colors.header }}>
          <Icon name="gear" size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text v="h3" color={colors.onHeader}>Verwaltung</Text>
            <Text v="small" color={colors.onHeaderSoft}>{summary.data?.pending ? tr('{0} warten auf Freischaltung', summary.data.pending) : tr('Beiträge, Termine, Spendenaktionen und Mitglieder')}</Text>
          </View>
          <Icon name="chevron" size={20} color={colors.onHeaderSoft} />
        </Pressable>
      ) : null}

      <View>
        <SectionTitle>Unterstützen</SectionTitle>
        <Group>
          <Row icon="heart" label="App unterstützen" last onPress={() => nav.push({ name: 'support' })}
            hint={settings.support.active ? tr('Danke! {0} im Monat', formatCents(settings.support.amountCents ?? 0)) : 'Freiwillig, ab 1,99 € im Monat. Die App bleibt kostenlos.'} />
        </Group>
      </View>

      <View>
        <SectionTitle>Benachrichtigungen</SectionTitle>
        <Group>
          <Row icon="megaphone" label="Neuigkeiten" hint={pushAvailable ? 'Neue Beiträge und Termine aufs Handy' : 'Auf diesem Gerät noch nicht eingerichtet'}
            right={<Switch label="Neuigkeiten als Nachricht" value={push} onChange={togglePush} />} />
          <Row icon="bell" label="Gebetszeiten" hint="Pro Gebet unter „Gebet“ mit der Glocke wählbar" onPress={() => nav.switchTab('prayer')} last={!alertsSupported} />
          {alertsSupported ? (
            <Row icon="moon" label="Besondere Tage" hint="Fastentage am Vorabend, Feste und besondere Nächte am Tag selbst"
              right={<Switch label="Erinnerungen an besondere Tage" value={settings.specialDayAlerts} onChange={(v) => void toggleSpecial(v)} />} />
          ) : null}
          {alertsSupported ? (
            <Row icon="clock" label="Iftar an Fastentagen" hint="Zum Maghrib, mit Bittgebet oder Vers aus dem Koran" value={tr(IFTAR_LABEL[settings.iftar])} last onPress={() => setIftarOpen(true)} />
          ) : null}
        </Group>
      </View>

      <OptionSheet visible={iftarOpen} title={tr('Iftar an Fastentagen')} value={settings.iftar} onSelect={(v) => void setIftar(v)} onClose={() => setIftarOpen(false)}
        options={IFTAR_MODES.map((m) => ({ value: m, label: IFTAR_LABEL[m] }))} />

      <WidgetSection />

      <View>
        <SectionTitle>Darstellung und Sprache</SectionTitle>
        <Group>
          <Row icon="sun" label="Erscheinungsbild" value={appearanceLabel} onPress={() => setSheet('appearance')} />
          <Row icon="globe" label="Sprache" value={langLabel} onPress={() => setSheet('language')} />
          <Row icon="pin" label="Standort für Gebetszeiten" value={settings.location.name} last onPress={() => nav.push({ name: 'location' })} />
        </Group>
        <Text v="caption" color={colors.muted} style={{ marginTop: 6, marginHorizontal: 4 }}>Gebetszeiten und besondere Tage richten sich nach deinem Standort. Er bleibt auf dem Handy.</Text>
      </View>
      <OptionSheet<Appearance> visible={sheet === 'appearance'} title={tr('Erscheinungsbild')} value={appearance} onClose={() => setSheet(null)}
        onSelect={(v) => { setAppearance(v); setSheet(null); }} options={(['system', 'light', 'dark'] as Appearance[]).map((v) => ({ value: v, label: APPEARANCE_LABEL[v] }))} />
      <OptionSheet<LangPref> visible={sheet === 'language'} title={tr('Sprache')} value={settings.language} onClose={() => setSheet(null)}
        onSelect={(language) => { update((x) => ({ ...x, language })); setSheet(null); }}
        options={[{ value: 'auto', label: 'Systemsprache' }, ...LANGS.map((l) => ({ value: l as LangPref, label: LANG_NAMES[l] }))]} />

      <View>
        <SectionTitle>Datenschutz</SectionTitle>
        <Group>
          <Row icon="chart" label="Anonyme Nutzungsstatistik" hint="Zählt nur, wie oft etwas genutzt wird, ohne Namen und ohne Geräte-Kennung" last
            right={<Switch label="Anonyme Nutzungsstatistik" value={settings.usageStats} onChange={(usageStats) => update((x) => ({ ...x, usageStats }))} />} />
        </Group>
      </View>

      {info.data && (info.data.address || info.data.contact) ? (
        <Card style={{ gap: 6 }}>
          <Text v="h3">Kontakt</Text>
          {info.data.address ? <Text v="body" color={colors.textSoft}>{info.data.address}</Text> : null}
          {info.data.contact ? <Text v="body" color={colors.textSoft}>{info.data.contact}</Text> : null}
        </Card>
      ) : null}

      {profile ? <Button label="Abmelden" kind="danger" onPress={() => { void signOut(); }} style={{ backgroundColor: colors.card }} /> : null}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center' }}>{tr('DMZ Gemeinde · Version {0}', APP_VERSION)}{isDemo ? ` · ${tr('Demo')}` : ''}</Text>
    </Screen>
  );
}
