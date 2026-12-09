# Captain's Log – Architektur

_Stand: Version 1.2.0 (09.12.2026). Abgeleitet aus dem Code in `app/`
(Nachfolger von `Zeiterfassung_architektur.md`)._

## 1. Aufbau

Kein Build, keine externen Abhängigkeiten. Lauffähig durch Öffnen von
`app/index.html` in Chrome (lokal, `file://`).

**Kein ES-Modul-System** (über `file://` von Chrome blockiert). Alle Module
sind klassische Skripte mit **gemeinsamem globalem Scope**: Top-Level-`let`,
`const` und `function` eines Moduls sind in allen anderen sichtbar.

## 2. Dateistruktur

Alle Dateien müssen im **selben Verzeichnis** liegen.

| Datei | Zeilen | Inhalt |
|---|---:|---|
| `index.html` | 330 | HTML-Gerüst aller Tabs und Fenster, `<link>` CSS, `<script src>` JS |
| `zeiterfassung.css` | 307 | Gesamtes Styling |
| `ze-state.js` | 31 | Globale Zustandsvariablen Projekt-Timer + Pomodoro |
| `ze-storage.js` | 123 | Konstanten/Schlüssel, Migration, Laden/Speichern Config und Historie, Wiederherstellung des heutigen Tages |
| `ze-timer.js` | 62 | Zeitmathematik (Ungebucht-Modell), Formatierung |
| `ze-az.js` | 645 | Button-Aufbau und Anzeige, Pause-Logik, Arbeitszeit-Tab, Historie aufräumen, Zeitkorrektur, Export, Import-Analyse |
| `ze-pomodoro.js` | 210 | Pomodoro-Logik, Warteschlange, Rendering, Ton |
| `ze-dayedit.js` | 208 | Fenster „Tag bearbeiten" |
| `ze-week.js` | 290 | Wochenübersicht, Import-Ablauf, HTML-Escaping |
| `ze-settings.js` | 164 | Einstellungen-Tab, Arbeitsbeginn/Feierabend-Handler |
| `ze-main.js` | 173 | Init/Bootstrap, Tab-Wechsel, Startbildschirm, Tastatur, Main-Loop |

**Ladereihenfolge** (in `index.html` festgelegt, verbindlich):

```
state → storage → timer → az → pomodoro → dayedit → week → settings → main
```

`ze-main.js` steht zuletzt, weil es beim Laden sofort Code ausführt
(Bootstrap, Main-Loop), der alle anderen Module voraussetzt.

## 3. Globaler Zustand

### 3.1 `ze-state.js`

```js
const UNBOOKED_LABEL = 'Ungebucht';
const PAUSE_IDX = -1;            // ungenutzt (Pause hat keinen acc-Slot)

let count    = 4;                // Anzahl Slots inkl. Ungebucht (Index 0)
let active   = 0;                // Index des laufenden Zählers
let labels   = [UNBOOKED_LABEL, 'Projekt 1', 'Projekt 2', 'Projekt 3'];
let acc      = [0,0,0,0];        // aufgelaufene ms je Slot (ohne laufendes Intervall)
let accTotal = 0;                // Σ acc
let startTs  = Date.now();       // Beginn des laufenden Intervalls
let settCount = 3, tempLabels = [];   // Einstellungen-Entwurf (nur eigene Projekte)
let adjustIdx = -1, accumDeltaSec = 0;// Zeitkorrektur-Fenster
let sollSec  = 8 * 3600;
let pausen   = [];               // [{von:'HH:MM', bis:'HH:MM'|''}]
let pauseActive = false;         // Pause-Pseudo-Button aktiv

const pomo = { focusMin:25, shortMin:5, longMin:15, maxCycles:4,
               sound:true, autoStart:false, phase:'focus', cycleNum:1,
               running:false, remainMs, totalMs, endTs:null };
let pendingJumpIdx = null;
```

### 3.2 Weitere Modul-Globale

