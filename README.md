# DMZ Gemeinde-App

App der DMZ-Gemeinde Berlin: Neuigkeiten, Gebetszeiten, Kalender und Spenden für alle, dazu Inhalte nur für aktive Mitglieder. Die Verwaltung veröffentlicht alles selbst; Mitglieder reichen nichts ein.

Diese README ist die einzige fachliche und technische Quelle (siehe `CLAUDE.md`).

## 1. Überblick

| Teil | Technik | Ordner |
| --- | --- | --- |
| App (Android, iOS) | Expo 54, React Native 0.81, TypeScript | `mobile/` |
| Backend | .NET 10 Minimal API, EF Core, Azure SQL (lokal SQLite) | `backend/` |
| Bilder | geplant: Azure Blob Storage (noch nicht gebaut) | |
| Hosting | geplant: Azure, Bicep, GitHub Actions mit OIDC (noch nicht gebaut) | |

Die App läuft ohne Server im **Demo-Modus** mit Beispieldaten (Abschnitt 7). Eine APK entsteht über den Workflow „Android APK“ (Abschnitt 11).

## 2. Funktionen und Rollen

| Rolle | Wer | Darf |
| --- | --- | --- |
| Gast | jeder, ohne Konto | öffentliche Beiträge, Termine, Gebetszeiten und Spendenaktionen sehen |
| Wartend | registriert, noch nicht freigeschaltet | wie Gast |
| Aktives Mitglied | von der Verwaltung freigeschaltet | zusätzlich Beiträge und Termine „nur aktive Mitglieder“ sehen und darauf reagieren |
| Admin | aktives Mitglied mit Admin-Rolle | alles verwalten (Abschnitt 6) |
| Gesperrt | von der Verwaltung gesperrt | wie Gast, Anmeldung nicht mehr möglich |

Tabs: **Start**, **Gebet**, **Kalender**, **Spenden**, **Profil**. Den früheren Tab „Kreise“ gibt es nicht mehr; Unterrichtskreise und Gemeindereise sind Termine und Beiträge mit der Sichtbarkeit „nur aktive Mitglieder“.

## 3. UX und Designsystem

Quelle ist die Design-Vorschau (Start, Gebet, Kalender, Spenden, Mehr/Profil, Verwaltung, jeweils hell und dunkel). Die App hat sechs Reiter: Start, Gebet, Lesen, Kalender, Spenden, Profil.

- Farben der DMZ-Webseite: Marineblau `#2F404C`, Schiefer `#566670`, Beige `#EFDDB3`, Rahmen `#E9E0CB`, Grund `#FAFBF9`, Text `#222C33`. Schrift Inter, Arabisch Amiri.
- **Logo:** das DMZ-Zeichen einfarbig weiß auf Marineblau (`mobile/assets/brand/`, Komponente `components/Logo.tsx`), ohne das rote Dreieck und das gelbe Quadrat. Im Kopfbereich als zentrales Wasserzeichen (Deckkraft 20 %, Höhe 270, in allen Kopfbereichen gleich), im Ladebildschirm mit Schriftzug, als App-Symbol auf Blau. Nutzerentscheidung (HG): schlicht und einfarbig, kein Beige-Hintergrund, keine Zusatzornamente.
- Hell und Dunkel folgen dem Handy; im Profil unter „Darstellung“ lässt sich das überschreiben (Wie das Handy, Hell, Dunkel). Alle Werte stehen in `mobile/src/theme/index.ts`; Screens benutzen nur diese Tokens.
- Start: Kopf mit Gruß und nächstem Gebet, Filter (Alle, Neuigkeiten, Veranstaltungen, Familie, Spenden, Trauer), Karten je Art: Veranstaltung mit Datumsfeld und Zusage, Hochzeit und Geburt mit Mabruk, Trauer mit Beileid, Spendenaktion mit Fortschritt.
- Gebet: kompakter Kopf wie auf Start (nächstes Gebet, Hijri-Datum, Ort), alle Zeiten des Tages.
- Lesen: Koran (arabisch, Suche, Sure lesen mit Link zur Übersetzung), Bittgebete aus dem Koran, Hadith-Quellen (Links), besondere Tage der nächsten 90 Tage mit empfohlenem Vers und optionalen Erinnerungen. Auf Start erscheint ein Hinweis, wenn heute oder morgen ein besonderer Tag ist.
- Kalender: Monatsraster mit Punkten (Marineblau öffentlich, Gold nur Mitglieder), Termine des gewählten Tages, Kategorie-Filter.
- Spenden: Formular „Jetzt spenden“ mit Betrag (10, 25, 50, 100 oder frei) und Zweck (Allgemein oder eine laufende Aktion); danach stehen Betrag, Empfänger, IBAN und Verwendungszweck (mit Aktionsname) zum Kopieren bereit, optional PayPal-Link mit Betrag. Darunter laufende Aktionen mit Fortschrittsbalken. In der App wird kein Geld bewegt.
- Profil: Anmelden oder Registrieren, Status, Benachrichtigungen, Darstellung, Verwaltung (nur Admins), Abmelden.
- Auswahlfelder immer als `Select` (ComboBox: kompaktes Feld, Liste von unten). Touch-Ziele mindestens 48 dp. Jede Ansicht hat Lade-, Leer- und Fehlerzustand. Jedes Bedienelement trägt einen deutschen Accessibility-Namen.
- Zeiten kommen als UTC und werden in Berliner Zeit angezeigt (`domain/time.ts`, eigene Umrechnung mit Sommerzeit).
- Bewusst nicht aus der Vorschau übernommen: Monatsplan als PDF, Zakat-Rechner, Spendenquittungen, Kurse, Ehrenamt, Bibliothek, Betragswahl und Bezahlbutton. Sie brauchen eigene Funktionen und sind für spätere Versionen vorgesehen.

