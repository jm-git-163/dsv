// 꿈길 5개 정의. 앞으로 가는 방향 = -z. 수치는 js/main.js의 물리 상수(중력 28·점프 10.5·속도 7) 기준.
export const MOVES = ['double', 'dash', 'swim', 'glide'];
export const MOVE_KO = { double: '이단 점프', dash: '대시', swim: '헤엄', glide: '활공' };
export const MOVE_HOW = { double: '공중에서 Space 한 번 더', dash: 'Shift(또는 X)로 순간 가속', swim: '물속에서 Space로 떠오르고 C로 잠수', glide: '공중에서 Space를 누르고 있기' };
export const LOBBY = { sky: ['#3a2f9a', '#c58be0', '#ffd3b8'], fog: 0xc58be0, fn: 26, ff: 110, hs: 0xffe9ff, hg: 0x6a5aa0, sun: 0xfff0e0, si: 1.6, hi: 1.05, dust: 0xfff0c0, chord: [174.6, 220, 261.6, 329.6] };

export function makeBuilder() {
  const it = { plats: [], stars: [], bonus: [], cps: [], goal: null, water: [] }; let c = null;
  const star = (x, y, z) => it.stars.push({ x, y, z });
  const push = (p, o) => {
    if (c && o.tr) for (let i = 1; i <= o.tr; i++) { const t = i / (o.tr + 1); star(c.x + (p.x - c.x) * t, c.y + (p.y - c.y) * t + 1.4 + Math.sin(t * Math.PI) * (o.arc ?? 1.2), c.z + (p.z - c.z) * t); }
    if (!o.ns && !o.mv && !o.bounce) star(p.x, p.y + 1.2, p.z);
    it.plats.push(p); if (!o.np) c = p; return b;
  };
  const b = {
    it,
    start(w = 6, d = 6) { c = { x: 0, y: 0, z: 0, w, d, h: .7 }; it.plats.push(c); return b; },
    // 직전 발판 기준: 앞 간격 gap, 높이차 dy, 좌우 dx
    P(gap, dy, dx, w, d, o = {}) { const p = { x: c.x + dx, y: c.y + dy, z: c.z - (c.d / 2 + gap + d / 2), w, d, h: .7, ...o }; if (!o.tr && !o.ns && gap > 2.6) star((c.x + p.x) / 2, Math.max(c.y, p.y) + 2, (c.z - c.d / 2 + p.z + p.d / 2) / 2); return push(p, o); },
    A(x, y, z, w, d, o = {}) { return push({ x, y, z, w, d, h: .7, ...o }, o); },   // 절대 좌표
    // 길 옆에 숨은 발판 + 큰 보너스 별(주 경로 아님)
    side(sign, dy = .6, w = 2.6) { const p = { x: c.x + sign * (c.w / 2 + 2.4 + w / 2), y: c.y + dy, z: c.z, w, d: w, h: .7, np: 1, kind: 'cyl' }; it.plats.push(p); it.bonus.push({ x: p.x, y: p.y + 1.5, z: p.z }); return b; },
    CP() { it.cps.push({ pi: it.plats.indexOf(c) }); return b; },
    G() { it.goal = { pi: it.plats.indexOf(c) }; return b; },
    W(x, y, z, w, h, d) { it.water.push({ x, y, z, w, h, d }); return b; },
    get c() { return c; }
  };
  return b;
}

