# Captain's Log

Persönliche Zeiterfassung im Browser: Projektzeiten, Arbeitszeit und Pausen,
Pomodoro, Wochenübersicht. Läuft in Chrome lokal (`file://`) oder online
über GitHub Pages – ohne eigenen Server, Build oder externe Abhängigkeiten.
Oberfläche deutsch.

**Version:** 1.2.1 (Release-Stand im Branch `release`) · **Zielplattform:** Chrome unter Windows 11

## Funktionen

- **Erfassung:** Projekt-Buttons (fest: „Ungebucht", „☕ Pause"; dazu beliebig
  viele eigene Projekte), Live-Zähler, Zeitkorrektur je Projekt (+/−),
  kombinierter Button Arbeitsbeginn/Feierabend, Pomodoro mit Warteschlange,
  Timer-Reset und Zyklus-Neustart
- **Arbeitszeit:** Sollarbeitszeit, Arbeitsbeginn, Feierabend, Pausenliste,
  Feierabend-Prognose inkl. gesetzlicher Mindestpause (ArbZG),
  informative Feierabend-Tabelle für 6/9/10 h
- **Wochenübersicht:** eine ISO-Kalenderwoche je Ansicht, Blättern mit
  „‹ vorherige“ / „nächste ›“ / „Heute“; Tabelle Projekte × Tage,
  auf volle Stunden gerundete und tatsächliche Zeiten, laufende KW immer Mo–Fr,
  rückwirkendes Bearbeiten einzelner Tage, Logbuch-Import/-Export (JSON)
- **Zusammenfassung** (eigener Tab): Kalenderwochen per Checkbox wählen,
  Tabelle Projekt × CO × KW mit Summen, gerundet (h) oder minutengenau
  (hh:mm), CSV-Export für Excel (`KW41-KW44_2026.csv`)
- **Einstellungen:** Projekte benennen, CO-Nummer vergeben, sortieren,
  Anzahl festlegen;
  Historie wochenweise löschen; Komplett-Reset

## Start

**Online:** <https://chufuxp.github.io/CaptainsLog/app/> – zeigt das zuletzt
freigegebene Release (Branch `release`), nicht den Entwicklungsstand.

**Lokal:**

1. Ordner `app/` vollständig herunterladen – alle Dateien müssen im selben
   Verzeichnis liegen.
2. `app/index.html` per Doppelklick in Chrome öffnen.

Erster Start: vorhandenes Logbuch (.json) laden oder mit Standard starten.

**Online und lokal haben getrennte Daten.** Der Browser speichert je
Herkunft (`file://…` bzw. `https://chufuxp.github.io`); übertragen lässt
sich nur per Logbuch-Export und -Import. Wer beide nutzt, sollte vor dem
Wechsel exportieren und auf der anderen Seite importieren, sonst laufen die
Daten auseinander.

## Daten und Sicherung

- Speicherung ausschließlich im `localStorage` des Browsers:
  - `captains_log_config_v1` – Projektnamen, CO-Nummern, Sollzeit, Pomodoro-Einstellungen
  - `captains_log_history_v1` – Tageshistorie
  - `captains_log_migrated_v1` – Merker der einmaligen Schlüssel-Migration
- Sicherung: Wochenübersicht → „💾 Logbuch exportieren"
  → `captains_log_export_JJJJ-MM-TT.json`
- Wiederherstellung: Startbildschirm („📂 Logbuch laden") oder
  Wochenübersicht → „📂 Logbuch importieren"

Die Daten verlassen den Rechner nicht – auch online liefert GitHub nur die
App-Dateien aus; erfasste Zeiten bleiben im Browser. Ein Löschen der Browserdaten löscht
auch das Logbuch – regelmäßig exportieren.

## Repository-Struktur

```
CaptainsLog/
├── README.md
├── app/
│   ├── index.html          HTML-Gerüst, lädt CSS und JS
│   ├── zeiterfassung.css   gesamtes Styling
│   └── ze-*.js             10 Module (state, storage, timer, az, pomodoro,
│                           dayedit, week, summary, settings, main)
└── docs/
    ├── spec.md             Anforderungen und Rechenregeln
    ├── architektur.md      Aufbau, Module, Funktionsverzeichnis
    └── stand.md            Stand, Historie, bekannte Punkte
```

## Entwicklung

- Vanilla HTML/CSS/JS, keine Bibliotheken oder Frameworks.
- Keine ES-Module (unter `file://` von Chrome blockiert) → klassische
  `<script src>`-Tags mit gemeinsamem globalem Scope.
- Verbindliche Ladereihenfolge:
  `state → storage → timer → az → pomodoro → dayedit → week → summary → settings → main`
- Syntaxprüfung: `node --check app/*.js`
- Stil aller Apps des Autors einheitlich: dunkles Theme, dunkelrote Akzente,
  Segoe UI.

### Arbeitsweise

- Eine Aufgabe je Arbeitsgang (Funktion einbauen, Fehler beheben, Bereich
  überarbeiten).
- Anforderungen schärfen, umsetzen und Fehler beheben sind getrennte Schritte.
- Nach jeder Änderung `docs/stand.md` und bei Strukturänderungen
  `docs/architektur.md` aktualisieren; neue Anforderungen in `docs/spec.md`.

### Dokumentation

- [Anforderungen](docs/spec.md)
- [Architektur](docs/architektur.md)
- [Stand](docs/stand.md)

## Lizenz

Keine Lizenz. Es gilt das Urheberrecht des Autors (Maik Lindemann);
alle Rechte vorbehalten.
