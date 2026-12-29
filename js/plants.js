// 식물 도감: 나무마다 다른 잎 모양, 실제 꽃을 본뜬 들꽃, 고사리, 먼 숲 그림
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SOFT, rng, leafMat } from './sculpt.js';
const sin = Math.sin, cos = Math.cos, PI = Math.PI, C = (c) => new THREE.Color(c);

// ── 잎
/** 윤곽 점(오른쪽 절반, 아래→위)을 좌우로 펴서 만든 잎. 뿌리는 원점, 끝은 +y */
function leafShape(half, mid = 0.5, bend = 0.24, cup = 0.4) {
  const pts = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; if (half.at(-1)[0] !== 0) pts.splice(half.length, 0, [-half.at(-1)[0], half.at(-1)[1]]);
  const P = [0, mid, -bend * mid * mid], I = []; for (const [x, y] of pts) P.push(x, y, Math.abs(x) * cup - bend * y * y);
  for (let i = 0; i < pts.length; i++) I.push(0, i + 1, ((i + 1) % pts.length) + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const blossom = () => { const P = [0, 0.5, 0], I = []; for (let i = 0; i < 15; i++) { const a = (i / 15) * 2 * PI, r = i % 3 ? 0.5 : 0.2; P.push(sin(a) * r, 0.5 + cos(a) * r, i % 3 ? 0.13 : 0.05); I.push(0, ((i + 1) % 15) + 1, i + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
export const LEAF = {
  plain: leafShape([[0, 0], [0.2, 0.25], [0.27, 0.5], [0.16, 0.8], [0, 1]]),
  far: leafShape([[0, 0], [0.33, 0.48], [0, 1]]),
  ginkgo: leafShape([[0, 0], [0.3, 0.42], [0.54, 0.6], [0.44, 0.84], [0.2, 0.96], [0, 0.7]], 0.45, 0.2, 0.3), // 부채꼴에 가운데 홈
  oak: leafShape([[0, 0], [0.09, 0.2], [0.26, 0.28], [0.15, 0.42], [0.36, 0.55], [0.2, 0.7], [0.25, 0.86], [0, 1]], 0.55), // 물결 모양 가장자리
  maple: leafShape([[0, 0.08], [0.12, 0.2], [0.42, 0.12], [0.3, 0.34], [0.56, 0.6], [0.24, 0.56], [0.16, 0.72], [0, 1.04]], 0.38, 0.22, 0.25), // 다섯 갈래 손바닥
  ivy: leafShape([[0, 0.06], [0.2, 0.0], [0.42, 0.2], [0.27, 0.36], [0.4, 0.58], [0.17, 0.66], [0, 1]], 0.38, 0.3, 0.2), // 세 갈래 담쟁이
  cherry: blossom(), // 다섯 장 벚꽃
};

/** 잎 수천 장을 한 번에. put(R, o, n) 이 자리(o.position)와 바깥쪽 법선(n)을 정하고 색 단계(0~1)를 돌려준다 */
export function leaves(geo, count, size, cols, seed, opt, put, cast = true) {
  const R = rng(seed), im = new THREE.InstancedMesh(geo.clone(), leafMat({}, opt), count), aN = new Float32Array(count * 3), o = new THREE.Object3D(), c = new THREE.Color(), n = new THREE.Vector3(), pal = cols.map(C);
  for (let i = 0; i < count; i++) {
    o.rotation.set(R() * 6.3, R() * 6.3, R() * 6.3); o.scale.setScalar(size * (0.65 + R() * 0.75));
    const h = THREE.MathUtils.clamp(put(R, o, n), 0, 0.999) * (pal.length - 1), a = Math.floor(h); o.updateMatrix(); im.setMatrixAt(i, o.matrix); aN.set([n.x, n.y * 0.9 + 0.25, n.z], i * 3); im.setColorAt(i, c.copy(pal[a]).lerp(pal[a + 1], h - a));
  }
  im.geometry.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 3)); im.castShadow = cast; im.receiveShadow = cast; im.frustumCulled = false; if (!cast) im.renderOrder = 3; else { im.onBeforeShadow = () => { im.count = Math.ceil(count * 0.4); }; im.onAfterShadow = () => { im.count = count; }; } return im; // 그림자는 잎의 일부만으로, 먼 숲은 맨 나중에 그려 가려진 곳을 건너뜀
}
/** 구름처럼 뭉친 잎. clusters: [x,y,z,rx,ry,rz] */
export function foliage(clusters, count, size, cols, seed, opt, geo = LEAF.plain, cast = true) {
  const w = clusters.map((q) => q[3] * q[4]), sum = w.reduce((a, b) => a + b);
  return leaves(geo, count, size, cols, seed, opt, (R, o, n) => {
    let t = R() * sum, j = 0; while ((t -= w[j]) > 0 && j < w.length - 1) j++;
    const q = clusters[j], r = 0.66 + 0.4 * R(); n.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize(); o.position.set(q[0] + n.x * q[3] * r, q[1] + n.y * q[4] * r, q[2] + n.z * q[5] * r);
    return n.y * 0.5 + 0.5 + (R() - 0.5) * 0.45;
  }, cast);
}
/** 아래로 늘어진 꽃가지. strands: [x,y,z,길이] */
export function drape(strands, count, size, cols, seed, opt, geo) {
  const sum = strands.reduce((a, b) => a + b[3], 0);
  return leaves(geo, count, size, cols, seed, opt, (R, o, n) => {
    let t = R() * sum, j = 0; while ((t -= strands[j][3]) > 0 && j < strands.length - 1) j++;
    const [x, y, z, L] = strands[j], v = R(), w = 0.17 * (1 - v * 0.55), l = Math.hypot(x, z) || 1, out = sin(Math.min(1, v * 2) * 1.57) * 0.35; n.set(x / l + (R() - 0.5), 0.35 + R() * 0.4, z / l + (R() - 0.5)).normalize();
    o.position.set(x + (x / l) * out + (R() - 0.5) * 2 * w, y - v * L, z + (z / l) * out + (R() - 0.5) * 2 * w); o.scale.multiplyScalar(1.1 - v * 0.35); return 0.25 + v * 0.55 + (R() - 0.5) * 0.4;
  });
}

// ── 들꽃: 꽃잎 하나를 휘고 오므려 돌려 붙임
const tint = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i), i); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
/** w 반너비, L 길이, up 들린 각도, curl 휘는 정도, wide 끝이 넓은 꽃잎인지, notch 끝이 팬 정도, cols 안쪽→끝 색 */
function petal(w, L, { up = 0.1, curl = 0, cup = 0.3, wide = 0, notch = 0, r0 = 0, y0 = 0, nv = 3 } = {}, cols) {
  const P = [], K = [], I = [], pal = cols.map(C), c = new THREE.Color(); let y = y0, r = r0;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, a = up + curl * v; if (j) { y += (sin(a) * L) / nv; r += (cos(a) * L) / nv; }
    const W = w * (wide ? 0.25 + 0.75 * Math.pow(v, 0.7) * (v > 0.99 ? 0.8 : 1) : Math.pow(sin(PI * (0.08 + v * 0.86)), 0.75)), h = v * (pal.length - 1), k = Math.min(pal.length - 2, Math.floor(h)); c.copy(pal[k]).lerp(pal[k + 1], h - k);
    for (const u of [-1, 0, 1]) { const back = u === 0 && j === nv ? notch * L : 0; P.push(u * W, y + cup * W * u * u * cos(a) - sin(a) * back, r - cup * W * u * u * sin(a) - cos(a) * back); const m = u ? 1 : 0.9; K.push(c.r * m, c.g * m, c.b * m); }
    if (j) for (const u of [0, 1]) { const q = (j - 1) * 3 + u; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const whorl = (n, f, ph = 0) => Array.from({ length: n }, (_, i) => f(i).rotateY((i / n) * 2 * PI + ph));
const flat = (g) => (g.index ? g.toNonIndexed() : g);
const dome = (r, h, y, a, b = a, seg = 8) => tint(new THREE.SphereGeometry(1, seg, 5).scale(r, h, r).translate(0, y, 0), (c, x, yy) => c.set(b).lerp(C(a), THREE.MathUtils.clamp((yy - y) / h, 0, 1)));
const G1 = '#3f7a2a', G2 = '#79b03e';
const stem = (pts, r = 0.012) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 5, r, 4), (c, x, y) => c.set(G1).lerp(C(G2), Math.max(0, Math.min(1, y))));
const blade = (w, L, up, curl, y, a) => petal(w, L, { up, curl, cup: 0.5, y0: y }, [G1, G2, '#9cc956']).rotateY(a);
const head = (tilt, y, parts, z = 0) => parts.map((g) => g.rotateX(tilt).translate(0, y, z));
const S1 = [[0, -0.05, 0], [0.02, 0.5, 0.01], [0, 1, 0]];

const daisy = () => [stem(S1), blade(0.03, 0.26, 0.9, -0.5, 0.25, 1), blade(0.03, 0.22, 0.9, -0.5, 0.45, 4), ...head(0.75, 1, [...whorl(15, (i) => petal(0.034, 0.2 - (i % 2) * 0.015, { up: 0.12, curl: -0.2, r0: 0.05, nv: 2 }, ['#e8ecd8', '#ffffff', '#ffffff'])), dome(0.075, 0.05, 0.01, '#ffcf2e', '#e08a12')])];
const cosmos = (a, b, d) => () => [stem(S1, 0.01), blade(0.012, 0.3, 1.0, -0.4, 0.3, 2), blade(0.012, 0.3, 1.0, -0.4, 0.42, 5), blade(0.012, 0.26, 1.0, -0.4, 0.55, 0.5), ...head(0.85, 1, [...whorl(8, (i) => petal(0.088, 0.25, { up: 0.14 + (i % 2) * 0.2, curl: -0.15, wide: 1, notch: 0.1, r0: 0.02 }, i % 2 ? [d, a, b] : [d, d, a, a])), dome(0.045, 0.04, 0.02, '#ffd43a', '#d98a12')])];
const poppy = (a, b) => () => [stem(S1, 0.01), blade(0.045, 0.28, 0.7, -0.6, 0.12, 1), blade(0.045, 0.28, 0.7, -0.6, 0.16, 3.6), ...head(0.55, 1, [...whorl(3, () => petal(0.2, 0.25, { up: 0.85, curl: -0.75, wide: 1, cup: 0.45, r0: 0.01 }, ['#2a1014', a, b, b])), ...whorl(3, () => petal(0.17, 0.22, { up: 1.05, curl: -0.6, wide: 1, cup: 0.5, r0: 0.01 }, ['#2a1014', a, a, b]), 1), dome(0.045, 0.06, 0.04, '#7d9a4a', '#22161c')])];
const tulip = (a, b, d) => () => [stem(S1, 0.016), blade(0.075, 0.72, 1.35, -0.55, -0.02, 0.6), blade(0.07, 0.62, 1.3, -0.6, -0.02, 3.4), blade(0.06, 0.5, 1.25, -0.6, 0, 5), ...head(0.12, 0.98, [...whorl(3, () => petal(0.115, 0.34, { up: 0.75, curl: 1.0, cup: 0.45, r0: 0.02, nv: 4 }, [d, a, a, b])), ...whorl(3, () => petal(0.11, 0.33, { up: 0.95, curl: 0.75, cup: 0.45, r0: 0.01, nv: 4 }, [d, a, b, b]), 1.05)])];
const daffodil = () => { const tr = new THREE.CylinderGeometry(0.085, 0.045, 0.15, 10, 1, true).translate(0, 0.09, 0), lip = new THREE.TorusGeometry(0.088, 0.014, 4, 10).rotateX(PI / 2).translate(0, 0.165, 0); return [stem([[0, -0.05, 0], [0, 0.6, -0.02], [0, 0.97, -0.02], [0, 1, 0.05]], 0.013), blade(0.026, 0.8, 1.45, -0.3, 0, 0.8), blade(0.026, 0.7, 1.4, -0.35, 0, 2.6), blade(0.026, 0.75, 1.42, -0.3, 0, 4.6), ...head(1.1, 1, [...whorl(6, () => petal(0.075, 0.21, { up: 0.15, curl: -0.1, r0: 0.03 }, ['#f7e36a', '#fff2a0', '#fffbe0'])), tint(tr, (c, x, y) => c.set('#ffb21c').lerp(C('#ff7f11'), y * 6)), tint(lip, (c) => c.set('#ff7a10'))], 0.05)]; };
const spike = (x, z, h, k) => { const r = [stem([[0, -0.05, 0], [x * 0.5, h * 0.5, z * 0.5], [x, h, z]], 0.008)]; for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const a = i * 1.571 + j * 0.8 + k, q = 0.034 * (1 - j * 0.07), y = h * 0.62 + j * h * 0.054; r.push(tint(new THREE.OctahedronGeometry(1).scale(0.024, 0.034, 0.024).translate(x * 0.85 + cos(a) * q, y, z * 0.85 + sin(a) * q), (c) => c.set(['#6a4fd0', '#8f74ec', '#b49bff'][(i + j) % 3]))); } return r; };
const lavender = () => [...spike(0.1, 0.03, 1, 0), ...spike(-0.12, 0.05, 0.88, 1), ...spike(0.02, -0.1, 0.94, 2), ...spike(-0.02, 0.13, 0.74, 3), blade(0.018, 0.42, 1.25, -0.4, 0, 1), blade(0.018, 0.4, 1.25, -0.4, 0, 3), blade(0.018, 0.4, 1.2, -0.4, 0, 5)].map((g) => (g.index ? g.toNonIndexed() : g));
const bluebell = (a, b) => () => { const r = [stem([[0, -0.05, 0], [0, 0.6, 0], [0.06, 0.95, 0.03], [0.24, 0.94, 0.08]], 0.012), blade(0.032, 0.62, 1.25, -0.6, 0, 0.9), blade(0.032, 0.56, 1.2, -0.6, 0, 2.8), blade(0.032, 0.6, 1.2, -0.6, 0, 4.9)]; for (let i = 0; i < 7; i++) { const u = i / 6, x = -0.02 + u * 0.27, y = 0.72 + sin(u * 2.3) * 0.24, s = 1 - u * 0.35, d = (i % 2 ? 1 : -1) * 0.055, bell = new THREE.LatheGeometry([[0.004, 0], [0.034, -0.02], [0.038, -0.075], [0.066, -0.125]].map((p) => new THREE.Vector2(...p)), 6); r.push(tint(bell.scale(s, s, s).rotateX(-0.35).rotateZ(d * 5).translate(x + d * 0.5, y - 0.02, 0.05 + d), (c, X, Y) => c.set(b).lerp(C(a), THREE.MathUtils.clamp((y - Y) * 8, 0, 1)))); } return r; };
const cornflower = () => [stem(S1, 0.011), blade(0.016, 0.34, 1.1, -0.3, 0.2, 1), blade(0.016, 0.32, 1.1, -0.3, 0.38, 3.5), ...head(0.7, 1, [...whorl(10, () => petal(0.06, 0.2, { up: 0.45, curl: -0.2, wide: 1, notch: 0.35, r0: 0.02, nv: 2 }, ['#2340b8', '#3f6df0', '#7aa4ff'])), ...whorl(7, () => petal(0.028, 0.11, { up: 1.0, curl: -0.1, wide: 1, nv: 2, notch: 0.2, r0: 0.01 }, ['#5a2bb0', '#9a4fe0', '#d08cff']), 0.3), dome(0.05, 0.09, -0.05, '#6f8f3a')])];
const pansy = (a, b, d) => () => [stem([[0, -0.05, 0], [0, 0.3, -0.03], [0, 0.6, 0]], 0.012), blade(0.06, 0.24, 0.6, -0.4, 0, 1), blade(0.06, 0.24, 0.6, -0.4, 0, 2.9), blade(0.06, 0.24, 0.6, -0.4, 0, 5), blade(0.055, 0.2, 0.6, -0.4, 0.14, 4), ...head(1.15, 0.6, [petal(0.15, 0.2, { up: 0.02, wide: 1 }, [b, b, a]).rotateY(PI + 0.42), petal(0.15, 0.2, { up: 0.02, wide: 1 }, [b, b, a]).rotateY(PI - 0.42), petal(0.13, 0.17, { up: 0.12, wide: 1 }, ['#2a1040', d, a]).rotateY(1.5), petal(0.13, 0.17, { up: 0.12, wide: 1 }, ['#2a1040', d, a]).rotateY(-1.5), petal(0.17, 0.18, { up: 0.16, wide: 1, notch: 0.08 }, ['#2a1040', '#ffd23a', d]), dome(0.022, 0.03, 0.03, '#ffb400')])];
const sunflower = () => [stem([[0, -0.05, 0], [0.03, 0.5, 0], [0, 1.0, 0.02]], 0.02), ...[0.8, 2.6, 4.1, 5.6].map((a, i) => blade(0.1, 0.26, 0.55, -0.7, 0.25 + i * 0.15, a)), ...head(1.15, 1, [...whorl(17, () => petal(0.034, 0.17, { up: 0.12, r0: 0.11, nv: 2 }, ['#f59a12', '#ffc41f', '#ffdf55'])), ...whorl(17, () => petal(0.032, 0.14, { up: 0.42, r0: 0.11, nv: 2 }, ['#e8870c', '#ffb818', '#ffd740']), 0.18), dome(0.128, 0.045, 0, '#5a2f14', '#8a4d1c', 14), dome(0.055, 0.03, 0.03, '#7d8a2c', '#5a2f14')], 0.03)];

