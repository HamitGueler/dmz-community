import { Amiri_400Regular } from '@expo-google-fonts/amiri';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { NotoSansArabic_400Regular, NotoSansArabic_500Medium, NotoSansArabic_600SemiBold, NotoSansArabic_700Bold } from '@expo-google-fonts/noto-sans-arabic';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from './auth/session';
import { ToastProvider, useToast } from './components/feedback';
import { WebPreviewFrame } from './components/WebPreview';
import { TabBar } from './components/TabBar';
import { NavigationProvider, useNav } from './navigation/navigation';
import { AdminScreen } from './screens/AdminScreen';
import { CampaignEditor } from './screens/CampaignEditor';
import { CalendarScreen } from './screens/CalendarScreen';
import { DonateScreen } from './screens/DonateScreen';
import { DuaScreen } from './screens/DuaScreen';
import { LoginScreen } from './screens/LoginScreen';
import { MembersScreen } from './screens/MembersScreen';
import { PollEditor } from './screens/PollEditor';
import { ChallengeEditor } from './screens/ChallengeEditor';
import { ChallengeScreen } from './screens/ChallengeScreen';
import { PostEditor } from './screens/PostEditor';
import { PrayerScreen } from './screens/PrayerScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StartScreen } from './screens/StartScreen';
import { AppearanceProvider, useTheme } from './theme/appearance';
import { LanguageProvider, rtlStyle, useLang } from './i18n';
import { installGlobalErrorHandler } from './data/errorReport';
import { setUsageEnabled, startUsage, track } from './data/usage';
import { usageForRoute, usageForTab } from './domain/usage';
import { UsageScreen } from './screens/UsageScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogoFull } from './components/Logo';
import { SettingsProvider, useSettings } from './data/settings';
import { syncPrayerAlerts } from './data/prayerAlerts';
import { syncSpecialDayAlerts } from './data/specialDayAlerts';
import { syncIftarAlerts, useIftarOpen } from './data/iftarAlerts';
import { CampaignDetailScreen, PostDetailScreen } from './screens/DetailScreen';
import { ErrorsScreen } from './screens/ErrorsScreen';
import { SpecialDayScreen } from './screens/SpecialDayScreen';
import { LocationScreen } from './screens/LocationScreen';
import { DonationFormScreen } from './screens/DonationFormScreen';
import { SupportScreen } from './screens/SupportScreen';
import { SupportStatsScreen } from './screens/SupportStatsScreen';
import { useSupportSync } from './data/support';
import type { SupportState } from './domain/support';
import { ReadScreen, SurahScreen } from './screens/ReadScreen';
import { useWidgetLinks, useWidgetRefresh } from './widgets/bridge';
import { registerNotificationActions, useNotificationActions } from './data/mabruk';

