// ═══════════════════════════════════════════════════════════
// WOCHENZUSAMMENFASSUNG (eigener Tab)
// ═══════════════════════════════════════════════════════════
// Auswahl gilt bis zum Neuladen.
const sumState = {
  selected: new Set(),   // isoKeys der gewählten KW
  mode: 'rounded',       // 'rounded' (h) | 'exact' (hh:mm)
  unbooked: false        // „Ungebucht" einbeziehen
};

// Spaltenüberschrift „KW41"; mit Jahr, wenn die Auswahl mehrere ISO-Jahre umfasst
function sumWeekLabel(w, multiYear){
  const kw = 'KW' + String(w.week).padStart(2,'0');
  return multiYear ? `${kw}/${w.year}` : kw;
}

// Zeilenreihenfolge: Projekt-Buttons aus den Einstellungen, dann übrige
// Projekte alphabetisch, „Ungebucht" (falls gewählt) zuletzt.
function sumOrderProjects(names){
  const set = new Set(names);
  const ordered = labels.slice(1).filter(l => set.has(l));
  const rest = names.filter(n => n !== UNBOOKED_LABEL && labels.indexOf(n) === -1)
                    .sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));
  const out = [...ordered, ...rest];
  if(set.has(UNBOOKED_LABEL)) out.push(UNBOOKED_LABEL);
  return out;
}

// Rechnet die Zusammenfassung. Werte je Zelle:
//   h   = Σ der pro Tag gerundeten Stunden (wie „Σ KW" der Wochenübersicht)
//   min = Σ der Minuten (abgerundet je Woche und Projekt)
// Zeilen- und Spaltensummen = Summe der angezeigten Zellwerte.
function buildSummary(){
  const groups = buildWeekGroups().filter(g => sumState.selected.has(g.key));
  const multiYear = new Set(groups.map(g => g.weekObj.year)).size > 1;
  const cols = groups.map(g => ({ key:g.key, weekObj:g.weekObj, label:sumWeekLabel(g.weekObj, multiYear), dates:g.dates }));

  // Sekunden je Projekt und KW
  const secs = new Map();   // name → Map(key → {rounded, actual})
  for(const c of cols){
    for(const d of c.dates){
      for(const [name, sec] of Object.entries(history[d]?.projects || {})){
        if(name === UNBOOKED_LABEL && !sumState.unbooked) continue;
        if(!sec) continue;
        if(!secs.has(name)) secs.set(name, new Map());
        const m = secs.get(name);
        const v = m.get(c.key) || { rounded:0, actual:0 };
        v.rounded += Math.round(sec/3600);
        v.actual  += sec;
        m.set(c.key, v);
      }
    }
  }
  const names = sumOrderProjects([...secs.keys()].filter(n => [...secs.get(n).values()].some(v => v.actual > 0)));
  const rows = names.map(name => {
    const m = secs.get(name);
    const h   = cols.map(c => m.get(c.key)?.rounded || 0);
    const min = cols.map(c => Math.floor((m.get(c.key)?.actual || 0) / 60));
    return { name, co: coOf(name), h, min, hSum: h.reduce((a,b)=>a+b,0), minSum: min.reduce((a,b)=>a+b,0) };
  });
  const colSum = key => cols.map((_,i) => rows.reduce((a,r)=>a+r[key][i],0));
  const foot = { h: colSum('h'), min: colSum('min') };
  foot.hSum   = foot.h.reduce((a,b)=>a+b,0);
  foot.minSum = foot.min.reduce((a,b)=>a+b,0);
  return { cols, rows, foot, multiYear };
}

function fmtMinHHMM(min){ return String(Math.floor(min/60)).padStart(2,'0') + ':' + String(min%60).padStart(2,'0'); }

// Kennung der vorhandenen KW, um die Auswahlliste nur bei Änderung neu aufzubauen
let sumWeeksSig = '';

// Aufruf aus dem Takt (Tab sichtbar): Auswahlliste neu, wenn sich die KW geändert
// haben (Import, Löschen, Tageswechsel), sonst nur die Tabelle.
function renderSummarySync(){
  const sig = buildWeekGroups().map(g => g.key).join(',');
  if(sig !== sumWeeksSig) renderSummary(); else renderSummaryTable();
}

