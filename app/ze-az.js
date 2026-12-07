// UI BUILD
// ═══════════════════════════════════════════════════════════
function buildButtons(){
  const g=document.getElementById('btnGrid'); g.innerHTML='';
  if(active >= count) active = 0;
  if(active < 0) active = 0;

  // Index 0: Ungebucht
  appendProjBtn(g, 0, true, false);
  // Pause-Button (Pseudo-Index PAUSE_IDX = -1)
  appendPauseBtn(g);
  // Index 1..count-1: User-Projekte
  for(let i=1; i<count; i++){
    appendProjBtn(g, i, false, true);
  }
}
function appendProjBtn(container, i, isUnbooked, isUserProj){
  const row = document.createElement('div'); row.className='btn-row';
  const btn = document.createElement('div');
  let extraCls = '';
  if(isUnbooked) extraCls = ' fixed-slot unbooked';
  btn.className='proj-btn'+(i===active && !pauseActive ? ' active':'')+extraCls;
  btn.id='pb'+i;
  btn.innerHTML=`<span class="btn-label">${escapeHtml(labels[i])}</span><span class="btn-timer" id="bt${i}">${fmt(projectMs(i))}</span>`;
  btn.onclick=()=>setActiveUser(i);
  row.appendChild(btn);
  const eb = document.createElement('button'); eb.className='edit-btn'; eb.title='Zeitanpassung'; eb.textContent='✎';
  eb.onclick=()=>openAdjust(i);
  if(isUnbooked) eb.id='ubEditBtn';
  row.appendChild(eb);
  container.appendChild(row);
}
function appendPauseBtn(container){
  const row = document.createElement('div'); row.className='btn-row';
  const btn = document.createElement('div');
  btn.className='proj-btn fixed-slot pause-slot'+(pauseActive?' active':'');
  btn.id='pbPause';
  btn.innerHTML=`<span class="btn-label">☕ Pause</span><span class="btn-timer" id="btPause">${fmt(pauseCounterMs())}</span>`;
  btn.onclick=()=>onPauseBtnClick();
  row.appendChild(btn);
  container.appendChild(row);
}
function syncActiveButtonClass(){
  for(let i=0;i<count;i++){
    const el = document.getElementById('pb'+i);
    if(!el) continue;
    if(i === active && !pauseActive) el.classList.add('active');
    else el.classList.remove('active');
  }
  const pauseEl = document.getElementById('pbPause');
  if(pauseEl){
    if(pauseActive) pauseEl.classList.add('active');
    else pauseEl.classList.remove('active');
  }
}
function updateDisplay(){
  const hasStart = !!document.getElementById('azStart')?.value;
  for(let i=0;i<count;i++){
    const el=document.getElementById('bt'+i);
    if(!el) continue;
    if(i===0 && hasStart){
      el.textContent = fmtSec(Math.floor(projectMs(0)/1000));
    } else {
      el.textContent = fmt(projectMs(i));
    }
  }
  const pEl = document.getElementById('btPause'); if(pEl) pEl.textContent = fmt(pauseCounterMs());
  document.getElementById('totalDisplay').textContent=fmt(totalMs());
  // Ungebucht-EditBtn: nur aktiv ohne Arbeitsbeginn (sonst abgeleitet)
  const ubBtn = document.getElementById('ubEditBtn');
  if(ubBtn){
    ubBtn.disabled = hasStart;
    ubBtn.title = hasStart ? 'Zeitanpassung nicht verfügbar (Wert wird abgeleitet)' : 'Zeitanpassung';
  }
  try{ renderAzResults(); }catch(e){ console.error('renderAzResults Fehler:', e); }
  try{ renderPomoDisplay(); }catch(e){ console.error('renderPomoDisplay Fehler:', e); }
}

