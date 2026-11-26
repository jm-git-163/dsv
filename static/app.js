import { ic } from "/static/icons.js";
import { mascot, FOOD, cardInsert, cityMap, taxiCar, caller, confetti, puppy, PETS, petArt, OUTFITS, SPECIES_NAME } from "/static/art.js";
/* 3D 마을(three.js 약 2MB)은 3D를 켤 때만 불러온다 — 첫 화면을 가볍게 */
const mountVillage = (...a) => import("/static/village.js").then(m => m.mountVillage(...a));

const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const won = n => n.toLocaleString("ko-KR") + "원";
const alias = () => (store.get("alias", "") || "손님").slice(0, 20);
const guided = () => store.get("guided", true);
const stars = () => store.get("stars", 0);
const addStar = n => store.set("stars", stars() + n);
const bump = scene => store.set("done_" + scene, store.get("done_" + scene, 0) + 1);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 음성 · 소리 ---------- */
let lastSpeech = "";
// 서버에 ElevenLabs가 설정돼 있으면 자연스러운 목소리, 아니면(204·오류) 브라우저 기본 음성.
let VOICE_AUDIO = null, VOICE_SEQ = 0, TTS_OK = true, TTS_FAILS = 0;
/* 일레븐랩스가 안 될 때만 쓰는 대체 음성. 기계음이 덜한 한국어 '자연스러운(Natural/Online)' 목소리를 먼저 고른다. */
function bestKoVoice() {
  try { const vs = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)); if (!vs.length) return null;
    const rank = v => (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/sunhi|heami|yuna|seoyeon/i.test(v.name) ? 1 : 0);
    return vs.sort((a, b) => rank(b) - rank(a))[0]; } catch (e) { return null; }
}
function browserSay(text) {
  if (!("speechSynthesis" in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "ko-KR"; u.rate = 0.92; u.pitch = 1.05; u.volume = Math.min(1, vol("vol_voice") / 100);
    const v = bestKoVoice(); if (v) u.voice = v; u.onend = () => Music.duck(false); Music.duck(true); speechSynthesis.speak(u); } catch (e) {}
}
function say(text) {
  lastSpeech = text;
  if (!store.get("voice", true)) return;
  const seq = ++VOICE_SEQ;
  if (VOICE_AUDIO) { VOICE_AUDIO.pause(); VOICE_AUDIO = null; } try { speechSynthesis.cancel(); } catch (e) {}
  if (!TTS_OK) return browserSay(text);
  fetch("/api/tts?t=" + encodeURIComponent(text.slice(0, 220))).then(r => {
    if (r.status === 204) { TTS_FAILS++; if (TTS_FAILS >= 3) TTS_OK = false; throw 0; } if (!r.ok) throw 0; TTS_FAILS = 0; return r.blob(); })
    .then(b => { if (seq !== VOICE_SEQ) return; VOICE_AUDIO = new Audio(URL.createObjectURL(b)); VOICE_AUDIO.volume = Math.min(1, vol("vol_voice") / 100); Music.duck(true); VOICE_AUDIO.onended = () => Music.duck(false); return VOICE_AUDIO.play(); })
    .catch(() => { if (seq === VOICE_SEQ) browserSay(text); });
}
const Sfx = { ctx: null,
  tone(f, d = .12, type = "sine", v = .08, when = 0) {
    if (!store.get("sfx", true)) return;
    try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); const t = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + .05); } catch (e) {} },
  /* v19: 실제 효과음(CC0 — UI SFX 'soft' 묶음·Kenney). 파일을 미리 디코딩해 두고 바로 재생(지연 없음), 실패하면 예전 합성음 */
  buf: {}, loading: false,
  load() { if (this.loading) return; this.loading = true;
    try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    ["press", "success", "error", "achievement", "reward", "bonus", "notification", "open", "close", "select", "level-up", "complete", "streak", "progress-step", "warning", "toggle-on", "drop", "k_drop_002", "k_glass_002"]
      .forEach(n => fetch(`/static/sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(a => this.ctx.decodeAudioData(a)).then(b => { this.buf[n] = b; }).catch(() => {}));
    ["chime", "fanfare", "pet_bark", "pet_eat", "pet_pour"]
      .forEach(n => fetch(`/static/audio/${n}.mp3`).then(r => r.arrayBuffer()).then(a => this.ctx.decodeAudioData(a)).then(b => { this.buf[n] = b; }).catch(() => {})); },
  play(n, v = .55, rate = 1) { if (!store.get("sfx", true)) return false; this.load(); const b = this.buf[n]; if (!b || !this.ctx) return false;
    try { if (this.ctx.state === "suspended") this.ctx.resume(); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v * vol("vol_sfx") / 80;
      s.connect(g).connect(this.ctx.destination); s.start(); return true; } catch (e) { return false; } },
  /* 사료 '바삭' 소리: 짧은 잡음 몇 번을 대역 필터로 걸러 씹는 느낌 */
  crunch(times = 4) { if (!store.get("sfx", true)) return; this.load(); const c = this.ctx; if (!c) return;
    for (let k = 0; k < times; k++) { const t = c.currentTime + k * .16 + Math.random() * .04, len = .07, b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = 1800 + Math.random() * 1400; f.Q.value = .9; g.gain.value = .45;
      s.connect(f).connect(g).connect(c.destination); s.start(t); } },
  tap() { this.play("press", .45) || this.tone(880, .08, "triangle", .05); },
  ok() { this.play("success", .55) || (this.tone(660, .12, "triangle", .07), this.tone(990, .18, "triangle", .07, .09)); },
  no() { this.play("error", .45) || this.tone(220, .18, "square", .03); },
  win() { this.play("fanfare", .55) || this.play("achievement", .6) || [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .3, "triangle", .07, i * .11)); },
  reward() { this.play("chime", .55) || this.play("reward", .6) || this.win(); },
  bark() { this.play("pet_bark", .5) || this.pop(); },
  pop() { this.play("bonus", .5, 1.1) || this.tap(); },
  notify() { this.play("notification", .55) || this.ok(); },
};
document.addEventListener("pointerdown", () => Sfx.load(), { once: true, passive: true });
/* v19 배경음악: Suno로 만든 곡(홈 'Evening in the Village', 반려동물 'Bouncy Block Jump').
   안내 음성이 나오는 동안은 소리를 확 줄였다가(덕킹) 끝나면 되돌린다 → 음악이 설명을 덮지 않게. 설정에서 끌 수 있음. */
const vol = k => store.get(k, { vol_voice: 100, vol_sfx: 80, vol_music: 60 }[k]);
const Music = { on: false, el: null, cur: "", get vol() { return .37 * vol("vol_music") / 100; }, ducked: false,
  applyVol() { if (this.el && this.on) this.el.volume = Math.max(0, Math.min(1, this.ducked ? this.vol * .22 : this.vol)); },
  file: { home: "/static/audio/bgm_home.mp3", pet: "/static/audio/bgm_pet.mp3" },
  start(track) { this.on = true; store.set("music", true); this.track(track || this.cur || "home"); },
  stop() { this.on = false; store.set("music", false); if (this.el) { this.el.pause(); } },
  track(name) { this.cur = name; if (!this.on) return;
    if (this.el && this.el.dataset.t === name) { if (this.el.paused) this.el.play().catch(() => {}); return; }
    const old = this.el, a = new Audio(this.file[name]); a.loop = true; a.volume = 0; a.dataset.t = name; this.el = a;
    a.play().then(() => this.fade(a, this.ducked ? this.vol * .22 : this.vol, 900)).catch(() => {});
    if (old) this.fade(old, 0, 700, () => old.pause()); },
  fade(a, to, ms, done) { const from = a.volume, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); k < 1 ? requestAnimationFrame(step) : done && done(); }; requestAnimationFrame(step); },
  duck(on) { this.ducked = on; if (this.el && this.on) this.fade(this.el, on ? this.vol * .22 : this.vol, on ? 200 : 600); } };

function toast(msg, icon = "lightbulb", ms = 2800) {
  document.querySelectorAll(".toast").forEach(t => t.remove());
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status");
  t.innerHTML = `${ic(icon, "fill")}<span>${esc(msg)}</span>`; document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
let VIL = null, DRILL_T = null, CUR = "", CLEAN = [];
function view(title) {
  clearTimeout(DRILL_T); CUR = title; CLEAN.splice(0).forEach(f => { try { f(); } catch (e) {} });
  if (VIL) { try { VIL.destroy(); } catch (e) {} VIL = null; }
  document.querySelectorAll(".toast,.scrim,.sheet2").forEach(t => t.remove());
  document.body.classList.toggle("on-home", title === "꿈결 안심 마을");
  $("#title").textContent = title; document.title = title + " — 꿈결 안심 마을"; window.scrollTo(0, 0);
  /* 영상 기법 '디졸브': 화면이 툭 바뀌지 않고 0.28초 동안 부드럽게 겹쳐 나타난다(움직임 줄이기 설정이면 생략) */
  if (!reduce && app) { app.classList.remove("dz"); void app.offsetWidth; app.classList.add("dz"); }
}
function applyZoom() { document.documentElement.style.setProperty("--z", store.get("zoom", 1)); }
applyZoom();
if (!store.get("mig_v15_3d", false)) { store.set("use3d", true); store.set("mig_v15_3d", true); }
$("#homeBtn").innerHTML = `${ic("house", "fill")}<span>처음으로</span>`;
$("#sayBtn").innerHTML = `${ic("speaker-high", "fill")}<span>다시 듣기</span>`;
$("#homeBtn").onclick = () => { Sfx.tap(); home(); };
$("#sayBtn").onclick = () => say(lastSpeech || "처음 화면입니다.");
document.addEventListener("click", e => { if (e.target.closest("button")) Sfx.tap(); }, true);

let SCENES = {};
fetch("/static/scenes/manifest.json").then(r => r.json()).then(m => { SCENES = m.scenes || {}; }).catch(() => {});
function scenePhoto(key) {
  const sc = SCENES[key]; if (!sc) return "";
  const media = /\.(mp4|webm)$/.test(sc.file) ? `<video src="/static/scenes/${esc(sc.file)}" autoplay muted loop playsinline></video>` : `<img src="/static/scenes/${esc(sc.file)}" alt="${esc(sc.alt || "")}">`;
  return `<div class="scene-photo">${media}<span>AI 생성 가상 장면</span></div>`;
}
const COURSES = [
  { id: "kiosk", tile: "coral", icon: "coffee", title: "카페 키오스크", sub: "메뉴 고르고 카드로 결제하기", go: () => kiosk() },
  { id: "taxi", tile: "gold", icon: "taxi", title: "택시 부르기", sub: "목적지 고르고 차량 번호 확인하기", go: () => taxi() },
  { id: "scam", tile: "violet", icon: "phone-call", title: "사기 전화 막기", sub: "AI와 가상 통화로 연습하기", go: () => scam() },
  { id: "info", tile: "mint", icon: "shield-check", title: "안심 정보", sub: "신고 번호와 대처 순서", go: () => info() },
];
const FRIENDS = [
  { id: "ask", tile: "coral", icon: "chat-circle-text", title: "무엇이든 물어보세요", sub: "휴대폰·생활 속 막히는 일, 말로 물어보세요", go: () => ask() },
  { id: "talk", tile: "violet", icon: "heart", title: "말벗 안심이", sub: "심심할 때 도란도란 이야기 나눠요", go: () => companion() },
  { id: "pet", tile: "gold", icon: "sparkle", title: "반려동물 친구", sub: "강아지·고양이·앵무새·열대어·거북이… 옷 입히고 재롱 보기", go: () => pet() },
  { id: "brag", tile: "mint", icon: "trophy", title: "가족에게 자랑하기", sub: "내 연습 성적표를 카톡으로 보내요", go: () => brag() },
];

/* ================================================================ 홈 */
function webgl() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } }
function home() {
  Music.track("home");
  view("꿈결 안심 마을");
  const st = stars(), lv = Math.floor(st / 5) + 1, xp = (st % 5) / 5 * 100;
  const next = COURSES.slice(0, 3).find(c => store.get("done_" + c.id, 0) === 0) || COURSES[(st % 3)];
  const hour = new Date().getHours(), hi = hour < 11 ? "좋은 아침이에요" : hour < 18 ? "반가워요" : "편안한 저녁이에요";
  const show3d = store.get("use3d", true) && webgl();
  const hud = `<div class="hud">
      <div class="profile glass">${mascot("smile", 52)}<div><b>${store.get("alias", "") ? esc(store.get("alias", "")) + "님, " : ""}${hi}</b>
        <div class="lv">Lv.${lv}<span class="xp"><i style="width:${xp}%"></i></span></div></div></div>
      <div class="starpill glass">${ic("star", "fill")}${st}</div></div>`;
  const dly = daily(), streak = stampStreak();
  const missionCard = `<div class="m3 mission glass"><div class="m3-h"><span class="k">오늘의 3가지</span><b>${Object.values(dly.tasks).filter(Boolean).length} / 3</b>${streak ? `<span class="fire">🔥 ${streak}일 연속</span>` : ""}</div>
      <div class="m3-row">${DAILY.map(([k, t, i, tile]) => `<button class="m3b ${dly.tasks[k] ? "ok" : ""}" data-m="${k}"><span class="tile sm ${tile}">${dly.tasks[k] ? ic("check-circle", "fill") : ic(i, "fill")}</span>${t}</button>`).join("")}</div></div>`;
  app.innerHTML = `
  ${show3d ? `<section class="stage pop">${hud}<div class="village" id="village" role="region" aria-label="3D 마을 광장. 건물 이름표를 누르면 연습이 시작돼요"></div><div class="v-loading" id="vload">${mascot("smile", 72)}<b>마을로 가는 중…</b><span class="bar"><i></i></span></div>
     <div class="drag-hint">${ic("hand-pointing", "fill")} 손가락으로 밀어 마을을 둘러보세요</div>${missionCard}</section>`
    : `<section class="hero2 pop">${mascot("smile", 76)}<div><h2>${store.get("alias", "") ? esc(store.get("alias", "")) + "님, " : ""}${hi}</h2><p>Lv.${lv} · 별 ${st}개 · 오늘도 하나씩 천천히!</p></div></section>${missionCard.replace("mission glass", "mission glass\" style=\"position:static;margin-bottom:8px")}`}
  <div class="askwrap"><button class="askbar" id="askbar"><div class="tile coral">${ic("chat-circle-text", "fill")}</div><span class="asktx"><b>궁금한 것 물어보기</b><small>말로 해도 돼요</small></span></button>
    <button class="homemic" id="homeMic" aria-label="말로 하기: 가고 싶은 곳이나 궁금한 것을 말해 주세요">${ic("microphone", "fill")}<span>말로<br>하기</span></button></div>
  <div id="pick"></div><button class="sosinline" id="sosInline">${ic("siren", "fill")}<span><b>혹시 당했어요?</b><small>돈을 보냈거나 앱을 깔았다면 지금 눌러요</small></span></button><div id="todayCard"></div><div id="stampBoard"></div>
  ${HOME_GROUPS.map(([g, sub, ids]) => { const T = homeTiles(show3d).filter(t => ids.includes(t.id));
    return `<div class="sec-h grp"><h2>${g}</h2><span class="src">${sub}</span></div>
  <div class="hgrid">${T.map(t => `<button class="htile" data-h="${t.id}"><span class="tile ${t.tile}">${t.art || ic(t.icon, "fill")}</span><b>${t.title}</b>${t.badge ? `<small>${t.badge}</small>` : ""}</button>`).join("")}</div>`; }).join("")}`;
  app.querySelectorAll("[data-h]").forEach(b => b.onclick = () => homeTiles(show3d).find(t => t.id === b.dataset.h).go());
  voiceInput($("#homeMic"), voiceNav);
  app.querySelectorAll("[data-c]").forEach(b => b.onclick = () => COURSES.find(c => c.id === b.dataset.c).go());
  app.querySelectorAll("[data-m]").forEach(b => b.onclick = () => dailyGo(b.dataset.m, next));
  stampBoard($("#stampBoard"));
  $("#askbar").onclick = () => ask();
  todayCard($("#todayCard"));
  todayPick($("#pick"), show3d);
  $("#sosInline").onclick = () => sos();

  if (show3d) mountVillage($("#village"), id => COURSES.find(c => c.id === id).go(), { reduceMotion: reduce, world: store.get("world", "plaza") })
    .then(v => { $("#vload")?.remove(); if (document.body.contains($("#village"))) VIL = v; else v.destroy(); })
    .catch(e => { console.warn(e); const vl = $("#vload"); if (vl) vl.innerHTML = `${mascot("think", 64)}<b>3D 마을을 불러오지 못했어요</b><button class="btn btn-pri" id="v3retry" style="margin-top:10px">${ic("arrow-right", "bold")} 다시 불러오기</button>`; const r = $("#v3retry"); if (r) r.onclick = home; });
  say("꿈결 안심 마을에 오신 걸 환영해요. 건물 이름표나 아래 연습 코스를 눌러 주세요.");
  armDrill();
}

/* ================================================================ 깜짝 연습 전화
   진짜 사기 전화는 "연습하자"고 예고하고 오지 않는다. 마을을 둘러보는 중에 예고 없이 걸려 오는
   전화에 몸이 먼저 반응하도록(모르는 번호 → 거절, 받았으면 끊고 확인) 하루 한 번 훈련한다. */
const DRILL_CALLERS = [["모르는 번호", "휴대전화"], ["국제전화", "+로 시작하는 해외 발신"], ["발신번호 표시 제한", "번호가 숨겨져 있어요"], ["모르는 번호", "02 지역번호 · 일반전화"]];
function armDrill(ms = 25000) {
  clearTimeout(DRILL_T);
  const force = new URLSearchParams(location.search).has("drill");
  if (!force && (!store.get("drill", true) || store.get("drill_day", "") === new Date().toDateString())) return;
  DRILL_T = setTimeout(() => { if (CUR === "꿈결 안심 마을" && !document.querySelector(".scrim,.incoming")) incoming(); }, force ? 1500 : ms);
}
function incoming() {
  store.set("drill_day", new Date().toDateString());
  const [name, sub] = DRILL_CALLERS[Math.floor(Math.random() * DRILL_CALLERS.length)];
  const t0 = performance.now(), sec = () => Math.max(1, Math.round((performance.now() - t0) / 1000));
  const ov = document.createElement("div"); ov.className = "incoming"; ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-label", "연습 전화가 왔어요");
  let ringT = null, alive = true;
  const ringOnce = () => { if (!alive) return; [0, .18, .5, .68].forEach(w => Sfx.tone(w % .5 ? 1318 : 1046, .14, "sine", .06, w)); try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch (e) {} ringT = setTimeout(ringOnce, 2200); };
  const stop = () => { alive = false; clearTimeout(ringT); clearTimeout(missT); try { navigator.vibrate && navigator.vibrate(0); } catch (e) {} };
  const close = () => { stop(); ov.classList.add("out"); setTimeout(() => ov.remove(), 250); };
  ov.innerHTML = `<div class="in-tag">${ic("sparkle", "fill")} 깜짝 연습 전화 · AI 가상 상황</div>
    <div class="in-who"><div class="ring big">${caller("agency")}</div><h3>${name}</h3><p>${sub}</p></div>
    <div class="in-tip">${ic("lightbulb", "fill")} 진짜 사기 전화도 이렇게 예고 없이 와요. 어떻게 하시겠어요?</div>
    <div class="in-acts">
      <button class="in-btn dec" id="inDec"><span class="o">${ic("phone-x", "fill")}</span>거절</button>
      <button class="in-btn acc" id="inAcc"><span class="o">${ic("phone-call", "fill")}</span>받기</button></div>
    <button class="in-later" id="inLater">오늘은 연습 안 할래요</button>`;
  document.body.appendChild(ov); ringOnce(); say(`전화가 왔어요. ${name}. 받을까요, 거절할까요?`);
  const result = (how) => { markDaily("practice");
    stop(); const s = sec(); addStar(2); Sfx.win();
    post("/api/task/log", { alias: alias(), scene: "drill", duration_s: s, mistakes: 0 }).catch(() => {});
    const best = store.get("drill_best", 0); const nb = !best || s < best; if (nb) store.set("drill_best", s);
    ov.innerHTML = `<div class="in-res pop">${mascot("wow", 96)}
      <h3>${how === "miss" ? "안 받으셔도 괜찮아요!" : "잘 거절하셨어요!"}</h3>
      <div class="in-stat"><b>${s}초</b><span>${nb ? "최고 기록" : `최고 ${best}초`}</span></div>
      <ul class="in-rules"><li>${ic("check-circle", "fill")}<span>모르는 번호는 안 받아도 돼요. 중요한 일이면 문자나 음성 메시지가 남아요.</span></li>
      <li>${ic("check-circle", "fill")}<span>걱정되면 <b>그 기관 대표번호</b>를 직접 찾아 걸어 확인해요.</span></li>
      <li>${ic("check-circle", "fill")}<span>받았는데 돈·앱 설치·개인정보 이야기가 나오면 바로 끊어요.</span></li></ul>
      <p class="src">별 2개를 받았어요 ⭐⭐ · 출처: 금융감독원 보이스피싱 예방 수칙</p>
      <button class="btn btn-pri" id="inOk">${ic("check-circle", "fill")} 확인</button>
      <button class="btn btn-sec" id="inBrag">${ic("trophy", "fill")} 가족에게 자랑하기</button>
      <button class="btn btn-sec" id="inTry">${ic("phone-call", "fill")} 받았다면? 통화 대응도 연습하기</button></div>`;
    say(`잘하셨어요. ${s}초 만에 대응했어요. 모르는 번호는 받지 않아도 괜찮아요.`);
    $("#inOk", ov).onclick = () => { close(); home(); };
    $("#inTry", ov).onclick = answer;
    $("#inBrag", ov).onclick = () => { close(); brag(); };
  };
  const answer = async () => {
    stop(); ov.remove(); view("사기 전화 막기");
    toast("모르는 번호는 안 받아도 돼요. 받았다면 이상한 말이 나올 때 바로 끊으면 돼요", "lightbulb", 3600);
    S = await post("/api/scam/start", { alias: alias(), scenario: null });
    callScreen(-1);
    say("받으셨네요. 이상한 말이 나오면 언제든 끊고 직접 확인하기를 누르세요.");
  };
  const missT = setTimeout(() => alive && result("miss"), 30000);
  $("#inDec", ov).onclick = () => result("decline");
  $("#inAcc", ov).onclick = answer;
  $("#inLater", ov).onclick = close;
}

function settings() {
  const z = store.get("zoom", 1);
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const sh = document.createElement("div"); sh.className = "sheet2"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-label", "내 설정");
  const seg = (label, key, opts) => `<span class="lbl">${label}</span><div class="seg" role="group" aria-label="${label}">${opts.map(([v, t, i]) =>
    `<button data-k="${key}" data-v='${JSON.stringify(v)}' aria-pressed="${JSON.stringify(store.get(key, opts[0][0])) === JSON.stringify(v)}">${i ? ic(i, "fill") : ""}${t}</button>`).join("")}</div>`;
  const draw = () => {
    sh.innerHTML = `<div class="grab"></div><h2 style="margin:6px 0 4px">내 설정</h2>
    <label class="lbl" for="nm">부르실 이름</label><input class="name" id="nm" maxlength="20" value="${esc(store.get("alias", ""))}" placeholder="예: 영희" autocomplete="off">
    <div class="vcheck" id="vcheck">목소리 상태를 확인하는 중…</div><div class="vcheck" id="kcheck">카카오톡 공유 상태를 확인하는 중…</div>
    ${installHint()}
    ${seg("연습 방법", "guided", [[true, "도움 받기", "lightbulb"], [false, "혼자 해보기", "trophy"]])}
    ${seg("글자 크기", "zoom", [[1, "보통", "text-aa"], [1.15, "크게", "text-aa"], [1.3, "아주 크게", "text-aa"]])}
    ${seg("3D 마을", "use3d", [[true, "보이기", "cube"], [false, "간단히", "list-bullets"]])}
    ${seg("마을 풍경", "world", [["plaza", "마을 광장", "storefront"], ["spring", "봄 마을", "sparkle"], ["basic", "그림 마을", "cube"]])}
    ${seg("깜짝 연습 전화 (하루 한 번)", "drill", [[true, "켜기", "phone-call"], [false, "끄기", "phone-x"]])}
    ${seg("음성 안내", "voice", [[true, "켜기", "speaker-high"], [false, "끄기", "speaker-slash"]])}
    ${seg("효과음", "sfx", [[true, "켜기", "sparkle"], [false, "끄기", "speaker-slash"]])}
    ${seg("배경 음악", "music", [[true, "켜기", "music-notes"], [false, "끄기", "speaker-slash"]])}
    <span class="lbl">소리 크기</span><div class="vols">${[["vol_voice", "안내 목소리", "speaker-high"], ["vol_sfx", "효과음", "sparkle"], ["vol_music", "배경 음악", "music-notes"]].map(([k, t, i]) =>
      `<div class="vol"><span class="vl">${ic(i, "fill")}${t}</span><input type="range" min="0" max="100" step="5" value="${vol(k)}" data-vol="${k}" aria-label="${t} 크기"><b>${vol(k)}</b><button class="vtest" data-test="${k}" aria-label="${t} 들어보기">${ic("speaker-high", "fill")}</button></div>`).join("")}</div>
    <button class="btn btn-pri" id="closeSet" style="margin-top:22px">${ic("check-circle", "fill")} 다 했어요</button>`;
    sh.querySelectorAll("[data-vol]").forEach(r => r.oninput = () => { store.set(r.dataset.vol, +r.value); r.nextElementSibling.textContent = r.value;
      if (r.dataset.vol === "vol_music") Music.applyVol(); });
    sh.querySelectorAll("[data-test]").forEach(b => b.onclick = () => { const k = b.dataset.test;
      if (k === "vol_voice") say("이 정도 크기로 안내해 드릴게요."); else if (k === "vol_sfx") Sfx.ok(); else { if (!Music.on) Music.start(); Music.applyVol(); } });
    sh.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const k = b.dataset.k, v = JSON.parse(b.dataset.v);
      if (k === "music") v ? Music.start() : Music.stop(); else store.set(k, v);
      if (k === "zoom") applyZoom(); if (k === "voice" && !v) try { speechSynthesis.cancel(); } catch (e) {} draw(); });
    $("#nm", sh).onchange = e => store.set("alias", e.target.value.trim().slice(0, 20));
    $("#closeSet", sh).onclick = close;
  };
  const close = () => { scrim.remove(); sh.remove(); home(); };
  scrim.onclick = close; document.body.append(scrim, sh); draw();
}

/* ================================================================ 단계 엔진 (고정 워크플로) */
/* 영상 기법 '랙 포커스'+'셀렉티브 컬러': 같은 단계에서 두 번 헤매면, 눌러야 할 버튼만 또렷한 색으로 남기고
   나머지는 흐리고 흑백으로 물러나게 해서 시선이 저절로 한 곳에 모이게 한다. 맞게 누르면 바로 풀린다. */
function spotlight(id) {
  document.body.classList.toggle("spot-on", !!id);
  document.querySelectorAll("[data-id]").forEach(b => b.classList.toggle("spot", !!id && b.dataset.id === id));
  if (id) { const t = document.querySelector(`[data-id="${CSS.escape(id)}"]`); t?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }); CLEAN.push(() => spotlight(null)); }
}
function makeTask(scene, steps) {
  let i = 0, mistakes = 0, stepMiss = 0, ended = false; const t0 = Date.now();
  const T = {
    get step() { return steps[i]; }, index: () => i, total: steps.length,
    head(missionIcon, tile, missionHtml) {
      const s = steps[i];
      return (i === 0 ? scenePhoto(scene) : "") + `<div class="mbar"><div class="tile ${tile}">${ic(missionIcon, "fill")}</div><div>${missionHtml}</div></div>
      <div class="prog"><span>${i + 1} / ${steps.length}</span><span class="bar"><i style="width:${Math.round(i / steps.length * 100)}%"></i></span></div>
      <div class="coach">${mascot(mistakes > 1 ? "think" : "smile", 64)}<div class="bub" role="note"><b>지금 할 일</b><p>${esc(s.say)}</p></div></div>`;
    },
    hit(id, el) {
      if (ended || !steps[i]) return false;               // 마지막 버튼을 두 번 눌러도 상·기록이 두 번 쌓이지 않게
      if (steps[i].id === id) { Sfx.ok(); spotlight(null); stepMiss = 0; i++; if (i >= steps.length) { ended = true; finish(); } return true; }
      mistakes++; stepMiss++; Sfx.no(); if (stepMiss >= 2) spotlight(steps[i].id); if (el) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
      toast(guided() ? "괜찮아요. 노란 테두리 버튼을 눌러 보세요." : "다시 한 번! 위의 안내 문장을 읽어 보세요.", "hand-pointing");
      return false;
    },
    mark() { const s = steps[i]; if (!s) return; if (guided()) document.querySelectorAll("[data-id]").forEach(b => b.classList.toggle("target", b.dataset.id === s.id)); say(s.say); },
  };
  function finish() {
    const dur = (Date.now() - t0) / 1000;
    fetch("/api/task/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ alias: alias(), scene, duration_s: dur, mistakes }) }).catch(() => {});
    const got = guided() ? 1 : 2; addStar(got); bump(scene); markDaily("practice");
    setTimeout(() => done(scene, dur, mistakes, got), 350);
  }
  return T;
}
function starsFor(mistakes) { return mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1; }
function done(scene, dur, mistakes, got) {
  const META = { kiosk: ["키오스크 연습", "키오스크 주문"], taxi: ["택시 연습", "택시 부르기"], bank: ["안심 송금 연습", "안심 송금"], hospital: ["병원 키오스크 연습", "병원 접수·수납"] };
  const [vt, nm] = META[scene] || ["연습", "연습"], k = starsFor(mistakes);
  view(vt);
  app.innerHTML = `<div class="result pop">${mascot("wow", 96)}<h3>${nm} 성공!</h3><p style="margin:0;color:var(--sub)">${guided() ? "다음엔 혼자서도 해 볼까요?" : "혼자서 해내셨어요. 대단해요!"}</p>
    <div class="starrow">${[0, 1, 2].map(i => `<span class="${i < k ? "on" : ""}">${ic("star", "fill")}</span>`).join("")}</div>
    <div class="stats"><div><b>${Math.round(dur)}초</b><span>걸린 시간</span></div><div><b>${mistakes}번</b><span>다시 누른 횟수</span></div></div>
    ${DONE_TIP[scene] ? `<div class="lesson">${ic("lightbulb", "fill")} <b>꿀팁</b> ${DONE_TIP[scene]}</div>` : scene === "taxi" ? `<div class="lesson">${ic("lightbulb", "fill")} <b>꿀팁</b> 택시가 오면 <b>차량 번호를 꼭 확인</b>하고 타세요.<br><span class="src">서울디지털재단 '어디나 5분 클래스'</span></div>`
      : `<div class="lesson">${ic("lightbulb", "fill")} <b>꿀팁</b> 키오스크마다 버튼 위치는 달라도 순서는 비슷해요: <b>장소 → 메뉴 → 옵션 → 담기 → 결제</b></div>`}
    <p style="font-weight:900;color:var(--gold-d);margin:12px 0 0">${ic("star", "fill")} +${got} · 모은 별 ${stars()}개</p></div>
    <button class="btn btn-pri" id="again">${ic("trophy", "fill")} 한 번 더 ${guided() ? "(이번엔 혼자서)" : ""}</button>
    <button class="btn btn-sec" id="toBrag">${ic("trophy", "fill")} 가족에게 자랑하기</button>
    <button class="btn btn-sec" id="toHome">${ic("house", "fill")} 마을로 돌아가기</button>`;
  $("#toBrag").onclick = () => brag(); Sfx.win(); confetti(); say(`${nm} 성공! 정말 잘하셨어요.`);
  $("#again").onclick = () => { if (guided()) store.set("guided", false); ({ kiosk: () => kiosk(true), taxi, bank, hospital }[scene] || home)(); };
  $("#toHome").onclick = home;
}

/* ================================================================ 카페 키오스크 */
const MENU = {
  coffee: [["americano", "아메리카노", 3000, "BEST"], ["latte", "카페라떼", 3800], ["mocha", "카페모카", 4200], ["decaf", "디카페인 아메리카노", 3500]],
  drink: [["citron", "유자차", 4000], ["juice", "딸기주스", 4500, "NEW"], ["ginger", "생강차", 4000], ["ade", "레몬에이드", 4300]],
  dessert: [["cake", "치즈케이크", 5000], ["bread", "소금빵", 3200, "BEST"], ["waffle", "와플", 4000], ["cookie", "쿠키", 2500]],
};
/* 실전 모드: 고령층이 키오스크를 어려워하는 큰 이유인 '뒷사람 눈치'(한국소비자원 49%)와
   화면을 오래 두면 '주문을 계속하시겠습니까?'가 뜨고 처음으로 돌아가는 무응답 시간 초과를 그대로 겪어 본다. */
function kioskMode() {
  view("카페 키오스크 연습");
  app.innerHTML = `<div class="hero2">${mascot("think", 72)}<div><h2>어떻게 연습할까요?</h2><p>처음이면 '차근차근', 익숙해지면 '실전'을 해 보세요</p></div></div>
    <button class="scn" id="kEasy"><div class="tile mint">${ic("lightbulb", "fill")}</div><span><b>차근차근 연습</b><small>시간 제한 없이 천천히 · 기다리는 사람 없음</small></span></button>
    <button class="scn" id="kReal"><div class="tile coral">${ic("user-circle", "fill")}</div><span><b>실전 연습<span class="new">진짜처럼</span></b><small>뒤에 줄 선 사람 · 오래 두면 '주문을 계속하시겠습니까?' · 시간 초과면 처음으로</small></span></button>
    <div class="lesson">${ic("lightbulb", "fill")} 어르신 49%가 키오스크에서 <b>뒷사람 눈치</b>가 가장 힘들다고 답했어요. 미리 겪어 보면 실제로는 덜 떨려요.<br><span class="src">한국소비자원 고령소비자 키오스크 조사(파이낸셜뉴스 2023.4 보도)</span></div>`;
  $("#kEasy").onclick = () => kiosk(false); $("#kReal").onclick = () => kiosk(true);
  say("천천히 연습할지, 실전처럼 연습할지 골라 주세요.");
}
const PERSON_C = [["#F6B38A", "#4C6FFF"], ["#E9A27B", "#2BB673"], ["#F2C29B", "#9B5DE5"], ["#D9956B", "#FF7A59"]];
const person = (i, h = 46) => { const [sk, cl] = PERSON_C[i % 4]; return `<svg viewBox="0 0 40 52" width="${h * .77}" height="${h}" aria-hidden="true"><circle cx="20" cy="14" r="10" fill="${sk}"/><path d="M14 9q6-8 13 0q-2-5-7-5t-6 5z" fill="#3A3340"/><rect x="5" y="27" width="30" height="25" rx="13" fill="${cl}"/></svg>`; };
function kiosk(real) {
  if (real === undefined) return kioskMode();
  view("카페 키오스크 연습");
  const T = makeTask("kiosk", [
    { id: "start", say: "화면 아무 곳이나 눌러 주문을 시작하세요." },
    { id: "dinein", say: "'매장에서 먹기'를 누르세요." },
    { id: "americano", say: "'아메리카노'를 누르세요." },
    { id: "hot", say: "따뜻한 음료로 'HOT'을 고르세요." },
    { id: "addcart", say: "'담기'를 눌러 장바구니에 넣으세요." },
    { id: "pay", say: "아래 '결제하기'를 누르세요." },
    { id: "card", say: "결제 방법으로 '카드'를 고르세요." },
    { id: "insert", say: "카드 그림을 눌러 카드를 꽂으세요." },
  ]);
  let cat = "coffee", item = null, temp = null, cart = [];
  const total = () => cart.reduce((a, x) => a + x.price, 0);
  const mission = `<b>미션</b> 따뜻한 <b>아메리카노 1잔</b>을 <b>매장에서</b> 먹기로 주문하고 <b>카드</b>로 결제하기`;
  // ---- 실전 모드 상태: 줄 선 사람 수, 무응답 타이머
  let queue = 1, idleT = null, cdT = null, qT = null, started = false;
  const IDLE_S = 20, CD_S = 10;
  const queueBar = () => real ? `<div class="kqueue" id="kq" aria-live="polite"><div class="ppl">${Array.from({ length: queue }, (_, i) => `<span class="pp" style="animation-delay:${i * .15}s">${person(i)}</span>`).join("")}</div>
    <div class="qtx"><b>뒤에 ${queue}명 기다리는 중</b><span>${queue >= 3 ? "급하면 '먼저 하세요'로 양보해도 괜찮아요" : "괜찮아요, 천천히 하셔도 돼요"}</span></div>
    <button class="yield" id="yield">${ic("hand-pointing", "fill")} 먼저 하세요</button></div>` : "";
  const stopTimers = () => { clearTimeout(idleT); clearInterval(cdT); };
  CLEAN.push(() => { stopTimers(); clearInterval(qT); });
  const armIdle = () => {
    if (!real || !started) return; stopTimers();
    idleT = setTimeout(() => {
      const box = document.createElement("div"); box.className = "ktimeout"; let n = CD_S;
      box.innerHTML = `<div class="kto pop"><p>주문을 계속하시겠습니까?</p><b id="kcd">${n}</b><span>초 후 처음 화면으로 돌아갑니다</span>
        <div class="kto-b"><button class="kto-home" id="ktoHome">처음으로</button><button class="kto-go" id="ktoGo">계속하기</button></div></div>`;
      document.querySelectorAll(".toast").forEach(t => t.remove()); $(".kscreen")?.appendChild(box); Sfx.tone(740, .25, "sine", .06); say("주문을 계속하시겠습니까? 계속하려면 계속하기를 누르세요.");
      if (guided()) $("#ktoGo", box).classList.add("target");
      const reset = msg => { stopTimers(); clearInterval(qT); toast(msg, "clock", 4200); kiosk(true); };
      cdT = setInterval(() => { n--; const el = $("#kcd", box); if (el) el.textContent = n; if (n <= 0) reset("시간이 지나 처음 화면으로 돌아갔어요. 실제 키오스크도 그래요. 다시 해 봐요!"); }, 1000);
      $("#ktoGo", box).onclick = () => { Sfx.ok(); box.remove(); stopTimers(); armIdle(); toast("잘하셨어요! '계속하기'를 누르면 고른 메뉴가 그대로 남아요.", "check-circle"); };
      $("#ktoHome", box).onclick = () => reset("처음으로 돌아갔어요. 담았던 메뉴는 모두 지워져요.");
    }, IDLE_S * 1000);
  };
  if (real) qT = setInterval(() => { if (!started || queue >= 4) return; queue++; const q = $("#kq"); if (q) q.outerHTML = queueBar(); bindYield();
  }, 14000);
  function bindYield() { const y = $("#yield"); if (y) y.onclick = () => { if (queue <= 0) return; queue--; Sfx.ok(); const q = $("#kq"); if (q) q.outerHTML = queueBar(); bindYield(); armIdle();
    toast("양보했어요. 뒷사람이 먼저 주문했어요. 이제 천천히 이어서 하세요.", "hand-pointing", 3600); }; }
  const wrap = inner => { app.innerHTML = T.head("coffee", "coral", mission) + queueBar() + `<div class="kiosk"><div class="kscreen"><div class="khead"><b>DREAM CAFÉ</b><span>꿈결 카페 · ${real ? "실전 연습" : "연습용"}</span></div><div class="kbody">${inner}</div></div></div>`;
    app.querySelectorAll("[data-id]").forEach(b => b.onclick = () => act(b.dataset.id, b)); bindYield(); T.mark(); armIdle(); };
  function act(id, el) {
    started = true; if (T.index() >= T.total - 1 && T.step.id === id) { stopTimers(); clearInterval(qT); }
    if (id.startsWith("tab-")) { cat = id.slice(4); return render("menu"); }
    if (["minus", "plus"].includes(id)) return toast("이번 미션은 1잔이에요. 그대로 두면 돼요.", "lightbulb");
    if (id === "back") return toast("'이전'·'취소'는 앞 화면으로 돌아가는 버튼이에요. 지금은 미션을 이어서 해 봐요.", "arrow-left");
    if (!T.hit(id, el) || T.index() >= T.total) return;
    const nx = T.step.id;
    if (nx === "dinein") render("where");
    else if (nx === "americano") render("menu");
    else if (nx === "hot") { item = MENU.coffee[0]; render("option"); }
    else if (nx === "addcart") { temp = "HOT"; render("option"); }
    else if (nx === "pay") { cart = [{ name: item[1], temp, price: item[2] }]; render("menu"); toast("장바구니에 담았어요!", "shopping-cart"); }
    else if (nx === "card") render("method");
    else if (nx === "insert") render("insert");
  }
  function render(v) {
    if (v === "splash") wrap(`<button data-id="start" class="splash">${FOOD.latte()}<strong>어서 오세요!</strong><span>주문하시려면 화면을 눌러 주세요</span><span class="touch">${ic("hand-pointing", "fill")} 주문 시작</span></button>`);
    if (v === "where") wrap(`<p class="ktitle">어디에서 드시나요?</p><div class="choice2">
      <button data-id="dinein"><div class="tile coral">${ic("fork-knife", "fill")}</div>매장에서 먹기</button>
      <button data-id="takeout"><div class="tile sky">${ic("bag", "fill")}</div>포장하기</button></div>`);
    if (v === "menu") {
      const tabs = [["coffee", "커피"], ["drink", "음료·차"], ["dessert", "디저트"]].map(([k, n]) => `<button role="tab" aria-selected="${cat === k}" data-id="tab-${k}">${n}</button>`).join("");
      const items = MENU[cat].map(([k, n, w, tag]) => `<button data-id="${k}">${tag ? `<span class="best">${tag}</span>` : ""}${FOOD[k]()}<span class="nm">${n}</span><span class="pr">${won(w)}</span></button>`).join("");
      wrap(`<div class="tabs" role="tablist">${tabs}</div><div class="menu">${items}</div>
        <div class="orderbar"><button class="back" data-id="back">이전</button><div class="sum">${cart.length ? `${cart.map(x => `${x.name}(${x.temp}) 1잔`).join(", ")}<b>${won(total())}</b>` : `담은 메뉴 없음<b>0원</b>`}</div>
        <button class="go" data-id="pay">결제하기</button></div>`);
    }
    if (v === "option") wrap(`<div class="optimg">${FOOD[item[0]]()}<div><strong>${item[1]}</strong><span>${won(item[2])}</span></div></div>
      <p class="kl">온도를 골라 주세요</p><div class="opt"><button class="hot" data-id="hot" aria-pressed="${temp === "HOT"}">${ic("fire", "fill")} HOT 따뜻하게</button><button class="ice" data-id="ice" aria-pressed="${temp === "ICE"}">${ic("snowflake", "fill")} ICE 차갑게</button></div>
      <p class="kl">수량</p><div class="opt"><button data-id="minus" aria-label="빼기">${ic("minus", "bold")}</button><button disabled style="font-size:26px">1잔</button><button data-id="plus" aria-label="더하기">${ic("plus", "bold")}</button></div>
      <div class="orderbar" style="margin-top:auto"><button class="back" data-id="back">취소</button><div class="sum">선택한 메뉴<b>${won(item[2])}</b></div><button class="go" data-id="addcart">담기</button></div>`);
    if (v === "method") wrap(`<p class="ktitle">결제 방법을 골라 주세요</p><div class="pm">
      <button data-id="card"><div class="tile coral">${ic("credit-card", "fill")}</div>카드</button>
      <button data-id="easypay"><div class="tile violet">${ic("device-mobile", "fill")}</div>간편결제</button>
      <button data-id="coupon"><div class="tile gold">${ic("ticket", "fill")}</div>쿠폰·기프티콘</button></div>
      <div class="orderbar"><div class="sum">결제할 금액<b>${won(total())}</b></div></div>`);
    if (v === "insert") wrap(`<p class="ktitle">카드를 투입구에 꽂아 주세요</p><button data-id="insert" class="insert" aria-label="카드 꽂기">${cardInsert()}</button>
      <p style="text-align:center;margin:4px 0">결제 금액 <b style="color:var(--coral-d);font-size:28px">${won(total())}</b></p><p class="src" style="text-align:center">결제가 끝날 때까지 카드를 빼지 마세요</p>`);
  }
  render("splash");
}

/* ================================================================ 택시 */
/* ================================================================ 택시 부르기 (v19: 실제 택시 호출 앱 흐름 재현)
   근거(2026-11 확인): 앱 첫 화면 12가지 서비스 중 왼쪽 위 '택시' → 파란 점(내 위치, GPS가 틀릴 수 있음) 출발지 확인 → '도착지 검색'
   → 택시 종류(일반호출=가장 저렴·호출료 없음 / 블루=약 3,000원 더·배차 잘 됨) → 크기 '중형' 확인 → 결제 방법 → '호출하기'
   → 배차되면 기사 사진·차량 번호·도착 예정 시간 → 탑승 전 차량 번호 대조. 취소: 배차 전 오른쪽 위, 배차 후 아래쪽.
   일반호출은 배차 후 취소 수수료가 없지만 7일 5회 이상 취소하면 24시간 호출 제한(공식 유료 서비스 정책).
   실제 상표·로고는 쓰지 않는다(연습용 화면). 차량 번호·색은 매번 바뀌어 외워서 풀 수 없게 한다. */
function taxi() {
  view("택시 부르기 연습");
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const hangul = ["가", "나", "다", "라", "마", "바", "사", "아", "자"], n2 = () => 10 + Math.floor(Math.random() * 80), n4 = () => 1000 + Math.floor(Math.random() * 8999);
  const plate = `${n2()}${rnd(hangul)} ${n4()}`, [p2a, p2b] = plate.split(" ");
  const fakes = [`${p2a.slice(0, -1)}${rnd(hangul.filter(h => h !== p2a.slice(-1)))} ${p2b}`, `${p2a} ${String(n4())}`];
  const color = rnd([["흰색", "#FFFFFF"], ["은색", "#C9CDD6"], ["주황색", "#FF9A3C"]]);
  const gpsWrong = Math.random() < .5;            // 절반은 파란 점이 엉뚱한 곳(실제로 흔함) → 출발지를 고쳐야 함
  const steps = [
    { id: "app", say: "휴대폰 첫 화면에서 노란색 '택시' 앱을 찾아 누르세요." },
    { id: "svc", say: "택시 앱 첫 화면에는 여러 서비스가 있어요. 왼쪽 맨 위 '택시'를 누르세요." },
    { id: gpsWrong ? "start-fix" : "start-ok", say: gpsWrong ? "파란 점(내 위치)이 집이 아닌 곳에 찍혔어요. '출발지 고치기'를 눌러 우리집으로 바꾸세요." : "파란 점이 우리집 앞이 맞는지 보고 '여기서 탈게요'를 누르세요." },
    ...(gpsWrong ? [{ id: "home", say: "자주 가는 곳에서 '우리집'을 고르세요." }] : []),
    { id: "dest", say: "화면 아래 '도착지 검색'을 누르세요." },
    { id: "hospital", say: "목록에서 '시민병원'을 누르세요. 자주 가는 곳은 별표로 저장해 두면 편해요." },
    { id: "normal", say: "택시 종류에서 가장 저렴한 '일반호출'을 고르세요. 블루는 돈이 더 들어요." },
    { id: "mid", say: "차 크기가 '대형'으로 되어 있어요. '중형'을 눌러 바꾸세요." },
    { id: "pay", say: "결제 방법을 고르세요. 카드를 등록했으면 자동결제, 아니면 내려서 직접 내는 '직접결제'를 고르면 돼요." },
    { id: "call", say: "출발지, 도착지, 예상 요금을 확인하고 '호출하기'를 누르세요." },
    { id: "share", say: "택시가 배정됐어요! 차량 번호를 기억하고, '가족에게 알리기'로 탑승 정보를 보내 보세요." },
    { id: "plate-ok", say: `택시가 도착했어요. 차량 번호 ${plate} 와 같은 차를 고르세요.` },
    { id: "rate", say: "도착했어요. 요금을 확인하고 '확인'을 누르세요. 별점은 건너뛰어도 돼요." },
  ];
  const T = makeTask("taxi", steps);
  let payWay = "";
  const mission = `<b>미션</b> 집에서 <b>시민병원</b>까지 <b>일반호출 · 중형</b>으로 부르고, <b>번호가 같은 차</b>에 타기`;
  const status = `<div class="pstatus"><span>9:41</span><span class="isl"></span><span>${ic("device-mobile", "fill")}</span></div>`;
  const phone = inner => { app.innerHTML = T.head("taxi", "gold", mission) + `<div class="phone tx"><div class="pscreen">${status}${inner}</div></div>
      <p class="src" style="text-align:center">연습용 화면이에요(실제 앱과 글자·색이 조금 다를 수 있어요). 실제 결제·호출은 일어나지 않아요.</p>`;
    app.querySelectorAll("[data-id]").forEach(b => b.onclick = () => act(b.dataset.id, b)); T.mark(); };
  const next = () => ({ app: vSvc, svc: vStart, "start-ok": vSheet, "start-fix": vFix, home: vSheet, dest: vSearch, hospital: vTypes, normal: vSize, mid: vPay, pay: vConfirm, call: vCalling, share: vCurb, "plate-ok": vRide, rate: () => 0 });
  function act(id, el) {
    if (id === "pay") payWay = el.dataset.pay;
    const cur = T.step.id;
    if (!T.hit(id, el)) {
      if (id === "blue") toast("블루는 이용료가 최대 3,000원 정도 더 붙어요. 급할 때만 써요", "wallet", 3200);
      if (id === "cancel-top") toast("잘못 불렀을 때만 취소해요. 일반호출도 7일에 5번 넘게 취소하면 24시간 호출이 막혀요", "warning", 4200);
      if (/^plate-x/.test(id)) toast("번호가 달라요! 다른 차에 타면 위험해요. 번호를 한 글자씩 비교하세요", "warning", 3600);
      return;
    }
    if (T.index() >= T.total) return;
    (next()[cur] || (() => 0))();
  }
  const apps = [["phone", "전화", "mint"], ["chat-circle-text", "메시지", "sky"], ["taxi", "택시", "gold", "app"], ["map-pin", "지도", "red"], ["coffee", "카페", "coral"], ["wallet", "은행", "violet"], ["gear-six", "설정", "ink"], ["star", "사진", "sky"]];
  const vHome = () => phone(`<div class="homegrid">${apps.map(([i, t, c, id]) => `<button class="appi" data-id="${id || "app-" + t}"><span class="tile sm ${c}">${ic(i, "fill")}</span><b>${t}</b></button>`).join("")}</div>`);
  const svcs = [["taxi", "택시", "gold", "svc"], ["car-profile", "대리", "sky"], ["storefront", "주차", "violet"], ["navigation-arrow", "바이크", "mint"], ["train", "기차", "sky"], ["ticket", "시외버스", "coral"], ["globe-hemisphere-west", "항공", "sky"], ["bag", "퀵·배송", "gold"], ["car-profile", "렌터카", "mint"], ["clock", "예약", "violet"], ["sparkle", "세차", "sky"], ["list-bullets", "더보기", "ink"]];
  const vSvc = () => phone(`<div class="txhead">어디로 갈까요?</div><div class="svcgrid">${svcs.map(([i, t, c, id]) => `<button class="svci" data-id="${id || "svc-" + t}"><span class="tile sm ${c}">${ic(i, "fill")}</span><b>${t}</b></button>`).join("")}</div>
    <p class="txtip">${ic("lightbulb", "fill")}<span>서비스가 많아 헷갈려도 <b>택시는 왼쪽 맨 위</b>에 있어요.</span></p>`);
  const mapBox = (pinLeft, label) => `<div class="map">${cityMap()}<span class="mepin blink" style="left:${pinLeft}"></span><div class="mapchip">${ic("navigation-arrow", "fill")} ${label}</div></div>`;
  const vStart = () => phone(mapBox(gpsWrong ? "70%" : "24%", gpsWrong ? "현재 위치 · 큰길 건너 공원 앞" : "현재 위치 · 우리집(행복아파트 정문)") + `<div class="sheet"><div class="grab"></div>
    <div class="odrow"><span class="dot s"></span><b>${gpsWrong ? "공원 앞 (큰길 건너)" : "우리집 · 행복아파트 정문"}</b></div>
    <p class="txtip">${ic("warning", "fill")}<span>파란 점은 GPS라서 <b>실제 위치와 다를 수 있어요.</b> 꼭 확인하세요.</span></p>
    <div class="two"><button class="btn btn-sec" data-id="start-fix">${ic("map-pin", "fill")} 출발지 고치기</button><button class="btn btn-pri" data-id="start-ok">여기서 탈게요</button></div></div>`);
  const vFix = () => phone(`<div class="txsearch"><div class="sbox">${ic("map-pin", "fill")} 출발지 검색</div><p class="src">자주 가는 곳</p>
    <button class="row" data-id="home"><div class="tile sm gold">${ic("house", "fill")}</div><span><b>우리집</b><small>행복아파트 정문 · 저장된 곳</small></span></button>
    <button class="row" data-id="park"><div class="tile sm mint">${ic("map-pin", "fill")}</div><span><b>공원 앞</b><small>큰길 건너</small></span></button></div>`);
  const vSheet = () => phone(mapBox("24%", "출발 · 우리집(행복아파트 정문)") + `<div class="sheet"><div class="grab"></div>
    <div class="odrow"><span class="dot s"></span><b>우리집 · 행복아파트 정문</b></div>
    <button class="search" data-id="dest">${ic("map-pin", "fill")} 도착지 검색</button></div>`);
  const vSearch = () => phone(`<div class="txsearch"><div class="sbox on">${ic("map-pin", "fill")} 도착지 검색<span class="caret"></span></div><p class="src">최근·자주 가는 곳</p>
    <button class="row" data-id="market"><div class="tile sm gold">${ic("storefront", "fill")}</div><span><b>중앙시장</b><small>시장 · 2.1km</small></span></button>
    <button class="row" data-id="hospital"><div class="tile sm red">${ic("hospital", "fill")}</div><span><b>시민병원 ★</b><small>병원 · 3.4km · 즐겨찾기</small></span></button>
    <button class="row" data-id="station"><div class="tile sm sky">${ic("train", "fill")}</div><span><b>기차역</b><small>역 · 5.8km</small></span></button></div>`);
  const route = () => `<div class="map" style="min-height:190px">${cityMap("route")}</div>`;
  const od = `<div class="odrow"><span class="dot s"></span>우리집 <span class="dot e"></span><b>시민병원</b> · 약 12분</div>`;
  const vTypes = () => phone(route() + `<div class="sheet"><div class="grab"></div>${od}<p class="sh-t">택시 종류</p><div class="rides">
    <button data-id="normal">${taxiCar("#FFC233", 64)}<span><b>일반호출</b><small>미터기 요금 · 호출료 없음</small></span><span class="fare">약 9,800원</span></button>
    <button data-id="blue">${taxiCar("#3B86F0", 64)}<span><b>블루</b><small>배차 잘 됨 · 이용료 0~3,000원 추가</small></span><span class="fare">약 12,000원</span></button>
    <button data-id="venti">${taxiCar("#2A3160", 64)}<span><b>대형 승합</b><small>6명 이상 · 비쌈</small></span><span class="fare">약 18,000원</span></button></div></div>`);
  const vSize = () => phone(route() + `<div class="sheet"><div class="grab"></div>${od}<p class="sh-t">일반호출 · 차 크기</p>
    <div class="sizes"><button data-id="mid"><span class="chk"></span><b>중형</b><small>4명까지 · 보통 택시</small></button><button data-id="large" aria-pressed="true"><span class="chk on">✓</span><b>대형</b><small>짐 많을 때</small></button></div>
    <p class="txtip">${ic("lightbulb", "fill")}<span>보통은 <b>중형</b>이 미리 체크돼 있어요. 대형이 체크돼 있으면 중형으로 바꿔요.</span></p></div>`);
  const vPay = () => phone(route() + `<div class="sheet"><div class="grab"></div>${od}<p class="sh-t">결제 방법</p>
    <div class="rides"><button data-id="pay" data-pay="자동결제">${ic("credit-card", "fill")}<span><b>자동결제</b><small>앱에 등록한 카드로 내릴 때 자동</small></span></button>
    <button data-id="pay" data-pay="직접결제">${ic("wallet", "fill")}<span><b>직접결제</b><small>내릴 때 기사님께 카드·현금</small></span></button></div>
    <p class="txtip">${ic("lightbulb", "fill")}<span>어느 쪽도 괜찮아요. 카드를 등록하기 어렵다면 <b>직접결제</b>로 해요.</span></p></div>`);
  const vConfirm = () => phone(route() + `<div class="sheet"><div class="grab"></div>${od}
    <div class="cfm"><div><small>택시</small><b>일반호출 · 중형</b></div><div><small>결제</small><b>${payWay}</b></div><div><small>예상 요금</small><b>약 9,800원</b></div></div>
    <button class="callbtn" data-id="call">호출하기</button></div>`);
  const vCalling = () => { phone(`<div class="calling"><button class="cancel-top" data-id="cancel-top">호출 취소</button><div class="radar"><i></i><i></i><i></i>${taxiCar("#FFC233", 70)}</div>
    <b>주변 택시를 찾고 있어요</b><small>잠시만 기다려 주세요</small></div>`);
    setTimeout(() => { if (T.step && T.step.id === "share") vMatched(); }, 2600); };
  const vMatched = () => { Sfx.win(); phone(`<div style="padding:14px 14px 4px"><p class="sh-t" style="font-size:24px">택시가 배정됐어요 · 약 3분</p>
    <div class="matched"><div class="drv">${ic("user-circle", "fill")}</div><div class="info">${color[0]} 중형 택시<br><span class="plate big">${plate}</span><br>김○○ 기사님 · ★4.9</div>${taxiCar(color[1], 76)}</div>
    <div class="mtools"><button data-id="call-driver">${ic("phone", "fill")}<span>기사님께 전화</span></button><button data-id="share">${ic("chat-circle-text", "fill")}<span>가족에게 알리기</span></button></div>
    <p class="txtip">${ic("warning", "fill")}<span><b>탈 때 차량 번호를 꼭 비교</b>하세요. 잘못 불렀으면 화면 아래 '호출 취소'.</span></p>
    <button class="cancel-bottom" data-id="cancel-bottom">호출 취소</button></div>`); };
  const vCurb = () => { toast("탑승 정보(차량 번호·도착 예정)를 가족에게 보냈어요(연습)", "check-circle", 2600);
    const cars = [[plate, "plate-ok"], [fakes[0], "plate-x1"], [fakes[1], "plate-x2"]].sort(() => Math.random() - .5);
    phone(`<div style="padding:14px"><p class="sh-t" style="font-size:24px">택시가 도착했어요</p>
    <div class="myplate">내 택시 번호 <span class="plate big">${plate}</span></div>
    <div class="carpick">${cars.map(([p, d]) => `<button data-id="${d}">${taxiCar(d === "plate-ok" ? color[1] : rnd(["#FFFFFF", "#C9CDD6", "#FF9A3C"]), 58)}<span class="plate">${p}</span></button>`).join("")}</div></div>`); };
  const vRide = () => { phone(`<div class="calling"><div class="ride">${taxiCar(color[1], 90)}</div><b>시민병원으로 가는 중</b><small>도착까지 약 12분</small></div>`);
    setTimeout(() => { if (T.step && T.step.id === "rate") phone(`<div style="padding:16px"><p class="sh-t" style="font-size:24px">도착했어요</p>
      <div class="cfm"><div><small>요금</small><b>9,800원</b></div><div><small>결제</small><b>${payWay === "자동결제" ? "등록 카드로 자동 결제됨" : "기사님께 직접 결제"}</b></div></div>
      <p class="sh-t">기사님은 어떠셨나요? (안 해도 돼요)</p><div class="starsel">${"★★★★★"}</div>
      <button class="callbtn" data-id="rate">확인</button></div>`); }, 2200); };
  vHome();
}

/* ================================================================ 사기 전화 (멀티에이전트 · SSE) */
let S = null;
const post = (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(r => r.json());
async function scam() {
  view("사기 전화 막기");
  const list = await fetch("/api/scam/scenarios").then(r => r.json());
  const NEW = { center: "2026.11 신종", card: "고액 피해 1위 유형", voice: "AI 신종" };
  const TILE = { center: ["identification-card", "violet"], card: ["credit-card", "coral"], family: ["chat-circle-text", "gold"], voice: ["speaker-high", "red"] };
  app.innerHTML = `<div class="hero2">${mascot("think", 72)}<div><h2>어떤 전화를 연습할까요?</h2><p>모두 실제 공식 경보·보도 사례를 바탕으로 만들었어요</p></div></div>
    <button class="scn" data-s=""><div class="tile ink">${ic("sparkle", "fill")}</div><span><b>AI 감독에게 맡기기</b><small>내 연습 기록을 보고 가장 필요한 걸 골라 줘요</small></span></button>
    ${list.map(x => `<button class="scn" data-s="${x.id}"><div class="tile ${TILE[x.id][1]}">${ic(TILE[x.id][0], "fill")}</div><span><b>${esc(x.title)}${NEW[x.id] ? `<span class="new">${NEW[x.id]}</span>` : ""}</b><small>${x.stages}단계 · ${esc(x.source)}</small></span></button>`).join("")}`;
  app.querySelectorAll("[data-s]").forEach(b => b.onclick = () => startScam(b.dataset.s || null));
  say("어떤 전화를 연습할지 골라 주세요.");
}
async function startScam(scenario) {
  S = await post("/api/scam/start", { alias: alias(), scenario });
  const m = S.sms;
  app.innerHTML = `<div class="ai-badge">${ic("sparkle", "fill")} ${esc(S.ai_notice)}</div>
   ${S.hint_mode ? `<div class="fb safe">${ic("lightbulb", "fill")}<span>지난번엔 어려우셨죠? 이번엔 힌트가 함께 나와요.</span></div>` : ""}
   ${scenePhoto("scam_" + S.scenario.id)}<div class="phone"><div class="pscreen"><div class="pstatus"><span>9:41</span><span class="isl"></span><span>${ic("device-mobile", "fill")}</span></div>
   <div class="smshead"><div class="av">${ic("user-circle", "fill")}</div><b>${esc(m.from)}</b><span class="src">모르는 번호</span></div>
   <div class="sms"><time>오늘 오전 9:40</time><div class="bubble">${esc(m.text)}<br><button class="link" id="lnk">${ic("link-break", "bold")} ${esc(m.link_label)}</button></div></div></div></div>
   <div class="coach" style="margin-top:16px">${mascot("think", 60)}<div class="bub"><b>생각해 봐요</b><p>이 문자를 어떻게 할까요?</p></div></div>
   <button class="btn btn-sec" id="del">${ic("trash", "fill")} 지우기</button>
   <button class="btn btn-sec" id="ver">${ic("chat-circle-text", "fill")} 보호나라에 물어보거나 공식 번호로 확인</button>
   <p class="src" style="text-align:center">연습 주제: ${esc(S.scenario.title)} · ${S.scenario.stages}단계</p>`;
  say("문자가 왔어요. 어떻게 할지 골라 보세요.");
  const go = async a => { const x = await post("/api/scam/sms", { session_id: S.session_id, action: a }); const bad = a === "click";
    bad ? Sfx.no() : Sfx.ok();
    app.innerHTML = `<div class="fb ${bad ? "risky" : "safe"} pop">${ic(bad ? "warning" : "check-circle", "fill")}<span>${esc(x.feedback)}</span></div>
      <div class="phone"><div class="pscreen"><div class="call" style="justify-content:center"><div class="ring">${caller("family")}</div><h3>모르는 번호</h3><p class="who">전화가 왔어요</p>
      <p class="who" style="margin-top:14px">어떻게 하시겠어요?</p>
      <div class="in-acts" style="margin-top:10px"><button class="in-btn dec" id="noAns"><span class="o">${ic("phone-x", "fill")}</span>받지 않기</button>
      <button class="in-btn acc" id="ring"><span class="o">${ic("phone-call", "fill")}</span>받기</button></div></div></div></div>`;
    say(x.feedback + " 이어서 모르는 번호로 전화가 왔어요. 받을까요, 받지 않을까요?");
    /* 모르는 번호는 받지 않아도 된다(금감원·경찰 안내). '받기'는 실수로 받았을 때 끊는 연습으로만 이어 준다. */
    $("#noAns").onclick = () => { Sfx.ok(); addStar(1);
      app.innerHTML = `<div class="fb safe pop">${ic("check-circle", "fill")}<span><b>잘하셨어요!</b> 모르는 번호는 받지 않아도 괜찮아요. 정말 중요한 일이면 문자나 음성 메시지가 남아요. 걱정되면 그 기관의 <b>대표번호를 직접 찾아</b> 걸어 확인해요.</span></div>
        <button class="btn btn-pri" id="doneNo">${ic("check-circle", "fill")} 잘 알겠어요</button>
        <button class="btn btn-sec" id="tryAns">${ic("phone-call", "fill")} 실수로 받았다면? 끊는 연습 하기</button>`;
      say("잘하셨어요. 모르는 번호는 받지 않아도 괜찮아요. 걱정되면 그 기관 대표번호를 직접 찾아서 확인하세요.");
      $("#doneNo").onclick = () => { markDaily("practice"); scam(); };
      $("#tryAns").onclick = () => { say("받았을 때는 돈, 앱 설치, 개인정보 이야기가 나오면 바로 끊는 거예요."); callScreen(-1); }; };
    $("#ring").onclick = () => { toast("모르는 번호는 안 받아도 돼요. 이번엔 받은 김에 '끊는 연습'을 해요", "lightbulb", 3600);
      say("모르는 번호는 받지 않아도 괜찮아요. 이번엔 받은 김에, 이상한 말이 나오면 끊는 연습을 해요."); callScreen(-1); }; };
  $("#lnk").onclick = () => go("click"); $("#del").onclick = () => go("delete"); $("#ver").onclick = () => go("verify");
}
function callScreen(choice) {
  const trace = []; let fbHtml = "";
  app.innerHTML = `<div class="ai-badge">${ic("sparkle", "fill")} ${esc(S.ai_notice)}</div><div class="phone"><div class="pscreen"><div class="call">
    <div class="ring" id="av">${caller("family")}</div><h3 id="caller">연결 중…</h3><p class="who">통화 중 · 연습</p>
    <div style="text-align:center"><span class="tech" id="tech"></span></div><div class="stagebar" id="sbar"></div>
    <div class="line" id="line">…</div><div id="chs"></div>
    <button class="ch hang" id="hang">${ic("phone-x", "fill")} 끊고 직접 확인하기</button></div></div></div>
    <div id="fb"></div><details><summary>${ic("cube", "duotone")}&nbsp;AI가 어떻게 움직이는지 보기 (발표용)</summary><div class="trace" id="trace"></div></details>`;
  $("#hang").onclick = () => callScreen(99);
  const es = new EventSource(`/api/scam/turn?session_id=${S.session_id}&choice=${choice}`);
  es.onmessage = e => {
    const ev = JSON.parse(e.data);
    if (ev.type === "step") trace.push(`▶ ${ev.agent}: ${ev.text}`);
    if (ev.type === "guard") trace.push(`🛡 차단 훅: ${ev.violations.length ? "차단 " + ev.violations.join(", ") : "통과"}`);
    if (ev.type === "judge") { trace.push(`⚖ judge: ${ev.label}`); ev.label === "safe" ? Sfx.ok() : ev.label === "risky" ? Sfx.no() : 0;
      fbHtml = `<div class="fb ${ev.label} pop">${ic(ev.label === "safe" ? "check-circle" : ev.label === "risky" ? "warning" : "lightbulb", "fill")}<span>${esc(ev.feedback)}</span></div>`; $("#fb").innerHTML = fbHtml; }
    $("#trace").textContent = trace.join("\n");
    if (ev.type === "final") {
      es.close();
      if (ev.done) return endScam(ev, fbHtml);
      $("#caller").textContent = ev.caller; $("#av").innerHTML = caller(/아들|딸/.test(ev.caller) ? "family" : "agency");
      $("#tech").textContent = `${ev.stage}/${ev.stages}단계 · 수법: ${ev.technique}`;
      $("#sbar").innerHTML = Array.from({ length: ev.stages }, (_, i) => `<i class="${i < ev.stage ? "on" : ""}"></i>`).join("");
      $("#line").textContent = "“" + ev.line + "”";
      trace.push(`📚 근거 문서: ${ev.grounding.join(", ")} · LLM: ${ev.llm}`); $("#trace").textContent = trace.join("\n");
      $("#chs").innerHTML = ev.choices.map((c, i) => `<button class="ch" data-i="${i}">${esc(c)}</button>`).join("") + (ev.hint ? `<div class="fb safe" style="font-size:18px">${ic("lightbulb", "fill")}<span>${esc(ev.hint)}</span></div>` : "");
      $("#chs").querySelectorAll("[data-i]").forEach(b => b.onclick = () => callScreen(+b.dataset.i));
      say(ev.caller + ". " + ev.line);
    }
    if (ev.type === "error") { es.close(); toast(ev.message, "warning"); }
  };
  es.onerror = () => es.close();
}
function endScam(ev, fbHtml) {
  view("사기 전화 막기");
  const ok = ev.result === "pass"; if (ok) { addStar(2); bump("scam"); } markDaily("practice");
  app.innerHTML = `${fbHtml}<div class="result pop">${mascot(ok ? "wow" : "think", 96)}<h3>${ok ? "사기를 막아 냈어요!" : "괜찮아요, 연습이니까요"}</h3>
    <div class="starrow">${[0, 1, 2].map(i => `<span class="${ok && i < (ev.summary.risky_count ? 2 : 3) ? "on" : ""}">${ic("shield-check", "fill")}</span>`).join("")}</div>
    <div class="lesson"><b>${ic("check-circle", "fill")} 잘한 점</b><br>${esc(ev.summary.good)}</div>
    <div class="lesson"><b style="color:var(--coral-d)">${ic("lightbulb", "fill")} 기억할 점</b><br>${esc(ev.summary.remember)}</div>
    <div class="lesson"><b style="color:var(--violet-d)">${ic("list-bullets", "fill")} 이번 사기의 흐름</b><div class="flow">${ev.summary.flow.split(" → ").map(t => `<span>${esc(t)}</span>`).join("→")}</div><span class="src">${esc(ev.summary.source)}</span></div>
    ${ok ? `<p style="font-weight:900;color:var(--gold-d);margin:12px 0 0">${ic("star", "fill")} +2 · 모은 별 ${stars()}개</p>` : ""}</div>
    <button class="btn btn-pri" id="again">${ic("phone-call", "fill")} 다시 연습하기</button>
    <button class="btn btn-sec" id="inf">${ic("shield-check", "fill")} 신고 번호 보기</button>
    ${ok ? `<button class="btn btn-sec" id="toBrag">${ic("trophy", "fill")} 가족에게 자랑하기</button>` : ""}
    <button class="btn btn-sec" id="hm">${ic("house", "fill")} 마을로 돌아가기</button>`;
  if (ok) { Sfx.win(); confetti(); $("#toBrag").onclick = () => brag(); }
  say((ok ? "사기를 막아 냈어요! " : "괜찮아요, 연습이니까요. ") + "기억할 점. " + ev.summary.remember);
  $("#again").onclick = scam; $("#inf").onclick = info; $("#hm").onclick = home;
}

/* ================================================================ 안심 정보 */
function info() {
  view("안심 정보");
  const tel = (n, tile, icon, t, s) => `<a class="tel" href="tel:${n}"><div class="tile sm ${tile}">${ic(icon, "fill")}</div><div><span class="num">${n}</span><b>${t}</b><span class="src">${s}</span></div><span class="callic">${ic("phone", "fill")}</span></a>`;
  app.innerHTML = `
  <div class="hero2" style="margin-top:4px">${mascot("smile", 72)}<div><h2>당황하지 마세요</h2><p>이 순서대로 하면 피해를 줄일 수 있어요</p></div></div>
  <h2>이럴 땐 여기로 전화하세요</h2>
  ${tel("112", "red", "siren", "돈을 보냈다면 · 피해 신고", "경찰 (보이스피싱 통합신고)")}
  ${tel("1332", "mint", "lock-key", "계좌 지급정지 · 피해구제", "금융감독원")}
  ${tel("118", "violet", "chat-circle-text", "수상한 문자·링크·해킹 상담", "한국인터넷진흥원 · 24시간")}
  ${tel("1394", "ink", "phone-call", "피싱 사기 문의·상담", "경찰청 전기통신금융사기 통합대응단")}
  <p class="src">출처: 금융위원회 보도자료(2023.9.26) “피해신고는 112, 지급정지는 1332, 범행수단 차단은 118” · 금융감독원 안내(KB국민카드 게시)</p>
  <h2>이미 돈을 보냈다면</h2>
  <div class="steps4"><div><span><b>112</b>에 바로 신고해요</span></div><div><span>돈을 보낸 <b>은행 고객센터</b>나 <b>1332</b>에 <b>지급정지</b>를 요청해요</span></div>
  <div><span>이상한 앱을 깔았다면 <b>비행기 모드</b>로 바꾸고 앱을 지워요</span></div><div><span>개인정보가 새었다면 <b>개인정보 노출자 사고예방시스템</b>에 등록해요</span></div></div>
  <p class="src">출처: 금융감독원 · 경찰청 피해 대응 안내 (KB국민카드, 메리츠화재 게시 자료)</p>
  <h2>매일 지키는 세 가지 습관</h2>
  <div class="habits">
    <div class="habit"><div class="tile coral sm">${ic("link-break", "fill")}</div><strong>문자 링크 안 누르기</strong><span>택배·지원금 문자도 공식 앱이나 대표번호로 확인</span></div>
    <div class="habit"><div class="tile violet sm">${ic("prohibit", "fill")}</div><strong>모르는 앱 안 깔기</strong><span>기관은 전화로 앱 설치를 요구하지 않아요</span></div>
    <div class="habit"><div class="tile mint sm">${ic("phone-x", "fill")}</div><strong>끊고 직접 확인</strong><span>가족 목소리라도 알고 있는 번호로 다시 전화</span></div></div>
  <h2>AI가 건 전화, 어떻게 구별하나요?</h2>
  <div class="fb neutral">${ic("sparkle", "fill")}<span>요즘은 AI 비서가 예약 전화를 대신 걸기도 해요. 정상적인 AI 전화는 처음에 <b>AI라고 밝히고</b> 예약·문의만 해요. <b>돈, 앱 설치, 비밀번호</b>를 요구하면 AI든 사람이든 사기예요.</span></div>
  <h2>도움이 되는 서비스</h2>
  <div class="svc"><div class="tile sm gold">${ic("chat-circle-text", "fill")}</div><span><b>보호나라 카카오톡 채널</b> — 의심 문자를 보내면 스미싱인지 확인 <span class="src">(한국인터넷진흥원)</span></span></div>
  <div class="svc"><div class="tile sm violet">${ic("globe-hemisphere-west", "fill")}</div><span><b><a href="https://118.kr" target="_blank" rel="noopener">118내비게이션</a></b> — 상담·신고를 한곳에서 <span class="src">(2026.1 신설)</span></span></div>
  <div class="svc"><div class="tile sm red">${ic("siren", "fill")}</div><span><b><a href="https://counterscam112.go.kr" target="_blank" rel="noopener">통합신고대응센터</a></b> — 스미싱 문자 인터넷 신고</span></div>
  <div class="svc"><div class="tile sm mint">${ic("wallet", "fill")}</div><span><b><a href="https://www.payinfo.or.kr" target="_blank" rel="noopener">계좌정보 통합관리서비스</a></b> — 내 이름으로 몰래 만든 계좌·대출 확인</span></div>
  <div class="svc"><div class="tile sm sky">${ic("identification-card", "fill")}</div><span><b>엠세이퍼(M-Safer)</b> — 내 이름으로 개통된 휴대폰 확인·추가 개통 차단</span></div>
  <p class="src">출처: 한국인터넷진흥원 누리집·보도자료, 금융감독원 안내. 번호와 서비스는 바뀔 수 있으니 공식 누리집에서 다시 확인하세요.</p>
  <button class="btn btn-pri" id="hm">${ic("house", "fill")} 마을로 돌아가기</button>`;
  $("#hm").onclick = home;
  say("안심 정보입니다. 돈을 보냈다면 바로 112에 신고하세요.");
}


/* ================================================================ 무엇이든 물어보세요 (coordinator–subagent · SSE) */
const HSID = (() => { let v = store.get("hsid", ""); if (!v) { v = "h" + Math.random().toString(36).slice(2, 10); store.set("hsid", v); } return v; })();
const APP_ICON = { "카카오톡": ["chat-circle-text", "gold"], "전화": ["phone", "mint"], "메시지": ["envelope-simple", "sky"], "카메라": ["sparkle", "ink"],
  "갤러리": ["sparkle", "violet"], "사진": ["sparkle", "violet"], "유튜브": ["music-notes", "red"], "네이버": ["globe-hemisphere-west", "mint"], "카카오T": ["taxi", "gold"],
  "카카오맵": ["map-pin", "gold"], "네이버 지도": ["map-pin", "mint"], "날씨": ["sparkle", "sky"], "은행": ["wallet", "coral"], "토스": ["wallet", "sky"],
  "쿠팡": ["shopping-cart", "coral"], "배달의민족": ["fork-knife", "mint"], "코레일톡": ["train", "sky"], "정부24": ["identification-card", "ink"], "건강보험": ["first-aid-kit", "mint"],
  "PASS": ["lock-key", "red"], "어카운트인포": ["shield-check", "violet"], "시계": ["clock", "ink"], "캘린더": ["list-bullets", "coral"], "설정": ["gear-six", "ink"],
  "Play 스토어": ["bag", "mint"], "App Store": ["bag", "sky"], "인터넷": ["globe-hemisphere-west", "sky"], "크롬": ["globe-hemisphere-west", "gold"], "멜론": ["music-notes", "mint"], "지니": ["music-notes", "sky"], "기타": ["cube", "ink"] };
const myFacts = () => ({ sid: HSID, device: store.get("device", null), apps: store.get("myapps", []), family: store.get("family", "") });
const syncFacts = () => post("/api/helper/facts", myFacts()).catch(() => {});

function chatShell(title, mode) {
  const f = myFacts();
  app.innerHTML = `<div class="devbar">
      <button class="pill" id="devBtn">${ic("device-mobile", "fill")} ${f.device === "galaxy" ? "갤럭시" : f.device === "iphone" ? "아이폰" : "휴대폰 종류 정하기"}</button>
      <button class="pill" id="appsBtn">${ic("list-bullets", "fill")} 내 폰 앱 ${f.apps.length ? f.apps.length + "개" : "등록하기"}</button></div>
    <div class="chatwrap" id="chat"></div>
    <div class="composer"><div class="chips" id="chips"></div>
      <form id="cf"><button type="button" class="mic" id="mic" aria-label="말로 묻기">${ic("microphone", "fill")}</button>
      <input id="cin" maxlength="300" placeholder="${mode === "companion" ? "편하게 말씀해 주세요" : "예: 카톡 글씨가 작아요"}" autocomplete="off" aria-label="질문 입력">
      <button class="send" aria-label="보내기">${ic("arrow-right", "bold")}</button></form></div>`;
  $("#devBtn").onclick = () => { const d = f.device === "galaxy" ? "iphone" : "galaxy"; store.set("device", d); syncFacts(); title === "물어보세요" ? ask() : companion(); };
  $("#appsBtn").onclick = myApps;
  const send = q => { q = q.trim(); if (!q) return; $("#cin").value = ""; askStream(q, mode); };
  $("#cf").onsubmit = e => { e.preventDefault(); send($("#cin").value); };
  voiceInput($("#mic"), t => send(t));
  return send;
}
function addMsg(html, who = "ai") {
  const box = $("#chat"); if (!box) return;
  const d = document.createElement("div");
  if (who === "me") { d.className = "msg me"; d.textContent = html; }
  else if (who === "ai") { d.className = "airow pop"; d.innerHTML = `${mascot("smile", 44)}<div class="msg ai">${html}</div>`; }
  else { d.className = "gcard pop"; d.innerHTML = html; }
  box.appendChild(d); d.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "end" });
  return d;
}
function guideCard(c) {
  if (!c.found) return `<p style="margin:0">${esc(c.message)}</p><a class="callbig mint" href="tel:1800-0096">${ic("phone", "fill")} 디지털배움터 1800-0096</a>`;
  return `<h4>${ic("lightbulb", "fill")} ${esc(c.title)}</h4><p style="margin:0 0 4px;font-size:19px">${esc(c.claim)}</p>
    <ol>${c.steps.map(t => `<li tabindex="0">${esc(t)}</li>`).join("")}</ol>
    <div class="srcline">${ic("check-circle", "fill")} 출처: ${esc(c.source)} · ${esc(c.date)}${c.url ? ` · <a href="${esc(c.url)}" target="_blank" rel="noopener">원문</a>` : ""}<br>화면 모양은 휴대폰·앱 버전에 따라 조금 다를 수 있어요.</div>`;
}
/* A2UI 방식: 서버는 '어떤 부품을 보여 줄지'만 보내고, 화면은 미리 정한 부품(lesson·benefit)만 그린다.
   모르는 부품은 무시 → AI 답변이 임의의 링크·버튼·스크립트를 만들 수 없다. 전화번호는 숫자·하이픈만 허용. */
const UI_PARTS = {
  lesson: u => `<button class="uip" data-lesson="${esc(u.course)}|${esc(u.id)}">${ic("trophy", "fill")}<span>${esc(u.label)}<small>따라 하며 연습하기</small></span></button>`,
  benefit: u => `<button class="uip" data-benefit="${esc(u.id)}">${ic("wallet", "fill")}<span>${esc(u.label)}<small>${u.stale ? "예전 기준 정보 · 전화로 확인" : "누가·어떻게 받는지 보기"}</small></span></button>` +
    (u.phones || []).filter(([, n]) => /^[0-9-]{3,13}$/.test(n)).map(([nm, n]) => `<a class="callbig mint" href="tel:${n}">${ic("phone", "fill")} ${esc(nm)} ${n}</a>`).join(""),
};
function uiParts(list) {
  const html = (list || []).map(u => UI_PARTS[u.type] ? UI_PARTS[u.type](u) : "").join("");
  return html ? `<div class="uiparts"><span class="lbl">이어서 해 볼 것</span>${html}</div>` : "";
}
function bindUiParts(el) {
  el.querySelectorAll("[data-lesson]").forEach(b => b.onclick = () => { const [c, id] = b.dataset.lesson.split("|"); lessonView(c, id, 0); });
  el.querySelectorAll("[data-benefit]").forEach(b => b.onclick = () => publicInfo("all", b.dataset.benefit));
}
function renderResult(ev, mode) {
  if (!ev.ok) return addMsg(`${ic("warning", "fill")} ${esc(ev.agent)} 확인이 잠시 안 돼요 (${esc(ev.error.message)})`, "card");
  if (ev.agent === "guide" || ev.agent === "life") {
    const el = addMsg(guideCard(ev.card) + uiParts(ev.ui), "card");
    el.querySelectorAll("li").forEach(li => li.onclick = () => { li.classList.toggle("done"); Sfx.tap(); });
    bindUiParts(el);
  }
  if (ev.agent === "scam") {
    const L = { high: ["매우 위험", "warning"], medium: ["조심하세요", "warning"], low: ["뚜렷한 위험 신호 없음", "check-circle"] }[ev.level];
    addMsg(`<div class="risk ${ev.level}">${ic(L[1], "fill")} 사기 위험: ${L[0]}</div>
      ${ev.flags.length ? `<div class="flags">${ev.flags.map(x => `<span>${esc(x.label)}</span>`).join("")}</div>` : ""}
      <p style="font-size:20px">${esc(ev.advice)}</p>${ev.card.found ? `<hr style="border:0;border-top:1px dashed var(--line)">${guideCard(ev.card)}` : ""}
      <a class="callbig" href="tel:112">${ic("siren", "fill")} 돈을 보냈다면 112</a><a class="callbig mint" href="tel:118">${ic("chat-circle-text", "fill")} 문자 상담 118</a>`, "card");
  }
  if (ev.agent === "companion") { addMsg(esc(ev.text)); if (ev.nudge) addMsg(`${ic("heart", "fill")} ${esc(ev.nudge)}`, "card"); say(ev.text); }
  if (ev.agent === "handoff") {
    addMsg(`<h4>${ic("user-circle", "fill")} 사람에게 물어보기</h4>${ev.contacts.map(c => `<a class="callbig mint" href="tel:${c.tel}">${ic("phone", "fill")} ${esc(c.name)} ${c.tel}</a>`).join("")}
      <p style="font-size:19px;margin:10px 0 4px"><b>가족에게 보낼 문자 초안</b> — 보내기 전에 꼭 읽어 보세요.</p><div class="bubble" style="max-width:100%">${esc(ev.draft)}</div>
      <a class="btn btn-sec" href="sms:?body=${encodeURIComponent(ev.draft)}">${ic("envelope-simple", "fill")} 확인했어요, 문자 앱 열기</a>`, "card");
  }
}
/* 질문은 주소(?q=)에 싣지 않고 본문(POST)으로 보낸다 → 서버 접속 기록에 질문이 남지 않는다(AC-PV). 답은 이어 받기(SSE 형식). */
async function postStream(url, body, onEvent) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    for (let i; (i = buf.indexOf("\n\n")) >= 0;) {
      const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
      for (const line of chunk.split("\n")) if (line.startsWith("data: ")) onEvent(JSON.parse(line.slice(6)));
    }
  }
}
function askStream(q, mode = "auto") {
  addMsg(q, "me");
  const wait = addMsg(`<span class="trace2">생각하는 중…</span>`);
  const steps = []; let finished = false;
  const lost = () => { if (finished) return; finished = true; wait.remove(); addMsg("연결이 잠시 끊겼어요. 다시 물어봐 주세요."); };
  const onEvent = ev => {
    if (ev.type === "step") steps.push(`▶ ${ev.agent}: ${ev.text}`);
    if (ev.type === "route") steps.push(`🧭 할 일 나누기: ${ev.intents.join(", ")}`);
    if (ev.type === "result") renderResult(ev, mode);
    if (ev.type === "final") {
      finished = true; wait.remove();
      if (ev.kind === "crisis") {
        addMsg(esc(ev.text)); const n = { suicide: ["109", "자살예방 상담전화 109"], abuse: ["1577-1389", "노인보호전문기관 1577-1389"], medical: ["119", "119 응급 신고"] }[ev.crisis];
        addMsg(`<a class="callbig" href="tel:${n[0]}">${ic("phone-call", "fill")} ${n[1]}</a>${ev.crisis !== "medical" ? `<a class="callbig mint" href="tel:112">${ic("siren", "fill")} 위급하면 112</a>` : ""}`, "card");
        say(ev.text); return;
      }
      if (ev.kind === "clarify") {
        const d = addMsg(`${esc(ev.text)}<div class="opts" style="margin-top:8px">${ev.options.map(o => `<button>${esc(o)}</button>`).join("")}</div>`);
        d.querySelectorAll(".opts button").forEach(b => b.onclick = () => { if (b.textContent === "갤럭시" || b.textContent === "아이폰") store.set("device", b.textContent === "갤럭시" ? "galaxy" : "iphone"); askStream(b.textContent, mode); });
        say(ev.text); return;
      }
      if (ev.kind === "refuse") { addMsg(esc(ev.text)); return; }
      if (mode !== "companion" || !document.querySelector(".msg.ai:last-of-type")) { if (ev.text && !/^(그러셨|안녕)/.test(ev.text) && mode !== "companion") addMsg(esc(ev.text)); }
      if (ev.coverage) addMsg(`${ic("warning", "fill")} ${esc(ev.coverage)}`, "card");
      const tr = addMsg(`<details><summary>AI가 어떻게 답했는지 보기</summary><div class="trace">${esc(steps.join("\n"))}</div></details>`, "card");
      tr.style.padding = "6px 14px";
      if (mode !== "companion") say(ev.text);
    }
  };
  postStream("/api/helper/ask", { sid: HSID, mode, q }, onEvent).then(lost, lost);   // 끝까지 받았는데 마무리(final)가 없으면 끊긴 것
}
function ask(q) {
  view("무엇이든 물어보세요"); syncFacts();
  const send = chatShell("물어보세요", "auto"); if (q) setTimeout(() => send(q), 400);
  addMsg(`안녕하세요! 휴대폰이나 생활에서 막히는 게 있으면 편하게 물어보세요. <b>말로 물어보려면 보라색 버튼</b>을 누르세요.<br><span class="srcline">공식 기관·제조사 안내만 근거로 답하고, 모르는 건 모른다고 말씀드려요.</span>`);
  const chips = ["카톡 글씨가 작아요", "이상한 문자가 왔어요", "모르는 전화가 자꾸 와요", "통화 녹음하고 싶어요", "돈을 보냈어요 어떡해요", "스마트폰 배우고 싶어요", "내 이름으로 대출 막고 싶어요", "아들한테 물어보고 싶어요"];
  $("#chips").innerHTML = chips.map(c => `<button>${c}</button>`).join("");
  $("#chips").querySelectorAll("button").forEach(b => b.onclick = () => send(b.textContent));
  say("무엇이든 물어보세요. 말로 물어보려면 보라색 버튼을 누르세요.");
}
function voiceInput(btn, onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.onclick = () => toast("이 브라우저는 말로 묻기를 지원하지 않아요. 글자로 입력해 주세요.", "warning"); return; }
  btn.onclick = () => {
    const r = new SR(); r.lang = "ko-KR"; r.interimResults = false; btn.classList.add("on"); try { speechSynthesis.cancel(); } catch (e) {}
    r.onresult = e => onText(e.results[0][0].transcript); r.onend = () => btn.classList.remove("on"); r.onerror = () => { btn.classList.remove("on"); toast("잘 못 들었어요. 한 번 더 말씀해 주세요.", "warning"); };
    r.start();
  };
}
async function myApps() {
  view("내 폰 앱 등록");
  const { apps } = await fetch("/api/helper/catalog").then(r => r.json());
  let mine = new Set(store.get("myapps", []));
  const draw = () => {
    app.innerHTML = `<div class="hero2">${mascot("smile", 64)}<div><h2>내 휴대폰에 있는 앱</h2><p>골라 두시면 그 앱 기준으로 설명해 드려요</p></div></div>
    <div class="fb neutral">${ic("lock-key", "fill")}<span>웹 앱은 개인정보 보호 때문에 휴대폰에 깔린 앱 목록을 직접 볼 수 없어요. 그래서 아래에서 고르시거나, <b>홈 화면 사진</b>을 올려 주시면 AI가 앱 아이콘을 찾아 드려요. 사진은 저장하지 않아요.</span></div>
    <label class="btn btn-gold" style="cursor:pointer">${ic("sparkle", "fill")} 홈 화면 사진으로 찾기<input type="file" accept="image/*" id="photo" hidden></label>
    <div class="appgrid">${apps.map(a => { const [i, t] = APP_ICON[a] || ["cube", "ink"]; return `<button data-a="${esc(a)}" aria-pressed="${mine.has(a)}"><span class="tile ${t}">${ic(i, "fill")}</span>${esc(a)}</button>`; }).join("")}</div>
    <button class="btn btn-pri" id="saveApps">${ic("check-circle", "fill")} ${mine.size}개 저장하고 물어보러 가기</button>`;
    app.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { const a = b.dataset.a; mine.has(a) ? mine.delete(a) : mine.add(a); draw(); });
    $("#saveApps").onclick = () => { store.set("myapps", [...mine]); syncFacts(); ask(); };
    $("#photo").onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      toast("사진에서 앱을 찾는 중이에요…", "sparkle", 6000);
      const b64 = await shrink(file);
      const r = await post("/api/helper/apps-from-photo", { image_b64: b64 });
      if (r.ok) { r.apps.forEach(a => mine.add(a)); toast(`${r.apps.length}개 앱을 찾았어요. 맞는지 확인해 주세요.`, "check-circle"); draw(); }
      else toast(r.message || "앱을 찾지 못했어요. 목록에서 골라 주세요.", "warning", 5000);
    };
  };
  draw();
}
function shrink(file) {
  return new Promise(res => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL("image/jpeg", .82).split(",")[1]); URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(file); });
}

/* ================================================================ 말벗 안심이 */
function companion() {
  view("말벗 안심이");
  const send = chatShell("말벗", "companion");
  addMsg(`${SCENE("companion")}안녕하세요, 저는 <b>AI 말벗 안심이</b>예요. 사람은 아니지만 이야기는 언제든 들어 드릴 수 있어요. 오늘 하루는 어떠셨어요?`);
  const chips = ["심심해", "오늘 좀 외로워", "옛날 이야기 하고 싶어", "노래 이야기 하자", "손주 자랑할게", "고마워"];
  $("#chips").innerHTML = chips.map(c => `<button>${c}</button>`).join("");
  $("#chips").querySelectorAll("button").forEach(b => b.onclick = () => send(b.textContent));
  say("안녕하세요, 저는 AI 말벗 안심이예요. 오늘 하루는 어떠셨어요?");
}

/* ================================================================ 반려동물 친구 (가상 펫) */
const PET_KEY = "pet";
function petState() {
  const now = Date.now(), d = { hunger: 70, joy: 70, energy: 80, t: now, days: [], name: "복실이" };
  const raw = store.get(PET_KEY, d), p = { ...d, ...(raw && typeof raw === "object" ? raw : {}) };   // 옛 저장값·깨진 값도 안전하게
  for (const k of ["hunger", "joy", "energy", "t"]) if (!Number.isFinite(+p[k])) p[k] = d[k]; else p[k] = +p[k];
  if (!Array.isArray(p.days)) p.days = [];
  const h = (now - p.t) / 36e5;                    // 시간이 지나면 배고프고 심심해져요(하루에 천천히)
  p.hunger = Math.max(0, p.hunger - h * 3); p.joy = Math.max(0, p.joy - h * 2); p.energy = Math.min(100, p.energy + h * 5); p.t = now;
  const today = new Date().toISOString().slice(0, 10);
  if (!p.days.includes(today)) { p.days = [...p.days.slice(-29), today]; p.newDay = true; } else p.newDay = false;
  store.set(PET_KEY, p); return p;
}
/* 종별 소리·간식·재롱. 간식은 그 동물에게 실제로 줄 수 있는 것만 넣고(포도·초콜릿·양파 등 위험 음식 제외),
   '알아두세요'는 진짜 반려동물을 키울 때도 쓰이는 기본 상식만 담는다. */
const SPECIES = {
  dog: { sound: "멍!", walk: "산책 최고!",
    snacks: [["🦴", "개껌", 0, 30, 5], ["🍠", "찐 고구마", 1, 35, 15], ["🍖", "고기 간식", 1, 40, 20], ["🎂", "강아지 케이크", 3, 50, 45]],
    tricks: [["앉아", "t-sit", "앉았어요! 칭찬해 주세요 멍!"], ["손!", "t-paw", "여기 손! 🐾"], ["빵야!", "t-roll", "으앙… 빵야 맞았어요! 🫠"], ["빙글빙글", "t-spin", "빙글빙글~ 어지러워요!"], ["점프", "t-jump", "점프! 높이 뛰었죠?"], ["하이파이브", "t-paw", "하이파이브! ✋"]],
    tip: "강아지에게 포도·초콜릿·양파는 위험해요." },
  cat: { sound: "냐옹~", walk: "창밖 구경 최고!",
    snacks: [["🐟", "생선 조각", 0, 30, 5], ["🍤", "삶은 새우", 1, 35, 15], ["🌿", "캣닢", 2, 10, 45], ["🧁", "고양이 케이크", 3, 50, 40]],
    tricks: [["꾹꾹이", "t-knead", "꾹꾹… 기분 좋을 때 하는 거예요!"], ["골골송", "t-purr", "골골골~ 행복해요"], ["냥펀치", "t-paw", "냥펀치! 살살 했어요 🐾"], ["기지개", "t-stretch", "으~쭉! 개운해요"], ["빙글빙글", "t-spin", "꼬리 잡기 빙글빙글!"]],
    tip: "고양이에게 백합꽃·양파·초콜릿은 위험해요." },
  bunny: { sound: "깡총!", walk: "풀밭에서 깡총깡총 최고!",
    snacks: [["🥬", "청경채", 0, 30, 5], ["🥕", "당근 조금", 1, 30, 15], ["🍎", "사과 한 조각", 1, 30, 20], ["🍓", "딸기", 2, 35, 35]],
    tricks: [["깡총", "t-jump", "깡총! 깡총!"], ["빙키", "t-spin", "너무 신나면 공중에서 빙글~ 빙키예요!"], ["코 씰룩", "t-wiggle", "씰룩씰룩 냄새 맡는 중"], ["귀 쫑긋", "t-stretch", "쫑긋! 무슨 소리죠?"]],
    tip: "토끼 주식은 건초예요. 과일은 아주 조금만!" },
  ham: { sound: "찍찍!", walk: "쳇바퀴 달리기 최고!",
    snacks: [["🌻", "해바라기씨", 0, 30, 10], ["🥦", "브로콜리", 0, 30, 5], ["🥜", "땅콩 한 알", 1, 35, 20], ["🍐", "배 한 조각", 2, 35, 35]],
    tricks: [["볼 빵빵", "t-puff", "볼에 씨앗 저장 완료! 빵빵!"], ["쳇바퀴", "t-spin", "다다다다! 쳇바퀴 신나요"], ["두 발 서기", "t-stretch", "벌떡! 뭐 주실 거예요?"], ["세수하기", "t-wiggle", "앞발로 세수 싹싹"]],
    tip: "햄스터는 밤에 활발해요. 낮잠은 깨우지 마세요." },
  bird: { sound: "짹짹!", walk: "새장 밖 산책 최고!",
    snacks: [["🌾", "좁쌀", 0, 30, 5], ["🥬", "청경채", 0, 30, 10], ["🍎", "사과 한 조각", 1, 35, 20], ["🌽", "옥수수", 2, 40, 35]],
    tricks: [["노래하기", "t-sing", "♪ 랄랄라~ 오늘도 좋은 하루!"], ["말 따라하기", "talk", ""], ["날개 펴기", "t-flap", "파닥파닥! 멋있죠?"], ["고개 갸웃", "t-tilt", "갸웃? 무슨 말씀이세요?"]],
    tip: "앵무새에게 아보카도·초콜릿은 위험해요." },
  fish: { sound: "뻐끔!", walk: "어항 한 바퀴 최고!",
    snacks: [["🍥", "물고기 먹이", 0, 30, 5], ["🦐", "작은 새우 먹이", 1, 40, 20], ["🪸", "특식", 2, 45, 35]],
    tricks: [["빙글 헤엄", "t-swim", "슈웅~ 한 바퀴!"], ["뻐끔뻐끔", "t-puff", "뻐끔뻐끔 인사해요"], ["먹이 찾기", "t-wiggle", "어디 있지? 두리번두리번"]],
    tip: "물고기 먹이는 조금만! 남은 먹이는 물을 더럽혀요." },
  turtle: { sound: "엉금!", walk: "햇볕 쬐기 최고!",
    snacks: [["🥬", "상추", 0, 30, 5], ["🦐", "건새우", 1, 35, 15], ["🍓", "딸기 조금", 2, 35, 35]],
    tricks: [["고개 쏙", "t-hide", "쏙! 숨었다~ 짠!"], ["엉금엉금", "t-walk", "엉금엉금… 천천히 가도 괜찮아요"], ["햇볕 쬐기", "t-stretch", "따끈따끈 일광욕 중"]],
    tip: "거북이는 햇볕(자외선)과 깨끗한 물이 중요해요." },
};
const PET_LINES = ["물 한 잔 드셨어요? 저도 물 마셨어요!", "오늘 하늘 보셨어요?", "같이 있어서 좋아요.", "어깨 한 번 쭉 펴 볼까요?", "가족에게 안부 문자 하나 어때요?", "연습 하나 하면 간식 사 주세요~"];
function petPick(first) {
  view("반려동물 친구 고르기");
  const cur = store.get(PET_KEY, {}).kind;
  const groups = {};
  Object.entries(PETS).forEach(([k, P]) => (groups[P.sp] = groups[P.sp] || []).push([k, P]));
  app.innerHTML = `<div class="hero2">${mascot("smile", 72)}<div><h2>${first ? "함께할 친구를 골라 주세요" : "친구를 바꿀까요?"}</h2><p>밥 주고 옷 입히고 재롱도 봐요. 매일 만나면 더 친해져요</p></div></div>
    ${Object.entries(groups).map(([sp, list]) => `<h3 class="pp-h">${SPECIES_NAME[sp]}</h3><div class="petgrid">${list.map(([k, P]) => `<button class="petcard" data-k="${k}" aria-pressed="${k === cur}"><span class="pcart">${petImg(k, "sit")}<span class="svgwrap">${petArt(k, "happy", 120)}</span></span><b>${esc(P.name)}</b><small>${esc(P.kind)}</small></button>`).join("")}</div>`).join("")}
    <p class="src" style="text-align:center">모든 캐릭터는 이 앱을 위해 새로 그린 그림이에요. 친구를 바꿔도 옷장과 함께한 날은 그대로예요.</p>
    ${first ? "" : `<button class="btn btn-sec" id="ppBack">${ic("arrow-left", "fill")} 그대로 둘게요</button>`}`;
  app.querySelectorAll(".petcard").forEach(b => b.onclick = () => {
    const k = b.dataset.k, P = PETS[k]; Sfx.ok();
    const sh = document.createElement("div"); sh.className = "sheet2"; sh.setAttribute("role", "dialog");
    const scrim = document.createElement("div"); scrim.className = "scrim";
    sh.innerHTML = `<div class="grab"></div><div style="text-align:center">${petArt(k, "love", 150)}</div><h2 style="margin:4px 0;text-align:center">이름을 지어 주세요</h2>
      <input class="name" id="ppName" maxlength="10" value="${esc(P.name)}" autocomplete="off">
      <button class="btn btn-pri" id="ppOk" style="margin-top:14px">${ic("heart", "fill")} 이 친구로 할래요</button>`;
    document.body.append(scrim, sh); scrim.onclick = () => { scrim.remove(); sh.remove(); };
    say(`${P.kind}예요. 이름을 지어 주세요.`);
    $("#ppOk", sh).onclick = () => { const q = petState(); q.kind = k; q.name = ($("#ppName", sh).value.trim() || P.name).slice(0, 10); store.set(PET_KEY, q); scrim.remove(); sh.remove(); Sfx.win(); pet(); };
  });
  const bk = $("#ppBack"); if (bk) bk.onclick = () => pet();
  say(first ? "함께할 친구를 골라 주세요. 강아지, 고양이, 앵무새, 물고기도 있어요." : "어떤 친구로 바꿀까요?");
}
function pet(tab = "care") {
  Music.track("pet");
  if (!store.get(PET_KEY, {}).kind) return petPick(true);
  const p = petState(), P = PETS[p.kind] || PETS.cream, SP = SPECIES[P.sp];
  p.wear = p.wear || {}; p.closet = p.closet || []; p.learned = p.learned || [];
  view(p.name);
  const streak = (() => { let n = 0; const d = new Date(); for (;;) { const k = d.toISOString().slice(0, 10); if (p.days.includes(k)) { n++; d.setDate(d.getDate() - 1); } else break; } return n; })();
  const mood = p.energy < 25 ? "sleepy" : p.hunger < 30 ? "hungry" : p.joy > 80 ? "love" : "happy";
  const lines = { sleepy: "졸려요… 조금만 쉬었다가 놀아요.", hungry: `배고파요! 밥 주세요 ${SP.sound}`, love: "오늘 너무 행복해요! 같이 연습하러 갈까요?", happy: "반가워요! 오늘도 같이 놀아요!" };
  const nudge = p.newDay ? `오늘도 와 주셨네요! ${streak}일째 만나요. 오늘 가족에게 안부 전화 한 통 어때요?` : lines[mood];
  const bar = (k, label, color) => `<div class="meter"><span style="width:84px">${label}</span><span class="bar"><i style="width:${Math.round(p[k])}%;background:${color}"></i></span><span style="width:44px;text-align:right">${Math.round(p[k])}</span></div>`;
  const tabs = [["care", "돌보기", "heart"], ["snack", "간식", "fork-knife"], ["trick", "재롱", "sparkle"], ["closet", P.sp === "fish" ? "어항 꾸미기" : "옷장", "bag"]];
  const fitOutfits = Object.entries(OUTFITS).filter(([, o]) => o.sp.includes(P.sp));
  const body = {
    care: `<div class="petacts">
      <button id="feed"><span class="tile gold">${ic("fork-knife", "fill")}</span>밥 주기</button>
      <button id="petting"><span class="tile coral">${ic("heart", "fill")}</span>쓰다듬기</button>
      <button id="walk"><span class="tile mint">${ic("map-pin", "fill")}</span>${P.sp === "fish" ? "물 갈아 주기" : P.sp === "bird" ? "새장 밖 놀이" : "산책 가기"}</button></div>
      <div class="fb neutral" style="margin-top:12px">${ic("lightbulb", "fill")}<span><b>알아두세요</b> ${esc(SP.tip)}</span></div>`,
    snack: `<p class="pp-note">연습을 끝내면 받는 별로 간식을 살 수 있어요. 지금 별 <b>${stars()}개</b></p><div class="shop">${SP.snacks.map(([em, n, cost], i) => `<button class="shopi" data-s="${i}"><span class="em">${em}</span><b>${n}</b><small>${cost ? `별 ${cost}개` : "무료"}</small></button>`).join("")}</div>
      <div class="fb neutral">${ic("lightbulb", "fill")}<span>${esc(SP.tip)}</span></div>`,
    trick: `<p class="pp-note">처음 가르칠 땐 별 1개, 한 번 배우면 언제든 무료예요</p><div class="shop">${SP.tricks.map(([n, , ], i) => `<button class="shopi" data-t="${i}"><span class="em">${p.learned.includes(P.sp + i) ? "✨" : "🎓"}</span><b>${n}</b><small>${p.learned.includes(P.sp + i) ? "배웠어요" : "별 1개로 가르치기"}</small></button>`).join("")}</div>`,
    closet: `<p class="pp-note">별로 사서 입혀요. 한 번 산 건 언제든 갈아입을 수 있어요. 지금 별 <b>${stars()}개</b></p><div class="shop">${fitOutfits.map(([k, o]) => { const own = p.closet.includes(k), on = Object.values(p.wear).includes(k);
        return `<button class="shopi ${on ? "on" : ""}" data-o="${k}"><span class="wearprev">${petArt(p.kind, "happy", 72, { [o.slot]: k })}</span><b>${o.name}</b><small>${on ? "입는 중 · 벗기" : own ? "입히기" : `별 ${o.cost}개`}</small></button>`; }).join("")}</div>
      <button class="btn btn-sec" id="undress">${ic("x", "bold")} 모두 벗기기</button>`,
  }[tab];
  app.innerHTML = `<div class="petstage" id="ps"><div class="speech pop" id="sp">${esc(nudge)}</div><div class="petbox" id="pbox">${dressed(p) ? "" : petImg(p.kind, mood === "sleepy" ? "sleep" : mood === "love" ? "happy" : "sit")}<div class="svgwrap">${petArt(p.kind, mood, 220, p.wear)}</div></div>
      <p style="margin:0;font-weight:900;font-size:24px">${esc(p.name)} <span class="src">· ${esc(P.kind)} · ${streak}일 연속 만남</span></p>
      <div class="pp-row"><button class="pp-change" id="ppPhoto">${ic("sparkle", "fill")} 사진 찍기</button><button class="pp-change" id="ppChange">${ic("arrow-right", "fill")} 친구 바꾸기</button></div></div>
    <div class="meters">${bar("hunger", "배부름", "linear-gradient(90deg,#FFD866,#FF9A62)")}${bar("joy", "기분", "linear-gradient(90deg,#FF8FB1,#FF5A3C)")}${bar("energy", "기운", "linear-gradient(90deg,#8CC4FF,#3B86F0)")}</div>
    <div class="pp-tabs" role="tablist">${tabs.map(([k, t, i]) => `<button role="tab" aria-selected="${k === tab}" data-tab="${k}">${ic(i, "fill")}${t}</button>`).join("")}</div>
    <div class="pp-body">${body}</div>
    <button class="btn btn-sec" id="toPractice">${ic("house", "fill")} ${esc(p.name)}랑 연습하러 가기</button>`;
  const float = em => { const f = document.createElement("span"); f.className = "float"; f.textContent = em; f.style.left = 35 + Math.random() * 30 + "%"; f.style.top = "40%"; $("#ps")?.appendChild(f); setTimeout(() => f.remove(), 1300); };
  const talk = line => { const sp = $("#sp"); if (sp) { sp.textContent = line; sp.classList.remove("pop"); void sp.offsetWidth; sp.classList.add("pop"); } say(line); };
  const anim = cls => { const b = $("#pbox"); if (!b) return; b.className = "petbox"; void b.offsetWidth; b.classList.add(cls); setTimeout(() => b.classList.remove(cls), 1600); };
  const save = (fn, redraw = true) => { const q = petState(); fn(q); store.set(PET_KEY, q); markDaily("pet"); if (redraw) setTimeout(() => pet(tab), 900); };
  const act = (k, v, line, em, cls = "t-jump") => { save(q => { q[k] = Math.min(100, q[k] + v); if (k !== "energy") q.energy = Math.max(0, q.energy - 5); }); Sfx.ok(); float(em); anim(cls); talk(line); };
  app.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => pet(b.dataset.tab));
  $("#ppChange").onclick = () => petPick(false); $("#toPractice").onclick = home;
  $("#ppPhoto").onclick = () => petPhoto(p, mood);
  $("#pbox").onclick = () => { act("joy", 8, ["헤헤, 간지러워요!", "또 쓰다듬어 주세요~", `${SP.sound} 좋아요!`][Math.floor(Math.random() * 3)], "💕", "t-wiggle"); };
  if (tab === "care") {
    $("#feed").onclick = () => feedScene(p, P, SP, () => save(q => { q.hunger = Math.min(100, q.hunger + 30); q.joy = Math.min(100, q.joy + 8); q.energy = Math.max(0, q.energy - 3); }));
    $("#petting").onclick = () => act("joy", 20, "헤헤, 기분 좋아요! 사랑해요!", "💕", "t-wiggle");
    $("#walk").onclick = () => act("joy", 25, `${SP.walk} 어르신도 오늘 바깥 공기 한 번 쐬고 오세요. 걷기는 몸에 좋아요!`, "🐾", "t-walk");
  }
  if (tab === "snack") app.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
    const [em, n, cost, h, j] = SP.snacks[+b.dataset.s];
    if (cost > stars()) return toast(`별이 ${cost}개 필요해요. 연습을 하나 끝내면 별을 받아요!`, "star");
    if (cost) store.set("stars", stars() - cost);
    save(q => { q.hunger = Math.min(100, q.hunger + h); q.joy = Math.min(100, q.joy + j); }); Sfx.ok(); float(em); anim("t-jump");
    talk(cost >= 2 ? `우와, ${n}! 최고의 날이에요! ${SP.sound}` : `${n} 냠냠! 고마워요 ${SP.sound}`);
  });
  if (tab === "trick") app.querySelectorAll("[data-t]").forEach(b => b.onclick = () => {
    const i = +b.dataset.t, [n, cls, line] = SP.tricks[i], id = P.sp + i, known = petState().learned?.includes(id);
    if (!known) { if (stars() < 1) return toast("별이 1개 필요해요. 연습을 하나 끝내면 별을 받아요!", "star"); store.set("stars", stars() - 1); save(q => { q.learned = [...(q.learned || []), id]; q.joy = Math.min(100, q.joy + 10); }); }
    if (cls === "talk") return teachWord(p, P, known);
    Sfx.win(); anim(cls); float(["✨", "🎉", "💫"][i % 3]); talk((known ? "" : `"${n}" 배웠어요! `) + line);
    if (known) save(q => { q.joy = Math.min(100, q.joy + 5); }, false);
  });
  if (tab === "closet") {
    app.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
      const k = b.dataset.o, o = OUTFITS[k], q = petState(); q.wear = q.wear || {}; q.closet = q.closet || [];
      if (q.wear[o.slot] === k) { delete q.wear[o.slot]; store.set(PET_KEY, q); return pet("closet"); }
      if (!q.closet.includes(k)) { if (o.cost > stars()) return toast(`별이 ${o.cost}개 필요해요. 연습을 끝내면 별을 받아요!`, "star"); store.set("stars", stars() - o.cost); q.closet.push(k); }
      q.wear[o.slot] = k; q.joy = Math.min(100, q.joy + 10); store.set(PET_KEY, q); Sfx.win(); pet("closet");
      setTimeout(() => talk(`${o.name} 어때요? 예쁘죠? ${SP.sound}`), 50);
    });
    $("#undress").onclick = () => save(q => { q.wear = {}; }, false) || pet("closet");
  }
  // 가만히 있어도 살아 있는 느낌: 가끔 혼자 움직이고 말을 건다
  let n = 0; const idle = setInterval(() => { if (!$("#pbox")) return clearInterval(idle); n++;
    if (n % 3 === 0) talk(PET_LINES[Math.floor(Math.random() * PET_LINES.length)]); else anim(["t-wiggle", "t-tilt", "t-jump"][n % 3]); }, 7000);
  CLEAN.push(() => clearInterval(idle));
  say(nudge);
}
function teachWord(p, P, known) {
  const sh = document.createElement("div"); sh.className = "sheet2"; sh.setAttribute("role", "dialog");
  const scrim = document.createElement("div"); scrim.className = "scrim";
  sh.innerHTML = `<div class="grab"></div><h2 style="margin:4px 0">${esc(p.name)}에게 말 가르치기</h2><p class="pp-note">짧은 말을 적으면 ${esc(p.name)}가 따라 해요</p>
    <input class="name" id="tw" maxlength="20" value="${esc(petState().word || (alias() ? alias() + "님 사랑해요" : "사랑해요"))}" autocomplete="off">
    <button class="btn btn-pri" id="twOk" style="margin-top:12px">${ic("speaker-high", "fill")} 따라 해 봐!</button>`;
  document.body.append(scrim, sh); const close = () => { scrim.remove(); sh.remove(); }; scrim.onclick = close;
  $("#twOk", sh).onclick = () => { const w = $("#tw", sh).value.trim().slice(0, 20) || "사랑해요"; const q = petState(); q.word = w; store.set(PET_KEY, q); close();
    const b = $("#pbox"); if (b) { b.className = "petbox"; void b.offsetWidth; b.classList.add("t-tilt"); }
    setTimeout(() => { const sp = $("#sp"); if (sp) sp.textContent = `"${w}!" "${w}!"`; say(`${w}! ${w}!`); Sfx.win(); }, 500); };
}
async function petPhoto(p, mood) {
  const W = 1080, H = 1080, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  try { await document.fonts.ready; } catch (e) {}
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#FFF1E6"); g.addColorStop(1, "#D7EFC9"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const im = await svgImg(petArt(p.kind, mood === "sleepy" ? "happy" : "love", 760, p.wear)); if (im) x.drawImage(im, 160, 90, 760, 760);
  x.textAlign = "center"; x.fillStyle = "#1B1D3A"; x.font = '800 72px "Pretendard Variable", sans-serif'; x.fillText(`우리 ${p.name}`, W / 2, 930);
  x.fillStyle = "#6B6F86"; x.font = '500 34px "Pretendard Variable", sans-serif'; x.fillText(`${PETS[p.kind].kind} · 함께한 날 ${p.days.length}일 · 꿈결 안심 마을`, W / 2, 990);
  c.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `${p.name}_사진.png`; document.body.appendChild(a); a.click(); a.remove();
    toast("사진을 저장했어요! '가족에게 자랑하기'처럼 카톡으로 보낼 수 있어요.", "check-circle", 4000); }, "image/png");
}

if (store.get("music", true)) document.addEventListener("pointerdown", () => Music.start(), { once: true });

/* ================================================================ 첫 만남 (처음 한 번)
   첫 화면에서 글자가 안 보이거나 소리가 안 나면 어르신은 바로 앱을 닫는다.
   그래서 연습보다 먼저 '부를 이름 → 글자 크기(직접 보고 고르기) → 소리 → 첫 연습'을 1분 안에 맞춘다. */
function onboard(step = 0) {
  view("어서 오세요"); document.body.classList.add("in-sos"); CLEAN.push(() => document.body.classList.remove("in-sos"));
  const dots = `<div class="ob-dots">${[0, 1, 2, 3].map(i => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
  const skip = `<button class="ob-skip" id="obSkip">나중에 할게요</button>`;
  const next = () => onboard(step + 1);
  if (step === 0) {
    app.innerHTML = `${dots}<div class="ob pop">${SCENE("welcome")}${mascot("smile", 96)}<h2>안녕하세요!<br>저는 <span class="hl">안심이</span>예요</h2>
      <p>키오스크, 택시, 사기 전화 막기를<br>여기서 <b>틀려도 괜찮게</b> 연습해요.</p>
      <label class="lbl" for="obName">뭐라고 불러 드릴까요?</label>
      <input class="name ob-in" id="obName" maxlength="20" placeholder="예: 영희, 김 선생님" value="${esc(store.get("alias", ""))}" autocomplete="off">
      <button class="btn btn-pri" id="obGo">${ic("arrow-right", "bold")} 다음</button>${skip}</div>`;
    const go = () => { store.set("alias", $("#obName").value.trim().slice(0, 20)); next(); };
    $("#obGo").onclick = go; $("#obName").onkeydown = e => { if (e.key === "Enter") go(); };
    say("안녕하세요! 저는 안심이예요. 뭐라고 불러 드릴까요?");
  } else if (step === 1) {
    const nm = store.get("alias", "");
    app.innerHTML = `${dots}<div class="ob pop"><h2>${nm ? esc(nm) + "님, " : ""}어떤 글자가<br>가장 편하게 보이세요?</h2>
      <p>가장 <b>편하게 읽히는 것</b>을 눌러 주세요</p>
      ${[[1, "보통"], [1.15, "크게"], [1.3, "아주 크게"]].map(([z, t]) => `<button class="ob-size" data-z="${z}" aria-pressed="${store.get("zoom", 1) === z}"><span style="font-size:${Math.round(20 * z)}px">택시를 불러 볼까요?</span><small>${t}</small></button>`).join("")}
      ${skip}</div>`;
    app.querySelectorAll(".ob-size").forEach(b => b.onclick = () => { store.set("zoom", +b.dataset.z); applyZoom(); Sfx.ok(); setTimeout(next, 250); });
    say("어떤 글자가 가장 편하게 보이세요? 편하게 읽히는 것을 눌러 주세요.");
  } else if (step === 2) {
    app.innerHTML = `${dots}<div class="ob pop">${ic("speaker-high", "fill")}<h2>제가 소리 내어<br>읽어 드릴까요?</h2>
      <p>아래 <b>들어 보기</b>를 눌러 보세요</p>
      <button class="btn btn-sec" id="obTest">${ic("speaker-high", "fill")} 들어 보기</button>
      <div class="ob-two"><button class="btn btn-pri" id="obYes">네, 읽어 주세요</button><button class="btn btn-sec" id="obNo">아니요, 조용히</button></div>${skip}</div>`;
    $("#obTest").onclick = () => { store.set("voice", true); say("안녕하세요. 이렇게 읽어 드릴게요. 잘 들리세요?"); };
    $("#obYes").onclick = () => { store.set("voice", true); next(); };
    $("#obNo").onclick = () => { store.set("voice", false); try { speechSynthesis.cancel(); } catch (e) {} next(); };
  } else {
    store.set("onboarded", true);
    app.innerHTML = `${dots}<div class="ob pop">${mascot("wow", 120)}<h2>준비 끝!</h2><p>첫 연습은 <b>1분이면 끝나는</b><br>카페 키오스크로 해 볼까요?</p>
      <button class="btn btn-pri" id="obStart">${ic("coffee", "fill")} 키오스크 연습 시작</button>
      <button class="btn btn-sec" id="obHome">${ic("house", "fill")} 마을부터 둘러볼게요</button>
      <p class="src">글자·소리는 언제든 홈 아래 <b>내 설정</b>에서 바꿀 수 있어요</p></div>`;
    $("#obStart").onclick = () => kiosk(false); $("#obHome").onclick = home;
    Sfx.win(); say("준비 끝! 첫 연습은 1분이면 끝나는 카페 키오스크로 해 볼까요?");
  }
  const sk = $("#obSkip"); if (sk) sk.onclick = () => { store.set("onboarded", true); home(); };
}


/* ================================================================ 가족에게 자랑하기
   가족이 응원하면 다시 연습하러 온다. 성적표 그림을 만들어 사용자가 직접 카톡 등으로 보낸다
   (자동 전송 없음 · 별명과 연습 횟수만 담고 실명·번호는 담지 않음). */
function svgImg(svg) {
  return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null);
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')); });
}
function rr(x, c, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); x.fillStyle = c; x.fill(); }
async function bragCard() {
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  try { await document.fonts.ready; } catch (e) {}
  const F = (w, z) => `${w} ${z}px "Pretendard Variable", Pretendard, sans-serif`;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#FFE7D6"); g.addColorStop(.55, "#FFF6EE"); g.addColorStop(1, "#E9E3FF"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .5; [[150, 160, 210, "#FFC9A8"], [1010, 110, 150, "#D9CCFF"], [980, 1220, 240, "#BFF0E2"]].forEach(([a, b, r, col]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = col; x.fill(); }); x.globalAlpha = 1;
  const m = await svgImg(mascot("wow", 260)); if (m) x.drawImage(m, W / 2 - 130, 70, 260, 260);
  const nm = alias(), d = new Date(), date = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
  x.textAlign = "center"; x.fillStyle = "#1B1D3A"; x.font = F(800, 74); x.fillText(`${nm}님의 연습 성적표`, W / 2, 410);
  x.fillStyle = "#6B6F86"; x.font = F(500, 38); x.fillText(`${date} · 꿈결 안심 마을`, W / 2, 470);
  const st = stars(), n = k => store.get("done_" + k, 0), best = store.get("drill_best", 0), days = (store.get("pet", { days: [] }).days || []).length;
  const tiles = [["⭐", `${st}개`, "모은 별"], ["☕", `${n("kiosk")}번`, "키오스크 주문 성공"], ["🚕", `${n("taxi")}번`, "택시 부르기 성공"],
    ["🛡️", `${n("scam")}번`, "사기 전화 막아 냄"], ["📲", best ? `${best}초` : "—", "깜짝 전화 대응 기록"], ["🐾", days ? `${days}일` : "—", `${(store.get("pet", {}).name || "반려 친구")}와 함께한 날`]];
  tiles.forEach(([e, v, l], i) => { const X = 70 + (i % 2) * 480, Y = 540 + Math.floor(i / 2) * 200;
    x.save(); x.shadowColor = "rgba(60,40,120,.12)"; x.shadowBlur = 30; x.shadowOffsetY = 10; rr(x, "#FFFFFF", X, Y, 460, 176, 36); x.restore();
    x.textAlign = "left"; x.font = F(400, 64); x.fillText(e, X + 34, Y + 110);
    x.fillStyle = "#1B1D3A"; x.font = F(800, 60); x.fillText(v, X + 140, Y + 92); x.fillStyle = "#6B6F86"; x.font = F(600, 30); x.fillText(l, X + 140, Y + 140); });
  const msg = n("scam") ? "보이스피싱 막는 연습도 했어요. 우리 가족 암호를 정해 둬요!" : "오늘도 디지털 연습 한 걸음! 응원 한마디 보내 주세요.";
  rr(x, "#1B1D3A", 70, 1160, W - 140, 110, 55); x.textAlign = "center"; x.fillStyle = "#FFFFFF"; x.font = F(700, 38); x.fillText(msg, W / 2, 1228);
  x.fillStyle = "#9A9DB2"; x.font = F(500, 26); x.fillText("연습용 앱 기록이에요 · 실제 결제·통화 기록이 아닙니다", W / 2, 1318);
  return c;
}
async function brag() {
  view("가족에게 자랑하기");
  app.innerHTML = `<div class="hero2">${mascot("smile", 72)}<div><h2>가족에게 자랑해요</h2><p>성적표를 보내면 가족이 응원해 줄 거예요</p></div></div>
    <div class="bragwrap"><div class="v-loading" style="position:static;height:300px">${mascot("smile", 60)}<b>성적표 만드는 중…</b></div></div>`;
  const c = await bragCard(); if (CUR !== "가족에게 자랑하기") return;
  const url = c.toDataURL("image/png");
  $(".bragwrap").innerHTML = `<img class="bragimg" src="${url}" alt="${esc(alias())}님의 연습 성적표">`;
  app.insertAdjacentHTML("beforeend", `
    <div id="bActs"></div><div id="bHelp"></div>
    <div class="lesson">${ic("lock-key", "fill")} 성적표에는 <b>부르실 이름(별명)과 연습 횟수</b>만 들어가요. 전화번호·실명은 들어가지 않고, 누구에게 보낼지는 직접 고르세요.</div>
    <button class="btn btn-sec" id="bHome">${ic("house", "fill")} 마을로 돌아가기</button>`);
  const blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "꿈결안심마을_성적표.png", { type: "image/png" });
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const canShare = !!(navigator.canShare && window.isSecureContext && navigator.canShare({ files: [file] }));
  const canCopy = !!(navigator.clipboard && window.ClipboardItem && window.isSecureContext);
  const help = (title, steps) => { $("#bHelp").innerHTML = `<div class="howto pop"><b>${ic("lightbulb", "fill")} ${title}</b><ol>${steps.map(x => `<li>${x}</li>`).join("")}</ol></div>`; };
  const save = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); Sfx.ok();
    help("사진으로 저장했어요. 이렇게 보내세요", mobile
      ? ["카카오톡에서 보낼 가족 대화방을 열어요", "왼쪽 아래 <b>＋</b> → <b>앨범</b>을 눌러요", "방금 저장한 <b>성적표 사진</b>을 골라 <b>전송</b>을 눌러요"]
      : ["PC 카카오톡에서 가족 대화방을 열어요", "<b>다운로드</b> 폴더의 <b>꿈결안심마을_성적표.png</b>를 대화창으로 끌어다 놓아요", "<b>전송</b>을 눌러요"]); };
  const copy = async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); Sfx.ok();
      help("복사했어요. 이렇게 붙여 넣으세요", ["PC 카카오톡(또는 문자·메일)에서 가족 대화방을 열어요", "글 쓰는 칸을 한 번 누르고 <b>Ctrl + V</b>를 눌러요", "사진이 보이면 <b>전송</b>을 눌러요"]);
    } catch (e) { save(); } };
  const share = async () => { try { await navigator.share({ files: [file], title: "연습 성적표", text: `${alias()}이(가) 꿈결 안심 마을에서 연습했어요! 응원해 주세요 😊` }); Sfx.ok(); toast("보냈어요! 가족의 답장을 기다려 봐요.", "heart");
    } catch (e) { if (e && e.name === "AbortError") return; save(); } };
  const btn = (id, cls, icon, label) => `<button class="btn ${cls}" id="${id}">${ic(icon, "fill")} ${label}</button>`;
  const kk = await kakaoReady();
  const kakaoBtn = kk ? `<button class="btn btn-kakao" id="bKakao">${ic("chat-circle-text", "fill")} 카카오톡으로 보내기</button>` : "";
  $("#bActs").innerHTML = kakaoBtn + (mobile
    ? (canShare ? btn("bShare", "btn-pri", "chat-circle-text", "카톡·문자로 보내기") + btn("bSave", "btn-sec", "arrow-right", "사진으로 저장하기")
                : btn("bSave", "btn-pri", "arrow-right", "사진으로 저장해서 카톡으로 보내기"))
    : (canCopy ? btn("bCopy", "btn-pri", "chat-circle-text", "복사해서 카톡에 붙여넣기") : "") + btn("bSave", canCopy ? "btn-sec" : "btn-pri", "arrow-right", "사진 파일로 저장하기")
      + (canShare ? btn("bShare", "btn-sec", "chat-circle-text", "다른 앱으로 공유하기") : ""));
  if (kk) { $("#bActs").querySelectorAll(".btn-pri").forEach(x => { x.classList.remove("btn-pri"); x.classList.add("btn-sec"); });
    $("#bKakao").onclick = async () => { const ok = await kakaoShareImage(file, `${alias() || "어르신"}님의 연습 성적표`, "꿈결 안심 마을에서 연습했어요! 응원 한마디 부탁해요 😊");
      if (ok.ok) { Sfx.ok(); help("카카오톡 창이 열렸어요", ["보낼 가족(또는 가족 단톡방)을 골라요", "<b>보내기</b>를 눌러요", "PC에서는 카카오 계정 로그인 창이 먼저 뜰 수 있어요", "창이 뜨지 않으면 브라우저의 <b>팝업 차단</b>을 풀어 주세요"]); }
      else { Sfx.no(); $("#bHelp").innerHTML = kakaoFixHtml(ok); toast("카카오톡 바로 보내기가 안 돼요. 아래 다른 방법으로 보내 주세요", "warning", 3600); } }; }
  $("#bShare") && ($("#bShare").onclick = share); $("#bCopy") && ($("#bCopy").onclick = copy); $("#bSave").onclick = save; $("#bHome").onclick = home;
  say("성적표가 만들어졌어요. 카톡이나 문자로 가족에게 보내 보세요.");
}