## 4. Sichtbarkeit (Kernregel)

Jeder Beitrag und Termin hat die Sichtbarkeit `public` oder `members`. Das Backend entscheidet bei jeder Anfrage anhand des Kontos in der Datenbank:

- `public`: für alle.
- `members`: nur für Konten mit Status `active`. Gäste, Wartende und Gesperrte bekommen diese Einträge nie ausgeliefert (Feed, Kalender, Zählungen).

Freischaltung und Sperre wirken sofort, auch mit dem alten Token. Reaktionszahlen sind öffentlich. Reagieren (Zusagen, Mabruk, Beileid) geht ohne Anmeldung: aktive Mitglieder zählen mit ihrem Konto, Gäste und wartende Konten mit einer anonymen Geräte-ID (Header `X-Device-Id`, 16 bis 64 Zeichen, keine Rückschlüsse auf Personen), nur bei öffentlichen Beiträgen; bei Mitglieder-Beiträgen antwortet das Backend 404. Pro Beitrag und Konto beziehungsweise Gerät zählt eine Reaktion (Umschalter), und die Route ist auf 60 Aufrufe pro Minute und IP begrenzt. Die Geräte-ID lässt sich mit neuen IDs umgehen; das genügt für eine Gemeinde-Stimmung, nicht für Abstimmungen. Getestet in `backend/DMZ.Community.Api.Tests/VisibilityTests.cs`.

## 5. Anmeldung

Einfache eigene Konten mit E-Mail, Name und Passwort (mindestens 8 Zeichen, PBKDF2 über ASP.NET Core Identity). Das Token (JWT, 30 Tage) enthält nur die Nutzer-ID; Rolle und Status liest das Backend bei jeder Anfrage frisch aus der Datenbank. Anmelde- und Registrierversuche sind je IP begrenzt; unbekannte E-Mail und falsches Passwort geben dieselbe Antwort. Die Registrierung kann weder Rolle noch Status setzen: neue Konten sind immer `member` und `pending`.

Das erste Admin-Konto entsteht beim Start aus `Auth__BootstrapAdminEmail` und `Auth__BootstrapAdminPassword`, falls es noch keinen Admin gibt. Danach kann der Admin weitere Admins ernennen. Die Variablen nach dem ersten Start entfernen.

Kompromiss: Das ist bewusst schlicht und austauschbar. Langfristig soll ein zentraler Login für alle DMZ-Apps (Entra External ID) die eigenen Konten ersetzen; dafür bleibt die Rollen- und Statusprüfung im Backend, nur die Token-Ausstellung wechselt.

## 6. Verwaltung

Nur für Admins, in der App unter Profil, Verwaltung öffnen. Gedacht für jemanden, der Nachrichten aus WhatsApp übernimmt:

