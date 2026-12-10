// ═══════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// HELPERS (muss vor INIT stehen, da bootstrapConfig es nutzt)
// ═══════════════════════════════════════════════════════════
function elapsedNow(){ return Date.now()-startTs; }

// Gesetzliche Mindestpause (ArbZG), gleitend, aus der Bruttoanwesenheit
// (Referenz − Arbeitsbeginn, Pausen eingeschlossen):
//   bis 6:00 → 0 · 6:00–6:30 → steigt auf 30 min · bis 9:00 → 30 min
//   9:00–9:15 → steigt auf 45 min · darüber (auch über 10 h) → 45 min
// Gleitend: die Arbeitszeit fällt durch den Abzug nicht unter 6:00 bzw. 9:00
// Bruttoanwesenheit – 30 min.
function legalPauseSec(grossSec){
  return Math.min(30*60, Math.max(0, grossSec - 6*3600))
       + Math.min(15*60, Math.max(0, grossSec - 9*3600));
}

// Zeiten eines Tages in Sekunden. refS = Feierabend bzw. aktuelle Uhrzeit;
// eine offene Pause zählt bis refS.
//   gross  = refS − Beginn            booked = Σ eingetragene Pausen
//   legal  = Mindestpause(gross)      pause  = max(booked, legal)  (angerechnet)
//   net    = gross − pause            (Netto-Anwesenheit = Arbeitszeit)
function dayTimes(startS, refS, pauseList){
  let booked = 0;
  for(const p of pauseList){
    if(!p.von) continue;
    const v = parseTime(p.von);
    if(!isFinite(v)) continue;
    if(p.bis){
      const b = parseTime(p.bis);
      if(isFinite(b)) booked += Math.max(0, b - v);
    } else {
      booked += Math.max(0, refS - v);
    }
  }
  const gross = refS - startS;
  const legal = legalPauseSec(gross);
  const pause = Math.max(booked, legal);
  return { gross, booked, legal, pause, net: gross - pause };
}

// dayTimes() für den laufenden Tag; null ohne Arbeitsbeginn
function currentDayTimes(){
  const startStr = document.getElementById('azStart')?.value;
  if(!startStr) return null;
  const startS = parseTime(startStr);
  if(!isFinite(startS)) return null;
  const endStr = document.getElementById('azEnd')?.value;
  const endS   = endStr ? parseTime(endStr) : null;
  const refS   = (endS != null && isFinite(endS)) ? endS : nowSec();
  return dayTimes(startS, refS, pausen);
}

// Netto-Anwesenheit (Arbeitszeit) in ms; null ohne Arbeitsbeginn
function calcAnwesenheitMs(){
  const t = currentDayTimes();
  return t ? t.net * 1000 : null;
}

// Gespeicherten Tag mit Arbeitsbeginn und Feierabend nach der Pausenregel
// neu berechnen: totalSec = Netto-Anwesenheit, Ungebucht = max(0, Netto −
// Σ eigene Projekte). Projektzeiten bleiben unverändert. Tage ohne Beginn
// oder Feierabend bleiben, wie sie sind. Rückgabe: true, wenn geändert.
function normalizeDayPause(day){
  if(!day || !day.arbeitsbeginn || !day.feierabend) return false;
  const startS = parseTime(day.arbeitsbeginn), endS = parseTime(day.feierabend);
  if(!isFinite(startS) || !isFinite(endS) || endS < startS) return false;
  const t = dayTimes(startS, endS, Array.isArray(day.pausen) ? day.pausen : []);
  const projects = day.projects || (day.projects = {});
  let other = 0;
  for(const [name, sec] of Object.entries(projects)) if(name !== UNBOOKED_LABEL) other += sec || 0;
  const ub = Math.max(0, t.net - other);
  let changed = false;
  if((projects[UNBOOKED_LABEL] || 0) !== ub && (ub > 0 || UNBOOKED_LABEL in projects)){
    projects[UNBOOKED_LABEL] = ub; changed = true;
  }
  if((day.totalSec || 0) !== t.net){ day.totalSec = t.net; changed = true; }
  return changed;
}

function projectMs(i){
  if(i === 0){
    const anwMs = calcAnwesenheitMs();
    if(anwMs !== null){
      // Ungebucht = Anwesenheit_netto − Σ(andere Projekt-Counter), darf negativ sein
      let otherMs = 0;
      for(let j = 1; j < count; j++){
        otherMs += (j === active && !pauseActive) ? acc[j] + elapsedNow() : acc[j];
      }
      return anwMs - otherMs;
    }
  }
  if(pauseActive) return acc[i];  // bei Pause läuft kein Projekt-Counter
  return i===active ? acc[i]+elapsedNow() : acc[i];
}
function totalMs(){
  const anwMs = calcAnwesenheitMs();
  if(anwMs !== null) return anwMs;
  return pauseActive ? accTotal : accTotal+elapsedNow();
}
function commitActive(){
  if(pauseActive){ startTs = Date.now(); return; }  // kein Counter läuft
  const e=elapsedNow(); acc[active]+=e; accTotal+=e; startTs=Date.now();
}
function fmt(ms){ const s=Math.max(0,Math.floor(ms/1000)); return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(v=>String(v).padStart(2,'0')).join(':'); }
function fmtSec(s,sign=false){ const neg=s<0; s=Math.abs(Math.floor(s)); const str=[Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(v=>String(v).padStart(2,'0')).join(':'); return (neg?'−':(sign?'+':''))+str; }
function fmtTod(sec){ sec=((sec%86400)+86400)%86400; return String(Math.floor(sec/3600)).padStart(2,'0')+':'+String(Math.floor((sec%3600)/60)).padStart(2,'0'); }
function parseTime(s){ if(!s)return null; const[h,m]=s.split(':').map(Number); return h*3600+m*60; }
function nowSec(){ const n=new Date(); return n.getHours()*3600+n.getMinutes()*60+n.getSeconds(); }
function secToHHMM(s){ return String(Math.floor(s/3600)).padStart(2,'0')+':'+String(Math.floor((s%3600)/60)).padStart(2,'0'); }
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
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