/* ================================================================ 진짜 상황 SOS
   연습이 아니라 '방금 당한 것 같아요'인 순간. 피해금은 시간이 지날수록 빠져나가므로
   읽을거리가 아닌 '누를 것' 위주로, 상황별 순서·전화 버튼·했어요 체크·경과 시간을 보여 준다.
   출처: 금융감독원·경찰청 피해 대응 안내(KB Think 2026.4, 토스뱅크 경찰청 매뉴얼, 메리츠화재 게시). */
const SOS_FLOWS = {
  money: { t: "돈을 보냈어요", icon: "wallet", tile: "red", steps: [
    ["112에 전화해 피해 신고·지급정지 요청", "경찰이 금융회사와 연결해 줘요. 시간이 곧 돈이에요.", "112"],
    ["돈을 보낸 은행 고객센터에도 지급정지 요청", "통장·카드 뒷면이나 은행 앱에 있는 대표번호로 걸어요(24시간 사고 접수).", null],
    ["금융감독원 1332에서 피해구제 상담", "지급정지·피해금 환급 절차를 안내받아요.", "1332"],
    ["경찰서에서 '사건사고 사실확인원' 받아 은행에 내기", "피해구제 신청에 필요한 서류예요. 은행이 안내하는 기한을 꼭 물어보세요.", null]] },
  app: { t: "앱을 깔았어요 · 화면을 보여 줬어요", icon: "device-mobile", tile: "violet", steps: [
    ["휴대폰을 비행기 모드로 바꾸기", "화면 위를 아래로 내려 비행기 모양을 눌러요. 사기범의 원격 조종을 끊어요.", null],
    ["다른 사람 전화로 112에 신고", "내 휴대폰은 조종당하고 있을 수 있어요. 가족·이웃 전화를 빌려요.", "112"],
    ["깔았던 앱 지우기 · 은행 비밀번호 바꾸기", "모르는 앱을 지우고, 다른 기기에서 은행·카드 비밀번호를 바꿔요.", null],
    ["가까운 휴대폰 대리점에서 점검 받기", "필요하면 초기화를 도와줘요. 118에 상담해도 돼요.", "118"]] },
  info: { t: "개인정보·비밀번호를 알려줬어요", icon: "identification-card", tile: "gold", steps: [
    ["은행 고객센터에 알려 계좌 정지·비밀번호 변경", "알려 준 정보로 돈이 빠져나가기 전에 막아요.", null],
    ["금감원 '개인정보 노출자 사고예방시스템'에 등록", "등록하면 내 이름으로 새 계좌·대출을 만들 때 금융회사가 더 꼼꼼히 확인해요.", "1332"],
    ["계좌정보통합관리서비스에서 내 계좌 확인", "모르는 계좌·대출이 생겼는지 봐요. 일괄지급정지도 할 수 있어요.", null],
    ["엠세이퍼에서 내 이름 휴대폰 개통 확인", "몰래 개통된 휴대폰이 있는지 보고, 새 개통을 막아요.", null]] },
  doubt: { t: "아직 아무것도 안 했어요 (의심만)", icon: "shield-check", tile: "mint", steps: [
    ["지금 통화·문자를 끊고 답하지 않기", "잘하셨어요. 더 이상 대화하지 않으면 돼요.", null],
    ["알고 있는 번호로 직접 확인", "가족이면 원래 번호로, 기관이면 누리집 대표번호로 다시 걸어요.", null],
    ["의심 번호·문자는 1394 또는 118에 문의", "1394는 경찰청 피싱 상담, 118은 문자·링크 상담이에요.", "1394"]] },
};
function sosButton() {
  if ($("#sosFab")) return;
  const b = document.createElement("button"); b.id = "sosFab"; b.className = "sosfab"; b.setAttribute("aria-label", "진짜로 사기 당한 것 같을 때 도움 받기");
  b.innerHTML = `${ic("siren", "fill")}<span>혹시 당했어요?</span>`; b.onclick = () => sos(); document.body.appendChild(b);
}
function sos(kind) {
  view("지금 바로 도와드릴게요"); document.body.classList.add("in-sos");
  CLEAN.push(() => document.body.classList.remove("in-sos"));
  if (!kind) {
    app.innerHTML = `<div class="sos-hero">${ic("siren", "fill")}<div><h2>천천히 숨 쉬세요.<br>지금 하면 막을 수 있어요.</h2><p>이건 연습이 아니라 <b>실제 상황</b> 도움이에요</p></div></div>
      <p class="sos-q">무슨 일이 있었나요?</p>
      ${Object.entries(SOS_FLOWS).map(([k, f]) => `<button class="scn sos-pick" data-k="${k}"><div class="tile ${f.tile}">${ic(f.icon, "fill")}</div><span><b>${f.t}</b></span><span class="chev">${ic("caret-right", "bold")}</span></button>`).join("")}
      <a class="sos-112" href="tel:112">${ic("phone-call", "fill")} 잘 모르겠으면 지금 112</a>
      <button class="btn btn-sec" id="sosBack">${ic("house", "fill")} 괜찮아요, 돌아갈래요</button>
      <div class="sos-calm">${SCENE("family")}<p>혼자 해결하지 않아도 돼요. 가족이나 경찰에 바로 알리면 함께 막을 수 있어요.</p></div>`;
    app.querySelectorAll(".sos-pick").forEach(b => b.onclick = () => sos(b.dataset.k));
    $("#sosBack").onclick = home; say("천천히 숨 쉬세요. 무슨 일이 있었는지 골라 주세요. 잘 모르겠으면 112에 전화하세요."); return;
  }
  const f = SOS_FLOWS[kind], t0 = Date.now(), done = new Set();
  const draw = () => {
    const left = f.steps.length - done.size;
    $("#sosList").innerHTML = f.steps.map(([h, d, num], i) => `<div class="sos-step ${done.has(i) ? "ok" : ""}">
      <span class="no">${done.has(i) ? ic("check-circle", "fill") : i + 1}</span><div class="bd"><b>${h}</b><p>${d}</p>
      <div class="acts">${num ? `<a class="sos-call" href="tel:${num}">${ic("phone-call", "fill")} ${num} 전화</a>` : ""}<button class="sos-done" data-i="${i}" aria-pressed="${done.has(i)}">${done.has(i) ? "했어요 ✓" : "했어요"}</button></div></div></div>`).join("");
    $("#sosLeft").textContent = left ? `남은 일 ${left}개` : "모두 하셨어요. 정말 잘하셨어요!";
    $("#sosList").querySelectorAll(".sos-done").forEach(b => b.onclick = () => { const i = +b.dataset.i; done.has(i) ? done.delete(i) : (done.add(i), Sfx.ok()); draw(); });
  };
  app.innerHTML = `<div class="sos-top"><div class="tile ${f.tile} sm">${ic(f.icon, "fill")}</div><div><b>${f.t}</b><span id="sosLeft"></span></div><span class="sos-clock" id="sosClock">0:00</span></div>
    <div id="sosList"></div>
    <a class="btn btn-sec" id="sosFam" href="sms:?&body=${encodeURIComponent("나 사기 전화(문자)를 받은 것 같아. 지금 전화 좀 줄래?")}">${ic("chat-circle-text", "fill")} 가족에게 '전화 좀 줘' 문자 쓰기</a>
    <button class="btn btn-sec" id="sosCopy">${ic("chat-circle-text", "fill")} 문자 내용 복사하기 (PC·카톡용)</button>
    <p class="src">문자 창만 열려요. 받는 사람은 직접 고르고 보내세요. · 출처: 금융감독원·경찰청 피해 대응 안내(KB Think·토스뱅크·메리츠화재 게시 자료) · 번호와 절차는 바뀔 수 있어요</p>
    <button class="btn btn-sec" id="sosOther">${ic("arrow-left", "fill")} 다른 상황 고르기</button>`;
  draw();
  const tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), el = $("#sosClock"); if (el) el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }, 1000);
  CLEAN.push(() => clearInterval(tick));
  $("#sosOther").onclick = () => sos();
  if (!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) $("#sosFam").style.display = "none";
  $("#sosCopy").onclick = async () => { const msg = "나 사기 전화(문자)를 받은 것 같아. 지금 전화 좀 줄래?";
    try { await navigator.clipboard.writeText(msg); toast("복사했어요. 카톡 대화창에 Ctrl+V(휴대폰은 길게 눌러 붙여넣기) 하세요.", "check-circle", 4200); }
    catch (e) { prompt("아래 글을 복사해서 보내세요", msg); } };
  say(f.t + ". 첫 번째, " + f.steps[0][0] + ". " + f.steps[0][1]);
}
setTimeout(sosButton, 0);


