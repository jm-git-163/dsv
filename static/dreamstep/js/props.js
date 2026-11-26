// 꾸밈 에셋 도구.
//  - 모델: Kenney "Holiday Kit" 2.0 (CC0, models/holiday/). 모든 모델이 같은 색상표 텍스처를 쓰므로
//    한 레벨의 고정 소품을 통째로 한 메시로 합쳐 그림(그리기 호출 1번 → 스마트폰에서도 가벼움).
//  - 직접 만든 도형(눈 덮개·선물 상자·얼음 기둥 등)은 꼭짓점 색으로 칠해 역시 한 메시로 합침.
//  - 빛나는 창·등불은 더하기 혼합 판으로 한 메시.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DIR = 'models/holiday/', kit = {};
export const KIT = ['bench', 'candy-cane-green', 'candy-cane-red', 'floor-wood-snow', 'gingerbread-man', 'lantern', 'lights-colored', 'nutcracker', 'present-a-cube', 'present-a-rectangle', 'present-a-round', 'present-b-cube', 'present-b-rectangle', 'present-b-round', 'reindeer', 'rocks-large', 'rocks-medium', 'rocks-small', 'sled-long', 'sled', 'snow-flat-large', 'snow-flat', 'snow-pile', 'snowflake-a', 'snowflake-b', 'snowflake-c', 'snowman-hat', 'snowman', 'sock-red-cane', 'train-locomotive', 'train-tender', 'train-wagon-flat', 'train-wagon-logs', 'train-wagon-short', 'train-wagon', 'trainset-rail-detailed-straight', 'tree-decorated-snow', 'tree-decorated', 'tree-snow-a', 'tree-snow-b', 'tree-snow-c', 'tree', 'wreath-decorated', 'cabin-wall', 'cabin-window-a', 'cabin-window-b', 'cabin-doorway', 'cabin-wall-wreath', 'cabin-roof-snow-dormer', 'cabin-fence', 'cabin-corner'];
let kitMat = null, flatMat = null, glowMat = null, kitP = null;
export const kitOk = () => !!kitMat;
export const kitBox = n => kit[n] && kit[n].boundingBox;

const strip = g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
export function loadKit() {
  if (kitP) return kitP; const L = new GLTFLoader();
  return kitP = Promise.all(KIT.map(n => L.loadAsync(DIR + n + '.glb').then(g => {
    const geos = []; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; geos.push(strip(o.geometry.clone().applyMatrix4(o.matrixWorld))); if (!kitMat) kitMat = new THREE.MeshStandardMaterial({ map: o.material.map, roughness: .88, metalness: 0 }); });
    const geo = geos.length > 1 ? mergeGeometries(geos) : geos[0]; geo.computeBoundingBox(); kit[n] = geo;
  }).catch(e => console.warn('에셋을 불러오지 못했습니다:', n, e)))).then(() => {
    flatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, flatShading: true });
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
    return true;
  });
}

const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
const mat4 = (x, y, z, o) => { const s = o.s ?? 1; return M.compose(V.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), S.set(o.sx ?? s, o.sy ?? s, o.sz ?? s)); };
const paint = (g, color) => { C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const QUAD = new THREE.PlaneGeometry(1, 1);

export class Batch {
  constructor() { this.k = []; this.f = []; this.g = []; }
  // 키트 모델을 그 자리에(o: s 또는 sx/sy/sz 배율, ry 회전)
  kit(name, x, y, z, o = {}) { const g = kit[name]; if (g) this.k.push(g.clone().applyMatrix4(mat4(x, y, z, o))); return this; }
  // 키트 모델을 w×h×d 상자에 꼭 맞게 늘려, 윗면이 topY에 오도록(발판용)
  fit(name, x, topY, z, w, h, d, ry = 0) {
    const g = kit[name]; if (!g) return this; const b = g.boundingBox, quarter = Math.abs(Math.sin(ry)) > .7, bx = b.max.x - b.min.x, bz = b.max.z - b.min.z;
    M.compose(V.set(x, topY, z), Q.setFromEuler(E.set(0, ry, 0)), S.set((quarter ? d : w) / bx, h / (b.max.y - b.min.y), (quarter ? w : d) / bz));
    M.multiply(M2.makeTranslation(-(b.min.x + b.max.x) / 2, -b.max.y, -(b.min.z + b.max.z) / 2)); this.k.push(g.clone().applyMatrix4(M)); return this;
  }
  // 단색 도형
  geo(g, color, x, y, z, o = {}) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); this.f.push(paint(strip(g), color).applyMatrix4(mat4(x, y, z, o))); return this; }
  box(w, h, d, color, x, y, z, o) { return this.geo(new THREE.BoxGeometry(w, h, d), color, x, y, z, o); }                     // (x,y,z) = 중심
  cyl(rt, rb, h, color, x, y, z, seg = 12, o) { return this.geo(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, o); }
  cone(r, h, color, x, y, z, seg = 8, o) { return this.geo(new THREE.ConeGeometry(r, h, seg), color, x, y, z, o); }
  ball(r, color, x, y, z, o) { return this.geo(new THREE.IcosahedronGeometry(r, 1), color, x, y, z, o); }
  // 빛 번짐 판(창문·등불). ry로 방향, cross면 십자로 두 장
  glow(x, y, z, size, color, ry = 0, cross = false) { for (const r of cross ? [ry, ry + Math.PI / 2] : [ry]) this.g.push(paint(QUAD.clone(), color).applyMatrix4(mat4(x, y, z, { s: size, ry: r }))); return this; }
  build(o = {}) {
    const root = new THREE.Group(), add = (list, m, shadow) => { if (!list.length) return; const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = shadow && o.cast !== false; mesh.receiveShadow = shadow; if (!shadow) mesh.renderOrder = 4; root.add(mesh); for (const g of list) g.dispose(); };
    add(this.k, kitMat, true); add(this.f, flatMat, true); add(this.g, glowMat, false); this.k = []; this.f = []; this.g = []; return root;
  }
}
