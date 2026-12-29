// 놀이 마당에 놓이는 물건들. 모두 코드로 빚었고, 놀이할 때만 보인다.
import * as THREE from 'three';
import { SOFT, sculpt, ball, limb, noise, rng, mat, mesh, leafMat } from './sculpt.js';
import { FLOWERS, flowerGeo } from './plants.js';
import { acorn, berry } from './critters.js';
import { ground } from './world.js';
const G = THREE.Group, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = new THREE.SphereGeometry(1, 26, 18), { sin, cos, PI } = Math, lat = (l, n = 36) => new THREE.LatheGeometry(l.map((p) => new THREE.Vector2(...p)), n);
const group = (...k) => { const g = new G(); g.add(...k); return g; };
const wood = (c) => mat({ color: c, roughness: 0.8 }, { bump: 'vn(vec3(p.x*26.,p.y*2.5,p.z*26.))', amount: 0.011, rim: 0.5 });
const BARK = 'pow(abs(vn(vec3(p.x*7.,p.y*1.3,p.z*7.)+vn(p*2.5)*2.)*2.-1.),.6)*.75+vn(p*22.)*.25';

/** 뚜껑이 열리는 바구니. lift(0~1) */
export function basket() {
  const straw = (c) => mat({ color: c, roughness: 0.9, side: THREE.DoubleSide }, { bump: 'step(.5,fract(atan(p.z,p.x)*4.1+floor(p.y*15.)*.5))*.6+abs(sin(p.y*47.))*.4', amount: 0.035 }), body = mesh(lat([[0, 0.02], [0.5, 0.02], [0.62, 0.3], [0.66, 0.74], [0.6, 0.74], [0.55, 0.3], [0.44, 0.1], [0, 0.1]]), straw('#c99555')), rim = mesh(new THREE.TorusGeometry(0.64, 0.05, 10, 40), wood('#a8743c'), [0, 0.74, 0], [PI / 2, 0, 0]);
  const lid = group(mesh(lat([[0, 0.24], [0.2, 0.22], [0.5, 0.12], [0.7, 0], [0.62, -0.03], [0, 0.08]]), straw('#d9a865')), mesh(S, wood('#a8743c'), [0, 0.29, 0], [0, 0, 0], 0.09), mesh(new THREE.TorusGeometry(0.685, 0.035, 8, 40), wood('#b98149'), [0, 0, 0], [PI / 2, 0, 0])); lid.position.set(0, 0.78, 0); const bow = mat({ color: '#e2452f', roughness: 0.8 }); body.add(mesh(new THREE.TorusGeometry(0.655, 0.045, 8, 40), bow, [0, 0.42, 0], [PI / 2, 0, 0], [1, 1, 1.6]));
  const g = group(body, rim, lid); return { g, id: 'basket', top: 0.98, mouth: 0.62, r: 0.95, lift(k) { lid.position.set(-0.62 * k, 0.78 + 0.5 * sin(k * PI * 0.62), -0.1 * k); lid.rotation.z = 1.05 * k; } };
}
/** 항아리 */
export function pot() {
  const clay = (c) => mat({ color: c, roughness: 0.38, clearcoat: 0.5, side: THREE.DoubleSide }, { rim: 0.6 }), body = mesh(lat([[0, 0.02], [0.36, 0.02], [0.56, 0.24], [0.63, 0.52], [0.52, 0.82], [0.4, 0.92], [0.45, 1.0], [0.37, 1.0], [0.33, 0.9], [0.45, 0.76], [0.54, 0.5], [0.46, 0.24], [0, 0.12]]), clay('#3f7fb8'));
  const band = clay('#f3e2b8'); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; body.add(mesh(S, band, [cos(a) * 0.615, 0.52, sin(a) * 0.615], [0, -a, 0], [0.035, 0.075, 0.075])); }
  const lid = group(mesh(lat([[0, 0.2], [0.16, 0.18], [0.4, 0.07], [0.5, 0], [0, 0.0]]), clay('#3f7fb8')), mesh(S, band, [0, 0.24, 0], [0, 0, 0], 0.085)); lid.position.y = 1.0;
  return { g: group(body, lid), id: 'pot', top: 1.22, mouth: 0.8, r: 0.9, lift(k) { lid.position.set(-0.55 * k, 1.0 + 0.45 * sin(k * PI * 0.62), -0.1 * k); lid.rotation.z = 1.0 * k; } };
}
const leafShape = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(0.42, -0.3, 0.42, 0.2, 0, 0.55); s.bezierCurveTo(-0.42, 0.2, -0.42, -0.3, 0, -0.5); const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.35 + p.getY(i) ** 2 * 0.3); g.computeVertexNormals(); return g; })();
/** 나뭇잎 더미. 들추면 양옆으로 갈라짐 */
export function leaves() {
  const R = rng(8), cols = ['#e2622a', '#f2a93a', '#c9402a', '#f6cf4e', '#b7702c'], g = new G(), list = [], mats = cols.map((c) => mat({ color: c, side: THREE.DoubleSide, roughness: 0.6 }, { rim: 0.6 }));
  for (let i = 0; i < 74; i++) { const v = i / 74, a = i * 2.399, r = 0.78 * Math.sqrt(1 - v * 0.93) * (0.55 + 0.5 * R()), y = 0.05 + 0.72 * v ** 0.8 * (0.8 + R() * 0.25), m = mesh(leafShape, mats[i % 5], [cos(a) * r, y, sin(a) * r], [-PI / 2 + (R() - 0.5) * 0.9, 0, R() * 6.3], 0.56 + R() * 0.2); m.rotation.order = 'YXZ'; m.rotation.y = R() * 6.3; g.add(m); list.push([m, m.position.clone(), V(cos(a) * 0.5, 0.18, sin(a) * 0.35), R()]); }
  g.add(mesh(S, mats[4], [0, 0.18, 0], [0, 0, 0], [0.68, 0.34, 0.6])); return { g, id: 'leaves', top: 0.92, mouth: 0.4, r: 0.95, lift(k) { for (const [m, p, d, s] of list) { const e = Math.min(1, k * (0.7 + s * 0.5)); m.position.copy(p).addScaledVector(d, e); m.position.y += sin(e * PI) * 0.4; } } };
}
/** 버섯 */
export function mushroom(col = '#e2452f', s = 1) {
  const wm = mat({ color: '#fff0d6', roughness: 0.6 }), g = group(mesh(lat([[0, 0], [0.34, 0], [0.26, 0.4], [0.2, 0.9], [0, 0.9]], 24), wm), mesh(lat([[0, 0.78], [0.3, 0.76], [0.9, 0.7], [1.0, 0.76], [0.95, 0.95], [0.68, 1.26], [0.32, 1.44], [0, 1.48]]), mat({ color: col, roughness: 0.32, clearcoat: 0.5 }, { rim: 0.6 })));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + 0.62 * Math.sqrt(i / 9); g.add(mesh(S, wm, [cos(a) * r, 1.49 - r * r * 0.62, sin(a) * r], [sin(a) * r * 0.9, 0, -cos(a) * r * 0.9], [0.12, 0.05, 0.12])); } g.scale.setScalar(s); return { g, id: 'mushroom', top: 1.5 * s, r: 1.05 * s };
}
/** 도토리 모형(크게) */
export function bigAcorn(s = 0.95) { const a = acorn(s); a.position.y = 0.62 * s; a.rotation.z = 0.12; const g = group(a); return { g, id: 'acorn', top: 1.15 * s, r: 0.85 * s }; }
const petalM = {}, FL = { red: '튤립 빨강', yellow: '해바라기', blue: '수국 파랑', pink: '코스모스 분홍', white: '데이지', purple: '아네모네 보라' };
/** 한 송이로 크게 세운 들꽃. k: red | yellow | blue | pink | white | purple */
export function flower(k = 'red', s = 1.7) {
  const F = FLOWERS.find((f) => f.name === FL[k]), geo = (petalM[k] ??= flowerGeo(F)); geo.computeBoundingBox(); const h = geo.boundingBox.max.y; const m = new THREE.Mesh(geo, (flower.m ??= leafMat({ vertexColors: true, roughness: 0.6 }, { sway: 0.03, glow: 0.45, custom: false, root: true }))); m.castShadow = m.receiveShadow = true; m.scale.setScalar(s / h); const g = group(m); return { g, id: 'flower', kind: k, top: s, r: 0.75, head: s * 0.84 };
}
/** 누운 통나무. 옆에서 보면 뒤가 가려진다 */
export function log(R0 = 1.05, L = 3.6) {
  const geo = sculpt([limb([0, 0, -L / 2], [0, 0, L / 2], R0, R0 * 0.96, '#8a5c38'), limb([0.2, R0 * 0.7, 0.3], [0.35, R0 * 1.24, 0.55], 0.24, 0.15, '#8a5c38')], { cell: 0.09, k: 0.12, cut: [ball([0, 0, L / 2 + 1.0], [3, 3, 1.0]), ball([0, 0, -L / 2 - 1.0], [3, 3, 1.0])], disp: (x, y, z) => (noise(x * 3, y * 3, z * 0.8) - 0.5) * 0.16, paint: (c, x, y, z, a, ny) => { if (noise(x * 1.6, y * 1.6, z * 1.6) + ny * 0.5 > 0.86) c.set('#7da036'); } });
  const rings = document.createElement('canvas'); rings.width = rings.height = 256; const x = rings.getContext('2d', SOFT); x.fillStyle = '#e6b877'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#b97f42'; for (let r = 10; r < 128; r += 13) { x.lineWidth = 3 + (r % 3); x.beginPath(); for (let a = 0; a <= 6.4; a += 0.1) { const q = r * (1 + 0.05 * sin(a * 3 + r)); x.lineTo(128 + cos(a) * q, 128 + sin(a) * q); } x.stroke(); } const t = new THREE.CanvasTexture(rings); t.colorSpace = THREE.SRGBColorSpace; const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }), g = group(mesh(geo, mat({ vertexColors: true, roughness: 0.92 }, { bump: BARK, amount: 0.08, rim: 0.6 }), [0, R0 * 0.93, 0]));
  for (const s of [1, -1]) g.add(mesh(new THREE.CylinderGeometry(R0 * 0.9, R0 * 0.93, 0.1, 40), [mat({ color: '#a97444' }), face, face], [0, R0 * 0.93, s * (L / 2 + 0.02)], [s * PI / 2, 0, 0])); return { g, id: 'log', top: R0 * 1.9, r: 1.2 };
}
/** 그루터기 자리. h: 높이 */
export function stump(h = 0.8, r = 0.52) {
  const g = group(mesh(sculpt([limb([0, -0.2, 0], [0, h, 0], r * 1.12, r, '#8a5c38'), ...[0.5, 1.9, 3.2, 4.4, 5.5].map((a) => limb([cos(a) * r * 0.6, 0.12, sin(a) * r * 0.6], [cos(a) * r * 1.6, -0.12, sin(a) * r * 1.6], 0.16, 0.07, '#7d5233'))], { cell: 0.055, k: 0.16, cut: [ball([0, h + 2.0, 0], [3, 2.0, 3])], disp: (x, y, z) => (noise(x * 7, y * 2, z * 7) - 0.5) * 0.08, paint: (c, x, y, z, a, ny) => { if (ny > 0.8 && y > h * 0.8) c.set('#e6b877').lerp(new THREE.Color('#b9803f'), sin(Math.hypot(x, z) * 60) * 0.3 + 0.3); else if (noise(x * 3, y * 3, z * 3) + ny * 0.4 > 0.76) c.set('#7da036'); } }), mat({ vertexColors: true, roughness: 0.9 }, { bump: BARK, amount: 0.05 }))); return { g, id: 'stump', top: h, r: 0.9 };
}
/** 큰 바위. 다람쥐 한 마리가 뒤에 숨을 수 있음 */
export function boulder() { const g = sculpt([ball([0, 0.85, 0], [1.3, 1.1, 0.8], '#a3a08f'), ball([0.7, 0.5, 0.15], [0.85, 0.7, 0.7], '#99968a'), ball([-0.75, 0.45, 0.1], [0.75, 0.6, 0.65], '#aaa796')], { cell: 0.11, k: 0.28, disp: (a, b, d) => (noise(a * 2.2, b * 2.2, d * 2.2) - 0.5) * 0.34, paint: (q, a, b, d, nx, ny) => q.lerp(new THREE.Color('#7da036'), THREE.MathUtils.smoothstep(ny + noise(a * 2.4, b * 2.4, d * 2.4) * 0.5, 0.85, 1.25) * 0.85) }); return { g: group(mesh(g, mat({ vertexColors: true, roughness: 0.9 }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.05 }))), id: 'rock', top: 1.95, r: 1.4 }; }
/** 꽃봉오리. bloom(0~1) 로 벌어지고, honey 면 가운데에 꿀이 반짝임 */
export function bud() {
  const green = mat({ color: '#5a9a34', roughness: 0.6 }, { rim: 0.7 }), g = group(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.05, -0.1, 0), V(-0.03, 0.4, 0), V(0, 0.86, 0)]), 16, 0.055, 8), green)); for (const s of [1, -1]) g.add(mesh(leafShape, mat({ color: '#6fae3c', side: THREE.DoubleSide }, { rim: 0.6 }), [0.27 * s, 0.34, 0.05], [-0.4, 0, -1.0 * s], 0.62));
  const head = new G(); head.position.y = 0.92; g.add(head); const q = new THREE.SphereGeometry(1, 12, 10, 0, PI).scale(0.34, 0.62, 0.12).translate(0, 0.52, 0), pm = mat({ color: '#ffb52e', roughness: 0.45, sheen: 0.6, sheenColor: '#fff0b0', side: THREE.DoubleSide, emissive: '#ff9500', emissiveIntensity: 0.12 }, { rim: 0.7 }), pets = []; for (let i = 0; i < 7; i++) { const a = new G(), b = new G(); a.rotation.y = i / 7 * 2 * PI; b.position.z = 0.1; b.add(mesh(q, pm)); a.add(b); head.add(a); pets.push(b); }
  head.add(mesh(S, green, [0, 0.02, 0], [0, 0, 0], [0.2, 0.12, 0.2])); const honey = mesh(S, new THREE.MeshPhysicalMaterial({ color: '#ffa20a', roughness: 0.06, clearcoat: 1, emissive: '#ff8a00', emissiveIntensity: 0.6 }), [0, 0.16, 0], [0, 0, 0], [0.24, 0.17, 0.24]); head.add(honey); honey.visible = false;
  const o = { g, id: 'bud', top: 2.0, r: 0.95, k: 0, want: 0, honey, head: 1.5, update(t, dt) { o.k += (o.want - o.k) * (1 - Math.exp(-5 * dt)); for (const [i, p] of pets.entries()) p.rotation.x = -0.1 + o.k * 1.25 + sin(t * 1.3 + i) * 0.015; head.rotation.x = 0.28 + o.k * 0.4; g.rotation.z = sin(t * 0.9 + g.position.x) * 0.035; } }; o.update(0, 1); return o;
}
/** 비구름과 번개. on 이면 나타나 비를 뿌린다 */
export function cloud() {
  const cm = mat({ color: '#7f8fa3', roughness: 1 }, { rim: 1.1, rimColor: '#dfeaff' }), c = new G(); for (const [x, y, r] of [[0, 0, 0.75], [-0.85, -0.12, 0.52], [0.85, -0.1, 0.56], [0.33, 0.34, 0.55], [-0.4, 0.27, 0.5]]) c.add(mesh(S, cm, [x, y, 0], [0, 0, 0], [r, r * 0.8, r * 0.8]));
  const N = 60, rain = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.018, 0.2, 3, 6), new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.8 }), N), o = new THREE.Object3D(), b = new THREE.Shape(); rain.frustumCulled = false; c.add(rain); b.moveTo(0.1, 0); b.lineTo(-0.28, -0.75); b.lineTo(-0.02, -0.7); b.lineTo(-0.2, -1.45); b.lineTo(0.34, -0.5); b.lineTo(0.06, -0.55); b.lineTo(0.32, 0); const bolt = mesh(new THREE.ExtrudeGeometry(b, { depth: 0.08, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: '#fff27a' }), [0.5, -0.35, 0.4]); bolt.castShadow = false; c.add(bolt); bolt.visible = false; c.scale.setScalar(0); const q = { g: group(c), id: 'cloud', on: false, h: 3.9, flash: 0, update(t, dt) { q.flash = Math.max(0, q.flash - dt); bolt.visible = q.flash > 0 && (q.flash * 9 | 0) % 2 === 0; const k = c.scale.x + ((q.on ? 1 : 0) - c.scale.x) * (1 - Math.exp(-5 * dt)); c.scale.setScalar(k); q.g.visible = k > 0.01; for (let i = 0; i < N; i++) { const u = (t * 1.5 + i * 0.137) % 1; o.position.set(sin(i * 5.1) * 1.1, -0.5 - u * q.h, cos(i * 3.3) * 0.5); o.updateMatrix(); rain.setMatrixAt(i, o.matrix); } rain.instanceMatrix.needsUpdate = true; } }; return q;
}
/** 우산 삼는 커다란 잎 */
export function bigLeaf() { const g = new THREE.CircleGeometry(1.25, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y); p.setZ(i, -r * r * 0.3 + Math.abs(sin(Math.atan2(y, x) * 4.5)) * r * 0.05); } g.rotateX(-PI / 2); g.computeVertexNormals(); const m = mat({ color: '#5fae3a', side: THREE.DoubleSide, roughness: 0.45, clearcoat: 0.3 }, { rim: 0.8, bump: 'abs(sin(atan(p.z,p.x)*4.5))', amount: 0.05 }), o = group(mesh(g, m), mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.9, 8), mat({ color: '#6fae3c' }, { rim: 0.6 }), [0, -0.95, 0])); return { g: o, id: 'leaf', top: 0, r: 1 }; }
export function bigBerry(s = 0.26) { const g = group(berry(s)); return { g, id: 'berry', top: s, r: 0.5 }; }

