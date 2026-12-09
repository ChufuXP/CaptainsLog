# Captain's Log – Stand

_Stand: 09.12.2026 · Version 1.2.0_

## Aktueller Zustand

Funktionsfähig und im täglichen Einsatz (Chrome, Windows 11). Funktionsumfang
siehe `spec.md`, Aufbau siehe `architektur.md`.

## Entwicklungsverlauf

| Zeitraum | Schritt |
|---|---|
| April 2026 | Erste Fassung „Zeiterfassung" als einzelne HTML-Datei: Projekt-Buttons mit Zeitstempel-Zählern, Zeitkorrektur, Pomodoro, Arbeitszeit mit Pflichtpausen-Logik, JSON-Konfiguration. Begleitwerkzeug „Wochenzusammenfassung" (eigene Datei, nicht Teil dieses Repos). |
| April–Mai 2026 | Umbenennung zu „Captain's Log" (Turns D–J): Startbildschirm, Config-Persistenz, neue Speicherschlüssel mit Migration, Import-Vergleichslogik mit Rückfrage, Kontrastanhebung, „Ungebucht" als fester Zähler, Pause-Pseudo-Button, Feierabend-Feld, Vollexport/-import, Historie aufräumen, Tag bearbeiten, Projekt-Sortierung. Version 0.9.1 (11.05.2026). |
| Juni 2026 | Aufteilung in 11 Dateien (verhaltensneutral, 125/125 Funktionen erhalten). Ungebucht-Modell als abgeleiteter Restwert. Wochenübersicht der laufenden KW immer Mo–Fr mit 0-Einträgen und virtuellen Zukunftstagen. |
| 07.12.2026 | Umzug in dieses Repository. Haupt-HTML umbenannt in `index.html`, Version 1.0.0. Dokumentation (`README.md`, `docs/`) aus Code und Entwicklungschats neu erstellt. |
| 09.12.2026 | Version 1.1.0: Punkte 1 und 2 behoben, Anzahl eigener Projekte ohne Obergrenze (Details unter „Erledigt"). |
| 09.12.2026 | Version 1.1.1: Punkt 3 behoben. |
| 09.12.2026 | Version 1.1.2: Punkt 4 (Tageswechsel) behoben. |
| 09.12.2026 | Version 1.1.3: Befund 12 behoben. |
| 09.12.2026 | Version 1.1.4: Befund 13 behoben. |
| 09.12.2026 | Version 1.2.0: Pomodoro-Einstellungen werden gespeichert (Punkt 5). |

## Entscheidungen

- **Code ist Master.** Bei Widersprüchen zwischen früheren Notizen und Code
  gilt der Code; die Dokumentation wurde daran ausgerichtet.
- **Pomodoro-Buttons** „Timer zurücksetzen" und „Zyklus-Neustart" sind
  umgesetzt (frühere Notizen führten sie widersprüchlich als offen bzw.
  gestrichen).
- **Gesetzliche Mindestpause gestuft** (über 6 h 30 min, über 9 h 45 min).
  Eine frühere Fassung staffelte zwischen 6:00 und 6:30 minutengenau.
- **Mobilbetrieb entfällt**; deshalb ist die Aufteilung in mehrere Dateien
  zulässig.
- **Keine ES-Module** wegen `file://`.
- **Benutzerhandbuch** (`Benutzerhandbuch.md`) ist nicht Teil des Repos und
  entspricht dem Stand vor Juni 2026. Aktualisierung nur auf ausdrückliche
  Anweisung.
- **Keine Lizenz** (alle Rechte vorbehalten).
- **Versionierung** (ab 09.12.2026): Jede Änderung erhöht die Version –
  Fehlerbehebung `x.y.Z`, neue Funktion `x.Y.0`. Zu pflegen in `APP_VERSION`
  (`ze-storage.js`), About-Box (`index.html`), `README.md` und den Köpfen
  von `docs/`.

## Bekannte Punkte (aus Code-Review beim Umzug, nicht behoben)

Jeder Punkt ist eine eigene Aufgabe (Fehlerbehebung bzw. Anforderung klären,
danach Umsetzung). Die Nummern bleiben fest; erledigte Punkte stehen unter
„Erledigt".

6. **Veralteter Text:** Platzhalter der Wochenübersicht nennt noch
   „TXT-Dateien" (`ze-week.js`, `renderWeekView`).
7. **Ungenutzter Code:**
   - JS: `APP_VERSION` (About-Box fest im HTML), `PAUSE_IDX`,
     `daysEqualField()`, `queueItemDurationMs()`
   - HTML: `#exportMsg`, `#dayEditTotalBox` (ID ungenutzt)
   - CSS: `.total-diff*`, `.pomo-interrupt-hint`, `.import-export-row`,
     `.ctrl-grid`, `.az-result-val.highlight`
8. **Doppelte ISO-Wochen-Berechnung:** `isoWeek()` (`ze-week.js`) und
   `isoWeekWithMonday()` (`ze-az.js`).
9. **Abhängigkeit über die Ladereihenfolge:** `escapeHtml()` liegt in
   `ze-week.js`, wird aber in `ze-az.js` benutzt (funktioniert nur, weil erst
   zur Laufzeit aufgerufen). Kandidat für `ze-timer.js` (Helfer).
10. **Git-Tags fehlen:** `v1.0.0` wurde in README und diesem Dokument genannt
    (Angabe am 09.12.2026 entfernt), existiert im Repository aber nicht;
    auch für spätere Versionen gibt es keine Tags.
11. **Version an drei Stellen:** `APP_VERSION` (`ze-storage.js`), About-Box
    (`index.html`, fest) und Dokumentation.

## Erledigt

| Datum | Punkt | Änderung |
|---|---|---|
| 09.12.2026 | 1 – Import-Meldung | Vollexport zeigt „Logbuch TT.MM.JJJJ – TT.MM.JJJJ geladen" statt „KW undefined / undefined". Zusätzlich behoben: Die Meldung (auch die Exportmeldung) wurde sofort von `renderWeekView()` überschrieben und war nie sichtbar; der Grundzustand der Statuszeile wird jetzt nur beim Wechsel in den Tab gesetzt. |
| 09.12.2026 | 2 – Ungebucht in „Tag bearbeiten" | `dayEditApplyOp` sperrt Slot 0 nur noch, wenn Ungebucht aus Arbeitsbeginn und Feierabend berechnet wird; sonst wirken +/− wie bei Projekten. |
| 09.12.2026 | Neue Anforderung – Projektanzahl | Obergrenze von 9 eigenen Projekten entfernt (Einstellungen, Laden der Config, Start mit Logbuch-Datei). Darstellung unverändert einspaltig. |
| 09.12.2026 | 3 – Import des heutigen Tages (1.1.1) | Unbekannte Projektnamen werden als neue Projekte angelegt statt den Import des heutigen Tages abzubrechen (bisher gingen die Datei-Werte für heute nach spätestens 60 s verloren). Feierabend und laufende Pause werden übernommen; Arbeitsbeginn, Feierabend und Pausen ersetzen den bisherigen Stand auch, wenn sie in der Datei leer sind. |
| 09.12.2026 | 4 – Tageswechsel (1.1.2) | Im Test bestätigt: Der neue Tag erbte Zähler und Arbeitsbeginn (Gesamtzeit negativ), dem Vortag fehlten die letzten Minuten, die Datumszeile blieb stehen. Jetzt: Vortag um 23:59 abschließen, neuer Tag leer (`spec.md` 7a). Prüfung im Takt und vor jeder Bedienung, damit der erste Klick nach dem Ruhezustand schon zum neuen Tag zählt. |
| 09.12.2026 | 12 – Zählen nach Feierabend (1.1.3) | `freezeIfFeierabend()` hält nur noch `startTs` auf jetzt und bucht keine Zeit mehr auf das aktive Projekt. |
| 09.12.2026 | 13 – Ungebucht ab 00:00 (1.1.4) | Nach einem ohne Bedienung erkannten Tageswechsel ruhen die Zähler bis zur ersten Bedienung (`dayIdle`, `endDayIdle()`). |
| 09.12.2026 | 5 – Pomodoro-Einstellungen speichern (1.2.0) | Längen, Zyklen, Ton und Auto-Start stehen als `pomo` in der Konfiguration; gespeichert bei jeder Änderung, übernommen beim Start (`applyPomoConfig()`). Nicht Teil des Logbuch-Exports. |

## Nächste Schritte

Festgelegte Reihenfolge (09.12.2026):

1. Punkte 1–3 als Fehlerbehebungen
2. Neue Anforderung: Anzahl eigener Projekte ohne Obergrenze, Darstellung
   unverändert einspaltig
3. Punkt 4 erst testen, dann beheben
4. Punkt 5 klären
5. Punkte 6–11 als gemeinsame Aufräumaufgabe

## Pflege dieses Dokuments

Nach jeder Aufgabe: erledigte Punkte verschieben, neue Befunde ergänzen,
Datum und Version oben anpassen.
