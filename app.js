
/*
Vida em Missões • 2.0 • sem login • offline
- tudo localStorage (export/import JSON)
- sons 8-bit via WebAudio
- música de fundo (1 faixa) via DataURL salvo local
- treino: registro por músculo + sugestão de progressão
- estudo: blocos
- dieta: kcal + macros com metas
- mapa: ranks e marcos
*/

const STORAGE_KEY = "vem_no_login_v2";

const MISSIONS = [
  { id:"spirit", ico:"✝️", title:"Espírito", desc:"Oração manhã + noite", xp:20 },
  { id:"body", ico:"💪", title:"Corpo", desc:"Treino ou caminhada forte", xp:25 },
  { id:"mind", ico:"🧠", title:"Mente", desc:"1 bloco 50 min de estudo", xp:25 },
  { id:"discipline", ico:"🔥", title:"Disciplina", desc:"Sem pornografia + controlar compulsão", xp:30 },
  { id:"control", ico:"📵", title:"Controle", desc:"Celular dentro do limite", xp:15 },
];

const MUSCLES = [
  "Peito","Costas","Ombro","Bíceps","Tríceps","Perna (quad)","Posterior","Glúteo","Panturrilha","Abdômen","Trapézio"
];

const RANKS = [
  { name:"C", min:0,   max:299,  note:"Você está começando. Não inventa moda: cumpre o básico." },
  { name:"B", min:300, max:799,  note:"Você está ficando consistente. Agora não para." },
  { name:"A", min:800, max:1499, note:"Você já é raro. Só perde se relaxar." },
  { name:"S", min:1500, max:999999, note:"Elite. Aqui é disciplina, não motivação." },
];

const MAP_NODES = [
  { id:"n1", title:"7 dias limpo", need: 150,  text:"Disciplina começa aqui." },
  { id:"n2", title:"14 dias",      need: 350,  text:"Você já consegue dizer não." },
  { id:"n3", title:"30 dias",      need: 700,  text:"Hábito vira identidade." },
  { id:"n4", title:"60 dias",      need: 1100, text:"Você manda no seu corpo." },
  { id:"n5", title:"90 dias",      need: 1500, text:"Campanha completa. Nível novo." },
];

function isoDay(d=new Date()){
  const x = new Date(d);
  x.setHours(0,0,0,0);
  return x.toISOString().slice(0,10);
}

function weekKey(d=new Date()){
  // semana ISO simplificada: ano-semana (segunda como início)
  const date = new Date(d);
  date.setHours(0,0,0,0);
  const day = (date.getDay()+6)%7; // 0=segunda
  date.setDate(date.getDate()-day);
  const y = date.getFullYear();
  const start = new Date(y,0,1);
  const diff = Math.floor((date-start)/86400000);
  const w = Math.floor(diff/7)+1;
  return `${y}-W${String(w).padStart(2,"0")}`;
}

function defaultState(){
  return {
    meta: { createdAt: Date.now(), version: "2.0-no-login" },
    cfg: {
      kcalGoal: 2500, pGoal: 170, cGoal: 250, fGoal: 70,
      wake:"04:40",
      musicVol: 0.35,
      musicDataUrl: "",
      jesusImgDataUrl: ""
    },
    xp: 0,
    level: 1,
    streak: 0,
    lastDay: isoDay(),
    // diários
    daily: {
      // "YYYY-MM-DD": { missions: {id:true/false}, readingPages:0, studyMin:0, diet:{kcal,p,c,f}, workoutCount:0 }
    },
    // logs
    studyLogs: [], // {day, topic, minutes, ts}
    workoutSets: [], // {day, muscle, exercise, sets, reps, weight, ts}
    dietDays: [], // {day, kcal,p,c,f, ts}
    boss: { name:"7 dias limpo", goal:7, progress:0, week: weekKey() }
  };
}

function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return defaultState();
    const s = JSON.parse(raw);
    // migrações leves
    if(!s.cfg) s.cfg = defaultState().cfg;
    if(!s.daily) s.daily = {};
    if(!s.studyLogs) s.studyLogs = [];
    if(!s.workoutSets) s.workoutSets = [];
    if(!s.dietDays) s.dietDays = [];
    if(!s.boss) s.boss = defaultState().boss;
    return s;
  }catch(e){
    return defaultState();
  }
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = load();

