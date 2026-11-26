// 파라메트릭 캐릭터(1단계 블로킹용). 생성 에셋(GLB)으로 교체할 때 이 파일만 바꾸면 됩니다.
export const SKIN = [0xffe2cf, 0xf6c9a8, 0xe0a57e, 0xc08258, 0x8d5a3b, 0x5c3a26];
export const HAIRC = [0x1d1a1a, 0x4a2f22, 0x8a5a34, 0xd9a441, 0xf2e3b3, 0xe8707e, 0x8f7be8, 0x5fc7c2, 0xf4f4f6, 0xb5462f];
export const HAIRS = ['숏컷', '단발', '긴 생머리', '포니테일', '양갈래', '똥머리', '삐죽머리', '뽀글머리', '양쪽 똥머리', '모히칸'];
export const EYES = [
  { n: '호수', c: 0x4a90d9, sy: 1 }, { n: '밤', c: 0x3a2a22, sy: 1 }, { n: '숲', c: 0x4f9d69, sy: 1 }, { n: '꿀', c: 0xd08a2e, sy: 1 }, { n: '제비꽃', c: 0x8a63d2, sy: 1 },
  { n: '졸린 눈', c: 0x3a2a22, sy: .6 }, { n: '또렷한 눈', c: 0x2f6fb5, sy: 1.25, lash: 1 }, { n: '장미', c: 0xd4577a, sy: 1, lash: 1 }, { n: '은빛', c: 0x9aa7b8, sy: .8 }, { n: '별빛', c: 0x1fb8c9, sy: 1.15, spark: 1 }];
export const OUTFITS = [
  { n: '크림 니트', top: 0xf3e6cf, bot: 0x4b4f63, st: 'tee' }, { n: '라벤더 후디', top: 0xb9a4f0, bot: 0x39355a, st: 'hood' }, { n: '민트 원피스', top: 0x9fe0cf, bot: 0x9fe0cf, st: 'dress' }, { n: '복숭아 멜빵', top: 0xfff3e6, bot: 0xf2a48a, st: 'overall' },
  { n: '밤하늘 트랙', top: 0x27335e, bot: 0x1b2242, st: 'tee' }, { n: '딸기 원피스', top: 0xf28aa5, bot: 0xf28aa5, st: 'dress' }, { n: '레몬 후디', top: 0xf6de7a, bot: 0x6c7a89, st: 'hood' }, { n: '하늘 멜빵', top: 0xffffff, bot: 0x7fb6f0, st: 'overall' },
  // 크리스마스 에디션 의상
  { n: '🎅 산타', top: 0xc8323a, bot: 0xc8323a, st: 'tee', acc: 'santa' }, { n: '🦌 루돌프', top: 0x8a5a3a, bot: 0x6b4329, st: 'hood', acc: 'antler' }, { n: '🧝 엘프', top: 0x2f9a5a, bot: 0xc8323a, st: 'tee', acc: 'elf' },
  { n: '⛄ 눈사람 니트', top: 0xf7fbff, bot: 0x5a7fb5, st: 'tee', acc: 'scarf' }, { n: '🎄 트리 원피스', top: 0x2f8a52, bot: 0x2f8a52, st: 'dress', acc: 'tree' }];