// Pause-Counter ist abgeleitete Größe aus der Pausen-Liste.
// Geschlossene Pausen + (laufende Pause, falls offen) bis Jetzt bzw. Feierabend.
function pauseCounterMs(){
  const azEnd = document.getElementById('azEnd')?.value;
  const endS = azEnd ? parseTime(azEnd) : null;
  const ref = endS != null ? endS : nowSec();
  let sumSec = 0;
  for(const p of pausen){
    if(!p.von) continue;
    const v = parseTime(p.von);
    if(p.bis){
      sumSec += Math.max(0, parseTime(p.bis) - v);
    } else {
      sumSec += Math.max(0, ref - v);
    }
  }
  return sumSec * 1000;
}

function onPauseBtnClick(){
  // Hat es eine offene Pause? (1.1: alte schließen, neue öffnen)
  const startInp = document.getElementById('azStart');
  // 2.3: ohne Arbeitsbeginn → automatisch jetzt setzen
  if(!startInp.value){
    const now = new Date();
    const hhmm = String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    startInp.value = hhmm;
    onAzStartChange();
  }
  const nowSecVal = nowSec();
  const hhmm = secToHHMM(nowSecVal);
  // Pausen mit offenem Bis: schließen
  let hadOpen = false;
  for(const p of pausen){
    if(p.von && !p.bis){ p.bis = hhmm; hadOpen = true; }
  }
  if(pauseActive){
    // Pause-Button war aktiv → Pause beenden, kein neuer Eintrag
    pauseActive = false;
    renderPauseList();
    syncActiveButtonClass();
    updateHistoryForToday();
    flushHistory();
    return;
  }
  // Pause war nicht aktiv → neue Pause öffnen
  commitActive();
  pausen.push({von: hhmm, bis: ''});
  pauseActive = true;
  renderPauseList();
  syncActiveButtonClass();
  updateHistoryForToday();
  flushHistory();
}

// Interner Wechsel
function setActiveInternal(i){
  if(i < 0 || i >= count) return;
  // Wenn Pause aktiv war: offene Pause schließen
  if(pauseActive){
    const hhmm = secToHHMM(nowSec());
    for(const p of pausen){
      if(p.von && !p.bis){ p.bis = hhmm; }
    }
    pauseActive = false;
    renderPauseList();
  }
  if(i === active){
    syncActiveButtonClass();
    return;
  }
  commitActive();
  active = i;
  syncActiveButtonClass();
  updateHistoryForToday();
  flushHistory();
}
// User-Klick auf Projekt-Button: Wechsel + Memo clearen
function setActiveUser(i){
  setActiveInternal(i);
  renderPomoDisplay();
}

// ── Card toggle ───────────────────────────────────────────
function toggleCard(hdr){
  const body=hdr.nextElementSibling, chev=hdr.querySelector('.card-chev');
  const col=body.classList.toggle('collapsed');
  chev.textContent=col?'▼':'▲';
}

// ── Harter Reset: alles löschen ──────────────────────────
function askHardReset()   { document.getElementById('resetConfirm').classList.add('show'); }
function cancelReset()    { document.getElementById('resetConfirm').classList.remove('show'); }
function doHardReset()    {
  try{
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem(MIGRATED_KEY);
    localStorage.removeItem(LEGACY_HISTORY_KEY);
    localStorage.removeItem(LEGACY_CONFIG_KEY);
  }catch(e){}
  location.reload();
}

// ═══════════════════════════════════════════════════════════
// ARBEITSZEIT
// ═══════════════════════════════════════════════════════════
function addPause(){ pausen.push({von:'',bis:''}); renderPauseList(); }
function removePause(i){
  // Wenn eine offene Pause gelöscht wird, ist pauseActive nicht mehr gerechtfertigt
  if(pausen[i] && pausen[i].von && !pausen[i].bis){ pauseActive = false; }
  pausen.splice(i,1);
  renderPauseList(); renderAzResults();
  syncActiveButtonClass();
  updateHistoryForToday(); flushHistory();
}
function updatePause(i,f,v){
  pausen[i][f]=v;
  // pauseActive entscheidet sich daraus, ob eine offene Pause existiert
  pauseActive = pausen.some(p => p.von && !p.bis);
  renderAzResults();
  syncActiveButtonClass();
  updateHistoryForToday(); flushHistory();
}
function renderPauseList(){
  const c=document.getElementById('azPauseList'); if(!c)return;
  if(!pausen.length){ c.innerHTML='<div style="font-size:.78rem;color:#444;font-style:italic;padding:.2rem 0">Keine Pausen eingetragen.</div>'; return; }
  c.innerHTML=pausen.map((p,i)=>`
    <div class="pause-row">
      <label>Von</label><input type="time" value="${p.von}" oninput="updatePause(${i},'von',this.value)">
      <label style="width:24px;text-align:center">Bis</label><input type="time" value="${p.bis}" oninput="updatePause(${i},'bis',this.value)">
      ${!p.bis&&p.von?'<span class="pause-open-tag">läuft</span>':''}
      <button class="pause-del" onclick="removePause(${i})">✕</button>
    </div>`).join('');
}

