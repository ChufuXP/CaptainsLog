# Captain's Log – Stand

_Stand: 09.12.2026 · Version 1.3.0_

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
| 09.12.2026 | Version 1.2.1: Aufräumen: Punkte 6–9 und 11; Release-Vorgehen und Online-Betrieb festgelegt. Erstes Release nach dem Umzug (Test durch Maik bestanden). |
| 09.12.2026 | Version 1.3.0: Wochenübersicht mit Blättern, Tab „Zusammenfassung" mit CSV-Export, CO-Nummer je Projekt (Test durch Maik bestanden). |

## Entscheidungen

- **Code ist Master.** Bei Widersprüchen zwischen früheren Notizen und Code
  gilt der Code; die Dokumentation wurde daran ausgerichtet.
- **Pomodoro-Buttons** „Timer zurücksetzen" und „Zyklus-Neustart" sind
  umgesetzt (frühere Notizen führten sie widersprüchlich als offen bzw.
  gestrichen).
- **Gesetzliche Mindestpause** (geändert 10.12.2026, abgestimmt mit dem
  Zeiterfassungssystem der Firma): gleitend nach Bruttoanwesenheit, wird von
  der Arbeitszeit abgezogen (`spec.md` 4.1, 4.3). Vorher nur für die
  Feierabend-Prognose genutzt und gestuft (über 6 h 30 min, über 9 h 45 min).
  Überbuchung durch eine nicht eingetragene Pause (oder rückwirkend
  gesetzten Feierabend) wird nicht automatisch korrigiert: „Ungebucht" wird
  negativ, Korrektur von Hand über ✎. Der Pause-Button zeigt stets die
  angerechnete Pause, auch während einer laufenden eingetragenen Pause
  (Entscheidungen 10.12.2026).
- **Mobilbetrieb entfällt**; deshalb ist die Aufteilung in mehrere Dateien
  zulässig.
- **Online-Betrieb** (09.12.2026): zusätzlich zu `file://` über GitHub Pages
  aus dem Branch `release` (nur freigegebene Releases). Lokal und online
  haben getrennte Daten.
- **Keine ES-Module** wegen `file://`.
- **Benutzerhandbuch** (`Benutzerhandbuch.md`) ist nicht Teil des Repos und
  entspricht dem Stand vor Juni 2026. Aktualisierung nur auf ausdrückliche
  Anweisung.