| Modul | Variable | Zweck |
|---|---|---|
| `ze-storage.js` | `APP_VERSION` | Versionskonstante (`'1.2.0'`), derzeit nicht ausgewertet; About-Box ist fest im HTML |
| `ze-storage.js` | `HISTORY_KEY`, `CONFIG_KEY`, `MIGRATED_KEY`, `LEGACY_*_KEY` | Speicherschlüssel |
| `ze-storage.js` | `history` | `{ 'JJJJ-MM-TT': DayEntry }` – überdeckt `window.history` im Skriptbereich |
| `ze-storage.js` | `dirtyHistory` | Schreibbedarf für `flushHistory()` |
| `ze-az.js` | `histPendingKeys` | zum Löschen vorgemerkte Wochen |
| `ze-pomodoro.js` | `POMO_COLORS`, `POMO_LABELS`, `POMO_ICONS` | Darstellung je Phase |
| `ze-dayedit.js` | `dayEditState` | Entwurf des bearbeiteten Tages inkl. `_inputs` |
| `ze-week.js` | `pendingWeekImport` | Importdaten während Rückfrage |
| `ze-settings.js` | `tempAccSnapshot` | Zählerstände beim Umsortieren |
| `ze-main.js` | `tickCounter` | Zähler des Main-Loops |

### 3.3 Zeitmodell der Zähler

- Gebuchte Zeit je Slot = `acc[i]` + (falls `i === active` und keine Pause)
  `Date.now() − startTs`.
- `commitActive()` bucht das laufende Intervall auf `acc[active]` und setzt
  `startTs` neu. Muss vor jedem Wechsel von `active` und vor Änderungen an
  `acc` aufgerufen werden.
- Während `pauseActive` läuft kein Zähler; `commitActive()` setzt nur `startTs`.
- Ist ein Feierabend gesetzt, hält `freezeIfFeierabend()` im Tick `startTs`
  auf jetzt → kein Zuwachs.
