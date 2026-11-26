// 생성 3D 캐릭터(GLB: 리깅된 메시) 로더, 옷 갈아입히기, 뼈를 직접 움직이는 동작.
//  - 의상 파일: 같은 얼굴에 옷만 다른 GLB 여러 개(OUTFITS). 뼈 이름이 모두 같음(Hips, Spine…, LeftArm…).
//  - 골라 입히기: 각 GLB의 메시를 뼈 가중치로 머리·상의·하의·신발 네 부위로 나눠, 부위마다 다른 의상에서 가져와 겹쳐 그림.
//  - 색상: 부위의 주된 색만 골라 색상환을 돌림(피부·머리색은 건드리지 않음).
//  - 소품: 머리뼈에 붙이는 작은 장식.
//  - 동작: 파일에 든 클립을 쓰지 않고, 기준 자세(A 포즈)에서 뼈마다 "몸 기준 회전"을 더하는 방식.
//          의상마다 뼈 길이·기준 각도가 조금씩 달라도 같은 동작이 나오고, 겹쳐 그린 부위들이 어긋나지 않음.
//          (실측: 이미 리깅된 GLB를 다시 리깅해 받은 동작 파일은 자세가 망가져 쓸 수 없었음 — 2026-11-20)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT_K = 1.0125, BASE = 'santa';
export const SLOTS = [['head', '머리·모자'], ['top', '상의'], ['bottom', '하의'], ['shoes', '신발']];
// part: 부위별 이름. tint: 부위별 주색 {h=색상(도), w=허용 폭, s=최소 채도} — 없으면 그 부위는 색 바꾸기 미지원
const T = (h, w, s) => ({ h, w, s });
export const OUTFITS = [
  { id: 'santa', name: '🎅 산타 패딩', file: 'characters/noel.glb', part: { head: '빨간 방울모자', top: '산타 패딩', bottom: '청록 레깅스', shoes: '끈 부츠' }, tint: { head: T(0, 13, .55), top: T(0, 13, .55), bottom: T(0, 13, .55) } },
  { id: 'rudolph', name: '🦌 루돌프 후디', file: 'characters/noel_rudolph.glb', part: { head: '사슴 후드', top: '루돌프 후디', bottom: '갈색 레깅스', shoes: '털 부츠' }, tint: {} },
  { id: 'elf', name: '🧝 엘프', file: 'characters/noel_elf.glb', part: { head: '엘프 모자', top: '엘프 튜닉', bottom: '줄무늬 레깅스', shoes: '방울 신발' }, tint: { head: T(125, 40, .3), top: T(125, 40, .3), bottom: T(0, 14, .5), shoes: T(125, 40, .3) } },
  { id: 'snow', name: '⛄ 눈사람 니트', file: 'characters/noel_snow.glb', part: { head: '하늘 비니', top: '눈사람 니트', bottom: '회색 레깅스', shoes: '눈 부츠' }, tint: { head: T(205, 32, .22), top: T(205, 32, .22) } },
  { id: 'tree', name: '🎄 트리 원피스', file: 'characters/noel_tree.glb', part: { head: '별 머리핀', top: '트리 원피스', bottom: '트리 치마·타이츠', shoes: '버클 부츠' }, tint: { top: T(130, 42, .28), bottom: T(130, 42, .28) } },
  { id: 'hoodie', name: '💜 라벤더 후디', file: 'characters/noel_hoodie.glb', part: { head: '별 핀', top: '라벤더 후디', bottom: '와이드 청바지', shoes: '운동화' }, tint: { top: T(262, 34, .14), bottom: T(213, 28, .16) } },
  { id: 'hanbok', name: '🌸 한복', file: 'characters/noel_hanbok.glb', part: { head: '댕기 리본', top: '저고리(짧은 윗옷)', bottom: '분홍 치마', shoes: '꽃신' }, tint: { bottom: T(338, 24, .16), shoes: T(338, 24, .16) } }
];
export const TINTS = [0, 30, 60, 130, 175, 215, 265, 310];          // 색상환을 돌리는 각도
export const ACCS = ['없음', '🐰 토끼 귀', '🦌 사슴 뿔', '👑 왕관', '⭐ 별 머리띠', '🎧 헤드폰', '🎀 큰 리본', '🌟 별 왕관'];
export const REWARD_ACC = 7;                                          // 다섯 꿈길을 모두 끝내면 받는 소품
export const available = new Set();                                   // 실제로 파일이 있는 의상
export const ready = Promise.all(OUTFITS.map(o => fetch(o.file, { method: 'HEAD' }).then(r => { if (r.ok) available.add(o.id); }).catch(() => { })));
const byId = id => OUTFITS.find(x => x.id === id);
// 저장된 꾸밈 값에서 부위별 의상을 읽음(없으면 전체 의상 fit을 따름)
export const partsOf = look => { const fit = byId(look.fit) && available.has(look.fit) ? look.fit : BASE, p = look.parts || {}, r = {}; for (const [s] of SLOTS) r[s] = byId(p[s]) && available.has(p[s]) ? p[s] : fit; return r; };

