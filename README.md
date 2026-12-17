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
| Aktives Mitglied | von der Verwaltung freigeschaltet | zusätzlich Beiträge, Termine und Umfragen „nur aktive Mitglieder“ sehen und darauf reagieren; an Umfragen teilnehmen (Abschnitt 18); bei Gemeinde-Challenges den eigenen Teil eintragen (Abschnitt 19) |
| Redaktion | aktives Mitglied mit Rolle Redaktion | Beiträge (auch als Entwurf), Termine, Spendenaktionen, Umfragen und Gemeinde-Challenges (auch als Entwurf) anlegen, ändern, Ergebnisse sehen |
| Kasse | aktives Mitglied mit Rolle Kasse | (Rolle vorgesehen für Spendenstand; in der App noch ohne Funktion) |
| Admin | aktives Mitglied mit Admin-Rolle | alles verwalten (Abschnitt 6), auch Mitglieder, Rollen, Fehlerprotokoll |
| Gesperrt | von der Verwaltung gesperrt | wie Gast, Anmeldung nicht mehr möglich |

Tabs: **Start**, **Gebet**, **Kalender**, **Spenden**, **Profil**. Den früheren Tab „Kreise“ gibt es nicht mehr; Unterrichtskreise und Gemeindereise sind Termine und Beiträge mit der Sichtbarkeit „nur aktive Mitglieder“.

## 3. UX und Designsystem

Quelle ist die Design-Vorschau (Start, Gebet, Kalender, Spenden, Mehr/Profil, Verwaltung, jeweils hell und dunkel). Die App hat sechs Reiter: Start, Gebet, Lesen, Kalender, Spenden, Profil.

- Farben der DMZ-Webseite: Marineblau `#2F404C`, Schiefer `#566670`, Beige `#EFDDB3`, Rahmen `#E9E0CB`, Grund `#FAFBF9`, Text `#222C33`. Schrift Inter, Arabisch Amiri.
- **Logo:** das DMZ-Zeichen einfarbig weiß auf Marineblau (`mobile/assets/brand/`, Komponente `components/Logo.tsx`), ohne das rote Dreieck und das gelbe Quadrat. Im Kopfbereich als seitliches Wasserzeichen (rechts, Deckkraft 15 %, Höhe 250, in allen Kopfbereichen gleich), im Ladebildschirm mit Schriftzug, als App-Symbol auf Blau. Nutzerentscheidung (HG): schlicht und einfarbig, kein Beige-Hintergrund, keine Zusatzornamente.
- Hell und Dunkel folgen dem Handy; im Profil unter „Darstellung“ lässt sich das überschreiben (Wie das Handy, Hell, Dunkel). Alle Werte stehen in `mobile/src/theme/index.ts`; Screens benutzen nur diese Tokens.
- Start: Kopf mit Gruß und nächstem Gebet, Filter (Alle, Neuigkeiten, Veranstaltungen, Familie, Challenges, Umfragen, Spenden, Trauer), unter dem besonderen Tag die Karte „Bittgebet des Tages“ (nur bei „Alle“), Karten je Art: Veranstaltung mit Datumsfeld und Zusage, Hochzeit und Geburt mit Mabruk, Trauer mit Beileid, Spendenaktion mit Fortschritt, Umfrage mit Abstimmen und Ergebnis (Abschnitt 18), Gemeinde-Challenge mit Balken, Prozent und Resttagen (laufende stehen oben, Abschnitt 19).
- Gebet: kompakter Kopf wie auf Start (nächstes Gebet, Hijri-Datum, Ort), alle Zeiten des Tages mit Glocken-Symbol je Gebet: jedes Tippen schaltet weiter, Ton, Vibration, lautlos, aus (Adhan nur, wenn die Aufnahme enthalten ist). Keine weiteren Einstellungen. Der Qibla-Kompass wurde auf Wunsch entfernt, Hadithe ebenfalls.
- Lesen: Koran (arabisch, Suche, Sure lesen mit Link zur Übersetzung), Bittgebete aus dem Koran, keine Liste der besonderen Tage (Wunsch: nur zeigen, wenn der Tag da ist). Besondere Tage erscheinen als Karte auf Start und im Kalender; die Erinnerungen schaltet man unter Profil › Benachrichtigungen › Besondere Tage.
- Kalender: Monatsraster mit Punkten (Marineblau öffentlich, Gold nur Mitglieder), Termine des gewählten Tages, Kategorie-Filter.
- Spenden: Formular „Jetzt spenden“ mit Betrag (10, 25, 50, 100 oder frei) und Zweck (Allgemein oder eine laufende Aktion); danach stehen Betrag, Empfänger, IBAN und Verwendungszweck (mit Aktionsname) zum Kopieren bereit, optional PayPal-Link mit Betrag. Darunter laufende Aktionen mit Fortschrittsbalken. In der App wird kein Geld bewegt.
- Profil: Anmelden oder Registrieren, Status, Benachrichtigungen, Widgets und Beispiel-Mitteilung (Abschnitt 15), Darstellung, Verwaltung (nur Admins), Abmelden.
- Widgets (Homescreen, Android): wie die Vorschau „Widgets“, siehe Abschnitt 15.
- Auswahlfelder immer als `Select` (ComboBox: kompaktes Feld, Liste von unten). Touch-Ziele mindestens 48 dp. Jede Ansicht hat Lade-, Leer- und Fehlerzustand. Jedes Bedienelement trägt einen deutschen Accessibility-Namen.
- **Texte nicht abschneiden:** keine festen Höhen für Text, `numberOfLines` nur, wo eine Vorschau gewollt ist (dann mindestens zwei Zeilen, außer Kopfzeilen und Tab-Leiste: dort eine Zeile, die Tab-Beschriftung verkleinert sich bis 75 %). Zusammengesetzte Sätze („12.450 € von 20.000 €“, „37 Spender“, „200 Verse · medinensisch · Seite 50“) immer als ganzer Satz mit `tr()` übersetzen, nie aus deutschen Bruchstücken zusammensetzen. Platzhalter kurz halten („z. B. Yasin oder 36“), weil einzeilige Felder sie sonst abschneiden. Geprüft wird im Web-Export mit 130 % Schrift in Deutsch, Türkisch und Arabisch (Durchgang 17.12.2026 nach Rückmeldung HG zu v1.3.0).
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

Für Admin, Redaktion und Kasse (je nach Rolle sichtbar), in der App unter Profil, Verwaltung öffnen. Gedacht für jemanden, der Nachrichten aus WhatsApp übernimmt:

1. **Neu anlegen:** Beitrag, Termin, Familie (Hochzeit, Geburt), Trauer, Spendenaktion, Umfrage (Abschnitt 18), Challenge (Abschnitt 19). Wichtigste Frage im Formular: „Wer darf das sehen?“ (Öffentlich oder Nur aktive Mitglieder). Optional „Nachricht aufs Handy senden“. **Spenden:** Die Redaktion legt Aktionen mit Ziel an und pflegt den Stand direkt im Formular der Aktion: „Bisher gesammelt“ und optional „Anzahl Spenden“ (zum Beispiel aus FundraisingBox oder vom Kontoauszug übernommen). Die App zeigt dazu das Datum der letzten Aktualisierung.
2. **Neue Mitglieder zur Freigabe:** Freischalten oder Ablehnen mit einem Tipp.
3. **Entwürfe** (nur wenn es welche gibt): antippen öffnet das Formular zum Weiterschreiben, Veröffentlichen oder Löschen.
4. **Zuletzt veröffentlicht:** antippen zum Bearbeiten oder Löschen. Darunter **Umfragen** mit Stand („Läuft bis …“, Zahl der Stimmen); antippen öffnet Ergebnis und Formular. Dann **Challenges** mit Stand (auch Entwürfe); antippen öffnet das Formular mit dem aktuellen Stand oben.
5. **Mitglieder:** Liste mit Freischalten, Sperren und Rolle (Mitglied, Redaktion, Kasse, Admin). Wartende und gesperrte Nutzer sind „normale Nutzer“ ohne Rolle; eine Rolle gibt es erst für aktive Mitglieder.
6. **Fehlerprotokoll (nur Admin):** Fehler der App (Darstellung, Abstürze, ohne persönliche Daten) und unbehandelte Fehler des Servers, neueste zuerst, mit Details und Leeren.

