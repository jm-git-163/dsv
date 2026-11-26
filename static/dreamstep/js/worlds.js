// 마블(World Labs Marble)에서 내보낸 3D 월드(.spz 스플랫 / 360 파노라마)를 게임 공간에 얹는 모듈.
// 설정 파일: worlds/worlds.json — 키는 lobby, l1 ~ l5.
//   { "pano": "worlds/l1_pano.png", "hideDecor": true,
//     "worlds": [ { "splat": "worlds/l1_start.spz", "at": "start", "scale": 1, "dy": 0, "dz": 0, "yaw": 0, "clip": 40, "range": 260 } ] }
//   at: "start" | "cp1" | "cp2" | "cp3" | "goal" | [x, y, z]   (그 발판 위치에 월드 원점을 둠)
//   실측(2026-11-19, Spark 2.4 + 마블 1.1 저해상도 SPZ): 뒤집지 않아도 바로 서고, 원점 높이가 곧 바닥 높이, 배율 1이 실제 크기.
//   clip: 원점에서 이 반지름(m) 밖의 스플랫을 지움 → 월드에 딸린 '하늘 껍질'을 걷어내고 가까운 지형만 남길 때 사용.
let cfg = null, mod = null;

export async function loadConfig() {
  if (cfg) return cfg;
  try { const r = await fetch('worlds/worlds.json', { cache: 'no-store' }); cfg = r.ok ? await r.json() : {}; } catch (e) { cfg = {}; }
  return cfg;
}

export async function placeWorlds(key, { THREE, renderer, scene, anchors }) {
  const c = await loadConfig(); let e = c[key] ?? c[key.replace(/_xmas$/, '')]; if (!e) return null; if (Array.isArray(e)) e = { worlds: e };   // 크리스마스판 전용 항목(…_xmas)이 없으면 기본 항목을 씀
  const out = { hideDecor: !!e.hideDecor, hideStart: !!e.hideStart, pano: e.pano || null, kill: e.kill, items: [] };
  const list = (e.worlds || []).filter(w => w.splat);
  if (!list.length) return out;
  if (!mod) { mod = await import('@sparkjsdev/spark'); scene.add(new mod.SparkRenderer({ renderer })); }
  for (const w of list) {
    const a = Array.isArray(w.at) ? { x: w.at[0], y: w.at[1], z: w.at[2] } : anchors[w.at || 'start']; if (!a) continue;
    const g = new THREE.Group(); g.position.set(a.x + (w.dx || 0), a.y + (w.dy || 0), a.z + (w.dz || 0)); g.rotation.y = (w.yaw || 0) * Math.PI / 180; g.scale.setScalar(w.scale || 1);
    const mesh = new mod.SplatMesh({ url: w.splat }); if (w.flip) mesh.quaternion.set(1, 0, 0, 0);
    if (w.clip) { const edit = new mod.SplatEdit({ rgbaBlendMode: mod.SplatEditRgbaBlendMode.MULTIPLY, invert: true, softEdge: w.clip * .08 }); edit.add(new mod.SplatEditSdf({ type: mod.SplatEditSdfType.SPHERE, radius: w.clip, opacity: 0 })); mesh.add(edit); }
    g.add(mesh); out.items.push({ g, mesh, range: w.range ?? 260 });
  }
  return out;
}