const cache = {}, loaded = {}, texCache = {};
let targetHeadY = 0;
// 뼈 → 큰 갈래: 0 머리·목, 1 팔(어깨~손), 2 몸통·다리, 3 발
const REGION = n => /head|neck/i.test(n) ? 0 : /shoulder|arm|hand/i.test(n) ? 1 : /foot|toe/i.test(n) ? 3 : 2;
// 의상마다 잰 옷자락 높이(머리뼈 높이를 1로 본 비율, 발바닥 = 0). hem = 윗옷 아랫단, boot = 신발 윗단.
//   뼈 가중치로만 자르면 엉덩이를 덮는 니트·원피스가 허리에서 끊겨 보이므로(2026-11-20 사용자 지적) 실제 옷자락 높이로 자름.
//   waist = 하의로 입을 때 그 옷이 시작되는 높이(원피스 치마처럼 윗옷 자락보다 위에서 시작하는 경우만 따로 적음)
const CUT = { santa: { hem: .475, boot: .285 }, rudolph: { hem: .525, boot: .245 }, elf: { hem: .425, boot: .175 }, snow: { hem: .475, boot: .265 }, tree: { hem: .385, boot: .195, waist: .64 }, hoodie: { hem: .57, boot: .135 }, hanbok: { hem: .77, boot: .075 } };
const OV = .014, TUCK = .1;   // 겹치는 폭(이음매 틈 방지), 윗옷 속으로 넣어 입는 깊이
const INNER = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: .92, side: THREE.DoubleSide });   // 짧은 윗옷 아래로 보이는 흰 속옷

function measure(gltf) {
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene), info = { minY: box.min.y, headY: (box.max.y - box.min.y) * .7 }, v = new THREE.Vector3();
  gltf.scene.traverse(o => { if (o.isBone && /^head$/i.test(o.name)) info.headY = o.getWorldPosition(v).y - box.min.y; if (o.isSkinnedMesh && !info.mesh) info.mesh = o; });
  // 삼각형을 부위별로 나눔: 꼭짓점마다 가장 센 뼈 → 부위, 삼각형은 다수결
  const m = info.mesh; if (m) {
    const geo = m.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, reg = new Uint8Array(si.count), boneReg = m.skeleton.bones.map(b => REGION(b.name));
    for (let i = 0; i < si.count; i++) { let bi = si.getX(i), bw = sw.getX(i); if (sw.getY(i) > bw) { bw = sw.getY(i); bi = si.getY(i); } if (sw.getZ(i) > bw) { bw = sw.getZ(i); bi = si.getZ(i); } if (sw.getW(i) > bw) bi = si.getW(i); reg[i] = boneReg[bi] ?? 1; }
    const idx = geo.index ? geo.index.array : Uint32Array.from({ length: si.count }, (_, i) => i), nT = idx.length / 3, cat = new Uint8Array(nT), ty = new Float32Array(nT);
    // 꼭짓점 높이(기준 자세, 발바닥 0 ~ 머리뼈 1)
    // 머리뼈·정수리뼈 위치(소품 치수의 기준)
    let hb = null, he = null; gltf.scene.traverse(o => { if (o.isBone) { if (/^head$/i.test(o.name)) hb = o.getWorldPosition(new THREE.Vector3()); if (/head_end/i.test(o.name)) he = o.getWorldPosition(new THREE.Vector3()); } });
    const hv = [];
    m.skeleton.update(); const vy = new Float32Array(si.count); for (let i = 0; i < si.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); vy[i] = (v.y - info.minY) / info.headY; if (reg[i] === 0 && hb) hv.push(v.x - hb.x, v.y - hb.y, v.z - hb.z); }
    // 머리(모자·머리카락 포함) 겉모양: 귀 높이의 반폭, 가로 9칸의 윗선, 앞뒤 중심. 소품을 모자 위·귀 옆에 얹는 데 씀
    if (hb && hv.length) {
      const H = he ? Math.max(.05, he.y - hb.y) : info.headY * .5, earY = H * .42; let w = 0, zs = 0, zn = 0;
      for (let i = 0; i < hv.length; i += 3) { if (Math.abs(hv[i + 1] - earY) < H * .1) w = Math.max(w, Math.abs(hv[i])); if (hv[i + 1] > earY) { zs += hv[i + 2]; zn++; } }
      const prof = new Array(9).fill(earY); for (let i = 0; i < hv.length; i += 3) { const b = Math.round((hv[i] / (w || 1) + 1) * 4); if (b >= 0 && b < 9) prof[b] = Math.max(prof[b], hv[i + 1]); }
      info.head = { w, earY, prof, zc: zn ? zs / zn : 0 };
    }
    for (let t = 0; t < nT; t++) { const i = t * 3, a = reg[idx[i]], b = reg[idx[i + 1]], c = reg[idx[i + 2]]; cat[t] = a === b || a === c ? a : b === c ? b : a; ty[t] = (vy[idx[i]] + vy[idx[i + 1]] + vy[idx[i + 2]]) / 3; }
    info.tri = { idx, cat, y: ty, n: nT };
  }
  return info;
}