// 크리스마스 에디션(기본 켜짐). 주소 끝에 ?edition=base 를 붙이면 기본판으로 실행.
// 꿈결 안심 마을(DSV)에서 열면(?dsv=1) 한국 판(한옥 마당·달빛 정자)으로. ?edition=xmas 로 크리스마스 판도 볼 수 있다
const _q = new URLSearchParams(location.search);
export const DSV = _q.has('dsv');
export const XMAS = DSV ? _q.get('edition') === 'xmas' : _q.get('edition') !== 'base';
const XMAS_SKIN = [
  { name: '눈 내린 장독대 마을', sub: '불 켜진 통나무집 지붕에서 지붕으로 사뿐사뿐', pal: [0x3b5d7d, 0xf4faff], kill: -6.4, sky: ['#23246e', '#c2689f', '#ffb98a'], fog: 0xcf8fae, fn: 55, ff: 240, hs: 0xffd6ea, hg: 0x5a4fa8, sun: 0xffc088, si: 2.3, hi: .8 },
  { name: '등불 얼음강', sub: '얼어붙은 강 위, 얼음 기둥에서 얼음 기둥으로', pal: [0x6fb7d6, 0xf0fbff], kill: -4.5, sky: ['#0f2f6a', '#3f93c8', '#ffcdb5'], fog: 0x7fb4d8, fn: 55, ff: 250, hs: 0xdff1ff, hg: 0x3f6fb8, sun: 0xffe6c4, si: 2.2, hi: .82 },
  { name: '산타 은하열차', sub: '선물을 싣고 달리는 열차 지붕을 건너뛰어요', pal: [0xb8323a, 0xf6f3ea], hi: 1.7, si: 2 },
  { name: '오로라 호수', sub: '오로라가 비치는 호수 속으로 잠수해요', pal: [0xf0b98a, 0xf7fbff], sky: ['#04122e', '#0f4a5c', '#1c7a6c'], fog: 0x0d3a52, fn: 70, ff: 320, hs: 0xc8ecff, hg: 0x2c6a80, sun: 0xd8f0ff, si: 1.9, hi: 1.5, killDry: -2.6 },
  { name: '트리 꼭대기 별', sub: '배운 기술을 모두 써서 트리 꼭대기 별까지', pal: [0xf4f0ff, 0xffffff], sky: ['#4f86ee', '#a9c3ff', '#ffd3ea'], fog: 0xd8d0ff, fn: 80, ff: 330, hs: 0xffffff, hg: 0x9aa8e0, sun: 0xfff0d0, si: 1.7, hi: 1.05 }];

const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const bbox = it => { let a = 1e9, b = -1e9; for (const p of it.plats) { a = Math.min(a, p.z); b = Math.max(b, p.z); } return [a, b]; };

