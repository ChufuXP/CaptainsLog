// ═══════════════════════════════════════════════════════════
// EINSTELLUNGEN (im Tab, kein Modal mehr)
// ═══════════════════════════════════════════════════════════
let tempAccSnapshot = null;
let tempCos = [];   // CO-Entwurf, parallel zu tempLabels

function openEinstellungen(){
  // settCount und tempLabels referenzieren NUR User-Projekte (ohne Ungebucht an Index 0)
  settCount = count - 1;
  tempLabels = labels.slice(1, count);
  tempCos = labels.slice(1, count).map((_,i) => cos[i+1] || '');
  tempAccSnapshot = null;
  document.getElementById('importErr').textContent='';
  renderSettingsUI();
  renderHistList();
}
function renderSettingsUI(){
  document.getElementById('settCountVal').textContent=settCount;
  document.getElementById('settingsInputs').innerHTML=
    Array.from({length:settCount},(_,i)=>{
      const v=escapeHtml(tempLabels[i]||`Projekt ${i+1}`);
      const c=escapeHtml(tempCos[i]||'');
      const upDisabled   = i === 0          ? 'disabled' : '';
      const downDisabled = i === settCount-1 ? 'disabled' : '';
      return `<div class="setting-row">
        <label>Button ${i+1}</label>
        <input type="text" id="si${i}" value="${v}" maxlength="28" placeholder="Projekt ${i+1}">
        <input type="text" class="co-inp" id="sc${i}" value="${c}" maxlength="${CO_MAXLEN}" placeholder="CO" title="CO-Nummer (optional)">
        <button class="order-btn" onclick="moveProject(${i}, -1)" ${upDisabled} title="Nach oben">↑</button>
        <button class="order-btn" onclick="moveProject(${i},  1)" ${downDisabled} title="Nach unten">↓</button>
      </div>`;
    }).join('');
}
function moveProject(i, dir){
  readTempInputs();
  const j = i + dir;
  if(j < 0 || j >= settCount) return;
  const tmp = tempLabels[i]; tempLabels[i] = tempLabels[j]; tempLabels[j] = tmp;
  const tc = tempCos[i]; tempCos[i] = tempCos[j]; tempCos[j] = tc;
  // tempAccSnapshot referenziert die User-Slots aus acc[1..count-1]
  if(!tempAccSnapshot) tempAccSnapshot = acc.slice(1, count);
  const a = tempAccSnapshot[i]; tempAccSnapshot[i] = tempAccSnapshot[j]; tempAccSnapshot[j] = a;
  renderSettingsUI();
}
function readTempInputs(){
  for(let i=0;i<settCount;i++){
    const v=document.getElementById('si'+i)?.value; if(v!==undefined) tempLabels[i]=v;
    const c=document.getElementById('sc'+i)?.value; if(c!==undefined) tempCos[i]=c;
  }
}
// Verkleinern löscht das letzte Projekt samt CO (auch bei erneutem Vergrößern)
function changeSettCount(d){
  readTempInputs();
  settCount=Math.max(1,settCount+d);
  tempLabels.length = Math.min(tempLabels.length, settCount);
  tempCos.length    = Math.min(tempCos.length, settCount);
  renderSettingsUI();
}

function saveSettings(){
  readTempInputs(); commitActive();
  // User-Projekt-Labels aufbauen
  const newUserLabels = Array.from({length:settCount},(_,i)=>(tempLabels[i]||'').trim()||`Projekt ${i+1}`);
  // Neues labels-Array: Ungebucht + User-Projekte
  const newLabels = [UNBOOKED_LABEL, ...newUserLabels];
  // newAcc: Slot 0 = Ungebucht (unverändert), Slot 1..settCount = User-Slots
  let newAcc = [acc[0] || 0];
  if(tempAccSnapshot){
    // Reihenfolge geändert: nutze tempAccSnapshot für User-Slots
    for(let i=0;i<settCount;i++) newAcc.push(tempAccSnapshot[i] || 0);
  } else {
    // unverändert: alte User-Slots übernehmen, soweit vorhanden
    for(let i=0;i<settCount;i++) newAcc.push(acc[i+1] || 0);
  }
  // accTotal neu berechnen
  accTotal = newAcc.reduce((s,v)=>s+v, 0);
  labels = newLabels;
  cos = ['', ...Array.from({length:settCount},(_,i)=>cleanCo(tempCos[i]))];
  acc = newAcc;
  count = labels.length;
  if(active >= count) active = 0;
  tempAccSnapshot = null;
  startTs = Date.now();
  buildButtons();
  updateHistoryForToday(); flushHistory();
  saveConfig();
  const errEl=document.getElementById('importErr');
  errEl.textContent='✓ Projekteinstellungen gespeichert.'; errEl.style.color='#5a5';
  setTimeout(()=>{ if(errEl && errEl.textContent.startsWith('✓ Projekteinstellungen')) errEl.textContent=''; }, 2500);
}