1. **Neu anlegen:** Beitrag, Termin, Familie (Hochzeit, Geburt), Trauer, Spendenaktion, Spende erfassen. Wichtigste Frage im Formular: „Wer darf das sehen?“ (Öffentlich oder Nur aktive Mitglieder). Optional „Nachricht aufs Handy senden“. **Spenden:** Die Verwaltung legt Aktionen mit Ziel an und erfasst eingegangene Spenden einzeln (Betrag, optional Notiz ohne Spendernamen). Stand und Spendenzahl berechnet das Backend; sie sind nicht frei editierbar, damit sie später aus echten Zahlen (Bankexport) gespeist werden können.
2. **Neue Mitglieder zur Freigabe:** Freischalten oder Ablehnen mit einem Tipp.
3. **Zuletzt veröffentlicht:** antippen zum Bearbeiten oder Löschen.
4. **Mitglieder:** Liste mit Freischalten, Sperren, Admin-Rolle. Das eigene Konto lässt sich nicht ändern; Admin kann nur ein aktives Mitglied werden.

Änderungen prüfen die Version des Eintrags; wurde er inzwischen geändert, antwortet das Backend mit 409 und die App bittet um Neuladen. Termine werden mit Datum (TT.MM.JJJJ) und Uhrzeit (HH:MM) in Berliner Zeit eingegeben.

## 7. Betriebsarten der App

`EXPO_PUBLIC_API_URL` wird beim Bauen fest eingesetzt (`mobile/src/data/config.ts`).

- **Ohne URL: Demo-Modus.** Beispieldaten im Speicher (`data/demoApi.ts`), dieselben Regeln wie das Backend, Schnellanmeldung für drei Demo-Konten, nichts bleibt erhalten. Für Vorführungen und die erste APK ohne Server.
- **Mit URL: verbunden.** Alle Daten und Entscheidungen kommen vom Backend (`data/httpApi.ts`). Die Sitzung liegt im Keychain/Keystore (`expo-secure-store`).

## 8. Push-Nachrichten

Die App registriert ein Expo-Push-Token (`POST /api/devices`), mit angemeldetem Konto dem Mitglied zugeordnet. Beim Veröffentlichen mit „Nachricht aufs Handy senden“ geht eine öffentliche Nachricht an alle Geräte, eine Mitglieder-Nachricht nur an Geräte aktiver Mitglieder (Expo-Push-API, `Services/Push.cs`). Voraussetzung in der App: `EXPO_PUBLIC_EAS_PROJECT_ID` und Server-Modus. Auf Android braucht Expo-Push zusätzlich Firebase-(FCM-)Zugangsdaten, die im Expo-Konto hinterlegt werden; ohne sie bleibt der Schalter in der App ohne Wirkung. Getestet mit einem Fake-Sender; ein echter Versand auf ein Gerät ist noch nicht geprüft.

## 9. Gebetszeiten

Berechnet im Backend (`Services/PrayerTimes.cs`, Verfahren von praytimes.org): Berlin, Muslim World League (Fadschr 18°, Ischa 17°), Asr mit einfachem Schatten, im Sommer winkelbasierte Regel für hohe Breiten. Hijri-Datum nach Umm al-Qura. Die Zeiten sind berechnet und können vom Gebetsplan der Gemeinde um Minuten abweichen; die App weist darauf hin. Ob die Gemeinde eine andere Methode (zum Beispiel Diyanet) nutzt, ist noch zu klären.

**Standort:** Im Profil wählt man den Berliner Bezirk (Mitte, Spandau, Neukölln …); die Zeiten werden für die Bezirksmitte berechnet (`GET /api/prayer-times?date&lat&lon`, nur Koordinaten im Raum Berlin erlaubt, sonst 400). Der Unterschied zwischen den Bezirken beträgt nur wenige Minuten. Im Demo-Modus sind die Zeiten fest hinterlegt und ignorieren den Standort. Orte und Qibla-Berechnung: `mobile/src/domain/places.ts`.

**Erinnerungen:** Im Reiter Gebet je Gebet (Fadschr, Zuhr, Asr, Maghrib, Ischa) oder für alle: Aus, Lautlos (nur Hinweis), Nur Vibration, Mit Ton, optional Adhan. Umgesetzt als lokale Benachrichtigungen (`data/prayerAlerts.ts`), die nächsten 5 Tage werden fest eingeplant und bei jedem App-Start und jeder Änderung neu berechnet; es ist kein Server nötig. Android nutzt je Modus einen eigenen Benachrichtigungskanal; iOS kennt nur Ton an oder aus. Einschränkung: Android kann Benachrichtigungen ohne Erlaubnis für exakte Alarme um einige Minuten verzögern; das ist nicht geprüft. Im Browser gibt es keine Erinnerungen.

**Adhan:** Die Option „Adhan“ erscheint nur, wenn beim Bauen die Datei `mobile/assets/sounds/adhan.mp3` vorhanden ist (`app.config.js`). Es liegt bewusst keine Aufnahme im Repository: Es braucht eine kurze, frei lizenzierte Aufnahme, deren Quelle und Lizenz hier vermerkt werden. Aktuell offen.

