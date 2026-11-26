import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { placeWorlds } from './worlds.js';
import { REWARD_ACC, OUTFITS, SLOTS, TINTS, ACCS, available, ready as outfitsReady, partsOf, loadLook, lookReady, makeModelChar, animateModel, tintOf, tintSwatch } from './model-char.js';
import { LEVELS, LOBBY, MOVES, MOVE_KO, MOVE_HOW, makeBuilder, XMAS, xmasTree, snowman, ENDING } from './levels.js';
import { loadKit, kitOk } from './props.js';
import { dressLevel, dressLobby } from './dress.js';
import { SKIN, HAIRC, HAIRS, EYES, OUTFITS as DOLL_OUTFITS, buildCharacter, animateChar } from './character.js';

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================= 저장 ================= */
const KEY = 'dreamstep.v1';
const DSVM = new URLSearchParams(location.search).has('dsv');   // 꿈결 안심 마을판: 서두르기·벌점 없음
const DEF = { nick: '', look: { model: 'noel', fit: 'santa', parts: {}, tints: {}, acc: 0, skin: 1, hair: 1, hairColor: 1, eyes: 0, outfit: 0 }, unlocked: 1, best: {}, board: [], mute: false, crown: false, stars: 0, owned: ['santa', 'snow'], ownedAcc: [0, 6], rec: {}, opt: { music: 60, sfx: 100, sens: 100, fx: true, shake: true, assist: null, voice: true } };
// 별로 여는 의상·소품(다시 하게 만드는 장치). 주소에 ?unlock=all 을 붙이면 시연용으로 전부 열림
const PRICE = { rudolph: 30, elf: 40, tree: 50, hoodie: 60, hanbok: 80 }, ACC_PRICE = 15, FREE_ALL = new URLSearchParams(location.search).get('unlock') === 'all';
const owns = id => FREE_ALL || !PRICE[id] || save.owned.includes(id), ownsAcc = i => (FREE_ALL && i !== 7) || save.ownedAcc.includes(i);
const save = JSON.parse(JSON.stringify(DEF));
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(save, s); save.look = Object.assign({}, DEF.look, s.look || {}); } catch (e) { /* 저장소 없음 */ }
if (new URLSearchParams(location.search).has('dsv') && !localStorage.getItem(KEY)) { save.look.fit = 'hanbok'; if (!save.owned.includes('hanbok')) save.owned.push('hanbok'); }   // DSV: 처음 오면 한복
if (DSVM) save.opt.shake = false;
const openTo = () => FREE_ALL ? 99 : save.unlocked;   // 열린 꿈길 수(?unlock=all 이면 전부)
save.opt = Object.assign({}, DEF.opt, save.opt || {});
const musicVol = () => .7 * save.opt.music / 100, sfxVol = () => save.mute ? 0 : .5 * save.opt.sfx / 100;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };

/* ================= 렌더러 ================= */
const canvas = $('#c');
const TOUCH = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer:fine)').matches);      // 스마트폰·태블릿: 화질을 낮춰 부드럽게, 조작 안내는 버튼 기준
const isTouch = () => document.body.classList.contains('touch');
let touchMode = TOUCH;
addEventListener('touchstart', () => { document.body.classList.add('touch'); touchMode = true; }, { once: true, passive: true });   // 감지가 빗나가도 화면을 한 번 만지면 터치 조작이 켜짐
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !TOUCH, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.5 : 2));
// 불러오는 중 표시(월드·캐릭터 모델)
let busy = 0; const loadingOn = d => { busy = Math.max(0, busy + d); $('#loading').classList.toggle('on', busy > 0); };
// 터치 기기에서는 키 이름 대신 버튼 이름으로 안내
const tx = s => isTouch() ? s.replace(/방향키\(또는 WASD\)로|방향키로/g, '왼쪽 아래 동그라미를 밀어서').replace(/방향키\(또는 WASD\)|방향키/g, '왼쪽 동그라미').replace(/Shift\(또는 X\)로|Shift로/g, '대시 버튼으로').replace(/Shift\(또는 X\)|Shift/g, '대시 버튼').replace(/Space로/g, '점프 버튼으로').replace(/Space를/g, '점프 버튼을').replace(/Space/g, '점프 버튼').replace(/C로 잠수/g, '잠수 버튼으로 잠수').replace(/Q\/E·드래그/g, '화면 드래그') : s;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
const camera = new THREE.PerspectiveCamera(60, 1, .1, 900);
let composer = null;   // 블룸(빛 번짐) 후처리. 주소에 ?fx=0 을 붙이면 끔
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); } }
addEventListener('resize', resize); resize();

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x000000, 30, 160);
const hemi = new THREE.HemisphereLight(0xffffff, 0x444466, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
{ const c = sun.shadow.camera; c.left = c.bottom = -30; c.right = c.top = 30; c.near = 1; c.far = 140; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; }
scene.add(sun, sun.target);

const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 a,b,c;varying vec3 p;void main(){float h=normalize(p).y;vec3 col=h>0.?mix(b,a,smoothstep(0.,.75,h)):mix(b,c,smoothstep(0.,-.45,h));gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}'
}));
sky.renderOrder = -10; scene.add(sky);
if (new URLSearchParams(location.search).get('fx') !== '0' && !TOUCH) {
  try {
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .34, .6, 1.02)); composer.addPass(new OutputPass()); resize();
  } catch (e) { composer = null; console.warn('후처리를 켜지 못해 기본 렌더로 진행합니다:', e); }
}

const GLOW = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
function glow(color, size, op = .8) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; }
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, ...o });

function setTheme(t) {
  const u = sky.material.uniforms; u.a.value.set(t.sky[0]); u.b.value.set(t.sky[1]); u.c.value.set(t.sky[2]);
  scene.fog.color.set(t.fog); fogBase = [t.fn, t.ff]; scene.fog.near = t.fn; scene.fog.far = t.ff;
  hemi.color.set(t.hs); hemi.groundColor.set(t.hg); hemi.intensity = t.hi ?? 1.25; sun.color.set(t.sun); sun.intensity = t.si;
  dust.material.color.set(XMAS ? 0xffffff : t.dust); scene.background = null; sky.visible = true;
}
let fogBase = [30, 160];

/* 마블 월드(스플랫·파노라마) 얹기 — 설정은 worlds/worlds.json */
const worldRoot = new THREE.Group(); scene.add(worldRoot);
let worlds = [], worldToken = 0, decorRoot = null;
function clearWorlds() { worldToken++; for (const w of worlds) { w.g.removeFromParent(); w.mesh.dispose?.(); } worlds = []; }
const USE_WORLDS = new URLSearchParams(location.search).get('worlds') === '1';   // 마블 월드는 가까이서 뭉개져 보여 기본은 끔(주소에 ?worlds=1 로 켬)
async function attachWorlds(key, anchors) {
  clearWorlds(); if (!USE_WORLDS) return; const tk = worldToken; let res = null; loadingOn(1);
  try { res = await placeWorlds(key, { THREE, renderer, scene, anchors }); } catch (e) { console.warn('월드를 불러오지 못했습니다:', e); }
  setTimeout(() => loadingOn(-1), res && res.items.length ? 2500 : 0);
  if (!res) return; if (tk !== worldToken) { res.items.forEach(w => w.mesh.dispose?.()); return; }
  for (const w of res.items) { worldRoot.add(w.g); worlds.push(w); }
  if (key.startsWith('lobby') && res.items.length) { lobbyPod.visible = false; if (lobbyTree) lobbyTree.visible = false; }      // 월드 바닥 위에 직접 세움(임시 트리는 숨김)
  if (res.hideStart && L) L.plats[0].mesh.visible = false;
  if (res.hideDecor && decorRoot) decorRoot.visible = false;
  if (res.pano) new THREE.TextureLoader().load(res.pano, t => { if (tk !== worldToken) return; t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.background = t; sky.visible = false; });
}

/* 요정 가루 */
const dust = (() => { const n = 320, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = (Math.random() - .5) * 50; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: GLOW, size: .55, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; return m; })();
scene.add(dust);

/* 터지는 반짝이 */
const FX = (() => { const n = 260, pos = new Float32Array(n * 3).fill(-9999), col = new Float32Array(n * 3), vel = new Float32Array(n * 3), life = new Float32Array(n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: GLOW, size: .5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; scene.add(m); return { n, pos, col, vel, life, g, i: 0 }; })();
const tmpC = new THREE.Color();
function burst(p, color, count, pow = 1, up = .6) {
  if (sim) return; tmpC.set(color);
  for (let k = 0; k < count; k++) { const i = FX.i = (FX.i + 1) % FX.n; FX.pos.set([p.x, p.y + up, p.z], i * 3); FX.vel.set([(Math.random() - .5) * 5 * pow, (Math.random() * 4 + 1) * pow, (Math.random() - .5) * 5 * pow], i * 3); FX.col.set([tmpC.r, tmpC.g, tmpC.b], i * 3); FX.life[i] = .7 + Math.random() * .4; }
  FX.g.attributes.color.needsUpdate = true;
}
function updateFx(dt) { for (let i = 0; i < FX.n; i++) { if (FX.life[i] <= 0) continue; FX.life[i] -= dt; const j = i * 3; FX.vel[j + 1] -= 6 * dt; FX.pos[j] += FX.vel[j] * dt; FX.pos[j + 1] += FX.vel[j + 1] * dt; FX.pos[j + 2] += FX.vel[j + 2] * dt; if (FX.life[i] <= 0) FX.pos[j + 1] = -9999; } FX.g.attributes.position.needsUpdate = true; }

// 별을 먹거나 체크포인트를 밟을 때 퍼지는 빛 고리
const RINGS = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.4, .5, 36), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; scene.add(m); return { m, t: 0, s: 1 }; }); let ringI = 0;
function ringFx(p, color = 0xffe27a, size = 1) { if (sim) return; const r = RINGS[ringI = (ringI + 1) % RINGS.length]; r.t = 1; r.s = size; r.m.material.color.set(color); r.m.position.set(p.x, p.y, p.z); r.m.visible = true; }
function updateRings(dt) { for (const r of RINGS) if (r.t > 0) { r.t -= dt * 2.6; const k = 1 - Math.max(0, r.t); r.m.scale.setScalar((.6 + k * 3.4) * r.s); r.m.material.opacity = Math.max(0, r.t) * .9; r.m.quaternion.copy(camera.quaternion); if (r.t <= 0) r.m.visible = false; } }