export const LEVELS = [
  {
    name: '달빛 장독대', sub: '장독 사이 디딤돌을 사뿐사뿐 건너요', css: 'linear-gradient(135deg,#27306e,#8a5fb5)',
    sky: ['#0c1240', '#4a3a8c', '#e59ac0'], fog: 0x3a2f7a, fn: 40, ff: 190, hs: 0xaab4ff, hg: 0x40305f, sun: 0xcfd6ff, si: 1.8, pal: [0x3b5d7d, 0x7fc4c8], dust: 0xfff0b0, chord: [196, 246.9, 293.7, 370],
    build(b) {
      b.start(7, 7).P(2, 0, 0, 4, 4).P(2.4, .4, 1.5, 4, 4).P(2.6, .4, -1.5, 4, 4).side(1).P(2.8, .8, -2, 3.6, 3.6).P(2.4, 0, 2.5, 4, 5).CP()
        .P(3, .6, 2, 3.4, 3.4).P(3, .9, -1, 3.4, 3.4).P(2.6, -.6, -3, 3.4, 3.4).P(3.2, .5, 0, 3, 3).P(2.8, 1.1, 2, 3.2, 3.2).P(2.6, 0, 2, 5, 5).CP()
        .P(3.2, .8, -2, 3, 3, { mv: { ax: 'x', amp: 1.6, spd: .9 } }).P(3, .6, -2, 3, 3).P(3.2, 1, 1, 3, 3).side(-1, .9).P(3, .9, 2.5, 3, 3).P(3.2, 1.1, 0, 3, 3).P(2.6, .5, 0, 7, 7, { ns: 1 }).G();
    },
    tips: { 0: '방향키로 걷고 Space로 점프해요. 별을 연달아 먹으면 점수가 불어나요!', 3: '길 옆에 떨어진 발판 보이죠? 거기에 큰 별이 숨어 있어요! (50점)', 5: '여기가 체크포인트예요. 떨어지면 저한테 돌아와요.' },
    decor({ THREE: T, root, it, mat, glow }) {
      const moon = new T.Mesh(new T.SphereGeometry(16, 32, 24), new T.MeshBasicMaterial({ color: 0xfff6d8, fog: false })); moon.position.set(-70, 75, -190); root.add(moon);
      const g = glow(0xfff0c0, 120, .5); g.position.copy(moon.position); root.add(g);
      const jar = new T.LatheGeometry([[0, 0], [.45, 0], [.72, .5], [.66, 1], [.42, 1.25], [.47, 1.36], [0, 1.36]].map(p => new T.Vector2(p[0], p[1])), 20), jm = mat(0x4a2c22, { roughness: .28 });
      it.plats.filter(p => !p.np).forEach((p, i) => { if (i % 2 || i === 2 || i === 14) return; const s = i % 4 ? 1 : -1, j = new T.Mesh(jar, jm); j.scale.setScalar(.8 + (i * 37 % 5) * .13); j.position.set(p.x + s * (p.w / 2 + 2.2), p.y - 1.2, p.z); j.castShadow = true; root.add(j); const ped = new T.Mesh(new T.CylinderGeometry(1, .7, .35, 16), mat(0x3b5d7d)); ped.position.set(j.position.x, p.y - 1.38, p.z); ped.receiveShadow = true; root.add(ped); });
    }
  },
  {
    name: '연등 강', sub: '등불이 흐르는 강 위, 연잎에서 연잎으로', css: 'linear-gradient(135deg,#6a3f9a,#f08fb0)', kill: -5,
    sky: ['#2a1f6b', '#f08fb0', '#ffcf9a'], fog: 0xd98bb0, fn: 45, ff: 200, hs: 0xffd0e0, hg: 0x6a4a8a, sun: 0xffc8a0, si: 2, pal: [0x3f9a7a, 0x9fe6b0], dust: 0xffc27a, chord: [220, 277.2, 329.6, 415.3],
    build(b) {
      const k = { kind: 'cyl' };
      b.start(7, 7).P(3, .3, 0, 4, 4, k).P(4.6, .5, 2, 4, 4, k).P(5, 1.6, -2, 4, 4, k).side(-1, .8).P(5.4, .4, -2.5, 3.6, 3.6, k).P(4, 2.2, 1, 4, 4, k).P(4, 0, 3, 5, 5).CP()
        .P(5.6, .8, 0, 3.6, 3.6, k).P(5, 2.4, -2, 3.6, 3.6, k).P(5.8, -1, -2, 4, 4, { ...k, mv: { ax: 'x', amp: 2, spd: .8 } }).P(5, 1, 2, 3.6, 3.6, k).P(4.4, 2.3, 2, 3.6, 3.6, k).P(4, 0, 0, 5, 5).CP()
        .P(6, 1, -2.5, 3.4, 3.4, k).P(5.6, 2, 0, 3.4, 3.4, k).side(1, 1).P(6, .5, 2.5, 3.4, 3.4, { ...k, mv: { ax: 'y', amp: 1.2, spd: 1 } }).P(5.5, 2, 0, 3.4, 3.4, k).P(5, 1, 0, 7, 7, { ns: 1 }).G();
    },
    tips: { 0: '공중에서 한 번 더 뛸 수 있어요. Space를 한 번 더! 이단 점프예요. 언제 눌러도 똑같이 높이 올라가요.' },
    decor({ THREE: T, root, it, mat, glow }) {
      const [z0, z1] = bbox(it), w = new T.Mesh(new T.PlaneGeometry(700, 700), new T.MeshStandardMaterial({ color: 0x7a4fa8, roughness: .12, metalness: .55, transparent: true, opacity: .9 })); w.rotation.x = -Math.PI / 2; w.position.set(0, -4, (z0 + z1) / 2); w.receiveShadow = true; root.add(w);
      const r = rng(7), lg = new T.BoxGeometry(.55, .75, .55), lm = new T.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xff9a3d, emissiveIntensity: 1.6 });
      for (let i = 0; i < 46; i++) { const fl = i % 3 === 0, l = new T.Mesh(lg, lm); l.position.set((r() - .5) * 70, fl ? 4 + r() * 22 : -3.6, z1 + 10 + (z0 - z1 - 30) * r()); if (Math.abs(l.position.x) < 6 && fl) l.position.x += 12; root.add(l); const g = glow(0xffb060, 3.4, .55); g.position.copy(l.position); root.add(g); }
    }
  },
  {
    name: '은하 철길', sub: '별 사이를 달리는 열차 지붕을 건너뛰어요', css: 'linear-gradient(135deg,#12143f,#4a4fb0)',
    sky: ['#05061c', '#1c1a52', '#3a2a7a'], fog: 0x15133f, fn: 50, ff: 230, hs: 0x8f9cff, hg: 0x2a2450, sun: 0xbcc6ff, si: 1.7, hi: 1.5, pal: [0x4a4f8f, 0xb9c2ff], dust: 0xb9d0ff, chord: [146.8, 220, 261.6, 349.2],
    build(b) {
      const t = { kind: 'train' };
      b.start(6, 8).P(4, 0, 0, 3.4, 9, t).P(5.5, .5, 0, 3.4, 9, t).side(-1, .9, 2.8).P(6, 0, 2.5, 3.4, 9, t).P(6.5, .8, -2.5, 3.4, 8, t).P(5, 0, 0, 5, 5).CP()
        .P(6.5, 1, 0, 3.4, 8, { ...t, mv: { ax: 'x', amp: 1.8, spd: .6 } }).P(8, 0, 0, 3.4, 8, t).P(6.5, 1.2, 3, 3.4, 7, t).P(8, -1, -3, 3.4, 8, t).P(5, .5, 0, 5, 5).CP()
        .P(8, 1, 0, 3.4, 7, t).P(7, 1, 2, 3.4, 7, { ...t, mv: { ax: 'x', amp: 2, spd: .65, ph: 1 } }).P(8.5, .5, -2, 3.4, 7, t).P(6.5, 1.2, 0, 3.4, 6, t).P(6, .5, 0, 7, 7, { ns: 1 }).G();
    },
    tips: { 0: '열차 사이가 멀어요. 뛰고 나서 공중에서 Shift(또는 X)로 대시!', 6: '여기처럼 아주 먼 곳은 점프 → 한 번 더 점프 → 대시! 순서로 날아가요.' },
    decor({ THREE: T, root, it, mat, glow }) {
      const r = rng(3), n = 1400, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = (r() - .3) * Math.PI * .9, R = 420; p.set([Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R - 120], i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); root.add(new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
      const pl = new T.Mesh(new T.SphereGeometry(26, 32, 24), mat(0xf0a8c8, { emissive: 0x7a3a8a, emissiveIntensity: .5, fog: false })); pl.position.set(90, 40, -230); root.add(pl);
      const ring = new T.Mesh(new T.TorusGeometry(40, 1.6, 6, 64), new T.MeshBasicMaterial({ color: 0xffe0b0, fog: false })); ring.position.copy(pl.position); ring.rotation.set(1.25, .3, 0); ring.scale.z = .15; root.add(ring);
      const [z0, z1] = bbox(it), rail = mat(0x9aa2e0, { emissive: 0x5a62c0, emissiveIntensity: .6 }); for (const x of [-.9, .9]) { const m = new T.Mesh(new T.BoxGeometry(.14, .14, z1 - z0 + 40), rail); m.position.set(x, -2.2, (z0 + z1) / 2); root.add(m); }
    }
  },
  {
    name: '해파리 호수', sub: '유리 호수 속으로 잠수하고, 해파리를 밟고 솟아올라요', css: 'linear-gradient(135deg,#0a6f8a,#7fe0d0)',
    sky: ['#0a4f7a', '#3fc0c8', '#bff4e6'], fog: 0x4fc4cc, fn: 40, ff: 190, hs: 0xd8fff8, hg: 0x2a7a8a, sun: 0xfff6d8, si: 2, pal: [0xf0b98a, 0xfff0c8], dust: 0xd8ffff, chord: [174.6, 261.6, 329.6, 392],
    build(b) {
      b.start(7, 7).P(3.5, 0, 0, 4, 4).P(5, .5, 1.5, 4, 4).P(4, -.5, -1.5, 6, 5).CP();
      const z0 = b.c.z - 2.5, WY = -.6, np = { np: 1, ns: 1 }, k = { kind: 'coral', tr: 3, arc: 0 };
      b.W(0, WY, z0 - 31, 26, 15, 62)
        .A(0, WY - 15, z0 - 31, 28, 62, { ...np, h: 1, kind: 'floor' })
        .A(-13.5, 1, z0 - 31, 1, 62, { ...np, h: 17.6, kind: 'glass' }).A(13.5, 1, z0 - 31, 1, 62, { ...np, h: 17.6, kind: 'glass' })
        .A(0, -.7, z0 + .5, 26, 1, { ...np, h: 15.9, kind: 'glass' }).A(0, -1, z0 - 62.5, 26, 1, { ...np, h: 15.6, kind: 'glass' });
      b.A(-4, -5, z0 - 9, 3.4, 3.4, k).A(5, -9.5, z0 - 19, 3.4, 3.4, k).A(-5, -12.5, z0 - 30, 3.4, 3.4, k).CP().A(4, -9, z0 - 41, 3.4, 3.4, k).A(-3, -4.5, z0 - 52, 3.4, 3.4, k)
        .A(0, WY + .3, z0 - 64.5, 8, 5, { tr: 3, arc: 0 }).CP();
      b.it.bonus.push({ x: 9, y: WY - 13.6, z: z0 - 30 }, { x: -9, y: WY - 13.6, z: z0 - 48 });   // 호수 바닥의 숨은 별
      const j = { bounce: 1, kind: 'jelly' };
      b.P(3, 0, 0, 3, 3, j).P(3, 5, 0, 4, 4).P(3, 0, 2, 3, 3, j).P(3, 5, -2, 4, 4).P(3, 0, 0, 3, 3, j).P(3.5, 5.5, 0, 7, 7, { ns: 1 }).G();
    },
    tips: { 3: '물은 따뜻하지만 숨은 오래 안 가요. 머리 위 공기 방울을 보세요! 산호 옆에서 숨을 다시 채울 수 있어요.', 9: '해파리를 밟으면 높이 튀어 올라요.' },
    decor({ THREE: T, root, it, mat }) {
      const w = it.water[0], r = rng(11), wm = mat(0x3fae8a, { emissive: 0x1f7a5a, emissiveIntensity: .3 });
      for (let i = 0; i < 40; i++) { const h = 1.5 + r() * 4, s = new T.Mesh(new T.ConeGeometry(.25, h, 6), wm); s.position.set(w.x + (r() - .5) * (w.w - 3), w.y - w.h + h / 2, w.z + (r() - .5) * (w.d - 3)); root.add(s); }
      const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([w.x + (r() - .5) * w.w, w.y - r() * w.h, w.z + (r() - .5) * w.d], i * 3);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); root.add(new T.Points(g, new T.PointsMaterial({ color: 0xeaffff, size: .16, transparent: true, opacity: .7 })));
    }
  },
  {
    name: '달 계단', sub: '배운 기술을 모두 써서 달까지', css: 'linear-gradient(135deg,#6a7ff0,#f7b6d8)',
    sky: ['#6a7ff0', '#f7b6d8', '#ffe9c4'], fog: 0xf0bfe0, fn: 55, ff: 260, hs: 0xffffff, hg: 0x9a8ad0, sun: 0xfff0d0, si: 2.2, pal: [0xf4f0ff, 0xffd9ea], dust: 0xffffff, chord: [261.6, 329.6, 392, 493.9],
    build(b) {
      b.start(6, 6);
      for (let i = 1; i <= 9; i++) { const a = i * Math.PI / 6; b.A(12 * Math.sin(a), 1.2 * i, -12 + 12 * Math.cos(a), 3.4, 3.4, { kind: 'cyl' }); }
      b.CP().P(20, -3, -7, 7, 7, { tr: 5, arc: 3 }).side(-1, 1.2).CP()
        .P(4, .5, 0, 3.4, 3.4, { mv: { ax: 'x', amp: 3, spd: .8 } }).P(4, .5, 0, 3.4, 3.4, { mv: { ax: 'x', amp: 3, spd: .8, ph: 2 } }).P(4, .5, 0, 3.4, 3.4, { mv: { ax: 'y', amp: 1.5, spd: 1 } }).P(4, 0, 0, 5, 5).CP()
        .P(7.5, 1, 2, 3.4, 6).P(8, 1, -2, 3.4, 6).P(22, -4, 0, 7, 7, { tr: 6, arc: 3 }).CP()
        .P(3, 0, 0, 3, 3, { bounce: 1, kind: 'jelly' }).P(3, 5.5, 0, 3.4, 3.4).P(3, 0, 0, 3, 3, { bounce: 1, kind: 'jelly' }).P(4, 5.5, 0, 9, 9, { ns: 1 }).G();
    },
    tips: { 0: '마지막 꿈길이에요. 배운 기술을 전부 써 봐요!', 9: '저 멀리까지는 못 뛰어요. 공중에서 Space를 꾹 누르면 활공해요.' },
    decor({ THREE: T, root, it, mat, glow }) {
      const gp = it.plats[it.goal.pi], moon = new T.Mesh(new T.SphereGeometry(34, 40, 28), new T.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0xffe9b0, emissiveIntensity: .9, fog: false })); moon.position.set(gp.x, gp.y + 22, gp.z - 75); root.add(moon);
      const g = glow(0xfff0c0, 190, .45); g.position.copy(moon.position); root.add(g);
      const r = rng(5), [z0, z1] = bbox(it), cm = mat(0xffffff, { roughness: 1, emissive: 0xffe0f0, emissiveIntensity: .25 }), sg = new T.SphereGeometry(1, 12, 10);
      for (let i = 0; i < 34; i++) { const c = new T.Group(); c.position.set((r() - .5) * 150, -8 + r() * 34, z1 + 20 + (z0 - z1 - 60) * r()); if (Math.abs(c.position.x) < 22) c.position.x += c.position.x < 0 ? -24 : 24; for (let k = 0; k < 5; k++) { const s = new T.Mesh(sg, cm); s.position.set((k - 2) * 2.1, r() * 1.2, r() * 2); s.scale.setScalar(2 + r() * 1.8); c.add(s); } root.add(c); }
    }
  }
];
if (XMAS) LEVELS.forEach((l, i) => Object.assign(l, XMAS_SKIN[i]));