const rose = (a, b, d) => () => [stem(S1, 0.014), blade(0.06, 0.2, 0.7, -0.5, 0.35, 1), blade(0.06, 0.2, 0.7, -0.5, 0.5, 3.2), blade(0.055, 0.18, 0.7, -0.5, 0.65, 5.2), ...head(0.6, 0.97, [...whorl(5, () => petal(0.13, 0.2, { up: 0.45, curl: -0.35, wide: 1, cup: 0.5, r0: 0.02 }, [d, a, b])), ...whorl(5, () => petal(0.11, 0.18, { up: 0.95, curl: -0.3, wide: 1, cup: 0.6, r0: 0.015 }, [d, a, b]), 0.6), ...whorl(4, () => petal(0.08, 0.17, { up: 1.25, curl: 0.1, wide: 1, cup: 0.7, r0: 0.012 }, [d, d, a]), 0.2), ...whorl(3, () => petal(0.05, 0.16, { up: 1.35, curl: 0.25, wide: 1, cup: 0.8, r0: 0.006 }, [d, d, a]), 0.9), ...whorl(5, () => petal(0.02, 0.12, { up: -0.1, curl: -0.4, nv: 2 }, [G1, G2]))])];
const hydrangea = (cols) => () => { const r = [stem([[0, -0.05, 0], [0.02, 0.4, 0], [0, 0.8, 0]], 0.02), ...[0.6, 2.2, 3.8, 5.3].map((a, i) => blade(0.13, 0.34, 0.6, -0.8, 0.2 + i * 0.1, a))], up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), q = new THREE.Quaternion(); for (let i = 0; i < 34; i++) { const y = 1 - (i / 34) * 1.45, k = Math.sqrt(1 - y * y), a = i * 2.4; n.set(cos(a) * k, y, sin(a) * k); q.setFromUnitVectors(up, n); const c = cols[i % cols.length]; for (const g of whorl(4, () => petal(0.042, 0.068, { up: 0.15, nv: 1, wide: 1 }, ['#fff6dc', c]), i)) r.push(g.applyQuaternion(q).translate(n.x * 0.2, 0.9 + n.y * 0.17, n.z * 0.2)); } return r; };
const lily = () => [stem(S1, 0.014), ...[0.5, 2.4, 4.2, 1.5, 3.3, 5.6].map((a, i) => blade(0.026, 0.3, 0.7, -0.5, 0.15 + i * 0.12, a)), ...head(0.95, 0.96, [...whorl(6, (i) => petal(i % 2 ? 0.07 : 0.085, 0.36, { up: 1.05, curl: -1.5, cup: 0.35, r0: 0.02, nv: 5 }, ['#cfe08a', '#ffd3e2', '#ff9dc0', '#fff4f8'])), ...whorl(6, () => petal(0.006, 0.25, { up: 1.2, curl: -0.3, nv: 2 }, ['#dfe8a8', '#b4521a'])), ...whorl(6, () => tint(new THREE.OctahedronGeometry(1).scale(0.03, 0.011, 0.011), (c) => c.set('#a8431a')).translate(0, 0.21, 0.13))].map(flat))].map(flat);
const iris = () => [stem(S1, 0.014), blade(0.034, 0.85, 1.45, -0.35, 0, 0.7), blade(0.034, 0.75, 1.4, -0.35, 0, 2.7), blade(0.034, 0.8, 1.42, -0.3, 0, 4.7), ...head(0.35, 0.97, [...whorl(3, () => petal(0.1, 0.32, { up: 0.75, curl: -2.1, wide: 1, cup: 0.25, r0: 0.02, nv: 5 }, ['#ffd23a', '#fff0b0', '#6a46d8', '#8f6cf0', '#5a35c4'])), ...whorl(3, () => petal(0.095, 0.29, { up: 1.05, curl: 0.85, wide: 1, cup: 0.5, r0: 0.02, nv: 4 }, ['#7a5ae0', '#a98cff', '#c9b4ff']), 1.05)])];
const valley = () => { const r = [stem([[0, -0.05, 0], [0, 0.6, 0], [0.06, 0.95, 0.03], [0.24, 0.94, 0.08]], 0.012), blade(0.16, 0.85, 1.35, -0.65, 0, 2.6), blade(0.15, 0.75, 1.3, -0.7, 0, 4.3)]; for (let i = 0; i < 8; i++) { const u = i / 7, x = -0.02 + u * 0.27, y = 0.62 + sin(u * 2.3) * 0.34, d = (i % 2 ? 1 : -1) * 0.06, s = 1.25 - u * 0.5, bell = new THREE.LatheGeometry([[0.004, 0], [0.042, -0.018], [0.052, -0.05], [0.04, -0.074], [0.056, -0.088]].map((q) => new THREE.Vector2(...q)), 7); r.push(tint(bell.scale(s, s, s).translate(x + d * 0.8, y - 0.02, 0.06 + d * 0.5), (c, X, Y) => c.set('#ffffff').lerp(C('#dcebc0'), THREE.MathUtils.clamp(1 - (y - Y) * 16, 0, 1)))); } return r; };
const rosette = () => [0.3, 1.5, 2.8, 4.0, 5.2].map((a) => blade(0.045, 0.36, 0.45, -0.5, 0, a));
const dandelion = () => [stem(S1, 0.012), ...rosette(), ...head(0.7, 1, [...whorl(16, () => petal(0.022, 0.17, { up: 0.15, nv: 1, wide: 1 }, ['#f5a800', '#ffd21f'])), ...whorl(13, () => petal(0.02, 0.13, { up: 0.55, nv: 1, wide: 1 }, ['#f09a00', '#ffcf1a']), 0.2), ...whorl(8, () => petal(0.018, 0.08, { up: 1.0, nv: 1, wide: 1 }, ['#e88c00', '#ffc010']), 0.1)])];
const puff = () => { const r = [stem(S1, 0.01), ...rosette(), dome(0.035, 0.035, 1, '#b79a62', '#7d6a3c', 6)]; for (let i = 0; i < 46; i++) { const y = 1 - (i / 45) * 1.75, k = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4; r.push(tint(new THREE.OctahedronGeometry(1).scale(0.026, 0.026, 0.026).translate(cos(a) * k * 0.16, 1 + y * 0.16, sin(a) * k * 0.16), (c) => c.set(i % 3 ? '#ffffff' : '#e9ecdf'))); if (i % 2) r.push(petal(0.004, 0.15, { up: Math.asin(y), nv: 1 }, ['#c9c7a8', '#ffffff']).rotateY(PI / 2 - a).translate(0, 1, 0)); } return r.map(flat); };
const foxglove = () => { const r = [stem([[0, -0.05, 0], [0.015, 0.5, 0], [0, 1.04, 0]], 0.016), ...[0.4, 1.9, 3.5, 5].map((a) => blade(0.085, 0.34, 0.7, -0.7, 0.02, a))]; for (let i = 0; i < 15; i++) { const u = i / 14, s = 1.2 - u * 0.8, a = (i % 3 - 1) * 0.95 + (i % 2) * 0.35, y = 0.4 + u * 0.6, bell = new THREE.LatheGeometry([[0.005, 0], [0.032, -0.02], [0.044, -0.09], [0.066, -0.13]].map((q) => new THREE.Vector2(...q)), 7); r.push(tint(bell, (c, X, Y) => c.set('#c23f96').lerp(C('#ffb3dc'), THREE.MathUtils.clamp(-Y * 7, 0, 1))).scale(s, s, s).rotateX(-0.95).rotateY(a).translate(sin(a) * 0.015, y, cos(a) * 0.015)); } return r; };
const anemone = (a, b) => () => [stem(S1, 0.012), ...[0, 2.1, 4.2].map((q) => blade(0.045, 0.17, 0.6, -0.4, 0.66, q)), ...head(0.8, 1, [...whorl(8, (i) => petal(0.088, 0.21, { up: 0.2 + (i % 2) * 0.2, curl: -0.1, r0: 0.02, cup: 0.35 }, ['#fff6ec', a, b, a])), ...whorl(14, () => petal(0.007, 0.08, { up: 0.6, nv: 1, r0: 0.02 }, ['#1c1430', '#2a1f48'])), dome(0.045, 0.05, 0.02, '#2a2142', '#140e22')])];
const dahlia = () => [stem(S1, 0.014), blade(0.06, 0.24, 0.7, -0.5, 0.3, 1.2), blade(0.06, 0.24, 0.7, -0.5, 0.45, 4.1), ...head(0.8, 1, [0.05, 0.4, 0.75, 1.1].flatMap((up, k) => whorl(13 - k * 2, () => petal(0.04 - k * 0.004, 0.22 - k * 0.04, { up, curl: 0.15, cup: 0.8, r0: 0.02, nv: 2 }, [['#d8481a', '#ff8a2e', '#ffc069'], ['#cf3d14', '#ff7a24', '#ffb255']][k % 2]), k * 0.25)))];
const forget = () => { const r = [stem([[0, -0.05, 0], [0, 0.4, 0], [0.02, 0.8, 0]], 0.01), blade(0.04, 0.26, 0.9, -0.5, 0.05, 1), blade(0.04, 0.26, 0.9, -0.5, 0.1, 3.4), blade(0.035, 0.2, 0.9, -0.5, 0.3, 5)]; for (let i = 0; i < 11; i++) { const a = i * 2.4, k = Math.sqrt(i / 11) * 0.2, x = cos(a) * k, z = sin(a) * k, y = 0.9 - k * 0.7; if (i % 2) r.push(stem([[0.01, 0.5, 0], [x * 0.6, 0.72, z * 0.6], [x, y, z]], 0.005)); r.push(...head(0.6, y, [...whorl(5, () => petal(0.036, 0.062, { up: 0.1, wide: 1, nv: 1, r0: 0.008 }, ['#f4f8ff', i % 4 ? '#58a6ff' : '#ff9cc8'])), dome(0.015, 0.014, 0.004, '#ffd22e', '#ffb400', 5)], z).map((g) => g.translate(x, 0, 0))); } return r; };
/** 나팔꽃 한 송이 (덩굴에 달림). 나팔 입구가 +y */
export const morningGlory = () => { const g = new THREE.LatheGeometry([[0.03, 0], [0.05, 0.16], [0.12, 0.28], [0.27, 0.36], [0.33, 0.35]].map((q) => new THREE.Vector2(...q)), 15); return tint(g, (c, x, y, z) => { const r = Math.hypot(x, z), star = Math.pow(Math.abs(cos(Math.atan2(z, x) * 2.5)), 8); c.set('#fff8e0').lerp(C('#5a55e8'), THREE.MathUtils.smoothstep(r, 0.06, 0.2)).lerp(C('#c9a8ff'), star * 0.7 * THREE.MathUtils.smoothstep(r, 0.08, 0.2)); }); };