/* ---------- SOM 8-BIT ----------- */
let audioCtx = null;
function beep(freq=440, ms=80, type="square", gain=0.04){
  try{
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = gain;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    setTimeout(()=>{ try{o.stop()}catch(e){} }, ms);
  }catch(e){}
}
function sfxDone(){ beep(880,70,"square",0.05); setTimeout(()=>beep(1320,60,"square",0.04), 80); }
function sfxErr(){ beep(220,120,"sawtooth",0.05); }
function sfxLevel(){ beep(660,90,"square",0.05); setTimeout(()=>beep(990,90,"square",0.05), 110); setTimeout(()=>beep(1320,120,"square",0.05), 240); }

/* ---------- MÚSICA ---------- */
const bgm = new Audio();
bgm.loop = true;
function musicApply(){
  bgm.volume = clamp(state.cfg.musicVol ?? 0.35, 0, 1);
  if(state.cfg.musicDataUrl){
    bgm.src = state.cfg.musicDataUrl;
  }
}
function musicOn(){
  musicApply();
  if(!bgm.src){ toast("Escolha uma música primeiro."); sfxErr(); return; }
  bgm.play().then(()=>toast("Música ON")).catch(()=>toast("Clique de novo (bloqueio do navegador)."));
}
function musicOff(){
  try{ bgm.pause(); }catch(e){}
  toast("Música OFF");
}

/* ---------- UI helpers ---------- */
const el = (id)=>document.getElementById(id);
function clamp(n,a,b){ return Math.max(a, Math.min(b,n)); }
function toast(msg){
  el("statusLine").textContent = msg;
  setTimeout(()=>{ if(el("statusLine").textContent===msg) el("statusLine").textContent="Pronto."; }, 2200);
}
function ensureToday(){
  const today = isoDay();
  if(state.lastDay !== today){
    // virar dia
    // penalidade por falhar no básico
    const y = state.daily[state.lastDay];
    const done = y ? countMissionsDone(y.missions||{}) : 0;
    if(done < MISSIONS.length){
      state.streak = 0;
      state.xp = Math.max(0, state.xp - 25);
    }
    state.lastDay = today;
  }
  if(!state.daily[today]){
    state.daily[today] = {
      missions: Object.fromEntries(MISSIONS.map(m=>[m.id,false])),
      readingPages: 0,
      studyMin: 0,
      diet: { kcal:0, p:0, c:0, f:0 },
      workoutCount: 0
    };
  }
  // reset semanal boss
  const wk = weekKey();
  if(state.boss.week !== wk){
    state.boss.week = wk;
    state.boss.progress = 0;
  }
}

function countMissionsDone(m){
  return MISSIONS.reduce((acc,mi)=>acc + (m[mi.id]?1:0), 0);
}

function calcLevel(xp){
  // lvl cresce a cada 200xp + leve aceleração
  let lvl = 1;
  let need = 200;
  let remaining = xp;
  while(remaining >= need){
    remaining -= need;
    lvl++;
    need = Math.floor(200 + (lvl-1)*30);
  }
  return { lvl, inLevel: remaining, need };
}

function rankOf(xp){
  for(const r of RANKS){
    if(xp >= r.min && xp <= r.max) return r;
  }
  return RANKS[0];
}