- Slot 0 („Ungebucht") wird bei gesetztem Arbeitsbeginn nicht aus `acc[0]`,
  sondern abgeleitet berechnet (`projectMs(0)`, siehe `spec.md` 4.2).
  `acc[0]` bleibt dann unbenutzt stehen.

## 4. Persistenz (`ze-storage.js`)

| Schlüssel | Inhalt |
|---|---|
| `captains_log_config_v1` | `{ projects: [...eigene Projekte], sollSec }` – **keine** Pomodoro-Einstellungen |
| `captains_log_history_v1` | `{ 'JJJJ-MM-TT': DayEntry }` |
| `captains_log_migrated_v1` | `'1'` nach einmaliger Migration |
| `zeiterfassung_history_v1`, `zeiterfassung_config_v1` | Altschlüssel, werden migriert und bei jedem Start gelöscht |

```js
DayEntry = {
  totalSec,                         // Gesamtzeit in s
  projects: { [label]: seconds },   // inkl. 'Ungebucht' (≥ 0)
  arbeitsbeginn,                    // 'HH:MM' | ''
  feierabend,                       // 'HH:MM' | ''
  pausen: [{ von:'HH:MM', bis:'HH:MM'|'' }]
}
```

- `updateHistoryForToday()` schreibt den Live-Zustand (Zähler, Felder des
  Arbeitszeit-Tabs, Pausen) nach `history[todayKey()]` und setzt
  `dirtyHistory`. Ungebucht wird dabei auf `≥ 0` begrenzt.
- `flushHistory()` schreibt nur bei `dirtyHistory` nach `localStorage`.
- Arbeitsbeginn und Feierabend des heutigen Tages existieren als Zustand nur in
  den Eingabefeldern `#azStart` / `#azEnd`; Funktionen lesen sie direkt aus dem
  DOM.

## 5. Startablauf (`ze-main.js`)

1. `migrateLegacyKeys()`
2. `loadHistory()`
3. `bootstrapConfig()` (IIFE, in `try/catch`):
   - Config vorhanden → Labels/Sollzeit setzen, Startbildschirm ausblenden,
     `restoreTodayFromHistory()`, Buttons und Pomodoro rendern, Historie
     schreiben.
   - Keine Config → Startbildschirm bleibt sichtbar.
   - Ausnahme → Notfall-Zustand (Standardprojekte, Startbildschirm aus),
     damit der Main-Loop in jedem Fall erreicht wird.
4. Datumsanzeige, Listener für Startdatei-Eingabe, Tastatur.
5. Main-Loop starten, `renderPauseList()`, `updateDayPhaseBtn()`.

## 6. Main-Loop

`setInterval` alle **250 ms**; jeder Schritt einzeln in `try/catch`:

| Takt | Aktion |
|---|---|
| jeder Tick | `checkDayRollover(false)`, bei `dayIdle` `startTs` auf jetzt, `freezeIfFeierabend()`, `pomoTick()`, `updateDisplay()` (rendert auch Arbeitszeit-Ergebnisse und Pomodoro) |
| jeder Tick, wenn Korrekturfenster offen | `renderAdjDisplay()` |
| alle 16 Ticks (4 s), wenn Wochen-Tab aktiv | `updateHistoryForToday()`, `renderWeekView()` |
| alle 240 Ticks (60 s) | `updateHistoryForToday()`, `flushHistory()` |

Zusätzlich wird ereignisgesteuert gespeichert (siehe `spec.md` 7).
`checkDayRollover()` läuft außerdem vor jeder Bedienung (Capture-Listener
für `pointerdown`, `click`, `keydown`, `input`, `change`) und bei
`visibilitychange`, weil der Takt bei schlafendem Rechner ruht.

## 7. Abhängigkeiten zwischen Modulen

Wegen des gemeinsamen Scopes darf ein Modul Funktionen späterer Module
**zur Laufzeit** aufrufen, aber nicht **beim Laden**. Aktuelle
Querbezüge über die Ladereihenfolge hinweg:

| Aufrufer | Ruft | Definiert in |
|---|---|---|
| `ze-az.js` `appendProjBtn` | `escapeHtml` | `ze-week.js` |
| `ze-az.js` `onPauseBtnClick` | `onAzStartChange` | `ze-settings.js` |
| `ze-az.js` `updateDisplay` | `renderPomoDisplay` | `ze-pomodoro.js` |
| `ze-az.js` `setActiveUser` | `renderPomoDisplay` | `ze-pomodoro.js` |
| `ze-storage.js` `updateHistoryForToday` | `projectMs`, `totalMs` | `ze-timer.js` |
| `ze-week.js` | `validateWeekFile`, `analyzeWeekFile`, `mergeWeekFileIntoHistory`, `loadTodayAsActiveState` | `ze-az.js` |
| `ze-main.js` `applyWeekFileAsStartup` | `validateWeekFile`, `mergeWeekFileIntoHistory` | `ze-az.js` |
| `ze-settings.js` `openEinstellungen` | `renderHistList` | `ze-az.js` |

**Beim Laden ausgeführter Code** (setzt vorhandenes DOM voraus; Skripte stehen
am Ende von `<body>`):

| Modul | Aktion |
|---|---|
| `ze-az.js` | Klick-außerhalb-Listener für `#adjustModal` |
| `ze-dayedit.js` | Klick-außerhalb-Listener für `#dayEditModal` |
| `ze-week.js` | `change`-Listener für `#weekFileInp` |
| `ze-main.js` | Bootstrap, Startdatei-Listener, Tastatur-Listener, Main-Loop |

Doppelte Logik: ISO-Woche wird in `isoWeek()` (`ze-week.js`) und
`isoWeekWithMonday()` (`ze-az.js`) getrennt berechnet.

## 8. Funktionsverzeichnis (130 Funktionen inkl. Bootstrap-IIFE)

### `ze-storage.js`

| Funktion | Beschreibung |
|---|---|
| `migrateLegacyKeys()` | Altschlüssel einmalig übernehmen, Altschlüssel bei jedem Start löschen |
| `loadHistory()` | Historie aus `localStorage` lesen |
| `flushHistory()` | Historie schreiben, wenn `dirtyHistory` |
| `loadConfig()` | Config lesen; `null` wenn nicht vorhanden/ungültig |
| `saveConfig()` | eigene Projekte, Sollzeit und Pomodoro-Einstellungen speichern |
| `todayKey()` | lokales Datum `JJJJ-MM-TT` |
| `updateHistoryForToday()` | Live-Zustand nach `history[heute]` |
| `restoreTodayFromHistory()` | heutigen Tag in Zähler/Felder laden (Arbeitsbeginn, Feierabend, Pausen immer übernommen, auch leer); unbekannte Projekte überspringen; `pauseActive` aus offener Pause rekonstruieren |

### `ze-timer.js`

| Funktion | Beschreibung |
|---|---|
| `elapsedNow()` | ms seit `startTs` |
| `calcAnwesenheitMs()` | Netto-Anwesenheit in ms; `null` ohne Arbeitsbeginn |
| `projectMs(i)` | aktueller Wert von Slot `i` in ms (Slot 0 ggf. abgeleitet, darf negativ sein) |
| `totalMs()` | Gesamtzeit in ms |
| `commitActive()` | laufendes Intervall auf `acc[active]` buchen |
| `fmt(ms)` | `HH:MM:SS`, negativ → 0 |
| `fmtSec(s, sign)` | `HH:MM:SS` mit „−" bzw. optional „+" |
| `fmtTod(sec)` | Uhrzeit `HH:MM` (modulo 24 h) |
| `parseTime(s)` | `'HH:MM'` → Sekunden seit Mitternacht |
| `nowSec()` | aktuelle Uhrzeit in Sekunden seit Mitternacht |
| `secToHHMM(s)` | Sekunden → `HH:MM` |

### `ze-az.js`

| Funktion | Beschreibung |
|---|---|
| `buildButtons()` | Button-Liste neu aufbauen (Ungebucht, Pause, Projekte) |
| `appendProjBtn(c, i, isUnbooked, isUserProj)` | Projekt-Button + ✎ (Ungebucht-✎ erhält `id="ubEditBtn"`) |
| `appendPauseBtn(c)` | Pause-Pseudo-Button |
| `syncActiveButtonClass()` | Hervorhebung des aktiven Buttons |
| `updateDisplay()` | alle Zähler, Gesamtzeit, Sperre Ungebucht-✎, Arbeitszeit, Pomodoro rendern |
| `pauseCounterMs()` | Pausensumme aus Pausenliste |
| `onPauseBtnClick()` | Pause starten/beenden (siehe `spec.md` 3.2) |
| `setActiveInternal(i)` | Zählerwechsel, schließt offene Pause, speichert |
| `setActiveUser(i)` | Klick-Handler Projekt-Button |
| `toggleCard(hdr)` | Karte auf-/zuklappen |
| `askHardReset()` / `cancelReset()` / `doHardReset()` | Komplett-Reset mit Rückfrage |
| `addPause()` / `removePause(i)` / `updatePause(i,f,v)` | Pausenliste bearbeiten; `pauseActive` nachführen |
| `renderPauseList()` | Pausenliste rendern |
| `legalPauseSec(workSec)` | gesetzliche Mindestpause (0/30/45 min) |
| `calcAz()` | Arbeitszeit-Kennzahlen (Feierabend, Restzeit, Stufen, Anwesenheit) |
| `renderAzResults()` | Ergebnisbereich Arbeitszeit-Tab |
| `groupHistoryByWeek()` | Historie nach ISO-KW gruppieren |
| `renderHistList()` / `onHistCheck()` | Wochenliste „Historie aufräumen" |
| `askHistDelete()` / `cancelHistDelete()` / `doHistDelete()` | Wochen löschen mit Rückfrage |
| `openAdjust(i)` / `closeAdjust()` | Zeitkorrektur-Fenster |
| `getAdjInputSec()` | Eingabewert in s |
| `adjApplyOp(sign)` | Änderung vormerken (Ergebnis ≥ 0) |
| `renderAdjDisplay()` | Aktuell/Vorschau/Delta anzeigen |
| `applyAdjust()` | Korrektur auf `acc` anwenden, speichern |
| `dl(blob, name)` | Download auslösen |
| `isoWeekWithMonday(dateStr)` | ISO-Jahr, -Woche und Montag |
| `buildFullExport()` | Exportobjekt aus gesamter Historie |
| `exportFullFile()` | Export speichern und herunterladen |
| `validateWeekFile(data)` | Importdatei prüfen; Fehlertext oder `null` |
| `daysEqualField(a,b,field)` | ungenutzt |
| `daysEqual(a,b)` | tiefer Vergleich zweier Tageseinträge |
| `analyzeWeekFile(data)` | Tage einteilen: neu / unverändert / abweichend |
| `mergeWeekFileIntoHistory(data)` | Tage in Historie schreiben (überschreibend) |
| `loadTodayAsActiveState()` | importierten heutigen Tag als Live-Zustand laden: unbekannte Projektnamen als neue Projekte anhängen (Config speichern), dann `restoreTodayFromHistory()`; Rückgabe Liste neuer Projekte bzw. `null` |

### `ze-pomodoro.js`

| Funktion | Beschreibung |
|---|---|
| `pomoPhaseMs()` | Dauer der aktuellen Phase |
| `pomoResetTimer()` | aktuelle Phase zurücksetzen (gestoppt) |
| `pomoRestartCycle()` | Fokus, Zyklus 1, gestoppt |
| `pomoToggle()` | Start/Pause |
| `pomoAdvance()` | nächste Phase; Auto-Start oder Halt |
| `pomoTick()` | Restzeit aktualisieren, Phasenende behandeln |
| `generateQueue()` | Phasenfolge bis zur nächsten langen Pause |
| `queueItemLabel(it)` | Bezeichnung eines Eintrags |
| `queueItemDurationMs(it)` | ungenutzt |
| `queueItemDurationLabel(it)` | Dauer als Text |
| `renderPomoQueue()` | Warteschlange rendern |
| `jumpToQueueItem(idx)` / `cancelJump()` / `confirmJump()` | Sprung mit Rückfrage |
| `renderPomoDisplay()` | Countdown, Phase, Ring, Warteschlange |
| `applyPomoConfig(cfg)` | gespeicherte Pomodoro-Einstellungen übernehmen (Grenzen aus `POMO_LIMITS`) |
| `pomoSett(key, dir)` | Einstellwert ändern (mit Grenzen), Config speichern |
| `pomoToggleBool(key)` | Ton/Auto-Start umschalten, Config speichern |
| `renderPomoSettings()` | Einstellwerte anzeigen |
| `beep()` | Ton per Web Audio API |

### `ze-dayedit.js`

| Funktion | Beschreibung |
|---|---|
| `calcDayEditUngebucht()` | Ungebucht des Tages (s, negativ möglich) oder `null` ohne Beginn/Ende |
| `_dayEditSyncUngebucht()` | Ungebucht nach Änderungen nachführen |
| `openDayEdit(dateStr)` | Fenster öffnen (nicht für heute); leere Vorgaben für neue Tage |
| `renderDayEditProjects()` | Projektzeilen rendern |
| `dayEditOnInputChange(i, v)` | Zeiteingabe je Projekt merken |
| `dayEditApplyOp(i, sign)` | +/− auf Projekt anwenden (Slot 0 gesperrt) |
| `renderDayEditPausen()` | Pausen rendern |
| `dayEditAddPause()` / `dayEditRemovePause(i)` / `dayEditUpdatePause(i,f,v)` | Pausen bearbeiten |
| `updateDayEditTotal()` | Gesamtzeit anzeigen |
| `saveDayEdit()` | Tag in Historie schreiben |
| `closeDayEdit()` | Fenster schließen |

### `ze-week.js`

| Funktion | Beschreibung |
|---|---|
| `secToHH00(sec)` | gerundete Stunden `HH:00` |
| `secToHMM(sec)` | `H:MM` |
| `isoWeek(dateStr)` | ISO-Jahr und -Woche |
| `isoKey(w)` / `isoLabel(w)` | Sortierschlüssel / Beschriftung „KW xx / jjjj" |
| `dayInfo(dateStr)` | Wochentagskürzel und `TT.MM.` |
| `escapeHtml(s)` | HTML-Escaping (global genutzt) |
| `handleWeekFile(file)` | Import lesen, prüfen, analysieren; ggf. Rückfrage |
| `applyWeekImport(data)` | Import anwenden, heutigen Tag laden |
| `importDateRange(data)` | Zeitraum der Tage einer Import-Datei als Text |
| `showWeekConfirm(analysis)` | Rückfrage-Banner |
| `confirmWeekImport()` / `cancelWeekImport()` | Banner bestätigen/abbrechen |
| `renderWeekSummary(res)` | Statuszeile der Wochenübersicht; Grundzustand (`null`) nur beim Wechsel in den Tab, damit Import- und Exportmeldungen stehen bleiben |
| `fmtDayCell(sec)` / `fmtSumCell(actual, rounded)` | Zellinhalt |
| `getWeekMondayToFriday(dateStr)` | Datumsschlüssel Mo–Fr der KW |
| `ensureCurrentWeekStubs()` | 0-Einträge Mo–gestern der laufenden KW |
| `renderWeekView()` | Tabelle aufbauen |

### `ze-settings.js`

| Funktion | Beschreibung |
|---|---|
| `openEinstellungen()` | Entwurf aus aktuellem Zustand, Historienliste rendern |
| `renderSettingsUI()` | Projektzeilen mit ↑/↓ |
| `moveProject(i, dir)` | Reihenfolge tauschen (inkl. Zählerständen) |
| `readTempInputs()` | Eingabefelder in Entwurf übernehmen |
| `changeSettCount(d)` | Anzahl ändern (mindestens 1, ohne Obergrenze) |
| `saveSettings()` | Entwurf übernehmen, Buttons neu aufbauen, speichern |
| `onSollInput()` | Sollzeit übernehmen und speichern |
| `onAzStartChange()` / `onAzEndChange()` | Handler Arbeitsbeginn/Feierabend |
| `clearFeierabend()` | Feierabend zurücknehmen |
| `applyFeierabend()` | einfrieren (`commitActive()`, `startTs = jetzt`) |
| `freezeIfFeierabend()` | im Tick einfrieren, solange Feierabend gesetzt |
| `onDayPhaseBtn()` / `updateDayPhaseBtn()` | kombinierter Button Arbeitsbeginn/Feierabend |

### `ze-main.js`

| Funktion | Beschreibung |
|---|---|
| `bootstrapConfig()` | (IIFE) Start mit gespeicherter Config, mit Notfall-Rückfall |
| `showView(name)` | Tab wechseln, tab-spezifisch rendern/speichern |
| `triggerStartupLoad()` | Dateiauswahl Startbildschirm |
| `startWithDefaults()` | Start mit Standard |
| `applyWeekFileAsStartup(data)` | Projekte/Sollzeit/Historie aus Datei |
| `renderDateDisplay()` | Datumszeile unter dem Titel |
| `checkDayRollover(fromInteraction)` | Datumswechsel erkennen (`currentDayKey`), dann `closeDay()` + `startNewDay()`; ohne Bedienung `dayIdle` setzen |
| `endDayIdle()` | erste Bedienung nach Tageswechsel: `dayIdle` aufheben, Zähler ab jetzt |
| `closeDay(dateKey)` | Vortag um 23:59 abschließen und in die Historie schreiben |
| `startNewDay()` | aktiven Stand leeren, ggf. vorhandenen Eintrag für heute laden, UI neu aufbauen |

## 9. Leitfaden für Erweiterungen

- **Neue Funktion** in das fachlich passende Modul; neues Modul nur bei klar
  abgegrenztem Bereich. Neues Modul als `<script src>` **vor** `ze-main.js`
  eintragen und in Abschnitt 2 und 8 ergänzen.
- **Beim Laden** keinen Code ausführen, der Funktionen späterer Module
  benötigt; Initialisierung gehört nach `ze-main.js`.
- **Persistenzänderung:** neuen Schlüssel mit Suffix `_v2` anlegen und
  Migration in `migrateLegacyKeys()` ergänzen; Exportformat über `version`
  kennzeichnen und `validateWeekFile()` anpassen.
- **Zählerzustand** nur über `commitActive()` ändern; danach
  `updateHistoryForToday()` + `flushHistory()`.
- **Namenskonflikte** vermeiden: globaler Scope ist gemeinsam (vorhandene
  Globale siehe Abschnitt 3).
- Nach Änderungen: `node --check app/*.js`, manueller Test in Chrome
  (`file://`), `docs/stand.md` aktualisieren.

## 10. Technische Lehren

- `bootstrapConfig` muss in `try/catch` laufen; eine Ausnahme dort verhinderte
  früher den Start des Main-Loops (Zähler liefen nicht).
- Bei unbekannten Projektnamen in der Historie mit `continue` überspringen,
  nicht mit `return` abbrechen.
- `pauseActive` vor der Rekonstruktion aus `pausen` immer auf `false` setzen.
- Eine beim Schließen der App offene Pause bleibt nach dem Neustart offen
  (gewollt).
- Speichern alle 60 s plus ereignisgesteuert statt jede Sekunde.
