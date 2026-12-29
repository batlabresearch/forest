// 조형 도구: 둥근 덩어리들을 매끈하게 이어 붙여 하나의 메시로 만들고(SDF + surface nets), 털·요철·역광 재질을 입힌다.
import * as THREE from 'three';
/** 무늬를 그리는 2D 캔버스는 그래픽 칩을 쓰지 않는다. 쓰면 숲을 다 만든 뒤 밀린 그림이 한꺼번에 몰려 몇 초씩 멈추고, 연결이 끊긴다 */
export const SOFT = { willReadFrequently: true };
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s)), (s ^= s + Math.imul(s ^ (s >>> 7), 61 | s)), ((s = (s + 0x6d2b79f5) | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296));
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}

/** 타원 덩어리 */
export const ball = (c, r, col, fur = 1, sharp = 1) => ({ t: 0, c, r: Array.isArray(r) ? r : [r, r, r], col: new THREE.Color(col), fur, sharp });
/** 굵기가 변하는 막대 */
export const limb = (a, b, ra, rb, col, fur = 1) => ({ t: 1, a, b, ra, rb, col: new THREE.Color(col), fur, sharp: 1 });

function dist(o, x, y, z) {
  if (o.t === 0) {
    const [a, b, c] = o.r, px = x - o.c[0], py = y - o.c[1], pz = z - o.c[2];
    const k0 = Math.hypot(px / a, py / b, pz / c), k1 = Math.hypot(px / (a * a), py / (b * b), pz / (c * c));
    return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  }
  const bx = o.b[0] - o.a[0], by = o.b[1] - o.a[1], bz = o.b[2] - o.a[2], px = x - o.a[0], py = y - o.a[1], pz = z - o.a[2];
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (o.ra + (o.rb - o.ra) * h);
}

/** 덩어리 목록 → 지오메트리 (position, normal, color, fur) */
export function sculpt(parts, { cell = 0.03, k = 0.08, cut = [], disp = null, paint = null } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const o of parts) for (let a = 0; a < 3; a++) {
    const m = o.t ? Math.min(o.a[a] - o.ra, o.b[a] - o.rb) : o.c[a] - o.r[a], M = o.t ? Math.max(o.a[a] + o.ra, o.b[a] + o.rb) : o.c[a] + o.r[a];
    lo[a] = Math.min(lo[a], m - cell * 3 - k * 0.5); hi[a] = Math.max(hi[a], M + cell * 3 + k * 0.5);
  }
  const f = (x, y, z) => {
    let d = 1e9;
    for (const o of parts) { const e = dist(o, x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; }
    if (disp && Math.abs(d) < 0.5) d += disp(x, y, z);
    for (const o of cut) { const e = -dist(o, x, y, z), h = Math.max(0.12 - Math.abs(d - e), 0) / 0.12; d = Math.max(d, e) + h * h * 0.03; }
    return d;
  };
  const n = lo.map((v, a) => Math.ceil((hi[a] - v) / cell) + 1), [nx, ny, nz] = n, S = [1, nx, nx * ny];
  const g = new Float32Array(nx * ny * nz);
  // 4칸 덩어리의 가운데 거리를 먼저 재서, 표면에서 먼 덩어리는 건너뜀
  const far = cell * 5.4 + (disp ? 0.12 : 0) + k * 0.1;
  for (let c = 0; c < nz; c += 4) for (let b = 0; b < ny; b += 4) for (let a = 0; a < nx; a += 4) {
    const d = f(lo[0] + (a + 1.5) * cell, lo[1] + (b + 1.5) * cell, lo[2] + (c + 1.5) * cell), skip = Math.abs(d) > far;
    for (let z = c; z < Math.min(c + 4, nz); z++) for (let y = b; y < Math.min(b + 4, ny); y++) for (let x = a; x < Math.min(a + 4, nx); x++) g[x + y * S[1] + z * S[2]] = skip ? d : f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  }
  const id = new Int32Array(g.length).fill(-1), P = [], I = [];
  const corner = [0, 1, S[1], S[1] + 1, S[2], S[2] + 1, S[2] + S[1], S[2] + S[1] + 1];
  const edges = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
  for (let c = 0; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
    const q = a + b * S[1] + c * S[2]; let m = 0;
    for (let e = 0; e < 8; e++) if (g[q + corner[e]] < 0) m |= 1 << e;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, w = 0;
    for (const [u, v] of edges) {
      const du = g[q + corner[u]], dv = g[q + corner[v]]; if (du < 0 === dv < 0) continue;
      const t = du / (du - dv); x += (u & 1) + ((v & 1) - (u & 1)) * t; y += ((u >> 1) & 1) + (((v >> 1) & 1) - ((u >> 1) & 1)) * t; z += (u >> 2) + ((v >> 2) - (u >> 2)) * t; w++;
    }
    id[q] = P.length / 3; P.push(lo[0] + (a + x / w) * cell, lo[1] + (b + y / w) * cell, lo[2] + (c + z / w) * cell);
  }
  for (let c = 1; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
    const q = a + b * S[1] + c * S[2], d0 = g[q];
    for (let ax = 0; ax < 3; ax++) {
      if (d0 < 0 === g[q + S[ax]] < 0) continue;
      const B = S[(ax + 1) % 3], C = S[(ax + 2) % 3], v = [id[q], id[q - B], id[q - B - C], id[q - C]];
      if (v.includes(-1)) continue;
      if (d0 < 0) I.push(v[0], v[1], v[2], v[0], v[2], v[3]); else I.push(v[0], v[2], v[1], v[0], v[3], v[2]);
    }
  }
  const N = new Float32Array(P.length), Co = new Float32Array(P.length), F = new Float32Array(P.length / 3), h = cell * 0.5, col = new THREE.Color();
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2];
    let gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h); const L = Math.hypot(gx, gy, gz) || 1;
    gx /= L; gy /= L; gz /= L; N.set([gx, gy, gz], i);
    let W = 0, r = 0, gg = 0, b = 0, fu = 0;
    for (const o of parts) { const w = Math.exp(-Math.max(-0.2, dist(o, x, y, z)) * (26 / Math.max(k * 8, 0.3)) * o.sharp); W += w; r += o.col.r * w; gg += o.col.g * w; b += o.col.b * w; fu += o.fur * w; }
    col.setRGB(r / W, gg / W, b / W); F[i / 3] = fu / W;
    if (paint) paint(col, x, y, z, gx, gy, gz);
    Co.set([col.r, col.g, col.b], i);
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  G.setAttribute('color', new THREE.BufferAttribute(Co, 3)); G.setAttribute('fur', new THREE.BufferAttribute(F, 1)); G.setIndex(I); G.userData.f = f; // 표면까지의 거리 함수: 나무를 오르는 동물이 발 디딜 곳을 찾는 데 씀
  return G;
}

