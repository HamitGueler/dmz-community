import { Api } from './api';

/**
 * Meldet Fehler der App an das Fehlerprotokoll der Verwaltung. Der Sender wird gesetzt, sobald die Verbindung zum Server steht.
 * Gleiche Meldung höchstens einmal pro Sitzung, damit eine Fehlerschleife das Protokoll nicht flutet.
 */
let reporter: Api['reportError'] | null = null;
const seen = new Set<string>();

export function setErrorReporter(r: Api['reportError'] | null) { reporter = r; }

export function reportError(error: unknown, screen?: string) {
  const e = error instanceof Error ? error : new Error(String(error));
  const key = `${e.message}|${screen ?? ''}`;
  if (!reporter || seen.has(key) || seen.size > 50) return;
  seen.add(key);
  void reporter(e.message.slice(0, 500), e.stack?.slice(0, 4000), screen);
}

/** Auch Fehler außerhalb der Darstellung (Zeitgeber, Promises) landen im Protokoll. */
export function installGlobalErrorHandler() {
  const utils = (globalThis as { ErrorUtils?: { getGlobalHandler(): (e: unknown, fatal?: boolean) => void; setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void } }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((e, fatal) => { reportError(e, fatal ? 'abgestürzt' : undefined); previous(e, fatal); });
}