// Sollzeit-Eingabe aus Arbeitszeit-Tab → direkt in State übernehmen
function onSollInput(){
  const sv=document.getElementById('sollTimeInp').value;
  if(sv){ sollSec = parseTime(sv) || sollSec; }
  renderAzResults();
  saveConfig();
}

// ── Arbeitsbeginn / Feierabend Handler ────────────────────
function onAzStartChange(){
  renderAzResults();
  updateDayPhaseBtn();
  updateHistoryForToday();
  flushHistory();
}

function onAzEndChange(){
  const v = document.getElementById('azEnd').value || '';
  if(v){ applyFeierabend(); }
  else { renderAzResults(); updateDayPhaseBtn(); updateHistoryForToday(); flushHistory(); }
}

function clearFeierabend(){
  document.getElementById('azEnd').value = '';
  renderAzResults();
  updateDayPhaseBtn();
  updateHistoryForToday();
  flushHistory();
}

// Wird gerufen wenn Feierabend gesetzt wird:
// Counter einfrieren (startTs auf jetzt → elapsedNow() = 0).
// Ungebucht ist abgeleitet und friert damit automatisch mit ein.
function applyFeierabend(){
  commitActive();
  startTs = Date.now();
  renderAzResults();
  updateDayPhaseBtn();
  syncActiveButtonClass();
  updateHistoryForToday();
  flushHistory();
}

// Prüft im Tick, ob Feierabend gesetzt ist. Wenn ja: startTs immer auf
// Date.now() halten, damit elapsedNow() = 0 bleibt. Kein commitActive():
// das würde die Zeit seit dem letzten Tick auf das aktive Projekt buchen.
// (Der Stand bis zum Feierabend wird in applyFeierabend() gebucht.)
function freezeIfFeierabend(){
  const azEnd = document.getElementById('azEnd');
  if(azEnd && azEnd.value){
    startTs = Date.now();
  }
}

// ── Kombinierter Arbeitsbeginn/Feierabend-Button ──────────
function onDayPhaseBtn(){
  const startInp = document.getElementById('azStart');
  const endInp   = document.getElementById('azEnd');
  const now = new Date();
  const hhmm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  if(!startInp.value){
    startInp.value = hhmm;
    onAzStartChange();
  } else if(!endInp.value){
    endInp.value = hhmm;
    applyFeierabend();
  }
  // wenn beides gesetzt: Button ist disabled, sollte nicht klickbar sein
  updateDayPhaseBtn();
}

function updateDayPhaseBtn(){
  const btn = document.getElementById('dayPhaseBtn');
  if(!btn) return;
  const startVal = document.getElementById('azStart')?.value || '';
  const endVal   = document.getElementById('azEnd')?.value   || '';
  if(!startVal){
    btn.disabled = false;
    btn.textContent = '▶ Arbeitsbeginn setzen';
    btn.className = 'ctrl-btn primary full';
  } else if(!endVal){
    btn.disabled = false;
    btn.textContent = '⏹ Feierabend setzen';
    btn.className = 'ctrl-btn full';
  } else {
    btn.disabled = true;
    btn.textContent = `Arbeitsbeginn ${startVal} · Feierabend ${endVal}`;
    btn.className = 'ctrl-btn full';
  }
}

// ═══════════════════════════════════════════════════════════
