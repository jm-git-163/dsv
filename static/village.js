// 3D 마을 광장 — Marble(.spz) 월드가 있으면 그것을, 없으면 코드로 만든 기본 마을을 보여 준다.
// 건물 위의 큰 이름표 버튼을 누르면 연습으로 들어간다. (키오스크·택시 연습 화면 자체는 실제와 같은 2D 화면)
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ic } from "/static/icons.js";
const SPOT = { kiosk: ["coffee", "coral"], taxi: ["taxi", "gold"], scam: ["phone-call", "violet"], info: ["shield-check", "mint"] };

const P = { coral: 0xE4502F, peach: 0xFFD9C4, cream: 0xFFF8F0, sun: 0xFFC83D, mint: 0x7FD6C6, mintD: 0x0E8C7F,
  lav: 0xB9A8FF, lavD: 0x6B4EE6, ink: 0x1F2340, grass: 0xBFE6B5, grassD: 0x9ED39A, path: 0xF3E3CF, white: 0xFFFFFF, wood: 0xC98E63 };

export async function mountVillage(host, onPick, opts = {}) {
  const edit = new URLSearchParams(location.search).has("edit");
  let cfg = {};
  try { const all = await (await fetch("/static/world/config.json", { cache: "no-cache" })).json();
    cfg = all.worlds ? (all.worlds[opts.world] || all.worlds[all.active]) : all; } catch (e) {}
  const cam0 = cfg.camera || { position: [0, 7, 15], target: [0, 0.8, 0] };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0xFFE3CF, 34, 80);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(cfg.fov || 42, 1, 0.1, 300);
  camera.position.fromArray(cam0.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.fromArray(cam0.target);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 2, maxDistance: 22,
    minPolarAngle: 0.55, maxPolarAngle: 1.25, autoRotate: false, autoRotateSpeed: 0.35, rotateSpeed: 0.6 });
  let idleTimer;
  controls.addEventListener("start", () => { controls.autoRotate = false; clearTimeout(idleTimer); });


  scene.add(new THREE.HemisphereLight(0xFFF3E6, 0xA8D49A, 1.15));
  const sunL = new THREE.DirectionalLight(0xFFE2C2, 2.4); sunL.position.set(9, 14, 7); sunL.castShadow = true;
  sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.radius = 5; sunL.shadow.bias = -0.0004;
  Object.assign(sunL.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 }); scene.add(sunL);

  let source = "procedural", pickTargets = [];
  if (cfg.splat) {
    try {
      const { SplatMesh, SparkRenderer } = await import("@sparkjsdev/spark");
      scene.add(new SparkRenderer({ renderer }));
      renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false; scene.environment = null;
      const world = new SplatMesh({ url: "/static/world/" + cfg.splat });
      if (cfg.splatFlip !== false) world.quaternion.set(1, 0, 0, 0);   // Marble(OpenCV 좌표) → three.js
      world.scale.setScalar(cfg.splatScale || 1);
      world.position.fromArray(cfg.splatPosition || [0, 0, 0]);
      scene.add(world); scene.fog = null; scene.background = new THREE.Color(0xF4EFE9);
      await world.initialized; source = "marble"; pickTargets = [world];
    } catch (e) { console.warn("Marble 월드를 불러오지 못해 기본 마을을 씁니다", e); }
  }
  if (source === "procedural") pickTargets = buildVillage(scene);

  // ---- 이름표(핫스팟): 3D 위치를 화면 좌표로 바꿔 큰 버튼을 띄움 ----
  const layer = document.createElement("div"); layer.className = "v-layer"; host.appendChild(layer);
  const spots = (cfg.hotspots || []).map(h => {
    const b = document.createElement("button");
    b.className = "v-spot"; b.type = "button"; b.dataset.id = h.id;
    const [icon, tile] = SPOT[h.id] || ["map-pin", "ink"];
    b.innerHTML = `<span class="tile ${tile}">${ic(icon, "fill")}</span><span>${h.label}</span>`;
    b.onclick = () => flyTo(new THREE.Vector3().fromArray(h.pos), () => onPick(h.id));
    layer.appendChild(b);
    return { el: b, p: new THREE.Vector3().fromArray(h.pos) };
  });

  // ---- 편집 모드: 화면을 두 번 누르면 그 지점 좌표를 알려 줌 (Marble 월드에 이름표 위치 잡기) ----
  if (edit) {
    const panel = document.createElement("pre"); panel.className = "v-edit"; host.appendChild(panel);
    const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const show = (extra = "") => (panel.textContent =
      `편집 모드\ncamera.position: [${camera.position.toArray().map(v => v.toFixed(2))}]\ncamera.target: [${controls.target.toArray().map(v => v.toFixed(2))}]\n${extra}`);
    controls.addEventListener("change", () => show());
    renderer.domElement.addEventListener("dblclick", ev => {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera({ x: ((ev.clientX - r.left) / r.width) * 2 - 1, y: -((ev.clientY - r.top) / r.height) * 2 + 1 }, camera);
      const hit = ray.intersectObjects(pickTargets, true)[0];
      const p = hit ? hit.point : ray.ray.intersectPlane(ground, new THREE.Vector3());
      if (p) show(`누른 지점 pos: [${p.toArray().map(v => v.toFixed(2))}]  (${hit ? "물체" : "바닥"})\n→ config.json 의 hotspots.pos 에 붙여 넣으세요 (이름표는 y 를 1~2 올리면 보기 좋아요)`);
    });
    show();
  }

  // 이름표를 누르면 카메라가 건물로 날아간 뒤 연습 시작 (게임식 전환)
  let fly = null;
  function flyTo(p, done) {
    if (opts.reduceMotion) return done();
    const from = camera.position.clone(), tFrom = controls.target.clone();
    const tTo = p.clone().setY(1.2), dir = from.clone().sub(tFrom).normalize();
    const to = tTo.clone().add(dir.multiplyScalar(6)).setY(Math.max(3.5, tTo.y + 3));
    fly = { t: 0, from, to, tFrom, tTo, done }; host.classList.add("flying");
  }
  const v = new THREE.Vector3();
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    // 세로 화면(휴대폰)에서는 한 발 물러서서 마을 전체가 보이게
    const base = new THREE.Vector3().fromArray(cam0.position).distanceTo(new THREE.Vector3().fromArray(cam0.target));
    const d = source === "marble" ? base : camera.aspect < 1 ? base / Math.pow(camera.aspect, 1.6) : base;
    controls.minDistance = d * 0.6; controls.maxDistance = d * 1.3;
    if (source === "marble") { controls.minPolarAngle = 1.2; controls.maxPolarAngle = 1.62; }
    camera.position.sub(controls.target).setLength(d).add(controls.target);
  }
  new ResizeObserver(resize).observe(host); resize();
  // 움직이는 버튼은 누르기 어렵다 → 자동 회전 없음. 처음 2초만 살짝 다가가는 연출.
  if (!opts.reduceMotion) { const end = camera.position.clone(); camera.position.lerp(controls.target, -0.25); let k = 0;
    const intro = () => { k += 0.025; camera.position.lerp(end, 0.06); if (k < 1) requestAnimationFrame(intro); }; intro(); }

  let alive = true, t0 = performance.now();
  renderer.setAnimationLoop(() => {
    if (!alive) return;
    const t = (performance.now() - t0) / 1000;
    if (fly) { fly.t = Math.min(1, fly.t + 0.028); const e = 1 - Math.pow(1 - fly.t, 3);
      camera.position.lerpVectors(fly.from, fly.to, e); controls.target.lerpVectors(fly.tFrom, fly.tTo, e);
      if (fly.t >= 1) { const d = fly.done; fly = null; setTimeout(d, 80); } }
    controls.update();
    scene.traverse(o => { const u = o.userData;
      if (u.bob !== undefined) o.position.y = u.bob + Math.sin(t * 1.4 + u.ph) * 0.12;
      if (u.sway) o.rotation.z = Math.sin(t * 1.2 + u.ph) * 0.035;
      if (u.drift) { o.position.x += u.drift; if (o.position.x > 22) o.position.x = -22; }
      if (u.bird) { const a = t * 0.22 + u.ph; o.position.x = Math.cos(a) * 8; o.position.z = Math.sin(a) * 5.5 - 6;   // 카메라 반대편(뒤쪽 하늘)에서 천천히 원을 그림
        o.rotation.y = Math.atan2(-Math.sin(a) * 8, Math.cos(a) * 5.5);                                                   // 나는 방향을 바라봄
        const f = Math.sin(t * 6 + u.ph * 3); u.wings.forEach(w => (w.rotation.z = w.userData.side * (f * 0.55 + 0.15))); o.position.y += Math.sin(t * 1.5 + u.ph) * 0.004; }
      if (u.spray) { const a = u.spray.array; for (let i = 0; i < a.length; i += 3) { const k = (t * 0.9 + i * 0.013) % 1;
        const ang = i * 2.39; a[i] = Math.cos(ang) * k * 0.75; a[i + 1] = 1.25 + k * 1.1 - k * k * 1.6; a[i + 2] = Math.sin(ang) * k * 0.75; } u.spray.needsUpdate = true; } });
    renderer.render(scene, camera);
    const w = host.clientWidth, h = host.clientHeight;
    for (const s of spots) {
      v.copy(s.p).project(camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
      s.el.style.opacity = vis ? "1" : "0"; s.el.tabIndex = vis ? 0 : -1;
      const bw = s.el.offsetWidth / 2 + 6, x = Math.min(w - bw, Math.max(bw, (v.x * 0.5 + 0.5) * w));
      const y = Math.min(h - 150, Math.max(s.el.offsetHeight + 140, (-v.y * 0.5 + 0.5) * h));
      s.el.style.transform = `translate(-50%,-100%) translate(${x}px,${y}px)`;
      s.el.style.zIndex = String(1000 - Math.round(v.z * 500));
    }
  });
  return { source, destroy() { alive = false; renderer.setAnimationLoop(null); renderer.dispose(); host.innerHTML = ""; } };
}