**Detailseiten und Inhalte:** Ein Tipp auf einen Beitrag oder eine Spendenaktion öffnet die Detailseite mit ausführlichem Text (Markdown: Überschrift `##`, fett `**`, Liste `-`, Zitat `>`, Link, Bild `![](dmzimg:ID)`), Titelbild, Links (Buch, Gelehrter …) und YouTube-Video (Vorschaubild von `i.ytimg.com` mit Play-Knopf, Antippen öffnet die YouTube-App; ohne Internet eine dunkle Fläche mit Knopf). Veranstaltungen zeigen oben Tag, Uhrzeit und Ort als eigene Karte, Spendenaktionen Fortschritt, Restbetrag, Laufzeit, „Stand vom“ und zweimal „Jetzt spenden“. Auf der Startseite zeigen Karten mit Titelbild das Bild, dazu Hinweise „▶ Video“, „n Links“ und „Mehr lesen ›“, wenn die Detailseite mehr bietet. Bilder lädt die Redaktion aus der Galerie hoch (JPEG, PNG, WebP, GIF, bis 3 MB). Den früheren Knopf „Erneut anzeigen“/„Nach oben holen“ auf der Detailseite gibt es auf Wunsch (HG) nicht mehr; die Schnittstelle `republish` bleibt ungenutzt im Backend. Der Spendenstand wird im Formular der Aktion eingetragen („Bisher gesammelt“, optional „Anzahl Spenden“); ohne Angabe beim Ändern bleibt er unverändert. Die Erfassung von Einzelspenden wurde aus der Oberfläche entfernt; die Schnittstelle bleibt für einen späteren Bank- oder FundraisingBox-Import, erfasste Einzelspenden kommen zum eingetragenen Stand hinzu. **Regelmäßig automatisch nach oben holen:** je Eintrag jede Woche, alle 2, 3, 4 Wochen oder täglich ab einem Datum, mit Uhrzeit (Beispiel: Freitagabend-Erinnerung). Spendenaktionen stehen auf der Startseite nach ihrem Veröffentlichungsdatum zwischen den Beiträgen. Das eigene Konto lässt sich nicht ändern; Admin kann nur ein aktives Mitglied werden.

**Formulare auf dem Handy (Beitrag, Termin, Familie, Trauer, Spendenaktion):** Das Formular ist in nummerierte Abschnitte geteilt. Offen sind nur „Worum geht es?“ (Art, Titel, Kurztext, Kategorie, „Wer darf das sehen?“) und bei Terminen „Wann und wo?“; „Bild, Links, Video“, „Ausführlicher Text“ und „Erinnerung und Wiederholung“ (bei Aktionen „Spendenstand“ und „Laufzeit und Wiederholung“) sind eingeklappt und zeigen im Kopf eine Kurzfassung („Bild · 2 Links · Video“). Beim Bearbeiten einer Aktion ist „Spendenstand“ offen. Unten steht fest eine Leiste mit „Vorschau“ (Karte wie auf der Startseite und Text der Detailseite), „Entwurf“ (bei neuen Einträgen und Entwürfen) und „Veröffentlichen“/„Speichern“; Fehlermeldungen erscheinen direkt darüber. **Entwürfe:** „Entwurf“ speichert den Beitrag (jede Art, auch Termine) nur für die Verwaltung: er erscheint nicht im Feed, nicht im Kalender, nicht in der Detailansicht, wird nicht automatisch wiederholt und schickt keine Nachricht. Unter Verwaltung › Entwürfe weiterschreiben; „Veröffentlichen“ macht ihn sichtbar, setzt das Veröffentlichungsdatum auf jetzt (er steht also oben) und schickt, wenn eingeschaltet, die Nachricht aufs Handy. Ein veröffentlichter Beitrag wird nicht wieder zum Entwurf. Bei offener Tastatur verschwindet die Leiste und der Inhalt rückt über die Tastatur. Datum und Uhrzeit gehen mit Ziffern („19122026“ → 19.12.2026, „1930“ → 19:30) oder per Schnellwahl (Heute, Morgen, Freitag, Samstag, Sonntag; Beginn 18, 19, 20 Uhr; Orte der letzten Termine; bei Aktionen Ziel 1.000 bis 50.000 € und Laufzeit Monatsende, in 3 Monaten, Jahresende). Die Schnellwahl füllt nur das Feld, es bleibt frei bearbeitbar. Links und YouTube kommen über ein gemeinsames Feld „Link oder YouTube-Video einfügen“ oder „Kopierten Link einfügen“ aus der Zwischenablage; YouTube wird als Video erkannt, alles andere als Link mit dem Seitennamen als Beschriftung, „https://“ wird ergänzt. Die Knöpfe beim ausführlichen Text setzen an der Cursorstelle ein und umschließen markierten Text. Wer ungespeicherte Eingaben mit „Zurück“ (auch Android-Zurück) verlassen will, wird gefragt. Logik in `domain/editorForm.ts`, Bausteine in `components/EditorKit.tsx`.

Änderungen prüfen die Version des Eintrags; wurde er inzwischen geändert, antwortet das Backend mit 409 und die App bittet um Neuladen. Termine werden mit Datum (TT.MM.JJJJ) und Uhrzeit (HH:MM) in Berliner Zeit eingegeben.

Rollen: Mitglied, Admin, Redaktion (Beiträge und Aktionen), Kasse (Spenden). Nur aktive Mitglieder können eine Rolle bekommen. Ein Hintergrunddienst (`Repeat:Enabled`, alle `Repeat:Seconds`, Standard 300) zeigt Einträge mit Wiederholung automatisch erneut an; vergangene Termine und beendete Aktionen werden übersprungen.

## 7. Betriebsarten der App

`EXPO_PUBLIC_API_URL` wird beim Bauen fest eingesetzt (`mobile/src/data/config.ts`).

- **Ohne URL: Demo-Modus.** Beispieldaten im Speicher (`data/demoApi.ts`), dieselben Regeln wie das Backend, Schnellanmeldung für drei Demo-Konten, nichts bleibt erhalten. Für Vorführungen und die erste APK ohne Server.
- **Mit URL: verbunden.** Alle Daten und Entscheidungen kommen vom Backend (`data/httpApi.ts`). Die Sitzung liegt im Keychain/Keystore (`expo-secure-store`).

## 8. Push-Nachrichten

Die App registriert ein Expo-Push-Token (`POST /api/devices`), mit angemeldetem Konto dem Mitglied zugeordnet. Beim Veröffentlichen mit „Nachricht aufs Handy senden“ geht eine öffentliche Nachricht an alle Geräte, eine Mitglieder-Nachricht nur an Geräte aktiver Mitglieder (Expo-Push-API, `Services/Push.cs`). Voraussetzung in der App: `EXPO_PUBLIC_EAS_PROJECT_ID` und Server-Modus. Auf Android braucht Expo-Push zusätzlich Firebase-(FCM-)Zugangsdaten, die im Expo-Konto hinterlegt werden; ohne sie bleibt der Schalter in der App ohne Wirkung. Jede Nachricht trägt `data` mit `postId` und `kind`; Gemeinde-Challenges `kind: "challenge"` (Antippen öffnet die Detailseite, Abschnitt 19); Familiennachrichten (Hochzeit, Geburt) zusätzlich `categoryId: "family"` für die Schnellaktion „Mabruk senden“ (Abschnitt 15, `PushLink`/`PushPayload` in `Services/Push.cs`). Getestet mit einem Fake-Sender; ein echter Versand auf ein Gerät ist noch nicht geprüft.

## 9. Gebetszeiten

Berechnet auf dem Handy mit dem etablierten Paket `adhan` (Batoul Apps, MIT; `mobile/src/domain/prayerCalc.ts`): Methode der Muslimischen Weltliga, für hohe Breiten die empfohlene Regel des Pakets, Asr mit einfachem Schatten. Hijri-Datum aus `@umalqura/core` (Umm al-Qura, Jahre 1318 bis 1500). Kein Server nötig, es geht offline und für jeden Ort. Kleine Abweichungen zum Gebetsplan der Gemeinde sind möglich; maßgeblich ist der Aushang.

**Standort:** Reiter Gebet (Ortszeile im Kopf) oder Profil › Standort (`screens/LocationScreen.tsx`): „Aktuellen Standort verwenden“ (expo-location, ungefährer Standort, nur bei Nutzung), Ortssuche (Geokodierung des Handys) oder ein Berliner Bezirk. Gebetszeiten, Erinnerungen und besondere Tage richten sich danach. Der Standort bleibt auf dem Handy (Einstellung `location`), Uhrzeiten folgen der Zeitzone des Handys. Alter Stand mit Bezirk wird beim Start übernommen.