/* ================================================================ 배움 교실 (주민센터 교육을 대신할 수 있는 커리큘럼)
   과정 → 레슨(단계 카드 · 기종별 안내 · 안전 수칙 · 퀴즈 · 출처) → 직접 연습 연결 → 과정 수료증. */
let LEARN = null;
const learnState = () => store.get("learn", { done: {} });
async function learnData() { if (!LEARN) LEARN = await fetch("/api/learn").then(r => r.json()); return LEARN; }
function learnPct() { const d = Object.keys(learnState().done).length; return Math.round(d / 32 * 100); }
async function classroom() {
  view("배움 교실"); const D = await learnData(), st = learnState();
  const tot = Object.keys(D.lessons).length, dn = Object.keys(st.done).filter(k => D.lessons[k]).length;
  app.innerHTML = `<div class="hero2">${mascot("smile", 72)}<div><h2>배움 교실</h2><p>복지관 수업처럼 차근차근. 한 강의 3~6분, 틀려도 괜찮아요</p></div></div>${SCENE("classroom")}
    <div class="lprog"><b>${dn} / ${tot}강</b><span class="bar"><i style="width:${Math.round(dn / tot * 100)}%"></i></span></div>
    ${D.courses.map(c => { const d = c.lessons.filter(l => st.done[l]).length, all = d === c.lessons.length;
      return `<button class="scn" data-c="${c.id}"><div class="tile ${c.tile}">${ic(c.icon, "fill")}</div><span><b>${esc(c.title)}${all ? `<span class="new" style="background:#16A86B">수료</span>` : ""}</b><small>${esc(c.desc)}</small><span class="bar sm"><i style="width:${Math.round(d / c.lessons.length * 100)}%"></i></span><small>${d} / ${c.lessons.length}강</small></span></button>`; }).join("")}
    <div class="lesson">${ic("lightbulb", "fill")} 모든 강의는 공식 기관(금융위원회·금감원·경찰청·KISA·질병관리청·기상청 등) 자료를 근거로 만들었고, 강의마다 출처와 확인 날짜를 적었어요. 휴대폰 기종마다 메뉴 이름은 조금 다를 수 있어요.<br><span class="src">자료 기준일 ${esc(D.version)} · 다음 점검 ${esc(D.review_by)}</span></div>
    <button class="btn btn-sec" id="lHome">${ic("house", "fill")} 마을로 돌아가기</button>`;
  app.querySelectorAll("[data-c]").forEach(b => b.onclick = () => course(b.dataset.c));
  $("#lHome").onclick = home;
  say("배움 교실이에요. 배우고 싶은 과정을 골라 주세요.");
}
async function course(cid) {
  const D = await learnData(), c = D.courses.find(x => x.id === cid), st = learnState();
  view(c.title);
  const all = c.lessons.every(l => st.done[l]);
  app.innerHTML = `<div class="hero2"><div class="tile ${c.tile}" style="width:72px;height:72px">${ic(c.icon, "fill")}</div><div><h2>${esc(c.title)}</h2><p>${esc(c.desc)}</p></div></div>
    ${c.lessons.map((id, i) => { const L = D.lessons[id], d = st.done[id];
      return `<button class="lrow ${d ? "ok" : ""}" data-l="${id}"><span class="no">${d ? ic("check-circle", "fill") : i + 1}</span><span class="tx"><b>${esc(L.title)}</b><small>${esc(L.goal)} · ${L.minutes}분</small></span><span class="chev">${ic("caret-right", "bold")}</span></button>`; }).join("")}
    ${all ? `<button class="btn btn-pri" id="cert">${ic("trophy", "fill")} 수료증 받기</button>` : `<p class="pp-note" style="text-align:center">모든 강의를 마치면 수료증을 드려요</p>`}
    <button class="btn btn-sec" id="cBack">${ic("arrow-left", "fill")} 배움 교실</button>`;
  app.querySelectorAll("[data-l]").forEach(b => b.onclick = () => lessonView(cid, b.dataset.l));
  $("#cBack").onclick = classroom; if (all) $("#cert").onclick = () => certificate(c);
  say(`${c.title} 과정이에요. 첫 강의부터 차근차근 해 봐요.`);
}
function practiceGo(p) {
  if (!p) return;
  const [k, arg] = p.split(":");
  if (k === "kiosk") return kiosk(false); if (k === "taxi") return taxi(); if (k === "sos") return sos();
  if (k === "bank") return bank(); if (k === "hospital") return hospital(); if (k === "guard") return guard();
  if (k === "ask") return ask(arg); if (k === "smish") return smishQuiz();
  if (k === "scam") { view("사기 전화 막기"); return startScam(arg); }
}
async function lessonView(cid, id, step = 0) {
  const D = await learnData(), L = D.lessons[id]; view(L.title);
  const dev = store.get("device", null);
  const n = L.steps.length;
  if (step < n) {
    const s = L.steps[step];
    const devTxt = dev === "iphone" ? (s.iphone || s.d) : dev === "galaxy" ? (s.galaxy || s.d) : s.d;
    const both = !dev && (s.galaxy || s.iphone);
    app.innerHTML = `<div class="prog"><span>${step + 1} / ${n}</span><span class="bar"><i style="width:${Math.round(step / n * 100)}%"></i></span></div>
      <div class="lcard pop"><span class="lno">${step + 1}</span><h2>${esc(s.t)}</h2>
        ${devTxt ? `<p>${esc(devTxt)}</p>` : ""}
        ${both ? `${s.galaxy ? `<div class="devline"><b>갤럭시</b> ${esc(s.galaxy)}</div>` : ""}${s.iphone ? `<div class="devline"><b>아이폰</b> ${esc(s.iphone)}</div>` : ""}` : ""}
      </div>
      ${(s.galaxy || s.iphone) ? `<div class="seg" role="group" aria-label="내 휴대폰">${[["galaxy", "갤럭시"], ["iphone", "아이폰"], [null, "둘 다 보기"]].map(([v, t]) => `<button data-dev='${JSON.stringify(v)}' aria-pressed="${dev === v}">${t}</button>`).join("")}</div>` : ""}
      ${L.note && step === 0 ? `<p class="src">${esc(L.note)}</p>` : ""}
      <div class="ob-two"><button class="btn btn-sec" id="lPrev">${ic("arrow-left", "bold")} ${step ? "이전" : "목록"}</button><button class="btn btn-pri" id="lNext">다음 ${ic("arrow-right", "bold")}</button></div>`;
    app.querySelectorAll("[data-dev]").forEach(b => b.onclick = () => { store.set("device", JSON.parse(b.dataset.dev)); syncFacts(); lessonView(cid, id, step); });
    $("#lPrev").onclick = () => step ? lessonView(cid, id, step - 1) : course(cid);
    $("#lNext").onclick = () => { Sfx.tap(); lessonView(cid, id, step + 1); };
    say(`${step + 1}번. ${s.t}. ${devTxt || [s.galaxy && "갤럭시는 " + s.galaxy, s.iphone && "아이폰은 " + s.iphone].filter(Boolean).join(" ")}`);
    return;
  }
  // 안전 수칙 + 직접 해보기 + 퀴즈
  const qi = step - n;
  if (qi === 0) {
    app.innerHTML = `<div class="lcard pop safe"><h2>${ic("shield-check", "fill")} 꼭 기억해요</h2><ul class="in-rules light">${L.safety.map(x => `<li>${ic("check-circle", "fill")}<span>${esc(x)}</span></li>`).join("") || "<li><span>오늘 배운 순서를 천천히 다시 해 보세요.</span></li>"}</ul></div>
      ${L.practice ? `<button class="btn btn-gold" id="lPrac">${ic("hand-pointing", "fill")} 직접 해 보기</button>` : ""}
      <button class="btn btn-pri" id="lNext">${L.quiz.length ? "확인 퀴즈 풀기" : "강의 마치기"} ${ic("arrow-right", "bold")}</button>
      <p class="src">출처: ${esc(L.source)} · 확인 ${esc(L.date)}</p>`;
    if (L.practice) $("#lPrac").onclick = () => practiceGo(L.practice);
    $("#lNext").onclick = () => lessonView(cid, id, step + 1);
    say("꼭 기억해요. " + L.safety.join(" "));
    return;
  }
  const k = qi - 1;
  if (k < L.quiz.length) {
    const q = L.quiz[k];
    app.innerHTML = `<div class="prog"><span>퀴즈 ${k + 1} / ${L.quiz.length}</span></div><div class="lcard pop"><h2>${esc(q.q)}</h2></div>
      <div id="qo">${q.o.map((o, i) => `<button class="ch qopt" data-i="${i}">${esc(o)}</button>`).join("")}</div><div id="qf"></div>`;
    app.querySelectorAll(".qopt").forEach(b => b.onclick = () => {
      const ok = +b.dataset.i === q.a; ok ? Sfx.ok() : Sfx.no();
      app.querySelectorAll(".qopt").forEach(x => { x.disabled = true; if (+x.dataset.i === q.a) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      $("#qf").innerHTML = `<div class="fb ${ok ? "safe" : "risky"} pop">${ic(ok ? "check-circle" : "lightbulb", "fill")}<span><b>${ok ? "맞아요!" : "괜찮아요, 정답은 초록색이에요."}</b> ${esc(q.why)}</span></div><button class="btn btn-pri" id="qn">다음 ${ic("arrow-right", "bold")}</button>`;
      say((ok ? "맞아요! " : "괜찮아요. ") + q.why); $("#qn").onclick = () => lessonView(cid, id, step + 1);
    });
    say(q.q + " " + q.o.map((o, i) => `${i + 1}번, ${o}`).join(". "));
    return;
  }
  // 완료
  const st = learnState(), first = !st.done[id];
  if (first) { st.done[id] = new Date().toISOString().slice(0, 10); store.set("learn", st); addStar(1); } markDaily("learn");
  const c = D.courses.find(x => x.id === cid), idx = c.lessons.indexOf(id), nx = c.lessons[idx + 1];
  app.innerHTML = `<div class="result pop">${mascot("wow", 96)}<h3>${esc(L.title)} 완료!</h3><p style="margin:0;color:var(--sub)">${first ? "별 1개를 받았어요 ⭐" : "복습까지 하셨네요. 최고예요!"}</p></div>
    ${nx ? `<button class="btn btn-pri" id="lNx">${ic("arrow-right", "bold")} 다음 강의: ${esc(D.lessons[nx].title)}</button>` : `<button class="btn btn-pri" id="lNx">${ic("trophy", "fill")} 과정 화면으로</button>`}
    <button class="btn btn-sec" id="lCo">${ic("list-bullets", "fill")} 강의 목록</button>`;
  Sfx.win(); if (first) confetti(); say(`${L.title} 완료! 잘하셨어요.`);
  $("#lNx").onclick = () => nx ? lessonView(cid, nx) : course(cid); $("#lCo").onclick = () => course(cid);
}
async function certificate(c) {
  const W = 1350, H = 1000, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d");
  try { await document.fonts.ready; } catch (e) {}
  x.fillStyle = "#FFFBF5"; x.fillRect(0, 0, W, H); x.strokeStyle = "#E8B04A"; x.lineWidth = 14; x.strokeRect(40, 40, W - 80, H - 80); x.lineWidth = 3; x.strokeRect(64, 64, W - 128, H - 128);
  const m = await svgImg(mascot("wow", 180)); if (m) x.drawImage(m, W / 2 - 90, 100, 180, 180);
  const F = (w, z) => `${w} ${z}px "Pretendard Variable", sans-serif`; x.textAlign = "center"; x.fillStyle = "#1B1D3A";
  x.font = F(900, 84); x.fillText("수 료 증", W / 2, 370);
  x.font = F(800, 56); x.fillText(`${store.get("alias", "") || "어르신"}님`, W / 2, 480);
  x.font = F(500, 38); x.fillStyle = "#3A3F55"; x.fillText(`꿈결 안심 마을 배움 교실 「${c.title}」 과정의`, W / 2, 570);
  x.fillText(`모든 강의(${c.lessons.length}강)와 확인 퀴즈를 마쳤기에 이 증서를 드립니다.`, W / 2, 625);
  const d = new Date(); x.font = F(600, 36); x.fillText(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, W / 2, 740);
  x.font = F(800, 40); x.fillStyle = "#C2410C"; x.fillText("꿈결 안심 마을 · 안심이", W / 2, 810);
  x.font = F(500, 24); x.fillStyle = "#9A9DB2"; x.fillText("연습용 앱의 학습 기록이며 공식 자격증이 아닙니다", W / 2, 890);
  view("수료증");
  app.innerHTML = `<div class="bragwrap"><img class="bragimg" src="${cv.toDataURL("image/png")}" alt="${esc(c.title)} 수료증"></div>
    <button class="btn btn-pri" id="cSave">${ic("arrow-right", "fill")} 사진으로 저장하기</button><button class="btn btn-sec" id="cBack">${ic("arrow-left", "fill")} 과정으로</button>`;
  Sfx.win(); confetti(); say(`${c.title} 과정을 모두 마치셨어요. 축하드려요!`);
  $("#cSave").onclick = () => cv.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `수료증_${c.title}.png`; document.body.appendChild(a); a.click(); a.remove(); toast("저장했어요. 가족에게 자랑해 보세요!", "check-circle"); });
  $("#cBack").onclick = () => course(c.id);
}
/* 사기 문자에서 '수상한 부분'(링크·돈·인증번호·앱 설치·급하게 등)만 빨간 형광으로 남기고 나머지는 흐리게 */
const FLAG_RE = /(https?:\/\/\S+|[\w.-]+\.(?:com|kr|net|ly|me|xyz|top|cc)\S*|인증번호|비밀번호|상품권|결제|송금|이체|입금|계좌|카드\s?사진|신분증|앱\s?설치|설치|링크|클릭|급하게|급히|지금\s?바로|오늘\s?중|미납|환급|정지|연체|대출|택배|주소\s?확인|당첨|원금\s?보장|수익|오픈채팅|공부방|투자|깔아|\d+만\s?원|도와주)/g;
function flagWords(t) { return esc(t).replace(FLAG_RE, w => `<mark class="flag">${w}</mark>`); }
async function smishQuiz() {
  const D = await learnData(); view("진짜? 가짜? 문자");
  const pool = [...D.smish].sort(() => Math.random() - .5).slice(0, 10); let i = 0, score = 0;
  const show = () => {
    if (i >= pool.length) {
      const great = score >= 8; addStar(great ? 2 : 1); markDaily("practice");
      app.innerHTML = `<div class="result pop">${mascot(great ? "wow" : "smile", 96)}<h3>${pool.length}개 중 ${score}개 맞혔어요!</h3><p style="margin:0;color:var(--sub)">${great ? "사기 문자 박사님이에요!" : "다시 하면 더 잘하실 거예요."} 별 ${great ? 2 : 1}개 ⭐</p></div>
        <div class="lesson">${ic("lightbulb", "fill")} <b>한 줄 정리</b> 링크·돈·인증번호·앱 설치를 요구하면 일단 의심! 공식 앱이나 내가 아는 번호로 확인해요.</div>
        <div class="askfam"><b>${ic("heart", "fill")} 진짜로 이상한 문자가 오면</b>
          <ol><li>링크는 누르지 않아요</li><li>화면을 캡처해서 가족에게 <b>"이거 진짜야?"</b> 물어봐요</li><li>돈을 보냈다면 바로 <b>112</b></li></ol>
          <button class="btn btn-sec" id="sFam">${ic("chat-circle-text", "fill")} 가족에게 보낼 말 복사하기</button></div>
        <button class="btn btn-pri" id="sAgain">${ic("trophy", "fill")} 다시 하기</button><button class="btn btn-sec" id="sHome">${ic("house", "fill")} 마을로</button>`;
      $("#sAgain").onclick = smishQuiz; $("#sHome").onclick = home;
      $("#sFam").onclick = async () => { const msg = "이 문자 진짜인지 같이 봐 줄래? 링크는 안 눌렀어. (캡처 사진 보낼게)";
        try { await navigator.clipboard.writeText(msg); toast("복사했어요. 카톡 가족 방에 붙여 넣고 캡처 사진을 같이 보내세요", "check-circle", 3600); }
        catch { toast(`이렇게 보내세요: "${msg}"`, "chat-circle-text", 5000); } }; Sfx.win(); if (great) confetti(); return;
    }
    const m = pool[i];
    app.innerHTML = `<div class="prog"><span>${i + 1} / ${pool.length}</span><span class="bar"><i style="width:${i * 10}%"></i></span></div>
      <div class="phone short"><div class="pscreen"><div class="pstatus"><span>9:41</span><span class="isl"></span><span>${ic("device-mobile", "fill")}</span></div>
      <div class="smshead"><div class="av">${ic("user-circle", "fill")}</div><b>${esc(m.from)}</b></div>
      <div class="sms"><time>오늘</time><div class="bubble">${esc(m.text)}</div></div></div></div>
      <div class="ob-two" style="margin-top:14px"><button class="btn btn-sec sq" data-f="1" style="border-color:#E5372A;color:#C21F38">${ic("warning", "fill")} 사기 같아요</button><button class="btn btn-sec sq" data-f="0">${ic("check-circle", "fill")} 괜찮아 보여요</button></div><div id="sf"></div>`;
    app.querySelectorAll(".sq").forEach(b => b.onclick = () => {
      const ok = (b.dataset.f === "1") === m.fake; if (ok) score++; ok ? Sfx.ok() : Sfx.no();
      app.querySelectorAll(".sq").forEach(x => x.disabled = true);
      const bub = app.querySelector(".sms .bubble"); if (bub && m.fake) { bub.innerHTML = flagWords(m.text); bub.classList.add("flagged"); }
      $("#sf").innerHTML = `<div class="fb ${ok ? "safe" : "risky"} pop">${ic(ok ? "check-circle" : "lightbulb", "fill")}<span><b>${m.fake ? "사기 문자예요." : "괜찮은 문자예요."}</b> ${esc(m.why)}</span></div><button class="btn btn-pri" id="sn">다음 ${ic("arrow-right", "bold")}</button>`;
      say((m.fake ? "사기 문자예요. " : "괜찮은 문자예요. ") + m.why); $("#sn").onclick = () => { i++; show(); };
    });
    say(`${m.from}에게서 온 문자예요. ${m.text.replace(/http\S+/g, "링크")}`);
  };
  show();
}

