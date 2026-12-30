import { AppState } from 'react-native';
import { countsAsOpen, FLUSH_AT, UsageBuffer, UsageEvent, UsageItem } from '../domain/usage';

/**
 * Anonyme Nutzungszähler (README, Abschnitt 20). Ereignisse sammeln sich im Speicher und gehen gebündelt etwa einmal
 * pro Minute an den Server, ohne Anmeldung und ohne Geräte-ID. Ist die Statistik in den Einstellungen aus, wird nichts gezählt.
 */
type Sender = (items: UsageItem[]) => Promise<void>;

const buffer = new UsageBuffer();
let sender: Sender | null = null;
let enabled = true;
let sending = false;
let timer: ReturnType<typeof setInterval> | null = null;

/** Wird gesetzt, sobald die Verbindung (Server oder Demo) steht; null hält das Senden an. */
export function setUsageSender(s: Sender | null) { sender = s; }

/** Statistik an oder aus (Profil, „Anonyme Nutzungsstatistik“). Aus verwirft auch, was noch nicht gesendet ist. */
export function setUsageEnabled(on: boolean) {
  enabled = on;
  if (!on) buffer.take();
}

export function track(event: UsageEvent, ref?: string) {
  if (!enabled) return;
  buffer.add(event, ref);
  if (buffer.size >= FLUSH_AT) void flushUsage();
}

export async function flushUsage() {
  if (!sender || sending || buffer.size === 0) return;
  sending = true;
  const items = buffer.take();
  try { await sender(items); }
  catch { buffer.restore(items); /* offline oder Server weg: beim nächsten Mal erneut */ }
  finally { sending = false; }
}

let backgroundSince: number | null = null;

/**
 * Zählt den Start und jede Rückkehr nach mehr als 30 Minuten als App-Öffnung, sendet regelmäßig
 * und beim Wechsel in den Hintergrund. Gibt eine Funktion zum Aufräumen zurück.
 */
export function startUsage(now: () => number = Date.now): () => void {
  track('appOpen');
  backgroundSince = null;
  if (!timer) timer = setInterval(() => { void flushUsage(); }, 60_000);
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'active') {
      if (backgroundSince !== null && countsAsOpen(backgroundSince, now())) track('appOpen');
      backgroundSince = null;
    } else if (backgroundSince === null) {
      backgroundSince = now();
      void flushUsage();
    }
  });
  return () => {
    sub.remove();
    if (timer) { clearInterval(timer); timer = null; }
  };
}
