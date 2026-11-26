// 크리스마스 에디션의 꿈길 꾸밈: 발판을 "물건"으로(눈 덮인 지붕·선물 상자·얼음 기둥·열차 지붕·구름),
// 길 주변을 마을·숲·등불로 채움. 충돌 판정(js/levels.js의 발판 수치)은 건드리지 않고 겉모습만 만듦.
// 발판 윗면 높이는 항상 p.y 와 정확히 같아야 함(발이 뜨거나 묻히지 않게).
import * as THREE from 'three';
import { Batch } from './props.js';

const SNOW = 0xe6eef9, SNOW_S = 0xc6d6ee, WOOD = 0xc67a45, WOOD_D = 0x8f4e2b, RED = 0xdb4a3f, WHITE = 0xf3f1ee, GREEN = 0x1f7a52, GOLD = 0xe9ac5c, ICE = 0xc4ebff, ICE_D = 0x82bfe9, PINK = 0xff9ebb, SKYB = 0x74c0ee, WARM = 0xffbe5c, DARK = 0x3a2418;
const PRES = [[WHITE, RED], [GREEN, GOLD], [RED, WHITE], [PINK, WHITE], [SKYB, WHITE], [GOLD, RED]];
const TREES = ['tree-snow-a', 'tree-snow-b', 'tree-snow-c', 'tree', 'tree-snow-a', 'tree-decorated-snow'];
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const PI = Math.PI;