/** [이름, 모양, 키(최소~최대), 들판에 심는 수, 꽃 높이 비율] */
export const FLOWERS = [
  ['데이지', daisy, 0.7, 0.95, 54], ['코스모스 분홍', cosmos('#ff7fb6', '#ffa9cf', '#d63f86'), 0.95, 1.25, 16], ['코스모스 흰', cosmos('#f6e6ee', '#fffafc', '#eeb4cf'), 0.95, 1.2, 10], ['코스모스 자주', cosmos('#d12a74', '#ec5a98', '#8a1248'), 0.95, 1.2, 9],
  ['양귀비', poppy('#e8331c', '#ff6a3a'), 0.75, 1.05, 22], ['튤립 빨강', tulip('#e5263a', '#ff6a5a', '#ffd24a'), 0.75, 0.95, 12], ['튤립 분홍', tulip('#ff7aa8', '#ffc4d8', '#fff0c0'), 0.75, 0.95, 12], ['튤립 노랑', tulip('#ffc21c', '#ffe681', '#d8e070'), 0.75, 0.95, 11],
  ['수선화', daffodil, 0.75, 0.95, 20], ['라벤더', lavender, 0.8, 1.1, 24], ['블루벨', bluebell('#5a6cf0', '#a6b2ff'), 0.75, 0.95, 18], ['수레국화', cornflower, 0.75, 1.0, 18],
  ['팬지 보라', pansy('#7a3fd0', '#b48cff', '#ffe06a'), 0.75, 0.95, 14, 0.6], ['팬지 노랑', pansy('#ffcf2e', '#a02a4a', '#ffe680'), 0.75, 0.95, 10, 0.6], ['해바라기', sunflower, 1.7, 2.0, 2],
  ['장미 빨강', rose('#d81f3c', '#f2506a', '#8f0f28'), 0.85, 1.1, 14], ['장미 살구', rose('#ffab85', '#ffd9c2', '#f07a5a'), 0.85, 1.1, 12], ['수국 파랑', hydrangea(['#6f8ff5', '#8fb0ff', '#a58cf0']), 0.9, 1.15, 10, 1.08], ['수국 분홍', hydrangea(['#ff93bd', '#ffb8d4', '#d68cf0']), 0.9, 1.15, 9, 1.08],
  ['백합', lily, 0.95, 1.2, 14], ['붓꽃', iris, 0.9, 1.1, 16, 1.15], ['은방울꽃', valley, 0.6, 0.78, 20, 0.95], ['민들레', dandelion, 0.5, 0.7, 22], ['민들레 홀씨', puff, 0.6, 0.8, 12, 1.16], ['디기탈리스', foxglove, 1.15, 1.5, 14],
  ['아네모네 보라', anemone('#7a4fe0', '#a988ff'), 0.7, 0.9, 11], ['아네모네 빨강', anemone('#e02848', '#ff6a78'), 0.7, 0.9, 11], ['달리아', dahlia, 0.8, 1.05, 14], ['물망초', forget, 0.6, 0.8, 22, 0.9],
].map(([name, make, lo, hi, n, top = 1]) => ({ name, make, lo, hi, n, top }));
export const flowerMat = () => { const m = leafMat({ vertexColors: true, roughness: 0.6 }, { sway: 0.07, glow: 0.45, custom: false, root: true }); return m; };
export const flowerGeo = (f) => { const l = f.make(); for (const g of l) for (const k in g.attributes) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return mergeGeometries(l); };

