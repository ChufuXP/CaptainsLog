# Captain's Log – Anforderungen

_Stand: Version 1.4.0 (10.12.2026). Maßgeblich ist der umgesetzte Code; dieses
Dokument beschreibt ihn. Abweichungen zwischen Code und Dokument sind als
Fehler im Dokument zu behandeln, sofern nicht in `stand.md` anders vermerkt._

## 1. Zweck und Nutzungskontext

Persönliches Werkzeug zur Erfassung von Arbeitszeit und Projektzeiten über den
Arbeitstag. Die erfassten Projektstunden werden anschließend manuell in ein
Zeiterfassungssystem des Arbeitgebers übertragen; dafür liefert die
Wochenübersicht auf volle Stunden gerundete Werte neben den tatsächlichen.

Ein Nutzer, ein Rechner, ein Browserprofil.

## 2. Rahmenbedingungen

| Bereich | Festlegung |
|---|---|
| Plattform | Chrome unter Windows 11 (Desktop). Mobilbetrieb ist keine Zielplattform mehr. |
| Auslieferung | Lokal per Doppelklick (`file://`) oder online über GitHub Pages aus dem Branch `release` (<https://chufuxp.github.io/CaptainsLog/app/>); kein eigener Server, kein Build. Beide Wege müssen funktionieren. |
| Abhängigkeiten | Keine. Vanilla HTML/CSS/JS. Neue Bibliotheken nur nach ausdrücklicher Zustimmung. |
| Module | Keine ES-Module (unter `file://` blockiert); klassische `<script src>` |
| Netzwerk | Keine Netzwerkzugriffe der App, keine Telemetrie (online werden nur die App-Dateien geladen) |
| Datenhaltung | `localStorage`, Sicherung über JSON-Export. Lokal und online sind getrennte Speicher (je Herkunft); Austausch nur über Export/Import. |
| Sprache | Oberfläche deutsch |
| Gestaltung | Dunkles Theme (Hintergrund `#111`), dunkelrote Akzente (`#4a0000`, `#6a0000`, `#c41010`), Schrift Segoe UI, max. Inhaltsbreite 440 px (Wochenübersicht breiter). Stil einheitlich mit den übrigen Apps des Autors. |
| Name | „Captain's Log" (Titel, Tab-Titel, H1); Startbildschirm-Icon 🖖 |

## 3. Funktionen

### 3.1 Startbildschirm

- Erscheint nur, wenn keine Konfiguration im `localStorage` liegt.
- **„📂 Logbuch laden (.json)"**: liest eine Export- oder Wochendatei.
  - Projekte = alle in der Datei vorkommenden Projektnamen außer „Ungebucht",
    alphabetisch (deutsch, ohne Groß-/Kleinschreibung), ohne Obergrenze.
  - Sollzeit aus der Datei (`sollSec`), sonst 8 h.
  - CO-Nummern aus der Datei (`co`), soweit vorhanden.
  - Alle Tage der Datei werden in die Historie übernommen.
  - Bei Fehler: Meldung, danach Start mit Standard.
- **„Mit Standard starten"**: Projekte „Projekt 1–3", Sollzeit 8 h.
- Danach direkter Start ohne Startbildschirm, solange die Konfiguration existiert.

### 3.2 Tab „Erfassung"

**Gesamtanzeige „Gebuchte Gesamtzeit"**
- Mit Arbeitsbeginn: Netto-Anwesenheit (siehe 4.1).
- Ohne Arbeitsbeginn: Summe aller Zähler.

**Projekt-Buttons** (Reihenfolge fest)
1. „Ungebucht" (Index 0, fest, grau)
2. „☕ Pause" (Pseudo-Button, grün, kein eigener Zähler-Slot). Zeitangabe:
   angerechnete Pause = max(eingetragene Pausen, Mindestpause) (4.1); ohne
   Arbeitsbeginn die Summe der eingetragenen Pausen.
3. Eigene Projekte (mindestens 1, ohne Obergrenze, dunkelrot; CO-Nummer
   klein hinter dem Namen, falls gesetzt; alle Buttons
   untereinander, bei vielen Projekten wird die Seite länger)

- Es läuft immer genau ein Zähler (aktiver Button hervorgehoben) – außer während
  einer Pause, dann läuft keiner.
- Klick auf ein Projekt: wechselt den aktiven Zähler; eine laufende Pause wird
  dabei mit der aktuellen Uhrzeit geschlossen.
- Klick auf Pause:
  - Ohne Arbeitsbeginn wird dieser automatisch auf jetzt gesetzt.
  - Offene Pausen werden geschlossen.
  - War die Pause aktiv → Pause endet, kein neuer Eintrag.
  - Sonst → neue Pause „von jetzt" wird eröffnet, Pause wird aktiv.
- Start ist immer „Ungebucht" aktiv.

**Zeitkorrektur (✎ je Projekt)**
- Fenster mit Zeiteingabe (Vorgabe 00:15), Buttons „+ addieren" / „− abziehen",
  mehrfach anwendbar; Anzeige Aktuell / Vorschau / aufgelaufene Änderung.
- Ergebnis wird nie negativ (Begrenzung auf 0).
- Wirksam erst mit „Übernehmen".
- Für „Ungebucht" gesperrt, sobald ein Arbeitsbeginn gesetzt ist (Wert ist dann
  abgeleitet).