// ------------------------------------------------------------------ 기본 마을 (코드로 만든 3D · 라이선스 걱정 없음)
function skyTexture() {
  const c = document.createElement("canvas"); c.width = 4; c.height = 256; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#9FD0F2"); gr.addColorStop(.55, "#FFD9C2"); gr.addColorStop(1, "#FFEBDD");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function mat(c, o = {}) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0, ...o }); }
function sh(m) { m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; }
function rbox(w, h, d, c, r = 0.12) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat(c)); m.position.y = h / 2; return m; }
function roof(w, d, h, c) {
  const shape = new THREE.Shape(); shape.moveTo(-w / 2 - .25, 0); shape.lineTo(0, h); shape.lineTo(w / 2 + .25, 0); shape.lineTo(-w / 2 - .25, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d + .4, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 });
  g.translate(0, 0, -(d + .4) / 2); return new THREE.Mesh(g, mat(c, { roughness: .55 }));
}
function signBoard(text, bg, fg = "#fff", w = 2) {
  const cv = document.createElement("canvas"); cv.width = 640; cv.height = 192; const g = cv.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
  g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.roundRect(6, 14, 628, 172, 46); g.fill();
  g.fillStyle = gr; g.beginPath(); g.roundRect(0, 0, 628, 172, 46); g.fill();
  g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.roundRect(14, 10, 600, 70, 34); g.fill();
  g.fillStyle = fg; g.font = "800 84px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 314, 92);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3), new THREE.MeshBasicMaterial({ map: tx, transparent: true }));
}
function windowRow(g, w, y, z, n = 2, color = 0xFFF1C9) {
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n);
    const f = new THREE.Mesh(new RoundedBoxGeometry(w / n * .62, .78, .08, 2, .04), mat(0xFFFFFF)); f.position.set(x, y, z); g.add(f);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w / n * .5, .64), mat(color, { emissive: 0xFFD98A, emissiveIntensity: .35, roughness: .2 })); gl.position.set(x, y, z + .05); g.add(gl); }
}
function tree(x, z, s = 1, ph = 0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.1 * s, .16 * s, .9 * s, 8), mat(0xA86F4C)); trunk.position.y = .45 * s; g.add(trunk);
  const crown = new THREE.Group(); crown.position.y = .9 * s; crown.userData = { sway: true, ph };
  const greens = [0x7CC77A, 0x93D486, 0x69B86C];
  [[0, .55, 0, .75], [.35, .35, .1, .5], [-.32, .4, -.08, .52], [0, .95, .05, .48]].forEach(([a, b, c, r], i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 2), mat(greens[i % 3], { flatShading: false })); m.position.set(a * s, b * s, c * s); crown.add(m); });
  g.add(crown); g.position.set(x, 0, z); return sh(g);
}
function bush(x, z, s = 1) { const g = new THREE.Group();
  [[0, 0, .4], [.35, -.05, .3], [-.3, -.05, .32]].forEach(([a, b, r]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 2), mat(0x77C477)); m.position.set(a * s, r * s * .8 + b, 0); g.add(m); });
  const fl = [0xFF8FB1, 0xFFD24A, 0xFFFFFF]; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.07 * s, 8, 6), mat(fl[i % 3])); f.position.set((Math.random() - .5) * .8 * s, .45 * s + Math.random() * .15, (Math.random() - .5) * .5 * s); g.add(f); }
  g.position.set(x, 0, z); return sh(g); }