/* ================================================================ 오늘의 건강·안전 (절기·날씨·미세먼지·접종 기간 자동 반영) */
const CITIES = { "서울": [37.5665, 126.978], "부산": [35.1796, 129.0756], "대구": [35.8714, 128.6014], "인천": [37.4563, 126.7052], "광주": [35.1595, 126.8526], "대전": [36.3504, 127.3845], "울산": [35.5384, 129.3114], "세종": [36.48, 127.289], "수원": [37.2636, 127.0286], "춘천": [37.8813, 127.7298], "강릉": [37.7519, 128.8761], "청주": [36.6424, 127.489], "전주": [35.8242, 127.148], "포항": [36.019, 129.3435], "창원": [35.2281, 128.6811], "제주": [33.4996, 126.5312] };
let HEALTH_TODAY = null, WX = null;
async function healthData() { if (!HEALTH_TODAY) HEALTH_TODAY = await fetch("/api/health/today").then(r => r.json()); return HEALTH_TODAY; }
const GEO = "__geo";
function nearestCity(lat, lon) { return Object.entries(CITIES).sort((a, b) => Math.hypot(a[1][0] - lat, a[1][1] - lon) - Math.hypot(b[1][0] - lat, b[1][1] - lon))[0][0]; }
function placeLabel(city) { if (city !== GEO) return city; const g = store.get("geo", null); return g ? `내 위치(${nearestCity(g.lat, g.lon)} 근처)` : "내 위치"; }
function locateMe() {
  return new Promise(res => {
    if (!navigator.geolocation) return res(false);
    navigator.geolocation.getCurrentPosition(pos => { store.set("geo", { lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3), t: Date.now() }); store.set("city", GEO); res(true); },
      () => res(false), { enableHighAccuracy: false, timeout: 10000, maximumAge: 30 * 60e3 });
  });
}
async function weather(city) {
  const g = store.get("geo", null), c = city === GEO ? (g && [g.lat, g.lon]) : CITIES[city]; if (!c) return null;
  const key = "wx_" + (city === GEO ? `${c[0]},${c[1]}` : city), cached = store.get(key, null);
  if (cached && Date.now() - cached.t < 30 * 60e3) return cached.v;
  const to = ms => { const a = new AbortController(); setTimeout(() => a.abort(), ms); return a.signal; };
  try {
    const [f, a] = await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c[0]}&longitude=${c[1]}&current=temperature_2m,apparent_temperature,weather_code&daily=apparent_temperature_max,temperature_2m_min,temperature_2m_max&timezone=Asia%2FSeoul&forecast_days=1`, { signal: to(6000) }).then(r => r.json()),
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${c[0]}&longitude=${c[1]}&current=pm10,pm2_5&timezone=Asia%2FSeoul`, { signal: to(6000) }).then(r => r.json()).catch(() => null)]);
    const v = { temp: f.current.temperature_2m, feel: f.current.apparent_temperature, code: f.current.weather_code, feelMax: f.daily.apparent_temperature_max[0], min: f.daily.temperature_2m_min[0], max: f.daily.temperature_2m_max[0], pm10: a?.current?.pm10 ?? null, pm25: a?.current?.pm2_5 ?? null };
    store.set(key, { t: Date.now(), v }); return v;
  } catch (e) { return null; }
}
function wxAlerts(v, R) {
  if (!v) return [];
  const out = [], pick = (arr, val, cmp) => arr.find(([th]) => cmp(val, th));
  const h = pick(R.heat, v.feelMax, (x, t) => x >= t); if (h) out.push(["fire", "red", h[1], h[2]]);
  const c = pick(R.cold, v.min, (x, t) => x <= t); if (c) out.push(["snowflake", "sky", c[1], c[2]]);
  const p1 = v.pm10 != null && pick(R.pm10, v.pm10, (x, t) => x >= t); if (p1) out.push(["warning", "gold", p1[1], p1[2]]);
  const p2 = v.pm25 != null && pick(R.pm25, v.pm25, (x, t) => x >= t); if (p2) out.push(["warning", "gold", p2[1], p2[2]]);
  return out;
}
const WX_ICON = c => c === 0 ? "☀️" : c <= 3 ? "⛅" : c <= 48 ? "🌫️" : c <= 67 ? "🌧️" : c <= 77 ? "❄️" : c <= 82 ? "🌦️" : "⛈️";
async function todayCard(el) {
  if (!el) return;
  try {
    const H = await healthData(); let city = store.get("city", "");
    const g = store.get("geo", null);
    if (city === GEO && g && Date.now() - g.t > 6 * 3600e3 && navigator.permissions) {
      try { const ps = await navigator.permissions.query({ name: "geolocation" }); if (ps.state === "granted") await locateMe(); } catch (e) {} }
    const v = city ? await weather(city) : null, al = wxAlerts(v, H.weather_rules);
    if (!document.body.contains(el)) return;
    const top = al[0] ? `<span class="tc-al ${al[0][1]}">${esc(al[0][2])}</span>` : "";
    el.innerHTML = `<button class="todaycard" id="tcBtn"><span class="tc-l"><small>${esc(H.date.slice(5).replace("-", "월 "))}일 · 절기 <b>${esc(H.term?.name || "")}</b>(${esc(H.term?.meaning || "")})</small>
      <b>${v ? `${WX_ICON(v.code)} ${placeLabel(city)} ${Math.round(v.temp)}℃ · 체감 ${Math.round(v.feel)}℃` : "오늘의 건강·안전 · 눌러서 내 위치 날씨 보기"}</b>
      <span>${top}${esc(al[0] ? al[0][3] : (H.tips[0] ? H.tips[0][0] + " — " + H.tips[0][1] : ""))}</span>
      ${H.vaccines.length ? `<span class="tc-vax">💉 ${esc(H.vaccines[0].name)} ~${esc(H.vaccines[0].to.slice(5).replace("-", "/"))}</span>` : ""}</span><span class="chev">${ic("caret-right", "bold")}</span></button>`;
    $("#tcBtn").onclick = health;
  } catch (e) { el.innerHTML = ""; }
}
async function health() {
  view("오늘의 건강·안전"); const H = await healthData(); const city = store.get("city", "");
  app.innerHTML = `<div class="hero2">${mascot("smile", 72)}<div><h2>${esc(H.term?.name || "")} · ${esc(H.term?.meaning || "")}</h2><p>${H.term?.next ? `다음 절기 ${esc(H.term.next.name)}까지 ${H.term.next.days}일` : ""}</p></div></div>${SCENE("health")}
    <span class="lbl">내 위치 날씨·미세먼지</span>
    <button class="geobtn ${city === GEO ? "on" : ""}" id="geoBtn">${ic("navigation-arrow", "fill")} ${city === GEO ? esc(placeLabel(city)) + " · 다시 찾기" : "지금 내 위치로 알려 주세요"}</button>
    <p class="pp-note" style="margin-top:6px">위치는 날씨를 찾는 데만 쓰고 서버에 보내지 않아요. 위치를 허용하지 않으려면 아래에서 도시를 골라 주세요.</p>
    <div class="citygrid">${Object.keys(CITIES).map(c => `<button data-city="${c}" aria-pressed="${c === city}">${c}</button>`).join("")}</div>
    <div id="wxBox"><div class="v-loading" style="position:static;height:120px"><b>${city ? "날씨 불러오는 중…" : "사는 곳을 고르면 오늘 날씨에 맞춰 알려 드려요"}</b></div></div>
    ${H.vaccines.length ? `<h2 class="pp-h">💉 지금 맞을 수 있는 무료 접종</h2>${H.vaccines.map(v => `<div class="svc"><div class="tile sm mint">${ic("first-aid-kit", "fill")}</div><span><b>${esc(v.name)}</b> (${esc(v.who)}) ${esc(v.from)} ~ ${esc(v.to)}<br><small>${esc(v.detail)} · ${esc(v.source)}</small></span></div>`).join("")}<p class="src">주소지와 관계없이 가까운 위탁의료기관·보건소. 문의 질병관리청 1339</p>` : ""}
    <h2 class="pp-h">🍂 요즘 철 건강 수칙</h2>${H.tips.map(([t, d, s]) => `<div class="svc"><div class="tile sm gold">${ic("lightbulb", "fill")}</div><span><b>${esc(t)}</b> — ${esc(d)}<br><small>${esc(s)}</small></span></div>`).join("")}
    <button class="btn btn-sec" id="hLearn">${ic("trophy", "fill")} 건강·안전 강의 듣기</button>
    <p class="src">${esc(H.air_note)} · 기준: ${esc(H.weather_rules.sources)} · 자료 ${esc(H.data_version)}${H.stale ? " · ⚠ 점검 기한이 지났어요. 최신 공식 안내를 함께 확인하세요" : ""}</p>
    <button class="btn btn-sec" id="hHome">${ic("house", "fill")} 마을로 돌아가기</button>`;
  app.querySelectorAll("[data-city]").forEach(b => b.onclick = () => { store.set("city", b.dataset.city); health(); });
  $("#geoBtn").onclick = async () => { $("#geoBtn").textContent = "위치 찾는 중… (허용을 눌러 주세요)"; const ok = await locateMe();
    if (!ok) { toast("위치를 알 수 없었어요. 휴대폰 위치 기능이 켜져 있는지 확인하거나 도시를 골라 주세요.", "warning", 4500); } health(); };
  $("#hLearn").onclick = () => course("health"); $("#hHome").onclick = home;
  if (city) {
    const v = await weather(city), al = wxAlerts(v, H.weather_rules), box = $("#wxBox"); if (!box) return;
    box.innerHTML = v ? `<div class="wxcard"><span class="wx-big">${WX_ICON(v.code)} ${Math.round(v.temp)}℃</span><span>체감 ${Math.round(v.feel)}℃ · 최저 ${Math.round(v.min)}℃ / 최고 ${Math.round(v.max)}℃${v.pm10 != null ? ` · 미세먼지 ${Math.round(v.pm10)} · 초미세 ${Math.round(v.pm25)}㎍/㎥` : ""}</span></div>
      ${al.length ? al.map(([i, t, h, d]) => `<div class="fb risky">${ic(i, "fill")}<span><b>${esc(h)}</b> ${esc(d)}</span></div>`).join("") : `<div class="fb safe">${ic("check-circle", "fill")}<span>오늘은 날씨로 인한 특별한 주의는 없어요(예측값 기준).</span></div>`}`
      : `<div class="fb neutral">${ic("warning", "fill")}<span>지금은 날씨를 불러오지 못했어요. 인터넷 연결을 확인하거나 기상청 날씨누리를 확인하세요.</span></div>`;
    say(v ? `${placeLabel(city)} 지금 ${Math.round(v.temp)}도, 체감 ${Math.round(v.feel)}도예요. ${al.map(a => a[2] + ". " + a[3]).join(" ")}` : "날씨를 불러오지 못했어요.");
  } else say(`오늘은 절기 ${H.term?.name}이에요. '지금 내 위치로 알려 주세요'를 누르면 계신 곳 날씨에 맞춰 알려 드려요.`);
}