// 눈 덮인 나무 마루(윗면 = y)
function deck(B, x, y, z, w, d, body = WOOD_D) { B.box(w + .26, .2, d + .26, SNOW, x, y - .1, z).box(w + .08, .14, d + .08, SNOW_S, x, y - .27, z).box(w, .42, d, body, x, y - .55, z); }
// 선물 상자(윗면 = y, 높이 h). 리본은 윗면과 같은 높이로 깔아 걸리적거리지 않음
function present(B, x, y, z, w, h, d, k, round) {
  const [c1, c2] = PRES[((k % PRES.length) + PRES.length) % PRES.length], lid = Math.min(.3, h * .3), bh = h - lid;
  if (round) { const r = w / 2 + .1; B.cyl(r - .08, r - .16, bh, c1, x, y - lid - bh / 2, z, 20).cyl(r + .06, r + .06, lid, c1, x, y - lid / 2, z, 20); for (const ry of [0, PI / 2]) B.box(r * 2 + .14, .04, .55, c2, x, y - .015, z, { ry }).box(r * 2 + .16, h, .5, c2, x, y - h / 2 - .02, z, { ry, sy: .98, sz: .9 }); return; }
  B.box(w - .1, bh, d - .1, c1, x, y - lid - bh / 2, z).box(w + .12, lid, d + .12, c1, x, y - lid / 2, z)
    .box(w + .16, .04, .6, c2, x, y - .015, z).box(.6, .04, d + .16, c2, x, y - .015, z).box(.6, h - .02, d + .18, c2, x, y - h / 2 - .02, z).box(w + .18, h - .02, .6, c2, x, y - h / 2 - .02, z);
}
// 선물 탑: 땅(gy)에서 발판(y)까지 선물을 쌓아 받침
function tower(B, x, y, z, w, d, gy, k) { const H = y - gy, n = Math.max(1, Math.round(H / 2.7)), hh = H / n; for (let j = 0; j < n; j++) { const f = 1 + (n - 1 - j) * .16; present(B, x, gy + (j + 1) * hh, z, w * f, hh, d * f, k + j); } }
// 통나무집: 땅에서 발판 바로 아래까지 벽 모듈을 타일처럼 붙임. 발판이 곧 눈 덮인 지붕
function cabin(B, x, topY, z, w, d, gy, seed) {
  const H = topY - gy; if (H < 1.5) { B.box(w, H, d, WOOD_D, x, gy + H / 2, z); return; }
  const st = Math.max(1, Math.round(H / 2.5)), s = H / st, sz = Math.min(s, 1.5);
  B.box(w - sz * .5, H, d - sz * .5, DARK, x, gy + H / 2, z);
  [[0, w, d / 2], [PI / 2, d, w / 2], [PI, w, d / 2], [-PI / 2, d, w / 2]].forEach(([ry, len, hd], side) => {
    const n = Math.max(1, Math.round(len / s)), sx = len / n, c = Math.cos(ry), sn = Math.sin(ry), off = hd - .65 * sz;
    for (let j = 0; j < st; j++) for (let k = 0; k < n; k++) {
      const t = (k - (n - 1) / 2) * sx, door = j === 0 && side === 0 && k === (n >> 1), win = !door && (k + j + seed + side) % 2 === 0, name = door ? 'cabin-doorway' : win ? ((k + j) % 3 ? 'cabin-window-a' : 'cabin-window-b') : (k * 3 + j * 5 + seed) % 7 === 0 ? 'cabin-wall-wreath' : 'cabin-wall';
      B.kit(name, x + t * c + off * sn, gy + j * s, z - t * sn + off * c, { sx, sy: s, sz, ry });
      if (win || door) B.glow(x + t * c + (hd + .22 * sz) * sn, gy + j * s + s * (door ? .42 : .5), z - t * sn + (hd + .22 * sz) * c, s * (door ? .8 : .9), WARM, ry);
    }
  });
}
// 가로등 + 불빛
function lamp(B, x, y, z, s = 1.6) { B.kit('lantern', x, y, z, { s }).glow(x, y + 1.46 * s, z, 1.5 * s, WARM, 0, true); }
// 구름 덩이(윗면 = y)
function cloud(B, x, y, z, w, d, r) { B.box(w + .3, .22, d + .3, SNOW, x, y - .11, z).box(w, .5, d, SNOW_S, x, y - .46, z); const n = Math.round((w + d) * .9); for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + r() * .5, rr = .9 + r() * .9; B.ball(rr, i % 3 ? SNOW : SNOW_S, x + Math.cos(a) * (w / 2 - .2) * (.6 + r() * .5), y - .75 - r() * .7, z + Math.sin(a) * (d / 2 - .2) * (.6 + r() * .5), { sy: .7 }); } B.ball(Math.min(w, d) * .42, SNOW_S, x, y - 1.3, z, { sy: .6 }); }
// 떠 있는 섬(윗면 = y)
function island(B, x, y, z, w, d) { deck(B, x, y, z, w, d); B.cone(Math.max(w, d) * .56, 2.8, WOOD_D, x, y - 2.16, z, 7, { rx: PI }).cone(Math.max(w, d) * .3, 1.6, DARK, x, y - 3.9, z, 6, { rx: PI }); }
// 얼음 기둥(윗면 = y, 반지름은 판정 원보다 살짝 크게)
function pillar(B, x, y, z, w, gy) { const r = w / 2 + .16, H = Math.max(1.2, y - gy); B.cyl(r + .08, r + .08, .24, SNOW, x, y - .12, z, 10).cyl(r, r * .78, H - .24, ICE, x, y - .24 - (H - .24) / 2, z, 10).cyl(r * 1.02, r * 1.02, .3, ICE_D, x, y - .62, z, 10); }
const JAR = () => new THREE.LatheGeometry([[0, 0], [.45, 0], [.72, .5], [.66, 1], [.42, 1.25], [.47, 1.36], [0, 1.36]].map(p => new THREE.Vector2(p[0], p[1])), 14);
function jar(B, x, y, z, s) { B.geo(JAR(), 0x5a3426, x, y, z, { s }).cyl(.5 * s, .56 * s, .16 * s, SNOW, x, y + 1.42 * s, z, 12).ball(.3 * s, SNOW, x, y + 1.52 * s, z, { sy: .6 }); }