// Gesetzliche Mindestpause (ArbZG): bis 6h = 0, >6h bis 9h = 30min, >9h = 45min
function legalPauseSec(workSec){
  if(workSec > 9*3600) return 45*60;
  if(workSec > 6*3600) return 30*60;
  return 0;
}

function calcAz(){
  const startStr=document.getElementById('azStart')?.value; if(!startStr)return null;
  const startS=parseTime(startStr);
  const endStr = document.getElementById('azEnd')?.value;
  const endS = endStr ? parseTime(endStr) : null;
  const referenceTime = endS != null ? endS : nowSec();
  let pauseSec=0, hasOpen=false;
  for(const p of pausen){
    if(!p.von)continue;
    const v=parseTime(p.von);
    pauseSec+=p.bis?Math.max(0,parseTime(p.bis)-v):(hasOpen=true,Math.max(0,referenceTime-v));
  }
  const sollLegal = legalPauseSec(sollSec);
  const effectivePause = Math.max(pauseSec, sollLegal);

  // Stufen: 6h, 9h, 10h
  const stages = [
    { hours:6,  sec:6*3600,  legal:legalPauseSec(6*3600)  },
    { hours:9,  sec:9*3600,  legal:legalPauseSec(9*3600)  },
    { hours:10, sec:10*3600, legal:legalPauseSec(10*3600) },
  ].map(st => ({ ...st, endS: startS + st.sec + Math.max(pauseSec, st.legal) }));

  return{
    startS, pauseSec, hasOpen, sollLegal, effectivePause,
    feierabendSet: endS != null,
    feierabendS: endS != null ? endS : (startS + sollSec + effectivePause),
    anwesenheitS: referenceTime - startS - pauseSec,
    verbuchtS: totalMs()/1000,
    stages,
    get differenzS(){return this.anwesenheitS-this.verbuchtS},
    get restzeitS(){return this.feierabendS-referenceTime}
  };
}

