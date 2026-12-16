import React, { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { Button, Card, Chip, Field, InlineError, Notice, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { isDemo } from '../data/config';
import { DEMO_ACCOUNTS } from '../data/demoApi';
import { syncDevice } from '../data/push';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

/** Anmelden und Registrieren. Neue Konten warten auf Freischaltung durch die Verwaltung. */
export function LoginScreen({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const { colors } = useTheme();
  const { api, signIn } = useSession();
  const nav = useNav();
  const toast = useToast();
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e = email, p = password) => {
    setError(null);
    if (!e.trim() || !p) { setError('Bitte E-Mail und Passwort eingeben.'); return; }
    if (mode === 'register') {
      if (!name.trim()) { setError('Bitte deinen Namen eingeben.'); return; }
      if (p.length < 8) { setError('Das Passwort braucht mindestens 8 Zeichen.'); return; }
    }
    setBusy(true);
    try {
      const s = mode === 'register' ? await api.register(e.trim(), name.trim(), p) : await api.login(e.trim(), p);
      await signIn(s);
      syncDevice(api).catch(() => undefined);
      nav.reset();
      toast.notify(mode === 'register' ? 'Konto angelegt. Die Verwaltung schaltet dich frei.' : tr('Willkommen, {0}.', s.profile.displayName));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Das hat nicht geklappt. Bitte erneut versuchen.');
    } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen header={<SubHeader title={mode === 'login' ? 'Anmelden' : 'Registrieren'} onBack={nav.pop} />}>
        <View style={{ flexDirection: 'row', gap: 8, paddingTop: 6 }}>
          <Chip label="Anmelden" active={mode === 'login'} onPress={() => { setMode('login'); setError(null); }} />
          <Chip label="Registrieren" active={mode === 'register'} onPress={() => { setMode('register'); setError(null); }} />
        </View>
        {mode === 'register' ? <Notice icon="clock" text="Nach der Registrierung prüft die Verwaltung dein Konto. Erst dann siehst du Inhalte nur für aktive Mitglieder." /> : null}
        <Card style={{ gap: 14 }}>
          {mode === 'register' ? <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" maxLength={120} /> : null}
          <Field label="E-Mail" value={email} onChangeText={setEmail} keyboard="email-address" />
          <Field label="Passwort" value={password} onChangeText={setPassword} secure hint={mode === 'register' ? 'Mindestens 8 Zeichen.' : undefined} />
          <InlineError message={error} />
          <Button label={mode === 'login' ? 'Anmelden' : 'Konto anlegen'} busy={busy} onPress={() => submit()} />
        </Card>
        {isDemo && mode === 'login' ? (
          <Card style={{ gap: 8 }}>
            <Text v="h3">Demo-Konten</Text>
            <Text v="small" color={colors.muted}>Nur im Demo-Modus: mit einem Tipp anmelden.</Text>
            {DEMO_ACCOUNTS.map((a) => <Button key={a.email} label={a.label} kind="outline" onPress={() => submit(a.email, a.password)} />)}
          </Card>
        ) : null}
      </Screen>
    </View>
  );
}
