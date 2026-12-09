// ═══════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// HELPERS (muss vor INIT stehen, da bootstrapConfig es nutzt)
// ═══════════════════════════════════════════════════════════
function elapsedNow(){ return Date.now()-startTs; }

// Netto-Anwesenheit in ms: (Referenz − Arbeitsbeginn − Σ Pausen) × 1000
// Gibt null zurück wenn kein Arbeitsbeginn gesetzt.
function calcAnwesenheitMs(){
  const startStr = document.getElementById('azStart')?.value;
  if(!startStr) return null;
  const startS = parseTime(startStr);
  if(!isFinite(startS)) return null;
  const endStr = document.getElementById('azEnd')?.value;
  const endS   = endStr ? parseTime(endStr) : null;
  const refS   = (endS != null && isFinite(endS)) ? endS : nowSec();
  let pauseSec = 0;
  for(const p of pausen){
    if(!p.von) continue;
    const v = parseTime(p.von);
    if(!isFinite(v)) continue;
    if(p.bis){
      const b = parseTime(p.bis);
      if(isFinite(b)) pauseSec += Math.max(0, b - v);
    } else {
      pauseSec += Math.max(0, refS - v);
    }
  }
  return (refS - startS - pauseSec) * 1000;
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
