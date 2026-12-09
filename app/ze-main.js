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
      const userProjects = cfg.projects.slice(0,9);  // max 9 + Ungebucht = 10
      labels = [UNBOOKED_LABEL, ...userProjects.map((p,i)=>(String(p).trim()||`Projekt ${i+1}`).slice(0,28))];
      count = labels.length;
      acc = Array(count).fill(0);
      accTotal = 0;
      active = 0;  // immer Ungebucht initial
      sollSec = cfg.sollSec || 8*3600;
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

document.getElementById('dateDisplay').textContent =
  new Date().toLocaleDateString('de-DE',{weekday:'long',year:'numeric',month:'long',day:'numeric'});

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
    updateHistoryForToday(); flushHistory(); renderWeekSummary(null); renderWeekView();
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
  labels = [UNBOOKED_LABEL, ...userProjects.slice(0,9).map((p,i)=>(String(p).trim()||`Projekt ${i+1}`).slice(0,28))];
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
},250);
renderPauseList();
updateDayPhaseBtn();
