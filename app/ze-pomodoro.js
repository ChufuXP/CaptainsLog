// POMODORO
// ═══════════════════════════════════════════════════════════
const POMO_COLORS={focus:'#c41010',short:'#4a9',long:'#48c'};
const POMO_LABELS={focus:'🍅 Fokuszeit',short:'☕ Kurze Pause',long:'🌿 Lange Pause'};
const POMO_ICONS ={focus:'🍅',short:'☕',long:'🌿'};

function pomoPhaseMs(){ return pomo[{focus:'focusMin',short:'shortMin',long:'longMin'}[pomo.phase]]*60000; }

function pomoResetTimer(){
  pomo.running=false;
  pomo.endTs=null;
  pomo.totalMs=pomoPhaseMs();
  pomo.remainMs=pomo.totalMs;
  renderPomoDisplay();
}
function pomoRestartCycle(){
  pomo.running=false;
  pomo.endTs=null;
  pomo.phase='focus';
  pomo.cycleNum=1;
  pomo.totalMs=pomoPhaseMs();
  pomo.remainMs=pomo.totalMs;
  renderPomoDisplay();
}

// Toggle Play/Pause (kein automatischer Projektwechsel mehr)
function pomoToggle(){
  if(pomo.running){
    pomo.remainMs = Math.max(0, pomo.endTs - Date.now());
    pomo.running  = false;
    pomo.endTs    = null;
  } else {
    pomo.endTs   = Date.now() + pomo.remainMs;
    pomo.running = true;
  }
  renderPomoDisplay();
}

// Phasen-Übergang
function pomoAdvance(){
  if(pomo.phase==='focus'){
    if(pomo.cycleNum>=pomo.maxCycles){ pomo.phase='long'; pomo.cycleNum=1; }
    else{ pomo.cycleNum++; pomo.phase='short'; }
  } else if(pomo.phase==='short'){
    pomo.phase='focus';
  } else { // long
    pomo.phase='focus';
    pomo.cycleNum=1;
  }
  pomo.totalMs = pomoPhaseMs();
  pomo.remainMs= pomo.totalMs;

  if(pomo.autoStart){
    pomo.endTs = Date.now() + pomo.remainMs;
    pomo.running = true;
  } else {
    // Bug-Fix: ohne autoStart explizit stoppen, sonst Endlos-Piepsen
    pomo.running = false;
    pomo.endTs   = null;
  }
  renderPomoDisplay();
}

function pomoTick(){
  if(!pomo.running) return;
  pomo.remainMs = Math.max(0, pomo.endTs - Date.now());
  if(pomo.remainMs <= 0){
    if(pomo.sound) beep();
    pomoAdvance();
  }
}

// Queue-Generierung: aktuelle Position + alles bis inkl. nächste lange Pause
function generateQueue(){
  const items = [];
  let phase = pomo.phase;
  let cycleNum = pomo.cycleNum;
  let guard = 0;
  while(true){
    items.push({ phase, cycleNum });
    if(phase === 'long') break;
    if(++guard > 50) break;
    if(phase === 'focus'){
      if(cycleNum >= pomo.maxCycles){ phase = 'long'; }
      else { cycleNum++; phase = 'short'; }
    } else if(phase === 'short'){
      phase = 'focus';
    }
  }
  return items;
}
function queueItemLabel(it){
  if(it.phase==='focus') return `Fokus ${it.cycleNum} von ${pomo.maxCycles}`;
  if(it.phase==='short') return `Kurze Pause`;
  return `Lange Pause`;
}
function queueItemDurationMs(it){
  return pomo[{focus:'focusMin',short:'shortMin',long:'longMin'}[it.phase]] * 60000;
}
function queueItemDurationLabel(it){
  const m = pomo[{focus:'focusMin',short:'shortMin',long:'longMin'}[it.phase]];
  return `${m} min`;
}

function renderPomoQueue(){
  const c = document.getElementById('pomoQueue');
  if(!c) return;
  const queue = generateQueue();
  c.innerHTML = queue.map((it,idx)=>{
    const current = idx === 0;
    const icon = POMO_ICONS[it.phase];
    const label = queueItemLabel(it);
    let dur;
    if(current){
      const remMs = pomo.running ? Math.max(0, pomo.endTs - Date.now()) : pomo.remainMs;
      const s = Math.ceil(remMs/1000);
      dur = String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
    } else {
      dur = queueItemDurationLabel(it);
    }
    const cls = 'queue-item' + (current ? ' current '+it.phase : '');
    const handler = current ? '' : `onclick="jumpToQueueItem(${idx})"`;
    return `<div class="${cls}" ${handler}>
      <span class="queue-icon">${icon}</span>
      <span class="queue-label">${label}</span>
      <span class="queue-duration">${dur}</span>
    </div>`;
  }).join('');
}