export function buildCharacter(T, look, crown) {
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .7, ...o });
  const g = new T.Group(); g.rotation.order = 'YXZ';
  const of = OUTFITS[look.outfit], e = EYES[look.eyes], dress = of.st === 'dress';
  const skin = mat(SKIN[look.skin], { roughness: .55 }), top = mat(of.top, { side: T.DoubleSide }), bot = mat(of.bot), hair = mat(HAIRC[look.hairColor], { roughness: .5, side: T.DoubleSide }), white = mat(0xffffff), dark = mat(0x2a2233, { roughness: .4 });
  const M = (geo, m, x, y, z, par) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; (par || g).add(o); return o; };

  const body = new T.Group(); body.position.y = .82; g.add(body);
  M(new T.CapsuleGeometry(.15, .3, 6, 16), top, 0, .27, 0, body).scale.set(1.12, 1, .78);
  M(new T.CylinderGeometry(.048, .055, .1, 12), skin, 0, .57, 0, body);
  M(new T.SphereGeometry(.16, 16, 12), dress ? top : bot, 0, .03, 0, body).scale.set(1.08, .75, .82);
  if (dress) M(new T.CylinderGeometry(.17, .36, .46, 20, 1, true), top, 0, -.16, 0, body);
  if (of.st === 'hood') { M(new T.SphereGeometry(.13, 14, 10), top, 0, .55, -.1, body).scale.set(1.25, .8, .9); M(new T.BoxGeometry(.2, .09, .03), mat(0xffffff, { transparent: true, opacity: .35 }), 0, .18, .12, body); }
  if (of.st === 'overall') { M(new T.BoxGeometry(.2, .2, .04), bot, 0, .3, .115, body); for (const s of [-1, 1]) M(new T.BoxGeometry(.035, .3, .25), bot, s * .09, .42, 0, body); }

  const head = new T.Group(); head.position.y = .74; body.add(head);
  M(new T.SphereGeometry(.15, 24, 18), skin, 0, 0, 0, head).scale.set(1, 1.1, 1.02);
  for (const s of [-1, 1]) {
    const eg = new T.Group(); eg.position.set(s * .056, .005, .138); eg.rotation.y = s * .3; head.add(eg);
    const N = (geo, m, x, y, z) => { const o = M(geo, m, x, y, z, eg); o.castShadow = false; return o; };
    N(new T.SphereGeometry(.03, 12, 10), white, 0, 0, 0).scale.set(1, e.sy, .35);
    N(new T.SphereGeometry(.019, 12, 10), mat(e.c, { roughness: .25 }), 0, 0, .008).scale.set(1, Math.min(1, e.sy + .1), .4);
    N(new T.SphereGeometry(.009, 8, 8), dark, 0, 0, .014).scale.z = .4;
    N(new T.SphereGeometry(.0045, 6, 6), white, .007, .008, .017);
    if (e.spark) N(new T.SphereGeometry(.004, 6, 6), white, -.006, -.006, .017);
    if (e.lash) N(new T.BoxGeometry(.062, .008, .01), dark, s * .004, .03 * e.sy, .006).rotation.z = -s * .18;
    N(new T.BoxGeometry(.05, .009, .01), hair, 0, .05 + .012 * e.sy, .003).rotation.z = -s * .1;
    N(new T.CircleGeometry(.024, 12), new T.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: .32 }), s * .014, -.05, -.003);
  }
  M(new T.SphereGeometry(.016, 10, 8), mat(0xd8607a), 0, -.062, .14, head).scale.set(1.3, .5, .4);
  M(new T.SphereGeometry(.012, 8, 8), skin, 0, -.02, .153, head);

  // 머리카락 10종
  const H = (geo, x, y, z) => M(geo, hair, x, y, z, head);
  const S = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = H(new T.SphereGeometry(r, 16, 12), x, y, z); o.scale.set(sx, sy, sz); return o; };
  const shell = (h, y) => H(new T.CylinderGeometry(.166, .172, h, 22, 1, true, Math.PI - 1.9, 3.8), 0, y, -.005);
  const st = look.hair;
  { const c = H(new T.SphereGeometry(.162, 24, 16, 0, Math.PI * 2, 0, Math.PI * .56), 0, .012, -.012); c.scale.set(1.02, 1.12, 1.06); c.rotation.x = -.6; }
  if (st !== 9 && st !== 6) S(.09, 0, .12, .085, 1.45, .5, .75);
  if (st === 1) shell(.2, -.07);
  if (st === 2) { shell(.2, -.07); S(.13, 0, -.3, -.1, 1.15, 1.9, .45); }
  if (st === 3) { S(.05, 0, .06, -.17); H(new T.CapsuleGeometry(.045, .24, 4, 10), 0, -.1, -.23).rotation.x = .35; }
  if (st === 4) for (const s of [-1, 1]) { H(new T.CapsuleGeometry(.04, .22, 4, 10), s * .17, -.14, -.03).rotation.z = s * .25; S(.035, s * .155, 0, -.02); }
  if (st === 5) S(.075, 0, .19, -.05);
  if (st === 6) { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, c = H(new T.ConeGeometry(.05, .16, 8), Math.sin(a) * .09, .15, Math.cos(a) * .09 - .02); c.rotation.set(Math.cos(a) * .7, 0, -Math.sin(a) * .7); } H(new T.ConeGeometry(.055, .18, 8), 0, .21, -.01); }
  if (st === 7) S(.2, 0, .1, -.06);
  if (st === 8) for (const s of [-1, 1]) S(.065, s * .11, .17, -.03);
  if (st === 9) for (let i = 0; i < 5; i++) S(.045, 0, .185 - i * i * .012, .07 - i * .055, .6, 1.2, 1);
  if (crown) { const gold = mat(0xffd24a, { emissive: 0xffa800, emissiveIntensity: .5, roughness: .25, metalness: .6 }); M(new T.CylinderGeometry(.085, .07, .05, 16, 1, true), gold, 0, .235, -.01, head).material.side = T.DoubleSide; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; M(new T.ConeGeometry(.02, .05, 6), gold, Math.sin(a) * .08, .28, Math.cos(a) * .08 - .01, head); } }

  // 크리스마스 소품
  const red = mat(0xc8323a), fur = mat(0xffffff, { roughness: 1 }), gold = mat(0xffd24a, { emissive: 0xffa800, emissiveIntensity: .6, roughness: .3 });
  if (of.acc === 'santa') {
    const hat = M(new T.ConeGeometry(.15, .3, 18), red, 0, .27, -.03, head); hat.rotation.set(-.35, 0, -.25);
    M(new T.TorusGeometry(.15, .035, 10, 24), fur, 0, .13, -.01, head).rotation.x = Math.PI / 2 - .2;
    M(new T.SphereGeometry(.045, 10, 8), fur, .1, .4, -.1, head);
    M(new T.CylinderGeometry(.185, .185, .06, 20), mat(0x22202a), 0, .12, 0, body).scale.z = .78; M(new T.BoxGeometry(.07, .07, .03), gold, 0, .12, .14, body);
    M(new T.CylinderGeometry(.19, .19, .05, 20), fur, 0, -.02, 0, body).scale.z = .8; M(new T.BoxGeometry(.05, .5, .03), fur, 0, .3, .125, body);
  }
  if (of.acc === 'antler') {
    const br = mat(0x5a3a22); for (const s of [-1, 1]) { const a = M(new T.CylinderGeometry(.014, .02, .2, 6), br, s * .085, .24, -.02, head); a.rotation.z = -s * .4; const b2 = M(new T.CylinderGeometry(.01, .014, .1, 6), br, s * .15, .29, -.02, head); b2.rotation.z = -s * 1.1; const c2 = M(new T.CylinderGeometry(.01, .014, .09, 6), br, s * .09, .32, -.02, head); c2.rotation.z = s * .3; M(new T.SphereGeometry(.035, 8, 6), mat(0x8a5a3a), s * .13, .15, -.02, head).scale.set(.6, 1.2, .9); }
    M(new T.SphereGeometry(.026, 12, 10), new T.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2020, emissiveIntensity: 1.2, roughness: .3 }), 0, -.02, .16, head);
  }
  if (of.acc === 'elf') {
    const gr = mat(0x2f9a5a), hat = M(new T.ConeGeometry(.145, .34, 18), gr, 0, .29, -.02, head); hat.rotation.x = -.25;
    M(new T.TorusGeometry(.145, .028, 10, 24), red, 0, .13, -.01, head).rotation.x = Math.PI / 2 - .2; M(new T.SphereGeometry(.03, 8, 8), gold, 0, .46, -.07, head);
    for (const s of [-1, 1]) { const e2 = M(new T.ConeGeometry(.03, .1, 8), skin, s * .165, .02, 0, head); e2.rotation.z = -s * 1.1; }
    for (const s of [-1, 0, 1]) M(new T.ConeGeometry(.05, .09, 4), red, s * .1, .52, .08 - Math.abs(s) * .05, body).rotation.x = Math.PI;
  }
  if (of.acc === 'scarf') {
    M(new T.TorusGeometry(.085, .04, 10, 20), red, 0, .57, 0, body).rotation.x = Math.PI / 2; M(new T.BoxGeometry(.07, .22, .035), red, .06, .44, .12, body);
    const bn = M(new T.SphereGeometry(.166, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), mat(0x5a7fb5), 0, .03, -.01, head); bn.scale.set(1.03, 1.1, 1.07); bn.rotation.x = -.35; M(new T.SphereGeometry(.045, 10, 8), fur, 0, .23, -.07, head);
    for (const y of [.36, .26, .16]) M(new T.SphereGeometry(.016, 8, 6), mat(0x22202a), 0, y, .125, body);
  }
  if (of.acc === 'tree') {
    const st2 = M(new T.OctahedronGeometry(.055), gold, 0, .25, -.01, head); st2.scale.set(1, 1.3, .5);
    const cols = [0xff5a5a, 0xffd24a, 0x6ac8ff, 0xff9ed0]; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + (i % 2) * .3, y = -.05 - (i % 3) * .11, r = .2 + (-.05 - y) * .37; M(new T.SphereGeometry(.022, 8, 6), new T.MeshStandardMaterial({ color: cols[i % 4], emissive: cols[i % 4], emissiveIntensity: .7 }), Math.sin(a) * r, y, Math.cos(a) * r, body); }
    M(new T.TorusGeometry(.165, .02, 8, 20), gold, 0, .5, 0, body).rotation.x = Math.PI / 2;
  }

  const arm = s => { const a = new T.Group(); a.position.set(s * .205, .46, 0); body.add(a); M(new T.CapsuleGeometry(.05, .17, 4, 10), top, 0, -.12, 0, a); M(new T.CapsuleGeometry(.042, .19, 4, 10), skin, 0, -.36, 0, a); M(new T.SphereGeometry(.05, 10, 8), skin, 0, -.52, 0, a); return a; };
  const leg = s => { const l = new T.Group(); l.position.set(s * .085, .82, 0); g.add(l); M(new T.CapsuleGeometry(.07, .56, 4, 10), dress ? skin : bot, 0, -.37, 0, l); M(new T.BoxGeometry(.13, .09, .24), white, 0, -.775, .035, l); return l; };
  return { g, body, head, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1), phase: 0 };
}