**Erinnerungen:** Im Reiter Gebet je Gebet (Fadschr, Zuhr, Asr, Maghrib, Ischa) oder für alle: Aus, Lautlos (nur Hinweis), Nur Vibration, Mit Ton, optional Adhan. Umgesetzt als lokale Benachrichtigungen (`data/prayerAlerts.ts`), die nächsten 5 Tage werden fest eingeplant und bei jedem App-Start und jeder Änderung neu berechnet; es ist kein Server nötig. Android nutzt je Modus einen eigenen Benachrichtigungskanal; iOS kennt nur Ton an oder aus. Einschränkung: Android kann Benachrichtigungen ohne Erlaubnis für exakte Alarme um einige Minuten verzögern; das ist nicht geprüft. Im Browser gibt es keine Erinnerungen.

**Adhan:** Die Option „Adhan“ erscheint nur, wenn beim Bauen die Datei `mobile/assets/sounds/adhan.mp3` vorhanden ist (`app.config.js`). Es liegt bewusst keine Aufnahme im Repository: Es braucht eine kurze, frei lizenzierte Aufnahme, deren Quelle und Lizenz hier vermerkt werden. Aktuell offen.


## 10. API

| Methode und Pfad | Wer | Zweck |
| --- | --- | --- |
| `POST /api/auth/register`, `/login` | alle | Konto anlegen (wartend), anmelden |
| `GET /api/me` | angemeldet | eigenes Profil und Status |
| `GET /api/posts?take&before` | alle, gefiltert | Feed |
| `GET /api/events?from&to` | alle, gefiltert | Termine eines Zeitraums |
| `POST /api/posts/{id}/reaction` | alle (Gäste mit `X-Device-Id`) | Zusage, Mabruk, Beileid umschalten |
| `GET /api/campaigns` | alle | aktive Spendenaktionen |
| `GET /api/info` | alle | Bankverbindung und Kontakt (aus Konfiguration `Info`) |
| `POST /api/devices` | alle | Push-Token registrieren |
| `GET /api/admin/summary`, `/members`, `/posts`, `/campaigns` | Admin | Verwaltung |
| `POST/PUT/DELETE /api/admin/posts`, `/campaigns` | Redaktion/Admin | anlegen, ändern (mit `version`), löschen; Beiträge mit `draft: true` als Entwurf, `draft: false` bei einem Entwurf veröffentlicht ihn (neues Datum, `notify` gilt dann); mit `rich`: Langtext (Markdown, max. 8000 Zeichen), Titelbild, bis 8 Links, YouTube, Wiederholung (alle 1–90 Tage); Aktionen zusätzlich `raisedCents` („Bisher gesammelt“, 0 bis 1 Mrd. €) und `donorCount` („Anzahl Spenden“, 0 bis 10 Mio.), beide optional: beim Anlegen fehlend = 0, beim Ändern fehlend = unverändert |
| `GET /api/posts/{id}`, `/api/campaigns/{id}` | je nach Sichtbarkeit | Detailansicht |
| `POST /api/admin/posts/{id}/republish`, `/campaigns/{id}/republish` | Redaktion/Admin | neues Veröffentlichungsdatum, optional erneut Push; in der App nicht mehr angeboten (nur noch für die automatische Wiederholung) |
| `POST /api/admin/images`, `GET /api/images/{id}` | Redaktion/Admin, Lesen siehe Sichtbarkeit | Bild hochladen (JPEG/PNG/WebP/GIF, max. 3 MB, Format an den Bytes geprüft) |
| `POST /api/client-errors` | anonym, 20/min | Fehler der App melden |
| `GET/DELETE /api/admin/errors` | Admin | Fehlerprotokoll (letzte 500; Serverfehler werden automatisch eingetragen) |
| `GET/POST/DELETE /api/admin/donations` | Kasse/Admin | Einzelspenden, nur noch als Schnittstelle für einen späteren Import (keine Oberfläche). In `GET /api/campaigns` gilt: `raisedCents` = eingetragener Stand + Summe der Einzelspenden, `donorCount` = eingetragene Anzahl + Zahl der Einzelspenden, `raisedUpdatedAt` = letzte Änderung des Stands oder letzte Einzelspende (sonst `null`) |
| `POST /api/admin/members/{id}/status`, `/role` | Admin | freischalten, sperren, Admin-Rolle |
| `GET /api/polls`, `/api/polls/{id}` | alle, gefiltert | Umfragen (Sichtbarkeit wie Beiträge); Stimmen nur, wenn der Betrachter das Ergebnis sehen darf (Abschnitt 18) |
| `PUT /api/polls/{id}/vote` | aktive Mitglieder | `{ optionIds }` abstimmen oder Stimme ändern, leere Liste nimmt sie zurück; Gäste und Wartende 403, beendete Umfrage 409; 60/min |
| `GET/POST/PUT/DELETE /api/admin/polls` | Redaktion/Admin | Umfragen mit Ergebnis; anlegen (optional Nachricht), ändern (mit `version`), löschen |
| `GET /api/challenges`, `/api/challenges/{id}` | alle, gefiltert | Gemeinde-Challenges (Sichtbarkeit wie Beiträge, keine Entwürfe): `total`, `participants`, `state` (`upcoming`, `running`, `ended`); `mine`, `myLast` nur zum eigenen Konto (Abschnitt 19) |
| `POST /api/challenges/{id}/entries`, `PUT/DELETE /api/challenges/{id}/entries/{entryId}` | aktive Mitglieder | `{ amount }` (1 bis 10.000) eintragen, eigenen Eintrag ändern oder zurücknehmen; Gäste und Wartende 403, fremder Eintrag 404, nicht laufende Challenge 409; 60/min |
| `GET/POST/PUT/DELETE /api/admin/challenges` | Redaktion/Admin | anlegen (`draft`, `notify`), ändern (mit `version`; `draft: false` veröffentlicht einen Entwurf mit neuem Datum), löschen samt Einträgen |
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

- Pull Request gegen `main`, Workflow „Validate“ muss grün sein. Er prüft:
  - **Backend:** Build ohne Warnungen (`-warnaserror`), Tests mit Zeilen-Coverage mindestens 85 % (ohne EF-Migrationen, `backend/coverage.runsettings`), vergessene Migrationen (`dotnet ef migrations has-pending-model-changes`), NuGet-Pakete mit bekannten Schwachstellen (bricht ab). Ein transitives Paket mit Schwachstelle wird mit einer direkten Referenz auf die behobene Fassung angehoben (z. B. `Microsoft.Bcl.Cryptography` in der csproj).
  - **App:** Typecheck, ESLint ohne Warnungen (`npm run lint`, `eslint-config-expo` mit React-Hooks-Regeln), Jest mit Coverage-Untergrenzen für `src/domain`, `HttpApi` und `DemoApi` (`jest.config.js`), `npm audit` nur als Hinweis (Funde betreffen derzeit Werkzeuge des Expo-CLI, nicht das App-Bündel).
  - **Vertrag App ↔ Backend:** `apiRoutes.test.ts` zeichnet jede Route auf, die die `HttpApi` aufruft, und vergleicht sie mit `mobile/src/__tests__/api-routes.json`; `ApiRouteContractTests.cs` prüft, dass das Backend jede dieser Routen mit derselben Methode hat. Neue Route in der App: `UPDATE_API_ROUTES=1 npx jest apiRoutes` und die Datei mit committen.
- **Konflikte:** `Version` ist bei Beitrag, Aktion, Umfrage und Challenge ein EF-Konflikt-Token. Die Prüfung `r.Version != x.Version` fängt veraltete Formulare ab; zwei gleichzeitige Speicherungen derselben Fassung fängt die Datenbank ab (`DbUpdateConcurrencyException` → 409 im `ErrorLogHandler`).
- **Fehlerbehandlung im Backend:** `ErrorLogHandler` antwortet bei Konflikten mit 409, bei fehlerhaften Anfragen mit 400 und protokolliert von der App abgebrochene Anfragen nicht; nur echte Serverfehler kommen ins Fehlerprotokoll. Eingaben werden vollständig geprüft (auch Enum-Werte und Längen aller Textfelder), damit nie ein Datenbankfehler als 500 beim Aufrufer ankommt. Zeiten aus der App werden beim Speichern nach UTC umgerechnet.
- **Anfragen der App** brechen nach 20 s ab (Bild-Upload 60 s) und melden „Der Server antwortet nicht“; ohne Netz „Keine Verbindung“ (`data/httpApi.ts`, getestet in `httpApi.test.ts`).
- **Anmeldung:** Auch für eine unbekannte E-Mail wird ein Passwort-Hash geprüft, damit die Antwortzeit nicht verrät, ob eine Adresse registriert ist; veraltete Hashes werden beim Anmelden erneuert. `/health` prüft die Datenbankverbindung.
- Autorisierung und Sichtbarkeit nur im Backend; die App vertraut keinem Flag.
- Geld in Cent, Zeiten in UTC über die API, Anzeige in Berliner Zeit.
- Jede Ansicht: Laden, Leer, Fehler. Keine stillen Fehler. Texte Deutsch.
- Jede Verhaltensänderung mit Test; diese README mitpflegen.
- Keine Secrets im Repo. Signierschlüssel, Passwörter und Verbindungszeichenfolgen kommen aus Umgebungsvariablen oder GitHub-Secrets.