/* ---------- Render ---------- */
function render(){
  ensureToday();
  const today = isoDay();
  const d = state.daily[today];
  const done = countMissionsDone(d.missions);

  el("todayDone").textContent = String(done);
  el("todayTotal").textContent = String(MISSIONS.length);

  // semana (35 = 5 missões * 7 dias)
  const wk = weekKey();
  let weekDone = 0;
  let daysCount = 0;
  for(const [day,log] of Object.entries(state.daily)){
    if(weekKey(new Date(day)) === wk){
      weekDone += countMissionsDone(log.missions||{});
      daysCount++;
    }
  }
  el("weekDone").textContent = String(weekDone);
  el("weekTotal").textContent = String(MISSIONS.length*7);

  // boss
  el("bossName").textContent = state.boss.name;
  el("bossGoal").textContent = String(state.boss.goal);
  el("bossProg").textContent = String(state.boss.progress);

  // streak
  el("streak").textContent = String(state.streak);

  // xp/level/rank
  const lv = calcLevel(state.xp);
  state.level = lv.lvl;
  el("levelText").textContent = `Nível ${lv.lvl}`;
  el("xpText").textContent = `${state.xp} XP`;
  const pct = Math.round((lv.inLevel / lv.need) * 100);
  el("xpBar").style.width = `${pct}%`;
  const rk = rankOf(state.xp);
  el("rank").textContent = rk.name;

  // missions
  const box = el("missions");
  box.innerHTML = "";
  for(const m of MISSIONS){
    const isDone = !!d.missions[m.id];
    const row = document.createElement("div");
    row.className = "mission";
    row.innerHTML = `
      <div class="m-left">
        <div class="m-ico">${m.ico}</div>
        <div>
          <div class="m-title">${m.title}</div>
          <div class="m-desc">${m.desc}</div>
        </div>
      </div>
      <div class="m-right">
        <span class="badge">+${m.xp} XP</span>
        <button class="btn ${isDone ? "ghost":""}" data-m="${m.id}">${isDone ? "Feito" : "Concluir"}</button>
      </div>
    `;
    row.querySelector("button").addEventListener("click", ()=>toggleMission(m.id));
    box.appendChild(row);
  }

  // leitura
  el("readingPages").value = d.readingPages || 0;
  el("readingInfo").textContent = `Hoje: ${d.readingPages||0} pág • Semana: ${sumWeekReading(wk)} pág`;

  // treino select
  const muscleSel = el("muscle");
  if(!muscleSel.options.length){
    for(const name of MUSCLES){
      const o = document.createElement("option");
      o.value = name; o.textContent = name;
      muscleSel.appendChild(o);
    }
  }

  // tabelas
  renderWorkoutTable();
  renderStudyTable();
  renderDiet();

  // mapa
  renderMap(rk);

  // imagem
  const img = el("jesusImg");
  if(state.cfg.jesusImgDataUrl){
    img.src = state.cfg.jesusImgDataUrl;
    img.parentElement.classList.add("hasimg");
  }else{
    img.removeAttribute("src");
    img.parentElement.classList.remove("hasimg");
  }

  // cfg inputs
  el("cfgKcal").value = state.cfg.kcalGoal ?? 2500;
  el("cfgP").value = state.cfg.pGoal ?? 170;
  el("cfgC").value = state.cfg.cGoal ?? 250;
  el("cfgF").value = state.cfg.fGoal ?? 70;
  el("cfgWake").value = state.cfg.wake ?? "04:40";
  el("cfgVol").value = state.cfg.musicVol ?? 0.35;
}

function sumWeekReading(wk){
  let total = 0;
  for(const [day,log] of Object.entries(state.daily)){
    if(weekKey(new Date(day))===wk) total += (log.readingPages||0);
  }
  return total;
}

/* ---------- Actions ---------- */
function toggleMission(id){
  ensureToday();
  const today = isoDay();
  const d = state.daily[today];
  const before = !!d.missions[id];
  d.missions[id] = !before;

  if(!before){
    const m = MISSIONS.find(x=>x.id===id);
    state.xp += m ? m.xp : 10;
    sfxDone();
  }else{
    // desfazer tira xp leve
    state.xp = Math.max(0, state.xp - 10);
    sfxErr();
  }

  // streak regra: streak sobe se completar todas missões do dia
  const done = countMissionsDone(d.missions);
  if(done === MISSIONS.length){
    state.streak += 1;
    state.boss.progress = clamp(state.boss.progress + 1, 0, state.boss.goal);
    sfxLevel();
  }

  save();
  render();
}