**Button Arbeitsbeginn/Feierabend**
- Ohne Arbeitsbeginn: „▶ Arbeitsbeginn setzen" (setzt jetzt, HH:MM).
- Mit Arbeitsbeginn, ohne Feierabend: „⏹ Feierabend setzen" (setzt jetzt).
- Beides gesetzt: deaktiviert, zeigt beide Uhrzeiten.

**Pomodoro**
- Phasen: Fokus (Vorgabe 25 min), kurze Pause (5 min), lange Pause (15 min);
  lange Pause nach N Fokusblöcken (Vorgabe 4).
- Einstellbereiche: Fokus 1–99, kurze Pause 1–30, lange Pause 1–60 min,
  Zyklen 1–10.
- Ring-Anzeige mit Fortschritt; Klick auf den Ring startet/pausiert.
- Ton am Phasenende (880 Hz, 0,7 s, abschaltbar).
- Auto-Start der nächsten Phase (abschaltbar, Vorgabe aus). Ohne Auto-Start
  hält der Timer nach Phasenende an.
- Warteschlange: aktuelle Phase bis einschließlich nächster langer Pause.
  Klick auf einen späteren Eintrag → Rückfrage → Sprung dorthin (gestoppt).
- „↺ Timer zurücksetzen": aktuelle Phase auf Startwert, gestoppt, Zyklus bleibt.
- „↺ Zyklus-Neustart": Phase Fokus, Zyklus 1, gestoppt.
- Pomodoro ist unabhängig von den Projekt-Zählern (kein automatischer
  Projektwechsel).
- Pomodoro-Einstellungen (Längen, Zyklen, Ton, Auto-Start) werden bei jeder
  Änderung in der Konfiguration gespeichert und beim Start übernommen; der
  Laufzustand (Phase, Restzeit) nicht.

### 3.3 Tab „Arbeitszeit"

- Eingaben: Sollarbeitszeit (Vorgabe 08:00, wird gespeichert), Arbeitsbeginn,
  Feierabend (mit „↺" zurücknehmbar), Pausenliste (Von/Bis, „+ Pause", ✕).
  Eine Pause ohne „Bis" gilt als laufend.
- Ausgaben (erst mit Arbeitsbeginn):
  - **Sollzeit-basiert:** Feierabend-Uhrzeit, Restzeit bzw. „Feierabend
    überschritten", Hinweis zur gesetzlichen Mindestpause.
  - **Feierabend-Tabelle (informativ):** Uhrzeiten für 6 h, 9 h, 10 h Arbeit.
  - **Status:** eingetragene Pause (inkl. laufender), Netto-Anwesenheit.