## 14. Koran, besondere Tage, Quellen und Lizenzen

- **Koran (Mushaf-Ansicht):** Reiter Lesen › Koran öffnet den Koran wie ein aufgeschlagenes Buch (`screens/MushafScreen.tsx`): 604 Seiten nach Medina-Einteilung (`assets/data/quran-pages.json`, `domain/quranPages.ts`), Blättern von rechts nach links. Kopfzeile wie im Druck: Juz links, Sure in der Mitte, Seitenzahl rechts, daneben „Aa“. Drei Ansichten: **Seite** (Standard) zeigt die ganze Seite mit ihren 15 Zeilen bildschirmfüllend, gesetzt wie ein gedrucktes Blatt (Wahl HG nach Vorschau, 16.12.2026): helles Papier mit Doppelrahmen, im dunklen Modus das Navy der App mit Goldrahmen (Farben `paper*` in `src/theme`), oben in der Seite Sure und Juz, unten die Seitenzahl, Schrift um 8 % verschmälert und dafür größer. Volle Zeilen werden wie im Druck durch gedehnte Verbindungen zwischen Buchstaben gefüllt (Kaschida U+0640, `domain/kashida.ts`): der Wortabstand wächst höchstens um 0,13 em, den Rest füllen bis zu drei Dehnungen je Wort, längere Wörter zuerst, nie in Lafzatullah, nie nach nicht verbindenden Buchstaben oder in Lam-Alif (Test über alle Wörter des Korans). Die Leisten verschwinden beim Blättern; **Antippen der Seite (auch eines Wortes) blendet sie ein und aus**. Sie liegen nie über der Seite: die Seite bekommt den Platz zwischen den Leisten und wird dafür etwas kleiner gesetzt, so dass keine Zeile verdeckt ist (Rückmeldung HG zu v1.3.0, 17.12.2026); mit Screenreader bleiben sie sichtbar; alle Seiten ab Seite 3 nutzen **dieselbe Schriftgröße** (15 Zeilen füllen die Höhe, 90 % aller Zeilen passen in die Breite, `baseWidthEm`); nur die übrigen, etwas breiteren Zeilen werden einzeln verkleinert (höchstens rund 20 %, Breite je Zeile aus `quran-line-widths.json`). Vorher hatte jede Seite ihre eigene Größe, was beim Blättern zwischen Suren und Juz unruhig wirkte. Seite 1 und 2 bleiben größer und mittig wie im Druck; **Lafzatullah** („Allah“, auch „billah“, „lillah“, „Allahumma“; `isLafzAllah` in `domain/quran.ts`) ist rot wie in türkischen Drucken (Schalter in „Aa“, Standard an); volle Zeilen im Blocksatz, kurze mittig, Versende als goldener Kreis mit Nummer, Surenkopf mit Zierrahmen (SVG) und eigener Bismillah-Zeile. **Fließtext** (große Schrift nach Einstellung, Zeilenumbruch) und **Übersetzung** (Vers für Vers). Untere Leiste wie in der Referenz-App „Kur'an-ı Kerîm“: Lesezeichen, Übersetzung an/aus, Abspielen, Springen (Sure, Juz oder Seite), Seite/Fließtext. **Langes Drücken** auf ein Wort oder Versende zeigt die Übersetzung des Verses und „Ab diesem Vers anhören“ (vorher reichte Antippen, dann ließen sich die Leisten kaum einblenden); ein Hinweis unter der Kopfzeile erklärt das, bis man ihn schließt oder zum ersten Mal lange drückt (`verseHint` in `dmz.quran`). Mit Screenreader bietet das Versende dafür eine eigene Aktion. In Fließtext und Übersetzung öffnet weiterhin schon Antippen den Vers (dort gibt es nichts ein- oder auszublenden). **Mitlaufende Wortmarkierung** beim Abspielen (wie bei den Bittgebeten): der laufende Vers ist hinterlegt, das gerade gesprochene Wort hervorgehoben, in allen drei Ansichten. Die Zeitmarken liefert Quran.com mit der Seitenaufnahme (`recitations/{id}/by_page/{Seite}?fields=segments`, `data/quranApi.ts` `pageAudio`); `data/recitation.ts` gibt das Wort aus (`word`, über `wordAt`). Wortnummern je Vers prüft `quranLines.test.ts` für alle 6236 Verse. Im Browser (Web-Export, Chromium, Seite 50, Afasy) gemessen: die Markierung wandert Wort für Wort mit, auch in Fließtext und Übersetzung. Dabei fiel auf, dass beim Versübergang ein Vers übersprungen werden konnte (das Ende des vorigen Verses wurde nach dem Wechsel noch einmal gemeldet); jetzt gilt eine Sperre von 0,5 s nach jedem Versstart. Der Text nutzt für das offene Tanwin die KFGQPC-Zeichen U+0657/U+065E/U+0656; `domain/quran.ts` stellt sie beim Laden auf U+08F0–U+08F2 um (Amiri Quran hat U+065E nicht).
- **Mushaf-Zeilen:** Die Zeileneinteilung des 15-zeiligen Medina-Drucks (King Fahd 1405 H, QCF V1, Mushaf-ID 2) liegt in `assets/data/quran-lines.json`, die Breite jeder Zeile je Schrift in em in `assets/data/quran-line-widths.json`; gelesen über `domain/quranLines.ts` (`pageLines`, `lineWidthEm`, `baseWidthEm`, `pageWidthEm`, `lineCount`). In den V1-Daten begannen 566 Zeilen mit der Versnummer des vorigen Verses; `scripts/build-quran-line-widths.mjs` setzt diese Nummer ans Ende der vorigen Zeile (wie in den gewohnten Drucken, auch im türkischen Mushaf), Wortverteilung und Seitengrenzen bleiben gleich. Quelle ist die Quran.com-Schnittstelle v4 (`verses/by_page/{Seite}`, Wortfelder `line_v1`/`v1_page`, entspricht `line_number`; der Parameter `mushaf` wird von der öffentlichen Schnittstelle derzeit ignoriert). Von dort kommt nur die Zuordnung Wort → Zeile; die Wörter selbst stammen aus unserem gebündelten Text (`quran-ar.json`). Neun Verse sind dort anders getrennt bzw. zusammengeschrieben (z. B. 8:6 „بَعْدَ مَا“, 36:22 „وَمَالِيَ“); das Skript gleicht sie automatisch ab. Surenkopf und Bismillah füllen die freien Zeilen vor Vers 1 (bei 21 Suren steht der Kopf als letzte Zeile der Vorseite, wie im Druck); jede Seite außer 1 und 2 hat 15 Zeilen. Neu erzeugen im Ordner `mobile/`: `npm i --prefix /tmp/claude-0/fk fontkit` (nur zum Messen, nicht im Projekt) und `node scripts/build-quran-lines.mjs`, danach `node scripts/build-quran-line-widths.mjs`; Rohantworten werden unter `/tmp/claude-0/qlines-cache` zwischengespeichert, das Skript prüft alle 6236 Verse, die Seitengrenzen gegen `quran-pages.json` und die 15 Zeilen je Seite. Der Test `quranLines.test.ts` prüft alle 604 Seiten: 15 Zeilen, jedes Wort jedes Verses genau einmal in Reihenfolge mit genau einer Versnummer, keine Zeile beginnt mit einer Versnummer, Surenkopf und Bismillah vollständig, gemeinsame Schriftgröße passt.
- **Türkischer Mushaf (Hafız Osman, Diyanet) – Lizenzlage:** Die Referenz-App „Kur'an-ı Kerîm“ zeigt Seitenbilder des türkischen Drucks in Hafız-Osman-Schrift (andere Zeilenumbrüche, Seitenzählung um eins versetzt, z. B. al-Hidschr Seite 261 statt 262). Eine frei lizenzierte Schrift in diesem Stil und frei lizenzierte Zeilendaten dieses Drucks haben wir nicht gefunden (Stand 16.12.2026): Die bekannten Schriften (KFGQPC, Shaikh Hamdullah Mushaf, „Elif“ der Diyanet) und eine öffentliche Zeilenextraktion des Diyanet-Drucks haben keine freie Lizenz. Deshalb bleibt es beim Medina-Zeilenbild mit Amiri Quran (OFL, im Stil der osmanisch-ägyptischen Naskh-Tradition); umstellbar, sobald eine schriftliche Erlaubnis (Diyanet bzw. Verlag) vorliegt.
- **Leseeinstellungen** („Aa“ oben im Reiter Lesen, im Mushaf und bei jedem Bittgebet; `components/ReadingSettings.tsx`, `domain/quranSettings.ts`, gespeichert unter `dmz.quran`): gelten gemeinsam für Koran und Bittgebete. Schriftstil (Amiri Quran, Amiri, Scheherazade New, Noto Naskh Arabic; alle SIL Open Font License, aus `@expo-google-fonts`), Schriftgröße in sechs Stufen (Fließtext, Übersetzung, Bittgebete; die Seitenansicht passt sich selbst an), Übersetzung (keine; Deutsch: Bubenheim/Elyas 27, Abu Rida 208; Türkisch: Diyanet 77, Elmalılı 52; Englisch: Saheeh International 20), Rezitator (Afasy 7, Sudais 3, Abdulbasit 2, Husary 6 und 12, Minschawi 9, Schatri 4). Die Zahlen sind IDs der Quran.com-Schnittstelle. Die Ansicht (Seite, Fließtext, Übersetzung) wird über die untere Leiste im Mushaf gewählt und ebenfalls gespeichert. Die KFGQPC-Schrift „Uthmanic Script HAFS“ (Medina-Druckbild) ist bewusst nicht enthalten: ihre Lizenz verbietet Vervielfältigung ohne schriftliche Erlaubnis des King-Fahd-Komplexes.
- **Verlauf und Lesezeichen** (`domain/quranHistory.ts`, `data/quranHistory.ts`, `components/QuranHistory.tsx`, gespeichert unter `dmz.quranlog`, nur auf dem Gerät): Jede Seite, auf der man 1,5 Sekunden bleibt, kommt in „Zuletzt gelesen“ (nur die letzten fünf, doppelte Seiten rücken nach oben; ältere Stände werden beim Lesen gekürzt); die letzte Seite wird sofort gemerkt und über „Weiterlesen“ geöffnet. Lesezeichen mit Namen (Lesezeichen-Knopf im Mushaf), umbenennen, löschen, „Hierher verschieben“. Reiter Koran › Sure / Juz / Verlauf; im Verlauf stehen die Lesezeichen oben (bewusst gesetzt, dauerhaft), darunter „Zuletzt gelesen“. Der Reiter Lesen merkt sich Bereich (Koran/Bittgebete), Liste und Thema, auch wenn man eine Sure oder ein Gebet öffnet und zurückkommt. Zeilen zeigen Sure, Juz, Hizb (1–60, `HIZB_START` aus der Quran.com-Schnittstelle), Datum und Seite.
- **Quellen und Lizenzen:** Der arabische Text (Uthmani) liegt in der App (`mobile/assets/data/quran-ar.json`, 114 Suren, 6236 Verse), aus dem npm-Paket `quran-json` 3.1.2 (Risan Bagja Pradana) mit Text von quranenc.com; die Lizenzdatei (`quran-LICENSE.txt`) nennt CC BY-SA 4.0, die `package.json` CC BY 4.0, wir halten uns an die strengere Angabe und nennen die Quelle in der App. Übersetzungen und Rezitationen sind urheberrechtlich geschützt und werden deshalb **nicht** mitgeliefert, sondern zur Laufzeit von der öffentlichen Quran.com-Schnittstelle geladen (`https://api.quran.com/api/v4`, ohne Schlüssel; Audio unter `verses.quran.com` bzw. `mirrors.quranicaudio.com`) und auf dem Gerät zwischengespeichert (`data/quranApi.ts`, Schlüssel `dmz.qcache.*`). Ohne Internet bleibt der arabische Text lesbar; Übersetzung und Audio zeigen dann einen Fehler mit „Erneut versuchen“. Für einen großen Rollout empfiehlt Quran.com die angemeldete Quran-Foundation-Schnittstelle (api.quran.foundation, OAuth-Client); der Umstieg betrifft nur `data/quranApi.ts`.
- **Bittgebete** (`domain/duas.ts`): 59 Bittgebete, die im Koran stehen, in zwölf Themen (`DUA_CATEGORIES`: Bekannteste, Vergebung und Reue, Familie und Kinder, Eltern, Rizq und Versorgung, Umrah und Hadsch, Schutz, Wissen und Rechtleitung, Geduld und Standhaftigkeit, In Not und Kummer, Dankbarkeit, Jenseits und guter Tod); ein Gebet kann in mehreren Themen stehen. Jedes ist auf Wortgrenzen zugeschnitten (`from`/`to` je Vers), beginnt also beim ersten Wort der Bitte (z. B. 2:201 ab „Rabbana“, ohne „wa minhum man yaqulu“) und endet beim letzten. Lesen › Bittgebete: Auswahl „Thema“, darunter die Liste; Antippen öffnet das Bittgebet (`screens/DuaScreen.tsx`) mit Umschrift, Übersetzung nach den Leseeinstellungen, Quelle, Voriges/Nächstes innerhalb des Themas und „Bittgebet anhören“; Zurück führt in die Bittgebete-Liste. **Audio** (`data/duaAudio.ts`, `domain/duaClip.ts`): Quran.com liefert je Vers die Aufnahme mit Wort-Zeitmarken (`recitations/{id}/by_ayah/{Vers}?fields=segments`); beginnt die Bitte mitten im Vers, springt die Wiedergabe an ihr erstes Wort (120 ms Vorlauf) und hält nach ihrem letzten Wort an. Der laufende Abschnitt ist hinterlegt, das gesprochene Wort hervorgehoben (wie die Versmarkierung im Mushaf). Passen Zeitmarken und Text nicht zusammen, läuft der ganze Vers und das steht darunter; für alle Teilverse mit Afasy (7) und Husary (6) geprüft, die Wortzahl stimmt. Im Browser (Web-Export, Chromium) gemessen: 2:201 startet bei 3,2 s statt 0 s, 28:16 endet bei 5,89 s (Ende von „faghfir li“). Die Übersetzung wird automatisch zugeschnitten (`cutTranslation`: Beginn bei „Unser Herr“/„Rabbimiz“/„Our Lord“ usw. als ganzes Wort, bei Gebeten ohne solchen Anfang eigene Anfänge `start`, Ende `end`, Erzähltext nach dem Zitat fällt weg, Elmalılı-Erläuterungen nach `{*}` auch); findet sich der Anfang nicht, steht der ganze Vers da, mit Hinweis. Stand 16.12.2026 für alle 59 Gebete und alle fünf Übersetzungen gegen die Schnittstelle geprüft (keine Lücke). Gebete aus Hadithen (z. B. Talbiya, Sayyid al-Istighfar) sind bewusst nicht enthalten: Dafür bräuchte es eine geprüfte Textquelle mit Lizenz.
- **Besondere Tage:** `mobile/src/domain/specialDays.ts`, Hijri-Datum aus `@umalqura/core` (Umm al-Qura), fortlaufend für jeden Zeitraum bis zum Ende der Tabelle (Jahr 1500, etwa 2077); im Kalender (Raute, mit antippbarem „Vers zum Tag“) und als Karte auf Start. Montag und Donnerstag sind im Kalender bewusst nicht markiert. Die weißen Tage heißen klar „Weiße Tage: erster/zweiter/letzter von drei Fastentagen“. Enthalten: Montag und Donnerstag, Freitag, weiße Tage, Aschura, Ramadan, letzte zehn Nächte, Eid al-Fitr, sechs Tage Schawwal, erste Tage Dhu l-Hiddscha, Arafa, Eid al-Adha, Taschrik. Die Auswahl und die Texte sind unsere; die Datumsrechnung kommt vom Paket. Strittige Nächte fehlen bewusst. Beginn kann je nach Mondsichtung um einen Tag abweichen.
- **Erinnerungen** an besondere Tage sind lokale Benachrichtigungen (`data/specialDayAlerts.ts`, Regeln in `domain/specialDays.ts`) mit warmen, kurzen Texten: Fastentage und Eid-Vorabend um 19 Uhr, Festtage morgens 7:30 Uhr, besondere Nächte am selben Abend 18 Uhr; höchstens 40 in den nächsten 60 Tagen, sie werden bei jedem Start neu geplant. Ein- und Ausschalten unter Profil › Benachrichtigungen › Besondere Tage. Die Mitteilung zum Iftar an Fastentagen steht in Abschnitt 19.

