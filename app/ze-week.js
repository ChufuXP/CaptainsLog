// WOCHENÜBERSICHT
// ═══════════════════════════════════════════════════════════
function secToHH00(sec){ return String(Math.round(sec/3600)).padStart(2,'0')+':00'; }
function secToHMM(sec){ const h=Math.floor(sec/3600), m=Math.floor((sec%3600)/60); return h+':'+String(m).padStart(2,'0'); }
function isoKey(w){ return w.year*100 + w.week; }
function isoLabel(w){ return 'KW '+String(w.week).padStart(2,'0')+' / '+w.year; }
function dayInfo(dateStr){
  const [y,m,d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m-1, d);
  const names = ['So','Mo','Di','Mi','Do','Fr','Sa'];
  return { name: names[dt.getDay()], ddmm: String(d).padStart(2,'0')+'.'+String(m).padStart(2,'0')+'.' };
}

// Speichert zwischenzeitlich die geparste Wochendatei, während der Nutzer
// das Bestätigungsbanner sieht.
let pendingWeekImport = null;

async function handleWeekFile(file){
  let text;
  try{ text = await file.text(); }
  catch(e){ return { error: 'Lesefehler' }; }
  let data;
  try{ data = JSON.parse(text); }
  catch(e){ return { error: 'Kein gültiges JSON' }; }
  const validation = validateWeekFile(data);
  if(validation) return { error: validation };

  const analysis = analyzeWeekFile(data);
  if(analysis.changed.length > 0){
    // Rückfrage nötig – Datei zwischenlagern
    pendingWeekImport = data;
    showWeekConfirm(analysis);
    return { pending: true };
  }

  // Kein Konflikt → direkt anwenden
  return applyWeekImport(data);
}

function applyWeekImport(data){
  const result = mergeWeekFileIntoHistory(data);
  const today = todayKey();
  const todayInFile = !!(data.days && data.days[today]);
  const addedProjects = todayInFile ? loadTodayAsActiveState() : null;
  const todayLoaded = !!addedProjects;
  // CO-Nummern erst danach: auch neu angelegte Projekte erhalten ihre CO
  const coChanged = applyCoFromFile(data);
  if(coChanged || (addedProjects && addedProjects.length)){ saveConfig(); buildButtons(); }
  return {
    kw: data.kw, year: data.year, range: importDateRange(data),
    fresh: result.fresh, identical: result.identical, changed: result.changed,
    todayInFile, todayLoaded, addedProjects: addedProjects || [], coChanged
  };
}

// Zeitraum der Tage einer Import-Datei als Text: „TT.MM.JJJJ" oder
// „TT.MM.JJJJ – TT.MM.JJJJ"; '' wenn die Datei keine gültigen Tage enthält.
function importDateRange(data){
  const dates = Object.keys(data.days || {}).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if(!dates.length) return '';
  const de = d => { const [y,m,day] = d.split('-'); return `${day}.${m}.${y}`; };
  const first = de(dates[0]), last = de(dates[dates.length-1]);
  return first === last ? first : `${first} – ${last}`;
}

function showWeekConfirm(analysis){
  const banner = document.getElementById('weekConfirm');
  const text = document.getElementById('weekConfirmText');
  const dates = analysis.changed.sort();
  const dateList = dates.map(d=>{
    const [y,m,day] = d.split('-');
    return `${day}.${m}.${y}`;
  }).join(', ');
  text.innerHTML = `<strong>Achtung:</strong> ${dates.length} Tag${dates.length===1?'':'e'} mit abweichenden Werten wird überschrieben.`
    + `<div class="dates">${dateList}</div>`;
  banner.classList.add('show');
}

function confirmWeekImport(){
  const data = pendingWeekImport;
  pendingWeekImport = null;
  document.getElementById('weekConfirm').classList.remove('show');
  if(!data) return;
  const res = applyWeekImport(data);
  renderWeekSummary(res);
  renderWeekView();
}

function cancelWeekImport(){
  pendingWeekImport = null;
  document.getElementById('weekConfirm').classList.remove('show');
  const sum = document.getElementById('weekSummary');
  sum.innerHTML = 'Import abgebrochen. Keine Änderungen an der Historie.';
}