function renderAzResults(){
  const c=document.getElementById('azResults'); if(!c)return;
  const r=calcAz();
  if(!r){c.innerHTML='<div class="az-placeholder">Arbeitsbeginn eingeben um Berechnungen anzuzeigen.</div>';return;}
  const dc=Math.abs(r.differenzS)<60?'ok':r.differenzS>0?'warn':'over';
  const dl=r.differenzS>60?'Ungebuchte Zeit ⚠':r.differenzS<-60?'Überbuchung':'Differenz';
  const rc=r.restzeitS>0?'dim':'alert';
  const legalApplied = r.effectivePause > r.pauseSec;
  const legalHint = r.sollLegal>0
    ? `Soll ${secToHHMM(sollSec)} h · gesetzl. Mindestpause: ${Math.floor(r.sollLegal/60)} min${legalApplied?' (angesetzt, da eingetragene Pause kürzer)':''}`
    : `Soll ${secToHHMM(sollSec)} h · keine gesetzl. Pausenpflicht`;

  const stageRows = r.stages.map(st => {
    const legalLbl = st.legal===0 ? 'keine Pflicht' : `${Math.floor(st.legal/60)} min Pflicht`;
    return `<div class="az-result-row">
      <span class="az-result-label">${st.hours} h Arbeit <span style="color:#3a3a3a">·</span> <span style="color:#555">${legalLbl}</span></span>
      <span class="az-result-val">${fmtTod(st.endS)} Uhr</span>
    </div>`;
  }).join('');

  c.innerHTML=`
  <div class="az-subtitle">Sollzeit-basiert</div>
  <div class="az-result-group soll-box">
    <div class="az-result-row">
      <span class="az-result-label">Feierabend (Soll ${secToHHMM(sollSec)})</span>
      <span class="az-result-val bigfeier">${fmtTod(r.feierabendS)} Uhr</span>
    </div>
    <div class="az-result-row">
      <span class="az-result-label ${rc}">${r.restzeitS>0?'Restzeit':'Feierabend überschritten'}</span>
      <span class="az-result-val ${rc}">${fmtSec(Math.abs(r.restzeitS))}</span>
    </div>
  </div>
  <div class="az-legal-note">${legalHint}</div>

  <div class="az-subtitle">Feierabend-Tabelle (informativ)</div>
  <div class="az-result-group">
    ${stageRows}
  </div>
  <div class="az-legal-note">Formel: Beginn + Stufe + max(eingetragene Pause, gesetzliches Minimum)</div>

  <div class="az-subtitle">Status</div>
  <div class="az-result-group">
    <div class="az-result-row"><span class="az-result-label">Eingetragene Pause</span><span class="az-result-val">${fmtSec(r.pauseSec)}${r.hasOpen?' <span style="font-size:.7rem;color:#a80">(läuft)</span>':''}</span></div>
    <div class="az-result-row"><span class="az-result-label">Anwesenheit (netto)</span><span class="az-result-val">${fmtSec(r.anwesenheitS)}</span></div>
  </div>`;
}


// HISTORIE AUFRÄUMEN (Einstellungen-Tab)
// ═══════════════════════════════════════════════════════════
let histPendingKeys = null; // Map<wochenkey, dates[]> für ausstehende Löschung

// Gruppiert Historie nach ISO-Wochen
function groupHistoryByWeek(){
  const groups = new Map();
  for(const dateStr of Object.keys(history).sort()){
    const w = isoWeekWithMonday(dateStr);
    const k = `${w.year}-${String(w.week).padStart(2,'0')}`;
    if(!groups.has(k)) groups.set(k, { year:w.year, week:w.week, mondayKey:w.mondayKey, dates:[] });
    groups.get(k).dates.push(dateStr);
  }
  return groups;
}

function renderHistList(){
  const c = document.getElementById('histList'); if(!c) return;
  document.getElementById('histConfirm').classList.remove('show');
  histPendingKeys = null;
  const groups = groupHistoryByWeek();
  if(groups.size === 0){
    c.innerHTML = '<div class="hist-list-empty">Keine Tage in der Historie.</div>';
    document.getElementById('histDelBtn').disabled = true;
    return;
  }
  // Aktuelle Woche bestimmen
  const today = todayKey();
  const currentWeek = isoWeekWithMonday(today);
  const currentKey = `${currentWeek.year}-${String(currentWeek.week).padStart(2,'0')}`;

  // Sortierung: älteste zuerst (chronologisch nach mondayKey)
  const entries = [...groups.entries()].sort((a,b)=>a[1].mondayKey.localeCompare(b[1].mondayKey));

  c.innerHTML = entries.map(([k, g])=>{
    const isCurrent = k === currentKey;
    const days = g.dates.length;
    const sumSec = g.dates.reduce((s,d)=> s + (history[d].totalSec||0), 0);
    const totalH = (sumSec/3600).toFixed(1);
    const lockedCls = isCurrent ? ' locked' : '';
    const tag = isCurrent ? '<span class="hist-tag">aktuell</span>' : '';
    const disabled = isCurrent ? 'disabled' : '';
    return `<label class="hist-row${lockedCls}">
      <input type="checkbox" data-key="${k}" ${disabled} onchange="onHistCheck()">
      <span class="hist-kw">KW ${String(g.week).padStart(2,'0')} / ${g.year}</span>
      <span class="hist-meta">${days} Tag${days===1?'':'e'} · ${totalH} h</span>
      ${tag}
    </label>`;
  }).join('');

  onHistCheck();
}