// ── 고사리 한 잎: 활처럼 휜 줄기에 작은잎이 두 줄로
export function frond() {
  const P = [], K = [], I = [], a = C('#2f6a28'), b = C('#8fc24a'), c = new THREE.Color(), at = (v) => [sin(v * 1.75) * 0.52 + v * 0.05, (1 - cos(v * 1.75)) * 0.58 + v * 0.1];
  for (let i = 0; i < 10; i++) { const v = 0.12 + (i / 10) * 0.85, [y, z] = at(v), [y2, z2] = at(v + 0.075), w = 0.27 * Math.pow(sin(PI * (0.12 + v * 0.82)), 0.8); c.copy(a).lerp(b, v); for (const s of [-1, 1]) { const q = P.length / 3; P.push(0, y, z, s * w * 0.5, (y + y2) / 2 + 0.03, (z + z2) / 2 - 0.03, s * w, y2 - 0.045, z2 + 0.03, 0, y2, z2); for (const m of [0.75, 1, 1.15, 0.8]) K.push(c.r * m, c.g * m, c.b * m); I.push(q, q + 1, q + 3, q + 1, q + 2, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * 0.4, 0.85, 0.3); return g;
}

/** 굵기가 줄어드는 가지 */
export function twig(pts, r0, r1, seg = 10, rad = 8) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(cv, seg, 1, rad), p = g.attributes.position, q = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { cv.getPointAt(i / seg, q); const u = i / seg, r = typeof r0 === 'function' ? r0(u) : r0 + (r1 - r0) * u; for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } }
  g.computeVertexNormals(); return g;
}