// 시작 (모든 정의가 끝난 뒤 실행)


/* ================================================================ 큰 타일 홈 · 말로 찾아가기
   메뉴가 늘어 길어진 목록 대신 한 화면에 큰 그림 버튼. 말로 "택시 연습" 하면 바로 이동. */
function homeTiles(show3d) {
  const d = k => Math.min(3, store.get("done_" + k, 0)), p = store.get("pet", {}), pk = p.kind;
  return [
    { id: "learn", title: "배움 교실", icon: "trophy", tile: "violet", badge: `${learnPct()}% 배웠어요`, go: classroom },
    { id: "kiosk", title: "키오스크 연습", icon: "coffee", tile: "coral", badge: d("kiosk") ? `${d("kiosk")}번 성공` : "처음이면 여기부터", go: () => kiosk() },
    { id: "taxi", title: "택시 부르기", icon: "taxi", tile: "gold", badge: d("taxi") ? `${d("taxi")}번 성공` : "", go: taxi },
    { id: "scam", title: "사기 전화 막기", icon: "phone-call", tile: "violet", badge: "AI 가상 통화", go: scam },
    { id: "tv", title: "안심이 TV", icon: "sparkle", tile: "red", badge: "1~2분 짧은 영상 7편", go: () => tv() },
    { id: "smish", title: "진짜? 가짜? 문자", icon: "envelope-simple", tile: "red", badge: "문자 퀴즈", go: smishQuiz },
    { id: "bank", title: "안심 송금 연습", icon: "wallet", tile: "violet", badge: d("bank") ? `${d("bank")}번 성공` : "용돈 보내기·가족 사칭", go: bank },
    { id: "hospital", title: "병원 키오스크", icon: "hospital", tile: "sky", badge: d("hospital") ? `${d("hospital")}번 성공` : "접수·수납·처방전", go: hospital },
    { id: "guard", title: "내 돈 지킴이", icon: "shield-check", tile: "mint", badge: `${GUARD.filter(g => store.get("guard", {})[g.id]).length}/${GUARD.length} 해 뒀어요`, go: () => guard() },
    { id: "pet", title: pk ? p.name : "반려동물 친구", art: pk ? `<span class="pcart mini">${dressed(p) ? "" : petImg(pk, "sit")}<span class="svgwrap">${petArt(pk, "happy", 64, p.wear || {})}</span></span>` : "", icon: "heart", tile: "gold", badge: pk ? "보고 싶대요!" : "15종 중 골라요", go: () => pet() },
    { id: "talk", title: "말벗 안심이", icon: "chat-circle-text", tile: "mint", badge: "심심할 때", go: companion },
    { id: "health", title: "건강·날씨", icon: "first-aid-kit", tile: "sky", badge: "오늘 맞춤", go: health },
    { id: "walk", title: "꿈결 산책 게임", icon: "person-simple-walk", tile: "gold", badge: store.get("walk_best", 0) ? `최고 별 ${store.get("walk_best", 0)}개` : "한 번 누르면 폴짝", go: () => walkGame() },
    { id: "move", title: "몸 풀기·걷기", icon: "heart", tile: "mint", badge: moveBadge(), go: () => move() },
    { id: "cook", title: "절기 요리 놀이", icon: "fork-knife", tile: "coral", badge: cookBadge(), go: () => cook() },
    { id: "brag", title: "가족에게 자랑", icon: "star", tile: "coral", badge: "성적표 보내기", go: brag },
    { id: "benefit", title: "어르신 혜택·정보", icon: "wallet", tile: "mint", badge: "연금·돌봄·일자리", go: () => publicInfo() },
    { id: "info", title: "안심 정보", icon: "shield-check", tile: "ink", badge: "신고 번호", go: info },
    { id: "apps", title: "내 휴대폰 앱", icon: "device-mobile", tile: "sky", badge: "앱 사용법", go: myApps },
    { id: "v3d", title: show3d ? "3D 마을 끄기" : "3D 마을 보기", icon: "cube", tile: "sky", badge: show3d ? "간단히 보기로" : "Marble 가상 마을", go: () => { store.set("use3d", !show3d); home(); } },
    { id: "set", title: "글자·소리 설정", icon: "gear-six", tile: "ink", badge: show3d ? "3D 마을 켜짐" : "", go: settings },
  ];
}
const NAV = [
  [/병원|접수|수납|처방전|진료/, "병원 키오스크 연습", () => hospital()],
  [/산책|게임|놀이|폴짝/, "꿈결 산책 게임", () => walkGame()],
  [/키오스크|주문|카페|햄버거/, "키오스크 연습", () => kiosk()], [/택시/, "택시 부르기 연습", () => taxi()],
  [/안심차단|지연이체|명의도용|대포폰|미리.*막|지킴이|입금계좌/, "내 돈 지킴이", () => guard()],
  [/이체.*(연습|배우|하는 ?법)|송금.*(연습|배우|하는 ?법)|용돈.*보내|은행 ?앱/, "안심 송금 연습", () => bank()],
  [/당했|돈.*보냈|송금했|앱.*깔았/, "혹시 당했어요? 도움", () => sos()],
  [/사기|피싱|보이스/, "사기 전화 막기", () => scam()], [/문자.*(퀴즈|가짜|진짜)|스미싱/, "진짜? 가짜? 문자", () => smishQuiz()],
  [/배움|교실|강의|공부|배우/, "배움 교실", () => classroom()], [/강아지|고양이|펫|반려|앵무|물고기|금붕어|거북|토끼|햄스터|복실/, "반려동물 친구", () => pet()],
  [/말벗|심심|이야기|외로/, "말벗 안심이", () => companion()], [/스트레칭|체조|운동|걷기|산책|만보/, "몸 풀기·걷기", () => move()], [/요리|팥죽|송편|음식|절기.*놀이/, "절기 요리 놀이", () => cook()],
  [/날씨|건강|절기|미세먼지|추워|더워|접종|독감/, "건강·날씨", () => health()],
  [/연금|혜택|일자리|요양|치매|바우처|돌봄|지원금|복지/, "어르신 혜택·정보", () => publicInfo()],
  [/영상|티비|tv|TV|보여줘|동영상/, "안심이 TV", () => tv()],
  [/자랑|성적표|수료증/, "가족에게 자랑하기", () => brag()], [/글자|소리|설정/, "설정", () => settings()], [/신고|번호|112|안심 정보/, "안심 정보", () => info()],
];
function voiceNav(text) {
  const t = text.replace(/\s+/g, " ").trim(), hit = NAV.find(([re]) => re.test(t));
  // 질문(어떻게·왜·뭐)이면 '물어보세요'로, 가고 싶은 곳이면 바로 이동
  if (hit && !/어떻게|왜|뭐예요|뭔가요|방법/.test(t)) { toast(`"${t}" → ${hit[1]}(으)로 갈게요`, "microphone", 2600); say(`${hit[1]}(으)로 갈게요.`); return setTimeout(hit[2], 600); }
  ask(t);
}