const BULB = [0xff5a5a, 0xffd24a, 0x6ac8ff, 0xff9ed0, 0x8dffb0];
function garland(B, p, q, side) {
  let dx = q.x - p.x, dz = q.z - p.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; const nx = -dz * side, nz = dx * side, rp = Math.min(p.w, p.d) / 2 - .14, rq = Math.min(q.w, q.d) / 2 - .14;
  const ax = p.x + dx * rp * .8 + nx * rp, az = p.z + dz * rp * .8 + nz * rp, bx = q.x - dx * rq * .8 + nx * rq, bz = q.z - dz * rq * .8 + nz * rq, H = 1.15, ay = p.y + H, by = q.y + H;
  B.cyl(.045, .06, H, WHITE, ax, p.y + H / 2, az, 6).cyl(.045, .06, H, WHITE, bx, q.y + H / 2, bz, 6).ball(.1, RED, ax, ay + .06, az).ball(.1, RED, bx, by + .06, bz);
  const len = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(3, Math.round(len / .85));
  for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t - Math.sin(t * PI) * Math.min(.8, len * .11), z = az + (bz - az) * t, c = BULB[(i + (side > 0 ? 2 : 0)) % 5]; B.ball(.08, c, x, y, z).glow(x, y, z, .6, c, 0, true); }
}
const footprintFree = (it, x, z, m) => it.plats.every(p => Math.abs(x - p.x) > p.w / 2 + m || Math.abs(z - p.z) > p.d / 2 + m);
function zRange(it) { let a = 1e9, b = -1e9; for (const p of it.plats) { a = Math.min(a, p.z - p.d / 2); b = Math.max(b, p.z + p.d / 2); } return [a, b]; }
// 숲: 길을 피해서 나무·바위·눈더미를 뿌림
function forest(B, it, r, gy, n, xr = 46, big = 1) {
  const [z0, z1] = zRange(it);
  for (let i = 0; i < n; i++) { const x = (r() - .5) * 2 * xr, z = z1 + 14 - r() * (z1 - z0 + 60); if (!footprintFree(it, x, z, 2.5)) continue; const k = r();
    if (k < .68) B.kit(TREES[i % TREES.length], x, gy, z, { s: (2.4 + r() * 2.6) * big, ry: r() * 6 }); else if (k < .8) B.kit(i % 2 ? 'rocks-medium' : 'rocks-small', x, gy, z, { s: 1.4 + r() * 1.6, ry: r() * 6 }); else if (k < .93) B.kit('snow-pile', x, gy, z, { s: 2 + r() * 3, ry: r() * 6 }); else B.kit(i % 2 ? 'snowman-hat' : 'snowman', x, gy, z, { s: 1.5, ry: r() * 6 }); }
}

