// TAG BEARBEITEN (Modal aus Wochenübersicht)
// ═══════════════════════════════════════════════════════════
let dayEditState = null; // { date, projects: {name:sec}, arbeitsbeginn, pausen: [...] }

// Berechnet Ungebucht-Residuum für Tag-Bearbeiten-Modal.
// Gibt Sekunden zurück (kann negativ sein) oder null wenn Start/Ende fehlen.
function calcDayEditUngebucht(){
  if(!dayEditState) return null;
  const startStr = dayEditState.arbeitsbeginn;
  const endStr   = dayEditState.feierabend;
  if(!startStr || !endStr) return null;
  const startS = parseTime(startStr);
  const endS   = parseTime(endStr);
  if(!isFinite(startS) || !isFinite(endS)) return null;
  // Netto nach Pausenregel (max(eingetragen, Mindestpause), spec 4.1);
  // abgezogen werden alle Projekte des Tages, auch nicht mehr konfigurierte
  const t = dayTimes(startS, endS, dayEditState.pausen);
  let otherSec = 0;
  for(const [name, sec] of Object.entries(dayEditState.projects)){
    if(name === UNBOOKED_LABEL) continue;
    otherSec += sec || 0;
  }
  return t.net - otherSec;
}

// Ungebucht-Anzeige und -State nach Änderung anderer Felder aktualisieren.
function _dayEditSyncUngebucht(){
  const ubCalc = calcDayEditUngebucht();
  if(ubCalc === null) return;
  dayEditState.projects[UNBOOKED_LABEL] = Math.max(0, ubCalc);
  const el = document.getElementById('dpVal_0');
  if(el){
    el.textContent = fmtSec(ubCalc);
    el.style.color = ubCalc < 0 ? '#e88' : '';
  }
  updateDayEditTotal();
}

function openDayEdit(dateStr){
  if(dateStr === todayKey()) return;
  const h = history[dateStr]; // null für virtuelle Zukunfts-Tage
  dayEditState = {
    date: dateStr,
    projects: { ...(h?.projects||{}) },
    arbeitsbeginn: h?.arbeitsbeginn || '',
    feierabend: h?.feierabend || '',
    pausen: Array.isArray(h?.pausen) ? h.pausen.map(p => ({von:p.von||'', bis:p.bis||''})) : []
  };
  // Sicherstellen dass alle aktuellen Projekte einen Eintrag haben
  for(const lbl of labels){
    if(typeof dayEditState.projects[lbl] !== 'number') dayEditState.projects[lbl] = 0;
  }
  // Eingabefeld pro Projekt: Default 00:15
  dayEditState._inputs = {};
  for(const lbl of labels) dayEditState._inputs[lbl] = '00:15';

  const [y,m,d] = dateStr.split('-');
  document.getElementById('dayEditTitle').textContent = `Tag bearbeiten – ${d}.${m}.${y}`;
  const startInp = document.getElementById('dayEditStart');
  const endInp   = document.getElementById('dayEditEnd');
  startInp.value   = dayEditState.arbeitsbeginn;
  endInp.value     = dayEditState.feierabend;
  startInp.oninput = () => { dayEditState.arbeitsbeginn = startInp.value; renderDayEditProjects(); updateDayEditTotal(); };
  endInp.oninput   = () => { dayEditState.feierabend   = endInp.value;   renderDayEditProjects(); updateDayEditTotal(); };
  document.getElementById('dayEditMsg').textContent = '';
  renderDayEditProjects();
  renderDayEditPausen();
  updateDayEditTotal();
  document.getElementById('dayEditModal').classList.add('open');
}

function renderDayEditProjects(){
  const c = document.getElementById('dayEditProjects');
  if(!c) return;
  const ubCalc = calcDayEditUngebucht();
  if(ubCalc !== null) dayEditState.projects[UNBOOKED_LABEL] = Math.max(0, ubCalc);
  // Nur Projekte aus aktueller Config anzeigen
  c.innerHTML = labels.map((lbl, i)=>{
    const sec = dayEditState.projects[lbl] || 0;
    // Ungebucht: read-only wenn Start+Ende vorhanden
    if(i === 0 && ubCalc !== null){
      const col = ubCalc < 0 ? 'color:#e88' : '';
      return `<div class="day-edit-proj">
        <span class="pname" title="${escapeHtml(lbl)}">${escapeHtml(lbl)}</span>
        <span class="pval" id="dpVal_0" style="${col}">${fmtSec(ubCalc)}</span>
        <span style="font-size:.72rem;color:#555;font-style:italic;margin-left:.4rem">(berechnet)</span>
      </div>`;
    }
    const safeId = 'dpInp_' + i;
    const valStr = (dayEditState._inputs[lbl]||'00:15');
    return `<div class="day-edit-proj">
      <span class="pname" title="${escapeHtml(lbl)}">${escapeHtml(lbl)}</span>
      <span class="pval" id="dpVal_${i}">${fmt(sec*1000)}</span>
      <input type="time" id="${safeId}" value="${valStr}" oninput="dayEditOnInputChange(${i}, this.value)">
      <button class="opbtn plus"  onclick="dayEditApplyOp(${i}, 1)">+</button>
      <button class="opbtn minus" onclick="dayEditApplyOp(${i}, -1)">−</button>
    </div>`;
  }).join('');
}