/** 가장 먼 숲: 안개 속으로 겹겹이 이어지는 나무와 잎사귀 사이 햇살을 그린 막 */
let farMap; // 그림은 한 번만 그린다
export function farForest() {
  const t = (farMap ??= farPicture()), m = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 46, 40, 1, true, PI - 0.95, 1.9), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false })); m.position.set(0, 14, 26); m.scale.x = -1; m.renderOrder = 5; return m;
}
function farPicture() {
  const W = 2048, H = 1024, sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', SOFT); }, back = sheet(), R = rng(77); let x = back;
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2f6b33'); g.addColorStop(0.35, '#5f9a48'); g.addColorStop(0.62, '#c9dc8a'); g.addColorStop(0.75, '#a9c968'); g.addColorStop(1, '#4f8436'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const [px, r, a] of [[1230, 520, 0.85], [620, 360, 0.5], [1750, 330, 0.4]]) { g = x.createRadialGradient(px, 600, 10, px, 600, r); g.addColorStop(0, `rgba(255,247,190,${a})`); g.addColorStop(1, 'rgba(255,240,170,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  const dabs = (n, y0, y1, s, cols, al) => { for (let i = 0; i < n; i++) { const px = R() * W, k = R(), py = y0 + (y1 - y0) * k + sin(px * 0.011) * 26 + sin(px * 0.031) * 16; x.globalAlpha = al * (0.5 + R() * 0.5); x.fillStyle = cols[Math.floor(R() * cols.length)]; x.beginPath(); x.ellipse(px, py, s * (0.5 + R()), s * (0.3 + R() * 0.5), R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; };
  [[26, '#a3bf78', 9, 0.6], [22, '#7fa35c', 14, 0.75], [15, '#5a7d42', 22, 0.85]].forEach(([n, col, w, a], l) => {
    x = sheet(); x.globalAlpha = a; x.strokeStyle = col; // 한 겹을 따로 그린 뒤 통째로 한 번만 흐리게 한다. 붓질마다 흐리게 하면 수천 번이 되어 몇 초씩 걸린다
    for (let i = 0; i < n; i++) { const px = ((i + R() * 0.8) / n) * W, le = (R() - 0.5) * 60; x.lineWidth = w * (0.6 + R() * 0.8); x.beginPath(); x.moveTo(px, 800 + l * 25); x.quadraticCurveTo(px + le * 0.2, 500, px + le, 80); x.stroke(); x.lineWidth *= 0.4; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(px + le * 0.4, 430 - R() * 60); x.quadraticCurveTo(px + s * 40, 330, px + s * (70 + R() * 60), 230 - R() * 60); x.stroke(); } }
    x.globalAlpha = 1; dabs(900, 0, 300 + l * 60, 26 + l * 5, [['#8fbb5c', '#a9cf6c', '#7aab50'], ['#5f9a40', '#7db84c', '#4c8738'], ['#35702f', '#4b8f38', '#6aae42', '#2c6230']][l], 0.7); dabs(420, 700 + l * 60, 860 + l * 70, 26 + l * 7, [['#a5c96a', '#8fb95a'], ['#77ab48', '#5f963c'], ['#4a8432', '#6aa53c', '#3a7230']][l], 0.7);
    back.filter = `blur(${5 - l * 1.6}px)`; back.drawImage(x.canvas, 0, 0); back.filter = 'none';
  });
  const t = new THREE.CanvasTexture(back.canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
}