export function dressLevel(lv, def, it, ctx) {
  const B = new Batch(), r = rng(100 + lv * 7), root = new THREE.Group(), local = new Map(), ticks = [], [z0, z1] = zRange(it), zc = (z0 + z1) / 2, zl = z1 - z0;
  const cpSet = new Set(it.cps.map(c => it.plats[c.pi])), goal = it.plats[it.goal.pi], path = it.plats.filter(p => !p.np);
  const GY = [-7, -4, -40, -.72, -60][lv];
  const old = p => { const g = ctx.oldPlat(p, def); return g; };

  // ── 발판 겉모습 ──
  function skin(b, p, i, x, y, z) {
    const k = p.kind || 'box', isGoal = p === goal, isCP = cpSet.has(p), big = p.w >= 5;
    if (lv === 0) {
      if (p.np) { present(b, x, y, z, p.w, 1.5, p.d, i, true); b.glow(x, y - 1.9, z, 3, 0xff9ed8, 0, true); }
      else if (p.mv) { present(b, x, y, z, p.w, 1.1, p.d, i); b.glow(x, y - 1.5, z, 3.2, 0xfff0b0, 0, true); }
      else { deck(b, x, y, z, p.w, p.d); if (i % 3 === 2 && !big) tower(b, x, y - .76, z, p.w - .5, p.d - .5, GY, i); else cabin(b, x, y - .76, z, p.w - .2, p.d - .2, GY, i); }
    } else if (lv === 1) {
      if (p.mv) { const rr = p.w / 2 + .16; b.cyl(rr + .08, rr + .08, .24, SNOW, x, y - .12, z, 10).cyl(rr, rr * .55, 1.3, ICE, x, y - .89, z, 10).glow(x, y - 1.8, z, 3.4, 0x9fe6ff, 0, true); }
      else if (k === 'cyl') pillar(b, x, y, z, p.w, GY);
      else { deck(b, x, y, z, p.w, p.d); b.box(p.w - .5, Math.max(.5, y - .76 - GY), p.d - .5, ICE, x, (y - .76 + GY) / 2, z).box(p.w - .1, .5, p.d - .1, ICE_D, x, GY + .25, z); }
    } else if (lv === 2) {
      if (k === 'train') { b.box(p.w + .12, .14, p.d + .12, RED, x, y - .07, z).box(p.w - .8, .05, p.d - .7, SNOW, x, y, z).box(p.w + .2, .1, .3, GOLD, x, y - .06, z + p.d / 2).box(p.w + .2, .1, .3, GOLD, x, y - .06, z - p.d / 2).fit(p.d < 6.5 ? 'train-wagon-short' : 'train-wagon', x, y - .1, z, p.w + .5, 2.9, p.d, PI / 2); for (const s of [-1, 1]) for (let q = -1; q <= 1; q++) b.glow(x + s * (p.w / 2 + .3), y - 1.3, z + q * p.d * .28, 1.5, WARM, PI / 2); }
      else if (p.np) { present(b, x, y, z, p.w, 1.5, p.d, i, true); b.glow(x, y - 1.9, z, 3, 0xff9ed8, 0, true); }
      else island(b, x, y, z, p.w, p.d);
    } else if (lv === 3) {
      if (y - GY < 1.6) { deck(b, x, y, z, p.w, p.d, WOOD); b.box(p.w - .6, Math.max(.2, y - .76 - GY), p.d - .6, WOOD_D, x, (y - .76 + GY) / 2, z); }
      else { deck(b, x, y, z, p.w, p.d); if (big) cabin(b, x, y - .76, z, p.w - .2, p.d - .2, GY, i); else tower(b, x, y - .76, z, p.w - .5, p.d - .5, GY, i); }
    } else {
      if (p.mv) { present(b, x, y, z, p.w, 1.1, p.d, i); b.glow(x, y - 1.5, z, 3.2, 0xfff0b0, 0, true); }
      else if (k === 'cyl') present(b, x, y, z, p.w, 1.5, p.d, i, true);
      else if (big) cloud(b, x, y, z, p.w, p.d, r);
      else present(b, x, y, z, p.w, 1.3, p.d, i);
    }
  }
  it.plats.forEach((p, i) => {
    const k = p.kind || 'box';
    if (k === 'jelly' || k === 'coral' || k === 'floor' || k === 'glass') { local.set(p, old(p)); return; }
    if (p.mv) { const b = new Batch(); skin(b, p, i, 0, 0, 0); local.set(p, b.build()); } else skin(B, p, i, p.x, p.y, p.z);
  });

  // ── 발판 위 소품(넓은 발판의 구석에만: 길을 막지 않게) ──
  path.forEach((p, i) => {
    if (p.mv || p.bounce || (p.kind && p.kind !== 'box' && p.kind !== 'cyl')) return; const hw = p.w / 2 - .45, hd = p.d / 2 - .45, isGoal = p === goal, isCP = cpSet.has(p);
    if (i === 0) { lamp(B, p.x - hw, p.y, p.z + hd); lamp(B, p.x + hw, p.y, p.z + hd); B.kit('present-a-cube', p.x + hw - .2, p.y, p.z - hd + .3, { s: 1.7, ry: .5 }).kit('present-b-round', p.x - hw + .2, p.y, p.z - hd + .2, { s: 1.5, ry: -.4 }); if (lv === 0) jar(B, p.x - hw + .1, p.y, p.z + .6, .75); }
    else if (isGoal) { B.kit('tree-decorated-snow', p.x - p.w * .3, p.y, p.z - p.d * .3, { s: lv === 4 ? 3.4 : 2.6, ry: .4 }).glow(p.x - p.w * .3, p.y + (lv === 4 ? 7.4 : 5.6), p.z - p.d * .3, 4, 0xffe9a8, 0, true); lamp(B, p.x + hw, p.y, p.z - hd); B.kit('present-a-rectangle', p.x + hw - .3, p.y, p.z + hd - .2, { s: 1.8, ry: -.6 }).kit('present-b-cube', p.x + hw - 1.3, p.y, p.z - hd + .2, { s: 1.5, ry: .3 }).kit('reindeer', p.x - hw + .3, p.y, p.z + hd - .5, { s: 1.35, ry: 2.4 }); }
    else if (isCP) { lamp(B, p.x - hw, p.y, p.z - hd); if (lv === 0) { jar(B, p.x - hw + .2, p.y, p.z + hd - .2, .7); jar(B, p.x - hw + 1.1, p.y, p.z + hd, .5); } else B.kit(i % 2 ? 'present-a-round' : 'present-b-rectangle', p.x - hw + .2, p.y, p.z + hd - .2, { s: 1.6, ry: .7 }); if (p.w >= 5) B.kit('candy-cane-red', p.x + hw + .1, p.y, p.z - hd, { s: 4.6, ry: -.5 }); }
    else if (lv === 4 && p.w >= 5) { B.kit('candy-cane-green', p.x - hw, p.y, p.z - hd, { s: 5, ry: .6 }).kit('candy-cane-red', p.x + hw, p.y, p.z - hd, { s: 5, ry: -.6 }); }
  });

  // ── 전구 줄 ──
  if (lv === 0 || lv === 1 || lv === 4) for (let i = 0; i + 1 < path.length; i++) { const p = path[i], q = path[i + 1], plain = t => !t.mv && !t.bounce && (!t.kind || t.kind === 'box' || t.kind === 'cyl'); if (!plain(p) || !plain(q) || Math.hypot(q.x - p.x, q.z - p.z) > 11 || Math.abs(q.y - p.y) > 3.2) continue; garland(B, p, q, i % 2 ? 1 : -1); }

  // ── 주변 풍경 ──
  if (lv === 0) {         // 눈 내린 장독대 마을: 눈밭 + 숲 + 불 켜진 집들 + 달
    B.box(520, 2, zl + 420, 0xb9b0e2, 0, GY - 1, zc - 60);
    forest(B, it, r, GY, 150, 60);
    for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, x = s * (13 + r() * 30), z = z1 + 6 - (i / 22) * (zl + 20) + r() * 6, sc = 4 + r() * 2.5, ry = s > 0 ? -PI / 2 - .3 + r() * .6 : PI / 2 - .3 + r() * .6; if (!footprintFree(it, x, z, 5)) continue; B.kit('cabin-roof-snow-dormer', x, GY, z, { s: sc, ry }).glow(x - s * sc * .62, GY + sc * .42, z, sc * 1.1, WARM, PI / 2); if (i % 3 === 0) lamp(B, x - s * sc * 1.1, GY, z + 2.2, 1.8); }
    for (let i = 0; i < 14; i++) { const p = path[2 + (i * 3) % (path.length - 3)], s = i % 2 ? 1 : -1; jar(B, p.x + s * (p.w / 2 + 5 + r() * 4), GY, p.z + (r() - .5) * 6, 1.1 + r() * .8); }
    const moon = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false })); moon.position.set(-70, 78, z0 - 120); root.add(moon); const g = ctx.glow(0xfff0c0, 120, .5); g.position.copy(moon.position); root.add(g);
    B.kit('tree-decorated-snow', goal.x + 14, GY, goal.z - 16, { s: 11, ry: .3 }).glow(goal.x + 14, GY + 25.5, goal.z - 16, 12, 0xffe9a8, 0, true);
  } else if (lv === 1) {  // 등불 얼음강: 언 강 + 양쪽 강둑 숲 + 떠다니는 등불
    B.box(64, .6, zl + 260, 0x6fbde9, 0, GY - .3, zc - 40).box(520, 3, zl + 260, 0xa9c4e6, 0, GY - 1.7, zc - 40);
    for (const s of [-1, 1]) { B.box(200, 3.2, zl + 260, SNOW, s * 132, GY + 1.2, zc - 40); for (let i = 0; i < 26; i++) { const z = z1 + 20 - i * (zl + 70) / 26; B.kit(i % 3 ? 'rocks-large' : 'rocks-medium', s * (31 + r() * 3), GY - .3, z + r() * 3, { s: 2.2 + r() * 1.6, ry: r() * 6 }); } }
    for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, x = s * (36 + r() * 46), z = z1 + 20 - r() * (zl + 80); B.kit(TREES[i % TREES.length], x, GY + 2.8, z, { s: 3 + r() * 3.5, ry: r() * 6 }); }
    for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, sc = 5 + r() * 2, x = s * (40 + r() * 18), z = z1 - (i / 8) * zl; B.kit('cabin-roof-snow-dormer', x, GY + 2.8, z, { s: sc, ry: s > 0 ? -PI / 2 : PI / 2 }).glow(x - s * sc * .62, GY + 2.8 + sc * .42, z, sc * 1.1, WARM, PI / 2); }
    for (let i = 0; i < 54; i++) { const fl = i % 3 === 0, x = (r() - .5) * 60, y = fl ? 4 + r() * 22 : GY + .35, z = z1 + 10 - r() * (zl + 40); if (fl && Math.abs(x) < 7) continue; if (!fl && !footprintFree(it, x, z, 1.5)) continue; B.box(.6, .8, .6, 0xffd08a, x, y, z, { ry: r() * 3 }).box(.7, .1, .7, RED, x, y + .44, z).glow(x, y, z, 3.6, 0xffa64a, 0, true); }
  } else if (lv === 2) {  // 산타 은하열차: 별바다 + 하늘 철길 + 멀리 지나가는 장난감 열차 + 떠다니는 선물·눈꽃
    const n = 1500, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * PI * 2, e = (r() - .3) * PI * .9, R = 420; pos.set([Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R - 120], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); root.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, fog: false })));
    const pl = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 24), new THREE.MeshStandardMaterial({ color: 0xf0a8c8, emissive: 0x7a3a8a, emissiveIntensity: .5, fog: false, flatShading: true })); pl.position.set(90, 40, z0 - 110); root.add(pl);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(40, 1.6, 6, 64), new THREE.MeshBasicMaterial({ color: 0xffe0b0, fog: false })); ring.position.copy(pl.position); ring.rotation.set(1.25, .3, 0); ring.scale.z = .15; root.add(ring);
    for (let z = z1 + 24; z > z0 - 60; z -= 7) B.kit('trainset-rail-detailed-straight', 0, -4.2, z, { s: 14, ry: PI / 2 });
    for (let t = 0; t < 4; t++) { const s = t % 2 ? 1 : -1, x = s * (17 + t * 5), y = -3 + t * 5, zz = z1 - 10 - t * (zl / 4), sc = 9, ry = PI / 2; B.kit('train-locomotive', x, y, zz, { s: sc, ry }).kit('train-tender', x, y, zz + sc * .56, { s: sc, ry }).kit('train-wagon', x, y, zz + sc * 1.12, { s: sc, ry }).kit('train-wagon-logs', x, y, zz + sc * 1.86, { s: sc, ry }).kit('train-wagon', x, y, zz + sc * 2.6, { s: sc, ry }); B.glow(x, y + 2, zz - 3.4, 5, WARM, 0, true); for (let q = 0; q < 6; q++) B.ball(.9 + q * .28, 0xe9eefc, x, y + 4.6 + q * 1.2, zz - 2 + q * 2.4 + r()); }
    for (let i = 0; i < 46; i++) { const x = (r() - .5) * 90, y = -8 + r() * 34, z = z1 + 10 - r() * (zl + 40); if (Math.abs(x) < 8) continue; const k = r(); if (k < .5) B.kit(['snowflake-a', 'snowflake-b', 'snowflake-c'][i % 3], x, y, z, { s: 4 + r() * 5, ry: r() * 6, rx: r() }); else B.kit(['present-a-cube', 'present-b-round', 'present-a-rectangle', 'present-b-cube'][i % 4], x, y, z, { s: 2.5 + r() * 3, ry: r() * 6, rx: (r() - .5) * .8 }); }
  } else if (lv === 3) {  // 오로라 호수: 호숫가 눈밭 + 숲 + 오두막 + 오로라 + 별
    const w = it.water[0], hw = w.w / 2 + 1.2, zf = w.z + w.d / 2 + 1.2, zb = w.z - w.d / 2 - 1.2;
    B.box(300, 2, 400, SNOW_S, -hw - 150, GY - 1, w.z).box(300, 2, 400, SNOW_S, hw + 150, GY - 1, w.z).box(hw * 2, 2, 200, SNOW_S, 0, GY - 1, zf + 100).box(hw * 2, 2, 200, SNOW_S, 0, GY - 1, zb - 100);
    for (let i = 0; i < 150; i++) { const x = (r() - .5) * 130, z = z1 + 26 - r() * (zl + 90); if (Math.abs(x) < hw + 2 && z < zf + 2 && z > zb - 2) continue; if (!footprintFree(it, x, z, 3)) continue; const k = r(); if (k < .7) B.kit(TREES[i % TREES.length], x, GY, z, { s: 2.6 + r() * 3.4, ry: r() * 6 }); else if (k < .86) B.kit(i % 2 ? 'rocks-large' : 'rocks-medium', x, GY, z, { s: 1.4 + r() * 1.4, ry: r() * 6 }); else B.kit('snow-pile', x, GY, z, { s: 2 + r() * 3, ry: r() * 6 }); }
    for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, sc = 4.5 + r() * 2, x = s * (hw + 9 + r() * 14), z = zf + 8 - (i / 10) * (w.d + 30); B.kit('cabin-roof-snow-dormer', x, GY, z, { s: sc, ry: s > 0 ? -PI / 2 : PI / 2 }).glow(x - s * sc * .62, GY + sc * .42, z, sc * 1.1, WARM, PI / 2); lamp(B, x - s * sc * 1.2, GY, z + 2, 1.8); }
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) lamp(B, s * (hw + 1.5), GY, zf - i * (w.d / 6), 1.7);
    // 호수 속: 물풀·바위·가라앉은 선물·불가사리 별빛(바닥이 휑하지 않게)
    { const fy = w.y - w.h, free = (x, z) => it.plats.every(p => p.kind !== 'coral' || Math.hypot(x - p.x, z - p.z) > 2.6);
      for (let i = 0; i < 90; i++) { const x = w.x + (r() - .5) * (w.w - 3), z = w.z + (r() - .5) * (w.d - 3), h = 1.4 + r() * 4.2; if (!free(x, z)) continue; B.cone(.22 + r() * .14, h, i % 3 ? 0x2f9c7a : 0x58c79a, x, fy + h / 2, z, 6, { rz: (r() - .5) * .25 }); }
      for (let i = 0; i < 16; i++) { const x = w.x + (r() - .5) * (w.w - 5), z = w.z + (r() - .5) * (w.d - 5); if (!free(x, z)) continue; B.kit(i % 3 ? 'rocks-medium' : 'rocks-small', x, fy, z, { s: 1.2 + r() * 1.5, ry: r() * 6 }); }
      for (let i = 0; i < 9; i++) { const x = w.x + (r() - .5) * (w.w - 5), z = w.z + (r() - .5) * (w.d - 5); if (!free(x, z)) continue; B.kit(['present-a-cube', 'present-b-round', 'present-a-rectangle'][i % 3], x, fy, z, { s: 2.2 + r(), ry: r() * 6, rz: (r() - .5) * .5 }).glow(x, fy + 1.4, z, 3.2, 0xffe9a8, 0, true); }
      for (let i = 0; i < 26; i++) { const x = w.x + (r() - .5) * (w.w - 2), z = w.z + (r() - .5) * (w.d - 2); B.glow(x, fy + .5 + r() * (w.h - 2), z, .5 + r() * .5, 0xd8ffff, 0, true); } }
    const n = 900, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * PI * 2, e = r() * PI * .5, R = 400; pos.set([Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R + 10, Math.sin(a) * Math.cos(e) * R + zc], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); root.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
    const am = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { t: { value: 0 } },
      vertexShader: 'uniform float t;varying vec2 u;void main(){u=uv;vec3 p=position;p.z+=sin(p.x*.035+t*.25)*16.+sin(p.x*.011-t*.13)*30.;p.y+=sin(p.x*.05+t*.4)*3.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: 'uniform float t;varying vec2 u;void main(){float ray=.55+.45*sin(u.x*90.+t*.9+sin(u.x*23.-t*.5)*3.);float v=smoothstep(0.,.12,u.y)*pow(1.-u.y,1.6);float e=smoothstep(0.,.08,u.x)*smoothstep(1.,.92,u.x);vec3 c=mix(vec3(.15,1.,.55),vec3(.55,.35,1.),u.y*1.25);gl_FragColor=vec4(c*ray*v*e*.95,1.);}' });
    for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(new THREE.PlaneGeometry(520, 110, 96, 1), am); a.position.set(-40 + i * 50, 95 + i * 14, w.z - 140 - i * 70); a.rotation.y = (i - 1) * .22; root.add(a); }
    ticks.push((dt, T) => { am.uniforms.t.value = T; });
  } else {                // 트리 꼭대기 별: 구름바다 + 거대 트리(나선 계단의 한가운데) + 눈꽃·지팡이 사탕
    B.kit('tree-snow-b', 0, -9, -12, { s: 10, ry: .4 });
    for (let x = -150; x <= 150; x += 15) for (let z = z1 + 60; z > z0 - 120; z -= 15) { const s = 9 + r() * 6; B.ball(s, r() < .3 ? 0xffe6f1 : SNOW, x + (r() - .5) * 12, -27 + r() * 5, z + (r() - .5) * 12, { sy: .34 }); }
    B.kit('tree-decorated-snow', goal.x, goal.y - 30, goal.z - 26, { s: 26, ry: .2 }).glow(goal.x, goal.y + 27, goal.z - 26, 26, 0xffe9a8, 0, true);
    for (let i = 0; i < 44; i++) { const x = (r() - .5) * 170, y = -16 + r() * 40, z = z1 + 30 - r() * (zl + 90); if (Math.abs(x) < 20 && y > -8) continue; const n = 4 + (r() * 4 | 0), s = 2 + r() * 2.6; for (let k = 0; k < n; k++) B.ball(s * (.7 + r() * .6), k % 2 ? SNOW : 0xffeef6, x + (k - n / 2) * s * .9, y + r() * s * .5, z + r() * s, { sy: .62 }); }
    for (let i = 0; i < 40; i++) { const x = (r() - .5) * 110, y = -6 + r() * 40, z = z1 + 10 - r() * (zl + 50); if (Math.abs(x) < 9) continue; B.kit(['snowflake-a', 'snowflake-b', 'snowflake-c', 'candy-cane-red', 'present-a-round'][i % 5], x, y, z, { s: 3.5 + r() * 5, ry: r() * 6, rx: (r() - .5) }); }
  }
  root.add(B.build());
  return { root, mesh: p => local.get(p) || new THREE.Group(), tick: (dt, T) => { for (const f of ticks) f(dt, T); } };
}