- Feierabend setzen friert alle Zähler ein; Zurücknehmen lässt sie
  weiterlaufen.

### 3.4 Tab „Wochenübersicht"

**Wochenansicht**
- Zeigt genau eine ISO-Kalenderwoche. Beim Öffnen des Tabs: die laufende KW.
- Blättern: „‹ vorherige" / „nächste ›" springen zur vorherigen bzw.
  nächsten KW mit Einträgen in der Historie (leere Wochen werden
  übersprungen; nicht mehr benötigte Wochen werden über „Historie aufräumen"
  gelöscht). Am Anfang bzw. Ende ist die Schaltfläche gesperrt.
  „Heute" springt zur laufenden KW. Die gewählte Woche bleibt bei der
  Aktualisierung erhalten.
- Tabelle: Zeilen = alle je in der Historie gebuchten Projektnamen
  (alphabetisch, auch ohne Zeit in dieser Woche), Spalten = Tage der KW,
  Summenspalte „Σ KW", Fußzeile „Summe".
- Zelle: gerundeter Wert `HH:00` und tatsächlicher Wert `(H:MM)`; 0 → „—".
  Gerundet wird je Tag und Projekt (`round(sek / 3600)`); „Σ KW" und
  „Summe" addieren die gerundeten Tageswerte.
- Spalten:
  - Vergangene KW: nur Tage mit Historieneintrag.
  - Laufende KW: immer Mo–Fr. Mo–gestern ohne Eintrag erhalten beim Anzeigen
    sofort einen gespeicherten 0-Eintrag. Heute ist hervorgehoben und nicht
    anklickbar. Morgen–Fr erscheinen als virtuelle, ausgegraute Spalten.
