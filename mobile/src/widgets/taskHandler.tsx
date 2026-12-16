import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { computeWidgetModel, loadSnapshot } from './data';
import { isWidgetName, renderWidget } from './Widgets';

/**
 * Läuft ohne geöffnete App (Android startet dafür kurz einen Hintergrund-Task): beim Hinzufügen, beim Vergrößern
 * und alle 30 Minuten (kürzer erlaubt Android nicht). Fehler landen im Log, das Widget zeigt dann den letzten Stand.
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget: draw }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  const name = widgetInfo.widgetName;
  if (!isWidgetName(name)) { console.warn(`Unbekanntes Widget ${name}`); return; }
  // Erst sofort den gespeicherten Stand zeigen, dann neu berechnen.
  const snapshot = await loadSnapshot();
  if (snapshot) draw(renderWidget(name, snapshot));
  try {
    draw(renderWidget(name, await computeWidgetModel()));
  } catch (e) {
    console.warn(`Widget ${name} konnte nicht aktualisiert werden`, e);
    if (!snapshot) draw(renderWidget(name, null));
  }
}