function onHistCheck(){
  const boxes = document.querySelectorAll('#histList input[type=checkbox]:checked:not([disabled]):not(:disabled)');
  document.getElementById('histDelBtn').disabled = boxes.length === 0;
}

function askHistDelete(){
  const boxes = [...document.querySelectorAll('#histList input[type=checkbox]:checked:not(:disabled)')];
  if(boxes.length === 0) return;
  const groups = groupHistoryByWeek();
  histPendingKeys = boxes.map(b => b.dataset.key);
  let totalDays = 0;
  const wkLabels = histPendingKeys.map(k=>{
    const g = groups.get(k);
    if(!g) return k;
    totalDays += g.dates.length;
    return `KW ${String(g.week).padStart(2,'0')}/${g.year}`;
  });
  document.getElementById('histConfirmText').innerHTML =
    `<strong>${histPendingKeys.length} Woche(n)</strong> mit insgesamt <strong>${totalDays} Tag${totalDays===1?'':'en'}</strong> werden gelöscht: ${wkLabels.join(', ')}`;
  document.getElementById('histConfirm').classList.add('show');
}

function cancelHistDelete(){
  histPendingKeys = null;
  document.getElementById('histConfirm').classList.remove('show');
}

function doHistDelete(){
  if(!histPendingKeys || !histPendingKeys.length){ cancelHistDelete(); return; }
  const groups = groupHistoryByWeek();
  let removed = 0;
  for(const k of histPendingKeys){
    const g = groups.get(k);
    if(!g) continue;
    for(const d of g.dates){
      delete history[d];
      removed++;
    }
  }
  dirtyHistory = true;
  flushHistory();
  histPendingKeys = null;
  document.getElementById('histConfirm').classList.remove('show');
  renderHistList();
  const msg = document.getElementById('histMsg');
  msg.textContent = `✓ ${removed} Tag${removed===1?'':'e'} gelöscht.`;
  msg.style.color = '#5a5';
  msg.style.opacity = '1';
  setTimeout(()=>{ msg.style.opacity='0'; }, 4000);
}

// ═══════════════════════════════════════════════════════════

// ADJUST MODAL
// ═══════════════════════════════════════════════════════════
function openAdjust(i){
  adjustIdx = i;
  accumDeltaSec = 0;
  document.getElementById('adjTimeInp').value = '00:15';
  document.getElementById('adjTitle').textContent = `Zeitanpassung – ${labels[i]}`;
  renderAdjDisplay();
  document.getElementById('adjustModal').classList.add('open');
  document.getElementById('adjTimeInp').focus();
  document.getElementById('adjTimeInp').select?.();
}
function getAdjInputSec(){
  const v = document.getElementById('adjTimeInp')?.value || '00:00';
  const [h,m] = v.split(':').map(Number);
  return (h||0)*3600 + (m||0)*60;
}
function adjApplyOp(sign){
  const inp = getAdjInputSec();
  if(inp === 0) return; // kein Effekt bei 00:00
  const cur = projectMs(adjustIdx); // ms
  const curSec = Math.floor(cur/1000);
  // Limit: Ergebnis darf nicht <0 werden
  const newAccum = accumDeltaSec + sign*inp;
  if(curSec + newAccum < 0){
    // auf exakt 0 clampen
    accumDeltaSec = -curSec;
  } else {
    accumDeltaSec = newAccum;
  }
  renderAdjDisplay();
}
function renderAdjDisplay(){
  const cur = projectMs(adjustIdx);
  const nv = Math.max(0, cur + accumDeltaSec*1000);
  document.getElementById('adjCurrent').textContent = fmt(cur);
  document.getElementById('adjNew').textContent = fmt(nv);
  const deltaEl = document.getElementById('adjDelta');
  const sign = accumDeltaSec>0 ? '+' : (accumDeltaSec<0 ? '−' : '±');
  deltaEl.textContent = sign + fmt(Math.abs(accumDeltaSec)*1000);
  deltaEl.classList.toggle('pos', accumDeltaSec>0);
  deltaEl.classList.toggle('neg', accumDeltaSec<0);
}
function applyAdjust(){
  if(adjustIdx < 0){ closeAdjust(); return; }
  const dm = accumDeltaSec*1000;
  if(adjustIdx===active){
    commitActive();
    const nv = Math.max(0, acc[adjustIdx]+dm);
    accTotal = Math.max(0, accTotal+(nv-acc[adjustIdx]));
    acc[adjustIdx] = nv;
    startTs = Date.now();
  } else {
    const nv = Math.max(0, acc[adjustIdx]+dm);
    accTotal = Math.max(0, accTotal+(nv-acc[adjustIdx]));
    acc[adjustIdx] = nv;
  }
  closeAdjust();
  updateHistoryForToday(); flushHistory();
}
function closeAdjust(){
  document.getElementById('adjustModal').classList.remove('open');
  adjustIdx = -1;
  accumDeltaSec = 0;
}
document.getElementById('adjustModal').addEventListener('click',e=>{if(e.target===e.currentTarget)closeAdjust();});

