import { Api } from './api';

/** Im Browser (nur Vorschau) gibt es keine Push-Nachrichten. */
export const pushAvailable = false;
export type PushResult = 'ok' | 'denied' | 'unavailable';
export async function pushEnabled(): Promise<boolean> { return false; }
export async function enablePush(_api: Api): Promise<PushResult> { return 'unavailable'; }
export async function disablePush(): Promise<void> { /* nichts zu tun */ }
export async function syncDevice(_api: Api): Promise<void> { /* nichts zu tun */ }