function markStudyQuick(){
  ensureToday();
  const today = isoDay();
  state.daily[today].studyMin = (state.daily[today].studyMin||0) + 50;
  state.studyLogs.unshift({ day: today, topic:"(rápido)", minutes: 50, ts: Date.now() });
  state.xp += 10;
  save(); sfxDone(); render();
  toast("Estudo registrado.");
}

function addWorkoutQuick(){
  ensureToday();
  const today = isoDay();
  state.daily[today].workoutCount = (state.daily[today].workoutCount||0) + 1;
  state.xp += 10;
  save(); sfxDone(); render();
  toast("Treino registrado (rápido).");
}

function addMealQuick(){
  const kcal = Number(prompt("Kcal da refeição (aprox):","400")||"0");
  if(!kcal) return;
  ensureToday();
  const today = isoDay();
  state.daily[today].diet.kcal += kcal;
  state.xp += 3;
  save(); sfxDone(); render();
  toast("Refeição registrada.");
}

function newDayForce(){
  // força virar dia (útil pra testar)
  const today = isoDay();
  state.lastDay = "1900-01-01";
  save();
  ensureToday();
  toast("Dia virado (teste).");
  render();
}

function saveReading(){
  ensureToday();
  const today = isoDay();
  const val = clamp(Number(el("readingPages").value||0), 0, 9999);
  state.daily[today].readingPages = val;
  if(val>0){ state.xp += 2; sfxDone(); }
  save(); render();
  toast("Leitura salva.");
}

function saveWorkoutSet(){
  ensureToday();
  const day = isoDay();
  const muscle = el("muscle").value;
  const exercise = (el("exercise").value||"").trim() || "(sem nome)";
  const sets = clamp(Number(el("sets").value||0), 1, 50);
  const reps = clamp(Number(el("reps").value||0), 1, 200);
  const weight = clamp(Number(el("weight").value||0), 0, 500);

  state.workoutSets.unshift({ day, muscle, exercise, sets, reps, weight, ts: Date.now() });
  state.daily[day].workoutCount = (state.daily[day].workoutCount||0) + 1;
  state.xp += 8;
  save(); sfxDone(); render();
  toast("Set salvo.");

  // dica progressão
  const last = findLastWeight(muscle, exercise);
  if(last !== null){
    const suggested = suggestNext(weight, last);
    el("workoutTip").textContent = `Progressão: último foi ${last}kg. Se hoje foi “limpo”, próxima meta: ${suggested}kg (ou +1 rep).`;
  }else{
    el("workoutTip").textContent = "Primeiro registro desse exercício. Agora dá pra evoluir de verdade.";
  }
}

function findLastWeight(muscle, exercise){
  // procurar registro anterior (ignorando o mais recente que acabou de entrar)
  const arr = state.workoutSets.filter(x=>x.muscle===muscle && x.exercise===exercise);
  if(arr.length < 2) return null;
  return Number(arr[1].weight);
}
function suggestNext(todayW, lastW){
  // regra simples: se hoje >= last, sobe 2.5% arredondado pra 0.5
  const base = Math.max(todayW, lastW);
  const up = base * 1.025;
  return Math.round(up*2)/2;
}

function saveStudy(){
  ensureToday();
  const day = isoDay();
  const topic = (el("topic").value||"").trim() || "(sem tema)";
  const minutes = clamp(Number(el("minutes").value||0), 5, 600);

  state.studyLogs.unshift({ day, topic, minutes, ts: Date.now() });
  state.daily[day].studyMin = (state.daily[day].studyMin||0) + minutes;
  state.xp += Math.min(15, Math.floor(minutes/10));
  save(); sfxDone(); render();
  toast("Estudo salvo.");
}

function saveDiet(){
  ensureToday();
  const day = isoDay();
  const kcal = clamp(Number(el("kcal").value||0), 0, 99999);
  const p = clamp(Number(el("p").value||0), 0, 9999);
  const c = clamp(Number(el("c").value||0), 0, 9999);
  const f = clamp(Number(el("f").value||0), 0, 9999);

  state.daily[day].diet = { kcal, p, c, f };

  // salva snapshot no histórico (1 por dia)
  const idx = state.dietDays.findIndex(x=>x.day===day);
  const item = { day, kcal, p, c, f, ts: Date.now() };
  if(idx>=0) state.dietDays[idx] = item; else state.dietDays.unshift(item);

  state.xp += 5;
  save(); sfxDone(); render();
  toast("Dieta salva.");
}