export const clock = { value: 0 };
export const SUN = new THREE.Vector3(-9, 14, 10).normalize(), BACK = new THREE.Vector3(7, 8, -12).normalize();
const NOISE = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** 표준 재질에 요철(bump: GLSL 식, p = 물체 좌표)과 가장자리 빛(rim)을 더한다 */
export function mat(o = {}, { bump = '', amount = 0.05, rim = 0.35, rimColor = '#ffe2a8' } = {}) {
  const m = new (o.clearcoat || o.sheen ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ roughness: 0.75, ...o });
  const rc = new THREE.Color(rimColor);
  m.onBeforeCompile = (s) => {
    s.uniforms.uAmt = { value: amount }; s.uniforms.uRim = { value: rc.clone().multiplyScalar(rim) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;varying mat3 vNM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vNM=normalMatrix;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;varying mat3 vNM;uniform vec3 uRim;uniform float uAmt;${bump ? NOISE : ''}${bump ? `float bumpH(vec3 p){return ${bump};}` : ''}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (bump ? `{vec3 fw=fwidth(vO);float e=max(.004,max(fw.x,max(fw.y,fw.z))*.8);float H=bumpH(vO);vec3 gr=vec3(bumpH(vO+vec3(e,0,0))-H,bumpH(vO+vec3(0,e,0))-H,bumpH(vO+vec3(0,0,e))-H)/e*uAmt;vec3 gv=vNM*gr;gv/=max(1.,length(gv)/1.6);normal=normalize(normal-(gv-dot(gv,normal)*normal)*.8);diffuseColor.rgb*=.8+.4*clamp(H,0.,1.);}` : ''))
      .replace('#include <opaque_fragment>', 'outgoingLight+=uRim*(diffuseColor.rgb+.08)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'm' + bump;
  // 색만 다른 재질끼리는 합칠 수 있도록 열쇠를 남김
  if (!Object.values(o).some((q) => q?.isTexture)) { const p = { ...o, color: '#ffffff', vertexColors: true }; m.userData = { key: JSON.stringify([Object.entries(p).sort((a, b) => (a[0] < b[0] ? -1 : 1)), bump, amount, rim, rimColor]), make: () => mat(p, { bump, amount, rim, rimColor }), bump: !!bump }; }
  return m;
}

const furMats = new Map();
function furMat(len, density, N) {
  const key = [len, density, N].join();
  if (furMats.has(key)) return furMats.get(key);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = clock; s.uniforms.uLen = { value: len };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fur,aH;uniform float uT,uLen;varying float vH,vF;varying vec3 vO;')
      .replace('#include <begin_vertex>', `vH=aH;vF=fur;vO=position;float L=uLen*fur;
      vec3 transformed=position+normal*L*vH+vec3(sin(uT*1.7+position.y*5.)*.12,-.55,-.18)*L*vH*vH;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vH,vF;varying vec3 vO;
      vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {if(vF<.06)discard;vec3 q=vO*${density.toFixed(1)}-.5,i=floor(q),f=fract(q);float best=9.,len=1.;
      for(int a=0;a<8;a++){vec3 o=vec3(a&1,(a>>1)&1,(a>>2)&1),r=h33(i+o+17.),d=o+(r-.5)*.8-f;float e=dot(d,d);if(e<best){best=e;len=.45+.55*r.x;}}
      if(sqrt(best)>.62*(1.-vH/len))discard;diffuseColor.rgb*=mix(.74,1.16,vH)*(.92+.16*len);}`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=vec3(1.,.82,.55)*(diffuseColor.rgb+.06)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5)*.75*vH;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'fur' + key;
  furMats.set(key, m); return m;
}
const skin = mat({ vertexColors: true, roughness: 0.8 }, { rim: 0.4 });
/** 털 달린 메시 = 살갗 1장 + 털 껍질 N장 */
export function furry(geo, len = 0.05, density = 48, N = 16) {
  const g = new THREE.Group(), base = new THREE.Mesh(geo, skin); base.receiveShadow = true; geo.computeBoundingSphere(); base.castShadow = geo.boundingSphere.radius > 0.17;
  // 껍질 순서를 '성긴 것 먼저'로 두어, count 만 줄이면 멀리서 볼 때의 가벼운 털이 됨
  const hs = [], far = Math.ceil(N / 3); for (let i = 1; i <= N; i++) hs.push(i / N); const H = [...hs.filter((_, i) => (N - 1 - i) % 3 === 0), ...hs.filter((_, i) => (N - 1 - i) % 3)];
  const fg = new THREE.BufferGeometry(); for (const k in geo.attributes) fg.setAttribute(k, geo.attributes[k]); fg.setIndex(geo.index); fg.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(H), 1));
  const sh = new THREE.InstancedMesh(fg, furMat(len, density, N), N), M = new THREE.Matrix4(); sh.userData.fur = [far, N];
  for (let i = 0; i < N; i++) sh.setMatrixAt(i, M);
  sh.receiveShadow = true; g.add(base, sh); return g;
}
export function mesh(geo, m, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s);
  geo.boundingSphere || geo.computeBoundingSphere(); o.castShadow = geo.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 0.09; o.receiveShadow = true; return o;
}
/** 바람에 흔들리고 햇빛이 비쳐 드는 잎 재질. aN = 덩어리 바깥쪽 법선 */
export function leafMat(o = {}, { sway = 0.05, glow = 0.9, custom = true, root = false } = {}) {
  const { roughness, ...q } = o, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...q }); // 잎은 수만 장이라 가벼운 재질
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = clock; s.uniforms.uSun = { value: BACK };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT;${custom ? 'attribute vec3 aN;' : ''}`)
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n' + (custom ? 'transformedNormal=normalMatrix*aN;' : ''))
      .replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      mvPosition=instanceMatrix*mvPosition;
      #endif
      float sw=${sway.toFixed(3)}*${root ? 'position.y*position.y' : '1.'};mvPosition.xyz+=vec3(sin(uT*1.3+mvPosition.x*.9+mvPosition.y*.6)+.5*sin(uT*2.9+mvPosition.z*2.3),.35*sin(uT*2.1+mvPosition.x*2.),.6*cos(uT*1.1+mvPosition.z))*sw;
      mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection[^;]*;/, 'float faceDirection=1.;'))
      .replace('#include <opaque_fragment>', `{vec3 L=normalize((viewMatrix*vec4(uSun,0.)).xyz);float t=pow(saturate(dot(-normalize(vViewPosition),L)*.5+.5),2.);outgoingLight+=diffuseColor.rgb*vec3(1.1,1.,.45)*t*${glow.toFixed(2)}*(.35+.65*saturate(dot(normal,L)*.5+.5))+diffuseColor.rgb*vec3(.13,.17,.12)*(.6+.4*normal.y);}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'leaf' + [sway, glow, custom, root];
  return m;
}