function renderWeekSummary(res){
  const parts = [];
  if(res){
    if(res.error){
      document.getElementById('weekSummary').innerHTML =
        `<span class="err">✗ Import fehlgeschlagen: ${escapeHtml(res.error)}</span>`;
      document.getElementById('weekErrList').innerHTML = '';
      return;
    }
    if(res.pending){ return; } // Banner ist sichtbar, keine Summary updaten
    // Wochendatei (mit kw/year) → KW anzeigen; Vollexport (ohne) → Zeitraum
    if(res.kw && res.year){
      parts.push(`<span class="num">KW ${String(res.kw).padStart(2,'0')} / ${res.year}</span> geladen`);
    } else {
      parts.push(res.range ? `Logbuch <span class="num">${res.range}</span> geladen` : 'Logbuch geladen');
    }
    if(res.fresh>0)     parts.push(`<span class="num">${res.fresh}</span> neu`);
    if(res.identical>0) parts.push(`<span class="num">${res.identical}</span> unverändert`);
    if(res.changed>0)   parts.push(`<span class="num">${res.changed}</span> überschrieben`);
    if(res.todayInFile){
      parts.push(res.todayLoaded ? `heutiger Tag als aktiver Stand geladen`
                                  : `heutiger Tag nicht geladen`);
      if(res.addedProjects.length){
        parts.push(`neue Projekte: ${res.addedProjects.map(escapeHtml).join(', ')}`);
      }
    }
    if(res.coChanged) parts.push(`<span class="num">${res.coChanged}</span> CO-Nummer${res.coChanged===1?'':'n'} übernommen`);
    parts.push(`Historie: <span class="num">${Object.keys(history).length}</span> Tag${Object.keys(history).length===1?'':'e'}`);
    document.getElementById('weekSummary').innerHTML = parts.join(' · ');
    document.getElementById('weekErrList').innerHTML = '';
  } else {
    const n = Object.keys(history).length;
    document.getElementById('weekSummary').innerHTML =
      n===0 ? 'Noch keine Tage in der Historie. Buche Zeiten oder lade einen Logbucheintrag.'
            : `Historie: <span class="num">${n}</span> Tag${n===1?'':'e'} · Heutiger Tag wird laufend aktualisiert.`;
    document.getElementById('weekErrList').innerHTML = '';
  }
}

function fmtDayCell(sec){
  if(sec === 0) return '<span class="zero">—</span>';
  return `<span class="rounded">${secToHH00(sec)}</span><span class="actual">(${secToHMM(sec)})</span>`;
}
function fmtSumCell(actualSum, roundedSum){
  if(actualSum === 0 && roundedSum === 0) return '<span class="zero">—</span>';
  return `<span class="rounded">${secToHH00(roundedSum)}</span><span class="actual">(${secToHMM(actualSum)})</span>`;
}

// Gibt Mo–Fr der ISO-Woche zurück, in der dateStr liegt.
function getWeekMondayToFriday(dateStr){
  const [y,m,d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m-1, d));
  const dow = dt.getUTCDay() || 7; // 1=Mo..7=So
  const result = [];
  for(let i=0; i<5; i++){
    const day = new Date(dt);
    day.setUTCDate(dt.getUTCDate() - (dow-1) + i);
    result.push(day.getUTCFullYear()+'-'+String(day.getUTCMonth()+1).padStart(2,'0')+'-'+String(day.getUTCDate()).padStart(2,'0'));
  }
  return result;
}

// Legt sofortige 0-Stubs für alle Werktage Mo–gestern der laufenden KW an,
// falls noch kein Eintrag vorhanden.
function ensureCurrentWeekStubs(){
  const today = todayKey();
  let changed = false;
  for(const dateStr of getWeekMondayToFriday(today)){
    if(dateStr >= today) break;
    if(!history[dateStr]){
      history[dateStr] = { totalSec:0, projects:{}, arbeitsbeginn:'', feierabend:'', pausen:[] };
      changed = true;
    }
  }
  if(changed){ dirtyHistory=true; flushHistory(); }
}