function renderWorkoutTable(){
  const box = el("workoutTable");
  const rows = state.workoutSets.slice(0, 12);
  box.innerHTML = rows.length ? "" : `<div class="tiny">Sem registros ainda. Começa simples.</div>`;
  for(const r of rows){
    const div = document.createElement("div");
    div.className = "trow";
    div.innerHTML = `
      <div class="muted">${r.day}</div>
      <div><b>${r.muscle}</b> • ${esc(r.exercise)}</div>
      <div>${r.sets}x${r.reps} • <b>${r.weight}kg</b></div>
    `;
    box.appendChild(div);
  }
}
function renderStudyTable(){
  const box = el("studyTable");
  const rows = state.studyLogs.slice(0, 12);
  box.innerHTML = rows.length ? "" : `<div class="tiny">Sem blocos ainda. Faz 50 min e registra.</div>`;
  for(const r of rows){
    const div = document.createElement("div");
    div.className = "trow";
    div.innerHTML = `
      <div class="muted">${r.day}</div>
      <div><b>${esc(r.topic)}</b></div>
      <div>${r.minutes} min</div>
    `;
    box.appendChild(div);
  }
}

function renderDiet(){
  ensureToday();
  const day = isoDay();
  const d = state.daily[day].diet || {kcal:0,p:0,c:0,f:0};
  const goal = Number(state.cfg.kcalGoal||0) || 1;
  const pct = clamp(Math.round((d.kcal/goal)*100), 0, 100);
  el("dietBar").style.width = `${pct}%`;
  el("dietText").textContent = `${d.kcal} / ${goal} kcal`;
  el("macroText").textContent = `P${d.p}/${state.cfg.pGoal} C${d.c}/${state.cfg.cGoal} G${d.f}/${state.cfg.fGoal}`;

  // tabela últimos dias
  const box = el("dietTable");
  const rows = state.dietDays
    .slice()
    .sort((a,b)=>b.day.localeCompare(a.day))
    .slice(0, 10);
  box.innerHTML = rows.length ? "" : `<div class="tiny">Sem histórico ainda.</div>`;
  for(const r of rows){
    const div = document.createElement("div");
    div.className = "trow";
    div.innerHTML = `
      <div class="muted">${r.day}</div>
      <div>${r.kcal} kcal • P${r.p} C${r.c} G${r.f}</div>
      <div class="muted">Meta: ${state.cfg.kcalGoal} kcal</div>
    `;
    box.appendChild(div);
  }
}

function renderMap(rk){
  const box = el("map");
  box.innerHTML = "";
  for(const n of MAP_NODES){
    const div = document.createElement("div");
    const locked = state.xp < n.need;
    div.className = "node" + (locked ? " locked" : " active");
    div.innerHTML = `
      <h4>${locked ? "🔒" : "✅"} ${n.title}</h4>
      <p>${n.text}</p>
      <p><b>${n.need} XP</b> • atual: ${state.xp} XP</p>
    `;
    box.appendChild(div);
  }
  // dica rank
  const tip = document.createElement("div");
  tip.className = "node active";
  tip.innerHTML = `
    <h4>🏷️ Rank ${rk.name}</h4>
    <p>${rk.note}</p>
    <p><b>XP:</b> ${state.xp}</p>
  `;
  box.appendChild(tip);
}

function esc(s){
  return String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
}

/* ---------- Nav ---------- */
function showTab(name){
  const tabs = ["home","workout","study","diet","map","config"];
  for(const t of tabs){
    el("tab-"+t).classList.toggle("hidden", t!==name);
  }
  document.querySelectorAll(".navbtn").forEach(b=>{
    b.classList.toggle("active", b.dataset.tab===name);
  });
  toast(`Aba: ${name}`);
}

