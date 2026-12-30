/**
 * Offene Wahlpunkte aus dem UI-Entwurf (Dezember 2026, README Abschnitt 3). Noch nicht von der Gemeinde entschieden:
 * eingestellt sind die im Entwurf empfohlenen Werte. Eine Änderung hier wirkt in der ganzen App, ohne weitere Stellen anzufassen.
 */
export type PostTimeStyle = 'auto' | 'relative' | 'datetime' | 'off';

export const choices = {
  /** A) Zeit an Beiträgen: „auto“ = „vor 2 Std“, ab gestern mit Datum; „relative“ = nur relativ; „datetime“ = „14.12., 18:05“; „off“ = keine Zeit. */
  postTime: 'auto' as PostTimeStyle,
  /** B) Untere Leiste: true = sechs Reiter mit Profil; false = fünf Reiter, Profil über das Bild oben rechts auf Start. */
  profileTab: true,
  /** C) Karten: „border“ = feiner Rand mit leichtem Schatten; „shadow“ = nur Schatten. */
  cards: 'border' as 'border' | 'shadow',
  /** D) Arabische Oberfläche: „noto“ = Noto Sans Arabic für Menüs und Texte (Amiri nur für Koran und Bittgebete); „amiri“ = Systemschrift wie bisher. */
  arabicUi: 'noto' as 'noto' | 'amiri',
};