function lamp(x, z) { const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 2.2, 10), mat(0x2A3160, { metalness: .4, roughness: .4 })); p.position.y = 1.1; g.add(p);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), mat(0xFFF6D8, { emissive: 0xFFD98A, emissiveIntensity: .9 })); h.position.y = 2.3; g.add(h);
  g.position.set(x, 0, z); return sh(g); }
function bench(x, z, ry) { const g = new THREE.Group();
  const seat = new THREE.Mesh(new RoundedBoxGeometry(1.4, .1, .45, 2, .04), mat(0xC98E63)); seat.position.y = .45; g.add(seat);
  const back = new THREE.Mesh(new RoundedBoxGeometry(1.4, .4, .08, 2, .03), mat(0xC98E63)); back.position.set(0, .75, -.2); g.add(back);
  for (const sx of [-.55, .55]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.08, .45, .4), mat(0x2A3160)); l.position.set(sx, .22, 0); g.add(l); }
  g.position.set(x, 0, z); g.rotation.y = ry; return sh(g); }

function buildVillage(scene) {
  const picks = [];
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 72), mat(0xA9DB98, { roughness: .95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground); picks.push(ground);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(11, 72), mat(0xB8E3A6, { roughness: .95 })); inner.rotation.x = -Math.PI / 2; inner.position.y = .005; inner.receiveShadow = true; scene.add(inner);
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.7, .08, 64), mat(0xF4E4CF, { roughness: .9 })); plaza.position.y = .04; plaza.receiveShadow = true; scene.add(plaza);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, .07, 8, 80), mat(0xE7CDAE)); ring.rotation.x = Math.PI / 2; ring.position.y = .09; scene.add(ring);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const path = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 6), mat(0xF4E4CF)); path.rotation.x = -Math.PI / 2; path.rotation.z = -a; path.position.set(Math.sin(a) * 7, .02, Math.cos(a) * 7); path.receiveShadow = true; scene.add(path); }

  // 분수 + 물줄기
  const fountain = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.TorusGeometry(1.15, .2, 16, 48), mat(0xFFFFFF, { roughness: .35 })); basin.rotation.x = Math.PI / 2; basin.position.y = .35; fountain.add(basin);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.25, .35, 48, 1, true), mat(0xF6F1EA)); wall.position.y = .18; fountain.add(wall);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), mat(0x7CCBEB, { roughness: .1, metalness: .1, emissive: 0x2E8FC0, emissiveIntensity: .15 })); water.rotation.x = -Math.PI / 2; water.position.y = .3; fountain.add(water);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.14, .22, 1.1, 20), mat(0xFFFFFF, { roughness: .35 })); col.position.y = .75; fountain.add(col);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(.45, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xFFFFFF, { roughness: .35, side: THREE.DoubleSide })); bowl.position.y = 1.3; fountain.add(bowl);
  const sprayG = new THREE.BufferGeometry(); sprayG.setAttribute("position", new THREE.BufferAttribute(new Float32Array(160 * 3), 3));
  const spray = new THREE.Points(sprayG, new THREE.PointsMaterial({ color: 0xC9EEFF, size: .09, transparent: true, opacity: .85 })); spray.userData = { spray: sprayG.attributes.position }; fountain.add(spray);
  scene.add(sh(fountain));

  // 카페
  const cafe = new THREE.Group(); cafe.add(rbox(3.2, 2.4, 2.6, 0xFFF5EA)); windowRow(cafe, 3.2, 1.25, 1.31, 2);
  const cr = roof(3.2, 2.6, 1.3, 0xF0603F); cr.position.y = 2.4; cafe.add(cr);
  for (let i = 0; i < 6; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(.53, .08, .9), mat(i % 2 ? 0xFFFFFF : 0xF0603F)); st.position.set(-1.33 + i * .53, 1.95, 1.65); st.rotation.x = .38; cafe.add(st); }
  const cs = signBoard("꿈결 카페", ["#FF8A5C", "#E8472B"]); cs.position.set(0, 2.18, 1.34); cafe.add(cs);
  const tbl = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .05, 20), mat(0xFFFFFF)); top.position.y = .7; tbl.add(top);
  const um = new THREE.Mesh(new THREE.ConeGeometry(.75, .35, 12), mat(0xF0603F)); um.position.y = 1.65; tbl.add(um); const ul = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5), mat(0x555555)); ul.position.y = .85; tbl.add(ul);
  tbl.position.set(1.9, 0, 2.2); cafe.add(tbl);
  cafe.position.set(-3.6, 0, -3); cafe.rotation.y = .35; scene.add(sh(cafe)); picks.push(cafe);

  // 택시 정류장
  const stop = new THREE.Group();
  const shelter = new THREE.Mesh(new RoundedBoxGeometry(2.4, .12, 1.1, 2, .05), mat(0x2A3160)); shelter.position.set(0, 2.1, -.2); stop.add(shelter);
  for (const sx of [-1.1, 1.1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.1), mat(0x2A3160, { metalness: .4 })); p.position.set(sx, 1.05, -.6); stop.add(p); }
  const glassP = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), mat(0xCFE9FF, { transparent: true, opacity: .45, roughness: .05 })); glassP.position.set(0, 1.2, -.62); stop.add(glassP);
  const ts = signBoard("택시 타는 곳", ["#FFD866", "#FFB000"], "#3A2600", 1.7); ts.position.set(0, 2.45, .3); stop.add(ts);
  const taxi = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.1, .62, 1.05, 4, .2), mat(0xFFC233, { roughness: .35, metalness: .1 })); body.position.y = .55; taxi.add(body);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.2, .5, .95, 4, .18), mat(0xFFC233, { roughness: .35 })); cab.position.set(-.1, 1.05, 0); taxi.add(cab);
  const gl = new THREE.Mesh(new RoundedBoxGeometry(1.22, .32, .97, 3, .12), mat(0x7FB4DE, { roughness: .1, metalness: .3 })); gl.position.set(-.1, 1.08, 0); taxi.add(gl);
  const sign = new THREE.Mesh(new RoundedBoxGeometry(.45, .16, .22, 2, .05), mat(0xFFFFFF, { emissive: 0xFFF1C0, emissiveIntensity: .4 })); sign.position.set(-.1, 1.38, 0); taxi.add(sign);
  for (const [x, z] of [[-.65, .5], [.65, .5], [-.65, -.5], [.65, -.5]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.17, .08, 10, 20), mat(0x1F2340)); w.position.set(x, .25, z); taxi.add(w); }
  taxi.position.set(.2, 0, 1.0); taxi.rotation.y = .15; stop.add(taxi);
  stop.position.set(3.4, 0, -4.4); stop.rotation.y = -.4; scene.add(sh(stop)); picks.push(stop);

  // 공중전화
  const booth = new THREE.Group(); booth.add(rbox(1.15, 2.5, 1.15, 0x7C5CFF, .1));
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.5), mat(0xE8F1FF, { roughness: .1 })); bg.position.set(0, 1.25, .59); booth.add(bg);
  const bt = new THREE.Mesh(new RoundedBoxGeometry(1.35, .22, 1.35, 3, .08), mat(0x5A3BE0)); bt.position.y = 2.6; booth.add(bt);
  const bs = signBoard("공중전화", ["#A48BFF", "#6A45F5"], "#fff", 1.05); bs.position.set(0, 2.25, .6); booth.add(bs);
  booth.position.set(-3.2, 0, 2.6); booth.rotation.y = .45; scene.add(sh(booth)); picks.push(booth);

  // 마을 안심센터
  const hall = new THREE.Group(); hall.add(rbox(3.4, 2.8, 2.6, 0xFFFFFF)); windowRow(hall, 3.4, 1.8, 1.31, 3, 0xDDF7F1);
  const hr = roof(3.4, 2.6, 1.2, 0x18B99E); hr.position.y = 2.8; hall.add(hr);
  const door = new THREE.Mesh(new RoundedBoxGeometry(.9, 1.3, .08, 2, .05), mat(0x0B8C78)); door.position.set(0, .65, 1.32); hall.add(door);
  const hs = signBoard("마을 안심센터", ["#4FE0C2", "#0FA58C"], "#fff", 2.2); hs.position.set(0, 2.5, 1.33); hall.add(hs);
  const flag = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.6), mat(0x888888)); flag.position.set(1.4, 4.2, 0); hall.add(flag);
  hall.position.set(3.0, 0, 2.9); hall.rotation.y = -.45; scene.add(sh(hall)); picks.push(hall);

  // 소품
  [[-1.5, -1.6, .6], [1.6, -1.6, -.6], [-1.6, 1.6, 2.4], [1.6, 1.7, -2.4]].forEach(([x, z, r]) => scene.add(bench(x * 2.3, z * 2.3, r)));
  [[-4.6, .2], [4.6, -.3], [0, -4.9], [0, 4.9]].forEach(([x, z]) => scene.add(lamp(x, z)));
  [[-8, -5, 1.25, 0], [-9.5, 1, 1, 1], [8.5, -4.5, 1.15, 2], [9.2, 2.5, 1.35, 3], [-6.8, 6.8, .95, 4], [6.6, 7, 1.05, 5], [0, -8.2, 1.25, 6], [-3.4, -8.4, .95, 7], [3.8, -8.6, 1.05, 8], [-11, -2, 1.3, 9], [11, -1, 1.2, 10]].forEach(a => scene.add(tree(...a)));
  [[-5.8, 1.2], [5.8, .8], [-1.2, -6.6], [1.4, 6.4], [-6, -5.6], [6.4, 4.8]].forEach(([x, z]) => scene.add(bush(x, z, 1)));
  for (let i = 0; i < 6; i++) { const c = new THREE.Group(); const cm = mat(0xFFFFFF, { roughness: 1, emissive: 0xFFFFFF, emissiveIntensity: .25 });
    [[0, 0, 1], [1.1, -.15, .75], [-1.1, -.15, .8], [.4, .45, .7]].forEach(([x, y, r]) => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), cm); s.position.set(x, y, 0); c.add(s); });
    c.position.set(-20 + i * 8, 11 + (i % 2) * 1.5, -16 + (i % 3) * 3); c.userData = { drift: .004 + (i % 3) * .002 }; scene.add(c); }
  /* 하늘의 작은 새: 둥근 몸·머리·주황 부리·둥근 날개(어깨에서 퍼덕). 밝은 색으로, 카메라에서 먼 높은 곳을 난다 */
  const BIRD_COL = [0xFFF6E8, 0xD9ECFF, 0xFFE3D6];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group(), col = BIRD_COL[i], soft = { roughness: .85, emissive: col, emissiveIntensity: .18 };
    const body = new THREE.Mesh(new THREE.SphereGeometry(.2, 18, 14), mat(col, soft)); body.scale.set(.9, .85, 1.35); b.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), mat(col, soft)); head.position.set(0, .1, .24); b.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(.045, .12, 10), mat(0xFF9F43, { roughness: .6 })); beak.rotation.x = Math.PI / 2; beak.position.set(0, .08, .39); b.add(beak);
    for (const sx of [1, -1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), mat(0x3A2E2A, { roughness: .4 })); eye.position.set(sx * .07, .14, .33); b.add(eye); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.08, .2, 8), mat(col, soft)); tail.rotation.x = -Math.PI / 2; tail.position.set(0, .02, -.32); b.add(tail);
    const wingShape = new THREE.Shape(); wingShape.absellipse(0, 0, .26, .1, 0, Math.PI * 2);
    const wingGeo = new THREE.ShapeGeometry(wingShape, 16); wingGeo.rotateX(-Math.PI / 2); wingGeo.translate(.24, 0, 0);
    const wings = [];
    for (const sx of [1, -1]) { const pivot = new THREE.Group(); pivot.position.set(sx * .12, .05, 0); pivot.scale.x = sx;
      const w = new THREE.Mesh(wingGeo, mat(col, { ...soft, side: THREE.DoubleSide })); pivot.add(w); b.add(pivot); pivot.userData.side = sx; wings.push(pivot); }
    b.scale.setScalar(1.15); b.position.y = 9.2 + i * .7; b.userData = { bird: true, ph: i * 2.1, wings }; scene.add(b); }
  return picks;
}