function Shell() {
  const { colors } = useTheme();
  const { ready, profile, api } = useSession();
  const { settings, ready: settingsReady, update: updateSettings } = useSettings();
  const nav = useNav();
  const toast = useToast();
  const lang = useLang();
  // Widgets und Mitteilungen mit Schnellaktion (README, Abschnitt 15).
  useWidgetRefresh(api, [settings.location.lat, settings.location.lon, settings.location.name, profile?.id, profile?.status]);
  useWidgetLinks((t) => { track('widgetOpen'); nav.switchTab(t); }, (id) => { track('widgetOpen'); nav.switchTab('read'); nav.push({ name: 'dua', id }); });
  useEffect(() => { registerNotificationActions().catch((e) => console.warn('Schnellaktionen konnten nicht angemeldet werden', e)); }, []);
  useNotificationActions(api, ready, {
    onResult: (r) => toast.notify(r === 'sent' ? 'Mabruk gesendet.' : r === 'already' ? 'Du hast schon gratuliert.' : 'Mabruk konnte nicht gesendet werden. Bitte in der App erneut versuchen.'),
    // Nachricht einer Gemeinde-Challenge öffnet ihre Detailseite, alles andere Start.
    onOpen: (link) => { track('pushOpen'); nav.switchTab('start'); if (link.kind === 'challenge') nav.push({ name: 'challengeDetail', id: link.postId }); },
  });
  useIftarOpen({ dua: (id) => { track('pushOpen'); nav.switchTab('read'); nav.push({ name: 'dua', id }); }, page: (n, page) => { track('pushOpen'); nav.switchTab('read'); nav.push({ name: 'surah', n, page }); } });
  // Freiwillige App-Unterstützung an die Verwaltung melden (README, Abschnitt 21).
  const updateSupport = useCallback((f: (s: SupportState) => SupportState) => updateSettings((x) => ({ ...x, support: f(x.support) })), [updateSettings]);
  useSupportSync(api, settingsReady, !!profile, settings.support, updateSupport);
  // Anonyme Nutzungsstatistik (README, Abschnitt 20): Öffnungen, Reiter und Unterseiten zählen; abschaltbar im Profil.
  useEffect(() => startUsage(), []);
  useEffect(() => { if (settingsReady) setUsageEnabled(settings.usageStats); }, [settingsReady, settings.usageStats]);
  useEffect(() => { const e = usageForTab(nav.tab); if (e) track(e); }, [nav.tab]);
  const depth = useRef(0);
  const topRoute = nav.stack[nav.stack.length - 1];
  useEffect(() => {
    // Nur beim Öffnen einer Unterseite zählen, nicht wenn man zu ihr zurückkehrt.
    if (topRoute && nav.stack.length > depth.current) { const u = usageForRoute(topRoute); if (u) track(u.event, u.ref); }
    depth.current = nav.stack.length;
  }, [topRoute, nav.stack.length]);
  // Erinnerungen bei jedem Start und jeder Änderung neu einplanen (rollierend für die nächsten Tage).
  useEffect(() => {
    if (!settingsReady) return;
    syncPrayerAlerts(api, settings, false).catch((e) => console.warn('Gebetserinnerungen konnten nicht eingeplant werden', e));
    syncSpecialDayAlerts(api, settings, false).catch((e) => console.warn('Erinnerungen an besondere Tage konnten nicht eingeplant werden', e));
    syncIftarAlerts(api, settings, false).catch((e) => console.warn('Iftar-Erinnerungen konnten nicht eingeplant werden', e));
  }, [api, settings, settingsReady]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: '#2F404C', alignItems: 'center', justifyContent: 'center', gap: 24 }}><LogoFull height={200} /><ActivityIndicator color="#EFDDB3" /></View>;

  const top = nav.stack[nav.stack.length - 1];
  let body: React.ReactNode;
  if (top) {
    body = top.name === 'login' ? <LoginScreen initialMode={top.mode} />
      : top.name === 'admin' ? <AdminScreen />
      : top.name === 'post' ? <PostEditor id={top.id} kind={top.kind} />
      : top.name === 'campaign' ? <CampaignEditor id={top.id} />
      : top.name === 'poll' ? <PollEditor id={top.id} />
      : top.name === 'challenge' ? <ChallengeEditor id={top.id} />
      : top.name === 'challengeDetail' ? <ChallengeScreen id={top.id} />
      : top.name === 'postDetail' ? <PostDetailScreen id={top.id} />
      : top.name === 'campaignDetail' ? <CampaignDetailScreen id={top.id} />
      : top.name === 'errors' ? <ErrorsScreen />
      : top.name === 'usage' ? <UsageScreen />
      : top.name === 'location' ? <LocationScreen />
      : top.name === 'donateForm' ? <DonationFormScreen amount={top.amount} monthly={top.monthly} />
      : top.name === 'support' ? <SupportScreen />
      : top.name === 'supportStats' ? <SupportStatsScreen />
      : top.name === 'surah' ? <SurahScreen n={top.n} page={top.page} />
      : top.name === 'dua' ? <DuaScreen id={top.id} cat={top.cat} />
      : top.name === 'profile' ? <ProfileScreen onBack={nav.pop} />
      : top.name === 'specialDay' ? <SpecialDayScreen day={top.day} when={top.when} />
      : <MembersScreen />;
  } else {
    body = (
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {nav.tab === 'start' && <StartScreen />}
          {nav.tab === 'prayer' && <PrayerScreen />}
          {nav.tab === 'read' && <ReadScreen />}
          {nav.tab === 'calendar' && <CalendarScreen />}
          {nav.tab === 'donate' && <DonateScreen />}
          {nav.tab === 'profile' && <ProfileScreen />}
        </View>
        <TabBar active={nav.tab} onSelect={nav.switchTab} badge={profile?.status === 'pending' ? 'profile' : null} />
      </View>
    );
  }
  return (<View style={[{ flex: 1, backgroundColor: colors.page }, rtlStyle(lang)]}><StatusBar style="light" /><WebPreviewFrame>{body}</WebPreviewFrame></View>);
}

installGlobalErrorHandler();

export default function App() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Amiri_400Regular, NotoSansArabic_400Regular, NotoSansArabic_500Medium, NotoSansArabic_600SemiBold, NotoSansArabic_700Bold });
  // Fehlen die Schriften (z. B. offline beim ersten Start im Browser), läuft die App mit der Systemschrift weiter.
  if (!loaded && !fontError) return <View style={{ flex: 1, backgroundColor: '#2F404C', alignItems: 'center', justifyContent: 'center' }}><LogoFull height={200} /></View>;
  return (
    <SafeAreaProvider>
      <AppearanceProvider>
        <ErrorBoundary>
          <SessionProvider>
            <SettingsProvider>
              <NavigationProvider>
                <LanguageProvider><ToastProvider><Shell /></ToastProvider></LanguageProvider>
              </NavigationProvider>
            </SettingsProvider>
          </SessionProvider>
        </ErrorBoundary>
      </AppearanceProvider>
    </SafeAreaProvider>
  );
}