/** 움직이지 않는 부품들을 색을 간직한 메시 하나로 합침 (그리기 횟수 절약) */
export function fuse(g, m) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), list = [];
  g.traverse((q) => { if (!q.isMesh) return; const c = q.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, q.matrixWorld)), n = c.attributes.position.count; for (const k in c.attributes) if (k !== 'position' && k !== 'normal' && k !== 'color') c.deleteAttribute(k); if (!c.attributes.color) { const a = new Float32Array(n * 3), p = q.material.color; for (let i = 0; i < n; i++) a.set([p.r, p.g, p.b], i * 3); c.setAttribute('color', new THREE.BufferAttribute(a, 3)); } list.push(c); });
  return mesh(mergeGeometries(list), m);
}

/** 서로 붙어서 움직이는 부품들을 찾아 메시 하나로 합침. rehearse(look) 는 동작을 미리 돌리며 look 을 부른다. */
export function batch(root, rehearse) {
  const all = [], first = new Map(), moves = new Set(), mats = new Map(), dyn = new Set(), paint = (m) => [m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.opacity].join();
  root.traverse((q) => { if (q !== root) all.push(q); });
  const look = () => { for (const q of all) {
    if (!moves.has(q)) { if (q.matrixAutoUpdate) q.updateMatrix(); const e = q.matrix.elements, f = first.get(q); if (!f) first.set(q, [e.slice(), q.visible]); else if (f[1] !== q.visible || f[0].some((v, i) => Math.abs(v - e[i]) > 1e-5)) moves.add(q); }
    if (q.isMesh && q.material.userData.key) { const p = paint(q.material); if (!mats.has(q.material)) mats.set(q.material, p); else if (mats.get(q.material) !== p) dyn.add(q.material); }
  } };
  for (const q of all) if (q.userData.anchor) moves.add(q);
  look(); rehearse?.(look); root.updateMatrixWorld(true);
  const sets = new Map(), sc = new THREE.Vector3();
  for (const q of all) {
    if (!q.isMesh || q.isInstancedMesh || q.children.length || moves.has(q) || !q.visible || !q.material.userData.key || dyn.has(q.material)) continue;
    let a = q.parent; while (a !== root && !moves.has(a)) a = a.parent;
    if (Math.abs(a.matrixWorld.determinant()) < 1e-9) continue;
    const m = a.matrixWorld.clone().invert().multiply(q.matrixWorld); sc.setFromMatrixScale(m);
    if (q.material.userData.bump && (Math.min(sc.x, sc.y, sc.z) < 0.6 || Math.max(sc.x, sc.y, sc.z) > 1.7)) continue; // 울퉁불퉁한 무늬는 크기가 바뀌면 달라짐
    const k = [a.id, q.material.userData.key, q.castShadow, q.renderOrder].join('|'); if (!sets.has(k)) sets.set(k, { a, list: [] }); sets.get(k).list.push([q, m]);
  }
  const white = new Map();
  for (const { a, list } of sets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(([q, m]) => {
      const src = q.geometry, g = new THREE.BufferGeometry(), n = src.attributes.position.count, c = new Float32Array(n * 3), col = q.material.vertexColors && src.attributes.color, p = q.material.color;
      g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => src.attributes.position.getComponent((i / 3) | 0, i % 3)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => src.attributes.normal.getComponent((i / 3) | 0, i % 3)), 3));
      for (let i = 0; i < n; i++) { c[i * 3] = p.r * (col ? col.getX(i) : 1); c[i * 3 + 1] = p.g * (col ? col.getY(i) : 1); c[i * 3 + 2] = p.b * (col ? col.getZ(i) : 1); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const ix = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i);
      if (m.determinant() < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
      g.setIndex(ix); return g.applyMatrix4(m);
    });
    const [q] = list[0], key = q.material.userData.key; if (!white.has(key)) white.set(key, q.material.userData.make());
    const o = new THREE.Mesh(mergeGeometries(geos), white.get(key)); o.castShadow = q.castShadow; o.receiveShadow = true; o.renderOrder = q.renderOrder; a.add(o); for (const [b] of list) b.removeFromParent();
  }
}
