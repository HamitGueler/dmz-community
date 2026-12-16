# Hinweise für Claude

Die README ist die einzige fachliche und technische Quelle. Vor jeder Änderung lesen, insbesondere Abschnitt 3 (UX/Designsystem), 4 (Sichtbarkeit) und 12 (Engineering Guidelines), und bei jeder Änderung mit aktualisieren.

## Arbeitsweise
- Änderungen auf eigenem Branch, Pull Request gegen `main`. CI (Validate) muss grün sein.
- Nichts als gebaut, getestet oder verifiziert bezeichnen ohne Nachweis (CI-Run, Testausgabe).
- Keine Secrets, echten Daten oder personenbezogenen Daten committen. Keine Azure-Ressourcen mit Kosten ohne Freigabe anlegen.

## Mobile (`mobile/`)
- Expo 54, React Native 0.81, TypeScript strict. Prüfen mit `npm run typecheck` und `npm test`.
- Struktur: `src/theme` (Designsystem), `src/domain` (Modell und Regeln, ohne UI), `src/data`, `src/auth`, `src/components`, `src/navigation`, `src/screens`, `src/widgets` (Android-Homescreen-Widgets, README Abschnitt 15; keine Hooks, keine Fragmente).
- Farben, Abstände und Typografie nur aus `src/theme`. Auswahlfelder immer mit `Select` (ComboBox-Standard), keine Radiobutton-Listen.
- Geld immer als ganzzahlige Cent; Formatierung und Parsing über `src/domain/format.ts`.
- Im verbundenen Modus entscheidet nur das Backend, was jemand sehen darf. `canSee` in `src/domain/rules.ts` gilt nur für den Demo-Modus.
- Jede Ansicht braucht Lade-, Leer- und Fehlerzustand; keine stillen Fehler. Texte auf Deutsch, Touch-Ziele mindestens 48 dp, Accessibility-Labels setzen.

## Backend (`backend/`)
- .NET 10 Minimal API, EF Core (SQLite lokal, Azure SQL in Produktion). Prüfen mit `dotnet test backend/DMZ.Community.slnx`.
- Autorisierung serverseitig; Nutzer-ID nur aus dem Token, Rolle und Status immer frisch aus der Datenbank. Versionskonflikte als 409.
- Neue Migration: `dotnet ef migrations add <Name> -o Data/Migrations` im Projekt `DMZ.Community.Api` (Azure-SQL-Modell).
