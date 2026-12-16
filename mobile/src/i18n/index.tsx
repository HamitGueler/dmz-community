import React, { useMemo } from 'react';
import { useSettings } from '../data/settings';
import { deviceLocale, isRtl, Lang, resolveLang, setLang } from './lang';

export * from './lang';

/**
 * Setzt die Sprache aus der Einstellung (Standard: Handysprache) und baut den Inhalt bei einem Wechsel neu auf.
 * Arabisch spiegelt das Layout über `direction: 'rtl'`; das braucht keinen Neustart der App.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();
  const lang: Lang = useMemo(() => resolveLang(settings.language, deviceLocale()), [settings.language]);
  setLang(lang);
  return <React.Fragment key={lang}>{children}</React.Fragment>;
}

export const useLang = () => resolveLang(useSettings().settings.language, deviceLocale());
export const rtlStyle = (lang: Lang) => ({ direction: isRtl(lang) ? ('rtl' as const) : ('ltr' as const) });