- **Keine Lizenz** (alle Rechte vorbehalten).
- **Versionierung und Releases** (festgelegt 09.12.2026, ersetzt die
  vorherige Regel „jede Änderung eine Version"):
  - Entwicklung direkt auf `main` (entspricht dem Trunk); Änderungen ohne
    Versionserhöhung, gesammelt unter „Unveröffentlicht" in diesem Dokument.
  - Release erst nach Test durch Maik in Chrome unter Windows 11. Dann:
    Version erhöhen (Fehlerbehebungen `x.y.Z`, neue Funktionen `x.Y.0`) in
    `APP_VERSION`/`APP_DATE` (`ze-storage.js`), `README.md` und den Köpfen
    von `docs/`; Abschnitt „Unveröffentlicht" in „Erledigt" übernehmen.
  - Danach wird der Branch `release` auf den Release-Commit vorgespult
    (`git push origin <commit>:release`, durch Claude). GitHub Pages
    veröffentlicht aus `release`; online ist damit immer nur das letzte
    Release.
  - **Keine Git-Tags** (Entscheidung 09.12.2026): Maik kann lokal kein Git
    nutzen, die Claude-Sitzung keine Tags pushen. Releases markiert allein
    der Branch `release`; jedes Release wird mit Commit-Hash in der Tabelle
    „Releases" festgehalten. Dieser Eintrag folgt als eigener Commit auf
    `main` nach dem Release-Commit und gilt nicht als unveröffentlichte
    Änderung.
  - Die Zwischenversionen 1.1.0–1.2.0 (alle 09.12.2026) waren nie
    freigegeben; erstes Release nach dem Umzug ist 1.2.1.

## Bekannte Punkte (aus Code-Review beim Umzug)

Jeder Punkt ist eine eigene Aufgabe (Fehlerbehebung bzw. Anforderung klären,
danach Umsetzung). Die Nummern bleiben fest; erledigte Punkte stehen unter
„Erledigt".

Derzeit keine offenen Punkte.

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
| 09.12.2026 | 6 – veralteter Text (1.2.1) | Platzhalter der Wochenübersicht nennt „Logbuch (.json)" statt „TXT-Dateien". |
| 09.12.2026 | 7 – ungenutzter Code (1.2.1) | Entfernt: `PAUSE_IDX`, `daysEqualField()`, `queueItemDurationMs()`, `#exportMsg`, ID `#dayEditTotalBox`, CSS `.total-diff*`, `.pomo-interrupt-hint`, `.import-export-row`, `.ctrl-grid`, `.az-result-val.highlight`. `APP_VERSION` wird jetzt genutzt (Punkt 11). |
| 09.12.2026 | 8 – doppelte ISO-Woche (1.2.1) | `isoWeek()` entfernt; Wochenübersicht nutzt `isoWeekWithMonday()` (für 2020–2035 tagesgenau gleich geprüft). |
| 09.12.2026 | 9 – Ladereihenfolge (1.2.1) | `escapeHtml()` und `isoWeekWithMonday()` liegen jetzt in `ze-timer.js` vor allen Nutzern. |
| 09.12.2026 | 11 – Version an mehreren Stellen (1.2.1) | About-Box liest `APP_VERSION`/`APP_DATE`; die Version steht nicht mehr im HTML. Speicherschlüssel-Text der About-Box um Pomodoro ergänzt. |
| 09.12.2026 | 10 – Git-Tags (1.2.1) | Entschieden: keine Tags. Releases markiert der Branch `release`, Nachweis in der Tabelle „Releases". |
| 09.12.2026 | Online-Betrieb (1.2.1) | Dokumentation: Online-Betrieb über GitHub Pages aus dem Branch `release`; README nennt Pomodoro-Einstellungen im Konfigurationsschlüssel. |
| 09.12.2026 | Wochenübersicht mit Blättern (1.3.0) | Eine KW je Ansicht; „‹ vorherige" / „nächste ›" (nur KW mit Einträgen) und „Heute" (`spec.md` 3.4). Rahmenbreite 900 px. |
| 09.12.2026 | Tab „Zusammenfassung" (1.3.0) | KW-Auswahl, gerundet (h) / minutengenau (hh:mm), „Ungebucht" zuschaltbar, CSV-Export für Excel mit beiden Varianten (`spec.md` 3.4a, Modul `ze-summary.js`). |
| 09.12.2026 | CO-Nummer je Projekt (1.3.0) | Eingabe in den Einstellungen, Anzeige auf den Projekt-Buttons, Spalte 2 in Zusammenfassung und CSV; im Logbuch-Export enthalten, Import überschreibt (`spec.md` 3.5, 5.1, 5.3, 6). |

## Releases

| Version | Datum | Commit (`release`) | Bemerkung |
|---|---|---|---|
| 1.0.0 | 07.12.2026 | `3613ea5` | Umzug in dieses Repository (nachträglich eingetragen) |
| 1.2.1 | 09.12.2026 | `8f7611d` | Erstes Release nach dem Umzug; Test durch Maik in Chrome unter Windows 11 |
| 1.3.0 | 09.12.2026 | `00fe777` | Wochenübersicht mit Blättern, Tab „Zusammenfassung", CO-Nummer; Test durch Maik |

## Nächste Schritte

Alle Punkte aus dem Code-Review und die Befunde 12–13 sind erledigt.
GitHub Pages veröffentlicht aus `release` / Root (nach dem Test von 1.3.0
von Maik zurückgestellt und bestätigt). Keine weiteren Schritte festgelegt.

## Unveröffentlicht

Release nach Test gemeinsam als 1.4.0 (Entscheidung 10.12.2026).

Neue Funktion:

- **Status-LED je Tag** in der Wochenübersicht: grau / weiß (heute, läuft) /
  rot / gelb / grün nach Vollständigkeit von Arbeitsbeginn, Feierabend und
  Pausen, Tooltip mit Grund (`spec.md` 3.4).

Fehlerbehebung:

- **Mindestpause wird von der Arbeitszeit abgezogen** (Meldung Maik
  10.12.2026: 8:21–15:21 ohne Pause ergab 7:00, Firmensystem 6:30).
  Angerechnet wird max(eingetragene Pause, Mindestpause), gleitend nach
  Bruttoanwesenheit, sofort im laufenden Tag; gilt für Gesamtzeit,
  Ungebucht, Historie, „Tag bearbeiten", Import und Feierabend-Prognose
  (`spec.md` 4.1, 4.3, 4.4). Gespeicherte Tage mit Beginn und Feierabend
  werden beim Start neu gerechnet. Pause-Button zeigt die angerechnete
  Pause.
- „Tag bearbeiten": Ungebucht zieht jetzt alle Projekte des Tages ab, auch
  nicht mehr konfigurierte (vorher nur die aktuellen; beim Speichern
  ergaben sich dadurch zu hohe Gesamtzeiten). Eine offene Pause zählt bis
  zum Feierabend.

## Pflege dieses Dokuments

Nach jeder Aufgabe: erledigte Punkte verschieben, neue Befunde ergänzen,
Datum und Version oben anpassen.