/* ================= 소리 ================= */
let AC = null, master = null, pads = [], rev = null, musicBus = null, noiseBuf = null;
function audioInit() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = sfxVol(); master.connect(AC.destination);
    // 잔향(효과음에 공간감), 음악 길(물속에서 먹먹하게 거르는 필터)
    { const len = AC.sampleRate * 1.7 | 0, b = AC.createBuffer(2, len, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); } rev = AC.createConvolver(); rev.buffer = b; const g = AC.createGain(); g.gain.value = .3; rev.connect(g); g.connect(master); }
    musicBus = AC.createBiquadFilter(); musicBus.type = 'lowpass'; musicBus.frequency.value = 20000; musicBus.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * .5 | 0, AC.sampleRate); { const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    loadSamples(); loadVo(); setTimeout(() => { if (state === 'menu') vo('c_hello'); }, 1400); if (lastMusic) { const m = lastMusic; if (bgm) { bgm.pause(); bgm = null; bgmKey = ''; } setMusic(...m); }
  } catch (e) { AC = null; }
}
// 종소리(별·체크포인트): 곡의 조성에 맞춘 음으로 울려 음악과 어울림
function bell(f, v = .15, d = .8, t0 = 0) { if (!AC || sim) return; const now = AC.currentTime + t0, g = AC.createGain(); g.gain.setValueAtTime(.0001, now); g.gain.exponentialRampToValueAtTime(v, now + .006); g.gain.exponentialRampToValueAtTime(.0001, now + d); g.connect(master); if (rev) g.connect(rev); for (const [m, a] of [[1, 1], [2, .4], [2.76, .2], [5.4, .07]]) { const o = AC.createOscillator(), og = AC.createGain(); o.type = 'sine'; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(now); o.stop(now + d + .05); } }
// 눈 밟는 소리·바람 소리(걸러 낸 잡음)
function crunch(v = .1, d = .09, f = 1400, q = .9, f1 = 0) { if (!AC || sim || !noiseBuf) return; const s = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain(), now = AC.currentTime; s.buffer = noiseBuf; s.playbackRate.value = .7 + Math.random() * .6; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f * (.85 + Math.random() * .3), now); if (f1) bp.frequency.exponentialRampToValueAtTime(f1, now + d); g.gain.setValueAtTime(.0001, now); g.gain.exponentialRampToValueAtTime(v, now + Math.min(.02, d * .3)); g.gain.exponentialRampToValueAtTime(.0001, now + d); s.connect(bp); bp.connect(g); g.connect(master); s.start(now, Math.random() * .2, d + .03); }
// 물방울 소리
function blip(f0, f1, d = .12, v = .12) { if (!AC || sim) return; const now = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + d); g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(.0001, now + d); o.connect(g); g.connect(master); if (rev) g.connect(rev); o.start(now); o.stop(now + d + .02); }
// 대사(audio/vo): g_ = 안내자 눈송이, c_ = 내 캐릭터. 일레븐랩스로 만든 뒤 음높이를 올려 만화 캐릭터 느낌으로 다듬은 파일
const VO = ['g_l1_0', 'g_l1_3', 'g_l1_5', 'g_l2_0', 'g_l3_0', 'g_l4_3', 'g_l4_9', 'g_l5_0', 'g_l5_9', 'g_end', 'g_skip', 'g_good', 'g_more', 'g_tour', 'c_go', 'c_jump', 'c_jump2', 'c_hurt', 'c_win', 'c_cp', 'c_hello', 'c_wow', 'c_cold'], voBuf = {};
let voGuideEnd = 0, voGuideSrc = null, voCharEnd = 0;
function loadVo() { if (!XMAS) return; for (const n of VO) fetch(`audio/vo/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && AC.decodeAudioData(b)).then(b => { if (b) voBuf[n] = b; }).catch(() => { }); }
// o.delay 초 뒤에 말함. 안내자는 한 번에 한 마디(o.force면 하던 말을 끊고 새로 말함), 캐릭터 추임새는 o.gap 초 동안 다시 안 함
function vo(n, o = {}) {
  if (!AC || sim || save.opt.voice === false || !voBuf[n]) return false; const guide = n[0] === 'g', now = AC.currentTime, d = o.delay || 0;
  if (guide) { if (voGuideEnd > now + d) { if (!o.force) return false; try { voGuideSrc.stop(); } catch (e) { /* 이미 끝남 */ } } } else if (voCharEnd > now + d) return false;
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = voBuf[n]; g.gain.value = o.v ?? (guide ? 1.25 : .95); src.connect(g); g.connect(master); src.start(now + d); const end = now + d + src.buffer.duration;
  if (guide) { voGuideEnd = end; voGuideSrc = src; if (bgm) { const a = bgm; setTimeout(() => { if (bgm === a) fadeTo(a, () => musicVol() * .5, 200); }, d * 1000); setTimeout(() => { if (bgm === a) fadeTo(a, musicVol, 500); }, (end - now) * 1000); } } else voCharEnd = end + (o.gap || 0);
  return true;
}
// 꿈길마다 곡의 으뜸음과 음계(별을 연달아 먹으면 이 음계를 타고 올라감)
const BPM = { 'audio/m_lobby.mp3': 115.3, 'audio/m_l1.mp3': 107.1, 'audio/m_l2.mp3': 156.1, 'audio/m_l3.mp3': 132.2, 'audio/m_l4.mp3': 107.3, 'audio/m_l5.mp3': 142.8 };
const beatNow = () => { const bpm = BPM[bgmKey] || 112; return (bgm && !bgm.paused && bgm.currentTime > 0 ? bgm.currentTime : T) * bpm / 60; };
let lobbyDance = false;
const PENTA = { M: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], m: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24] };
const KEYS = { l1: [783.99, 'M'], l2: [523.25, 'm'], l3: [523.25, 'm'], l4: [523.25, 'm'], l5: [523.25, 'M'] };
const note = i => { const [f, m] = KEYS['l' + ((L ? L.idx : 0) + 1)] || KEYS.l1, sc = PENTA[m]; return f * Math.pow(2, sc[Math.max(0, Math.min(sc.length - 1, i))] / 12); };
let lastMusic = null;
addEventListener('pointerdown', audioInit, { once: true }); addEventListener('keydown', audioInit, { once: true });
document.addEventListener('click', e => { const b = e.target.closest?.('button'); if (b) sfx(b.classList.contains('chip') || b.classList.contains('sw') ? 'select' : 'click'); });
function setPad(chord) {
  if (!AC) return; const now = AC.currentTime;
  for (const n of pads) { n.g.gain.cancelScheduledValues(now); n.g.gain.setValueAtTime(n.g.gain.value, now); n.g.gain.linearRampToValueAtTime(0, now + 1.2); n.o.forEach(o => o.stop(now + 1.3)); }
  pads = []; if (!chord) return;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 850; f.connect(master);
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = .06; lg.gain.value = 320; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  chord.forEach((fr, i) => { const g = AC.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(.06, now + 2 + i * .5); g.connect(f); const o1 = AC.createOscillator(), o2 = AC.createOscillator(); o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = fr; o2.frequency.value = fr * 1.004; o1.connect(g); o2.connect(g); o1.start(); o2.start(); pads.push({ g, o: i ? [o1, o2] : [o1, o2, lfo] }); });
}
// 배경음악: audio/ 폴더에 파일이 있으면 그 곡을 반복 재생, 없으면 위의 합성 패드로 대체
const TRACKS = { lobby: 'audio/m_lobby.mp3', l1: 'audio/m_l1.mp3', l2: 'audio/m_l2.mp3', l3: 'audio/m_l3.mp3', l4: 'audio/m_l4.mp3', l5: 'audio/m_l5.mp3' };
const trackOk = {}; let bgm = null, bgmKey = '';
for (const f of new Set(Object.values(TRACKS))) fetch(f, { method: 'HEAD' }).then(r => { trackOk[f] = r.ok; }).catch(() => { trackOk[f] = false; });
function mkAudio(f) { const a = new Audio(f); a.preload = 'auto'; a.muted = save.mute; a.volume = 0; if (AC && musicBus) { try { AC.createMediaElementSource(a).connect(musicBus); } catch (e) { /* 연결 실패 시 기본 출력 */ } } return a; }
function fadeTo(a, v1, ms, done) { const v0 = a.volume, t0 = performance.now(), iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms), v = typeof v1 === 'function' ? v1() : v1; a.volume = Math.max(0, Math.min(1, v0 + (v - v0) * k)); if (k >= 1) { clearInterval(iv); if (done) done(); } }, 40); }
function setMusic(key) {
  lastMusic = [key]; const f = TRACKS[key];
  if (!f || trackOk[f] === false) { stopBgm(); return; }
  if (bgmKey === f && bgm) { bgm.play().catch(() => { }); return; }
  stopBgm(); bgmKey = f; const a = bgm = mkAudio(f); a.play().catch(() => { }); fadeTo(a, musicVol, 1000);
}
function stopBgm() { if (!bgm) return; const a = bgm; bgm = null; bgmKey = ''; fadeTo(a, 0, 600, () => a.pause()); }
// 곡이 끝나기 직전에 같은 곡을 겹쳐 틀어 끊김 없이 이어 줌
function musicTick() { const a = bgm; if (!a || a._x || !(a.duration > 5) || a.currentTime < a.duration - 1.5) return; a._x = 1; const b = bgm = mkAudio(bgmKey); b.play().catch(() => { }); fadeTo(b, musicVol, 800); fadeTo(a, 0, 1400, () => a.pause()); }
let wetMusic = false; function musicWet(on) { if (!musicBus || on === wetMusic) return; wetMusic = on; musicBus.frequency.setTargetAtTime(on ? 650 : 20000, AC.currentTime, .12); }
const SFX = { jump: [420, 620, .12, 'sine', .14], jump2: [560, 900, .14, 'sine', .14], dash: [320, 120, .16, 'sawtooth', .05], star: [1180, 1760, .18, 'triangle', .12], cp: [660, 990, .35, 'sine', .16], fall: [300, 90, .4, 'sine', .18], bounce: [240, 720, .22, 'sine', .18], win: [523, 1046, .7, 'triangle', .18] };
// 효과음 샘플(audio/sfx/*.ogg, Kenney CC0). 파일이 없으면 아래 합성음으로 대체
const SAMPLE_VOL = { jump: .4, jump2: .42, dash: .4, star: .3, cp: .85, fall: .55, bounce: .6, land: .42, click: .45, select: .5, unlock: .7, win: .95, step0: .1, step1: .1, step2: .1, step3: .1, step4: .1 }, WET = { star: 1, cp: 1, unlock: 1, jump2: 1, bounce: 1 }, EXT = { cp: 'mp3', win: 'mp3' }, bufs = {};
function loadSamples() { for (const n in SAMPLE_VOL) fetch(`audio/sfx/${n}.${EXT[n] || 'ogg'}`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && AC.decodeAudioData(b)).then(b => { if (b) bufs[n] = b; }).catch(() => { }); }
function sfx(k, rate = 1) {
  if (!AC || sim) return;
  if (bufs[k]) { const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = bufs[k]; s.playbackRate.value = rate; g.gain.value = SAMPLE_VOL[k]; s.connect(g); g.connect(master); if (WET[k] && rev) g.connect(rev); s.start(); return; }
  if (!SFX[k]) return;
  const [a, b, d, type, v] = SFX[k], now = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(a, now); o.frequency.exponentialRampToValueAtTime(b, now + d); g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(.001, now + d); o.connect(g); g.connect(master); o.start(now); o.stop(now + d + .02); }

/* ================= 로비 ================= */
const lobby = new THREE.Group(); scene.add(lobby);
let lobbyTree = null; const WK = XMAS ? '_xmas' : '';
const lobbyPod = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.75, .3, 48), mat(0xfdf4ff, { roughness: .35 })); lobbyPod.position.y = -.15; lobbyPod.receiveShadow = true; lobby.add(lobbyPod);
{ const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, .04, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffd97a })); ring.rotation.x = Math.PI / 2; ring.position.y = .08; lobby.add(ring);
  const g = glow(0xffc7ec, 9, .45); g.position.set(0, 1, -2); lobby.add(g);
  if (XMAS) { const tr = lobbyTree = xmasTree(THREE, mat, glow); tr.position.set(-2.3, -.3, -2.4); tr.scale.setScalar(.62); lobby.add(tr); $('#menu .brand p').textContent = '🎄 크리스마스 에디션 · 트리 꼭대기 별까지 이어진 다섯 개의 꿈길'; document.title = '꿈결 스텝 · 크리스마스 에디션'; } }
let lobbyChar = null;
// 크리스마스판: 에셋 묶음을 불러와 로비 무대를 세움(실패하면 기존 도형 무대 그대로)
const kitReady = XMAS ? loadKit().then(() => { if (!kitOk()) return false; lobby.add(dressLobby({ glow })); lobbyPod.visible = false; if (lobbyTree) lobbyTree.visible = false; return true; }).catch(e => { console.warn('꾸밈 에셋을 불러오지 못했습니다:', e); return false; }) : Promise.resolve(false);
// 캐릭터 만들기: 3D 모델(save.look.model)이 준비돼 있으면 그것을, 아니면 도형 캐릭터를 씀
let modelTok = 0, modelFail = false;
// 입어 보기: 아직 안 연 옷을 꾸미기 화면에서만 미리 입혀 봄(꿈길에 들어가면 벗음)
let tryOn = null; const shownLook = () => state === 'menu' && tryOn ? tryOn : save.look;
// 3D 모델이 아직 덜 불러와졌으면 null을 돌려주고, 다 되면 onModelReady로 다시 그림
function newChar() {
  const lk = shownLook();
  if (lk.model && !modelFail) {
    if (lookReady(lk)) { const c = makeModelChar(lk); if (c) return c; }
    else { const tk = ++modelTok; loadingOn(1); outfitsReady.then(() => loadLook(lk)).then(() => { loadingOn(-1); if (tk === modelTok) onModelReady(); }).catch(e => { loadingOn(-1); modelFail = true; console.warn('캐릭터 모델을 불러오지 못해 블록 인형으로 대신합니다:', e); onModelReady(); }); return null; }
  }
  return buildCharacter(THREE, lk, save.crown);
}
function onModelReady() { if (lobby.visible) refreshLobbyChar(); if (L && player.ch) { const c = newChar(); if (c) { scene.remove(player.ch.g); player.ch = c; scene.add(c.g); } } }
const anim = (ch, st, dt) => ch.isModel ? animateModel(ch, st, dt) : animateChar(ch, st, dt);
function refreshLobbyChar() { const c = newChar(); if (!c) return; if (lobbyChar) { lobby.remove(lobbyChar.g); if (!lobbyChar.isModel) lobbyChar.g.traverse(o => o.geometry && o.geometry.dispose()); } lobbyChar = c; lobby.add(c.g); }

/* ================= 레벨 ================= */
const STAR_GEO = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .21 : .48, a = i / 10 * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }); g.center(); g.userData.shared = true; return g; })();
const STAR_MAT = new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xffb300, emissiveIntensity: .9, roughness: .3 });
const BONUS_MAT = new THREE.MeshStandardMaterial({ color: 0xffb3e6, emissive: 0xff5fc0, emissiveIntensity: 1.3, roughness: .25 });
const levelRoot = new THREE.Group(); scene.add(levelRoot);
let L = null, sim = null;
const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: Math.PI, grounded: false, ground: null, lastPlat: null, coyote: 0, buffer: 0, airJumps: 0, airDash: true, air: 1, moveT: 0, sq: 1, combo: 0, lastStar: -9, stepT: 0, dashT: 0, dashCd: 0, dashX: 0, dashZ: 0, inWater: false, gliding: false, ch: null };
const input = { x: 0, y: 0, jump: false, jumpP: false, dashP: false, dive: false, world: false, wx: 0, wz: 0 };
const cam = { yaw: 0, pitch: .34, dist: 7.6, idle: 9, kick: 0, shake: 0, t: new THREE.Vector3() };
// 화면에 떠오르는 점수 글자
const popV = new THREE.Vector3();
function popup(at, text) {
  if (sim) return; popV.set(at.x, at.y + .6, at.z).project(camera); if (popV.z > 1) return;
  const d = document.createElement('div'); d.className = 'pop'; d.textContent = text; d.style.left = ((popV.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - popV.y) / 2 * innerHeight) + 'px'; document.body.append(d); setTimeout(() => d.remove(), 800);
}

const blob = new THREE.Mesh(new THREE.CircleGeometry(.4, 24), new THREE.MeshBasicMaterial({ color: 0x140a30, transparent: true, opacity: .35, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.visible = false; blob.renderOrder = 2; scene.add(blob);
const blobRing = new THREE.Mesh(new THREE.RingGeometry(.46, .54, 28), new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: .9, depthWrite: false })); blobRing.position.z = .002; blob.add(blobRing);
const guide = new THREE.Group(); { const c = new THREE.Mesh(new THREE.ConeGeometry(.34, .6, 4), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .9, fog: false })); c.rotation.x = Math.PI; guide.add(c); guide.add(glow(0xffe27a, 2.2, .5)); guide.visible = false; scene.add(guide); }
function clearLevel() { blob.visible = false; guide.visible = false; levelRoot.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); levelRoot.clear(); }

function platMesh(p, th) {
  const g = new THREE.Group(), c0 = p.col ?? th.pal[0], c1 = p.col2 ?? th.pal[1], k = p.kind || 'box';
  const M = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  if (k === 'cyl') { M(new THREE.CylinderGeometry(p.w / 2, p.w / 2 * .78, p.h, 28), mat(c0), -p.h / 2); M(new THREE.CylinderGeometry(p.w / 2 * .88, p.w / 2 * .88, .06, 28), mat(c1, { emissive: c1, emissiveIntensity: .12 }), .02); }
  else if (k === 'jelly') {
    const d = M(new THREE.SphereGeometry(p.w / 2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffa9d6, emissive: 0xff5fae, emissiveIntensity: .8, transparent: true, opacity: .88, roughness: .25 }), -p.h); d.scale.y = p.h / (p.w / 2); d.castShadow = false;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, t = M(new THREE.CylinderGeometry(.05, .02, 1.6, 6), mat(0xffc4e6, { emissive: 0xff7fc0, emissiveIntensity: .5 }), -p.h - .8); t.position.x = Math.sin(a) * p.w * .3; t.position.z = Math.cos(a) * p.w * .3; t.castShadow = false; }
    const gl = glow(0xff8fd0, p.w * 2.4, .5); gl.position.y = -.2; g.add(gl);
  }
  else if (k === 'coral') { M(new THREE.CylinderGeometry(p.w / 2, p.w / 2 * .45, p.h, 12), mat(0xff8f7a, { emissive: 0xff5a4a, emissiveIntensity: .25 }), -p.h / 2); M(new THREE.CylinderGeometry(.3, .5, 3, 8), mat(0xd9647a), -p.h - 1.5); const gl = glow(0xffb89a, p.w * 1.8, .35); gl.position.y = .4; g.add(gl); }
  else if (k === 'floor') { M(new THREE.BoxGeometry(p.w, p.h, p.d), mat(0xe9d8a6), -p.h / 2).castShadow = false; }
  else if (k === 'glass') { const o = M(new THREE.BoxGeometry(p.w, p.h, p.d), new THREE.MeshStandardMaterial({ color: 0xbff4ff, transparent: true, opacity: .13, roughness: .1, depthWrite: false }), -p.h / 2); o.castShadow = o.receiveShadow = false; }
  else {
    M(new THREE.BoxGeometry(p.w, p.h, p.d), mat(c0), -p.h / 2); M(new THREE.BoxGeometry(p.w * .92, .06, p.d * .92), mat(c1, { emissive: c1, emissiveIntensity: .1 }), .02);
    if (k === 'train') for (const s of [-1, 1]) { const w = M(new THREE.BoxGeometry(.05, .22, p.d * .8), new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffd36a, emissiveIntensity: 1.6 }), -p.h / 2); w.position.x = s * (p.w / 2 + .02); w.castShadow = false; }
  }
  if (p.mv) { const gl = glow(th.dust, 1.2, .7); gl.position.y = -p.h - .2; g.add(gl); }
  return g;
}

let lobbyWorldOn = false;
function startLevel(idx, opt = {}) {
  clearLevel(); lobbyWorldOn = false; const def = LEVELS[idx], b = makeBuilder(); def.build(b); const it = b.it;
  setTheme(def); lobby.visible = false; levelRoot.visible = true;
  L = { idx, def, time: 0, got: 0, gotBonus: 0, score: 0, lives: 3, deaths: 0, done: false, tipSeen: {}, plats: [], movers: [], stars: [], bonus: [], cps: [], water: it.water, moves: opt.moves || MOVES.slice(0, Math.max(idx, Math.min(MOVES.length, openTo() - 1))), tour: !!opt.tour };
  let minY = 0;
  const dressed = XMAS && kitOk() ? dressLevel(idx, def, it, { glow, oldPlat: platMesh }) : null; L.dress = dressed;
  for (const p of it.plats) { p.base = { x: p.x, y: p.y, z: p.z }; p.mesh = dressed ? dressed.mesh(p) : platMesh(p, def); p.mesh.position.set(p.x, p.y, p.z); levelRoot.add(p.mesh); L.plats.push(p); if (p.mv) L.movers.push(p); minY = Math.min(minY, p.y - p.h); }
  L.path = L.plats.filter(p => !p.np); L.killY = def.kill ?? minY - 14;
  for (const s of it.stars) { const m = new THREE.Mesh(STAR_GEO, STAR_MAT); m.position.set(s.x, s.y, s.z); m.add(glow(0xffe27a, 1.7, .5)); levelRoot.add(m); L.stars.push({ x: s.x, y: s.y, z: s.z, mesh: m, got: false }); }
  for (const s of it.bonus) { const m = new THREE.Mesh(STAR_GEO, BONUS_MAT); m.position.set(s.x, s.y, s.z); m.scale.setScalar(1.9); m.add(glow(0xff9ed8, 2.2, .6)); levelRoot.add(m); L.bonus.push({ x: s.x, y: s.y, z: s.z, mesh: m, got: false }); }
  for (const w of it.water) { const m = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, w.d), new THREE.MeshStandardMaterial({ color: 0x4fdfe6, transparent: true, opacity: .26, roughness: .08, depthWrite: false, side: THREE.DoubleSide })); m.position.set(w.x, w.y - w.h / 2, w.z); m.renderOrder = 3; levelRoot.add(m); }
  for (const c of it.cps) { const p = it.plats[c.pi], g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(.95, .07, 10, 40), new THREE.MeshStandardMaterial({ color: 0xb9b2e0, emissive: 0x7c6cf0, emissiveIntensity: .35 })); ring.position.y = 1.15; g.add(ring); const gl = glow(0xb9a8ff, 3, .35); gl.position.y = 1.15; g.add(gl); const beam = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 16, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xb9a8ff, transparent: true, opacity: .08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 8; g.add(beam); let bud = null; if (XMAS) { bud = snowman(THREE, mat); bud.g.position.set(Math.min(p.w / 2 - .6, 1.5), 0, .2); bud.g.rotation.y = -.5; bud.g.scale.setScalar(.85); g.add(bud.g); } p.mesh.add(g); L.cps.push({ p, ring, gl, bud, beam, beamT: 0, hop: 0, on: false }); }
  { const p = it.plats[it.goal.pi], g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, .11, 12, 48), new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd36a, emissiveIntensity: 1.4 })); ring.position.y = 1.9; g.add(ring); const st = new THREE.Mesh(STAR_GEO, STAR_MAT); st.scale.setScalar(1.6); st.position.y = 1.9; g.add(st); const gl = glow(0xffe9a8, 9, .6); gl.position.y = 1.9; g.add(gl); const sw = (() => { const n = 70, a = new Float32Array(n * 3); for (let q = 0; q < n; q++) { const t = q / n, an = t * Math.PI * 6, rr = 1.9 - t * .9; a.set([Math.cos(an) * rr, .2 + t * 4.2, Math.sin(an) * rr], q * 3); } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(a, 3)); return new THREE.Points(ge, new THREE.PointsMaterial({ map: GLOW, color: 0xfff1b8, size: .42, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); })(); g.add(sw); if (XMAS && !dressed) { const tr = xmasTree(THREE, mat, glow); tr.position.set(p.w * .3, 0, -p.d * .3); tr.scale.setScalar(.85); g.add(tr); } p.mesh.add(g); L.goal = { p, star: st, swirl: sw, fx: [ring, st, gl, sw] }; }
  decorRoot = dressed ? dressed.root : new THREE.Group(); levelRoot.add(decorRoot);
  if (!dressed && def.decor) def.decor({ THREE, root: decorRoot, it, mat, glow });
  if (sim) clearWorlds(); else { const an = { start: L.plats[0], goal: L.goal.p }; L.cps.forEach((c, i) => an['cp' + (i + 1)] = c.p); attachWorlds('l' + (idx + 1) + WK, an); }
  if (player.ch) scene.remove(player.ch.g);
  player.ch = newChar() || buildCharacter(THREE, save.look, save.crown); scene.add(player.ch.g);
  L.respawnPlat = L.plats[0]; respawn(true); cam.yaw = 0; cam.pitch = .34; cam.idle = 9; cam.dist = 7.6;
  cam.t.set(player.pos.x, player.pos.y + 1.25, player.pos.z);
  if (!sim) updateHud(true);
}

function respawn(first) {
  const P = player, p = L.respawnPlat; P.pos.set(p.x, p.y, p.z); P.vel.set(0, 0, 0); P.lastPlat = p; P.ground = p; P.grounded = true; P.coyote = .1; P.dashT = 0; P.dashCd = 0; P.airDash = true; P.airJumps = 0; P.buffer = 0; P.inWater = false;
  if (!first && !sim) { cam.t.set(P.pos.x, P.pos.y + 1.25, P.pos.z); }
}

/* ================= 물리 ================= */
const assistOn = () => save.opt.assist ?? true;
// 점 (x,z)에서 발판 가장자리까지의 수평 거리(발판 위면 0)
const edgeDist = (t, x, z) => t.kind === 'cyl' ? Math.max(0, Math.hypot(t.x - x, t.z - z) - t.w / 2) : Math.hypot(Math.max(Math.abs(t.x - x) - t.w / 2, 0), Math.max(Math.abs(t.z - z) - t.d / 2, 0));
const nextPlat = () => { const i = L.path.indexOf(player.lastPlat); return L.path[Math.min((i < 0 ? (L.lastIdx || 0) : (L.lastIdx = i)) + 1, L.path.length - 1)]; };
// 쉬운 조작: 가려는 방향(dx,dz)으로 건너갈 만한 발판을 찾음(지금 가진 기술로 닿는 거리·높이 안에서)
function assistTarget(dx, dz) {
  const P = player, p = P.pos, cur = P.grounded ? P.ground : P.lastPlat, dbl = L.moves.includes('double'), nx = nextPlat(); let best = null, bs = .4;
  const H = dbl ? 3.8 : 1.97, tUp = dbl ? .735 : .375, dash = L.moves.includes('dash') ? 2.2 : 0, glide = L.moves.includes('glide') ? 16 : 0;
  const reachFor = dy => SPEED * (tUp + Math.sqrt(2 * Math.max(0, H - Math.max(dy, -6)) / G)) * .92 + .25 + dash;
  for (const t of L.plats) {
    if (t === cur || t.kind === 'glass' || t.kind === 'floor') continue; const ex = t.x - p.x, ez = t.z - p.z, d = Math.hypot(ex, ez) || 1, edge = edgeDist(t, p.x, p.z);
    if (t.y - p.y > H - .15 || p.y - t.y > 10 || edge > (P.grounded ? reachFor(t.y - p.y) + (t === nx ? glide : 0) : 30)) continue; const dot = (ex * dx + ez * dz) / d, sc = dot - Math.max(0, edge) * .03 + (t === nx ? .5 : 0);
    if (dot > .45 && sc > bs) { bs = sc; best = t; }
  }
  return best;
}
const G = 28, JUMP = 10.5, SPEED = 7, HALF = .32, HEIGHT = 1.7, STEP = 1 / 120;
const inXZ = (pl, x, z, m) => pl.kind === 'cyl' ? Math.hypot(x - pl.x, z - pl.z) < pl.w / 2 + m * .6 : Math.abs(x - pl.x) < pl.w / 2 + m && Math.abs(z - pl.z) < pl.d / 2 + m;

function collide(ax) {
  const P = player, p = P.pos;
  for (const pl of L.plats) {
    if (p.y >= pl.y - 1e-4 || p.y + HEIGHT <= pl.y - pl.h) continue;
    if (!inXZ(pl, p.x, p.z, HALF)) continue;
    if (ax === 1) {
      if (P.vel.y <= 0) {
        p.y = pl.y; P.lastPlat = pl;
        if (pl.bounce) { P.vel.y = 19; P.cut = true; P.sq = 1.4; cam.kick = .5; P.coyote = 0; P.buffer = 0; P.airJumps = L.moves.includes('double') ? 1 : 0; P.airDash = true; sfx('bounce'); blip(260, 880, .22, .1); ringFx(p, 0xff9ed0, 1.6); burst(p, 0xff9ed0, 16); }
        else { P.vel.y = 0; P.grounded = true; P.ground = pl; }
      } else { p.y = pl.y - pl.h - HEIGHT; P.vel.y = 0; }
    } else if (pl.y - p.y < .42 && P.vel.y <= 2 && !pl.bounce) { p.y = pl.y; }            // 턱 보정: 살짝 모자라도 올라서기
    else if (pl.kind === 'cyl') { let dx = p.x - pl.x, dz = p.z - pl.z; const d = Math.hypot(dx, dz) || 1, R = pl.w / 2 + HALF * .6; p.x = pl.x + dx / d * R; p.z = pl.z + dz / d * R; }
    else if (ax === 0) { const s = P.vel.x !== 0 ? Math.sign(P.vel.x) : Math.sign(pl.x - p.x); p.x = pl.x - s * (pl.w / 2 + HALF); P.vel.x = 0; }
    else { const s = P.vel.z !== 0 ? Math.sign(P.vel.z) : Math.sign(pl.z - p.z); p.z = pl.z - s * (pl.d / 2 + HALF); P.vel.z = 0; }
  }
}

function physics(dt) {
  const P = player, p = P.pos, has = m => L.moves.includes(m); L.time += dt;
  for (const pl of L.movers) { const o = pl.mv, s = Math.sin(L.time * o.spd + (o.ph || 0)) * o.amp, nx = pl.base.x + (o.ax === 'x' ? s : 0), ny = pl.base.y + (o.ax === 'y' ? s : 0), nz = pl.base.z + (o.ax === 'z' ? s : 0); if (P.ground === pl) { p.x += nx - pl.x; p.y += ny - pl.y; p.z += nz - pl.z; } pl.x = nx; pl.y = ny; pl.z = nz; }
  const wasWater = P.inWater; P.inWater = false;
  for (const w of L.water) if (Math.abs(p.x - w.x) < w.w / 2 && Math.abs(p.z - w.z) < w.d / 2 && p.y + .8 < w.y && p.y + .8 > w.y - w.h) { P.inWater = true; break; }
  if (P.inWater !== wasWater && !sim) { crunch(.22, .35, 900, .5, 250); for (let q = 0; q < 4; q++) setTimeout(() => blip(300 + Math.random() * 300, 900 + Math.random() * 500, .09, .07), 60 + q * 70); burst(p, 0xd8ffff, 22, .9, .8); musicWet(P.inWater); if (P.inWater && !L.coldSaid) { L.coldSaid = 1; vo('c_cold', { delay: .3 }); } }
  let mx, mz;
  if (input.world) { mx = input.wx; mz = input.wz; } else { const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw); mx = -sy * input.y + cy * input.x; mz = -cy * input.y - sy * input.x; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } }
  let autoGl = false;
  if (assistOn() && !input.world && !P.inWater) {
    const ml0 = Math.hypot(mx, mz), sp0 = Math.hypot(P.vel.x, P.vel.z); let ux = 0, uz = 0;
    if (ml0 > .2) { ux = mx / ml0; uz = mz / ml0; } else if (!P.grounded && sp0 > 1.5) { ux = P.vel.x / sp0; uz = P.vel.z / sp0; }
    const T = ux || uz ? assistTarget(ux, uz) : null;
    if (P.grounded && P.ground) {
      if (ml0 > .2 && P.dashT <= 0 && !inXZ(P.ground, p.x + ux * .36, p.z + uz * .36, -.02)) {       // 곧 발판 끝
        const lake = L.water.some(w => Math.abs(p.x + ux * 1.6 - w.x) < w.w / 2 && Math.abs(p.z + uz * 1.6 - w.z) < w.d / 2 && w.y < p.y + .6);
        const Td = T ? ((T.x - p.x) * ux + (T.z - p.z) * uz) / (Math.hypot(T.x - p.x, T.z - p.z) || 1) : 0;
        if (T && Td > .82) { if (P.buffer <= 0 && !input.jumpP) input.jumpP = true; }              // 건너갈 발판이 앞에 있으면 알아서 점프
        else if (!(lake && nextPlat().y < p.y - 1)) { mx = 0; mz = 0; P.vel.x = 0; P.vel.z = 0; P.blockT = L.time; }                                // 없으면 끝에서 멈춤(허공으로 안 떨어짐)
      }
    } else if (T) {                                                                                  // 공중: 그 발판 쪽으로 끌어 주고, 위에 오면 멈춰 내려앉게
      const ex = T.x - p.x, ez = T.z - p.z, d = Math.hypot(ex, ez) || 1, over = inXZ(T, p.x, p.z, -HALF * .6) && p.y > T.y - .2;
      if (over && P.vel.y < 0) { mx *= .2; mz *= .2; const b = Math.min(1, 7 * dt); P.vel.x -= P.vel.x * b; P.vel.z -= P.vel.z * b; }
      else { const m = Math.max(ml0, .9), bx = ux * .3 + ex / d * .7, bz = uz * .3 + ez / d * .7, bl = Math.hypot(bx, bz) || 1; mx = bx / bl * m; mz = bz / bl * m; }
      const edge = edgeDist(T, p.x, p.z), dyT = p.y - T.y, vy = P.vel.y, disc = vy * vy + 2 * G * dyT, tf = disc > 0 ? (vy + Math.sqrt(disc)) / G : 0;
      const lack = edge + .35 - tf * 6.6;                                                            // 이대로면 모자라는 거리
      if (P.dashT <= 0 && vy < 1.5 && edge > .2 && (lack > 0 || dyT < .15)) {                        // 못 미칠 것 같으면 남은 기술을 알아서 씀
        if (P.airJumps > 0) input.jumpP = true; else if (has('glide') && lack > 4) autoGl = true; else if (has('dash') && P.airDash && P.dashCd <= 0 && lack > .9 && dyT > -.8) { input.dashP = true; P.dashLen = clamp(lack / 21 + .03, .07, .18); } else autoGl = true;
      }
    }
  }
  if (input.jumpP) { P.buffer = touchMode ? .22 : .14; input.jumpP = false; } else P.buffer -= dt;
  P.coyote = P.grounded ? (touchMode ? .17 : .1) : P.coyote - dt; P.dashCd -= dt; P.gliding = false;
  if (P.inWater) {
    const k = Math.min(1, 6 * dt); P.vel.x += (mx * 5 - P.vel.x) * k; P.vel.z += (mz * 5 - P.vel.z) * k;
    let ty = input.dive ? -6 : input.jump ? 5 : -2.4; P.autoUp = false;
    if (assistOn() && !input.world && !input.dive && !input.jump) { const t = nextPlat(), ex = t.x - p.x, ez = t.z - p.z, d = Math.hypot(ex, ez) || 1, ml0 = Math.hypot(mx, mz), dyT = (d < Math.min(t.w, t.d) / 2 - .1 ? t.y - .6 : t.y + .9) - p.y; if (ml0 > .2) { const bx = mx / ml0 * .25 + ex / d * .75, bz = mz / ml0 * .25 + ez / d * .75, bl = Math.hypot(bx, bz) || 1; P.vel.x += (bx / bl * 5 * ml0 - P.vel.x) * k; P.vel.z += (bz / bl * 5 * ml0 - P.vel.z) * k; } ty = clamp(dyT * 3, -6, 5); if (dyT > .2) P.autoUp = true; }
    P.vel.y += (ty - P.vel.y) * Math.min(1, 5 * dt);
    P.airJumps = has('double') ? 1 : 0; P.airDash = true; P.buffer = 0; P.dashT = 0;
  } else {
    if (wasWater && (input.jump || P.autoUp) && P.vel.y > 0) P.vel.y = 9.5;                                // 물 밖으로 뛰어오르기
    if (P.dashT > 0) { P.dashT -= dt; P.vel.x = P.dashX * 21; P.vel.z = P.dashZ * 21; P.vel.y = 0; }
    else {
      // 미세 조작: 키를 톡 누르면 느리게(반 걸음), 계속 누르면 0.3초에 걸쳐 최고 속도. 손을 떼면 바로 멈춤
      const ml = Math.hypot(mx, mz); P.moveT = ml > .1 ? P.moveT + dt : 0; const ramp = touchMode ? 1 : .38 + .62 * Math.min(1, P.moveT / .3);
      const gl = has('glide') && !P.grounded && (input.jump || autoGl) && P.vel.y < 0, k = Math.min(1, (P.grounded ? (ml > .1 ? 14 : 24) : 9) * dt), sp = (gl ? 8.5 : SPEED) * ramp;
      P.vel.x += (mx * sp - P.vel.x) * k; P.vel.z += (mz * sp - P.vel.z) * k; P.vel.y -= G * dt;
      if (gl && P.vel.y < -2.2) P.vel.y = -2.2; if (P.vel.y < -40) P.vel.y = -40; P.gliding = gl;
      if (P.buffer > 0) {
        if (P.coyote > 0) { P.vel.y = JUMP; P.jumpY = p.y; P.buffer = 0; P.coyote = 0; P.sq = 1.28; P.cut = false; sfx('jump', .95 + Math.random() * .1); crunch(.07, .08, 1700); burst(p, 0xffffff, 5, .45, .1); if (Math.random() < .2) vo('c_jump', { gap: 3.5, v: .7 }); }
        else if (P.airJumps > 0) { P.airJumps--; P.vel.y = clamp(Math.sqrt(2 * G * Math.max(.3, (P.jumpY ?? p.y) + 3.8 - p.y)), JUMP * .95, 13.5); P.buffer = 0; P.sq = 1.32; P.cut = false; sfx('jump2'); if (Math.random() < .3) vo('c_jump2', { gap: 5, v: .75 }); bell(note(4), .07, .5); ringFx({ x: p.x, y: p.y + .3, z: p.z }, 0xfff1a8, .8); burst(p, 0xfff1a8, 14); }
      }
      // 가변 점프: 키를 일찍 떼면 낮게 뜀(살짝 누르면 짧게, 꾹 누르면 높게). 자동 주행 검증은 항상 최대 높이
      if (!input.world && !touchMode && !assistOn() && !P.cut && !input.jump && P.vel.y > 3.5 && P.vel.y < JUMP - .6) { P.vel.y *= .5; P.cut = true;
      }
      if (input.dashP && has('dash') && P.dashCd <= 0 && (P.grounded || P.airDash)) { let dx = mx, dz = mz; if (Math.hypot(dx, dz) < .2) { dx = Math.sin(P.yaw); dz = Math.cos(P.yaw); } const l = Math.hypot(dx, dz); P.dashX = dx / l; P.dashZ = dz / l; P.dashT = P.dashLen || .18; P.dashLen = 0; P.dashCd = .7; if (!P.grounded) P.airDash = false; cam.kick = 1; sfx('dash'); crunch(.16, .28, 500, .7, 3200); burst(p, 0xb9a8ff, 18); }
    }
  }
  input.dashP = false;
  const wasG = P.grounded; P.grounded = false; P.ground = null;
  const vy0 = P.vel.y;
  p.x += P.vel.x * dt; collide(0); p.z += P.vel.z * dt; collide(2); p.y += P.vel.y * dt; collide(1);
  if (P.grounded && !wasG && assistOn() && !input.world) { P.vel.x *= .4; P.vel.z *= .4; }      // 착지 미끄럼 방지
  if (P.grounded && !wasG && vy0 < -4 && !P.inWater) { const hard = Math.min(1, -vy0 / 16); P.sq = 1 - .3 * hard; cam.shake = Math.max(cam.shake, .05 * hard); sfx('land', 1.1 - hard * .25); crunch(.06 + .12 * hard, .1 + .08 * hard, 1000); burst(p, 0xffffff, 6 + Math.round(12 * hard), .6, .08); }
  if (P.grounded) { P.airJumps = has('double') ? 1 : 0; P.airDash = true; P.jumpY = p.y; }
  // 판정
  if (p.y < L.killY || (L.def.killDry !== undefined && !P.inWater && p.y < L.def.killDry && !L.water.some(w => Math.abs(p.x - w.x) < w.w / 2 + .6 && Math.abs(p.z - w.z) < w.d / 2 + .6))) { die(); return; }
  for (const s of L.stars) { if (s.got) continue; const dx = s.x - p.x, dy = s.y - (p.y + .9), dz = s.z - p.z; if (dx * dx + dy * dy + dz * dz < 2) { s.got = true; s.mesh.visible = false; L.got++; P.combo = L.time - P.lastStar < 1.7 ? P.combo + 1 : 1; P.lastStar = L.time; const bonus = Math.min(P.combo - 1, 10); L.score += 10 + bonus; sfx('star'); bell(note(P.combo - 1), .16, .9); if (P.combo > 2) bell(note(P.combo + 1), .06, .7, .07); ringFx(s, 0xffe27a, 1); burst(s, 0xffe27a, 10 + bonus * 2); popup(s, bonus ? `+${10 + bonus}  ${P.combo}연속!` : '+10'); hudDirty = true; } }
  for (const s of L.bonus) { if (s.got) continue; const dx = s.x - p.x, dy = s.y - (p.y + .9), dz = s.z - p.z; if (dx * dx + dy * dy + dz * dz < 3.4) { s.got = true; s.mesh.visible = false; L.gotBonus++; L.score += 50; sfx('unlock'); vo('c_wow', { delay: .15 }); for (let q = 0; q < 5; q++) bell(note(q * 2), .13, 1.1, q * .07); ringFx(s, 0xff9ed8, 2); burst(s, 0xff9ed8, 40, 1.3); popup(s, '+50 숨은 별!'); hudDirty = true; } }
  // 물속 공기: 13초면 바닥남. 물 밖이나 산호 옆에서 다시 참
  { let refill = !P.inWater; if (P.inWater) for (const pl of L.plats) if (pl.kind === 'coral' && Math.hypot(pl.x - p.x, pl.z - p.z) < 2.6 && Math.abs(pl.y - p.y) < 4) { refill = true; break; }
    P.air = Math.max(0, Math.min(1, P.air + (refill ? dt / 1.4 : -dt / 13))); if (P.air <= 0) { P.air = 1; die('air'); return; } }
  for (const c of L.cps) { if (c.on) continue; if (Math.hypot(c.p.x - p.x, c.p.z - p.z) < 1.9 && Math.abs(c.p.y - p.y) < 2.6) { c.on = true; c.hop = 1; L.respawnPlat = c.p; c.ring.material.color.set(0xffe08a); c.ring.material.emissive.set(0xffc23d); c.ring.material.emissiveIntensity = 1.3; c.gl.material.color.set(0xffd97a); c.beamT = 1; c.beam.material.color.set(0xffd97a); sfx('cp'); for (let q = 0; q < 3; q++) bell(note(q * 2), .12, 1, q * .09); ringFx({ x: c.p.x, y: c.p.y + 1.15, z: c.p.z }, 0xffd97a, 1.3); burst(c.p, 0xffd97a, 36, 1.2); if (!sim) { toast('체크포인트!', '여기서부터 다시 시작해요', 1100); L.cpN = (L.cpN || 0) + 1; vo(L.cpN % 2 ? 'g_good' : 'g_more', { delay: .5 }); if (window.__dsvCP) { state = 'quiz'; window.__dsvCP(L.cpN, () => { if (state === 'quiz') state = 'play'; }); } } } }
  const g = L.goal.p; if (Math.hypot(g.x - p.x, g.z - p.z) < 2.1 && Math.abs(g.y - p.y) < 3) finish();
}

function die(why) {
  L.deaths++; player.air = 1;
  if (sim) { if (L.deaths > 40) { sim.done = true; sim.fail = true; } respawn(); return; }
  if (DSVM) { sfx('fall'); respawn(); toast('괜찮아요', '여기서 다시 해요 · 어려우면 ‘건너뛰기’', 1500); if (L.respawnPlat === L.lastDie) { if (++L.dieN === 3) setTimeout(() => showTip('여기가 어렵다면 아래 「건너뛰기」를 누르거나, 꿈길 고르기에서 「자동 산책」으로 구경만 해도 돼요.', 7000), 1300); } else { L.lastDie = L.respawnPlat; L.dieN = 1; } return; }
  sfx('fall'); vo('c_hurt', { v: .8 }); cam.shake = .3; L.lives--; if (L.respawnPlat === L.lastDie) { if (++L.dieN === 4) setTimeout(() => { showTip('여기가 어렵다면 ⏸ 를 눌러 「건너뛰기」로 다음 지점부터 이어 갈 수 있어요.', 7000); vo('g_skip', { force: true }); }, 1300); } else { L.lastDie = L.respawnPlat; L.dieN = 1; }
  if (L.lives <= 0) { L.lives = 3; L.cont = (L.cont || 0) + 1; L.score = Math.max(0, L.score - 30); respawn(); toast('꿈에서 깼어요', '마지막 체크포인트에서 다시 · 점수 -30', 1900); hudDirty = true; }      // 처음부터가 아니라 체크포인트에서 재도전
  else { respawn(); toast(why === 'air' ? '숨이 찼어요!' : '앗!', `남은 목숨 ${L.lives}개`, 1100); hudDirty = true; }
}

function finish() {
  if (L.done) return; L.done = true; if (sim) { sim.done = true; return; }
  for (const o of L.goal.fx) o.visible = false; blob.visible = false;
  if (L.tour) { botOn = false; input.world = false; $('#tour').classList.remove('on'); sfx('win'); burst(player.pos, 0xffe27a, 70, 1.4); const i = L.idx; $('#rstars').innerHTML = ''; $('#rbig').textContent = '구경 끝!'; $('#rtitle').textContent = LEVELS[i].name; $('#rtable').innerHTML = '<tr><td>눈송이가 보여 준 길이에요. 이제 직접 달려 볼까요?</td></tr>'; $('#runlock').style.display = 'none'; $('#next').style.display = 'none'; $('#tournext').style.display = i < LEVELS.length - 1 ? '' : 'none'; if (window.__dsvFinish) window.__dsvFinish(i, 0, true); state = 'result'; show('hud', 'result'); return; }
  $('#tournext').style.display = 'none';
  const i = L.idx, lifeB = L.cont ? 0 : L.lives * 50, timeB = DSVM || L.skips ? 0 : Math.max(0, Math.round(150 - L.time)) * 2, total = L.score + 100 + lifeB + timeB;
  save.best[i] = Math.max(save.best[i] || 0, total);
  const first = !save.rec[i], earned = L.got + L.gotBonus * 5 + (first ? 20 : 0), r0 = save.rec[i] || {}; save.stars += earned;
  save.rec[i] = { s: Math.max(r0.s || 0, L.got), st: L.stars.length, b: Math.max(r0.b || 0, L.gotBonus), bt: L.bonus.length };
  let unlock = '';
  if (i + 2 > save.unlocked && i < LEVELS.length - 1) { save.unlocked = i + 2; unlock = `새 기술 해금 · ${MOVE_KO[MOVES[i]]}<br><small>${tx(MOVE_HOW[MOVES[i]])}</small>`; }
  if (i === LEVELS.length - 1 && !save.crown) { save.crown = true; if (!save.ownedAcc.includes(REWARD_ACC)) save.ownedAcc.push(REWARD_ACC); save.look.acc = REWARD_ACC; unlock = '🌟 별 왕관 획득!<br><small>머리 위에 바로 씌워 드렸어요. 꾸미기의 소품에서 바꿀 수 있어요</small>'; setTimeout(() => { if (L && L.done && player.ch) { const c = newChar(); if (c) { scene.remove(player.ch.g); player.ch = c; scene.add(c.g); burst(player.pos, 0xfff0a0, 50, 1.3, 1.6); ringFx({ x: player.pos.x, y: player.pos.y + 1.7, z: player.pos.z }, 0xfff0a0, 1.2); } } }, 900); }
  const sum = Object.values(save.best).reduce((a, b) => a + b, 0), nick = save.nick || '이름 없는 꿈';
  const e = save.board.find(r => r.n === nick); if (e) e.p = Math.max(e.p, sum); else save.board.push({ n: nick, p: sum });
  save.board.sort((a, b) => b.p - a.p); save.board = save.board.slice(0, 10); persist();
  sfx('win'); vo('c_win', { delay: .35 }); if (i === LEVELS.length - 1) vo('g_end', { delay: 2.2, force: true }); if (unlock) setTimeout(() => sfx('unlock'), 1600); burst(player.pos, 0xffe27a, 90, 1.5); ringFx({ x: player.pos.x, y: player.pos.y + 1, z: player.pos.z }, 0xffe27a, 1.6); if (bgm) fadeTo(bgm, () => musicVol() * .35, 500); if (document.pointerLockElement) document.exitPointerLock();
  $('#rbig').innerHTML = `${total}점<small>⭐ 별 +${earned}${first ? ' · 첫 완주 보너스 포함' : ''}</small>`;
  { const st = rating(L.got, L.stars.length, L.gotBonus, L.bonus.length); $('#rstars').innerHTML = [0, 1, 2].map(k => `<span class="${k < st ? 'on' : ''}" style="animation-delay:${.3 + k * .28}s">★</span>`).join(''); for (let k = 0; k < st; k++) setTimeout(() => bell(note(k * 2 + 2), .14, .9), 300 + k * 280); }
  $('#rtitle').textContent = i === LEVELS.length - 1 ? ENDING : '꿈길 완주!';
  $('#rtable').innerHTML = `<tr><td>⭐ 별 ${L.got}/${L.stars.length} · 숨은 별 ${L.gotBonus}/${L.bonus.length}</td><td>${L.score}</td></tr><tr><td>완주</td><td>100</td></tr><tr><td>${L.cont ? '다시 일어난 횟수 ' + L.cont : '남은 목숨 ' + L.lives}</td><td>${lifeB}</td></tr><tr><td>시간 ${fmt(L.time)}</td><td>${timeB}</td></tr>`;
  $('#runlock').style.display = unlock ? '' : 'none'; $('#runlock').innerHTML = unlock;
  $('#next').style.display = i < LEVELS.length - 1 ? '' : 'none';
  if (window.__dsvFinish) window.__dsvFinish(i, total);
  state = 'result'; show('hud'); $('#bottom').style.display = 'none'; const lv = L; setTimeout(() => { if (L === lv && state === 'result') show('hud', 'result'); }, 2600);
}

/* ================= 자동 주행(검증용) ================= */
let botOn = false;
function botStep() {
  const P = player, p = P.pos, path = L.path, i = Math.min(path.indexOf(P.lastPlat) + 1, path.length - 1), t = path[i];
  const dx = t.x - p.x, dz = t.z - p.z, dist = Math.hypot(dx, dz);
  input.world = true; input.wx = dist > .25 ? dx / dist : 0; input.wz = dist > .25 ? dz / dist : 0; input.jump = false; input.dive = false;
  const de = t.kind === 'cyl' ? Math.max(dist - t.w / 2, 0) : Math.hypot(Math.max(Math.abs(dx) - t.w / 2, 0), Math.max(Math.abs(dz) - t.d / 2, 0));
  if (P.inWater) { input.jump = de > 0 && p.y < t.y + .6; }
  else if (P.grounded) { const g = P.ground; if (g && g !== t && !inXZ(g, p.x + input.wx * .3, p.z + input.wz * .3, HALF * .9)) input.jumpP = true; }
  else if (P.vel.y < -.5) {
    if (P.airJumps > 0 && (de > 1.2 || p.y < t.y + .3)) input.jumpP = true;
    else if (L.moves.includes('dash') && P.airDash && P.dashCd <= 0 && de > 4) input.dashP = true;
    else if (de > .5 || p.y < t.y) input.jump = true;
  }
}
function simulate(idx, maxT = 300, trace = 0) {
  const prev = state; sim = { done: false, fail: false }; startLevel(idx, { moves: MOVES.slice(0, idx) });
  const log = []; let t = 0, n = 0;
  while (t < maxT && !sim.done) { botStep(); physics(STEP); t += STEP; if (trace && n++ % 12 === 0) { if (log.length >= trace) log.shift(); log.push([+player.pos.x.toFixed(1), +player.pos.y.toFixed(1), +player.pos.z.toFixed(1), +player.vel.y.toFixed(1), player.grounded ? 'G' : player.inWater ? 'W' : 'A', L.path.indexOf(player.lastPlat), L.deaths].join(' ')); } }
  const r = { log, level: idx + 1, cleared: sim.done && !sim.fail, time: +t.toFixed(1), deaths: L.deaths, stars: L.got + '/' + L.stars.length, reached: L.path.indexOf(player.lastPlat) + '/' + (L.path.length - 1) };
  sim = null; input.world = false; input.jump = false; input.jumpP = false;
  if (prev === 'play') startLevel(idx); else { clearLevel(); L = null; scene.remove(player.ch.g); lobby.visible = true; setTheme(LOBBY); lobbyWorldOn = true; attachWorlds('lobby' + WK,{ start: { x: 0, y: 0, z: 0 } }); }
  return r;
}

/* ================= 입력 ================= */
const keys = {}, joy = { x: 0, y: 0 }; let tjump = false;
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; keys[e.code] = true; if (state !== 'play') return;
  if (e.code === 'Space') { if (!e.repeat) input.jumpP = true; e.preventDefault(); }
  if ((e.code.startsWith('Shift') || e.code === 'KeyX') && !e.repeat) input.dashP = true;
  if (e.code === 'KeyR' && !e.repeat) respawn();
  if (e.code === 'Escape' || e.code === 'KeyP') pause();
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let drag = null;
canvas.addEventListener('pointerdown', e => { if (state !== 'play') return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (state !== 'play') return; let dx = 0, dy = 0;
  if (document.pointerLockElement === canvas) { dx = e.movementX; dy = e.movementY; }
  else if (drag && drag.id === e.pointerId) { dx = e.clientX - drag.x; dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; }
  if (dx || dy) { const s = save.opt.sens / 100; cam.yaw -= dx * .0042 * s; cam.pitch = clamp(cam.pitch + dy * .0032 * s, -.25, 1.25); cam.idle = 0; }
});
const endDrag = e => { if (drag && drag.id === e.pointerId) drag = null; };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('dblclick', () => { if (state === 'play' && !document.body.classList.contains('touch')) { try { const r = canvas.requestPointerLock?.(); r?.catch?.(() => { }); } catch (e) { /* 포인터 잠금 불가 환경: 드래그로 대체 */ } } });
canvas.addEventListener('wheel', e => { cam.dist = clamp(cam.dist + e.deltaY * .006, 4, 14); }, { passive: true });
document.addEventListener('pointerlockchange', () => { lockWas = !!document.pointerLockElement || lockWas; if (!document.pointerLockElement && lockWas && state === 'play') { lockWas = false; pause(); } });
let lockWas = false;
if (TOUCH) document.body.classList.add('touch');
{ const z = $('#stickzone'), st = $('#stick'), knob = st.firstElementChild; let id = null, ox = 0, oy = 0;
  // 스틱은 늘 왼쪽 아래에 보이고, 그 근처 어디를 눌러도 누른 자리로 따라옴
  z.addEventListener('pointerdown', e => { id = e.pointerId; z.setPointerCapture(id); const r = z.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; st.classList.add('held'); st.style.left = (ox - r.left - 65) + 'px'; st.style.top = (oy - r.top - 65) + 'px'; st.style.bottom = 'auto'; knob.style.transform = ''; $('#coach').classList.remove('on'); });
  z.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy), m = 46; if (l > m) { dx *= m / l; dy *= m / l; } const k = l < 7 ? 0 : Math.min(1, (Math.min(l, m) - 7) / (m - 14)) / (Math.min(l, m) || 1); joy.x = dx * k; joy.y = -dy * k; knob.style.transform = `translate(${dx}px,${dy}px)`; });
  const up = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; st.classList.remove('held'); st.style.left = st.style.top = st.style.bottom = ''; knob.style.transform = ''; };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
  const tj = $('#tjump'); tj.addEventListener('pointerdown', e => { e.preventDefault(); tjump = true; input.jumpP = true; }); tj.addEventListener('pointerup', () => tjump = false); tj.addEventListener('pointercancel', () => tjump = false); tj.addEventListener('pointerleave', () => tjump = false);
  $('#tdash').addEventListener('pointerdown', e => { e.preventDefault(); input.dashP = true; });
  const td = $('#tdive'); td.addEventListener('pointerdown', e => { e.preventDefault(); tdive = true; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) td.addEventListener(ev, () => tdive = false); }
let tdive = false;
// 다른 탭·앱으로 넘어가면 자동으로 멈춤
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') pause(); if (bgm) bgm.pause(); } else if (bgm && state !== 'pause') bgm.play().catch(() => { }); });
function readInput(dt) {
  if (botOn) { botStep(); return; }
  // 이동: 방향키 또는 WASD 둘 다. 시점: Q/E(또는 , .)와 마우스 드래그
  input.world = false; input.x = clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, -1, 1); input.y = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + joy.y, -1, 1);
  input.jump = !!keys.Space || tjump; input.dive = !!(keys.KeyC || keys.ControlLeft || keys.ControlRight) || tdive;
  const r = (keys.KeyQ || keys.Comma ? 1 : 0) - (keys.KeyE || keys.Period ? 1 : 0); if (r) { cam.yaw += r * 2.3 * dt * save.opt.sens / 100; cam.idle = 0; }
}

/* ================= 화면 ================= */
let state = 'menu', hudDirty = true, toastT = 0, tipT = 0, airShown = false, airN = -1;
function showTip(text, ms = 4800) { const t = $('#tip'); t.querySelector('span').textContent = tx(text); t.classList.add('on'); sfx('select'); clearTimeout(tipT); tipT = setTimeout(() => t.classList.remove('on'), ms); }
const SCREENS = ['menu', 'levels', 'hud', 'pause', 'result'];
function show(...on) { for (const s of SCREENS) $('#' + s).classList.toggle('on', on.includes(s)); }
const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function toast(msg, sub, ms = 1500) { if (performance.now() < titleEnd) { titleEnd = 0; $('#title').classList.remove('on'); } const t = $('#toast'); t.innerHTML = ''; t.append(msg); if (sub) { const s = document.createElement('small'); s.textContent = sub; t.append(s); } t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function updateHud(full) {
  hudDirty = false; $('#hearts').textContent = '💗'.repeat(L.lives) + '🤍'.repeat(3 - L.lives); $('#stars').textContent = `${L.got}/${L.stars.length}`; $('#score').textContent = L.score;
  if (full) {
    $('#lvname').textContent = `꿈길 ${L.idx + 1} · ${L.def.name}`;
    const mv = $('#moves'); mv.innerHTML = ''; for (const m of L.moves) { const s = document.createElement('span'); s.textContent = MOVE_KO[m]; mv.append(s); }
    const nm = L.idx ? MOVES[L.idx - 1] : null;
    $('#hint').innerHTML = (nm ? `<b>${MOVE_KO[nm]}</b> ${MOVE_HOW[nm]}<br>` : '') + '방향키 이동 · Space 점프 · 드래그 시점 · R 다시';
    $('#bottom').style.display = L.tour ? 'none' : '';
    if (isTouch() && !save.coached) { $('#coach').classList.add('on'); save.coached = 1; persist(); setTimeout(() => $('#coach').classList.remove('on'), 9000); }
    $('#tdive').classList.toggle('on', L.water.length > 0); $('#tdash').style.display = L.moves.includes('dash') ? '' : 'none';
  }
}
let crTab = 0;
function buildCreator() {
  const o = $('#opts'), sc = o.scrollTop; o.innerHTML = '';
  const sec = (title, items, key, render) => { const h = document.createElement('h3'); h.textContent = title; o.append(h); const r = document.createElement('div'); r.className = 'row'; items.forEach((it, i) => { const b = document.createElement('button'); render(b, it); if (save.look[key] === i) b.classList.add('sel'); b.onclick = () => { save.look[key] = i; persist(); buildCreator(); refreshLobbyChar(); }; r.append(b); }); o.append(r); };
  const sw = (b, c) => { b.className = 'sw'; b.style.background = '#' + c.toString(16).padStart(6, '0'); }, chip = (b, t) => { b.className = 'chip'; b.textContent = t; };
  { // 3D 캐릭터: 한 벌로 입기 + 부위별 골라 입기 + 부위별 색 + 머리 소품
    const real = save.look; let look = tryOn || real; const run = fn => { if (tryOn) { look = tryOn; fn(); } look = real; fn(); look = tryOn || real; }, row = title => { const h = document.createElement('h3'); h.textContent = title; o.append(h); const r = document.createElement('div'); r.className = 'row'; o.append(r); return r; };
    const pick = (r, label, on, fn, cls) => { const b = document.createElement('button'); if (cls) cls(b); else chip(b, label); if (on) b.classList.add('sel'); b.onclick = () => { run(fn); persist(); buildCreator(); refreshLobbyChar(); }; r.append(b); };
    // 아직 안 연 의상·소품은 별로 엶
    const buy = (price, grant) => { if (save.stars < price) { toast('별이 모자라요', `⭐ ${price}개가 필요해요 (지금 ${save.stars}개) · 꿈길에서 모아 오세요`, 2200); return false; } save.stars -= price; grant(); sfx('unlock'); toast('새 옷장이 열렸어요!', `⭐ ${price}개 사용 · 남은 별 ${save.stars}개`, 1800); return true; };
    const preview = fn => { if (!tryOn) tryOn = JSON.parse(JSON.stringify(real)); look = tryOn; fn(); look = real; sfx('select'); buildCreator(); refreshLobbyChar(); };
    const lockPick = (r, label, on, fn) => { const b = document.createElement('button'); chip(b, label); b.classList.add('lockc'); if (on) b.classList.add('try'); b.onclick = () => preview(fn); r.append(b); };
    const fitPick = (r, f, label, on, fn) => owns(f.id) ? pick(r, label, on, fn) : lockPick(r, `${on ? '👀' : '🔒'} ${label} · ⭐${PRICE[f.id]}`, on, fn);
    $('#wallet').textContent = `⭐ ${save.stars}`;
    const kind = () => { const r0 = row('캐릭터 종류'); pick(r0, '🎀 노엘 (3D)', !!look.model, () => { look.model = 'noel'; }); pick(r0, '🧸 블록 인형', !look.model, () => { look.model = ''; crTab = 0; }); };
    if (look.model) {
      look.parts = look.parts || {}; look.tints = look.tints || {}; const fits = OUTFITS.filter(f => available.has(f.id)), cur = partsOf(look);
      // 한 번에 한 묶음만 보이게(버튼이 한꺼번에 쏟아지지 않게)
      const TABS = ['👗 한 벌', ...SLOTS.map(x => x[1]), '🎀 소품', '기타'], tr = document.createElement('div'); tr.className = 'tabs';
      TABS.forEach((t, i) => { const b = document.createElement('button'); b.className = 'tab' + (i === crTab ? ' sel' : ''); b.textContent = t; b.onclick = () => { crTab = i; buildCreator(); }; tr.append(b); }); o.append(tr);
      if (tryOn) {   // 입어 보는 중: 열 때만 별을 씀
        const ids = [...new Set(Object.values(partsOf(tryOn)))].filter(id => !owns(id)), accN = tryOn.acc && !ownsAcc(tryOn.acc) ? 1 : 0, total = ids.reduce((a, id) => a + PRICE[id], 0) + accN * ACC_PRICE;
        if (!total) { save.look = tryOn; tryOn = null; persist(); return buildCreator(); }
        const bar = document.createElement('div'), ok = document.createElement('button'), no = document.createElement('button'); bar.className = 'trybar'; bar.innerHTML = `<span>👀 입어 보는 중 · 열려면 <b>⭐${total}</b> (지금 ⭐${save.stars})</span>`;
        ok.textContent = save.stars >= total ? '열고 입기' : `별 ${total - save.stars}개 더 모으기`; ok.disabled = save.stars < total; no.textContent = '벗기';
        ok.onclick = () => { save.stars -= total; for (const id of ids) save.owned.push(id); if (accN) save.ownedAcc.push(tryOn.acc); save.look = tryOn; tryOn = null; persist(); sfx('unlock'); toast('새 옷장이 열렸어요!', `⭐ ${total}개 사용 · 남은 별 ${save.stars}개`, 1800); buildCreator(); refreshLobbyChar(); };
        no.onclick = () => { tryOn = null; buildCreator(); refreshLobbyChar(); }; bar.append(ok, no); o.append(bar);
      }
      if (crTab === 0) { const r1 = row('한 벌로 입기'); for (const f of fits) fitPick(r1, f, f.name, Object.values(cur).every(v => v === f.id), () => { look.fit = f.id; look.parts = {}; look.tints = {}; }); const n = document.createElement('p'); n.className = 'cnote'; n.textContent = '위 탭에서 머리·상의·하의·신발을 따로 골라 섞어 입을 수 있어요. 꿈길에서 모은 ⭐로 새 옷을 열어요.'; o.append(n); }
      else if (crTab <= SLOTS.length) {
        const [slot, label] = SLOTS[crTab - 1], r = row(label); for (const f of fits) fitPick(r, f, f.part[slot], cur[slot] === f.id, () => { look.parts[slot] = f.id; look.tints[slot] = 0; });
        const t = tintOf(cur[slot], slot); if (t) { const rc = row('색 바꾸기'); TINTS.forEach((deg, i) => pick(rc, '', (look.tints[slot] || 0) === i, () => { look.tints[slot] = i; }, b => { b.className = 'sw'; b.style.background = tintSwatch(t, deg); b.title = '색 ' + (i + 1); })); }
      }
      else if (crTab === SLOTS.length + 1) { const r2 = row('머리 소품'); ACCS.forEach((a, i) => ownsAcc(i) ? pick(r2, a, (look.acc || 0) === i, () => { look.acc = i; }) : i === REWARD_ACC ? pick(r2, `🔒 ${a} · 꿈길 5 완주 보상`, false, () => toast('아직 잠겨 있어요', '다섯 꿈길을 모두 끝내면 받아요', 1800)) : lockPick(r2, `${(look.acc || 0) === i ? '👀' : '🔒'} ${a} · ⭐${ACC_PRICE}`, (look.acc || 0) === i, () => { look.acc = i; })); }
      else kind();
      o.scrollTop = sc; return;
    }
    kind();
  }
  sec('피부', SKIN, 'skin', sw); sec('헤어스타일', HAIRS, 'hair', chip); sec('머리 색', HAIRC, 'hairColor', sw); sec('눈', EYES, 'eyes', (b, e) => chip(b, e.n)); sec('의상', DOLL_OUTFITS, 'outfit', (b, e) => chip(b, e.n));
  o.scrollTop = sc;
}
function toMenu() { state = 'menu'; backToLobby(); $('#nick').value = save.nick; buildCreator(); show('menu'); }
function backToLobby() { musicWet(false); botOn = false; for (const id of ['#tip', '#air', '#tour', '#title']) $(id).classList.remove('on'); airShown = false; if (L) { clearLevel(); L = null; } if (player.ch) scene.remove(player.ch.g); lobby.visible = true; setTheme(LOBBY); refreshLobbyChar(); setMusic('lobby', LOBBY.chord); if (lobbyWorldOn !== true) { lobbyWorldOn = true; attachWorlds('lobby' + WK,{ start: { x: 0, y: 0, z: 0 } }); } if (document.pointerLockElement) document.exitPointerLock(); }
const MOVE_ICON = { double: '🦘', dash: '💨', swim: '🫧', glide: '🪽' };
// 별 3개 평가: 완주 1 + 별 80% 이상 1 + 숨은 별 전부 1
const rating = (got, all, b, bt) => 1 + (got >= all * .8 ? 1 : 0) + (bt && b >= bt ? 1 : 0);
function toLevels() {
  state = 'levels'; backToLobby();
  $('#lvstars').textContent = `⭐ ${save.stars}`; $('#board').classList.remove('on');
  $('#hello').textContent = `${save.nick ? save.nick + ' 님 · ' : ''}옆으로 밀어 다른 꿈길 보기 · 별을 모아 새 옷을 열어요`;
  const cards = $('#cards'); cards.innerHTML = ''; let focus = -1;
  LEVELS.forEach((d, i) => {
    const open = i < openTo(), r = save.rec[i], st = r ? rating(r.s, r.st, r.b, r.bt) : 0, b = document.createElement('div'); b.className = 'card' + (open ? '' : ' lock');
    if (open && !r && focus < 0) focus = i;
    b.innerHTML = `<div class="art" style="background-image:url(img/lv${i + 1}.jpg)"><span class="no">${i + 1}</span><span class="rate">${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i></span></div><div class="info"><div class="nm">${d.name}</div><div class="sb">${d.sub}</div><div class="meta"><span>${i ? MOVE_ICON[MOVES[i - 1]] + ' ' + MOVE_KO[MOVES[i - 1]] : '👟 걷기·점프'}</span>${r ? `<span>⭐ ${r.s}/${r.st}</span><span>💗 숨은 별 ${r.b}/${r.bt}</span>` : ''}${save.best[i] ? `<span>🏅 ${save.best[i]}점</span>` : ''}</div><div class="acts"></div></div>`;
    const go = document.createElement('button'), w = document.createElement('button');
    go.className = 'btn go'; go.textContent = open ? (r ? '▶ 다시 달리기' : '▶ 달리기') : `🔒 꿈길 ${i}을 끝내면 열려요`; go.disabled = !open; if (open) go.onclick = () => play(i);
    w.className = 'btn ghost watch'; w.textContent = '👀 구경'; w.title = '눈송이가 대신 달려요. 길을 미리 볼 수 있어요'; w.onclick = () => play(i, true);
    b.querySelector('.acts').append(go, w); cards.append(b);
  });
  const top = $('#top'); top.innerHTML = ''; const medal = ['👑', '🥈', '🥉'];
  if (!save.board.length) { const li = document.createElement('li'); li.textContent = '아직 기록이 없어요'; top.append(li); }
  save.board.forEach((r, i) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'); a.textContent = `${medal[i] || (i + 1) + '.'} ${r.n}`; b.textContent = r.p; li.append(a, b); top.append(li); });
  show('levels');
  { const c = cards.children[focus < 0 ? Math.min(LEVELS.length, openTo()) - 1 : focus]; if (c) cards.scrollLeft = c.offsetLeft - (cards.clientWidth - c.offsetWidth) / 2; }
}
$('#boardbtn').onclick = () => $('#board').classList.toggle('on'); $('#boardx').onclick = () => $('#board').classList.remove('on');
let kitDone = false; kitReady.then(() => { kitDone = true; });
function play(i, tour = false) { audioInit(); tryOn = null; if (!kitDone) { loadingOn(1); kitReady.then(() => { loadingOn(-1); play(i, tour); }); return; } if (save.look.model && !modelFail && !lookReady(save.look)) { loadingOn(1); outfitsReady.then(() => loadLook(save.look)).catch(() => { modelFail = true; }).then(() => { loadingOn(-1); play(i, tour); }); return; }
  botOn = tour; input.world = false; $('#tour').classList.toggle('on', tour); clearTimeout(tipT); $('#tip').classList.remove('on'); $('#toast').classList.remove('on'); startLevel(i, tour ? { tour: true, moves: MOVES.slice(0, i) } : {}); state = 'play'; show('hud'); setMusic('l' + (i + 1)); musicWet(false); titleCard(i); vo(tour ? 'g_tour' : 'c_go', { delay: .5, force: true }); }
let titleEnd = 0;
function titleCard(i) { titleEnd = performance.now() + 2500; $('#toast').classList.remove('on'); const t = $('#title'); t.querySelector('small').textContent = `꿈길 ${i + 1} / ${LEVELS.length}`; t.querySelector('b').textContent = LEVELS[i].name; t.querySelector('i').textContent = LEVELS[i].sub; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); clearTimeout(titleCard.h); titleCard.h = setTimeout(() => t.classList.remove('on'), 2450); }
function takeOver() { if (!botOn || !L || !L.tour) return; botOn = false; input.world = false; L.tour = false; $('#bottom').style.display = ''; L.moves = MOVES.slice(0, Math.max(L.idx, Math.min(MOVES.length, openTo() - 1))); $('#tour').classList.remove('on'); toast('이제 직접 달려요!', '', 1200); updateHud(true); }
function pause() { if (state !== 'play') return; state = 'pause'; show('hud', 'pause'); if (document.pointerLockElement) document.exitPointerLock(); }
$('#go').onclick = () => { audioInit(); save.nick = $('#nick').value.trim().slice(0, 12); persist(); const tried = !!tryOn; tryOn = null; toLevels(); if (tried) toast('입어 본 옷은 벗었어요', '꿈길에서 별을 모으면 열 수 있어요', 2400); };
$('#rand').onclick = () => {
  tryOn = null; const r = n => Math.floor(Math.random() * n), look = save.look;
  if (look.model) { const fits = OUTFITS.filter(f => available.has(f.id) && owns(f.id)); look.parts = {}; look.tints = {}; for (const [s] of SLOTS) { look.parts[s] = fits[r(fits.length)].id; look.tints[s] = r(TINTS.length); } const accs = ACCS.map((_, i) => i).filter(i => ownsAcc(i) && (i !== REWARD_ACC || save.crown)); look.acc = accs[r(accs.length)]; }
  else Object.assign(look, { skin: r(SKIN.length), hair: r(HAIRS.length), hairColor: r(HAIRC.length), eyes: r(EYES.length), outfit: r(DOLL_OUTFITS.length) });
  persist(); buildCreator(); refreshLobbyChar();
};
$('#edit').onclick = toMenu;
$('#dancebtn').onclick = () => { audioInit(); lobbyDance = !lobbyDance; $('#dancebtn').classList.toggle('sel', lobbyDance); if (lobbyDance) vo('c_jump2', { v: .8 }); };
$('#pausebtn').onclick = pause;
$('#resume').onclick = () => { state = 'play'; show('hud'); if (bgm) bgm.play().catch(() => { }); };
$('#again').addEventListener('click', () => { }); 
$('#retry').onclick = () => play(L.idx);
$('#tourtake').onclick = takeOver;
$('#tournext').onclick = () => play(L.idx + 1, true);
// 건너뛰기: 다음 체크포인트(없으면 도착 지점 앞)로. 막힌 곳에서 포기하지 않게
$('#skip').onclick = () => { if (!L) return; const cur = L.path.indexOf(L.respawnPlat), nx = L.cps.map(c => c.p).find(p => L.path.indexOf(p) > cur) || L.path[L.path.length - 2]; const c = L.cps.find(c => c.p === nx); if (c) c.on = true; L.respawnPlat = nx; L.skips = (L.skips || 0) + 1; respawn(); state = 'play'; show('hud'); if (bgm) bgm.play().catch(() => { }); toast('건너뛰었어요', '다음 지점에서 이어 가요', 1300); };
$('#quit').onclick = toLevels;
$('#next').onclick = () => play(L.idx + 1);
$('#again').onclick = () => play(L.idx);
$('#tolevels').onclick = toLevels;
$('#mute').onclick = () => { save.mute = !save.mute; persist(); if (master) master.gain.value = sfxVol(); if (bgm) bgm.muted = save.mute; $('#mute').textContent = save.mute ? '🔇' : '🔊'; };
$('#mute').textContent = save.mute ? '🔇' : '🔊';
// 설정(쉬는 화면): 음량·감도·효과
{ const o = save.opt, bind = (id, key, isCheck, after) => { const el = $(id); if (isCheck) el.checked = o[key]; else el.value = o[key]; el.addEventListener('input', () => { o[key] = isCheck ? el.checked : +el.value; persist(); if (after) after(); }); };
  bind('#oMusic', 'music', false, () => { if (bgm) bgm.volume = musicVol(); }); bind('#oSfx', 'sfx', false, () => { if (master) master.gain.value = sfxVol(); });
  bind('#oSens', 'sens'); bind('#oFx', 'fx', true); bind('#oShake', 'shake', true); bind('#oVoice', 'voice', true); { const el = $('#oAssist'); el.checked = assistOn(); el.addEventListener('input', () => { o.assist = el.checked; persist(); }); } if (!composer) $('#oFx').closest('label').style.display = 'none'; }

/* ================= 루프 ================= */
let last = performance.now(), acc = 0, T = 0, perfT = 0, perfN = 0, qLevel = 0, fxOff = false;
// 느린 기기에서는 단계적으로 화질을 낮춰 조작이 밀리지 않게 함
function lowerQuality() {
  qLevel++; const pr = renderer.getPixelRatio();
  if (qLevel === 1) { fxOff = true; renderer.setPixelRatio(Math.min(pr, 1.25)); }
  else if (qLevel === 2) { renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; sun.castShadow = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  else if (qLevel === 3) { worldRoot.visible = false; }
  else if (qLevel === 4) { renderer.setPixelRatio(.75); }
  else return;
  resize(); if (qLevel === 1) toast('화질을 맞추는 중', '기기에 맞게 부드럽게 조절했어요', 1400);
}
function frame(now, manual) {
  if (!manual) requestAnimationFrame(frame); const raw = manual ? 1 / 60 : (now - last) / 1000, dt = Math.min(.05, raw); if (!manual) last = now; T += dt;
  if (state === 'play' && raw < .5) { perfT += raw; perfN++; if (perfT > 2.5) { if (perfN / perfT < 27) lowerQuality(); perfT = perfN = 0; } }
  const P = player;
  if (L && !sim) {
    if (state === 'play') { readInput(dt); acc += dt; let n = 0; while (acc >= STEP && n < 6 && state === 'play') { physics(STEP); acc -= STEP; n++; } if (n === 6) acc = 0; }
    if (L) {
      // 캐릭터
      const sp = Math.hypot(P.vel.x, P.vel.z);
      if (sp > .6) { let d = Math.atan2(P.vel.x, P.vel.z) - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, 14 * dt); }
      P.ch.g.position.copy(P.pos); P.ch.g.rotation.y = P.yaw + (P.ch.spin || 0);
      P.sq += (1 - P.sq) * (1 - Math.exp(-11 * dt)); { const w = 1 / Math.sqrt(P.sq); P.ch.g.scale.set(w, P.sq, w); }      // 점프·착지 탄성
      if (state === 'play' && P.grounded && sp > 2.5 && !P.inWater) { P.stepT -= dt * sp / 7; if (P.stepT <= 0) { P.stepT = .29; sfx('step' + (Math.random() * 5 | 0), .9 + Math.random() * .25); crunch(.055, .07, 1500 + Math.random() * 500); burst(P.pos, 0xffffff, 2, .3, .05); } }
      if (state === 'play' && (P.dashT > 0 || P.gliding)) burst(P.pos, P.gliding ? 0xfff1b8 : 0xb9a8ff, 1, .25, .9);
      const party = state === 'result' && L.done;
      anim(P.ch, { speed: state === 'play' ? sp : 0, grounded: P.grounded || state !== 'play', vy: P.vel.y, gliding: P.gliding, water: P.inWater && !party, dance: party, beat: beatNow(), t: T }, dt);
      if (party) { let d = P.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, 2.2 * dt); cam.pitch += (.14 - cam.pitch) * Math.min(1, 2 * dt); cam.dist += (4.8 - cam.dist) * Math.min(1, 2 * dt); }
      // 카메라
      cam.idle += dt;
      // 발밑 그림자: 지금 떨어지면 어디에 닿는지 보여 줌
      { let top = -1e9; for (const pl of L.plats) if (pl.y <= P.pos.y + .05 && pl.y > top && inXZ(pl, P.pos.x, P.pos.z, 0)) top = pl.y; const on = top > -1e8 && !L.done; blob.visible = on; if (on) { const h = P.pos.y - top; blob.position.set(P.pos.x, top + .045, P.pos.z); blob.scale.setScalar(1 + Math.min(h, 8) * .09); blob.material.opacity = h > .15 ? .5 : .32; blobRing.visible = h > .15; } }
      // 쉬운 조작: 다음 발판 위에 길잡이 화살표, 막다른 끝에 서면 그쪽으로 돌아봄
      { const on = state === 'play' && assistOn() && !L.done && !L.tour, t = on ? nextPlat() : null; guide.visible = !!t && t !== P.ground; if (guide.visible) { guide.position.set(t.x, t.y + 2.5 + Math.sin(T * 4) * .18, t.z); guide.rotation.y = T * 2; }
        if (on && t && P.blockT !== undefined && L.time - P.blockT < .25) { let d = Math.atan2(-(t.x - P.pos.x), -(t.z - P.pos.z)) - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, 3.2 * dt); cam.idle = 0; } }
      // 자동 시점: 앞으로 달릴 때만 천천히 따라옴(좌우 걸음·뒷걸음 때는 고정 → 미세 조작 가능)
      if (state === 'play' && assistOn() && !input.world && !L.done && cam.idle > .8) { const t = nextPlat(), ex = t.x - P.pos.x, ez = t.z - P.pos.z; if (Math.hypot(ex, ez) > 1.2) { let d = Math.atan2(-ex, -ez) - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += clamp(d * 2, -1.3, 1.3) * dt; } }
      else if (cam.idle > (touchMode ? .7 : 1.6) && sp > 2 && state === 'play' && (input.world || input.y > .2)) { let d = Math.atan2(-P.vel.x, -P.vel.z) - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.3) cam.yaw += d * Math.min(1, (touchMode ? 1.8 : 1.1) * dt); }
      cam.t.lerp(tmpV.set(P.pos.x, P.pos.y + 1.25, P.pos.z), 1 - Math.exp(-12 * dt));
      const cp = Math.cos(cam.pitch); camera.position.set(cam.t.x + Math.sin(cam.yaw) * cp * cam.dist, cam.t.y + Math.sin(cam.pitch) * cam.dist, cam.t.z + Math.cos(cam.yaw) * cp * cam.dist);
      if (cam.shake > .002 && save.opt.shake) { camera.position.x += (Math.random() - .5) * cam.shake; camera.position.y += (Math.random() - .5) * cam.shake; cam.shake *= Math.exp(-9 * dt); }
      camera.lookAt(cam.t);
      { const f = 60 + 12 * cam.kick; cam.kick *= Math.exp(-4.5 * dt); if (Math.abs(camera.fov - f) > .05) { camera.fov += (f - camera.fov) * Math.min(1, 14 * dt); camera.updateProjectionMatrix(); } }
      // 꾸밈
      for (const s of L.stars) if (!s.got) { s.mesh.rotation.y = T * 2 + s.x; s.mesh.position.y = s.y + Math.sin(T * 2.2 + s.z) * .12; }
      L.goal.star.rotation.y = T * 1.5; L.goal.swirl.rotation.y = -T * 1.3;
      for (const c of L.cps) { c.beamT = Math.max(0, c.beamT - dt * .8); c.beam.material.opacity = (c.on ? .12 : .06) + c.beamT * .4; }
      for (const s of L.bonus) if (!s.got) { s.mesh.rotation.y = T * 1.4; s.mesh.position.y = s.y + Math.sin(T * 1.8 + s.x) * .18; }
      for (const c of L.cps) if (c.bud) { c.hop = Math.max(0, c.hop - dt * 1.1); c.bud.g.position.y = Math.abs(Math.sin(c.hop * Math.PI * 3)) * .45 * c.hop + (c.on ? 0 : Math.sin(T * 2 + c.p.z) * .015); c.bud.head.rotation.y = Math.sin(T * .9 + c.p.z) * .5; c.bud.arms[0].rotation.z = Math.sin(T * 3) * (c.on ? .35 : .08); c.bud.arms[1].rotation.z = -c.bud.arms[0].rotation.z; }
      // 안내 말풍선: 정해 둔 발판에 처음 올라서면 한 번
      { const ti = L.path.indexOf(P.lastPlat), tx = L.def.tips && L.def.tips[ti]; if (tx && !L.tipSeen[ti] && state === 'play' && performance.now() > titleEnd) { L.tipSeen[ti] = 1; showTip(tx); if (!L.tour) vo('g_l' + (L.idx + 1) + '_' + ti, { force: true, delay: .1 }); } }
      // 공기 방울
      { const show = P.inWater || P.air < .999, el = $('#air'); if (show !== airShown) { airShown = show; el.classList.toggle('on', show); } if (show) { const n = Math.ceil(P.air * 10); if (n !== airN) { airN = n; el.innerHTML = ''; for (let i = 0; i < 10; i++) { const b = document.createElement('i'); if (i >= n) b.className = 'off'; else if (n <= 3) b.className = 'warn'; el.append(b); } } } }
      for (const pl of L.movers) pl.mesh.position.set(pl.x, pl.y, pl.z); if (L.dress) L.dress.tick(dt, T);
      const uw = P.inWater ? 1 : 0, k = 1 - Math.exp(-4 * dt); scene.fog.near += ((uw ? 3 : fogBase[0]) - scene.fog.near) * k; scene.fog.far += ((uw ? 55 : fogBase[1]) - scene.fog.far) * k;
      sun.position.set(P.pos.x + 28, P.pos.y + 30, P.pos.z + 16); sun.target.position.copy(P.pos);
      dust.position.set(Math.round(P.pos.x / 25) * 25, P.pos.y + 4, Math.round(P.pos.z / 25) * 25);
      if (hudDirty) updateHud(); if (state === 'play') $('#time').textContent = fmt(L.time);
    }
  }
  if (!L) {
    const narrow = innerWidth < 820, a = Math.sin(T * .3) * .18;
    if (narrow) { camera.position.set(Math.sin(a) * 4.8, 1.7, Math.cos(a) * 4.8); camera.lookAt(0, -.75, 0); } else { camera.position.set(Math.sin(a) * 3.9, 1.2, Math.cos(a) * 3.9); camera.lookAt(1.2, 1.08, 0); }
    if (lobbyChar) { lobbyChar.g.rotation.y = (lobbyDance ? 0 : Math.sin(T * .5) * .5) + (narrow ? 0 : .25) + (lobbyChar.spin || 0); anim(lobbyChar, { speed: 0, grounded: true, vy: 0, gliding: false, water: false, lobby: true, dance: lobbyDance, beat: beatNow(), t: T }, dt); }
    sun.position.set(6, 12, 8); sun.target.position.set(0, 0, 0); dust.position.set(0, 3, 0);
  }
  for (const w of worlds) w.g.visible = !L || w.g.position.distanceTo(P.pos) < w.range;
  if (XMAS) { const a = dust.geometry.attributes.position, p = a.array; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * (1.1 + (i % 7) * .12); p[i] += Math.sin(T * .8 + i) * dt * .25; if (p[i + 1] < -25) p[i + 1] += 50; } a.needsUpdate = true; }
  else dust.rotation.y = T * .02;
  updateFx(dt); updateRings(dt); musicTick(); sky.position.copy(camera.position);
  if (manual === 2) return;      // 점검용 빠른 진행: 그리지 않고 계산만
  if (composer && save.opt.fx && !fxOff) composer.render(); else renderer.render(scene, camera);
}
const tmpV = new THREE.Vector3();

toMenu(); requestAnimationFrame(frame);
outfitsReady.then(() => { for (const id of Object.values(partsOf(save.look))) if (!save.owned.includes(id)) save.owned.push(id); if (save.look.acc && !save.ownedAcc.includes(save.look.acc)) save.ownedAcc.push(save.look.acc); if (state === 'menu') buildCreator(); });   // 이미 입고 있던 옷은 가진 것으로 침
// 점검용: 지금 화면을 큰 해상도 PNG로 개발 서버(_shots/)에 저장, 발판 번호로 순간 이동
function shot(name, w = 1600, h = 900) { return new Promise(res => { const pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (composer) { composer.setPixelRatio(1); composer.setSize(w, h); } if (composer && save.opt.fx) composer.render(); else renderer.render(scene, camera); canvas.toBlob(b => { renderer.setPixelRatio(pr); resize(); fetch('/__shot/' + name + '.png', { method: 'POST', body: b }).then(r => res(r.status)).catch(() => res(0)); }, 'image/png'); }); }
function warp(i, yaw) { const p = L.path[Math.max(0, Math.min(L.path.length - 1, i))]; player.pos.set(p.x, p.y, p.z); player.vel.set(0, 0, 0); player.lastPlat = p; cam.t.set(p.x, p.y + 1.25, p.z); if (yaw !== undefined) cam.yaw = yaw; cam.idle = 0; }
window.__game = { starsGot: () => L ? { got: L.got || 0, all: (L.stars || []).length } : { got: 0, all: 0 }, pauseQuiz: () => { if (state === 'play') state = 'quiz'; }, resumeQuiz: () => { if (state === 'quiz') state = 'play'; }, assistTarget, nextPlat, step: (n = 1, fast = true) => { for (let i = 0; i < n; i++) frame(0, fast && i < n - 1 ? 2 : true); }, shot, warp, simulate, auto: v => { botOn = v; if (!v) input.world = false; }, play, get state() { return state; }, get L() { return L; }, get worlds() { return worlds; }, get lobbyChar() { return lobbyChar; }, get bgm() { return bgm; }, get samples() { return Object.keys(bufs); }, camera, cam, player, save };
