import { useEffect } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';
import { Api } from '../data/api';
import { duaFromWidgetUrl, tabFromWidgetUrl, WidgetTab } from '../domain/widgets';
import { computeWidgetModel } from './data';
import { renderWidget, sizeOf, WIDGET_NAMES, WidgetName } from './Widgets';

/** Homescreen-Widgets gibt es in dieser Version nur auf Android (README, Abschnitt 15). */
export const widgetsSupported = Platform.OS === 'android';

/** Alle Widgets auf dem Homescreen mit dem aktuellen Stand neu zeichnen. */
export async function refreshWidgets(api?: Api): Promise<void> {
  if (!widgetsSupported) return;
  const model = await computeWidgetModel(api);
  await Promise.all(WIDGET_NAMES.map((widgetName) => requestWidgetUpdate({ widgetName, renderWidget: (info) => renderWidget(widgetName, model, sizeOf(info)) })));
}

/** Fragt den Launcher, ob das Widget auf den Homescreen soll. Falsch, wenn der Launcher das nicht kann. */
export async function pinWidget(name: WidgetName): Promise<boolean> {
  if (!widgetsSupported) return false;
  return requestPinWidget({ widgetName: name });
}

/**
 * In der App: Widgets bei jedem Start, bei Rückkehr in die App und bei geänderten Einstellungen (Standort) aktualisieren.
 * `deps` z. B. der Standort, damit das Gebet-Widget sofort den neuen Ort zeigt.
 */
export function useWidgetRefresh(api: Api, deps: unknown[]): void {
  useEffect(() => {
    if (!widgetsSupported) return;
    const run = () => { refreshWidgets(api).catch((e) => console.warn('Widgets konnten nicht aktualisiert werden', e)); };
    run();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background') run(); });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ...deps]);
}

/** Ein Tipp auf ein Widget öffnet die App mit einem Link; hier wird der passende Reiter oder das Bittgebet gewählt. */
export function useWidgetLinks(open: (tab: WidgetTab) => void, openDua?: (id: string) => void): void {
  useEffect(() => {
    const go = (url: string | null) => {
      const t = tabFromWidgetUrl(url); if (t) { open(t); return; }
      const d = duaFromWidgetUrl(url); if (d && openDua) openDua(d);
    };
    Linking.getInitialURL().then(go).catch(() => undefined);
    const sub = Linking.addEventListener('url', (e) => go(e.url));
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