export function animateChar(ch, st, dt) {
  ch.phase += st.speed * dt * 1.9;
  const s = Math.sin(ch.phase), run = Math.min(1, st.speed / 6), k = 1 - Math.exp(-18 * dt);
  let la, ra, ll, rl, az = 0, tilt;
  if (st.water) { tilt = 1; la = Math.sin(st.t * 4) * 1.1 - 1.7; ra = Math.sin(st.t * 4 + Math.PI) * 1.1 - 1.7; ll = Math.sin(st.t * 6) * .4; rl = -ll; }
  else if (st.gliding) { tilt = .55; az = 1.35; la = ra = 0; ll = .25; rl = .1; }
  else if (!st.grounded) { la = ra = st.vy > 0 ? -2.3 : -1.1; ll = .7; rl = -.35; tilt = .1; az = .25; }
  else { la = s * run; ra = -la; ll = -s * .95 * run; rl = -ll; tilt = .12 * run; la += Math.sin(st.t * 1.6) * .03 * (1 - run); }
  const L = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
  L(ch.armL, 'x', la); L(ch.armR, 'x', ra); L(ch.armL, 'z', .08 + az); L(ch.armR, 'z', -.08 - az); L(ch.legL, 'x', ll); L(ch.legR, 'x', rl); L(ch.g, 'x', tilt);
  ch.body.position.y = .82 + Math.sin(st.t * 2) * .006 + Math.abs(s) * .02 * run * (st.grounded ? 1 : 0);
  ch.head.rotation.y = Math.sin(st.t * .7) * .12 * (1 - run);
}
