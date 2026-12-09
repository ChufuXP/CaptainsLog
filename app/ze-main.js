// ═══════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════
migrateLegacyKeys();
loadHistory();

// Config aus localStorage lesen und anwenden; wenn nicht vorhanden → Overlay zeigen
(function bootstrapConfig(){
  try{
    const cfg = loadConfig();
    if(cfg){
      // cfg.projects sind die USER-Projekte (ohne Ungebucht)
      const userProjects = cfg.projects;  // keine Obergrenze
      labels = [UNBOOKED_LABEL, ...userProjects.map((p,i)=>(String(p).trim()||`Projekt ${i+1}`).slice(0,28))];
      cos = ['', ...userProjects.map((_,i) => cleanCo(cfg.co[i]))];
      count = labels.length;
      acc = Array(count).fill(0);
      accTotal = 0;
      active = 0;  // immer Ungebucht initial
      sollSec = cfg.sollSec || 8*3600;
      applyPomoConfig(cfg.pomo);
      const solInp = document.getElementById('sollTimeInp');
      if(solInp) solInp.value = secToHHMM(sollSec);
      document.getElementById('startupOverlay').classList.add('hidden');
      restoreTodayFromHistory();
      buildButtons();
      renderPomoSettings();
      renderPomoDisplay();
      updateHistoryForToday();
      flushHistory();
    }
  }catch(e){
    console.error('bootstrapConfig Fehler:', e);
    // Defensive Wiederherstellung: minimaler funktionierender Zustand
    try{
      if(!Array.isArray(labels) || labels.length === 0 || labels[0] !== UNBOOKED_LABEL){
        labels = [UNBOOKED_LABEL, 'Projekt 1', 'Projekt 2', 'Projekt 3'];
      }
      count = labels.length;
      if(!Array.isArray(acc) || acc.length !== count) acc = Array(count).fill(0);
      accTotal = acc.reduce((s,v)=>s+(v||0),0);
      active = 0;
      pauseActive = false;
      startTs = Date.now();
      document.getElementById('startupOverlay').classList.add('hidden');
      buildButtons();
    }catch(e2){ console.error('bootstrap recovery Fehler:', e2); }
  }
})();