- **Status-LED** je Tageskopf vor dem Wochentag; Tooltip nennt den Grund.
  Prüfung in dieser Reihenfolge:

  | Farbe | Bedingung |
  |---|---|
  | Grau | Zukunftstag der laufenden KW, oder nichts hinterlegt (kein Beginn, kein Feierabend, keine Pause, keine Projektzeit) |
  | Weiß | heute ohne Feierabend („läuft") |
  | Rot | nur Beginn oder nur Feierabend · Pause oder Projektzeit ohne Beginn und Feierabend · Feierabend vor Beginn · Pause ohne „Von" oder „Bis" |
  | Grün | Beginn, Feierabend und mindestens eine Pause, oder Anwesenheit (Feierabend − Beginn) bis 6:00 |
  | Gelb | Beginn und Feierabend, keine Pause, Anwesenheit über 6:00 |

- Klick auf einen Tageskopf (außer heute) öffnet „Tag bearbeiten" (3.6).
- Aktualisierung alle 4 s, solange der Tab sichtbar ist.
- **„📂 Logbuch importieren"**: Import nach Regeln in Abschnitt 6.
- **„💾 Logbuch exportieren"**: Vollexport der gesamten Historie
  (`captains_log_export_JJJJ-MM-TT.json`).

### 3.4a Tab „📋 Zusammenfassung" (Wochenzusammenfassung)

Eigener Tab zwischen „Wochenübersicht" und „Einstellungen".

- **Auswahl:** je KW der Historie (einschließlich der laufenden) eine
  Checkbox; anfangs keine gewählt. Auswahl, Modus und „Ungebucht" gelten
  bis zum Neuladen.
- **Umschalter:** „gerundet (h)" (Vorgabe) / „minutengenau (hh:mm)".
- **Checkbox „Ungebucht einbeziehen"** (Vorgabe aus).
- **Tabelle:** Spalten „Projekt", „CO", je gewählter KW „KWnn" (chronologisch;
  umfasst die Auswahl mehrere ISO-Jahre: „KWnn/JJJJ"), „Summe"; Fußzeile
  „Summe".
  - Zeilen: Projekte mit Zeit in mindestens einer gewählten KW. Reihenfolge
    der Projekt-Buttons aus den Einstellungen, danach übrige Projekte
    alphabetisch, „Ungebucht" (falls gewählt) zuletzt.
  - Gerundet: Stunden als ganze Zahl; je Tag und Projekt gerundet und
    aufsummiert (wie „Σ KW" der Wochenansicht).
  - Minutengenau: `hh:mm`; je KW und Projekt auf volle Minuten abgerundet.
  - „CO": CO-Nummer des Projekts aus den Einstellungen; leer für
    „Ungebucht", für Projekte ohne CO und für Projekte, die nicht mehr in
    den Einstellungen stehen (z. B. alter Name nach Umbenennen).
  - „Summe" (Spalte und Zeile) = Summe der angezeigten Werte; CO der
    Summenzeile leer.
  - Aktualisierung alle 4 s, solange der Tab sichtbar ist; Auswahl,
    Umschalter und Checkbox bleiben dabei erhalten.
- **„📄 CSV exportieren"** (gesperrt ohne Auswahl): für Excel mit deutscher
  Ländereinstellung – Trennzeichen Semikolon, UTF-8 mit BOM, Zeilenende CRLF;
  Felder mit `;` oder `"` in Anführungszeichen. Inhalt: zwei Blöcke
  untereinander, getrennt durch eine Leerzeile – „Gerundet (h)" (ganze
  Stunden) und „Minutengenau (min)" (ganze Minuten, z. B. 85:30 → 5130);
  je Block Kopfzeile (`Projekt;CO;KW…;Summe`), Projektzeilen, Summenzeile.
  CO-Nummern werden unverändert als Text geschrieben; Excel kann reine
  Ziffern beim Öffnen umwandeln (führende Nullen) – bewusst so belassen
  (Entscheidung 09.12.2026: keine führenden Nullen in den CO-Nummern). Unabhängig vom Umschalter;
  „Ungebucht" gemäß Checkbox.
- **Dateiname:** `KW41-KW44_2026.csv`; eine KW: `KW41_2026.csv`; über einen
  Jahreswechsel: `KW52_2026-KW02_2027.csv`.

### 3.5 Tab „Einstellungen"

- Anzahl eigener Projekte: mindestens 1, ohne Obergrenze; Namen bis 28 Zeichen, leer → „Projekt n".
- **CO-Nummer** je Projekt (internes Projektkennzeichen): Eingabefeld neben
  dem Namen, Freitext bis 20 Zeichen (Leerzeichen am Rand werden entfernt),
  leer erlaubt. Die CO gehört zur Projektzeile: sie wandert beim Umbenennen
  und Umsortieren mit und wird mit dem Projekt angelegt bzw. gelöscht
  (Verringern der Anzahl entfernt die letzte Zeile samt Name und CO).
- Reihenfolge per ↑/↓; die heute bereits gebuchte Zeit wandert mit.
- „💾 Projekteinstellungen speichern" übernimmt Namen, CO, Anzahl, Reihenfolge.
  Umbenennen wirkt nur auf den heutigen Tag; frühere Tage behalten den alten
  Namen (erscheint in der Wochenübersicht als eigene Zeile).
- **Historie aufräumen:** Liste aller KW (Tage, Stunden), laufende KW gesperrt;
  ausgewählte Wochen nach Rückfrage löschen.
- **Gefahrenzone:** „🗑 App komplett zurücksetzen" nach Rückfrage – löscht alle
  Captain's-Log-Schlüssel (inkl. Altschlüssel) und lädt neu.
- **Über diese App:** Version, Stand, Autor, Hinweis Offline/Telemetrie,
  verwendete Speicherschlüssel.

### 3.6 Fenster „Tag bearbeiten"

- Für jeden Tag außer heute (heute wird in der Erfassung bearbeitet), auch für
  virtuelle Zukunftstage.
- Felder: Projektzeiten (+/− mit Zeiteingabe, Vorgabe 00:15), Arbeitsbeginn,
  Feierabend, Pausen.
- Angezeigt werden die Projekte der aktuellen Konfiguration; weitere Projekte
  des Tages bleiben erhalten und zählen zur Gesamtzeit.
- „Ungebucht": mit Arbeitsbeginn **und** Feierabend berechnet und
  schreibgeschützt (Anzeige rot, wenn negativ): Anwesenheit nach 4.1 minus
  alle übrigen Projekte des Tages (auch nicht mehr konfigurierte). Fehlt eines davon, ist
  „Ungebucht" wie ein Projekt editierbar (+/−).
- Gesamtzeit = Summe aller Projektzeiten des Tages.
- „Übernehmen" schreibt den Tag (legt ihn bei Bedarf an).

### 3.7 Tastatur

- `Esc`: schließt bzw. bricht ab – Zeitkorrektur, Tag bearbeiten, Rückfragen
  (Reset, Pomodoro-Sprung, Import, Historie löschen).
- `Enter`: übernimmt im geöffneten Fenster (Zeitkorrektur, Tag bearbeiten).

## 4. Rechenregeln

### 4.1 Netto-Anwesenheit (Arbeitszeit)

```
Referenz      = Feierabend, falls gesetzt, sonst aktuelle Uhrzeit
Brutto        = Referenz − Arbeitsbeginn
Eingetragen   = Σ (Bis − Von) geschlossener Pausen
              + (Referenz − Von) der laufenden Pause
Angerechnet   = max(Eingetragen, Mindestpause(Brutto))      (siehe 4.3)
Anwesenheit   = Brutto − Angerechnet
```

Die angerechnete Pause gilt sofort im laufenden Tag (nicht erst mit
Feierabend). Sie mindert Gesamtzeit und „Ungebucht"; Projektzähler werden
nicht gekürzt. Läuft ein Projekt durch eine nicht eingetragene Pause, wird
„Ungebucht" entsprechend negativ (Überbuchung); korrigiert wird bewusst
von Hand über ✎ (Wochenübersicht, Zusammenfassung und CSV rechnen mit den
Projektzeiten).

Gespeicherte Tage mit Arbeitsbeginn **und** Feierabend werden beim Start der
App und beim Import nach dieser Regel gerechnet: `totalSec` = Anwesenheit,
„Ungebucht" = max(0, Anwesenheit − Σ übrige Projekte); Projektzeiten
bleiben unverändert. Tage ohne Beginn oder Feierabend bleiben unverändert.

### 4.2 Ungebucht-Modell

| Zustand | Wert „Ungebucht" | Gesamtzeit |
|---|---|---|
| Mit Arbeitsbeginn | `Anwesenheit − Σ eigene Projekte` (abgeleitet, darf negativ sein) | Anwesenheit |
| Ohne Arbeitsbeginn | eigener Stoppuhr-Zähler | Summe aller Zähler |

- Negative Werte werden angezeigt (mit „−"), gespeichert wird `max(0, Wert)`.
- Mit Feierabend friert der Wert ein (Referenz fest, kein Zähler läuft weiter).
- Manuelle Korrektur von „Ungebucht" ist nur ohne Arbeitsbeginn möglich;
  Korrekturen erfolgen sonst über die eigenen Projekte.

### 4.3 Gesetzliche Mindestpause (ArbZG, gleitend)

Maßgeblich ist die Bruttoanwesenheit (Referenz − Arbeitsbeginn, Pausen
eingeschlossen).

| Bruttoanwesenheit | Mindestpause |
|---|---|
| bis 6:00 | 0 min |
| 6:00 – 6:30 | gleitend 0 → 30 min (Arbeitszeit bleibt 6:00) |
| 6:30 – 9:00 | 30 min |
| 9:00 – 9:15 | gleitend 30 → 45 min (Arbeitszeit bleibt 8:30) |
| über 9:15 (auch über 10 h) | 45 min |

Formel: `min(30 min, max(0, Brutto − 6 h)) + min(15 min, max(0, Brutto − 9 h))`.
Beispiele ohne eingetragene Pause: 7:00 → 6:30 · 6:10 → 6:00 · 6:40 → 6:10 ·
9:10 → 8:30 · 11:00 → 10:15. Mit 30 min eingetragener Pause: 9:20 → 8:35.

### 4.4 Feierabend-Prognose

```
Feierabend (Soll) = Arbeitsbeginn + kleinste Bruttoanwesenheit G mit
                    G − max(Eingetragen, Mindestpause(G)) ≥ Sollzeit
Stufe n h         = dasselbe für n h Arbeitszeit (6 / 9 / 10 h)
Restzeit          = Feierabend − Referenz
```
Beispiele ohne eingetragene Pause: 6 h → +6:00, 8 h → +8:30, 9 h → +9:45,
10 h → +10:45. Ist ein Feierabend eingetragen, wird dieser statt der
Prognose angezeigt.

### 4.5 Rundung in der Wochenübersicht

- Tageswert je Projekt: kaufmännisch auf volle Stunden (`round(sek / 3600)`).
- KW-Summe und Fußzeile: Summe der **gerundeten** Tageswerte; daneben die
  Summe der tatsächlichen Werte.

## 5. Datenformate

### 5.1 Konfiguration (`captains_log_config_v1`)

```json
{
  "projects": ["Projekt A", "Projekt B"],
  "co": ["CO-4711", ""],
  "sollSec": 28800,
  "pomo": { "focusMin": 25, "shortMin": 5, "longMin": 15, "maxCycles": 4,
            "sound": true, "autoStart": false }
}
```
`projects` enthält nur die eigenen Projekte (ohne „Ungebucht"). `co` ist
parallel zu `projects` (optional; fehlt es, sind alle CO leer). `pomo` ist
optional (ältere Konfigurationen ohne `pomo` → Standardwerte); Werte außerhalb
der Einstellbereiche werden begrenzt, ungültige ignoriert. `pomo` ist nicht
Teil des Logbuch-Exports.

### 5.2 Tageseintrag (in `captains_log_history_v1`)

```json
{
  "2026-12-07": {
    "totalSec": 27000,
    "projects": { "Ungebucht": 1800, "Projekt A": 25200 },
    "arbeitsbeginn": "07:30",
    "feierabend": "16:00",
    "pausen": [ { "von": "12:00", "bis": "12:30" } ]
  }
}
```
- Schlüssel: lokales Datum `JJJJ-MM-TT`.
- Uhrzeiten `HH:MM`, leer = nicht gesetzt; `bis` leer = laufende Pause.
- `projects` speichert Sekunden je Projektname.

### 5.3 Exportdatei

```json
{
  "version": 1,
  "type": "captains_log_full",
  "exportedAt": "2026-12-07T15:00:00.000Z",
  "sollSec": 28800,
  "co": { "Projekt A": "CO-4711", "Projekt B": "" },
  "days": { "JJJJ-MM-TT": { "…": "Tageseintrag wie 5.2" } }
}
```

`co` enthält die CO-Nummern aller Projekte aus den Einstellungen (auch
leere), Schlüssel ist der Projektname. Optional.

Ältere Wochendateien (`log_KWxx_jjjj.json`, mit `kw`, `year`, optional
`sollSec`) sind kompatibel: gültig ist jede Datei mit `version: 1` und einem
Objekt `days`.

## 6. Import-Regeln

1. Prüfen: gültiges JSON, `version === 1`, `days` vorhanden.
2. Analyse je Tag: **neu** (nicht in Historie), **unverändert** (alle Felder
   gleich: `totalSec`, `arbeitsbeginn`, `feierabend`, `pausen`, `projects`),
   **abweichend**.
3. Gibt es abweichende Tage: Rückfrage-Banner mit Datumsliste; „Ja,
   überschreiben" oder „Abbrechen". Sonst direkter Import.
4. Import überschreibt die betroffenen Tage vollständig. Eingehende Tage
   werden vor Analyse und Übernahme nach 4.1 gerechnet; ältere Dateien
   gelten daher nicht als abweichend, nur weil sie nach der alten Regel
   gerechnet sind.
5. Enthält die Datei den heutigen Tag, wird er als aktiver Stand geladen
   (Zähler, Arbeitsbeginn, Feierabend, Pausen inkl. laufender Pause).
   Projektnamen, die nicht in der Konfiguration stehen, werden als neue
   Projekte angehängt; die Meldung nennt sie.
5a. Enthält die Datei `co`, überschreiben deren Werte die CO-Nummern der
   gleichnamigen Projekte in den Einstellungen – auch mit leeren Werten
   (nach Schritt 5, also auch für dort neu angelegte Projekte). Namen, die
   nicht in den Einstellungen stehen, werden ignoriert. Die Meldung nennt die
   Anzahl geänderter CO-Nummern. Eine reine CO-Änderung löst keine
   Rückfrage aus.
6. Meldung: Wochendatei „KW xx / jjjj geladen", Vollexport „Logbuch
   TT.MM.JJJJ – TT.MM.JJJJ geladen"; danach „x neu · y unverändert ·
   z überschrieben", Anzahl Tage der Historie. Die Meldung bleibt stehen, bis
   der Tab erneut geöffnet wird.

## 7. Speicherzeitpunkte

Der heutige Tag wird in die Historie geschrieben und gespeichert bei:
Projektwechsel, Pausenänderung, Zeitkorrektur, Änderung von Arbeitsbeginn oder
Feierabend, Speichern der Einstellungen, Wechsel in die Wochenübersicht,
Export, Import sowie zusätzlich alle 60 s.

## 7a. Tageswechsel

Wechselt das Datum, während die App offen ist (auch nach Ruhezustand des
Rechners), gilt:

- **Vortag abschließen:** Ist kein Feierabend gesetzt, läuft der aktive
  Zähler bis 23:59, eine offene Pause endet um 23:59 und – sofern ein
  Arbeitsbeginn gesetzt ist – wird der Feierabend auf 23:59 gesetzt. 23:59
  statt 24:00, weil die Zeitfelder nur Uhrzeiten bis 23:59 darstellen. Ein
  bereits gesetzter Feierabend bleibt unverändert.
- **Neuer Tag:** beginnt leer – keine Zähler, kein Arbeitsbeginn, keine
  Pausen, „Ungebucht" aktiv. Liegt für den neuen Tag schon ein Eintrag in
  der Historie vor, wird er geladen.
- **Zähler ruhen bis zur ersten Bedienung** (Klick, Taste, Eingabe), wenn
  der Wechsel ohne Bedienung erkannt wurde (App über Nacht offen). Löst eine
  Bedienung den Wechsel aus (z. B. nach Ruhezustand), zählt sie bereits als
  erste Bedienung.
- Geprüft wird im Takt und vor jeder Bedienung, damit ein Klick nach dem
  Aufwachen nicht noch auf den Vortag gebucht wird.

## 8. Migration

Beim Start werden Daten unter den Altschlüsseln `zeiterfassung_history_v1` /
`zeiterfassung_config_v1` einmalig übernommen (sofern die neuen Schlüssel leer
sind); die Altschlüssel werden bei jedem Start entfernt.

## 9. Nicht-Ziele

- Kein Server, keine Synchronisation, keine Mehrbenutzung.
- Kein Mobilbetrieb.
- Keine Kopplung von Pomodoro und Projekt-Zählern.
- Kein Wochenende in der Vorschau der laufenden KW (nur Mo–Fr; an Wochenenden
  gebuchte Tage erscheinen trotzdem).

## 10. Vorgemerkte Anforderungen

Keine.