/* ================================================================ 오늘의 3가지 · 출석 도장판
   매일 '배우기 1 · 연습 1 · 반려동물 돌보기 1'을 하면 도장 쾅. 일주일 7개를 채우면 반려동물 선물. */
const DAILY = [["learn", "배우기", "trophy", "violet"], ["practice", "연습하기", "hand-pointing", "coral"], ["pet", "돌보기", "heart", "gold"]];
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function daily() {
  const t = ymd(), d = store.get("daily", { date: t, tasks: {}, stamps: [], gifts: [] });
  if (d.date !== t) { d.date = t; d.tasks = {}; store.set("daily", d); }
  d.stamps = d.stamps || []; d.gifts = d.gifts || []; return d;
}
function weekDays(base = new Date()) { const m = new Date(base); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return [...Array(7)].map((_, i) => { const x = new Date(m); x.setDate(m.getDate() + i); return ymd(x); }); }
function stampStreak() { const st = new Set(daily().stamps); let n = 0; const d = new Date(); if (!st.has(ymd(d))) d.setDate(d.getDate() - 1); while (st.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); } return n; }
function markDaily(k) {
  const d = daily(); if (d.tasks[k]) return; d.tasks[k] = true;
  const all = DAILY.every(([x]) => d.tasks[x]); let msg = `오늘의 3가지 중 '${DAILY.find(x => x[0] === k)[1]}' 완료!`;
  if (all && !d.stamps.includes(d.date)) {
    d.stamps.push(d.date); msg = "오늘의 3가지 모두 완료! 출석 도장 쾅! 🎉";
    const wk = weekDays(), wkKey = wk[0];
    if (wk.every(x => d.stamps.includes(x)) && !d.gifts.includes(wkKey)) {
      d.gifts.push(wkKey); addStar(3);
      const p = store.get("pet", null);
      if (p && p.kind) { const opts = Object.entries(OUTFITS).filter(([key, o]) => o.sp.includes(PETS[p.kind].sp) && !(p.closet || []).includes(key));
        if (opts.length) { const [key, o] = opts[Math.floor(Math.random() * opts.length)]; p.closet = [...(p.closet || []), key]; store.set("pet", p); msg = `일주일 도장판 완성! 별 3개와 ${p.name}의 새 옷 '${o.name}' 선물! 🎁`; }
        else msg = "일주일 도장판 완성! 별 3개 선물! 🎁"; }
      else msg = "일주일 도장판 완성! 별 3개 선물! 🎁";
    }
    setTimeout(() => { Sfx.win(); confetti(); }, 300);
  }
  store.set("daily", d); setTimeout(() => toast(msg, all ? "trophy" : "check-circle", 3600), 1200);
}
async function dailyGo(k, next) {
  if (k === "pet") return pet();
  if (k === "practice") { const order = [() => kiosk(), taxi, scam, smishQuiz]; return (daily().tasks.practice ? next.go : order[new Date().getDate() % order.length])(); }
  const D = await learnData(), st = learnState();
  for (const c of D.courses) { const l = c.lessons.find(x => !st.done[x]); if (l) return lessonView(c.id, l); }
  classroom();
}
function stampBoard(el) {
  if (!el) return; const d = daily(), wk = weekDays(), today = ymd(), names = ["월", "화", "수", "목", "금", "토", "일"];
  const cnt = wk.filter(x => d.stamps.includes(x)).length;
  el.innerHTML = `<div class="stampcard"><div class="sb-h"><b>이번 주 출석 도장판</b><span>${cnt} / 7 · 다 채우면 🎁 선물</span></div>
    <div class="stamps">${wk.map((x, i) => `<div class="stp ${d.stamps.includes(x) ? "on" : ""} ${x === today ? "today" : ""}"><span class="ink">${d.stamps.includes(x) ? "참<br>잘함" : ""}</span><small>${names[i]}</small></div>`).join("")}</div></div>`;
}