function renderDateDisplay(){
  document.getElementById('dateDisplay').textContent =
    new Date().toLocaleDateString('de-DE',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
}
renderDateDisplay();
document.getElementById('abVersion').textContent = APP_VERSION;
document.getElementById('abDate').textContent    = APP_DATE;

// ═══════════════════════════════════════════════════════════
// TAGESWECHSEL
// ═══════════════════════════════════════════════════════════
// Datum, zu dem der aktive Stand gehört.
let currentDayKey = todayKey();
// true nach einem Tageswechsel ohne Bedienung: kein Zähler läuft, bis zur
// ersten Bedienung (sonst zählte „Ungebucht" die Nacht mit).
let dayIdle = false;

// Prüft, ob das Datum gewechselt hat. Wenn ja: Vortag abschließen und den
// neuen Tag leer beginnen. Aufruf im Takt und vor jeder Bedienung, weil der
// Takt bei schlafendem Rechner ruht und ein Klick sonst zuerst käme.
// fromInteraction: true, wenn eine Bedienung die Prüfung auslöst – dann
// beginnt der neue Tag sofort, sonst erst mit der ersten Bedienung.
function checkDayRollover(fromInteraction){
  const newKey = todayKey();
  if(newKey === currentDayKey) return false;
  const oldKey = currentDayKey;
  currentDayKey = newKey;
  closeDay(oldKey);
  startNewDay();
  dayIdle = !fromInteraction;
  return true;
}

// Erste Bedienung nach einem Tageswechsel: Zähler ab jetzt laufen lassen.
function endDayIdle(){
  if(!dayIdle) return;
  dayIdle = false;
  startTs = Date.now();
}

// Schließt den Vortag um 23:59 ab (kleinste Einheit der Zeitfelder):
// laufender Zähler bis 23:59, offene Pause endet 23:59, Feierabend 23:59
// (nur mit Arbeitsbeginn). Ein bereits gesetzter Feierabend bleibt.
function closeDay(dateKey){
  const [y,m,d] = dateKey.split('-').map(Number);
  const cutoffTs = new Date(y, m-1, d, 23, 59, 0).getTime();
  const startInp = document.getElementById('azStart');
  const endInp   = document.getElementById('azEnd');
  if(!endInp.value){
    if(!pauseActive){
      const e = Math.max(0, cutoffTs - startTs);
      acc[active] += e; accTotal += e;
    }
    for(const p of pausen){ if(p.von && !p.bis) p.bis = '23:59'; }
    pauseActive = false;
    if(startInp.value) endInp.value = '23:59';
  }
  startTs = Date.now();   // ab hier keine Zeit mehr für den Vortag
  updateHistoryForToday(dateKey);
  dirtyHistory = true;
  flushHistory();
}

// Neuer Tag: alles leer, Ungebucht aktiv. Liegt für heute schon ein Eintrag
// vor (z. B. vorab über „Tag bearbeiten" angelegt), wird er geladen.
function startNewDay(){
  acc = Array(count).fill(0); accTotal = 0;
  active = 0;
  pausen = [];
  document.getElementById('azStart').value = '';
  document.getElementById('azEnd').value   = '';
  restoreTodayFromHistory();   // setzt startTs und pauseActive
  renderDateDisplay();
  // Buttons nicht neu aufbauen: Projekte ändern sich nicht, und ein Klick,
  // der die Prüfung ausgelöst hat, muss seinen Button noch treffen
  syncActiveButtonClass();
  renderPauseList();
  renderAzResults();
  updateDayPhaseBtn();
  updateDisplay();
  updateHistoryForToday();
  flushHistory();
  if(document.getElementById('viewWoche').classList.contains('active')){
    renderWeekSummary(null); renderWeekView();
  }
}

// Vor jeder Bedienung prüfen (Capture-Phase: läuft vor den Handlern)
for(const type of ['pointerdown','click','keydown','input','change']){
  document.addEventListener(type, ()=>{
    try{ checkDayRollover(true); endDayIdle(); }catch(e){ console.error('Tageswechsel Fehler:', e); }
  }, true);
}
document.addEventListener('visibilitychange', ()=>{
  if(!document.hidden){ try{ checkDayRollover(false); }catch(e){ console.error('Tageswechsel Fehler:', e); } }
});

// ── Helpers (Duplikate unten entfernt) ────────────────────

// ═══════════════════════════════════════════════════════════
// TAB-SWITCHING
// ═══════════════════════════════════════════════════════════
function showView(name){
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view'+name).classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab'+name).classList.add('active');
  if(name === 'Woche'){
    updateHistoryForToday(); flushHistory(); renderWeekSummary(null);
    weekViewKey = null; renderWeekView();
  }
  if(name === 'Zusammenfassung'){
    updateHistoryForToday(); flushHistory(); sumWeeksSig = ''; renderSummary();
  }
  if(name === 'Arbeitszeit'){ renderAzResults(); }
  if(name === 'Einstellungen'){ openEinstellungen(); }
  if(name === 'Erfassung'){ syncActiveButtonClass(); }
}

// ═══════════════════════════════════════════════════════════
// STARTUP
// ═══════════════════════════════════════════════════════════
function triggerStartupLoad(){ document.getElementById('startupFileInput').click(); }

function startWithDefaults(){
  document.getElementById('startupOverlay').classList.add('hidden');
  restoreTodayFromHistory();
  buildButtons();
  renderPomoSettings();
  renderPomoDisplay();
  updateHistoryForToday();
  flushHistory();
  saveConfig();
}