function jumpToQueueItem(idx){
  if(idx === 0) return;
  pendingJumpIdx = idx;
  const queue = generateQueue();
  const target = queue[idx];
  const txt = queueItemLabel(target);
  document.getElementById('pomoJumpConfirmText').textContent =
    `Aktuellen Block abbrechen und zu "${txt}" springen?`;
  document.getElementById('pomoJumpConfirm').classList.add('show');
}
function cancelJump(){
  pendingJumpIdx = null;
  document.getElementById('pomoJumpConfirm').classList.remove('show');
}
function confirmJump(){
  if(pendingJumpIdx == null) return;
  const queue = generateQueue();
  const target = queue[pendingJumpIdx];
  if(!target){ cancelJump(); return; }
  pomo.phase    = target.phase;
  pomo.cycleNum = target.cycleNum;
  pomo.totalMs  = pomoPhaseMs();
  pomo.remainMs = pomo.totalMs;
  pomo.running  = false;
  pomo.endTs    = null;
  pendingJumpIdx = null;
  document.getElementById('pomoJumpConfirm').classList.remove('show');
  renderPomoDisplay();
}

function renderPomoDisplay(){
  const rem = pomo.running ? Math.max(0, pomo.endTs - Date.now()) : pomo.remainMs;
  const s = Math.ceil(rem/1000);
  document.getElementById('pomoCountdown').textContent =
    String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');

  const lbl = document.getElementById('pomoPhaseLabel');
  lbl.textContent = POMO_LABELS[pomo.phase];
  lbl.className = 'pomo-phase-label '+pomo.phase;

  document.getElementById('pomoToggleIcon').textContent = pomo.running ? '⏸' : '▶';

  const frac = pomo.totalMs>0 ? rem/pomo.totalMs : 1;
  const circ = 169.6;
  const fg = document.getElementById('pomoRingFg');
  fg.style.strokeDashoffset = circ*(1-frac);
  fg.style.stroke = POMO_COLORS[pomo.phase];

  renderPomoQueue();
}

// Grenzen der Pomodoro-Einstellungen (Minuten bzw. Zyklen)
const POMO_LIMITS={ focusMin:[1,99], shortMin:[1,30], longMin:[1,60], maxCycles:[1,10] };

// Gespeicherte Pomodoro-Einstellungen übernehmen (ungültige Werte → Standard bleibt)
function applyPomoConfig(cfg){
  if(!cfg) return;
  for(const [k,[min,max]] of Object.entries(POMO_LIMITS)){
    const v = Number(cfg[k]);
    if(Number.isInteger(v)) pomo[k] = Math.max(min, Math.min(max, v));
  }
  if(typeof cfg.sound === 'boolean')     pomo.sound = cfg.sound;
  if(typeof cfg.autoStart === 'boolean') pomo.autoStart = cfg.autoStart;
  if(!pomo.running){ pomo.totalMs = pomoPhaseMs(); pomo.remainMs = pomo.totalMs; }
}

function pomoSett(key,dir){
  const [min,max]=POMO_LIMITS[key];
  pomo[key]=Math.max(min,Math.min(max,pomo[key]+dir));
  const phaseMap={focusMin:'focus',shortMin:'short',longMin:'long'};
  if(phaseMap[key]===pomo.phase && !pomo.running){
    pomo.totalMs=pomoPhaseMs(); pomo.remainMs=pomo.totalMs;
  }
  renderPomoSettings(); renderPomoDisplay();
  saveConfig();
}
function pomoToggleBool(key){ pomo[key]=!pomo[key]; renderPomoSettings(); saveConfig(); }
function renderPomoSettings(){
  ['focusMin','shortMin','longMin','maxCycles'].forEach(k=>{const el=document.getElementById('ps_'+k);if(el)el.textContent=pomo[k];});
  const s=document.getElementById('ps_sound');
  if(s){s.textContent=pomo.sound?'Ein':'Aus';s.classList.toggle('on',pomo.sound);}
  const a=document.getElementById('ps_auto');
  if(a){a.textContent=pomo.autoStart?'Ein':'Aus';a.classList.toggle('on',pomo.autoStart);}
}
function beep(){
  try{
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value=880; gain.gain.setValueAtTime(0.25,ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.7);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime+0.7);
  }catch(e){}
}