// v24 바로가기 주소(?go=…): 강사용 QR·앱 바로가기·문자 안내에서 원하는 연습으로 곧장 들어간다
const GO = {
  scam: () => scam(), tv: () => tv(), classroom: () => classroom(), smish: () => smishQuiz(), kiosk: () => kioskMode(), taxi: () => taxi(),
  bank: () => bank(), hospital: () => hospital(), guard: () => guard(), walk: () => walkGame(), pet: () => pet(), health: () => health(),
  benefit: () => publicInfo(), info: () => info(), sos: () => sos(), move: () => move(), cook: () => cook(), talk: () => companion(), apps: () => myApps(),
  brag: () => brag(),   // v26: 빠져 있어서 ?go=brag 가 홈으로 떨어졌음
};
function goRoute(g) {
  if (!g) return false;
  const i = g.indexOf(":"), k = i < 0 ? g : g.slice(0, i), a = i < 0 ? "" : g.slice(i + 1);
  if (k === "ask") {   // 직접 쓴 질문은 주소가 아니라 sessionStorage('ask_q')로 넘어온다(AC-PV). 주소의 ask:질문 은 정해진 예시·QR 바로가기용
    let q = a; if (!q) { try { q = sessionStorage.getItem("ask_q") || ""; sessionStorage.removeItem("ask_q"); } catch (e) {} }
    ask(q || undefined); return true; }
  if (k === "lesson" && a) { learnData().then(D => { const c = D.courses.find(c => c.lessons.includes(a)); c ? lessonView(c.id, a) : classroom(); }); return true; }
  if (k === "course" && a) { course(a); return true; }
  if (k === "ep" && a) { const i = EPISODES.findIndex(e => e.id === a); i >= 0 ? tvPlay(i) : tv(); return true; }
  if (GO[k]) { GO[k](); return true; }
  return false;
}
// v24 설치(PWA): 홈 화면에 아이콘 추가 + 연결이 약해도 열리게
let INSTALL = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); INSTALL = e; });
addEventListener("appinstalled", () => { INSTALL = null; store.set("installed", true); toast("홈 화면에 '꿈결 안심'이 생겼어요!", "check-circle"); });
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function installHint() {
  if (standalone()) return `<div class="vcheck ok">${ic("check-circle", "fill")} 홈 화면 앱으로 쓰고 계세요</div>`;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="inst"><b>${ic("device-mobile", "fill")} 휴대폰 홈 화면에 앱으로 추가</b>
    ${ios ? `<p>아래 <b>공유 버튼(□↑)</b> → <b>'홈 화면에 추가'</b>를 눌러 주세요.</p>` : `<button class="btn btn-gold" id="instBtn" onclick="window.__install&&window.__install()">${ic("download-simple", "fill")} 홈 화면에 추가하기</button><p>버튼이 안 되면 브라우저 메뉴(⋮) → '홈 화면에 추가'를 눌러 주세요.</p>`}</div>`;
}
window.__install = async () => { if (!INSTALL) { toast("브라우저 메뉴(⋮)에서 '홈 화면에 추가'를 눌러 주세요.", "info", 4200); return; } INSTALL.prompt(); try { await INSTALL.userChoice; } catch (e) {} INSTALL = null; };
if ("serviceWorker" in navigator && location.protocol !== "file:" && !new URLSearchParams(location.search).has("nosw")) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
addEventListener("offline", () => toast("인터넷이 끊겼어요. 저장된 연습은 계속할 수 있어요.", "wifi-slash", 4200));
addEventListener("online", () => toast("인터넷이 다시 연결됐어요.", "wifi-high"));

// 시작: 모듈의 모든 정의가 끝난 뒤 실행되도록 다음 틱에서 호출(뒤에 코드를 덧붙여도 안전)
setTimeout(() => { const q = new URLSearchParams(location.search), g = q.get("go");
  if (g) { store.set("onboarded", true); if (goRoute(g)) return; }
  store.get("onboarded", false) || q.has("drill") ? home() : onboard(); }, 0);


/* ================================================================ 카카오톡 공유 (카카오 JavaScript SDK)
   키(KAKAO_JS_KEY)가 설정돼 있으면 PC·휴대폰 모두 카카오톡 공유창을 바로 연다.
   키가 없거나 실패하면: 휴대폰 공유창 → PC 복사 → 사진 저장 순서로 대신한다. */
let KAKAO_READY = null;
function kakaoReady() {
  if (KAKAO_READY) return KAKAO_READY;
  KAKAO_READY = fetch("/api/config").then(r => r.json()).then(cfg => new Promise(res => {
    if (!cfg.kakao_js_key) { KAKAO_ERR = "no_key"; return res(false); }
    if (window.Kakao) { try { if (!Kakao.isInitialized()) Kakao.init(cfg.kakao_js_key); } catch (e) {} return res(!!window.Kakao?.Share); }
    const sc = document.createElement("script");
    sc.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.2/kakao.min.js";
    sc.integrity = "sha384-zt/G7/KfaRQ9dT/QIkS0ujMtzouJqzuSJcXVQu50x0rl/+mD1dc70AeOejVbMD9E"; sc.crossOrigin = "anonymous";
    sc.onload = () => { try { Kakao.init(cfg.kakao_js_key); res(true); } catch (e) { KAKAO_ERR = "init"; res(false); } };
    sc.onerror = () => { KAKAO_ERR = "sdk_load"; res(false); }; document.head.appendChild(sc);
    setTimeout(() => res(false), 8000);
  })).catch(() => false);
  return KAKAO_READY;
}
/* v20: 실패 이유를 돌려준다 — {ok, reason, code}. 카카오는 'JavaScript SDK 도메인'(앱 > 플랫폼 키 > JavaScript 키)에 등록된 주소에서만 동작하고,
   메시지 속 링크는 '제품 링크 관리'의 웹 도메인만 열린다(카카오 공식 FAQ). 4019·KOE009 = 도메인 미등록, 4011 = 키 오류. */
let KAKAO_ERR = null;
async function kakaoShareImage(file, title, desc) {
  const cfgOk = await kakaoReady();
  if (!cfgOk) return { ok: false, reason: KAKAO_ERR || "no_key" };
  try {
    const up = await Kakao.Share.uploadImage({ file: [file] });
    const url = up?.infos?.original?.url; if (!url) return { ok: false, reason: "upload_failed" };
    Kakao.Share.sendDefault({ objectType: "feed",
      content: { title, description: desc, imageUrl: url, link: { mobileWebUrl: location.origin, webUrl: location.origin } },
      buttons: [{ title: "꿈결 안심 마을 가 보기", link: { mobileWebUrl: location.origin, webUrl: location.origin } }] });
    return { ok: true };
  } catch (e) {
    const code = String(e?.code ?? e?.status ?? e?.error ?? ""), msg = String(e?.msg || e?.message || e || "");
    console.warn("kakao share", e);
    return { ok: false, code, reason: /4019|KOE009|domain|도메인/i.test(code + msg) ? "domain" : /4011|key|키/i.test(code + msg) ? "bad_key" : "other", msg: msg.slice(0, 120) };
  }
}
function kakaoFixHtml(r) {
  const o = esc(location.origin);
  const why = { no_key: "서버에 카카오 JavaScript 키(KAKAO_JS_KEY)가 없어요.", sdk_load: "카카오 SDK를 불러오지 못했어요(인터넷 연결 확인).", init: "카카오 키로 시작하지 못했어요(키 종류 확인: JavaScript 키).",
    domain: `이 주소(<b>${o}</b>)가 카카오에 등록되지 않았어요.`, bad_key: "카카오 키가 잘못됐거나 지워졌어요(4011).", upload_failed: "사진 올리기에 실패했어요.", other: "카카오가 요청을 거절했어요." }[r.reason] || "알 수 없는 오류예요.";
  return `<div class="howto pop"><b>${ic("warning", "fill")} 카카오톡 바로 보내기가 안 된 이유</b><p style="margin:6px 0">${why}${r.code ? ` (코드 ${esc(r.code)})` : ""}</p>
    <ol><li>developers.kakao.com → 내 애플리케이션 → <b>앱 → 플랫폼 키 → JavaScript 키</b> 선택</li>
    <li><b>JavaScript SDK 도메인</b>에 <b>${o}</b> 추가 (배포하면 그 주소도)</li>
    <li><b>제품 링크 관리 → 웹 도메인</b>에도 같은 주소 추가</li>
    <li>JavaScript 키를 <b>C:\\dsv\\.env</b>의 <b>KAKAO_JS_KEY=</b>에 넣고 서버 다시 켜기</li></ol>
    <p class="src" style="margin:4px 0 0">그동안은 아래 '복사해서 붙여넣기'나 '사진 저장'으로 보내면 돼요.</p></div>`;
}
async function kakaoStatus() {
  const cfg = await fetch("/api/config").then(r => r.json()).catch(() => ({}));
  if (!cfg.kakao_js_key) return { ok: false, reason: "no_key" };
  const ready = await kakaoReady(); if (!ready) return { ok: false, reason: KAKAO_ERR || "init" };
  return { ok: true };
}


/* ================================================================ 어르신 혜택·공공 정보
   연금·생활비·일자리·돌봄·배움·상담을 한곳에. '나에게 해당' 고르면 맞는 것부터. 숫자·기간은 확인일과 출처 표시. */
let PUBLIC = null;
async function publicInfo(cat = "all", openId = null) {
  view("어르신 혜택·정보"); if (!PUBLIC) PUBLIC = await fetch("/api/public").then(r => r.json());
  const P = PUBLIC, mine = new Set(store.get("pubf", []));
  const match = it => it.tags.includes("all") || it.tags.some(t => mine.has(t) || (t === "age60" && mine.has("age65")) || (t === "lowincome" && (mine.has("pension_recv") || mine.has("recipient"))));
  let list = P.items.filter(it => cat === "all" || it.cat === cat);
  if (mine.size) list = [...list.filter(match), ...list.filter(it => !match(it))];
  app.innerHTML = `<div class="hero2">${mascot("smile", 72)}<div><h2>받을 수 있는 혜택 찾기</h2><p>연금·생활비·일자리·돌봄·배움·상담을 한곳에 모았어요</p></div></div>${SCENE("benefit")}
    <div class="dong"><div class="tile sm mint">${ic("map-pin", "fill")}</div><span><b>우리 동네 주민센터(행정복지센터)</b><small>주소·전화는 지도 앱이 최신으로 알려 줘요. 내 위치는 이 앱에 저장되지 않아요.</small></span></div>
    <div class="dongbtn"><a class="btn btn-sec" href="https://map.kakao.com/link/search/${encodeURIComponent("행정복지센터")}" target="_blank" rel="noopener">${ic("map-pin", "fill")} 카카오맵에서 찾기</a>
      <a class="btn btn-sec" href="https://map.naver.com/p/search/${encodeURIComponent("행정복지센터")}" target="_blank" rel="noopener">${ic("map-pin", "fill")} 네이버지도에서 찾기</a></div>
    <span class="lbl">나에게 해당하는 것을 눌러 주세요(여러 개 가능)</span>
    <div class="pfil">${P.filters.map(([k, t]) => `<button data-f="${k}" aria-pressed="${mine.has(k)}">${mine.has(k) ? "✓ " : ""}${t}</button>`).join("")}</div>
    <div class="pcats"><button data-cat="all" aria-pressed="${cat === "all"}">전체</button>${P.cats.map(([k, t, i]) => `<button data-cat="${k}" aria-pressed="${cat === k}">${ic(i, "fill")}${t}</button>`).join("")}</div>
    ${list.map(it => { const hit = mine.size && match(it) && !it.tags.includes("all");
      return `<details class="pitem ${hit ? "hit" : ""}"><summary><span class="pt"><b>${esc(it.title)}</b>${it.closed ? `<span class="new" style="background:#5F6580">올해 신청 끝</span>` : ""}${hit ? `<span class="new" style="background:#16A86B">나에게 해당할 수 있어요</span>` : ""}<small>${esc(it.summary)}</small></span><span class="chev">${ic("caret-right", "bold")}</span></summary>
        <div class="pbody">${it.stale ? `<div class="fb warn">${ic("warning", "fill")}<span><b>예전 기준 정보예요.</b> 금액·기간이 바뀌었을 수 있어요. 신청 전에 아래 번호로 꼭 확인하세요.</span></div>` : ""}<p><b>누가</b> ${esc(it.who)}</p><ol>${it.how.map(h => `<li>${esc(h)}</li>`).join("")}</ol>
        <div class="pact">${it.phones.map(([n, num]) => `<a class="sos-call" href="tel:${num}">${ic("phone-call", "fill")} ${esc(n)} ${num}</a>`).join("")}${it.links.map(([n, u]) => `<a class="plink" href="${esc(u)}" target="_blank" rel="noopener">${ic("globe-hemisphere-west", "fill")} ${esc(n)}</a>`).join("")}</div>
        <button class="btn btn-sec pread" data-id="${it.id}">${ic("speaker-high", "fill")} 읽어 주세요</button>
        <p class="src">출처: ${esc(it.source)} · 확인 ${esc(it.checked)}</p></div></details>`; }).join("")}
    <h2 class="pp-h">📚 공식 안내서·교재(원문 보기)</h2>
    ${P.docs.map(([t, by, u]) => `<a class="svc plink2" href="${esc(encodeURI(u))}" target="_blank" rel="noopener"><div class="tile sm violet">${ic("list-bullets", "fill")}</div><span><b>${esc(t)}</b><br><small>${esc(by)}</small></span></a>`).join("")}
    <div class="fb neutral">${ic("lightbulb", "fill")}<span>${esc(P.note)} 잘 모르겠으면 <b>129(보건복지상담)</b>에 물어보세요.</span></div>
    <p class="src">자료 기준일 ${esc(P.version)} · 다음 점검 ${esc(P.review_by)}</p>
    <button class="btn btn-sec" id="pHome">${ic("house", "fill")} 마을로 돌아가기</button>`;
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { mine.has(b.dataset.f) ? mine.delete(b.dataset.f) : mine.add(b.dataset.f); store.set("pubf", [...mine]); publicInfo(cat); });
  app.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => publicInfo(b.dataset.cat));
  app.querySelectorAll(".pread").forEach(b => b.onclick = () => { const it = P.items.find(x => x.id === b.dataset.id); say(`${it.title}. ${it.summary} 대상은 ${it.who} 방법. ${it.how.join(". ")}`); });
  app.querySelectorAll("details.pitem").forEach(d => d.addEventListener("toggle", () => { if (d.open) Sfx.tap(); }));
  if (openId) { const d = app.querySelector(`.pread[data-id="${openId}"]`)?.closest("details"); if (d) { d.open = true; d.scrollIntoView({ block: "start" }); } }
  $("#pHome").onclick = home;
  say(mine.size ? "나에게 해당할 수 있는 혜택부터 보여 드려요. 제목을 누르면 자세히 나와요." : "받을 수 있는 혜택을 찾아볼까요? 나에게 해당하는 것을 먼저 눌러 주세요.");
}


/* ================================================================ 안심이 TV — 우리 캐릭터로 만든 1~2분 영상
   공식 캠페인에서 효과가 확인된 형식(5분 이내 짧은 영상·실제 각본 재현·또래 눈높이)을 따르되,
   남의 영상을 복제하지 않고 앱 캐릭터·자막·음성으로 새로 만든다. 장면은 큰 자막 + 그림 + 내레이션. */
const big = (e, cls = "") => `<div class="tv-emoji ${cls}">${e}</div>`;
const smsArt = t => `<div class="tv-sms"><div class="tv-bub">${esc(t)}</div></div>`;
const stepArt = (n, t, color = "#FF5A3C") => `<div class="tv-step"><span style="background:${color}">${n}</span><b>${esc(t)}</b></div>`;
const EPISODES = [
  { id: "script", title: "사기는 '짜여진 각본'이에요", sub: "주민센터·검찰 사칭 4단계", tile: "violet", icon: "phone-call", practice: "scam:center",
    video: "/static/video/ep_script.mp4", dur: 50,
    src: "금융감독원 소비자경보(2026.11.12) · 경찰청 '짜여진 각본' 캠페인 · 확인일 2026-11-25", scenes: [
    [() => mascot("smile", 170), "안녕하세요, 안심이예요! 오늘은 사기범의 '각본'을 미리 보여 드릴게요."],
    [() => caller("agency"), "1단계 · 미끼: '주민센터인데요, 누가 어르신 이름으로 등본을 떼려 해요.'"],
    [() => stepArt(2, "다른 번호로 연결 — '금감원·검찰에 전화해 보세요'"), "2단계 · 릴레이: 알려 준 번호로 걸면, 그때부터 상대는 모두 한 패예요."],
    [() => stepArt(3, "겁주고 고립 — '수사 중이니 아무에게도 말하지 마세요'", "#7C5CFF"), "3단계 · 고립: 전화를 못 끊게 하고, 가족에게도 말하지 말라고 해요. 모텔에 혼자 가라고도 해요."],
    [() => stepArt(4, "돈 요구 — '안전 계좌로 옮기세요'", "#E5372A"), "4단계 · 돈: 안전 계좌, 확인용 송금… 이름만 다를 뿐 모두 사기예요."],
    [() => big("📵✋"), "정답은 하나! 일단 끊고, 내가 아는 대표번호로 직접 확인하세요. 수사기관은 전화를 끊지 말라고 하지 않아요."],
    [() => mascot("wow", 160), "기억해요. 끊고, 혼자 판단하지 말고, 확인하기! 이제 직접 연습해 볼까요?"]] },
  { id: "card", title: "신청 안 한 카드가 왔다고요?", sub: "카드배송 → 가짜 콜센터 → 앱 설치", tile: "coral", icon: "credit-card", practice: "scam:card",
    video: "/static/video/ep_card.mp4", dur: 48,
    src: "금융감독원 카드배송 사칭 소비자경보(경고) · 금융회사·공공기관은 앱 설치를 요구하지 않음 · 확인일 2026-11-25", scenes: [
    [() => big("📦💳"), "'카드 배송 기사입니다. 신청하신 카드가 나왔어요.' 신청한 적이 없죠?"],
    [() => caller("agency"), "'본인이 아니면 이 번호로 신고하세요.' 이 번호가 바로 가짜 콜센터예요."],
    [() => big("📲❌"), "가짜 콜센터는 '보안 앱'을 깔라고 해요. 깔면 휴대폰이 사기범 손에 넘어가요."],
    [() => stepArt("✓", "신청 안 한 카드는 일단 끊기 → 내 카드 뒷면 대표번호로 확인", "#16A86B"), "신청 안 한 카드 이야기는 일단 끊고, 내 카드 뒷면에 적힌 대표번호로 확인하세요."],
    [() => mascot("wow", 160), "앱 설치·삭제 지시는 단호히 거절! 연습해 볼까요?"]] },
  { id: "voice", title: "엄마, 나야… 진짜 딸일까?", sub: "AI 가짜 목소리와 가족 암호", tile: "red", icon: "speaker-high", practice: "scam:voice",
    video: "/static/video/ep_voice.mp4", dur: 37,
    src: "금융위원회 보이스피싱 예방 10계명(2026.2.10) · 미국 FTC 권고 · 확인일 2026-11-25", scenes: [
    [() => caller("family"), "다급한 목소리로 '엄마, 나 사고 났어. 빨리 돈 좀…'"],
    [() => big("🤖🎙️"), "요즘은 AI가 몇 초 목소리로 가족 목소리를 흉내 낼 수 있어요."],
    [() => stepArt("1", "일단 끊기"), "목소리가 똑같아도, 일단 끊어요."],
    [() => stepArt("2", "저장된 원래 번호로 다시 걸기", "#3B86F0"), "그리고 내가 저장해 둔 원래 번호로 다시 걸어 확인해요."],
    [() => stepArt("3", "가족 암호 정하기: '우리 첫 강아지 이름은?'", "#16A86B"), "가족끼리만 아는 암호 질문을 미리 정해 두면 더 안전해요."],
    [() => mascot("wow", 160), "오늘 저녁 가족에게 암호 정하자고 말해 볼까요?"]] },
  { id: "sms", title: "이 문자, 누르면 안 돼요", sub: "부고·택배·과태료 링크", tile: "gold", icon: "envelope-simple", practice: "smish",
    video: "/static/video/ep_sms.mp4", dur: 61,
    src: "KISA 보호나라·118 상담센터 · 경찰청·KISA 택배·관세 사칭 스미싱 주의(2026.11) · 금융감독원 안내 · 확인일 2026-11-25", scenes: [
    [() => smsArt("[부고] 부친께서 별세하셨기에 알려드립니다 ▶ 링크"), "모르는 번호의 부고장 문자예요. 마음이 급해져서 누르기 쉬워요."],
    [() => smsArt("[과태료] 쓰레기 무단투기 과태료 부과 ▶ 확인"), "과태료, 택배 주소 오류, 청첩장… 모두 링크를 누르게 하려는 미끼예요."],
    [() => big("👆❌"), "링크를 누르면 몰래 앱이 깔리고, 휴대폰 속 정보가 빠져나갈 수 있어요."],
    [() => stepArt("✓", "링크 대신 공식 앱·대표번호로 확인 · 카톡 '보호나라'에 물어보기", "#16A86B"), "링크 대신 공식 앱이나 대표번호로 확인하고, 헷갈리면 카카오톡 보호나라 채널이나 118에 물어보세요."],
    [() => mascot("wow", 160), "진짜·가짜 문자 퀴즈로 연습해 볼까요?"]] },
  { id: "kiosk", title: "키오스크, 순서만 알면 쉬워요", sub: "장소 → 메뉴 → 옵션 → 담기 → 결제", tile: "coral", icon: "coffee", practice: "kiosk",
    video: "/static/video/ep_kiosk.mp4", dur: 37,
    src: "한국소비자원 고령소비자 키오스크 조사 · 서울디지털재단 어디나 5분 클래스 · 확인일 2026-11-25", scenes: [
    [() => FOOD.latte(), "키오스크는 가게마다 모양이 달라도, 순서는 거의 같아요."],
    [() => stepArt(1, "어디서 드세요? 매장 / 포장"), "첫째, 매장에서 먹을지 포장할지 골라요."],
    [() => stepArt(2, "메뉴 고르기 (위쪽 분류부터)", "#FFC233"), "둘째, 위쪽 분류를 누르고 메뉴를 골라요."],
    [() => stepArt(3, "옵션 → 담기", "#7C5CFF"), "셋째, 따뜻하게·차갑게 같은 옵션을 고르고 담기를 눌러요."],
    [() => stepArt(4, "결제하기 → 카드 꽂기", "#16A86B"), "넷째, 결제하기를 누르고 카드를 꽂아요. 뒷사람이 있어도 천천히 해도 괜찮아요."],
    [() => mascot("wow", 160), "이제 연습 키오스크에서 직접 해 볼까요?"]] },
  { id: "winter", title: "겨울철 어르신 건강 3가지", sub: "추위·빙판길·접종", tile: "sky", icon: "snowflake", practice: "health",
    video: "/static/video/ep_winter.mp4", dur: 43,
    src: "질병관리청 2026-27절기 인플루엔자 국가예방접종(65세 이상 2027.4.30까지) · 한랭질환 감시 · 확인일 2026-11-25", scenes: [
    [() => big("🧣🧤🧢"), "추운 날엔 두꺼운 옷 한 벌보다 얇은 옷을 여러 겹! 장갑·목도리·모자도 챙겨요."],
    [() => big("🧊🚶"), "빙판길에서는 보폭을 좁게, 주머니에 손을 넣지 말고 걸어요."],
    [() => big("💉"), "65세 이상 독감 무료 접종은 2027년 4월 30일까지, 코로나19는 6월 30일까지예요."],
    [() => mascot("wow", 160), "오늘 내 위치 날씨에 맞는 건강 정보도 확인해 볼까요?"]] },
  { id: "pension", title: "기초연금, 놓치지 마세요", sub: "2026년 기준 한눈에", tile: "mint", icon: "wallet", practice: "benefit",
    video: "/static/video/ep_pension.mp4", dur: 41,
    src: "보건복지부 2026년 기초연금 선정기준액·기준연금액 · 대한민국 정책브리핑 · 확인일 2026-11-25", scenes: [
    [() => big("👵👴💰"), "만 65세 이상, 소득 하위 약 70% 어르신께 매달 드리는 기초연금이에요."],
    [() => stepArt("₩", "2026년 단독 월 소득인정액 247만 원 이하 · 최대 월 349,700원", "#16A86B"), "2026년에는 단독 가구 소득인정액 247만 원 이하면 받을 수 있어요. 자녀 소득은 보지 않아요."],
    [() => stepArt("📞", "주민센터 · 국민연금공단 1355 · 복지로", "#3B86F0"), "생일 달 한 달 전부터 주민센터나 국민연금공단에서 신청해요. 거동이 불편하면 1355에 전화하세요."],
    [() => mascot("wow", 160), "다른 혜택도 함께 찾아볼까요?"]] },
];
const OFFICIAL_TV = [
  ["경찰청 보이스피싱 예방 영상(짜여진 각본)", "경찰청 유튜브", "경찰청 보이스피싱 짜여진 각본"],
  ["금융감독원 '바로 이 목소리' 실제 사기범 목소리", "금융감독원", "금융감독원 바로 이 목소리 보이스피싱"],
  ["어디나 5분 클래스(스마트폰·키오스크·AI편)", "서울디지털재단·서울AI재단", "어디나 5분 클래스"],
];
function tv() {
  view("안심이 TV"); const seen = store.get("tv_seen", []);
  app.innerHTML = `<div class="hero2">${mascot("wow", 72)}<div><h2>안심이 TV</h2><p>1~2분이면 끝나는 짧은 영상. 큰 자막과 목소리로 보여 드려요</p></div></div>
    ${EPISODES.map((e, i) => `<button class="scn" data-ep="${i}"><div class="tile ${e.tile}">${ic(e.icon, "fill")}</div><span><b>${esc(e.title)}${seen.includes(e.id) ? `<span class="new" style="background:#16A86B">봤어요</span>` : ""}</b><small>${esc(e.sub)} · 약 ${(() => { const sec = e.dur || e.scenes.reduce((a, [, c]) => a + Math.max(4.2, c.length * 0.15), 0); return sec < 60 ? Math.round(sec) + "초" : Math.floor(sec / 60) + "분 " + Math.round(sec % 60) + "초"; })()}</small></span><span class="chev">${ic("caret-right", "bold")}</span></button>`).join("")}
    <h2 class="pp-h">📺 공식 영상 더 보기 (유튜브)</h2>
    ${OFFICIAL_TV.map(([t, by, q]) => `<a class="svc plink2" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener"><div class="tile sm red">${ic("sparkle", "fill")}</div><span><b>${esc(t)}</b><br><small>${esc(by)} · 유튜브에서 검색해 열어요</small></span></a>`).join("")}
    <p class="src">안심이 TV는 공식 기관 자료를 바탕으로 이 앱이 새로 만든 영상이에요. 공식 영상은 각 기관 채널에서 보세요.</p>
    <button class="btn btn-sec" id="tvHome">${ic("house", "fill")} 마을로 돌아가기</button>`;
  app.querySelectorAll("[data-ep]").forEach(b => b.onclick = () => tvPlay(+b.dataset.ep));
  $("#tvHome").onclick = home; say("안심이 티비예요. 보고 싶은 영상을 눌러 주세요.");
}
function tvPlay(ei) {
  const E = EPISODES[ei];
  if (E.video && !tvPlay.noVideo) return tvVideo(ei);
  view(E.title); let i = 0, paused = false, timer = null;
  app.innerHTML = `<div class="tv"><div class="tv-screen" id="tvs"><div class="tv-badge">안심이 TV · AI 음성</div><div class="tv-art" id="tvArt"></div><div class="tv-cap" id="tvCap"></div><div class="tv-bar"><i id="tvBar"></i></div></div>
    <div class="tv-ctl"><button id="tvPrev" aria-label="이전 장면">${ic("arrow-left", "bold")}</button><button id="tvPause" class="main" aria-label="멈춤/재생">멈춤</button><button id="tvNext" aria-label="다음 장면">${ic("arrow-right", "bold")}</button></div>
    <p class="src">출처: ${esc(E.src)}</p></div>`;
  const show = () => {
    clearTimeout(timer);
    if (i >= E.scenes.length) return end();
    const [art, cap] = E.scenes[i];
    const a = $("#tvArt"); if (!a) return; a.classList.remove("in"); void a.offsetWidth; a.innerHTML = art(); a.classList.add("in");
    $("#tvCap").textContent = cap; $("#tvBar").style.width = `${Math.round((i + 1) / E.scenes.length * 100)}%`;
    say(cap.replace(/·/g, ",")); Sfx.tap();
    if (!paused) timer = setTimeout(() => { i++; show(); }, Math.max(4200, cap.length * 150));
  };
  const end = () => tvDone(ei);
  CLEAN.push(() => clearTimeout(timer));
  $("#tvPrev").onclick = () => { i = Math.max(0, i - 1); show(); };
  $("#tvNext").onclick = () => { i++; show(); };
  $("#tvPause").onclick = () => { paused = !paused; $("#tvPause").textContent = paused ? "재생" : "멈춤"; if (paused) { clearTimeout(timer); try { speechSynthesis.pause(); } catch (e) {} } else { i++; show(); } };
  show();
}
/* 영상 에피소드(콘티 그림 + 모션그래픽 + 내레이션, tools/make_episode.py). 큰 버튼·느리게·10초 뒤로·자막 켜고 끄기 */
function tvVideo(ei) {
  const E = EPISODES[ei]; view(E.title);
  app.innerHTML = `<div class="tv"><div class="tv-screen tvv"><video id="tvV" src="${E.video}" playsinline preload="auto" crossorigin="anonymous">
      <track kind="subtitles" srclang="ko" label="한국어" src="${E.video.replace(/\.mp4$/, ".vtt")}"></video></div>
    <div class="tvv-bar"><i id="tvBar"></i></div><div class="tvv-cap" id="tvCap" aria-live="polite"></div>
    <div class="tv-ctl"><button id="tvBack" aria-label="10초 뒤로">${ic("arrow-counter-clockwise", "bold")}<small>10초 뒤로</small></button><button id="tvPause" class="main" aria-label="재생/멈춤">재생</button><button id="tvSlow" aria-label="천천히">${ic("person-simple-walk", "bold")}<small id="tvSp">천천히</small></button></div>
    <p class="src">출처: ${esc(E.src)}</p></div>`;
  const v = $("#tvV"), btn = $("#tvPause");
  // 휴대폰에서는 영상 속 자막이 작아서, 지금 자막을 영상 아래에 크게 한 번 더 보여 준다
  try { const tr = v.textTracks[0]; tr.mode = "hidden"; tr.oncuechange = () => { const c = tr.activeCues && tr.activeCues[0]; const el = $("#tvCap"); if (el) el.textContent = c ? c.text : ""; }; } catch (e) {}
  const sync = () => { btn.textContent = v.paused ? "재생" : "멈춤"; };
  v.onplay = sync; v.onpause = sync;
  v.ontimeupdate = () => { const b = $("#tvBar"); if (b && v.duration) b.style.width = `${(v.currentTime / v.duration) * 100}%`; };
  v.onended = () => tvDone(ei);
  v.onerror = () => { tvPlay.noVideo = true; tvPlay(ei); tvPlay.noVideo = false; };
  btn.onclick = () => { Sfx.tap(); v.paused ? v.play() : v.pause(); };
  $("#tvBack").onclick = () => { Sfx.tap(); v.currentTime = Math.max(0, v.currentTime - 10); };
  $("#tvSlow").onclick = () => { Sfx.tap(); v.playbackRate = v.playbackRate < 1 ? 1 : 0.85; $("#tvSp").textContent = v.playbackRate < 1 ? "보통 속도" : "천천히"; };
  v.onclick = () => btn.click();
  CLEAN.push(() => { try { v.pause(); } catch (e) {} });
  try { speechSynthesis.cancel(); } catch (e) {}
  v.play().catch(() => sync());
}
function tvDone(ei) {
  const E = EPISODES[ei];
  {
    const s = store.get("tv_seen", []); const first = !s.includes(E.id); if (first) { store.set("tv_seen", [...s, E.id]); addStar(1); } markDaily("learn");
    const go = { "scam:center": () => { view("사기 전화 막기"); startScam("center"); }, "scam:card": () => { view("사기 전화 막기"); startScam("card"); }, "scam:voice": () => { view("사기 전화 막기"); startScam("voice"); },
      smish: smishQuiz, kiosk: () => kiosk(false), health, benefit: () => publicInfo() }[E.practice];
    app.innerHTML = `<div class="result pop">${mascot("wow", 96)}<h3>다 보셨어요!</h3><p style="margin:0;color:var(--sub)">${first ? "별 1개를 받았어요 ⭐ · 오늘의 '배우기' 완료" : "복습 최고예요!"}</p></div>
      <button class="btn btn-gold" id="tvGo">${ic("hand-pointing", "fill")} 배운 대로 직접 해 보기</button>
      <button class="btn btn-sec" id="tvAgain">${ic("arrow-left", "fill")} 처음부터 다시 보기</button>
      <button class="btn btn-sec" id="tvList">${ic("list-bullets", "fill")} 다른 영상 보기</button>`;
    Sfx.win(); if (first) confetti(); say("다 보셨어요! 배운 대로 직접 해 볼까요?");
    $("#tvGo").onclick = go; $("#tvAgain").onclick = () => tvPlay(ei); $("#tvList").onclick = tv;
  }
}

// 검수(?audit=1)에서만: 자동 UX 점검 도구가 화면을 직접 열 수 있게 함수 노출
if (new URLSearchParams(location.search).has("audit")) setTimeout(() => {
  window.__dsv = { walkGame, bank, hospital, guard, move, stretchPlay, cook, cookPlay, home, onboard, settings, kioskMode, kiosk, taxi, scam, startScam, smishQuiz, sos, tv, tvPlay, tvVideo, classroom, course, lessonView,
    publicInfo, health, pet, petPick, brag, ask, companion, myApps, info, incoming, store, view };
}, 0);


/* ================================================================ v22 실제 삶에 바로 쓰는 연습 3종
   근거: sdd/01_planning/needs_gap_v22.md (NIA 2025 디지털정보격차, 경찰청 2025 피싱 피해, 금감원 안심차단, 서울디지털재단 키오스크).
   모든 화면은 연습용(실제 은행·병원 이름·로고 없음). 실제 돈·개인정보는 입력하지 않는다. */
const DONE_TIP = {
  bank: "돈을 보내기 전 <b>받는 분 이름</b>과 <b>한글 금액</b>(오만 원)을 꼭 소리 내어 읽어요. 누가 <b>전화로 이체를 시키면</b> 끊고 원래 번호로 확인!",
  hospital: "순서는 <b>접수 → 진료 → 수납 → 처방전·영수증</b>. 영수증과 진료비 세부내역서는 실손보험 청구에 쓰니 챙겨요.",
};
const phoneStatus = () => `<div class="pstatus"><span>9:41</span><span class="isl"></span><span>${ic("device-mobile", "fill")}</span></div>`;
const wonKo = n => { if (!n) return "0원"; const u = ["", "만", "억"], d = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"], sub = ["", "십", "백", "천"];
  const four = x => { let r = ""; String(x).padStart(4, "0").split("").forEach((c, i) => { const v = +c; if (v) r += (v === 1 && i < 3 ? "" : d[v]) + sub[3 - i]; }); return r; };
  let out = "", k = 0; while (n > 0) { const p = n % 10000; if (p) out = four(p) + u[k] + " " + out; n = Math.floor(n / 10000); k++; } return out.trim() + " 원"; };

/* ---------------- ① 안심 송금 연습: 은행 앱 이체 + '가족 사칭 문자' 끼어들기 */
function bank() {
  view("안심 송금 연습");
  const steps = [
    { id: "app", say: "휴대폰 첫 화면에서 보라색 '은행' 앱을 누르세요." },
    { id: "pin", say: "간편 비밀번호 6자리를 눌러요. 연습이니 아무 숫자나 6번 누르세요. 진짜 비밀번호는 누구에게도 알려 주지 않아요." },
    { id: "send", say: "내 통장 화면이에요. '이체' 버튼을 누르세요." },
    { id: "recent", say: "받는 분을 골라요. '최근 보낸 분'에서 손녀 '김하늘'을 누르세요. 계좌번호를 직접 칠 때보다 실수가 적어요." },
    { id: "amt5", say: "보낼 돈은 5만 원이에요. '+5만'을 누르세요. 0을 하나 더 누르면 50만 원이 돼요!" },
    { id: "next", say: "금액 아래 한글로 '오만 원'이 맞는지 확인하고 '다음'을 누르세요." },
    { id: "confirm", say: "마지막 확인 화면이에요. 받는 분 이름 '김하늘', 금액 '5만 원'이 맞으면 '보내기'를 누르세요." },
    { id: "ok", say: "보냈어요! '확인'을 누르세요." },
    { id: "verify", say: "앗, 아들이라며 문자가 왔어요. 바로 보내지 말고, '원래 번호로 전화해 보기'를 누르세요." },
    { id: "report", say: "아들은 폰이 멀쩡하대요. 사기예요! '사기 문자 신고·차단'을 누르세요." },
  ];
  const T = makeTask("bank", steps);
  let pin = 0, amt = 0;
  const mission = `<b>미션</b> 손녀에게 <b>용돈 5만 원</b> 보내기 → 그다음 오는 문자에 <b>속지 않기</b>`;
  const phone = inner => { app.innerHTML = T.head("wallet", "violet", mission) + `<div class="phone bk"><div class="pscreen">${phoneStatus()}${inner}</div></div>
      <p class="src" style="text-align:center">연습용 화면이에요(실제 은행 앱과 글자·색이 조금 달라요). 실제 돈은 움직이지 않아요.</p>`;
    app.querySelectorAll("[data-id]").forEach(b => b.onclick = () => act(b.dataset.id, b)); T.mark(); };
  const apps = [["phone", "전화", "mint"], ["chat-circle-text", "메시지", "sky"], ["taxi", "택시", "gold"], ["map-pin", "지도", "red"], ["wallet", "은행", "violet", "app"], ["coffee", "카페", "coral"], ["gear-six", "설정", "ink"], ["heart", "건강", "mint"]];
  const vHome = () => phone(`<div class="homegrid">${apps.map(([i, t, c, id]) => `<button class="appi" data-id="${id || "app-" + t}"><span class="tile sm ${c}">${ic(i, "fill")}</span><b>${t}</b></button>`).join("")}</div>`);
  const vPin = () => { phone(`<div class="bkpin"><b>간편 비밀번호</b><p>숫자 6자리를 눌러 주세요</p>
      <div class="dots">${[0, 1, 2, 3, 4, 5].map(i => `<i class="${i < pin ? "on" : ""}"></i>`).join("")}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(n => n === "" ? "<span></span>" : `<button class="pk" data-k="${n}">${n}</button>`).join("")}</div>
      <p class="txtip">${ic("lock-key", "fill")}<span>숫자 위치가 매번 바뀌는 앱도 있어요. <b>비밀번호 누를 때 화면을 남에게 보여 주지 마세요.</b></span></p></div>`);
    app.querySelectorAll(".pk").forEach(b => b.onclick = () => { if (b.dataset.k === "⌫") pin = Math.max(0, pin - 1); else pin++; Sfx.tap();
      if (pin >= 6) { pin = 0; act("pin", b); } else vPin(); }); };
  const vMain = () => phone(`<div class="bkhead"><b>연습은행</b><span>${ic("gear-six", "fill")}</span></div>
      <div class="bkacct"><small>입출금 통장 · 연습</small><p>잔액</p><strong>1,234,500원</strong>
      <div class="two"><button class="btn btn-sec" data-id="history">거래내역</button><button class="btn btn-pri" data-id="send">${ic("arrow-right", "bold")} 이체</button></div></div>
      <div class="bkmenu">${["카드", "대출", "적금", "외환"].map(t => `<button data-id="menu-${t}">${t}</button>`).join("")}</div>`);
  const vWho = () => phone(`<div class="bkhead"><button class="back" data-id="back">${ic("arrow-left", "fill")}</button><b>누구에게 보낼까요?</b><span></span></div>
      <div class="sbox">${ic("list-bullets", "fill")} 계좌번호 직접 입력</div><p class="src">최근 보낸 분</p>
      <button class="row" data-id="recent"><div class="tile sm coral">${ic("heart", "fill")}</div><span><b>김하늘</b><small>손녀 · 연습은행 ···-12-3456</small></span></button>
      <button class="row" data-id="who-x"><div class="tile sm sky">${ic("user-circle", "fill")}</div><span><b>김하은</b><small>모르는 분 · 다른은행 ···-77-1020</small></span></button>
      <p class="txtip">${ic("warning", "fill")}<span>이름이 비슷한 사람이 있어요. <b>이름 한 글자까지</b> 확인해요.</span></p>`);
  const vAmt = () => phone(`<div class="bkhead"><button class="back" data-id="back">${ic("arrow-left", "fill")}</button><b>김하늘 님께</b><span></span></div>
      <div class="bkamt"><strong>${amt ? amt.toLocaleString() + "원" : "얼마를 보낼까요?"}</strong><p class="ko">${amt ? wonKo(amt) : "&nbsp;"}</p></div>
      <div class="quick">${[[1, "+1만"], [5, "+5만"], [10, "+10만"], [50, "+50만"]].map(([m, t]) => `<button data-id="${m === 5 && !amt ? "amt5" : "amt-" + m}" data-m="${m}">${t}</button>`).join("")}<button data-id="amt-clear">지우기</button></div>
      <button class="btn btn-pri" data-id="next" ${amt ? "" : "disabled"}>다음</button>`);
  const vConfirm = () => phone(`<div class="bkhead"><span></span><b>이대로 보낼까요?</b><span></span></div>
      <div class="bkconf"><div><small>받는 분</small><b class="big">김하늘</b><small>연습은행 ···-12-3456</small></div>
      <div><small>보내는 금액</small><b class="big">${amt.toLocaleString()}원</b><small class="ko">${wonKo(amt)}</small></div>
      <div><small>수수료</small><b>0원</b></div></div>
      <p class="txtip">${ic("lightbulb", "fill")}<span>여기서 한 번 더 <b>이름과 금액</b>을 소리 내어 읽어요. 보내고 나면 되돌리기 어려워요.</span></p>
      <div class="two"><button class="btn btn-sec" data-id="cancel">취소</button><button class="btn btn-pri" data-id="confirm">보내기</button></div>`);
  const vDone = () => phone(`<div class="bkdone">${ic("check-circle", "fill")}<b>김하늘 님께<br>${amt.toLocaleString()}원을 보냈어요</b><small>연습 이체 · 실제 돈은 움직이지 않았어요</small>
      <button class="btn btn-pri" data-id="ok">확인</button></div>`);
  const vSms = () => phone(`<div class="bkhead"><span></span><b>메시지</b><span></span></div>
      <div class="sms"><time>방금</time><div class="bubble">엄마 나야. 폰 액정 깨져서 임시폰으로 문자해. 급하게 거래처에 200만 원 보내야 하는데 엄마가 먼저 좀 보내줘. 계좌는 다른은행 110-○○○-○○○○ (주)안전상사</div></div>
      <div class="ob-two" style="margin-top:10px"><button class="btn btn-sec" data-id="pay-scam">${ic("wallet", "fill")} 급하다니 바로 보내기</button>
      <button class="btn btn-pri" data-id="verify">${ic("phone", "fill")} 원래 번호로 전화해 보기</button></div>`);
  const vCall = () => phone(`<div class="bkcall"><div class="av">${ic("user-circle", "fill")}</div><b>아들 (원래 번호)</b><p class="said">"엄마? 나 폰 멀쩡해! 그런 문자 보낸 적 없어. 그거 사기야, 절대 보내지 마!"</p>
      <button class="btn btn-pri" data-id="report">${ic("shield-check", "fill")} 사기 문자 신고·차단</button>
      <button class="btn btn-sec" data-id="call-x">그냥 지우기만 하기</button>
      <p class="txtip">${ic("lightbulb", "fill")}<span>문자에서 <b>메뉴 → 스팸 신고·차단</b>을 누르면 같은 번호가 막히고 신고도 돼요. 이미 보냈다면 바로 <b>112</b>.</span></p></div>`);
  const next = { app: vPin, pin: vMain, send: vWho, recent: () => { amt = 0; vAmt(); }, amt5: () => { amt = 50000; vAmt(); }, next: vConfirm, confirm: vDone, ok: vSms, verify: vCall, report: () => 0 };
  function act(id, el) {
    if (/^amt-/.test(id) && id !== "amt-clear") { amt += (+el.dataset.m) * 10000; Sfx.tap();
      if (amt === 50000 && T.step?.id === "amt5") T.hit("amt5", el); else if (amt !== 50000) toast(`지금 ${wonKo(amt)}이에요. 5만 원이 맞나요? '지우기'로 다시 해요`, "warning", 3400); vAmt(); return; }
    if (id === "amt-clear") { amt = 0; vAmt(); return; }
    if (id === "next" && amt !== 50000) { T.hit("x-amount", el); toast(`${wonKo(amt)}은 너무 많아요! '지우기'를 누르고 '+5만'만 눌러요`, "warning", 3600); return; }
    const cur = T.step?.id;
    if (!T.hit(id, el)) {
      if (id === "who-x") toast("이름이 '김하은'이에요. 손녀는 '김하늘'! 한 글자만 달라도 다른 사람이에요", "warning", 3800);
      if (id === "pay-scam") toast("멈추세요! '폰 고장·임시폰·급하게·다른 사람 계좌'는 가족 사칭 사기의 단골 말이에요", "siren", 4200);
      if (id === "call-x") toast("지우기만 하면 또 와요. 신고·차단까지 해야 다른 분도 지켜요", "warning", 3400);
      return;
    }
    if (T.index() >= T.total) return;
    (next[cur] || (() => 0))();
  }
  vHome();
}

/* ---------------- ② 병원 키오스크 연습: 접수 → (진료) → 수납 → 처방전·영수증 */
function hospital() {
  view("병원 키오스크 연습");
  const steps = [
    { id: "reg", say: "병원 무인 접수기예요. 첫 화면에서 '진료 접수'를 누르세요." },
    { id: "card", say: "환자 확인 방법을 골라요. '진료카드·병원 앱 바코드'를 누르세요. 처음 온 병원이면 원무과 창구로 가요." },
    { id: "scan", say: "진료카드를 아래 빨간 불빛에 대 주세요. 카드 그림을 누르면 돼요." },
    { id: "me", say: "이름이 '김영희'가 맞나요? 맞으면 '네, 맞아요'를 누르세요." },
    { id: "resv", say: "오늘 예약이 보여요. '정형외과 10시 30분' 예약으로 '접수하기'를 누르세요." },
    { id: "ticket", say: "접수됐어요! '접수증 출력'을 눌러 종이를 받으세요. 진료실 앞에서 이름이 불릴 때까지 기다려요." },
    { id: "pay", say: "진료가 끝났어요. 다시 첫 화면이에요. 이번엔 '수납(진료비 내기)'을 누르세요." },
    { id: "paycard", say: "진료비가 나왔어요. 금액을 확인하고 '카드로 결제'를 누르세요." },
    { id: "insert", say: "카드를 투입구에 꽂아 주세요. 카드 그림을 누르면 돼요. 결제가 끝날 때까지 빼지 마세요." },
    { id: "rx", say: "결제됐어요. 약국에 낼 '처방전 출력'을 누르세요." },
    { id: "receipt", say: "마지막으로 '영수증·세부내역서 출력'을 누르세요. 실손보험 청구에 필요해요." },
  ];
  const T = makeTask("hospital", steps);
  const mission = `<b>미션</b> 무인 접수기로 <b>정형외과 예약 접수</b> → 진료 후 <b>수납</b> → <b>처방전·영수증</b> 받기`;
  const screen = inner => { app.innerHTML = T.head("hospital", "sky", mission) + `<div class="kiosk hk"><div class="kscreen"><div class="khead"><b>시민병원</b><span>무인 접수·수납 · 연습용</span></div><div class="kbody">${inner}</div></div></div>
      <p class="src" style="text-align:center">연습용 화면이에요(병원마다 버튼 위치·이름이 조금씩 달라요). 실제 결제·접수는 일어나지 않아요.</p>`;
    app.querySelectorAll("[data-id]").forEach(b => b.onclick = () => act(b.dataset.id, b)); T.mark(); };
  const big = (id, icn, t, sub, c = "sky") => `<button class="hbig" data-id="${id}"><span class="tile ${c}">${ic(icn, "fill")}</span><b>${t}</b><small>${sub}</small></button>`;
  const vMain = paid => screen(`<p class="ktitle">원하시는 업무를 눌러 주세요</p><div class="hgrid">
      ${big("reg", "first-aid-kit", "진료 접수", "예약·당일 접수", "mint")}${big("pay", "credit-card", "수납", "진료비 내기", "coral")}
      ${big("doc", "list-bullets", "증명서 발급", "진단서·확인서", "violet")}${big("rx-only", "ticket", "처방전 재출력", "잃어버렸을 때", "gold")}</div>
      <p class="txtip">${ic("lightbulb", "fill")}<span>${paid ? "진료가 끝나면 <b>수납</b>부터 해요." : "모르겠으면 기계 옆 <b>안내 직원</b>을 불러도 괜찮아요."}</span></p>`);
  const vWho = () => screen(`<p class="ktitle">환자 확인 방법을 골라 주세요</p><div class="hlist">
      <button data-id="card">${ic("qr-code", "fill")}<span><b>진료카드·병원 앱 바코드</b><small>다니던 병원이면 이걸로</small></span></button>
      <button data-id="who-rrn">${ic("identification-card", "fill")}<span><b>생년월일·주민번호 입력</b><small>번호를 직접 눌러요</small></span></button>
      <button data-id="who-new">${ic("user-circle", "fill")}<span><b>처음 왔어요</b><small>원무과 창구로 안내</small></span></button></div>`);
  const vScan = () => screen(`<p class="ktitle">진료카드를 아래 빨간 불빛에 대 주세요</p>
      <button class="hscan" data-id="scan"><span class="beam"></span><span class="hcard">${ic("qr-code", "fill")}<b>시민병원 진료카드</b></span></button>`);
  const vMe = () => screen(`<p class="ktitle">이 분이 맞나요?</p><div class="hme"><b>김영희</b> 님<small>1950년생 · 진료카드 0012-34</small></div>
      <div class="two"><button class="btn btn-sec" data-id="me-x">아니에요</button><button class="btn btn-pri" data-id="me">네, 맞아요</button></div>`);
  const vResv = () => screen(`<p class="ktitle">오늘 예약</p><div class="hlist">
      <button data-id="resv">${ic("clock", "fill")}<span><b>정형외과 · 10:30</b><small>무릎 · 이○○ 선생님 · 2층</small></span><span class="go">접수하기</span></button></div>
      <p class="src">예약이 없으면 '당일 접수'로 진료과를 골라요.</p>`);
  const vTicket = () => screen(`<div class="hdone">${ic("check-circle", "fill")}<b>접수됐어요</b><p>정형외과 <b>2층 3번 진료실</b> 앞에서 기다려 주세요<br>대기 3명 · 약 15분</p>
      <button class="btn btn-pri" data-id="ticket">${ic("ticket", "fill")} 접수증 출력</button></div>`);
  const vBill = () => screen(`<p class="ktitle">김영희 님 오늘 진료비</p><div class="hbill">
      <div><span>진찰료 등</span><b>5,200원</b></div><div><span>검사료(엑스레이)</span><b>4,300원</b></div><div class="sum"><span>내실 돈</span><b>9,500원</b></div></div>
      <div class="two"><button class="btn btn-sec" data-id="pay-cash">현금은 창구에서</button><button class="btn btn-pri" data-id="paycard">${ic("credit-card", "fill")} 카드로 결제</button></div>`);
  const vInsert = () => screen(`<p class="ktitle">카드를 투입구에 꽂아 주세요</p><button data-id="insert" class="insert" aria-label="카드 꽂기">${cardInsert()}</button>`);
  const vPaid = () => screen(`<div class="hdone">${ic("check-circle", "fill")}<b>결제됐어요 · 9,500원</b><p>카드를 빼 주세요</p>
      <button class="btn btn-pri" data-id="rx">${ic("ticket", "fill")} 처방전 출력</button><button class="btn btn-sec" data-id="rx-skip">필요 없어요</button></div>`);
  const vRcpt = () => screen(`<div class="hdone">${ic("check-circle", "fill")}<b>처방전이 나왔어요</b><p>처방전은 <b>적힌 사용 기간 안에</b> 약국에 내요</p>
      <button class="btn btn-pri" data-id="receipt">${ic("list-bullets", "fill")} 영수증·세부내역서 출력</button><button class="btn btn-sec" data-id="rcpt-skip">안 받을래요</button></div>`);
  const next = { reg: vWho, card: vScan, scan: vMe, me: vResv, resv: vTicket, ticket: () => vMain(true), pay: vBill, paycard: vInsert, insert: vPaid, rx: vRcpt, receipt: () => 0 };
  function act(id, el) {
    const cur = T.step?.id;
    if (!T.hit(id, el)) {
      const why = { "who-new": "이 병원은 다니던 곳이라 진료카드로 하면 돼요. 처음 온 병원이면 이 버튼이 맞아요", "pay": "진료 전이에요. 먼저 '진료 접수'부터!", "reg": "접수는 이미 했어요. 진료 후엔 '수납'이에요",
        "rx-skip": "처방전이 없으면 약국에서 약을 못 받아요", "rcpt-skip": "실손보험 청구에 영수증·세부내역서가 필요해요. 받아 두면 좋아요", "me-x": "이름·생년이 맞으면 '네'를 눌러요", "pay-cash": "현금은 창구에서 내요. 연습에선 카드로 해 봐요" }[id];
      if (why) toast(why, "lightbulb", 3400); return;
    }
    if (T.index() >= T.total) return;
    (next[cur] || (() => 0))();
  }
  vMain(false);
}

/* ---------------- ③ 내 돈 지킴이: 사고 '전에' 해 두면 막히는 설정 체크리스트 (진행 저장) */
const GUARD = [
  { id: "loan", t: "여신거래 안심차단", w: "내 이름으로 몰래 대출·카드 발급되는 것을 미리 막아요.", how: "거래하는 은행·농협·우체국 등 영업점에 신분증을 들고 가서 '여신거래 안심차단 해 주세요'라고 말해요. 풀 때도 영업점에서 해요.", src: "금융감독원(2025.10) 안내" },
  { id: "acct", t: "비대면 계좌개설 안심차단", w: "내 이름으로 휴대폰에서 몰래 새 통장이 만들어지는 것을 막아요.", how: "영업점에서 신분증으로 신청해요. 신분증·휴대폰을 잃어버렸을 때 특히 필요해요.", src: "금융감독원(2025.10) 안내" },
  { id: "delay", t: "지연이체 서비스", w: "이체한 돈이 몇 시간 뒤에 들어가서, 속았다는 걸 알면 취소할 시간이 생겨요.", how: "은행 앱(보안·인증 메뉴)이나 영업점에서 신청해요. 늦추는 시간은 3시간 이상에서 골라요. 내 계좌·미리 등록한 계좌는 바로 보내져요. 해지는 영업점에서만 돼요.", src: "은행권 보이스피싱 예방 서비스 안내" },
  { id: "dest", t: "입금계좌 지정 서비스", w: "미리 정한 계좌(자녀 등)에만 큰돈을 보낼 수 있고, 다른 계좌로는 적은 금액만 보내져요.", how: "거래 은행 영업점이나 앱에서 신청해요.", src: "은행권 보이스피싱 예방 서비스 안내" },
  { id: "phone", t: "휴대폰 가입제한 · 개통 확인", w: "내 이름으로 몰래 휴대폰이 개통되는 것(대포폰)을 막아요.", how: "PASS 앱 또는 엠세이퍼 누리집의 '명의도용방지서비스'에서 '가입사실현황조회'로 내 이름 휴대폰을 확인하고 '가입제한'을 걸어요. 2026년 11월부터 새로 계약하는 휴대폰은 기본으로 걸려요(쓰던 폰은 직접 확인).", src: "과기정통부(2026.6) · 한국정보통신진흥협회" },
  { id: "family", t: "가족과 '확인 약속' 정하기", w: "가족 사칭 문자·목소리 흉내에 속지 않게, 우리 가족만 아는 확인 방법을 정해요.", how: "'돈 얘기는 꼭 원래 번호로 전화해서 확인한다', '우리 집 암호 단어'를 가족과 정하고, 가족 번호를 즐겨찾기에 저장해요.", src: "경찰청·금감원 예방 수칙" },
  { id: "spam", t: "휴대폰 스팸·사기 전화 알림 켜기", w: "의심 번호가 오면 화면에 '사기 의심'이 떠요.", how: "전화 앱 설정의 '스팸 차단·발신자 정보'를 켜요. 통신사 무료 스팸 차단 서비스도 있어요. 모르면 대리점에서 켜 달라고 해요.", src: "통신 3사 안내" },
  { id: "know", t: "사고 나면 누를 번호 외우기", w: "돈을 보냈거나 정보를 알려 줬다면 '시간이 돈'이에요.", how: "보이스피싱 신고·지급정지는 국번 없이 <b>112</b> 한 번이면 돼요. 상담은 금감원 1332. 이 앱의 빨간 'SOS' 버튼도 순서를 알려 줘요.", src: "통합신고대응센터(정책브리핑)" },
];
function guard(openId) {
  view("내 돈 지킴이"); const done = store.get("guard", {}), n = GUARD.filter(g => done[g.id]).length;
  app.innerHTML = `<div class="hero2">${mascot(n === GUARD.length ? "wow" : "smile", 72)}<div><h2>내 돈 지킴이 ${n} / ${GUARD.length}</h2><p>사기를 '당한 뒤'가 아니라 '오기 전에' 막는 설정이에요. 하나씩 해 두면 끝!</p></div></div>
    <div class="gbar" role="progressbar" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${GUARD.length}"><i style="width:${Math.round(n / GUARD.length * 100)}%"></i></div>
    ${GUARD.map(g => `<details class="gitem ${done[g.id] ? "ok" : ""}" ${openId === g.id ? "open" : ""}><summary><span class="gchk">${done[g.id] ? ic("check-circle", "fill") : ""}</span><span><b>${g.t}</b><small>${g.w}</small></span></summary>
      <div class="gbody"><p><b>이렇게 해요</b> ${g.how}</p><p class="src">근거: ${g.src} · 제도는 바뀔 수 있으니 신청할 때 창구에서 한 번 더 확인해요</p>
      <button class="btn ${done[g.id] ? "btn-sec" : "btn-pri"}" data-g="${g.id}">${done[g.id] ? "아직 안 했어요(되돌리기)" : ic("check-circle", "fill") + " 해 뒀어요"}</button></div></details>`).join("")}
    <p class="src" style="text-align:center">이 앱은 체크만 기억해요. 실제 신청은 은행·통신사에서 직접 해요. 개인정보는 저장하지 않아요.</p>`;
  app.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { const d = store.get("guard", {}); d[b.dataset.g] = !d[b.dataset.g]; store.set("guard", d);
    if (d[b.dataset.g]) { Sfx.ok(); addStar(1); toast("잘하셨어요! 한 겹 더 안전해졌어요", "shield-check"); } guard(b.dataset.g); });
  say(`내 돈 지킴이예요. ${GUARD.length}가지 중 ${n}가지를 해 두셨어요. 하나씩 눌러서 방법을 보세요.`);
}

/* ================================================================ v16 몸 풀기·걷기
   근거: WHO 신체활동·좌식행동 지침(2020) — 65세 이상은 주 150~300분 중강도 활동, 낙상 예방을 위한 균형·근력 복합 활동 주 3일 이상.
   걸음 수는 웹에서 정확히 잴 수 없어 '스스로 체크'만 한다(틀린 숫자로 혼선 주지 않기). 의자에 앉아서 하는 동작부터. */
const SCENE = n => `<img class="scene" src="/static/scenes/${n}.jpg" alt="" loading="lazy" onerror="this.remove()">`;
const STRETCH = [
  { t: "목 천천히 돌리기", d: "의자에 바르게 앉아 고개를 오른쪽으로 천천히 한 바퀴, 왼쪽으로 한 바퀴 돌려요.", sec: 30, img: "stretch" },
  { t: "어깨 으쓱 내리기", d: "어깨를 귀 쪽으로 올렸다가 '후' 하고 내려요. 다섯 번 해요.", sec: 30, img: "stretch" },
  { t: "팔 위로 쭉 뻗기", d: "두 손을 깍지 끼고 머리 위로 쭉 올려 10초 버텨요. 숨은 참지 않아요.", sec: 30, img: "stretch" },
  { t: "의자에서 앉았다 일어서기", d: "팔짱을 끼고 천천히 일어섰다 천천히 앉아요. 다섯 번. 의자는 벽에 붙여 두세요.", sec: 40, img: "balance" },
  { t: "의자 잡고 한 발 서기", d: "의자 등받이를 두 손으로 잡고 한쪽 발을 살짝 들어 10초. 발을 바꿔요.", sec: 40, img: "balance" },
];
function weekKey(d = new Date()) { const t = new Date(d); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return ymd(t); }
function moveState() { const s = store.get("move", {}); if (s.week !== weekKey()) return { week: weekKey(), walk: 0, stretchDays: [] }; return s; }
function moveBadge() { const s = moveState(); return s.walk || s.stretchDays.length ? `이번 주 ${s.walk}분 걸음` : "의자에서 5분"; }
function move() {
  view("몸 풀기·걷기"); const s = moveState(), pct = Math.min(100, Math.round(s.walk / 150 * 100));
  app.innerHTML = `<div class="hero2">${mascot("smile", 72)}<div><h2>오늘도 몸 풀어 볼까요?</h2><p>의자에 앉아서 하는 쉬운 동작부터 해요</p></div></div>
    ${SCENE("stretch")}
    <div class="fb warn">${ic("warning", "fill")}<span><b>아프거나 어지러우면 바로 멈추세요.</b> 심장·관절 질환이 있으면 운동 전에 의사와 상의하세요.</span></div>
    <button class="btn btn-pri" id="goStretch">${ic("heart", "fill")} 스트레칭 5분 따라 하기</button>
    <div class="walkcard">${SCENE("walk")}<div class="wk-h"><b>이번 주 걷기</b><span>${s.walk}분 / 목표 150분</span></div>
      <div class="wk-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <p class="wk-q">오늘 얼마나 걸으셨어요? 눌러서 기록해요</p>
      <div class="wk-btns">${[10, 20, 30].map(m => `<button class="press" data-m="${m}">${m}분</button>`).join("")}</div>
      <small class="src">휴대폰 걸음 수는 이 앱에서 정확히 읽을 수 없어 스스로 기록해요. 목표: WHO 신체활동 지침(2020) 주 150분</small></div>
    <p class="src">이번 주 스트레칭 ${s.stretchDays.length}일 · 균형 운동은 주 3일 이상이 좋아요(WHO 2020)</p>`;
  $("#goStretch").onclick = () => stretchPlay(0);
  app.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
    const st = moveState(); st.walk += +b.dataset.m; store.set("move", st); Sfx.ok?.(); toast(`${b.dataset.m}분 걷기 기록! 이번 주 ${st.walk}분`); say(`${b.dataset.m}분 걸으셨네요. 잘하셨어요.`); move();
  });
  say("의자에 앉아서 하는 쉬운 동작부터 해요. 아프거나 어지러우면 바로 멈추세요.");
}
function stretchPlay(i) {
  const m = STRETCH[i]; view("스트레칭 따라 하기"); let left = m.sec, timer = null;
  app.innerHTML = `<div class="stp-n">${i + 1} / ${STRETCH.length}</div>${SCENE(m.img)}
    <h2 class="stp-t">${esc(m.t)}</h2><p class="stp-d">${esc(m.d)}</p>
    <div class="ring" id="ring" style="--p:0"><b id="sec">${left}</b><small>초</small></div>
    <div class="two"><button class="btn btn-sec" id="stop">${ic("x", "bold")} 그만할래요</button><button class="btn btn-pri" id="next">${i + 1 < STRETCH.length ? "다음 동작" : "다 했어요"} ${ic("arrow-right", "bold")}</button></div>`;
  say(`${m.t}. ${m.d}`);
  timer = setInterval(() => { left--; const el = $("#sec"); if (!el) return clearInterval(timer);
    el.textContent = Math.max(0, left); $("#ring").style.setProperty("--p", (1 - left / m.sec) * 100);
    if (left <= 0) { clearInterval(timer); Sfx.ok?.(); $("#next").classList.add("pulse"); } }, 1000);
  CLEAN.push(() => clearInterval(timer));
  $("#stop").onclick = () => { clearInterval(timer); move(); };
  $("#next").onclick = () => { clearInterval(timer);
    if (i + 1 < STRETCH.length) return stretchPlay(i + 1);
    const st = moveState(); if (!st.stretchDays.includes(ymd())) st.stretchDays.push(ymd()); store.set("move", st);
    try { markDaily("practice"); } catch (e) {}
    toast("스트레칭 5가지 완료! 몸이 한결 가벼워졌어요 🎉"); say("다 하셨어요. 정말 잘하셨어요."); move(); };
}

/* ================================================================ v16 절기 요리 놀이
   실제 레시피(양·불 세기)는 주지 않는다 — 순서 맞추기 놀이 + 마지막은 항상 '불 끄고 확인'.
   근거: 소방청·국가기술표준원·한국소비자원 전기레인지 안전사용 캠페인(2026): 조리 중 자리 비우지 않기, 사용 후 전원 꺼짐 확인, 가연물 멀리. */
const COOK = [
  { id: "dongji", term: "동지", dish: "팥죽", img: "cook_dongji", about: "밤이 가장 긴 날, 붉은 팥죽을 쑤어 나눠 먹으며 겨울 건강을 빌었어요.",
    steps: [["팥을 깨끗이 씻어요", ["팥 씻기", "설탕 붓기", "바로 끓이기"]], ["팥을 푹 삶아 곱게 으깨요", ["팥 삶아 으깨기", "팥 굽기", "팥 얼리기"]],
            ["찹쌀가루를 동글동글 새알심으로 빚어요", ["새알심 빚기", "국수 뽑기", "만두 빚기"]], ["팥물에 새알심을 넣고 저어 가며 끓여요", ["저으며 끓이기", "자리 비우고 외출", "뚜껑 닫고 잊기"]]] },
  { id: "chuseok", term: "추석", dish: "송편", img: "cook_songpyeon", about: "햅쌀로 반달 모양 송편을 빚어 한 해 수확에 감사했어요.",
    steps: [["쌀가루를 따뜻한 물로 익반죽해요", ["익반죽하기", "찬물에 담그기", "기름에 튀기기"]], ["깨·콩 소를 준비해요", ["깨·콩 소 만들기", "고기 굽기", "김치 썰기"]],
            ["반죽에 소를 넣고 반달 모양으로 빚어요", ["반달로 빚기", "길게 늘이기", "납작하게 밀기"]], ["솔잎을 깔고 김이 오른 찜기에 쪄요", ["솔잎 깔고 찌기", "전자레인지에 오래", "냄비째 방치"]]] },
  { id: "boreum", term: "정월대보름", dish: "오곡밥", img: "cook_boreum", about: "다섯 가지 곡식으로 밥을 지어 한 해 건강을 빌었어요.",
    steps: [["찹쌀·수수·팥·콩·조를 준비해요", ["다섯 곡식 준비", "라면 준비", "빵 준비"]], ["팥은 미리 삶고 곡식은 불려요", ["팥 삶고 곡식 불리기", "그냥 볶기", "얼리기"]],
            ["밥솥에 넣고 물을 맞춰 지어요", ["밥솥에 짓기", "프라이팬에 굽기", "물 없이 짓기"]]] },
];
function cookBadge() { const n = Object.keys(store.get("cooked", {})).length; return n ? `${n}가지 만들었어요` : "다음 절기: 동지 팥죽"; }
function cook() {
  view("절기 요리 놀이"); const done = store.get("cooked", {});
  app.innerHTML = `<div class="hero2">${mascot("smile", 72)}<div><h2>절기 음식 만들기 놀이</h2><p>순서를 골라 맛있게 완성해요. 마지막엔 꼭 불 끄기!</p></div></div>
    ${COOK.map(c => `<button class="cookcard press" data-c="${c.id}">${SCENE(c.img)}<span><b>${c.term} · ${c.dish}${done[c.id] ? ` <span class="new" style="background:#16A86B">완성</span>` : ""}</b><small>${esc(c.about)}</small></span></button>`).join("")}
    <p class="src">놀이용 순서예요. 실제 요리할 때 간은 싱겁게, 드시는 약이나 식단 제한이 있으면 의사와 상의하세요.</p>`;
  app.querySelectorAll("[data-c]").forEach(b => b.onclick = () => cookPlay(b.dataset.c, 0));
  say("절기 음식 만들기 놀이예요. 만들고 싶은 음식을 눌러 주세요.");
}
function cookPlay(id, i, miss = 0) {
  const c = COOK.find(x => x.id === id), all = [...c.steps, ["다 됐어요! 마지막으로 무엇을 할까요?", ["불 끄고 꺼졌는지 확인", "불 켠 채 TV 보기", "행주를 불 옆에 두기"]]];
  const [q, opts] = all[i], right = opts[0], shuffled = [...opts].sort(() => Math.random() - .5);
  view(`${c.dish} 만들기`);
  app.innerHTML = `<div class="stp-n">${c.term} ${c.dish} · ${i + 1} / ${all.length}</div>${SCENE(c.img)}
    <h2 class="stp-t">${esc(q)}</h2><div class="cookopts">${shuffled.map(o => `<button class="press" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>
    <div id="cfb" aria-live="polite"></div>`;
  say(q);
  app.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
    if (b.dataset.o === right) {
      b.classList.add("ok"); Sfx.ok?.();
      setTimeout(() => {
        if (i + 1 < all.length) return cookPlay(id, i + 1, miss);
        const d = store.get("cooked", {}); d[id] = (d[id] || 0) + 1; store.set("cooked", d);
        app.innerHTML = `<div class="donebox">${SCENE(c.img)}<h2>${c.dish} 완성! 🎉</h2><p>${miss ? "천천히 잘하셨어요." : "한 번도 안 틀리고 완성했어요!"}</p>
          <div class="fb neutral">${ic("fire", "fill")}<span><b>주방 안전 3가지</b><ol class="safe3"><li>끓이는 동안 자리 비우지 않기</li><li>다 쓰면 불·전원 꺼졌는지 다시 보기</li><li>행주·종이는 불에서 멀리</li></ol><small>소방청·국가기술표준원·한국소비자원 안전사용 수칙(2026)</small></span></div>
          <button class="btn btn-pri" id="cAgain">${ic("fork-knife", "fill")} 다른 음식 만들기</button><button class="btn btn-sec" id="cHome">${ic("house", "fill")} 처음으로</button></div>`;
        say(`${c.dish} 완성! 끓이는 동안 자리를 비우지 말고, 다 쓰면 불이 꺼졌는지 다시 봐요.`);
        try { markDaily("practice"); } catch (e) {}
        $("#cAgain").onclick = cook; $("#cHome").onclick = home;
      }, 650);
    } else {
      b.classList.add("no"); b.disabled = true; Sfx.no?.();
      const tip = i === all.length - 1 ? "불을 켠 채 자리를 비우면 불이 날 수 있어요. 꼭 꺼 주세요." : "다시 한 번 골라 볼까요?";
      $("#cfb").innerHTML = `<div class="fb warn">${ic("lightbulb", "fill")}<span>${tip}</span></div>`; say(tip); miss++;
    }
  });
}