/** 물건을 땅에 놓는다 */
export const put = (o, x, z, y = 0) => { o.g.position.set(x, ground(x, z) + y, z); o.g.visible = true; return o; };
const TREE = { yellow: ['#f7c62e', '#ffe07a', '#e09a12'], green: ['#5fae3a', '#8ccc55', '#3d8a34'], red: ['#e2452f', '#f77a4a', '#b32d2a'], pink: ['#ff9cc4', '#ffc8de', '#ee6fa4'] };
/** 색으로 구별되는 둥근 나무 */
export function tree(k = 'yellow') {
  const R = rng(k.length * 7 + 3), g = group(mesh(sculpt([limb([0, -0.2, 0], [0.06, 1.5, 0], 0.24, 0.15, '#8a5c38'), limb([0.05, 1.1, 0], [0.55, 1.75, 0.1], 0.1, 0.06, '#8a5c38'), limb([0.02, 1.0, 0], [-0.5, 1.7, 0.05], 0.1, 0.06, '#8a5c38')], { cell: 0.05, k: 0.1 }), mat({ vertexColors: true, roughness: 0.9 }, { bump: BARK, amount: 0.05 }))), mats = TREE[k].map((c) => mat({ color: c, side: THREE.DoubleSide, roughness: 0.6 }, { rim: 0.7 })), core = mat({ color: TREE[k][2], roughness: 0.9 }), blobs = [[0, 2.25, 0, 0.92], [-0.62, 1.98, 0.12, 0.62], [0.66, 2.02, 0.05, 0.64], [0.1, 2.0, 0.5, 0.6], [0.05, 2.75, 0, 0.6]];
  const N = 420, inst = mats.map((m) => { const q = new THREE.InstancedMesh(leafShape, m, N / 3); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); return q; }), o = new THREE.Object3D(); for (const [x, y, z, r] of blobs) g.add(mesh(S, core, [x, y, z], [0, 0, 0], r * 0.88));
  for (let i = 0; i < N; i++) { const [x, y, z, r] = blobs[i % 5], u = R() * 2 - 1, a = R() * 6.283, h = Math.sqrt(1 - u * u), n = V(cos(a) * h, u, sin(a) * h); o.position.set(x, y, z).addScaledVector(n, r * 0.93); o.lookAt(o.position.clone().add(n).add(V((R() - 0.5) * 0.8, (R() - 0.5) * 0.8, (R() - 0.5) * 0.8))); o.rotateZ(R() * 6.3); o.scale.setScalar(0.34 + R() * 0.12); o.updateMatrix(); inst[i % 3].setMatrixAt((i / 3) | 0, o.matrix); }
  return { g, id: 'tree', kind: k, top: 3.3, r: 1.3 };
}