- **Spendenformular:** Der Knopf „Online spenden“ auf dem Reiter Spenden öffnet das Formular der Webseite (https://www.dmzberlin.de/spende, Zahlung über FundraisingBox: SEPA, Karte, PayPal, Quittung) in einer WebView (`screens/DonationFormScreen.tsx`); der gewählte Betrag wird per `?amount=` vorbelegt. Es laden nur dmzberlin.de, FundraisingBox und PayPal in der App, alles andere öffnet im Browser. Ändert die Webseite das Formular, ändert es sich auch in der App. Die manuelle Erfassung (Verwaltung, „Spende erfassen“) bleibt für Überweisungen.

## 15. Widgets und Mitteilungen mit Schnellaktion

**Homescreen-Widgets (Android)** nach der Vorschau „Widgets“, hell und dunkel nach Systemmodus. Umsetzung mit `react-native-android-widget` (MIT, Expo-Config-Plugin in `app.json`): Die Widgets sind React-Komponenten (`mobile/src/widgets/Widgets.tsx`), die die Bibliothek in native Android-Widgets übersetzt; `expo prebuild` erzeugt Receiver, Provider-XML, Vorschaubilder (`mobile/assets/widgets/`) und kopiert die Inter-Schriften. Kein eigener Kotlin-Code, die Prebuild-Pipeline bleibt unverändert.

| Widget | Größe | Inhalt | Tipp öffnet |
| --- | --- | --- | --- |
| Nächstes Gebet (`DmzGebet`) | 2 × 1, Marineblau | Name und Uhrzeit, „danach …“ (nach Ischa „Morgen früh“), kleines DMZ-Zeichen | Gebet |
| Gebetszeiten heute (`DmzGebetszeiten`) | 4 × 1 | fünf Zeiten in einer Zeile, nächstes hervorgehoben, Datum | Gebet |
| Spendenziel (`DmzSpende`) | 2 × 1 | laufende Aktion als Zeile: Titel, Prozent, Balken, Betrag | Spenden |
| Nächste Termine (`DmzTermine`) | 4 × 1 | nächster Termin mit kleiner Datumskachel, Zeit und Ort, darunter knapp der übernächste | Kalender |
| Bittgebet des Tages (`DmzDua`) | 4 × 2, Marineblau | Übersetzung des Tagesgebets (bis 5 Zeilen, ohne Netz die Umschrift), Quelle „Sure 2, Vers 201“ | das Gebet (`dmz-community://dua/<id>`) |

- **Kompakt** (Rückmeldung nach dem Test auf dem Handy): Standardgröße eine Zeile hoch (`minHeight` 40 dp, `targetCellHeight` 1 in `app.json`), Ecken 18, Innenabstand 12/8 (`widgets/look.ts`), keine Leerflächen. Alle Widgets bleiben in beide Richtungen vergrößerbar; der Inhalt steht dann mittig. Leerzustand: Titel in einer Zeile, Hinweis in höchstens zwei. Der Spendenbalken teilt die Breite über Gewichte (`flex`), passt sich also jeder Breite an.
- **Vorschaubilder** (`mobile/assets/widgets/*.png`, 2-fach, 146 × 73 bzw. 300 × 73 dp, `dua.png` 300 × 146 dp) sind Screenshots eines HTML-Nachbaus der echten Widget-Bäume (`buildWidgetTree`) mit Inter und den Farben aus `look.ts` (Playwright/Chromium). Ändert sich das Layout, neu erzeugen.
- **Daten:** `domain/widgets.ts` baut aus Gebetszeiten, Spendenaktionen und Terminen fertige Texte (getestet). Gebetszeiten rechnet das Handy (Standort aus den Einstellungen), Aktionen und Termine kommen über dieselbe Api wie in der App, im Hintergrund mit der gespeicherten Anmeldung (Mitglieder sehen auch Mitglieder-Termine). Im Demo-Modus Beispieldaten. Fällt der Server aus, bleibt der letzte Stand (`dmz.widgets` in AsyncStorage); vergangene Termine fallen trotzdem weg. Gewählt wird die laufende Aktion mit offenem Ziel, sonst die erste aktive.
- **Aktualisierung:** beim Hinzufügen, alle 30 Minuten (Android-Minimum), beim Start der App, bei Standortwechsel, An- und Abmeldung und immer, wenn die App in den Hintergrund geht (`widgets/bridge.ts`, Task in `widgets/taskHandler.tsx`, registriert in `index.ts`). Folge: Nach einer Gebetszeit kann das Widget bis zu 30 Minuten das vergangene Gebet zeigen; deshalb zeigt es die Uhrzeit statt eines Countdowns.
- **Hinzufügen:** lange auf den Startbildschirm drücken › Widgets › DMZ Gemeinde, oder Profil › „Widget … hinzufügen“ (fragt den Launcher, Android 8+).
- **Links:** Ein Tipp öffnet `dmz-community://tab/<reiter>`; `useWidgetLinks` wählt den Reiter, unbekannte Ziele werden ignoriert. Das Bittgebet-Widget öffnet `dmz-community://dua/<id>` (Reiter Lesen, dann das Gebet; `duaFromWidgetUrl` lässt nur Kleinbuchstaben, Ziffern und Bindestrich zu).
- **Sperrbildschirm:** Android-Handys zeigen seit Android 5 keine Widgets auf dem Sperrbildschirm; die Widgets sind zwar als `keyguard` markiert (Android 15+ auf Tablets und im Hub-Modus), auf Handys übernehmen das die Mitteilungen. **iOS** (WidgetKit) ist nicht umgesetzt: Es braucht Swift-Code, einen Mac oder EAS-Build und ein Apple-Entwicklerkonto.

**Mitteilungen mit „Mabruk senden“:** Familiennachrichten tragen die Kategorie `family` mit den Knöpfen „Mabruk senden“ und „In der App öffnen“ (`data/mabruk.ts`, angemeldet beim Start). „Mabruk senden“ öffnet die App kurz und setzt die Reaktion; eine bestehende Reaktion wird nie zurückgenommen (erst nachsehen, dann umschalten), danach eine Rückmeldung „Mabruk gesendet.“ Der Kanal „Gemeinde“ zeigt den Inhalt auf dem Sperrbildschirm. Zum Ausprobieren ohne Server: Profil › „Beispiel-Mitteilung zeigen“ (neueste Familiennachricht als lokale Mitteilung).

**Nicht auf einem echten Handy geprüft:** Darstellung der Widgets auf verschiedenen Launchern (die kompakte Fassung nur im HTML-Nachbau bei 146 × 73 und 300 × 73 dp, hell und dunkel, mit Daten und leer, auch vergrößert und mit Schriftgröße 115 %; dort wird bei 115 % in „Nächste Termine“ die dritte Zeile knapp, bei voller Zeilenhöhe des Launchers nicht), die 30-Minuten-Aktualisierung, das Anheften aus der App und die Schnellaktion. Geprüft sind die Inhalte (Jest), der Aufbau der Widget-Bäume hell und dunkel mit der Bibliothek selbst (Jest), der Prebuild (Manifest, Provider, Schriften, Vorschaubilder) und der APK-Build in GitHub Actions.

## 17. Besondere Tage auf der Startseite und Mabruk

- Ein besonderer Tag erscheint auf Start als eine Karte (der heutige; wenn heute keiner ist, der morgige): Datum und Hijri-Datum, Bedeutung, ein motivierender Satz und „Vers zum Tag“ mit Quelle. Der Vers ist eine Auswahl der App zum Thema des Tages, keine Vorschrift; Antippen zeigt Übersetzung (Auswahl wie in den Koran-Leseeinstellungen) und Quelle.
- Zusagen und Mabruk lösen beim Antippen eine kurze Animation aus (Funken, federnder Knopf, 0,7 s); Beileid stattdessen einen ruhigen, farblosen Lichtkreis, der sich langsam ausbreitet und verblasst (1,4 s, `Calm` in `components/Burst.tsx`). Beim Zurücknehmen keine Animation.
- **Beispielbeiträge im Demo-Modus** (`data/demoApi.ts`): Buchempfehlung mit Titelbild und Link, Freitagsvortrag mit YouTube-Video, Beitrag mit Titelbild und Bild im Text, Winter-Basar mit Programm, Bild und Helferliste, drei Spendenaktionen mit Bild und ausführlichem Text. Die Bilder sind eigene, schlichte Illustrationen in den DMZ-Farben (`mobile/assets/demo/`, `data/demoImages.ts`), keine Fotos. Das Beispielvideo ist ein beliebiges öffentliches YouTube-Video als Platzhalter und wird durch einen echten Vortrag ersetzt, sobald es einen gibt.

## 18. Umfragen und Bittgebet des Tages

**Umfragen** (`backend/…/Endpoints/PollEndpoints.cs`, App: `domain/polls.ts`, `components/PollCard.tsx`, `screens/PollEditor.tsx`), zum Beispiel für Terminfindung oder Themenwünsche:

- Nur die Verwaltung (Admin, Redaktion) legt Umfragen an: Frage, optionale Erklärung, 2 bis 12 Antworten (je höchstens 120 Zeichen, keine doppelten), „Wer darf das sehen?“ (Öffentlich oder Nur aktive Mitglieder, Standard: Mitglieder), „Mehrere Antworten erlauben“, „Ergebnis für Teilnehmende“, optionales Ende (Datum und Uhrzeit, Berliner Zeit), optional Nachricht aufs Handy. Eine Vorlage „Themenwunsch“ (eine eigene Terminvorlage gibt es nicht: Termine fragt man mit einer normalen Umfrage und Datum-Antworten ab); Schnellwahl „Datum als Antwort hinzufügen“ schreibt den Wochentag aus („Freitag, 18.12.2026“), nicht „Morgen“.
- **Abstimmen** dürfen nur angemeldete, aktive Mitglieder, auch bei öffentlichen Umfragen (anders als bei Reaktionen gibt es keine anonyme Geräte-ID, weil die sich umgehen lässt). Eine Stimme je Mitglied und Antwort, Ändern und Zurücknehmen jederzeit, solange die Umfrage läuft. Gäste sehen öffentliche Umfragen mit „Anmelden“, Wartende einen Hinweis auf die Freischaltung.
- **Ergebnis:** Die Verwaltung sieht es immer (Verwaltung › Umfragen, oben im Formular), als Anzahl und Prozent der Teilnehmenden (bei Mehrfachauswahl kann die Summe über 100 % liegen), führende Antworten dunkel. Teilnehmende sehen es nur mit „Ergebnis für Teilnehmende“, nach ihrer eigenen Stimme oder nach dem Ende; sonst liefert das Backend keine Zahlen (`votes`/`voters` = null). Wer abgestimmt hat, ist nicht sichtbar, nur die Zahlen.
- **Ende:** automatisch zum eingetragenen Zeitpunkt oder mit „Umfrage beenden“; danach 409 beim Abstimmen. **Ändern:** Text einer Antwort ändern behält ihre Stimmen; eine entfernte Antwort verliert ihre Stimmen (Hinweis im Formular); Wechsel von Mehrfach- auf Einfachauswahl löscht die Stimmen derer, die mehrere Antworten gewählt hatten.
- Auf Start stehen Umfragen nach Veröffentlichungsdatum zwischen den Beiträgen, eigener Filter „Umfragen“. Datenmodell: `Poll`, `PollOption`, `PollVote` (Schlüssel Antwort + Mitglied), Migration `PollsAndDrafts`. Getestet in `PollAndDraftTests.cs`, `polls.test.ts`, `demoApi.test.ts`.

**Bittgebet des Tages** (`duaOfDay` in `domain/duas.ts`, `components/DuaOfDayCard.tsx`, Widget `DmzDua`):

- Quelle sind ausschließlich die geprüften Bittgebete aus dem Koran (Abschnitt 14), nichts wird von der Verwaltung getippt. Jedes ist auf Wortgrenzen zugeschnitten und beginnt und endet genau mit der Bitte; die Übersetzung wird mit derselben Logik zugeschnitten (`duaTranslation`). Für den Tag kommen nur Gebete mit höchstens 20 Wörtern in Frage (derzeit 50 von 59), damit Karte und Widget sie ganz zeigen; längere (z. B. al-Fatiha, Ende von al-Baqara) bleiben unter Lesen › Bittgebete.
- Auswahl ohne Server und für alle gleich: Tag seit 1970 mal einer zur Listenlänge teilerfremden Schrittweite, modulo Listenlänge. So wechselt das Gebet jeden Tag (und meist das Thema), und nach 50 Tagen war jedes einmal dran.
- **Karte auf Start** (nur Filter „Alle“, unter dem besonderen Tag): Titel, arabischer Wortlaut mit Versnummer, Übersetzung nach den Leseeinstellungen (keine Übersetzung gewählt: Umschrift), Quelle, „Ganz lesen“ öffnet das Gebet mit Audio. Ohne Internet: arabischer Text und Umschrift, Hinweis statt Übersetzung.
- **Widget** „Bittgebet des Tages“ (4 × 2, Abschnitt 15): Übersetzung nach den Leseeinstellungen, ohne gewählte Übersetzung Deutsch (Bubenheim/Elyas); im Hintergrund von Quran.com geladen und zwischengespeichert, ohne Netz der gespeicherte Stand desselben Tages oder die Umschrift. Der arabische Text steht bewusst nicht im Widget: Der Platz reicht in 4 × 2 nur für eines von beiden, und die Übersetzung ist dort lesbarer; das Arabische zeigt die App nach einem Tipp.
- Bewusst nicht enthalten: Bittgebete aus Hadithen (siehe Abschnitt 14). Gemeinsame Ziele wie „1.000 Seiten Koran“ gibt es als Gemeinde-Challenge (Abschnitt 19).

## 19. Gemeinde-Challenges

Gemeinsame Ziele der Gemeinde in einem Zeitraum, zum Beispiel „1.000 Seiten Koran in drei Wochen“ oder „10.000 Dhikr“ (Wunsch HG, 17.12.2026). Backend `Endpoints/ChallengeEndpoints.cs`, App: `domain/challenges.ts`, `components/ChallengeCard.tsx`, `screens/ChallengeScreen.tsx`, `screens/ChallengeEditor.tsx`, `components/Celebration.tsx`.

- **Anlegen** (Verwaltung › Neu anlegen › Challenge, nur Admin und Redaktion): Vorlage (1.000 Seiten Koran, 10.000 Dhikr, Salawat), Titel, optionale Beschreibung, Einheit (Seiten, Dhikr, Salawat, Verse, Suren, Juz, Rakat, Fastentage oder eigene, höchstens 30 Zeichen), gemeinsames Ziel (1 bis 10.000.000), Tippzähler an oder aus (bei Dhikr und Salawat vorbelegt), Beginn (heute = sofort) und Ende mit Schnellwahl 1, 2, 3 Wochen oder 30 Tage (höchstens ein Jahr), „Wer darf das sehen?“, Nachricht beim Veröffentlichen, „Mabruk-Nachricht beim Ziel“. **Entwurf** wie bei Beiträgen: nur die Verwaltung sieht ihn, „Veröffentlichen“ setzt das Datum auf jetzt und schickt dann die Nachricht. Eine veröffentlichte Challenge wird kein Entwurf mehr (409). Ändern behält alle Einträge.
- **Mitmachen** dürfen nur angemeldete, aktive Mitglieder, auch bei öffentlichen Challenges (wie bei Umfragen keine Geräte-ID), und nur, solange sie läuft (vorher und nachher 409). Jedes Mitglied trägt eine Zahl ein (1 bis 10.000 je Eintrag), beliebig oft hintereinander („5, dann nochmal 5“). Der **letzte eigene Eintrag** lässt sich ändern oder rückgängig machen. Mit Tippzähler: großer runder Knopf zählt mit, „−1“ und „Zurücksetzen“, dann „n eintragen“; der noch nicht eingetragene Zählerstand bleibt auf dem Gerät gespeichert (`data/challengeLocal.ts`).
- **Keine automatische Zählung** aus der Koran-Ansicht: Durchblättern ist kein Lesen (Entscheidung HG). Gezählt wird, was jemand selbst einträgt.
- **Sichtbar** ist nur der Gesamtstand und die Zahl der Teilnehmenden, keine Namen, keine Rangliste. Den eigenen Beitrag („Insgesamt 45 Seiten“) sieht nur das Mitglied selbst; das Backend liefert `mine` und `myLast` nur zum eigenen Konto.
- **Start:** Karte mit Titel, „noch 12 Tage · 17 machen mit“, Balken, „455 von 1.000 Seiten“ und Prozent (abgerundet, 100 % erst beim Ziel). Laufende Challenges stehen oben, kommende und beendete nach Veröffentlichung; eigener Filter „Challenges“. Antippen öffnet die Detailseite mit Eingabe.
- **Ziel erreicht:** Das Backend setzt `goalReachedAt` einmal (bedingtes Update, damit bei gleichzeitigen Einträgen nur eine Nachricht rausgeht) und schickt, wenn eingeschaltet, „Mabruk! Ziel erreicht“ an alle, die die Challenge sehen dürfen. Wird das Ziel später erhöht, ist eine neue Feier möglich. In der App spielt einmal je Gerät und Ziel die **Mabruk-Feier** (Funken, „مبروك“, „Ziel erreicht!“, 2,6 s; bei „Bewegung reduzieren“ nur der Text), auf der Karte und auf der Detailseite.
- Datenmodell: `Challenge`, `ChallengeEntry` (Mitglied, Menge, Zeit), Migration `Challenges`. Getestet in `ChallengeTests.cs` und `challenges.test.ts`. Geprüft im Web-Export mit 130 % Schrift in Deutsch, Türkisch und Arabisch.
- Noch nicht enthalten: Widget mit Balken (zweitrangig, siehe Abschnitt 13).

## 19. Iftar-Erinnerung an Fastentagen

Wunsch HG (17.12.2026): an Fastentagen zum Iftar eine Mitteilung mit einem Bittgebet oder einem Vers.

- **Einstellung:** Profil › Benachrichtigungen › „Iftar an Fastentagen“: Aus (Standard), Ton, Nur Vibration, Lautlos (Auswahlliste wie bei den Gebetserinnerungen, ohne Adhan; Einstellung `iftar`). Unabhängig vom Schalter „Besondere Tage“: wer die Iftar-Mitteilung einschaltet, bekommt sie auch ohne die Vorabend-Erinnerungen.
- **Wann:** zur Maghrib-Zeit des eingestellten Standorts (Abschnitt 9) an jedem Fastentag (`fastingDaysBetween` in `domain/iftar.ts`): alle Tage des Ramadan sowie die besonderen Tage der Art „fasten“ aus `domain/specialDays.ts` (Montag und Donnerstag, weiße Tage, Aschura, Arafat, sechs Tage Schawwal). Festtage und Taschrik sind ausgenommen. Lokale Benachrichtigungen (`data/iftarAlerts.ts`), die nächsten 30 Tage, bei jedem Start und jeder Änderung neu eingeplant; kein Server nötig. Android: eigene Kanäle „Iftar, Ton/Vibration/lautlos“.
- **Inhalt, nur aus dem Koran, nichts selbst getippt:** an geraden Tagen (seit 1970) das Bittgebet des Tages (Abschnitt 18, exakt zugeschnitten, mit seinem Titel), an ungeraden ein ganzer Vers aus `IFTAR_VERSES`: 2:183 (Fasten), 2:186 (Ich bin nahe, Ich erhöre den Bittenden), 2:152, 14:7, 40:60, 94:5–6 (ein Satz über zwei Verse), 97:3. So wechseln sich im Ramadan Bittgebet und Vers täglich ab. Darunter die Quelle („— Sure 2 (Al-Baqarah), Vers 186“).
- **Sprache:** Titel und Quelle in der App-Sprache. Übersetzung: die gewählte der Leseeinstellungen, wenn sie zur App-Sprache passt, sonst Bubenheim/Elyas (Deutsch) bzw. Diyanet (Türkisch); bei Arabisch der Koran-Wortlaut selbst. Die Übersetzung wird beim Einplanen von Quran.com geladen (zwischengespeichert). Ohne Netz, wenn sich die Bitte nicht exakt zuschneiden lässt oder wenn eine Übersetzung den Vers mit dem Nachbarvers zusammenfasst (Diyanet fasst 2:183 und 2:184 zusammen), steht der arabische Wortlaut in der Mitteilung, nie ein abgeschnittener oder fremder Text.
- **Nicht abgeschnitten:** Android zeigt den ganzen Text beim Aufklappen der Mitteilung (expo-notifications setzt `BigTextStyle`). Alle Verse haben höchstens 20 Wörter. Am 17.12.2026 gegen die Schnittstelle geprüft: alle 7 Verse und alle 50 Bittgebete des Tages in Bubenheim/Elyas, Abu Rida, Diyanet und Elmalılı; nur Diyanet 2:183 fällt (wie gewollt) auf Arabisch zurück, längste Mitteilung 355 Zeichen (Abu Rida, 60:4–5).
- **Antippen** öffnet das Bittgebet (mit Audio) bzw. die Koranseite des Verses.
- Bewusst nicht enthalten: das klassische Iftar-Bittgebet („Dhahaba z-zamaʾ …“), weil es aus einem Hadith stammt (Abschnitt 14). Es ließe sich auf Wunsch mit geprüfter Quelle ergänzen.
- Tests: `iftar.test.ts` (Fastentage im Ramadan 1448, weiße Tage, Montag/Donnerstag, Arafat und Opferfest, Wechsel Bittgebet/Vers, Übersetzungswahl, zusammengefasste Übersetzungen, Einstellung). Nicht auf einem Gerät geprüft: Zustellung und Aussehen der Mitteilung.

## 16. Sprachen (Deutsch, Türkisch, Arabisch)

- Wahl unter Profil, Sprache: „Wie das Handy“ (Standard, folgt der Systemsprache; Deutsch, wenn sie nicht unterstützt wird), Deutsch, Türkçe, العربية. Beim Wechsel baut sich der Inhalt neu auf, ein Neustart ist nicht nötig.
- Arabisch läuft von rechts nach links (`direction: 'rtl'` am Wurzelelement, Zeilen und Listen spiegeln sich).
- Quelltext ist der deutsche Satz selbst (`src/i18n/lang.ts`, Funktion `tr`). `Text`, Schaltflächen, Felder, Auswahlen, Zeilen und Hinweise übersetzen ihre festen Texte selbst; zusammengesetzte Sätze nutzen Platzhalter (`tr('{0} von {1}', a, b)`). Übersetzungen stehen in `catalog.tr.ts` und `catalog.ar.ts`; fehlt ein Eintrag, bleibt der deutsche Text stehen.
- Übersetzt sind Oberfläche, Monate und Wochentage, Hijri-Monate, Gebetsnamen und die Erinnerungstexte der besonderen Tage. Nicht übersetzt: von der Verwaltung geschriebene Beiträge, Texte vom Server (Fehlermeldungen der Validierung) und Beispielinhalte im Demo-Modus.
- Die Übersetzungen sind nicht von Muttersprachlern geprüft und sollten vor einer Veröffentlichung gegengelesen werden.

## 13. Offen

- **Datenschutzerklärung und Impressum** fehlen und sind vor einer Veröffentlichung im Play Store oder App Store nötig (Konten mit E-Mail und Namen, Push-Tokens).
- Azure-Hosting (Bicep, GitHub OIDC, Azure SQL, Blob Storage) ist geplant, aber nicht angelegt; es entstehen erst nach Freigabe Kosten.
- Zentraler Login für alle DMZ-Apps (Entra External ID) statt eigener Konten.
- Optional: Termine auf die WordPress-Webseite spiegeln (REST-API, Schalter je Termin).
- Kurse und Ehrenamt.
- Bilder liegen in der Datenbank (bis 3 MB); bei vielen Bildern auf Blob Storage umstellen. Das Wiederholen erzeugt Nachrichten erst, wenn Push eingerichtet ist (Firebase/FCM).
- Adhan-Aufnahme braucht eine geprüfte, frei lizenzierte Quelle.
- Adhan-Aufnahme (frei lizenziert) fehlt; Erinnerungen und 
- Passwort vergessen und E-Mail-Bestätigung fehlen; Admins können Konten nur sperren oder freischalten.
- iOS-Build und Store-Veröffentlichung nicht geprüft; iOS-Widgets (WidgetKit) fehlen.
- Widget für Gemeinde-Challenges (Balken auf dem Homescreen) fehlt noch.