function dayEditOnInputChange(i, v){
  const lbl = labels[i];
  if(!lbl) return;
  dayEditState._inputs[lbl] = v;
}

function dayEditApplyOp(i, sign){
  const lbl = labels[i];
  if(!lbl) return;
  // Ungebucht ist nur schreibgeschützt, wenn es aus Beginn/Ende ableitbar ist
  if(i === 0 && calcDayEditUngebucht() !== null) return;
  const v = dayEditState._inputs[lbl] || '00:15';
  const [h,m] = v.split(':').map(Number);
  const inp = (h||0)*3600 + (m||0)*60;
  if(inp === 0) return;
  const cur = dayEditState.projects[lbl] || 0;
  const nv = Math.max(0, cur + sign*inp);
  dayEditState.projects[lbl] = nv;
  // Anzeige aktualisieren
  const el = document.getElementById('dpVal_'+i);
  if(el) el.textContent = fmt(nv*1000);
  _dayEditSyncUngebucht();
  updateDayEditTotal();
}

function renderDayEditPausen(){
  const c = document.getElementById('dayEditPausen');
  if(!c) return;
  if(!dayEditState.pausen.length){
    c.innerHTML = '<div style="font-size:.78rem;color:#666;font-style:italic;padding:.2rem 0">Keine Pausen.</div>';
    document.getElementById('dayEditPausenLabel').textContent = 'Pausen';
    return;
  }
  document.getElementById('dayEditPausenLabel').textContent = `Pausen (${dayEditState.pausen.length})`;
  c.innerHTML = dayEditState.pausen.map((p,i)=>`
    <div class="pause-row">
      <label>Von</label><input type="time" value="${p.von}" oninput="dayEditUpdatePause(${i},'von',this.value)">
      <label style="width:24px;text-align:center">Bis</label><input type="time" value="${p.bis}" oninput="dayEditUpdatePause(${i},'bis',this.value)">
      <button class="pause-del" onclick="dayEditRemovePause(${i})">✕</button>
    </div>`).join('');
}

function dayEditAddPause(){
  dayEditState.pausen.push({von:'',bis:''});
  renderDayEditPausen();
  _dayEditSyncUngebucht();
}
function dayEditRemovePause(i){
  dayEditState.pausen.splice(i,1);
  renderDayEditPausen();
  _dayEditSyncUngebucht();
}
function dayEditUpdatePause(i,f,v){
  if(!dayEditState.pausen[i]) return;
  dayEditState.pausen[i][f] = v;
  _dayEditSyncUngebucht();
}

function updateDayEditTotal(){
  // totalSec = Summe aller Projekt-Sekunden (inkl. verwaister)
  let total = 0;
  for(const sec of Object.values(dayEditState.projects)){
    total += (sec||0);
  }
  document.getElementById('dayEditTotal').textContent = fmt(total*1000);
}

function saveDayEdit(){
  if(!dayEditState) return;
  dayEditState.arbeitsbeginn = document.getElementById('dayEditStart').value || '';
  dayEditState.feierabend    = document.getElementById('dayEditEnd').value   || '';
  let total = 0;
  for(const sec of Object.values(dayEditState.projects)){
    total += (sec||0);
  }
  const pausenClean = dayEditState.pausen.filter(p => p.von).map(p => ({von:p.von, bis:p.bis||''}));
  history[dayEditState.date] = {
    totalSec: total,
    projects: { ...dayEditState.projects },
    arbeitsbeginn: dayEditState.arbeitsbeginn,
    feierabend: dayEditState.feierabend,
    pausen: pausenClean
  };
  // Mit Beginn und Feierabend: Gesamtzeit = Netto-Anwesenheit (wie im laufenden Tag)
  normalizeDayPause(history[dayEditState.date]);
  dirtyHistory = true;
  flushHistory();
  closeDayEdit();
  // Wochenübersicht refreshen, falls sichtbar
  if(document.getElementById('viewWoche').classList.contains('active')){
    renderWeekView();
  }
}

function closeDayEdit(){
  dayEditState = null;
  document.getElementById('dayEditModal').classList.remove('open');
}

document.getElementById('dayEditModal').addEventListener('click', e=>{
  if(e.target === e.currentTarget) closeDayEdit();
});

// ═══════════════════════════════════════════════════════════