// Steuerelemente + Tabelle aufbauen (beim Öffnen des Tabs und nach Änderungen)
function renderSummary(){
  const wrap = document.getElementById('summaryWrap');
  if(!wrap) return;
  const groups = buildWeekGroups();
  sumWeeksSig = groups.map(g => g.key).join(',');
  // nicht mehr vorhandene KW (gelöscht) aus der Auswahl entfernen
  const keys = new Set(groups.map(g => g.key));
  for(const k of [...sumState.selected]) if(!keys.has(k)) sumState.selected.delete(k);

  const weeks = groups.map(g => `<label class="sum-week">
      <input type="checkbox" ${sumState.selected.has(g.key) ? 'checked' : ''} onchange="sumToggleWeek(${g.key}, this.checked)">
      ${isoLabel(g.weekObj)}</label>`).join('');

  wrap.innerHTML = `
    <div class="sum-title">Wochenzusammenfassung</div>
    <div class="sum-weeks">${weeks}</div>
    <div class="sum-controls">
      <div class="sum-mode">
        <button class="ctrl-btn ${sumState.mode==='rounded'?'primary':''}" onclick="sumSetMode('rounded')">gerundet (h)</button>
        <button class="ctrl-btn ${sumState.mode==='exact'?'primary':''}" onclick="sumSetMode('exact')">minutengenau (hh:mm)</button>
      </div>
      <label class="sum-unbooked"><input type="checkbox" ${sumState.unbooked ? 'checked' : ''} onchange="sumSetUnbooked(this.checked)"> Ungebucht einbeziehen</label>
      <button class="ctrl-btn" id="sumCsvBtn" onclick="exportSummaryCsv()">📄 CSV exportieren</button>
    </div>
    <div id="sumTable"></div>`;
  renderSummaryTable();
}

// Nur die Tabelle (auch für die 4-s-Aktualisierung, Bedienelemente bleiben)
function renderSummaryTable(){
  const c = document.getElementById('sumTable');
  if(!c) return;
  const btn = document.getElementById('sumCsvBtn');
  if(sumState.selected.size === 0){
    c.innerHTML = '<div class="week-placeholder">Kalenderwochen oben auswählen.</div>';
    if(btn) btn.disabled = true;
    return;
  }
  const s = buildSummary();
  if(btn) btn.disabled = false;
  const exact = sumState.mode === 'exact';
  const val = (h, min) => exact ? fmtMinHHMM(min) : String(h);
  let html = '<table class="sum-table"><thead><tr><th class="project-head">Projekt</th><th class="co-head">CO</th>';
  for(const col of s.cols) html += `<th>${col.label}</th>`;
  html += '<th class="kw-sum-head">Summe</th></tr></thead><tbody>';
  if(!s.rows.length){
    html += `<tr><td class="project-name" colspan="${s.cols.length+3}"><span class="zero">Keine gebuchten Zeiten in den gewählten Wochen.</span></td></tr>`;
  }
  for(const r of s.rows){
    html += `<tr><td class="project-name">${escapeHtml(r.name)}</td><td class="co">${escapeHtml(r.co)}</td>`;
    s.cols.forEach((_,i) => { html += `<td>${val(r.h[i], r.min[i])}</td>`; });
    html += `<td class="kw-sum">${val(r.hSum, r.minSum)}</td></tr>`;
  }
  html += '<tr class="foot-row"><td class="project-name">Summe</td><td class="co"></td>';
  s.cols.forEach((_,i) => { html += `<td>${val(s.foot.h[i], s.foot.min[i])}</td>`; });
  html += `<td class="kw-sum grand">${val(s.foot.hSum, s.foot.minSum)}</td></tr></tbody></table>`;
  c.innerHTML = html;
}

function sumToggleWeek(key, on){
  if(on) sumState.selected.add(key); else sumState.selected.delete(key);
  renderSummaryTable();
}
function sumSetMode(mode){ sumState.mode = mode; renderSummary(); }
function sumSetUnbooked(on){ sumState.unbooked = on; renderSummaryTable(); }

// ── CSV-Export (Excel, deutsch: Semikolon, UTF-8 mit BOM) ─────
// Zwei Blöcke untereinander: gerundet in Stunden, minutengenau in Minuten.
function csvField(v){
  const s = String(v);
  return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
}

function buildSummaryCsv(s){
  const lines = [];
  const block = (title, key, sumKey) => {
    lines.push(csvField(title));
    lines.push(['Projekt', 'CO', ...s.cols.map(c => c.label), 'Summe'].map(csvField).join(';'));
    for(const r of s.rows) lines.push([r.name, r.co, ...r[key], r[sumKey]].map(csvField).join(';'));
    lines.push(['Summe', '', ...s.foot[key], s.foot[sumKey]].map(csvField).join(';'));
  };
  block('Gerundet (h)', 'h', 'hSum');
  lines.push('');
  block('Minutengenau (min)', 'min', 'minSum');
  return '﻿' + lines.join('\r\n') + '\r\n';
}

// Dateiname: KW41-KW44_2026.csv · KW41_2026.csv · KW52_2026-KW02_2027.csv
function summaryCsvName(s){
  const first = s.cols[0].weekObj, last = s.cols[s.cols.length-1].weekObj;
  const kw = w => 'KW' + String(w.week).padStart(2,'0');
  if(first.year !== last.year) return `${kw(first)}_${first.year}-${kw(last)}_${last.year}.csv`;
  if(first.week === last.week) return `${kw(first)}_${first.year}.csv`;
  return `${kw(first)}-${kw(last)}_${first.year}.csv`;
}

function exportSummaryCsv(){
  if(sumState.selected.size === 0) return;
  updateHistoryForToday(); flushHistory();
  const s = buildSummary();
  dl(new Blob([buildSummaryCsv(s)], {type:'text/csv;charset=utf-8'}), summaryCsvName(s));
}