async function loadFile(id) {
  const o = byId(id); if (!o) throw new Error('모르는 의상: ' + id);
  if (!cache[id]) cache[id] = new GLTFLoader().loadAsync(o.file).then(gltf => { gltf.info = measure(gltf); return gltf; });
  return cache[id];
}
// 의상 하나를 쓸 수 있게 준비. 머리뼈 높이를 기본 의상에 맞춰, 부위를 섞어도 목·허리·발목이 이어지게 함
export async function loadOutfit(id) {
  const base = await loadFile(BASE); if (!targetHeadY) targetHeadY = base.info.headY * HEIGHT_K;
  const g = id === BASE ? base : await loadFile(id);
  g.info.scale = targetHeadY / (g.info.headY || 1); g.info.yOff = -g.info.minY * g.info.scale;
  loaded[id] = g; return g;
}
export const isLoaded = id => !!loaded[id];
export const headUnit = () => targetHeadY;
export const loadLook = look => Promise.all([...new Set(Object.values(partsOf(look)))].map(loadOutfit));
export const lookReady = look => Object.values(partsOf(look)).every(isLoaded);

// 주색만 색상환을 돌린 텍스처(여러 부위의 색 변경을 한 번에 적용)
function tinted(map, key, jobs) {
  if (texCache[key]) return texCache[key];
  const img = map.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn; if (dl < .04) continue;
    const s = dl / mx; let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; h *= 60; if (h < 0) h += 360;
    for (const j of jobs) {
      if (s < j.s) continue; let dh = Math.abs(h - j.h); if (dh > 180) dh = 360 - dh; if (dh > j.w) continue;
      const k = dh > j.w * .7 ? (j.w - dh) / (j.w * .3) : 1, nh = ((h + j.deg * k) % 360 + 360) % 360, cc = mx * s, xx = cc * (1 - Math.abs((nh / 60) % 2 - 1)), m = mx - cc, sec = Math.floor(nh / 60);
      const [R, G, B] = sec === 0 ? [cc, xx, 0] : sec === 1 ? [xx, cc, 0] : sec === 2 ? [0, cc, xx] : sec === 3 ? [0, xx, cc] : sec === 4 ? [xx, 0, cc] : [cc, 0, xx];
      p[i] = (R + m) * 255; p[i + 1] = (G + m) * 255; p[i + 2] = (B + m) * 255; break;
    }
  }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.channel = map.channel; t.anisotropy = 4;
  return texCache[key] = t;
}
export const tintOf = (outfitId, slot) => (byId(outfitId) || {}).tint?.[slot] || null;
export const tintSwatch = (t, deg) => `hsl(${(t.h + deg) % 360} 68% 56%)`;