/* ---------- Config ---------- */
function saveCfg(){
  state.cfg.kcalGoal = clamp(Number(el("cfgKcal").value||0), 0, 99999);
  state.cfg.pGoal = clamp(Number(el("cfgP").value||0), 0, 9999);
  state.cfg.cGoal = clamp(Number(el("cfgC").value||0), 0, 9999);
  state.cfg.fGoal = clamp(Number(el("cfgF").value||0), 0, 9999);
  state.cfg.wake = el("cfgWake").value || "04:40";
  state.cfg.musicVol = clamp(Number(el("cfgVol").value||0.35), 0, 1);
  musicApply();
  save(); sfxDone(); render();
  toast("Config salva.");
}

function exportData(){
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vida-em-missoes-backup-${isoDay()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast("Exportado.");
}

function importData(file){
  const fr = new FileReader();
  fr.onload = ()=>{
    try{
      const obj = JSON.parse(fr.result);
      state = obj;
      save();
      render();
      toast("Importado.");
      sfxLevel();
    }catch(e){
      toast("Import falhou.");
      sfxErr();
    }
  };
  fr.readAsText(file);
}

/* ---------- Upload música e imagem ---------- */
function loadMusicFile(file){
  const fr = new FileReader();
  fr.onload = ()=>{
    state.cfg.musicDataUrl = String(fr.result||"");
    save();
    musicApply();
    toast("Música carregada.");
    sfxDone();
  };
  fr.readAsDataURL(file);
}

function loadImgFile(file){
  const fr = new FileReader();
  fr.onload = ()=>{
    state.cfg.jesusImgDataUrl = String(fr.result||"");
    save();
    render();
    toast("Imagem aplicada.");
    sfxDone();
  };
  fr.readAsDataURL(file);
}

/* ---------- Reset ---------- */
function resetAll(){
  const ok = confirm("Resetar tudo local? Isso apaga progresso do navegador.");
  if(!ok) return;
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState();
  save();
  render();
  toast("Reset feito.");
  sfxErr();
}

/* ---------- Init ---------- */
document.addEventListener("click", ()=>{
  // desbloqueia áudio no primeiro clique (iOS)
  if(audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(()=>{});
}, {once:true});

document.querySelectorAll(".navbtn").forEach(b=>{
  b.addEventListener("click", ()=>showTab(b.dataset.tab));
});

el("btnSaveReading").addEventListener("click", saveReading);
el("btnSaveSet").addEventListener("click", saveWorkoutSet);
el("btnSaveStudy").addEventListener("click", saveStudy);
el("btnSaveDiet").addEventListener("click", saveDiet);

el("btnMarkStudy").addEventListener("click", markStudyQuick);
el("btnAddWorkout").addEventListener("click", addWorkoutQuick);
el("btnAddMeal").addEventListener("click", addMealQuick);
el("btnNewDay").addEventListener("click", newDayForce);

el("btnSaveCfg").addEventListener("click", saveCfg);
el("btnExport").addEventListener("click", exportData);
el("btnImport").addEventListener("click", ()=> el("importFile").click());
el("importFile").addEventListener("change", (e)=>{
  const f = e.target.files && e.target.files[0];
  if(f) importData(f);
  e.target.value = "";
});

el("musicFile").addEventListener("change", (e)=>{
  const f = e.target.files && e.target.files[0];
  if(f) loadMusicFile(f);
  e.target.value = "";
});
el("btnMusicOn").addEventListener("click", musicOn);
el("btnMusicOff").addEventListener("click", musicOff);

el("imgFile").addEventListener("change", (e)=>{
  const f = e.target.files && e.target.files[0];
  if(f) loadImgFile(f);
  e.target.value = "";
});
el("btnClearImg").addEventListener("click", ()=>{
  state.cfg.jesusImgDataUrl = "";
  save(); render(); toast("Imagem removida.");
});

el("btnReset").addEventListener("click", resetAll);
el("btnQuickDone").addEventListener("click", ()=>{
  ensureToday();
  const day = isoDay();
  for(const m of MISSIONS) state.daily[day].missions[m.id] = true;
  state.xp += 50;
  state.streak += 1;
  save(); sfxLevel(); render();
  toast("Tudo concluído (teste).");
});

musicApply();
render();
showTab("home");