**Qibla:** Reiter Gebet, „Gebetsrichtung (Qibla)“: berechnete Richtung (Großkreis, in Berlin rund 137°) und ein Kompass mit Pfeil über den Magnetsensor (`expo-sensors`), mit etwa 5° Missweisung für Berlin korrigiert. Handy flach halten; der Sensor-Teil ist nicht auf einem echten Gerät geprüft.

## 10. API

| Methode und Pfad | Wer | Zweck |
| --- | --- | --- |
| `POST /api/auth/register`, `/login` | alle | Konto anlegen (wartend), anmelden |
| `GET /api/me` | angemeldet | eigenes Profil und Status |
| `GET /api/posts?take&before` | alle, gefiltert | Feed |
| `GET /api/events?from&to` | alle, gefiltert | Termine eines Zeitraums |
| `POST /api/posts/{id}/reaction` | alle (Gäste mit `X-Device-Id`) | Zusage, Mabruk, Beileid umschalten |
| `GET /api/campaigns` | alle | aktive Spendenaktionen |
| `GET /api/prayer-times?date&lat&lon` | alle | Gebetszeiten und Hijri-Datum (lat und lon optional, nur Raum Berlin) |
| `GET /api/special-days?from&to` | alle | besondere Tage (Fasten, Feste, Nächte) nach Umm al-Qura, mit Vers; Standard heute bis +60 Tage, höchstens 400 Tage |
| `GET /api/info` | alle | Bankverbindung und Kontakt (aus Konfiguration `Info`) |
| `POST /api/devices` | alle | Push-Token registrieren |
| `GET /api/admin/summary`, `/members`, `/posts`, `/campaigns` | Admin | Verwaltung |
| `POST/PUT/DELETE /api/admin/posts`, `/campaigns` | Admin | anlegen, ändern (mit `version`), löschen |
| `GET/POST/DELETE /api/admin/donations` | Admin | Einzelspenden erfassen; Stand und Zahl der Spenden einer Aktion werden daraus berechnet (`raisedCents`, `donorCount` in `GET /api/campaigns`) |
| `POST /api/admin/members/{id}/status`, `/role` | Admin | freischalten, sperren, Admin-Rolle |
| `GET /health` | alle | Lebenszeichen |

Enums sind in JSON klein geschrieben (`public`, `members`, `event`, `active`). Geld ist ganzzahlig in Cent.

## 11. Bauen, testen, APK

```bash
# Backend (benötigt .NET 10 SDK)
dotnet test backend/DMZ.Community.slnx
ASPNETCORE_ENVIRONMENT=Development dotnet run --project backend/DMZ.Community.Api --urls http://0.0.0.0:5000   # SQLite-Datei, Demo-Inhalte, Admin admin@example.org / Entwicklung-1234

# App
cd mobile && npm ci
npm run typecheck && npm test
npx expo start                       # Demo-Modus
EXPO_PUBLIC_API_URL=http://<Rechner>:5000 npx expo start   # mit lokalem Backend
```

**APK:** GitHub, Actions, „Android APK“, Run workflow. Optional eine Server-Adresse eintragen (leer = Demo-APK). Nach rund 15 Minuten liegt `dmz-community-*.apk` als Artefakt am Lauf. Mit dem Feld „release_tag“ (z. B. `v0.1.0-demo`) wird sie zusätzlich als Prerelease veröffentlicht; das ist der einfachste Download, auch direkt auf dem Handy (Releases-Seite des Repos). Die APK ist für den Test per Direktinstallation (Unbekannte Quellen erlauben) und mit einem Debug-Schlüssel signiert, noch nicht für den Play Store. 
**APK über Expo (ohne GitHub Actions):** Der Build läuft dann in der Expo-Cloud und braucht nur ein kostenloses Konto auf expo.dev.

```bash
npm install -g eas-cli
cd mobile && npm ci
eas login                      # Expo-Konto
eas init                       # legt das Projekt an und trägt die Projekt-ID in app.json ein; diese Änderung committen
npm run apk                    # = eas build --platform android --profile preview
```

Nach einigen Minuten zeigt EAS einen Download-Link und einen QR-Code für die APK. Für eine Server-APK vorher `EXPO_PUBLIC_API_URL` in `mobile/eas.json` (Profil `preview`, `env`) eintragen. Beim ersten Android-Build fragt EAS, ob es einen Signierschlüssel erzeugen soll; mit Ja bestätigen und den Schlüssel von Expo verwalten lassen. Das Profil `preview` baut eine APK, `production` ein App-Bundle für den Play Store.