// 머리 소품(미터 단위, 원점 = 머리뼈, +z = 얼굴 쪽). H = 지금 쓴 모자·머리카락의 겉모양 치수:
//   w 귀 높이 반폭, earY 귀 높이, top(f) 가로 위치 f(-1~1)에서의 윗선 높이, crown 모자 몸통 꼭대기(방울 제외), zc 앞뒤 중심
function buildAcc(i, H) {
  const g = new THREE.Group(), mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o }), M = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const gold = mat(0xffd24a, { emissive: 0xffa800, emissiveIntensity: .5, roughness: .3, metalness: .5 }), z = H.zc, w = H.w;
  // 머리(모자) 위를 넘어가는 띠: 귀에서 귀까지 반타원. 방울을 피해 살짝 뒤로 기울임
  const band = (r, color, lift = .03, tilt = -.16) => { const pts = [], ry = H.crown - H.earY + lift, rx = w + .03; for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI; pts.push(new THREE.Vector3(-Math.cos(a) * rx, Math.sin(a) * ry, 0)); } const b = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, r, 8), mat(color)); b.castShadow = true; const piv = new THREE.Group(); piv.position.set(0, H.earY, z); piv.rotation.x = tilt; piv.add(b); g.add(piv); return piv; };
  if (i === 1) for (const s of [-1, 1]) { const x = s * w * .45, y = H.top(s * .45) + .1; const e = M(new THREE.CapsuleGeometry(.05, .26, 6, 12), mat(0xffffff, { roughness: .9 }), x, y, z - .02); e.rotation.z = -s * .22; e.scale.z = .55; const n = M(new THREE.CapsuleGeometry(.028, .2, 4, 10), mat(0xffb3c7), x, y, z + .012); n.rotation.z = -s * .22; n.scale.z = .4; }
  if (i === 2) for (const s of [-1, 1]) { const br = mat(0x7a5232, { roughness: .8 }), x = s * w * .5, y = H.top(s * .5) - .02; M(new THREE.CylinderGeometry(.018, .026, .22, 8), br, x, y + .1, z).rotation.z = -s * .45; M(new THREE.CylinderGeometry(.013, .018, .12, 8), br, x + s * .07, y + .16, z).rotation.z = -s * 1.15; M(new THREE.CylinderGeometry(.013, .018, .11, 8), br, x + s * .01, y + .2, z).rotation.z = s * .25; }
  if (i === 3) { const y = H.crown; M(new THREE.CylinderGeometry(.1, .085, .07, 20, 1, true), gold, 0, y + .03, z).material.side = THREE.DoubleSide; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; M(new THREE.ConeGeometry(.026, .07, 8), gold, Math.sin(a) * .095, y + .095, Math.cos(a) * .095 + z); M(new THREE.SphereGeometry(.014, 8, 8), mat(k % 2 ? 0xff5a7a : 0x6ac8ff, { emissive: k % 2 ? 0xff5a7a : 0x6ac8ff, emissiveIntensity: .6 }), Math.sin(a) * .1, y + .03, Math.cos(a) * .1 + z); } }
  if (i === 4) { const piv = band(.012, 0xffffff, .02, -.1); for (const s of [-1, 1]) { const a = Math.PI / 2 - s * .62, rx = w + .03, ry = H.crown - H.earY + .02, st = new THREE.Mesh(new THREE.OctahedronGeometry(.055), gold); st.position.set(Math.cos(a) * rx, Math.sin(a) * ry + .1, 0); st.scale.set(1, 1.35, .45); st.castShadow = true; piv.add(st); const sp = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .1, 6), mat(0xdddddd)); sp.position.set(Math.cos(a) * rx, Math.sin(a) * ry + .04, 0); piv.add(sp); } }
  if (i === 5) { band(.017, 0x3a3a48); for (const s of [-1, 1]) { const x = s * (w + .03); const cup = M(new THREE.CylinderGeometry(.08, .08, .06, 22), mat(0xff8fb3), x, H.earY, z); cup.rotation.z = Math.PI / 2; M(new THREE.CylinderGeometry(.055, .055, .066, 22), mat(0xffffff), x + s * .004, H.earY, z).rotation.z = Math.PI / 2; M(new THREE.TorusGeometry(.072, .018, 8, 20), mat(0x3a3a48), x - s * .028, H.earY, z).rotation.y = Math.PI / 2; } }
  if (i === 7) {   // 별 왕관: 금테 + 머리 위에 떠서 빛나는 큰 별
    const y = H.crown, glowM = mat(0xfff0a0, { emissive: 0xffc83d, emissiveIntensity: 1.6, roughness: .25 });
    M(new THREE.CylinderGeometry(.115, .1, .06, 24, 1, true), gold, 0, y + .03, z).material.side = THREE.DoubleSide;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; M(new THREE.ConeGeometry(.024, .06, 8), gold, Math.sin(a) * .108, y + .085, Math.cos(a) * .108 + z); }
    const sh = new THREE.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? .05 : .115, a = k / 10 * Math.PI * 2 + Math.PI / 2; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
    const sg = new THREE.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }); sg.center(); M(sg, glowM, 0, y + .27, z);
  }
  if (i === 6) { const rb = mat(0xff5a8a, { roughness: .5 }), x = w * .5, y = H.top(.5) + .02; for (const s of [-1, 1]) { const l = M(new THREE.SphereGeometry(.085, 14, 10), rb, x + s * .085, y + .03, z + .02); l.scale.set(1, .7, .4); l.rotation.z = s * .35; } M(new THREE.SphereGeometry(.035, 10, 8), rb, x, y + .025, z + .03); }
  return g;
}