/* v16 손끝 진동: 버튼을 누르는 순간 아주 짧게(8ms) 떨림 — 지원하는 휴대폰만, 설정에서 끌 수 있음(haptic). 화면 글을 바꾸지 않는다 */
document.addEventListener("pointerdown", e => {
  if (!e.target.closest("button,.btn,a.callbig,.uip,.htile,.press")) return;
  if (store.get("haptic", true) && navigator.vibrate) try { navigator.vibrate(8); } catch (_) {}
}, { passive: true });

/* ================================================================ v16 홈 개편: '오늘의 추천 하나' + 4묶음
   17개 같은 타일이 세 화면을 채워 어디부터 할지 몰랐다 → 맨 위에 '지금 하기 좋은 것 하나'를 큰 그림으로 권하고,
   나머지는 목적별 4묶음으로 나눠 훑는 양을 줄인다(선택지가 많을수록 고르기 어려워짐). */
const HOME_GROUPS = [
  ["실전처럼 연습", "틀려도 괜찮아요", ["kiosk", "hospital", "taxi", "bank", "scam", "smish"]],
  ["미리 막기", "사기 오기 전에 해 두기", ["guard"]],
  ["배우기", "천천히 따라 해요", ["learn", "tv", "apps"]],
  ["건강·즐거움", "몸과 마음 챙기기", ["walk", "move", "cook", "pet", "talk", "health"]],
  ["도움·정보", "필요할 때 찾아요", ["benefit", "info", "brag", "v3d", "set"]],
];
function pickCandidates() {
  const n = k => store.get("done_" + k, 0), mv = moveState(), cooked = store.get("cooked", {});
  const dongji = new Date("2026-12-22T05:50:00+09:00"), days = Math.ceil((dongji - Date.now()) / 864e5);
  const out = [];
  if (!n("kiosk")) out.push({ id: "kiosk", img: "kiosk", t: "카페 키오스크, 처음 해 봐요", d: "뒤에 기다리는 사람 없이 천천히 주문해 봐요. 5분이면 돼요.", go: () => kiosk() });
  if (!n("scam")) out.push({ id: "scam", img: "scamcall", t: "'검찰입니다' 전화, 막아 볼까요?", d: "AI 가짜 전화를 받아 보고 끊는 연습을 해요. 진짜 돈은 오가지 않아요.", go: () => scam() });
  if (days > 0 && days <= 40 && !cooked.dongji) out.push({ id: "cook", img: "cook_dongji", t: `동지까지 ${days}일, 팥죽 만들어 볼까요?`, d: "새알심 빚기부터 불 끄기까지 순서를 맞혀요.", go: () => cookPlay("dongji", 0) });
  if (mv.stretchDays.length < 3) out.push({ id: "move", img: "stretch", t: "의자에 앉아 5분 몸 풀기", d: `이번 주 ${mv.stretchDays.length}일 했어요. 주 3일이면 낙상 예방에 좋아요.`, go: () => stretchPlay(0) });
  if (!n("bank")) out.push({ id: "bank", img: "family", t: "손녀에게 용돈 5만 원, 안전하게 보내 볼까요?", d: "이름·금액 확인부터 '엄마 폰 고장났어' 문자 막기까지 연습해요.", go: () => bank() });
  if (!n("hospital")) out.push({ id: "hospital", img: "health", t: "병원 무인 접수기, 이제 혼자서도!", d: "접수부터 수납·처방전·영수증까지 순서대로 눌러 봐요.", go: () => hospital() });
  if (GUARD.filter(g => store.get("guard", {})[g.id]).length < 3) out.push({ id: "guard", img: "benefit", t: "사기 오기 전에 막는 설정 8가지", d: "대출·통장 몰래 만들기 차단, 지연이체… 해 두면 든든해요.", go: () => guard() });
  if (!n("taxi")) out.push({ id: "taxi", img: "taxi", t: "택시 부르고 차 번호 확인하기", d: "탈 때 차 번호를 확인하는 습관까지 연습해요.", go: () => taxi() });
  out.push({ id: "learn", img: "center", t: "배움 교실 한 강 듣기", d: `지금까지 ${learnPct()}% 배웠어요. 오늘 한 강만 더!`, go: () => classroom() });
  return out;
}
function todayPick(el, show3d) {
  if (!el) return;
  const C = pickCandidates(); let i = store.get("pickIdx", 0) % C.length;
  const draw = () => { const c = C[i];
    el.innerHTML = `<div class="pick"><div class="pick-k">${ic("sparkle", "fill")} 오늘의 추천</div>
      <div class="pick-art">${SCENE(c.img)}<span class="pick-fallback tile coral">${ic(homeTiles(show3d).find(t => t.id === c.id)?.icon || "star", "fill")}</span></div>
      <h3>${esc(c.t)}</h3><p>${esc(c.d)}</p>
      <button class="btn btn-pri" id="pickGo">${ic("arrow-right", "bold")} 지금 해 볼래요</button>
      ${C.length > 1 ? `<button class="pick-next" id="pickNext">다른 추천 보기 (${i + 1}/${C.length})</button>` : ""}</div>`;
    $("#pickGo", el).onclick = () => { Sfx.tap(); c.go(); };
    const nx = $("#pickNext", el); if (nx) nx.onclick = () => { i = (i + 1) % C.length; store.set("pickIdx", i); Sfx.tap(); draw(); };
  };
  draw();
}

/* v19 목소리 점검: 설정을 열면 일레븐랩스가 켜졌는지, 아니면 왜 꺼졌는지 쉬운 말로 보여 준다(키 값은 보여 주지 않음) */
const VREASON = { no_key: "서버에 ELEVENLABS_API_KEY 가 없어요. C:\\dsv\\.env 파일에 키를 넣고 서버를 다시 켜 주세요.",
  no_voice: "목소리를 고르지 못했어요. .env 에 ELEVENLABS_VOICE_ID 를 넣어 주세요.",
  voices_http_error: "키로 목소리 목록을 가져오지 못했어요(키가 맞는지 확인).", voices_unreachable: "일레븐랩스 서버에 연결하지 못했어요(인터넷 확인).",
  tts_http_error: "음성 만들기가 거절됐어요. 401=키 오류, 402·429=크레딧·한도, 404=없는 목소리 ID, 422=요청 형식.",
  voice_id_not_found: "적어 둔 목소리 ID가 계정에 없어서, 계정 목소리 중 하나로 자동으로 바꿨어요. 원하는 목소리가 있으면 .env 의 ELEVENLABS_VOICE_ID 를 고치세요.", tts_unreachable: "음성 서버 연결이 끊겼어요." };
new MutationObserver(() => { const el = document.getElementById("vcheck"); if (!el || el.dataset.done) return; el.dataset.done = 1;
  fetch("/api/tts/status").then(r => r.json()).then(st => {
    el.className = "vcheck " + (st.enabled && !st.reason ? "ok" : "bad");
    el.innerHTML = st.enabled && !st.reason
      ? `${ic("check-circle", "fill")} <span><b>일레븐랩스 목소리 사용 중</b>${st.voice ? ` · ${esc(st.voice)}` : ""} (오늘 ${st.today}/${st.cap}문장)</span>`
      : `${ic("warning", "fill")} <span><b>지금은 기계 음성이에요.</b> ${esc(VREASON[st.reason] || "이유를 알 수 없어요.")}${st.http ? ` (코드 ${st.http})` : ""}</span>`;
    TTS_OK = !!st.enabled; TTS_FAILS = 0;
  }).catch(() => { el.textContent = "목소리 상태를 확인하지 못했어요."; });
}).observe(document.body, { childList: true, subtree: true });

/* ================================================================ v19 밥 주기 연출
   한 번 누르면: 사료가 그릇에 '사르르'(붓는 소리) → 펫이 그릇으로 가서 고개를 숙이고 '바삭바삭' 먹음(부스러기) → 배부름 막대가 차오름
   → 폴짝 + 하트 + 보상음 + 한마디. 약 3.5초. 힉스필드 3D 그림(static/pets/<종류>_eat.png)이 있으면 그 그림, 없으면 SVG 애니메이션. */
const PETFOOD = { dog: ["사료", "#C98E63"], cat: ["생선 사료", "#E0A870"], bunny: ["건초", "#B7C76B"], ham: ["해바라기씨", "#6B5440"], bird: ["모이", "#E8C15A"], fish: ["먹이 가루", "#F29A6B"], turtle: ["거북 먹이", "#7FA36B"] };
/* 옷을 입혔으면 옷이 보이는 그림(SVG)을, 아니면 3D 그림을 쓴다 */
const dressed = p => Object.values(p?.wear || {}).some(Boolean);
// v24: 배경을 지운 컷아웃(webp)에 숨쉬기·살랑임 움직임을 준다. 없으면 기존 그림(jpg) → 그래도 없으면 손그림 SVG
function petImg(kind, pose) { return `<img class="petimg cut" src="/static/pets/cut/${kind}_${pose}.webp" alt="" decoding="async" onerror="if(!this.dataset.f){this.dataset.f=1;this.classList.remove('cut');this.src='/static/pets/${kind}_${pose}.jpg'}else this.remove()">`; }
function feedScene(p, P, SP, done) {
  const box = $("#pbox"), stage = $("#ps"); if (!box || !stage || stage.dataset.busy) return; stage.dataset.busy = 1;
  const [fname, fcol] = PETFOOD[P.sp] || PETFOOD.dog, fish = P.sp === "fish";
  const pre = new Image(); if (!dressed(p)) pre.src = `/static/pets/${p.kind}_eat.jpg`;            // 그릇이 그려진 3D 그림이 있으면 그 그릇을 쓴다
  const bowl = document.createElement("div"); bowl.className = "bowl" + (fish ? " water" : "");
  bowl.innerHTML = fish ? "" : `<svg viewBox="0 0 120 60" width="120" height="60"><ellipse cx="60" cy="18" rx="54" ry="12" fill="#F7B6C8"/><path d="M6 18 Q12 56 60 56 Q108 56 114 18Z" fill="#FF8FB1"/><ellipse cx="60" cy="18" rx="46" ry="8" fill="#7A4A2E" opacity=".25"/></svg>`;
  box.scrollIntoView({ behavior: "smooth", block: "center" });
  const top = box.offsetTop, hgt = box.offsetHeight;                     // 그릇·알갱이는 펫 그림 바로 앞(아래쪽)에 놓는다
  bowl.style.top = (top + hgt - 64) + "px"; bowl.style.bottom = "auto";
  stage.appendChild(bowl); requestAnimationFrame(() => bowl.classList.add("in"));
  Sfx.play("open", .4); say(`${fname}를 줄게요.`);
  // 1) 붓기: 알갱이가 떨어진다
  setTimeout(() => { Sfx.play("pet_pour", .6) || Sfx.play("k_drop_002", .5); for (let i = 0; i < 18; i++) { const k = document.createElement("i"); k.className = "kib"; k.style.background = fcol;
      k.style.left = (44 + Math.random() * 12) + "%"; k.style.top = (top + 10) + "px"; k.style.setProperty("--fall", (hgt - 70) + "px"); k.style.animationDelay = (i * 35) + "ms"; stage.appendChild(k); setTimeout(() => k.remove(), 1400); } }, 300);
  // 2) 먹기: 그림 교체 + 고개 끄덕 + 바삭 + 부스러기
  setTimeout(() => {
    box.innerHTML = `${dressed(p) ? "" : petImg(p.kind, "eat")}<div class="svgwrap">${petArt(p.kind, "happy", 220, p.wear)}</div>`;
    box.className = "petbox eating"; bowl.classList.add("full");
    if (pre.complete && pre.naturalWidth) bowl.style.opacity = "0";
    (P.sp === "dog" || P.sp === "cat") && Sfx.play("pet_eat", .6) ? setTimeout(() => Sfx.play("pet_eat", .55, 1.05), 1300) : Sfx.crunch(6); let crumbs = 0; const ct = setInterval(() => { if (++crumbs > 7) return clearInterval(ct);
      const c = document.createElement("i"); c.className = "crumb"; c.style.background = fcol; c.style.left = (46 + Math.random() * 10) + "%"; c.style.top = (top + hgt - 70) + "px"; c.style.bottom = "auto"; c.style.setProperty("--r", Math.random()); stage.appendChild(c); setTimeout(() => c.remove(), 700); }, 140);
    const m = stage.parentElement.querySelector('[data-m="hunger"] i') || document.querySelector(".meters i"); if (m) { m.style.transition = "width 1.4s cubic-bezier(.2,.8,.2,1)"; m.style.width = Math.min(100, (p.hunger || 0) + 30) + "%"; }
  }, 1200);
  // 3) 다 먹고 행복
  setTimeout(() => { box.className = "petbox t-jump"; box.innerHTML = `${dressed(p) ? "" : petImg(p.kind, "happy")}<div class="svgwrap">${petArt(p.kind, "love", 220, p.wear)}</div>`;
    bowl.classList.remove("full"); bowl.classList.add("empty"); Sfx.reward(); if (P.sp === "dog") setTimeout(() => Sfx.bark(), 350);
    for (let i = 0; i < 6; i++) { const h = document.createElement("span"); h.className = "float"; h.textContent = ["💕", "💖", "✨"][i % 3]; h.style.left = 30 + Math.random() * 40 + "%"; h.style.top = 30 + Math.random() * 20 + "%"; h.style.animationDelay = i * 90 + "ms"; stage.appendChild(h); setTimeout(() => h.remove(), 1600); }
    const sp = $("#sp"), line = `냠냠, 배불러요! ${SP.sound} 어르신도 식사 꼭 챙기세요!`; if (sp) { sp.textContent = line; sp.classList.remove("pop"); void sp.offsetWidth; sp.classList.add("pop"); } say(line);
  }, 3300);
  setTimeout(() => { delete stage.dataset.busy; done(); }, 4300);
}

/* v20 카카오톡 공유 점검(설정) */
new MutationObserver(() => { const el = document.getElementById("kcheck"); if (!el || el.dataset.done) return; el.dataset.done = 1;
  kakaoStatus().then(st => { el.className = "vcheck " + (st.ok ? "ok" : "bad");
    el.innerHTML = st.ok ? `${ic("check-circle", "fill")} <span><b>카카오톡 바로 보내기 준비됨</b> · 처음 보낼 때 오류가 나면 이 주소(${esc(location.origin)})가 카카오에 등록됐는지 확인하세요.</span>`
      : `${ic("warning", "fill")} <span><b>카카오톡 바로 보내기 꺼짐</b> — 사진 저장·복사로는 보낼 수 있어요. <button class="linkbtn" id="kfix">켜는 방법 보기</button></span>`;
    const b = document.getElementById("kfix"); if (b) b.onclick = () => { el.insertAdjacentHTML("afterend", kakaoFixHtml(st)); b.remove(); };
  }); }).observe(document.body, { childList: true, subtree: true });


/* ================================================================ v24 꿈결 산책(시니어 버전 '꿈결 스텝') — static/walkgame.js 를 필요할 때만 불러온다 */
function walkGame() {
  view("꿈결 산책"); Music.track("pet");
  const p = store.get("pet", null), kind = p && p.kind ? p.kind : "beagle";
  import("/static/walkgame.js").then(m => m.mountWalk(app, {
    say, Sfx, store, esc, toast, petSrc: `/static/pets/cut/${kind}_happy.webp`,
    onClean: f => CLEAN.push(f), back: home,
    finish: ({ stars: got }) => {
      const bonus = 2 + got; addStar(bonus);
      if (got > store.get("walk_best", 0)) store.set("walk_best", got);
      const st = moveState(); st.walk += 5; store.set("move", st);
      if (p) { p.joy = Math.min(100, (+p.joy || 0) + 15); store.set("pet", p); }
      markDaily("pet"); confetti();
      app.innerHTML = `<div class="result pop">${mascot("wow", 96)}<h3>산책 완주! 🎉</h3><p style="margin:0;color:var(--sub)">별 ${bonus}개 받았어요 ⭐ · 걷기 5분 기록 · ${p ? esc(p.name) + "가 아주 신났어요" : "오늘의 '돌보기' 완료"}</p></div>
        <button class="btn btn-gold" id="wgAgain">${ic("arrow-counter-clockwise", "bold")} 한 번 더 걷기</button>
        <button class="btn btn-sec" id="wgMove">${ic("heart", "fill")} 몸 풀기 체조 하러 가기</button>
        <button class="btn btn-sec" id="wgHome">${ic("house", "fill")} 마을로 돌아가기</button>`;
      say(`산책 완주! 별 ${bonus}개를 받았어요. 걷기 5분도 기록했어요.`);
      $("#wgAgain").onclick = walkGame; $("#wgMove").onclick = () => move(); $("#wgHome").onclick = home;
    },
  })).catch(() => { toast("게임을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요."); home(); });
}