## 12. Engineering Guidelines

- Pull Request gegen `main`, Workflow „Validate“ muss grün sein (Backend-Tests, App: Typecheck und Jest).
- Autorisierung und Sichtbarkeit nur im Backend; die App vertraut keinem Flag.
- Geld in Cent, Zeiten in UTC über die API, Anzeige in Berliner Zeit.
- Jede Ansicht: Laden, Leer, Fehler. Keine stillen Fehler. Texte Deutsch.
- Jede Verhaltensänderung mit Test; diese README mitpflegen.
- Keine Secrets im Repo. Signierschlüssel, Passwörter und Verbindungszeichenfolgen kommen aus Umgebungsvariablen oder GitHub-Secrets.

## 14. Koran, besondere Tage, Quellen und Lizenzen

- **Koran:** Nur der arabische Text (Uthmani) liegt in der App (`mobile/assets/data/quran-ar.json`, 114 Suren, 6236 Verse). Quelle: npm-Paket `quran-json` 3.1.2 (Risan Bagja Pradana) mit Text von quranenc.com; die mitgelieferte Lizenzdatei (`quran-LICENSE.txt`) nennt CC BY-SA 4.0, die `package.json` nennt CC BY 4.0. Wir halten uns an die strengere Angabe und nennen die Quelle in der App. Eine deutsche Übersetzung ist bewusst nicht enthalten (Urheberrecht); die App verlinkt auf quran.com.
- **Bittgebete:** nur solche, die im Koran stehen (Verweise auf Sure und Vers, Text aus dem Datensatz).
- **Hadith:** keine eigenen Texte; Links zu sunnah.com. Geprüfte Datensätze zum Einbetten stehen noch aus (Herkunft der gefundenen npm-Pakete nicht belegbar).
- **Besondere Tage:** `Services/SpecialDays.cs`, Umm al-Qura. Enthalten: Montag und Donnerstag, Freitag, weiße Tage, Ashura, Ramadan, letzte zehn Nächte, Eid al-Fitr, sechs Tage Schawwal, erste Dhul-Hijja-Tage, Arafa, Eid al-Adha, Tashriq. Strittige Nächte (zum Beispiel 15. Schaban) fehlen bewusst. Der Kalender kann je nach Mondsichtung um einen Tag abweichen.
- **Erinnerungen** an besondere Tage sind lokale Benachrichtigungen (`data/specialDayAlerts.ts`, Regeln in `domain/specialDays.ts`): Fastentage am Vorabend 19 Uhr, Feste und Nächte morgens 8 Uhr, höchstens 40 in den nächsten 45 Tagen.

- **Spendenformular:** Der Knopf „Online spenden“ auf dem Reiter Spenden öffnet das Formular der Webseite (https://www.dmzberlin.de/spende, Zahlung über FundraisingBox: SEPA, Karte, PayPal, Quittung) in einer WebView (`screens/DonationFormScreen.tsx`); der gewählte Betrag wird per `?amount=` vorbelegt. Es laden nur dmzberlin.de, FundraisingBox und PayPal in der App, alles andere öffnet im Browser. Ändert die Webseite das Formular, ändert es sich auch in der App. Die manuelle Erfassung (Verwaltung, „Spende erfassen“) bleibt für Überweisungen.

## 13. Offen

- **Datenschutzerklärung und Impressum** fehlen und sind vor einer Veröffentlichung im Play Store oder App Store nötig (Konten mit E-Mail und Namen, Push-Tokens).
- Azure-Hosting (Bicep, GitHub OIDC, Azure SQL, Blob Storage) ist geplant, aber nicht angelegt; es entstehen erst nach Freigabe Kosten.
- Zentraler Login für alle DMZ-Apps (Entra External ID) statt eigener Konten.
- Optional: Termine auf die WordPress-Webseite spiegeln (REST-API, Schalter je Termin).
- Bilder zu Beiträgen, Kurse und Ehrenamt. 
- Koran: deutsche Übersetzung, Hadith-Datensätze und Adhan-Aufnahme brauchen eine geprüfte Lizenz.
- Adhan-Aufnahme (frei lizenziert) fehlt; Erinnerungen und Qibla-Kompass sind nicht auf einem echten Handy geprüft.
- Passwort vergessen und E-Mail-Bestätigung fehlen; Admins können Konten nur sperren oder freischalten.
- iOS-Build und Store-Veröffentlichung nicht geprüft.
