import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { computeWidgetModel, loadSnapshot } from './data';
import { isWidgetName, renderWidget, sizeOf } from './Widgets';

/**
 * Läuft ohne geöffnete App (Android startet dafür kurz einen Hintergrund-Task): beim Hinzufügen, beim Vergrößern (neues Layout je nach Größe)
 * und alle 30 Minuten (kürzer erlaubt Android nicht). Fehler landen im Log, das Widget zeigt dann den letzten Stand.
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget: draw }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  const name = widgetInfo.widgetName;
  if (!isWidgetName(name)) { console.warn(`Unbekanntes Widget ${name}`); return; }
  // Erst sofort den gespeicherten Stand zeigen, dann neu berechnen.
  // Größe kommt vom Launcher; beim Vergrößern oder auf dem Sperrbildschirm wählt das Widget danach sein Layout.
  const size = sizeOf(widgetInfo);
  const snapshot = await loadSnapshot();
  if (snapshot) draw(renderWidget(name, snapshot, size));
  try {
    draw(renderWidget(name, await computeWidgetModel(), size));
  } catch (e) {
    console.warn(`Widget ${name} konnte nicht aktualisiert werden`, e);
    if (!snapshot) draw(renderWidget(name, null, size));
  }
}