if (XMAS) LEVELS[3].tips[3] = '호수 속은 포근하지만 숨은 오래 못 참아요. 머리 위 공기 방울을 보세요! 산호 옆에서 숨을 다시 채울 수 있어요.';
if (XMAS) LEVELS[0].tips[0] = '크리스마스 전날 밤, 트리 꼭대기 별이 사라졌어요! 방향키로 걷고 Space로 점프해서 별빛을 모아 주세요.';
export const ENDING = XMAS ? '별이 트리 꼭대기로 돌아왔어요. 메리 크리스마스!' : '달까지 닿았어요. 좋은 꿈 꾸세요!';

// 안내자 겸 체크포인트 지킴이 눈사람 '눈송이'
export function snowman(T, mat) {
  const g = new T.Group(), snow = mat(0xffffff, { roughness: .95 }), coal = mat(0x23202a), M = (geo, m, x, y, z, par = g) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  M(new T.SphereGeometry(.42, 20, 16), snow, 0, .38, 0).scale.y = .9; M(new T.SphereGeometry(.31, 20, 16), snow, 0, .92, 0);
  const head = new T.Group(); head.position.y = 1.36; g.add(head);
  M(new T.SphereGeometry(.23, 20, 16), snow, 0, 0, 0, head);
  for (const s of [-1, 1]) { M(new T.SphereGeometry(.03, 8, 8), coal, s * .085, .05, .2, head); M(new T.SphereGeometry(.035, 8, 8), new T.MeshBasicMaterial({ color: 0xff9fb5, transparent: true, opacity: .55 }), s * .13, -.03, .185, head).scale.z = .3; }
  M(new T.ConeGeometry(.04, .18, 10), mat(0xff8a3d), 0, 0, .3, head).rotation.x = Math.PI / 2;
  for (let i = -2; i <= 2; i++) M(new T.SphereGeometry(.016, 6, 6), coal, i * .035, -.085 + Math.abs(i) * .012, .205, head);
  M(new T.CylinderGeometry(.21, .21, .03, 18), coal, 0, .2, 0, head); M(new T.CylinderGeometry(.14, .15, .2, 18), coal, 0, .31, 0, head); M(new T.CylinderGeometry(.152, .152, .045, 18), mat(0xc8323a), 0, .235, 0, head);
  M(new T.TorusGeometry(.2, .055, 10, 22), mat(0xc8323a), 0, 1.16, 0).rotation.x = Math.PI / 2; M(new T.BoxGeometry(.09, .28, .05), mat(0xc8323a), .13, 1.02, .2).rotation.z = -.2;
  for (const y of [.86, .98]) M(new T.SphereGeometry(.028, 8, 8), coal, 0, y, .3);
  const arms = []; for (const s of [-1, 1]) { const a = new T.Group(); a.position.set(s * .27, 1, 0); g.add(a); const st = M(new T.CylinderGeometry(.014, .02, .42, 6), mat(0x6b4329), s * .19, .08, 0, a); st.rotation.z = -s * 1.1; arms.push(a); }
  return { g, head, arms };
}