// ── 동작 ───────────────────────────────────────────────────────────────
// 뼈 이름 → 몸 기준 회전 [앞뒤 숙임 rx, 좌우 돌림 ry, 옆으로 기울임 rz] (라디안). 캐릭터는 +z를 보고, 왼팔이 +x 쪽.
//   rx>0 = 앞으로 숙임 / 팔다리를 뒤로.  rz>0 = (정면에서 볼 때) 반시계 → 왼팔 들기, 오른팔 내리기.
const BONES = ['Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
const sin = Math.sin, cos = Math.cos, PI = Math.PI;

// 춤: b = 음악의 박자 위치(실수). 8박마다 동작이 바뀜 — 번갈아 손 들기 → 두 팔 머리 위로 흔들기 → 트위스트 → 빙글 돌고 만세
function dance(set, b, DOWN) {
  const seg = Math.floor(b / 8) % 4, s1 = sin(b * PI), bounce = Math.abs(sin(b * PI)), up = Math.max(0, s1), dn = Math.max(0, -s1);
  let dy = .02 - bounce * .05, spin = 0;
  set('LeftLeg', bounce * .35); set('RightLeg', bounce * .35); set('LeftUpLeg', -bounce * .18); set('RightUpLeg', -bounce * .18);      // 박자마다 무릎 반동
  set('Hips', 0, 0, s1 * .1); set('Spine01', 0, 0, -s1 * .08); set('Head', 0, s1 * .12, s1 * .1);
  if (seg === 0) { set('LeftArm', -.2 * up, 0, -DOWN + 2.1 * up); set('RightArm', -.2 * dn, 0, DOWN - 2.1 * dn); set('LeftForeArm', -.5 * (1 - up)); set('RightForeArm', -.5 * (1 - dn)); }
  else if (seg === 1) { set('LeftArm', 0, 0, 1.95 + s1 * .3); set('RightArm', 0, 0, -1.95 + s1 * .3); set('LeftForeArm', 0, 0, s1 * .3); set('RightForeArm', 0, 0, s1 * .3); set('Spine', 0, 0, s1 * .1); }
  else if (seg === 2) { set('Spine', .08, s1 * .4); set('Hips', 0, -s1 * .3); set('LeftArm', s1 * .6, 0, -DOWN + .25); set('RightArm', -s1 * .6, 0, DOWN - .25); set('LeftForeArm', -1.3); set('RightForeArm', -1.3); set('LeftUpLeg', -up * .5); set('LeftLeg', up * .8); set('RightUpLeg', -dn * .5); set('RightLeg', dn * .8); }
  else { const q = b % 4; if (q < 1) { spin = q * PI * 2; dy += sin(q * PI) * .2; set('LeftArm', 0, 0, .9); set('RightArm', 0, 0, -.9); } else { const e = Math.abs(sin((q - 1) * PI)); set('LeftArm', -.1, 0, -DOWN + 2.2 * e); set('RightArm', -.1, 0, DOWN - 2.2 * e); dy += e * .06; } }
  return [dy, spin];
}

function targetPose(ch, st, dt, out) {
  out.fill(0); const set = (n, rx, ry = 0, rz = 0) => { const i = BI[n] * 3; out[i] += rx; out[i + 1] += ry; out[i + 2] += rz; }, t = st.t;
  const DOWN = .62;                                   // A 포즈에서 팔을 몸 쪽으로 내리는 각
  let dy = 0, tilt = 0; ch.spinT = 0;
  if (st.dance) { const r = dance(set, st.beat || 0, DOWN); ch.dyT = r[0]; ch.tiltT = 0; ch.spinT = r[1]; return; }
  if (st.water) {            // 헤엄: 몸을 눕히고 팔을 번갈아 젓고 발차기
    tilt = 1.05; const k = t * 4.2;
    set('LeftArm', -2.45 + sin(k) * .85, 0, -.35); set('RightArm', -2.45 + sin(k + PI) * .85, 0, .35); set('LeftForeArm', -.25); set('RightForeArm', -.25);
    set('LeftUpLeg', sin(t * 9) * .34); set('RightUpLeg', -sin(t * 9) * .34); set('LeftLeg', .22); set('RightLeg', .22); set('neck', -.3); set('Head', -.5);
  } else if (!st.grounded) {
    if (st.gliding) { tilt = .5; set('LeftArm', 0, 0, .7); set('RightArm', 0, 0, -.7); set('LeftUpLeg', .22); set('RightUpLeg', .3); set('LeftLeg', .2); set('RightLeg', .35); set('Head', -.35); }
    else if (st.vy > 1) { set('LeftArm', -.35, 0, .55); set('RightArm', -.35, 0, -.55); set('LeftUpLeg', -.95); set('LeftLeg', 1.3); set('RightUpLeg', -.2); set('RightLeg', .55); set('Spine01', -.06); set('Head', -.12); }
    else { const f = sin(t * 13) * .12; set('LeftArm', 0, 0, .28 + f); set('RightArm', 0, 0, -.28 + f); set('LeftUpLeg', -.3); set('LeftLeg', .45); set('RightUpLeg', .12); set('RightLeg', .5); set('Head', .12); }
  } else if (st.speed > .6) {   // 달리기
    ch.phase += st.speed * dt * 1.55; const p = ch.phase, a = Math.min(1, st.speed / 5.5);
    set('LeftUpLeg', -sin(p) * .95 * a); set('LeftLeg', (Math.max(0, sin(p - 1.15)) * 1.3 + .1) * a); set('RightUpLeg', sin(p) * .95 * a); set('RightLeg', (Math.max(0, sin(p + PI - 1.15)) * 1.3 + .1) * a);
    set('LeftFoot', -Math.max(0, sin(p)) * .3 * a); set('RightFoot', -Math.max(0, -sin(p)) * .3 * a);
    set('LeftArm', sin(p) * .85 * a, 0, -DOWN); set('RightArm', -sin(p) * .85 * a, 0, DOWN); set('LeftForeArm', -1.05 * a); set('RightForeArm', -1.05 * a);
    set('Spine', .16 * a, sin(p) * .1 * a); set('Hips', 0, -sin(p) * .1 * a, sin(p * 2) * .02); set('Head', -.1 * a, -sin(p) * .05);
    dy = (Math.abs(sin(p)) * .06 - .03) * a; tilt = .06 * a;
  } else {                       // 서 있기(대기). 꾸미기 화면에서는 주기적으로 손 흔들기·만세
    set('LeftArm', 0, 0, -DOWN); set('RightArm', 0, 0, DOWN); set('LeftForeArm', -.12); set('RightForeArm', -.12);
    set('Spine01', sin(t * 2) * .022); set('Hips', 0, 0, sin(t * .8) * .03); set('Head', sin(t * 1.3) * .03, sin(t * .7) * .16, sin(t * .9) * .06); dy = sin(t * 2) * .004;
    if (st.lobby) {
      const u = t % 9;
      if (u < 2.8) { const e = Math.min(1, u / .3, (2.8 - u) / .3); set('RightArm', -.2 * e, 0, -(DOWN + 1.75) * e); set('RightForeArm', 0, 0, (sin(t * 11) * .45 + .35) * e); set('Head', 0, .12 * e, .16 * e); set('Spine01', 0, 0, .06 * e); dy += Math.abs(sin(t * 5.5)) * .025 * e; }
      else if (u > 5 && u < 6.4) { const w = (u - 5) / 1.4, e = sin(w * PI); set('LeftArm', -.15 * e, 0, (DOWN + 1.55) * e); set('RightArm', -.15 * e, 0, -(DOWN + 1.55) * e); set('LeftUpLeg', -.35 * e); set('LeftLeg', .7 * e); set('RightUpLeg', -.1 * e); set('RightLeg', .35 * e); set('Head', -.15 * e); dy += e * .16; }
    }
  }
  ch.dyT = dy; ch.tiltT = tilt;
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qd = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
function applyPose(layer, pose, dy) {
  for (const b of layer.bones) {
    const wp = b.parent ? b.parent.w : layer.rootW;                 // 부모의 새 방향(몸 기준)
    b.w.copy(wp).multiply(b.restLocal);                            // 기준 자세 그대로였다면 가졌을 방향
    if (b.pi >= 0) { const i = b.pi * 3, sx = layer.flip ? -1 : 1; if (pose[i] || pose[i + 1] || pose[i + 2]) { eu.set(pose[i], pose[i + 1] * sx, pose[i + 2] * sx); qd.setFromEuler(eu); b.w.premultiply(qd); } }
    b.bone.quaternion.copy(qa.copy(wp).invert().multiply(b.w));
  }
  if (layer.hips) layer.hips.bone.position.y = layer.hips.restY + dy / layer.unit;
}

// 부위별로 고른 의상을 겹쳐 한 캐릭터로 만듦(같은 의상에서 온 부위는 한 번만 그림)
export function makeModelChar(look) {
  const parts = partsOf(look); if (!Object.values(parts).every(isLoaded)) return null;
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; const layers = [], tints = look.tints || {};
  for (const id of new Set(Object.values(parts))) {
    const gltf = loaded[id], info = gltf.info, o = byId(id), inner = SkeletonUtils.clone(gltf.scene), mine = SLOTS.map(([s], i) => parts[s] === id ? i : -1).filter(i => i >= 0);
    inner.scale.setScalar(info.scale); inner.position.y = info.yOff;
    const jobs = mine.map(i => { const s = SLOTS[i][0], t = o.tint[s], deg = TINTS[tints[s] || 0] || 0; return t && deg ? { ...t, deg } : null; }).filter(Boolean), tkey = id + '|' + jobs.map(j => j.h + ':' + j.deg).join(',');
    inner.traverse(m => {
      if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false;
      const mt = m.material = m.material.clone(); mt.side = mine.length < 4 ? THREE.DoubleSide : THREE.FrontSide; mt.transparent = false; mt.depthWrite = true;
      if (jobs.length && mt.map && mt.map.image) mt.map = tinted(mt.map, tkey, jobs);
      if (m.isSkinnedMesh && info.tri && mine.length < 4) {
        // 이 의상에서 가져올 삼각형만 고름: 머리 = 머리·목 뼈, 윗옷 = 팔 + 옷자락 위, 하의 = 옷자락 아래 ~ 신발 위, 신발 = 그 아래
        const T = info.tri, cA = CUT[parts.top] || CUT[BASE], cB = CUT[parts.bottom] || CUT[BASE], cC = CUT[parts.shoes] || CUT[BASE];
        const isH = parts.head === id, isT = parts.top === id, isB = parts.bottom === id, isS = parts.shoes === id;
        const botHi = isT ? cB.hem : Math.min(cB.waist ?? cB.hem, cA.hem + TUCK) + OV, innerHi = cA.hem + OV, shoeHi = Math.max(cC.boot, isB ? 0 : cB.boot + OV), main = [], inner = [];
        for (let t = 0; t < T.n; t++) {
          const c = T.cat[t], y = T.y[t]; let k = 0;
          if (c === 0) k = isH ? 1 : 0;
          else if (c === 1) k = isT ? 1 : 0;
          else if (isT && y >= cA.hem) k = 1;
          else if (isB && y < botHi && y >= cB.boot) k = 1;
          else if (isB && !isT && c === 2 && y >= botHi && y < innerHi) k = 2;          // 윗옷이 더 짧을 때 그 사이를 흰 속옷으로 메움
          else if (isS && y < shoeHi) k = 1;
          if (k) { const a = k === 1 ? main : inner, i = t * 3; a.push(T.idx[i], T.idx[i + 1], T.idx[i + 2]); }
        }
        const src = m.geometry, geo = new THREE.BufferGeometry(); for (const k in src.attributes) geo.setAttribute(k, src.attributes[k]);
        const idx = new Uint32Array(main.length + inner.length); idx.set(main, 0); idx.set(inner, main.length); geo.setIndex(new THREE.BufferAttribute(idx, 1));
        geo.addGroup(0, main.length, 0); if (inner.length) geo.addGroup(main.length, inner.length, 1);
        m.geometry = geo; m.material = [mt, INNER];
      }
    });
    g.add(inner); inner.updateMatrixWorld(true);
    // 뼈를 부모→자식 순서로 모으고 기준 자세를 기억
    const layer = { inner, bones: [], rootW: new THREE.Quaternion(), hips: null, unit: 1, flip: false, head: parts.head === id }, map = new Map(), v = new THREE.Vector3();
    inner.traverse(b => { if (!b.isBone) return; const e = { bone: b, parent: map.get(b.parent) || null, restLocal: b.quaternion.clone(), w: new THREE.Quaternion(), pi: BI[b.name] ?? -1 }; map.set(b, e); layer.bones.push(e);
      if (!e.parent) { b.parent.getWorldQuaternion(layer.rootW); b.parent.getWorldScale(v); layer.unit = v.y || 1; layer.hips = { bone: b, restY: b.position.y }; }
      if (b.name === 'LeftArm') layer.flip = b.getWorldPosition(v).x < 0; });
    layers.push(layer);
  }
  if (look.acc) {      // 머리 부위를 가진 겹의 머리뼈에 소품 달기
    const L0 = layers.find(l => l.head) || layers[0]; let head = null, top = null; L0.inner.traverse(b => { if (b.isBone) { if (/^head$/i.test(b.name)) head = b; if (/head_end/i.test(b.name)) top = b; } });
    const hi = loaded[parts.head].info, hd = hi.head;
    if (head && hd) {
      const k = hi.scale, pr = hd.prof.map(v => v * k), H = { w: hd.w * k, earY: hd.earY * k, zc: hd.zc * k, top: f => { const x = (Math.max(-1, Math.min(1, f)) + 1) * 4, i0 = Math.floor(x), t = x - i0; return pr[i0] * (1 - t) + pr[Math.min(8, i0 + 1)] * t; }, crown: Math.max(pr[3], pr[5]) };
      const a = buildAcc(look.acc, H), ws = new THREE.Vector3(), wq = new THREE.Quaternion(); head.getWorldScale(ws); head.getWorldQuaternion(wq); a.scale.setScalar(1 / (ws.x || 1)); a.quaternion.copy(wq).invert(); head.add(a);
    }
  }
  return { g, layers, isModel: true, phase: 0, pose: new Float32Array(BONES.length * 3), tgt: new Float32Array(BONES.length * 3), dy: 0, dyT: 0, tiltT: 0 };
}

export function animateModel(ch, st, dt) {
  targetPose(ch, st, dt, ch.tgt);
  const k = 1 - Math.exp(-14 * dt); for (let i = 0; i < ch.pose.length; i++) ch.pose[i] += (ch.tgt[i] - ch.pose[i]) * k;
  ch.dy += (ch.dyT - ch.dy) * k; ch.spin = ch.spinT || 0;
  for (const l of ch.layers) applyPose(l, ch.pose, ch.dy);
  ch.g.rotation.x += (ch.tiltT - ch.g.rotation.x) * Math.min(1, 9 * dt);
}