// Baut die Wochengruppen aus der Historie (chronologisch). Die laufende KW
// ist immer enthalten und zeigt Mo–Fr; Tage nach heute sind virtuell.
// Gruppe: { weekObj, key, dates, virtualDates, allDates }
function buildWeekGroups(){
  const today = todayKey();
  const weekGroups = [];
  let cur = null;
  for(const d of Object.keys(history).sort()){
    const w = isoWeekWithMonday(d); const k = isoKey(w);
    if(!cur || cur.key !== k){ cur = { weekObj:w, key:k, dates:[], virtualDates:[] }; weekGroups.push(cur); }
    cur.dates.push(d);
  }
  const todayWeekKey = isoKey(isoWeekWithMonday(today));
  let curGroup = weekGroups.find(g => g.key === todayWeekKey);
  if(!curGroup){
    curGroup = { weekObj:isoWeekWithMonday(today), key:todayWeekKey, dates:[], virtualDates:[] };
    weekGroups.push(curGroup);
    weekGroups.sort((a,b) => a.key - b.key);
  }
  curGroup.virtualDates = getWeekMondayToFriday(today).filter(d => d > today);
  for(const g of weekGroups) g.allDates = [...g.dates, ...g.virtualDates].sort();
  return weekGroups;
}

// Status-LED eines Tages (spec 3.4): { color, text }
//   grau  : Zukunftstag oder nichts hinterlegt
//   weiß  : heute ohne Feierabend (läuft)
//   rot   : unvollständig/widersprüchlich
//   gelb  : Beginn + Feierabend, keine Pause, Anwesenheit über 6:00
//   grün  : Beginn + Feierabend + Pause, oder Anwesenheit bis 6:00
function dayStatus(dateStr, isVirtual){
  if(isVirtual) return { color:'grey', text:'Noch nicht erfasst' };
  const h = history[dateStr] || {};
  const start = h.arbeitsbeginn || '', end = h.feierabend || '';
  const pz = Array.isArray(h.pausen) ? h.pausen.filter(p => p.von || p.bis) : [];
  const projSec = Object.values(h.projects || {}).reduce((a,b) => a + (b||0), 0);
  if(dateStr === todayKey() && !end) return { color:'white', text:'Heute – läuft' };
  if(!start && !end && !pz.length && !projSec) return { color:'grey', text:'Keine Arbeitszeit hinterlegt' };
  if(!start && !end) return { color:'red', text: pz.length ? 'Unvollständig: Pause ohne Arbeitsbeginn und Feierabend'
                                                           : 'Unvollständig: Projektzeit ohne Arbeitsbeginn und Feierabend' };
  if(!end)   return { color:'red', text:'Unvollständig: Feierabend fehlt' };
  if(!start) return { color:'red', text:'Unvollständig: Arbeitsbeginn fehlt' };
  const startS = parseTime(start), endS = parseTime(end);
  if(endS < startS) return { color:'red', text:'Feierabend liegt vor dem Arbeitsbeginn' };
  if(pz.some(p => !p.von || !p.bis)) return { color:'red', text:'Unvollständig: Pause ohne Von oder Bis' };
  if(pz.length) return { color:'green', text:'Vollständig' };
  if(endS - startS <= 6*3600) return { color:'green', text:'Vollständig (bis 6:00 Anwesenheit keine Pause nötig)' };
  return { color:'yellow', text:'Keine Pause eingetragen (Mindestpause wird angerechnet)' };
}

// Alle je in der Historie gebuchten Projektnamen, alphabetisch
function allHistoryProjects(){
  const projSet = new Set();
  for(const data of Object.values(history))
    for(const p of Object.keys(data.projects||{})) projSet.add(p);
  return [...projSet].sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));
}

// Angezeigte KW (isoKey); null = laufende KW. Wird beim Öffnen des Tabs
// zurückgesetzt (showView), bleibt bei der 4-s-Aktualisierung erhalten.
let weekViewKey = null;

// Blättern: dir = -1 (vorherige) / +1 (nächste) KW mit Einträgen
function weekNav(dir){
  const groups = buildWeekGroups();
  const cur = groups.findIndex(g => g.key === weekViewKey);
  const idx = cur === -1 ? groups.findIndex(g => g.key === isoKey(isoWeekWithMonday(todayKey()))) : cur;
  const next = groups[idx + dir];
  if(!next) return;
  weekViewKey = next.key;
  renderWeekView();
}
function weekNavToday(){ weekViewKey = null; renderWeekView(); }