// ═══════════════════════════════════════════════════════════

// WOCHENDATEI-EXPORT ("Tag abschließen")
// ═══════════════════════════════════════════════════════════
function dl(blob,name){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); document.body.removeChild(a); }

// ISO-Woche inkl. Montag-Datum für einen gegebenen Datumsstring
function isoWeekWithMonday(dateStr){
  const [y,m,d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m-1, d));
  const day = dt.getUTCDay() || 7;
  // Donnerstag der aktuellen Woche → ISO-Jahr bestimmen
  const thu = new Date(dt); thu.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(thu.getUTCFullYear(),0,1));
  const week = Math.ceil((((thu - yearStart)/86400000) + 1) / 7);
  // Montag der aktuellen Woche
  const mon = new Date(dt); mon.setUTCDate(dt.getUTCDate() + 1 - day);
  const mondayKey = mon.getUTCFullYear()+'-'+String(mon.getUTCMonth()+1).padStart(2,'0')+'-'+String(mon.getUTCDate()).padStart(2,'0');
  return { year: thu.getUTCFullYear(), week, mondayKey };
}

// Filtert Historie auf ISO-Woche des angegebenen Datums
// Voll-Export: alle Tage der gesamten Historie, wochenübergreifend
function buildFullExport(){
  const days = {};
  for(const [dateStr, data] of Object.entries(history)){
    days[dateStr] = {
      totalSec: data.totalSec || 0,
      projects: data.projects || {},
      arbeitsbeginn: data.arbeitsbeginn || '',
      feierabend: data.feierabend || '',
      pausen: Array.isArray(data.pausen) ? data.pausen : []
    };
  }
  return {
    version: 1,
    type: 'captains_log_full',
    exportedAt: new Date().toISOString(),
    sollSec,
    days
  };
}

function exportFullFile(){
  updateHistoryForToday();
  flushHistory();
  const data = buildFullExport();
  const stamp = new Date().toISOString().slice(0,10);
  const fname = `captains_log_export_${stamp}.json`;
  dl(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}), fname);
  const msg = document.getElementById('weekSummary');
  if(msg){
    msg.innerHTML = `<span class="num">✓ ${fname}</span> heruntergeladen · ${Object.keys(data.days).length} Tag(e) · ${groupHistoryByWeek().size} Woche(n)`;
  }
}

// ═══════════════════════════════════════════════════════════

// WOCHENDATEI-IMPORT
// ═══════════════════════════════════════════════════════════
// Validiert ein geladenes Objekt als Wochendatei v1
function validateWeekFile(data){
  if(!data || typeof data !== 'object') return 'Leere oder ungültige Datei.';
  if(data.version !== 1) return 'Unbekannte Version: ' + data.version;
  if(!data.days || typeof data.days !== 'object') return 'Feld „days" fehlt.';
  return null;
}

// daysEqual: jetzt mit feierabend
function daysEqualField(a, b, field){ return (a[field]||'') === (b[field]||''); }