// 도착 지점에 세우는 크리스마스 트리(크리스마스 에디션)
export function xmasTree(T, mat, glow) {
  const g = new T.Group(), gm = mat(0x2f8a52, { roughness: .9 }), cols = [0xff5a5a, 0xffd24a, 0x6ac8ff, 0xff9ed0, 0xffffff];
  const trunk = new T.Mesh(new T.CylinderGeometry(.28, .34, 1, 10), mat(0x6b4329)); trunk.position.y = .5; trunk.castShadow = true; g.add(trunk);
  for (let i = 0; i < 4; i++) { const r = 1.9 - i * .42, c = new T.Mesh(new T.ConeGeometry(r, 1.7, 18), gm); c.position.y = 1.6 + i * 1.05; c.castShadow = true; g.add(c); const sn = new T.Mesh(new T.ConeGeometry(r * .55, .5, 18), mat(0xffffff, { roughness: 1 })); sn.position.y = 2.25 + i * 1.05; g.add(sn);
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + i, col = cols[(k + i) % 5], o = new T.Mesh(new T.SphereGeometry(.13, 10, 8), new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.1 })); o.position.set(Math.sin(a) * r * .8, 1.05 + i * 1.05, Math.cos(a) * r * .8); g.add(o); } }
  const top = glow(0xffe9a8, 4.5, .9); top.position.y = 6.4; g.add(top);
  return g;
}