function renderWeekView(){
  ensureCurrentWeekStubs();

  const wrap = document.getElementById('weekTableWrap');
  const today = todayKey();
  const groups = buildWeekGroups();
  const todayWeekKey = isoKey(isoWeekWithMonday(today));
  let idx = groups.findIndex(g => g.key === weekViewKey);
  if(idx === -1){ weekViewKey = null; idx = groups.findIndex(g => g.key === todayWeekKey); }
  const g = groups[idx];
  const isCurrent = g.key === todayWeekKey;

  const nav = `<div class="week-nav">
    <button class="ctrl-btn" onclick="weekNav(-1)" ${idx === 0 ? 'disabled' : ''} title="Vorherige Woche mit Einträgen">‹ vorherige</button>
    <span class="week-nav-label">${isoLabel(g.weekObj)}</span>
    <button class="ctrl-btn" onclick="weekNav(1)" ${idx === groups.length-1 ? 'disabled' : ''} title="Nächste Woche mit Einträgen">nächste ›</button>
    <button class="ctrl-btn" onclick="weekNavToday()" ${isCurrent ? 'disabled' : ''} title="Zur laufenden Woche">Heute</button>
  </div>`;

  if(g.allDates.length === 0){
    wrap.innerHTML = nav + '<div class="week-placeholder">Noch keine Daten vorhanden. Buche Zeiten in der Erfassung oder importiere ein Logbuch (.json).</div>';
    return;
  }

  const projNames = allHistoryProjects();
  const virtSet = new Set(g.virtualDates);

  let html = '<table><thead><tr><th class="project-head">Projekt</th>';
  for(const d of g.allDates){
    const isVirtual = virtSet.has(d);
    const di = dayInfo(d);
    let cls = 'day-head', handler = '', tt = '';
    if(d === today){
      cls += ' today';
      tt = ' title="Heute kann im Erfassungs-Tab bearbeitet werden"';
    } else {
      cls += ' clickable' + (isVirtual ? ' virtual-day' : '');
      handler = ` onclick="openDayEdit('${d}')"`;
      tt = isVirtual ? ' title="Klicken zum Anlegen"' : ' title="Klicken zum Bearbeiten"';
    }
    const st = dayStatus(d, isVirtual);
    const led = `<span class="led led-${st.color}" title="${escapeHtml(st.text)}"></span>`;
    html += `<th class="${cls}"${handler}${tt}>${led}${di.name}<span class="ddmm">${di.ddmm}</span></th>`;
  }
  html += '<th class="kw-sum-head">Σ KW</th></tr></thead><tbody>';

  const colRounded = new Map(), colActual = new Map();
  let totRounded = 0, totActual = 0;
  for(const p of projNames){
    html += `<tr><td class="project-name">${escapeHtml(p)}</td>`;
    let kwRounded = 0, kwActual = 0;
    for(const d of g.allDates){
      const cls = d === today ? ' class="today"' : '';
      if(virtSet.has(d)){ html += `<td${cls}><span class="zero">—</span></td>`; continue; }
      const sec = (history[d]?.projects?.[p]) || 0;
      const rounded = Math.round(sec/3600)*3600;
      kwRounded += rounded; kwActual += sec;
      colRounded.set(d, (colRounded.get(d)||0) + rounded);
      colActual .set(d, (colActual .get(d)||0) + sec);
      html += `<td${cls}>${fmtDayCell(sec)}</td>`;
    }
    totRounded += kwRounded; totActual += kwActual;
    html += `<td class="kw-sum">${fmtSumCell(kwActual, kwRounded)}</td></tr>`;
  }

  html += '<tr class="foot-row"><td class="project-name">Summe</td>';
  for(const d of g.allDates){
    const cls = d === today ? ' class="today"' : '';
    html += virtSet.has(d) ? `<td${cls}><span class="zero">—</span></td>`
                           : `<td${cls}>${fmtSumCell(colActual.get(d)||0, colRounded.get(d)||0)}</td>`;
  }
  html += `<td class="kw-sum grand">${fmtSumCell(totActual, totRounded)}</td></tr></tbody></table>`;
  wrap.innerHTML = nav + html;
}

document.getElementById('weekFileInp').addEventListener('change', async (e)=>{
  if(!e.target.files.length) return;
  const res = await handleWeekFile(e.target.files[0]);
  renderWeekSummary(res);
  renderWeekView();
  e.target.value = '';
});

// ═══════════════════════════════════════════════════════════
