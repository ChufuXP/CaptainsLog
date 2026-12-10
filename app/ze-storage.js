// ═══════════════════════════════════════════════════════════
// LOCALSTORAGE (Config + Historie)
// ═══════════════════════════════════════════════════════════
const APP_VERSION = '1.4.0';
const APP_DATE    = '10.12.2026';   // Stand der Version (About-Box)
const HISTORY_KEY = 'captains_log_history_v1';
const CONFIG_KEY  = 'captains_log_config_v1';
const MIGRATED_KEY = 'captains_log_migrated_v1';
const LEGACY_HISTORY_KEY = 'zeiterfassung_history_v1';
const LEGACY_CONFIG_KEY  = 'zeiterfassung_config_v1';
let history = {};
let dirtyHistory = false;

function migrateLegacyKeys(){
  try{
    const alreadyMigrated = !!localStorage.getItem(MIGRATED_KEY);

    if(!alreadyMigrated){
      // Erstmalige Migration: alte Daten in neue Keys übernehmen, falls neue noch leer
      if(!localStorage.getItem(HISTORY_KEY)){
        const legacy = localStorage.getItem(LEGACY_HISTORY_KEY);
        if(legacy) localStorage.setItem(HISTORY_KEY, legacy);
      }
      if(!localStorage.getItem(CONFIG_KEY)){
        const legacy = localStorage.getItem(LEGACY_CONFIG_KEY);
        if(legacy) localStorage.setItem(CONFIG_KEY, legacy);
      }
      localStorage.setItem(MIGRATED_KEY, '1');
    }

    // Konsequentes Aufräumen: alte Keys werden bei jedem Start entfernt,
    // falls eine ältere App-Version sie wieder erzeugt hat.
    localStorage.removeItem(LEGACY_HISTORY_KEY);
    localStorage.removeItem(LEGACY_CONFIG_KEY);
  }catch(e){}
}

function loadHistory(){
  try{
    const raw = localStorage.getItem(HISTORY_KEY);
    if(raw){ const p = JSON.parse(raw); if(p && typeof p === 'object') history = p; }
  }catch(e){ history = {}; }
  // Pausenregel (spec 4.1) auf gespeicherte Tage mit Beginn und Feierabend
  // anwenden. Idempotent: nach der ersten Anpassung ändert sich nichts mehr.
  let changed = false;
  for(const day of Object.values(history)) if(normalizeDayPause(day)) changed = true;
  if(changed){ dirtyHistory = true; flushHistory(); }
}
function flushHistory(){
  if(!dirtyHistory) return;
  try{ localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); dirtyHistory = false; }catch(e){}
}

// Config: { projects: [...], co: [...] (parallel zu projects), sollSec: N, pomo: {focusMin, shortMin, longMin, maxCycles, sound, autoStart} }
function loadConfig(){
  try{
    const raw = localStorage.getItem(CONFIG_KEY);
    if(!raw) return null;
    const p = JSON.parse(raw);
    if(p && Array.isArray(p.projects) && p.projects.length){
      return { projects: p.projects, co: Array.isArray(p.co) ? p.co : [],
               sollSec: Number(p.sollSec)||8*3600,
               pomo: (p.pomo && typeof p.pomo === 'object') ? p.pomo : null };
    }
  }catch(e){}
  return null;
}
function saveConfig(){
  try{
    // Nur User-Projekte speichern (Index 1..count-1), Ungebucht-Slot 0 wird automatisch ergänzt
    const data = { projects: labels.slice(1, count),
      co: labels.slice(1, count).map((_,i) => cos[i+1] || ''), sollSec,
      pomo: { focusMin:pomo.focusMin, shortMin:pomo.shortMin, longMin:pomo.longMin,
              maxCycles:pomo.maxCycles, sound:pomo.sound, autoStart:pomo.autoStart } };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(data));
  }catch(e){}
}
// CO-Nummer: Freitext, getrimmt, höchstens 20 Zeichen; leer erlaubt
const CO_MAXLEN = 20;
function cleanCo(v){ return String(v ?? '').trim().slice(0, CO_MAXLEN); }
// CO eines Projektnamens aus den Einstellungen; '' für Ungebucht und
// Projekte, die nicht (mehr) in den Einstellungen stehen
function coOf(name){ const i = labels.indexOf(name); return i > 0 ? (cos[i] || '') : ''; }

// CO-Nummern aus einer Logbuch-Datei übernehmen ({ name: co }); überschreibt
// vorhandene Werte (auch mit leer). Nur für Projekte in den Einstellungen.
// Rückgabe: Anzahl geänderter CO-Nummern.
function applyCoFromFile(data){
  if(!data || !data.co || typeof data.co !== 'object' || Array.isArray(data.co)) return 0;
  let changed = 0;
  for(const [name, co] of Object.entries(data.co)){
    const i = labels.indexOf(name);
    if(i <= 0) continue;
    const v = cleanCo(co);
    if((cos[i] || '') !== v){ cos[i] = v; changed++; }
  }
  return changed;
}

function todayKey(){
  const d = new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
// dateKey optional: abweichendes Datum (Abschluss des Vortags beim Tageswechsel)
function updateHistoryForToday(dateKey){
  const k = dateKey || todayKey();
  const projects = {};
  for(let i=0;i<count;i++){
    const ms = projectMs(i);
    // Ungebucht (i=0) darf im Speicher nicht negativ sein
    projects[labels[i]] = i===0 ? Math.max(0, Math.floor(ms/1000)) : Math.floor(ms/1000);
  }
  const arbeitsbeginn = document.getElementById('azStart')?.value || '';
  const feierabend    = document.getElementById('azEnd')?.value || '';
  const pausenClean = pausen.filter(p => p.von).map(p => ({von:p.von, bis:p.bis||''}));
  history[k] = {
    totalSec: Math.floor(totalMs()/1000),
    projects,
    arbeitsbeginn,
    feierabend,
    pausen: pausenClean
  };
  dirtyHistory = true;
}
function restoreTodayFromHistory(){
  // startTs IMMER zurücksetzen (auch wenn nichts wiederhergestellt wird)
  startTs = Date.now();
  pauseActive = false;
  const k = todayKey();
  const h = history[k];
  if(!h || !h.projects) return;
  const restored = Array(count).fill(0);
  let total = 0;
  for(const [name, sec] of Object.entries(h.projects)){
    const idx = labels.indexOf(name);
    if(idx === -1) continue;   // Unbekanntes Projekt überspringen (kein harter Abbruch mehr)
    restored[idx] = sec * 1000;
    total += sec * 1000;
  }
  acc = restored; accTotal = total;
  // Arbeitsbeginn, Feierabend und Pausen immer übernehmen (auch leere Werte),
  // damit beim Import des heutigen Tages kein alter Stand stehen bleibt
  const startInp = document.getElementById('azStart');
  if(startInp) startInp.value = h.arbeitsbeginn || '';
  const endInp = document.getElementById('azEnd');
  if(endInp) endInp.value = h.feierabend || '';
  pausen = Array.isArray(h.pausen) ? h.pausen.map(p => ({von:p.von||'', bis:p.bis||''})) : [];
  // pauseActive aus offener Pause rekonstruieren
  pauseActive = pausen.some(p => p.von && !p.bis);
}