// Lädt eine Wochendatei beim Startup:
// - extrahiert Projekte (alle je gebuchten Namen, alphabetisch)
// - übernimmt Sollzeit wenn vorhanden, sonst 8h-Default
// - schreibt Tage in Historie
function applyWeekFileAsStartup(data){
  const err = validateWeekFile(data);
  if(err) return err;
  const projSet = new Set();
  for(const d of Object.values(data.days||{})){
    for(const p of Object.keys(d.projects||{})){
      if(p !== UNBOOKED_LABEL) projSet.add(p);
    }
  }
  const userProjects = [...projSet].sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));
  labels = [UNBOOKED_LABEL, ...userProjects.map((p,i)=>(String(p).trim()||`Projekt ${i+1}`).slice(0,28))];
  cos = labels.map(() => '');
  applyCoFromFile(data);
  count = labels.length;
  acc = Array(count).fill(0); accTotal = 0;
  active = 0;
  if(typeof data.sollSec === 'number' && data.sollSec > 0){
    sollSec = data.sollSec;
  } else {
    sollSec = 8*3600;
  }
  const solInp = document.getElementById('sollTimeInp');
  if(solInp) solInp.value = secToHHMM(sollSec);
  mergeWeekFileIntoHistory(data);
  return null;
}

document.getElementById('startupFileInput').addEventListener('change',e=>{
  const file=e.target.files[0];
  if(!file){ startWithDefaults(); return; }
  const r=new FileReader();
  r.onload=ev=>{
    try{
      const data = JSON.parse(ev.target.result);
      const err = applyWeekFileAsStartup(data);
      if(err) throw new Error(err);
      document.getElementById('startupOverlay').classList.add('hidden');
      restoreTodayFromHistory();
      buildButtons();
      renderPomoSettings();
      renderPomoDisplay();
      updateHistoryForToday();
      flushHistory();
      saveConfig();
    }catch(err){
      alert('Logbuch konnte nicht geladen werden: ' + err.message + '\nStarte mit Defaults.');
      startWithDefaults();
    }
  };
  r.onerror=()=>startWithDefaults();
  r.readAsText(file); e.target.value='';
});

// ═══════════════════════════════════════════════════════════

// KEYBOARD
// ═══════════════════════════════════════════════════════════
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){ closeAdjust(); cancelReset(); cancelJump(); cancelWeekImport(); cancelHistDelete(); closeDayEdit(); }
  if(e.key==='Enter'){
    if(document.getElementById('adjustModal').classList.contains('open'))applyAdjust();
    if(document.getElementById('dayEditModal').classList.contains('open'))saveDayEdit();
  }
});

// ═══════════════════════════════════════════════════════════
// MAIN LOOP
// ═══════════════════════════════════════════════════════════
let tickCounter = 0;
setInterval(()=>{
  try{ checkDayRollover(false); }catch(e){ console.error('Tageswechsel Fehler:', e); }
  if(dayIdle) startTs = Date.now();   // nach Tageswechsel: Zähler ruhen bis zur ersten Bedienung
  try{ freezeIfFeierabend(); }catch(e){ console.error('freezeIfFeierabend Fehler:', e); }
  try{ pomoTick(); }catch(e){ console.error('pomoTick Fehler:', e); }
  try{ updateDisplay(); }catch(e){ console.error('updateDisplay Fehler:', e); }
  if(adjustIdx >= 0 && document.getElementById('adjustModal').classList.contains('open')){
    try{ renderAdjDisplay(); }catch(e){ console.error('renderAdjDisplay Fehler:', e); }
  }
  tickCounter++;
  if(tickCounter % 240 === 0){
    try{ updateHistoryForToday(); flushHistory(); }catch(e){ console.error('History flush Fehler:', e); }
  }
  if(tickCounter % 16 === 0 && document.getElementById('viewWoche').classList.contains('active')){
    try{ updateHistoryForToday(); renderWeekView(); }catch(e){ console.error('Wochenview Fehler:', e); }
  }
  if(tickCounter % 16 === 0 && document.getElementById('viewZusammenfassung').classList.contains('active')){
    try{ updateHistoryForToday(); renderSummarySync(); }catch(e){ console.error('Zusammenfassung Fehler:', e); }
  }
},250);
renderPauseList();
updateDayPhaseBtn();