// Vergleicht einen Tag aus Datei mit einem aus Historie (tief).
// Rückgabe: true wenn alle relevanten Felder identisch sind.
function daysEqual(a, b){
  if(!a || !b) return false;
  if((a.totalSec||0) !== (b.totalSec||0)) return false;
  if((a.arbeitsbeginn||'') !== (b.arbeitsbeginn||'')) return false;
  if((a.feierabend||'') !== (b.feierabend||'')) return false;
  // Pausen
  const pa = Array.isArray(a.pausen) ? a.pausen : [];
  const pb = Array.isArray(b.pausen) ? b.pausen : [];
  if(pa.length !== pb.length) return false;
  for(let i=0;i<pa.length;i++){
    if((pa[i].von||'') !== (pb[i].von||'')) return false;
    if((pa[i].bis||'') !== (pb[i].bis||'')) return false;
  }
  // Projekte
  const ka = Object.keys(a.projects||{}).sort();
  const kb = Object.keys(b.projects||{}).sort();
  if(ka.length !== kb.length) return false;
  for(let i=0;i<ka.length;i++){
    if(ka[i] !== kb[i]) return false;
    if((a.projects[ka[i]]||0) !== (b.projects[ka[i]]||0)) return false;
  }
  return true;
}

// Analyse ohne zu schreiben: welche Tage sind neu / unverändert / abweichend?
function analyzeWeekFile(data){
  const identical = [], changed = [], fresh = [];
  for(const [dateStr, d] of Object.entries(data.days || {})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
    const existing = history[dateStr];
    const incoming = {
      totalSec: d.totalSec || 0,
      projects: d.projects || {},
      arbeitsbeginn: d.arbeitsbeginn || '',
      feierabend: d.feierabend || '',
      pausen: Array.isArray(d.pausen) ? d.pausen : []
    };
    if(!existing){ fresh.push(dateStr); }
    else if(daysEqual(existing, incoming)){ identical.push(dateStr); }
    else { changed.push(dateStr); }
  }
  return { identical, changed, fresh };
}

function mergeWeekFileIntoHistory(data){
  const analysis = analyzeWeekFile(data);
  for(const [dateStr, d] of Object.entries(data.days || {})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
    history[dateStr] = {
      totalSec: d.totalSec || 0,
      projects: d.projects || {},
      arbeitsbeginn: d.arbeitsbeginn || '',
      feierabend: d.feierabend || '',
      pausen: Array.isArray(d.pausen) ? d.pausen : []
    };
  }
  dirtyHistory = true;
  flushHistory();
  return {
    fresh: analysis.fresh.length,
    identical: analysis.identical.length,
    changed: analysis.changed.length
  };
}

// Lädt den heutigen Tag aus der Historie in den aktiven Stand (ruft restoreTodayFromHistory,
// setzt zusätzlich active=0 und triggert UI-Updates)
function loadTodayAsActiveState(){
  const k = todayKey();
  const h = history[k];
  if(!h) return false;
  // Counter-Wiederherstellung nur bei Projektnamen-Match
  const nameMatch = Object.keys(h.projects||{}).every(n => labels.indexOf(n) !== -1);
  if(!nameMatch) return false;
  commitActive();
  const restored = Array(count).fill(0);
  let total = 0;
  for(const [name, sec] of Object.entries(h.projects)){
    const idx = labels.indexOf(name);
    restored[idx] = sec * 1000;
    total += sec * 1000;
  }
  acc = restored; accTotal = total;
  active = 0;
  startTs = Date.now();
  // Arbeitsbeginn + Pausen
  if(h.arbeitsbeginn){ const inp = document.getElementById('azStart'); if(inp) inp.value = h.arbeitsbeginn; }
  if(Array.isArray(h.pausen)){ pausen = h.pausen.map(p => ({von:p.von||'', bis:p.bis||''})); }
  buildButtons();
  renderPauseList();
  renderAzResults();
  updateDisplay();
  return true;
}

// ═══════════════════════════════════════════════════════════
