// ═══════════════════════════════════════════════════════════
// PROJECT TIMER STATE
// ═══════════════════════════════════════════════════════════
const UNBOOKED_LABEL = 'Ungebucht';

let count    = 4;
let active   = 0;            // 0 = Ungebucht initial
let labels   = [UNBOOKED_LABEL, 'Projekt 1', 'Projekt 2', 'Projekt 3'];
let cos      = ['', '', '', ''];   // CO-Nummer je Slot (parallel zu labels; Ungebucht immer '')
let acc      = [0,0,0,0];
let accTotal = 0;
let startTs  = Date.now();
let settCount = 3, tempLabels = [];   // settCount zählt nur User-Projekte (ohne Ungebucht)
let adjustIdx = -1, accumDeltaSec = 0;
let sollSec  = 8 * 3600;
let pausen   = [];
let pauseActive = false;     // true wenn Pause-Button aktiv (Pseudo-Aktiv-Zustand)

// ── Pomodoro State ────────────────────────────────────────
const pomo = {
  focusMin:25, shortMin:5, longMin:15, maxCycles:4,
  sound:true, autoStart:false,
  phase:'focus',
  cycleNum:1,
  running:false,
  remainMs:25*60000,
  totalMs:25*60000,
  endTs:null,
};
let pendingJumpIdx = null;