// 꾸미기 화면(로비) 무대: 눈 내린 마을 광장
export function dressLobby(ctx) {
  const B = new Batch(), r = rng(42), root = new THREE.Group(), gy = -.3;
  B.cyl(60, 60, 1, SNOW_S, 0, gy - .5, 0, 40);
  present(B, 0, 0, 0, 3.4, .5, 3.4, 2, true);
  B.kit('tree-decorated-snow', -3.3, gy, -4.2, { s: 2.9, ry: .5 }).glow(-3.3, gy + 6.3, -4.2, 3.4, 0xffe9a8, 0, true);
  B.kit('cabin-roof-snow-dormer', 4.6, gy, -8.5, { s: 5.2, ry: -.5 }).glow(3.2, gy + 2.2, -5.9, 3.4, WARM, -.5);
  B.kit('cabin-roof-snow-dormer', -10.5, gy, -11, { s: 4.4, ry: .8 }).glow(-8.4, gy + 1.9, -9, 4.4, WARM, .8);
  lamp(B, 2.9, gy, -3.2, 1.7); lamp(B, -6.2, gy, -2.6, 1.7);
  B.kit('snowman-hat', 3.9, gy, -1.6, { s: 1.35, ry: -.7 }).kit('reindeer', -2.6, gy, -1.4, { s: 1.25, ry: .9 }).kit('present-a-cube', -1.9, gy, -2.7, { s: 2, ry: .4 }).kit('present-b-round', -4.4, gy, -3, { s: 1.7, ry: -.3 }).kit('present-b-rectangle', -2.7, gy, -3.6, { s: 2.2, ry: 1 }).kit('present-a-rectangle', 1.6, gy, -3.9, { s: 1.9, ry: -.4 }).kit('sled', 5.4, gy, -2.4, { s: 1.8, ry: -1 }).kit('nutcracker', 1.9, gy, -2.6, { s: 1.5, ry: -.3 }).kit('candy-cane-red', -5.2, gy, -4.4, { s: 5, ry: .4 }).kit('candy-cane-green', 6.6, gy, -4.6, { s: 5, ry: -.5 }).kit('bench', -7.2, gy, -4.6, { s: 1.6, ry: .7 });
  for (let i = 0; i < 70; i++) { const a = -PI * .95 + r() * PI * .9 - PI * .0, d = 12 + r() * 30, x = Math.cos(a - PI / 2 + PI * .5) * d, z = -Math.abs(Math.sin(a)) * d - 6; if (Math.hypot(x - 4.6, z + 8.5) < 6 || Math.hypot(x + 10.5, z + 11) < 5) continue; B.kit(TREES[i % 5], x, gy, z, { s: 2.6 + r() * 3.6, ry: r() * 6 }); }
  for (let i = 0; i < 14; i++) { const a = r() * PI * 2, d = 5 + r() * 10; B.kit('snow-pile', Math.cos(a) * d, gy, -Math.abs(Math.sin(a) * d) - 1.5, { s: 2 + r() * 2.5, ry: r() * 6 }); }
  for (let i = 0; i < 11; i++) { const t = i / 10, x = -6.2 + t * 9.1, y = gy + 2.9 - Math.sin(t * PI) * .7, z = -2.6 - t * .6; B.kit('lights-colored', x, y, z, { s: 1.0, ry: .06 }); if (i % 2 === 0) B.glow(x, y + .1, z, .9, [0xff5a5a, 0xffd24a, 0x6ac8ff][i % 3], 0, true); }
  root.add(B.build({ cast: true })); return root;
}
