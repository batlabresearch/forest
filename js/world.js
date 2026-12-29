// 숲: 땅, 큰 나무, 잎, 풀, 꽃, 배경 나무, 빛줄기, 떠다니는 빛
import * as THREE from 'three';
import { sculpt, ball, limb, noise, rng, mat, mesh, leafMat, clock, SUN, BACK } from './sculpt.js';
import { LEAF, foliage, drape, FLOWERS, flowerMat, flowerGeo, frond, twig, farForest, leaves, morningGlory } from './plants.js';

export const ground = (x, z) => (noise(x * 0.22 + 9, 0, z * 0.22) - 0.5) * 0.9 * Math.min(1, Math.max(0, (Math.hypot(Math.max(0, Math.abs(x) - 11), z) - 6) / 6)) + Math.min(6, Math.max(0, -z)) * 0.13 + Math.max(0, -z - 6) * 0.07; // 뒤로 갈수록 완만한 언덕
/** 네 나무의 자리: 은행(새) · 참나무(다람쥐) · 단풍(고슴도치) · 벚나무(꿀벌) */
export const TREES = { bird: [-7.3, 2.4], squirrel: [-0.9, -3.8], hedgehog: [5.7, 2.4], bee: [13.0, -3.2] };
/** 동물들이 돌아다닐 때 쓰는 지도. SOLID: 비켜 갈 곳 [x,z,반지름], BLOOMS: 꽃 [x,y,z], PERCH: 새가 앉을 곳 [x,y,z] */
export const SOLID = [], BLOOMS = [], PERCH = [], CLIMB = {};
export const FLOWER = [-13.2, -2.2]; // 꽃과 나무를 뒤·앞·뒤·앞·뒤로 엇갈려 놓음
/** 놀이 마당: 가운데 빈터. 풀이 짧고 꽃이 없어서 무엇이 어디 있는지 잘 보인다 */
export const GLADE = [0.2, 3.1, 5.2, 3.3];
const inGlade = (x, z, k = 1) => ((x - GLADE[0]) / GLADE[2]) ** 2 + ((z - GLADE[1]) / GLADE[3]) ** 2 < k;
const [HX, HZ] = TREES.hedgehog, nearTree = (x, z, r) => Object.values(TREES).some((t) => Math.hypot(x - t[0], z - t[1]) < r);
const onPath = (x, z) => z > HZ + 2.7 && Math.abs(x - HX + 0.1 - Math.sin(z * 0.55) * 0.55) < 0.5;
const BARK = 'pow(abs(vn(vec3(p.x*7.,p.y*1.3,p.z*7.)+vn(p*2.5)*2.)*2.-1.),.6)*.75+vn(p*22.)*.25';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildWorld(scene) {
  const R = rng(7), root = new THREE.Group(); scene.add(root);
  // 하늘
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.30,.50,.24),vec3(.16,.42,.42),smoothstep(-.02,.5,n.y));float g=max(dot(n,normalize(vec3(.32,.2,-1.))),0.);c+=vec3(1.,.72,.26)*(pow(g,4.)*.42+pow(g,30.)*.6);gl_FragColor=vec4(c,1.);}' }));
  sky.renderOrder = 6; root.add(sky);
  // 땅
  const gg = new THREE.PlaneGeometry(90, 70, 180, 140).rotateX(-Math.PI / 2), gp = gg.attributes.position, gc = new Float32Array(gp.count * 3), c = new THREE.Color();
  const g1 = new THREE.Color('#3f6b24'), g2 = new THREE.Color('#7fa03a'), soil = new THREE.Color('#a97f4c');
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i) - 12; gp.setXYZ(i, x, ground(x, z), z); c.copy(g1).lerp(g2, noise(x * 0.5, 3, z * 0.5)); if (onPath(x, z)) c.lerp(soil, 0.75); if (inGlade(x, z, 1.05)) c.lerp(new THREE.Color('#8fb347'), 0.4); if (nearTree(x, z, 2.7)) c.lerp(new THREE.Color('#4e4a22'), Math.hypot(x - HX, z - HZ) < 2.7 ? 0.12 : 0.5); gc.set([c.r, c.g, c.b], i * 3); }
  gg.setAttribute('color', new THREE.BufferAttribute(gc, 3)); gg.computeVertexNormals();
  const gm = new THREE.Mesh(gg, mat({ vertexColors: true, roughness: 0.95 }, { rim: 0 })); gm.receiveShadow = true; root.add(gm);

  // 집이 되는 네 나무. 좌표는 나무 밑동 기준. 기둥·가지·뿌리를 한 덩어리로 조형하고 굴과 문간을 파냄
  const moss = new THREE.Color('#7da036'), dark = new THREE.Color('#3b2415'), warm = new THREE.Color('#7a3f1a');
  const ridge = (x, y, z) => Math.abs(noise(x * 2.3 + noise(x, y, z) * 1.2, y * 0.45, z * 2.3) * 2 - 1);
  const homeTree = (id, col, parts, roots, cut, crown, seed, inside) => {
    const [tx, tz] = TREES[id], P = parts.map(([a, b, ra, rb]) => limb(a, b, ra, rb, col));
    for (const [a, L, r] of roots) { const x = Math.cos(a), z = Math.sin(a); P.push(limb([x * r * 0.6, 0.55 * r + 0.3, z * r * 0.6], [x * L * 0.62, 0.22, z * L * 0.62], r * 0.36, r * 0.2, col), limb([x * L * 0.62, 0.22, z * L * 0.62], [Math.cos(a + 0.24) * L, -0.13, Math.sin(a + 0.24) * L], r * 0.2, 0.1, col)); }
    const geo = sculpt(P, { cell: 0.115, k: 0.5, disp: (x, y, z) => (0.5 - ridge(x + seed, y, z)) * 0.15, cut, paint: (q, x, y, z, nx, ny) => {
      q.lerp(dark, THREE.MathUtils.clamp(0.5 - ridge(x + seed, y, z) * 1.3, 0, 0.55));
      q.lerp(moss, THREE.MathUtils.smoothstep(ny * 0.9 + noise(x * 1.6 + seed, y * 1.6, z * 1.6) * 0.9 - y * 0.02, 0.62, 1.0) * 0.9); q.lerp(moss, THREE.MathUtils.smoothstep(noise(x * 1.1 + seed, y * 0.8, z * 1.1) - y * 0.12, 0.45, 0.8) * 0.65);
      if (inside && Math.hypot((x - inside[0]) / inside[3], (y - inside[1]) / inside[4]) < 1 && z > 0 && z < inside[2]) q.lerp(warm, 0.7);
    } });
    const g = new THREE.Group(), gy = ground(tx, tz), f = geo.userData.f; g.position.set(tx, gy, tz); g.add(mesh(geo, trunkM), ...crown); root.add(g);
    // 줄기 겉면 찾기: 방향 a, 높이 y 에서 바깥→안쪽으로 다가가 닿는 점과 바깥쪽 법선
    CLIMB[id] = (a, y, p, n) => { const x = Math.cos(a), z = Math.sin(a), e = 0.09; let r = 3.4; for (let i = 0; i < 60 && r > 0.3; i++) { const d = f(x * r, y, z * r); if (d < 0.006) break; r -= Math.max(0.01, d * 0.8); } const X = x * r, Z = z * r; n.set(f(X + e, y, Z) - f(X - e, y, Z), f(X, y + e, Z) - f(X, y - e, Z), f(X, y, Z + e) - f(X, y, Z - e)).normalize(); p.set(tx + X, gy + y, tz + Z); return r; };
    return { g, f };
  };
  const trunkM = mat({ vertexColors: true, roughness: 0.92 }, { bump: BARK, amount: 0.1, rim: 0.7 });
  const roots = (r, L) => [[0.2, L * 1.15, r], [0.9, L * 0.95, r], [2.3, L * 0.95, r], [2.95, L * 1.1, r], [4.1, L, r], [5.3, L, r]];
  const lo = { sway: 0.045, glow: 0.7 };
  // 은행나무: 곧게 솟아 끝이 뾰족한 원뿔꼴. 세 갈래로 벌어진 자리에 둥지가 앉음
  const ginkgo = homeTree('bird', '#a07a52', [[[0, -0.4, 0], [0.05, 2, 0], 1.5, 1.08], [[0.05, 2, 0], [0, 4.8, 0], 1.08, 0.96], [[0, 4.7, 0], [-1.6, 6.9, 0.1], 0.68, 0.46], [[-1.6, 6.9, 0.1], [-1.5, 10.2, -0.3], 0.46, 0.18], [[0, 4.7, 0], [1.6, 7, 0.1], 0.68, 0.46], [[1.6, 7, 0.1], [1.45, 10.3, -0.3], 0.46, 0.18], [[0, 4.7, -0.2], [0, 7.2, -1.1], 0.7, 0.48], [[0, 7.2, -1.1], [0, 12.4, -0.8], 0.48, 0.12]], roots(1.5, 2.7), [],
    [foliage([[-2.1, 8.9, -0.5, 1.45, 0.85, 1.4], [2.1, 9.0, -0.5, 1.45, 0.85, 1.4], [0, 9.0, -1.8, 1.8, 0.9, 1.1], [-1.15, 10.3, -0.4, 1.4, 0.95, 1.4], [1.15, 10.4, -0.4, 1.4, 0.95, 1.4], [0, 11.6, -0.5, 1.35, 0.95, 1.2], [0, 12.8, -0.6, 0.75, 0.95, 0.7], [-2.75, 7.95, -0.3, 0.75, 0.42, 0.7], [2.75, 8.05, -0.3, 0.75, 0.42, 0.7]], 5600, 0.42, ['#a8860f', '#d9ac1c', '#f3cf3a', '#fff08a'], 11, lo, LEAF.ginkgo)], 11);
  { // 은행나무를 감고 오르는 덩굴: 줄기 겉면을 더듬어 붙고, 담쟁이 잎과 나팔꽃이 달림
    const { g, f } = ginkgo, RV = rng(63), c0 = V(), T = V(), A = V(), B = V(), D = V(), beads = [], shoots = [];
    const vine = (axis, a0, turns, r0, r1, n = 90) => {
      const cv = new THREE.CatmullRomCurve3(axis.map((q) => V(...q))), pts = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, a = a0 + turns * 6.283 * u + Math.sin(u * 19 + a0) * 0.16; cv.getPointAt(u, c0); cv.getTangentAt(u, T); A.set(0, 0, 1).addScaledVector(T, -T.z).normalize(); B.crossVectors(T, A); D.copy(A).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
        let r = 0.05; while (r < 3 && f(c0.x + D.x * r, c0.y + D.y * r, c0.z + D.z * r) < 0) r += 0.03; const R1 = r0 + (r1 - r0) * u, p = c0.clone().addScaledVector(D, r + R1 * 0.5); pts.push(p.toArray()); beads.push([p, D.clone(), T.clone()]);
        if (i % 13 === 6 && u < 0.95) { const s = RV() < 0.5 ? -1 : 1, q = [p.toArray()]; let e = p.clone(); for (let k = 1; k < 5; k++) { e.addScaledVector(T, 0.1).addScaledVector(X.crossVectors(T, D), s * 0.13); let h = f(e.x, e.y, e.z); for (let j = 0; j < 4; j++) { e.addScaledVector(D, -h * 0.8 + 0.012); h = f(e.x, e.y, e.z); } q.push(e.toArray()); beads.push([e.clone(), D.clone(), T.clone()]); } shoots.push(twig(q, 0.028, 0.008, 6, 5)); }
      }
      shoots.push(twig(pts, r0, r1, n * 2, 6));
    }, X = V();
    vine([[0, 0.25, 0], [0.05, 2, 0], [0, 4.4, 0], [-0.9, 5.9, 0.05], [-1.6, 7, 0.1], [-1.55, 8.6, -0.1]], 0.5, 3.1, 0.13, 0.045, 150); vine([[0, 0.2, 0], [0.05, 2, 0], [0, 4.4, 0], [0.9, 5.9, 0.05], [1.6, 7.1, 0.1], [1.52, 8.7, -0.1]], 3.4, -2.7, 0.115, 0.045, 150); vine([[0, 0.3, 0], [0.05, 1.8, 0], [0.02, 3.9, 0]], -0.6, 1.3, 0.08, 0.03, 70);
    const vm = mat({ color: '#6f7d3a', roughness: 0.9 }, { rim: 0.6 }); for (const s of shoots) g.add(mesh(s, vm));
    const Mx = new THREE.Matrix4(), dn = V(), sd = V(), nn = V();
    g.add(leaves(LEAF.ivy, 1900, 0.34, ['#1f5a26', '#2f7d2e', '#58a83a', '#a4d65a'], 64, { sway: 0.01, glow: 0.45 }, (R, o, n) => {
      const [p, d, t] = beads[Math.floor(R() * beads.length)]; nn.copy(d).add(dn.set((R() - 0.5) * 0.9, 0.25 + (R() - 0.5) * 0.7, (R() - 0.5) * 0.9)).normalize(); dn.set((R() - 0.5) * 1.8, -1, (R() - 0.5) * 1.8).addScaledVector(nn, -dn.dot(nn)).normalize(); sd.crossVectors(dn, nn).normalize(); o.quaternion.setFromRotationMatrix(Mx.makeBasis(sd, dn, nn));
      o.position.copy(p).addScaledVector(d, 0.05 + R() * 0.09).addScaledVector(dn, -0.06); o.position.x += (R() - 0.5) * 0.16; o.position.y += (R() - 0.5) * 0.2; n.copy(nn); return 0.2 + R() * 0.7;
    }));
    const front = beads.filter(([p, d]) => d.z > 0.25 && p.y > 0.9 && p.y < 8), picks = []; for (let k = 0; k < 400 && picks.length < 8; k++) { const b = front[Math.floor(RV() * front.length)]; if (picks.every((q) => q[0].distanceTo(b[0]) > 1.3)) picks.push(b); }
    const mg = new THREE.InstancedMesh(morningGlory(), leafMat({ vertexColors: true }, { sway: 0.008, glow: 0.4, custom: false }), picks.length), o = new THREE.Object3D(), up = V(0, 1, 0); picks.forEach(([p, d], i) => { nn.copy(d).add(dn.set((RV() - 0.5) * 0.5, 0.25, 0.35)).normalize(); o.position.copy(p).addScaledVector(d, 0.05); o.quaternion.setFromUnitVectors(up, nn); o.scale.setScalar(0.5 + RV() * 0.22); o.updateMatrix(); mg.setMatrixAt(i, o.matrix); }); mg.frustumCulled = false; g.add(mg);
  }
  // 참나무: 굵은 줄기에서 팔을 벌린 넓은 우산꼴. 가운데 굴
  homeTree('squirrel', '#8a5c38', [[[0, -0.4, 0], [0.08, 1.9, 0], 2.35, 1.75], [[0.08, 1.9, 0], [-0.03, 4.8, 0], 1.75, 1.58], [[-0.03, 4.8, 0], [0.05, 7, -0.05], 1.58, 1.2], [[0, 6.3, 0], [-2.7, 7.9, 0.3], 0.88, 0.56], [[-2.7, 7.9, 0.3], [-5.0, 8.4, 0], 0.56, 0.22], [[-2.7, 7.9, 0.3], [-3.3, 9.9, -0.2], 0.4, 0.16], [[0, 6.5, 0], [2.6, 8.3, 0.2], 0.88, 0.52], [[2.6, 8.3, 0.2], [5.0, 8.7, -0.2], 0.52, 0.2], [[0, 6.9, 0], [0.2, 10.5, -0.3], 1.05, 0.4]], roots(2.3, 3.7), [ball([0.06, 4.46, 1.82], [0.7, 0.9, 1.0])],
    [foliage([[-4.7, 9.1, -0.2, 1.9, 1.15, 1.7], [4.7, 9.4, -0.3, 1.9, 1.15, 1.7], [-2.4, 10.4, -0.3, 2.2, 1.4, 1.9], [2.5, 10.6, -0.3, 2.2, 1.4, 1.9], [0, 11.7, -0.3, 2.6, 1.5, 2.1], [0, 9.6, -1.7, 2.8, 1.2, 1.2], [0, 9.8, 1.0, 1.9, 0.8, 0.9], [-5.7, 8.1, 0.1, 0.95, 0.55, 0.85], [5.8, 8.5, -0.1, 0.95, 0.55, 0.85]], 7200, 0.46, ['#1f5a24', '#3c8428', '#6fb02f', '#b9d948'], 23, lo, LEAF.oak)], 23, [0.06, 4.46, 1.6, 0.76, 0.95]);
  // 단풍나무: 비틀리며 둘로 갈라진 줄기에 납작한 잎층이 층층이. 통통한 밑동에 버섯집
  const maple = homeTree('hedgehog', '#7d5236', [[[0, -0.4, 0], [0.1, 2.0, 0], 2.2, 1.65], [[0.1, 2.0, 0], [0.2, 3.4, 0], 1.65, 1.2], [[0.1, 3.2, 0], [-1.25, 4.9, 0.2], 0.92, 0.64], [[-1.25, 4.9, 0.2], [-1.0, 6.4, 0], 0.64, 0.46], [[-1.0, 6.4, 0], [-3.0, 7.8, 0.1], 0.44, 0.2], [[-1.0, 6.4, 0], [-0.7, 9.0, -0.3], 0.4, 0.16], [[0.3, 3.2, 0], [1.6, 5.2, -0.1], 0.86, 0.58], [[1.6, 5.2, -0.1], [1.3, 7.2, -0.1], 0.58, 0.38], [[1.3, 7.2, -0.1], [2.9, 8.4, 0], 0.36, 0.18], [[1.3, 7.2, -0.1], [0.4, 10.4, -0.3], 0.34, 0.14]], roots(2.2, 3.4), [ball([-0.13, 0.96, 2.6], [1.02, 1.2, 1.24])],
    [foliage([[-2.7, 7.5, 0.1, 1.9, 0.52, 1.6], [2.6, 8.1, 0, 1.9, 0.52, 1.6], [-1.3, 9.0, -0.2, 1.8, 0.5, 1.6], [1.5, 9.6, -0.2, 1.75, 0.5, 1.5], [0.1, 10.8, -0.3, 1.45, 0.5, 1.2], [0, 7.7, -1.5, 2.2, 0.5, 1.0], [-3.6, 6.7, 0.3, 0.9, 0.32, 0.8], [3.5, 7.2, 0.2, 0.9, 0.32, 0.8]], 6000, 0.44, ['#9c2f12', '#d9521a', '#f28a2a', '#ffc65a'], 37, lo, LEAF.maple)], 37).g; maple.userData.anchor = true; // 놀이하는 동안 치울 수 있게 따로 둔다
  // 수양벚나무: 활처럼 휜 가지에서 꽃가지가 폭포처럼 늘어짐. 왼쪽 가지에 벌집
  const RW = rng(91), strands = []; for (let i = 0; i < 96; i++) { const a = RW() * 6.283, r = 2.0 + 2.5 * Math.sqrt(RW()), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.62 - 0.2, open = (z > -0.3 && x > -3.5 && x < 1.5) || (x < -0.6 && x > -3.4 && z > -0.9); strands.push([x, 10.1 - Math.pow(r / 4.5, 2) * 1.9, z, open ? 0.6 + RW() * 0.9 : 2.4 + RW() * 3.6]); }
  homeTree('bee', '#70483c', [[[0, -0.4, 0], [-0.2, 2, 0], 1.65, 1.12], [[-0.2, 2, 0], [0.3, 4.6, 0], 1.12, 0.94], [[0.3, 4.6, 0], [0.1, 7.2, -0.1], 0.94, 0.62], [[0.2, 6.4, 0], [-1.3, 7.9, 0.9], 0.52, 0.38], [[-1.3, 7.9, 0.9], [-2.9, 7.8, 1.5], 0.38, 0.2], [[-2.9, 7.8, 1.5], [-4.1, 6.9, 1.5], 0.2, 0.08], [[0.1, 7, 0], [1.9, 8.9, 0.2], 0.52, 0.32], [[1.9, 8.9, 0.2], [3.8, 8.3, 0.3], 0.32, 0.11], [[0.1, 7.2, -0.1], [-0.9, 9.7, -0.4], 0.5, 0.26], [[-0.9, 9.7, -0.4], [-2.8, 9.5, -0.5], 0.26, 0.1], [[0.1, 7.2, -0.1], [1.0, 10.4, -0.4], 0.45, 0.18]], roots(1.65, 2.9), [],
    [foliage([[0, 10.4, -0.4, 2.2, 0.85, 1.6], [-2.2, 9.6, -0.4, 1.4, 0.65, 1.2], [2.4, 9.4, -0.1, 1.6, 0.65, 1.3], [-3.3, 7.95, 1.2, 0.8, 0.35, 0.55]], 2800, 0.36, ['#d9628f', '#f58fb5', '#ffbfd7', '#fff0f6'], 53, lo, LEAF.cherry), drape(strands, 5600, 0.31, ['#e0709c', '#f79cbf', '#ffc6db', '#fff2f7'], 54, { sway: 0.075, glow: 0.7 }, LEAF.cherry)], 53);
  for (const [id, r] of [['bird', 2.0], ['squirrel', 2.8], ['hedgehog', 2.6], ['bee', 2.1]]) SOLID.push([...TREES[id], r]);
  SOLID.push([HX - 0.1, HZ + 2.0, 1.35], [FLOWER[0], FLOWER[1], 0.6]);

  // 배경 숲: 활엽수·자작나무·전나무가 세 겹으로 겹침
  const plain = mat({ vertexColors: true, roughness: 1 }, { rim: 0.5 }), tk = [], near = [], mid = [], fir = [], bir = [], bark = mat({ vertexColors: true, roughness: 1 }, { bump: BARK, amount: 0.12, rim: 0.5 }), white = mat({ color: '#e9e4d4', roughness: 0.85 }, { bump: '1.-smoothstep(.62,.7,vn(vec3(p.x*1.2,p.y*7.,p.z*1.2)))', amount: 0.03, rim: 0.4 });
  const bk1 = new THREE.Color('#6d5136'), bk2 = new THREE.Color('#3f2d1c'), skin = (g, y0) => { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); c.copy(bk1).lerp(bk2, noise(x * 2, y * 0.5, z * 2) * 0.9).lerp(moss, THREE.MathUtils.smoothstep(noise(x * 0.9, y * 0.5, z * 0.9) - (y - y0) * 0.06 + n.getX(i) * -0.12, 0.3, 0.6) * 0.75); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  for (const [x, z, s, kind] of [[-15.5, -8.5, 1.15, 0], [-10.6, -9.5, 0.9, 1], [-8.4, -11.5, 1.1, 0], [-4.6, -10, 0.85, 1], [3.6, -10.5, 1.1, 0], [6.6, -9.5, 0.85, 1], [9.2, -12, 1.15, 0], [17.2, -9, 1.2, 0], [-19.5, -11, 1.2, 2], [13.4, -13.5, 1.1, 2], [-1.6, -14, 1.2, 0], [-12.6, -15, 1.25, 2], [6.2, -16, 1.25, 0], [20.6, -14, 1.3, 0], [-6.2, -18, 1.4, 0], [1.8, -19, 1.3, 2], [-17.5, -18, 1.5, 0], [11.6, -20, 1.5, 0], [17, -20, 1.4, 2], [-23.5, -20, 1.6, 0], [24.5, -21, 1.6, 0], [-11, -23, 1.6, 0], [4.6, -24, 1.6, 0]]) {
    const y0 = ground(x, z), H = (kind === 2 ? 15 : 11.5 + R() * 2.5) * s, le = (R() - 0.5) * 1.8, back = z < -15, T = (v) => [x + le * v * v, y0 + H * v, z];
    const r0 = (kind === 1 ? 0.3 : kind === 2 ? 0.42 : 0.62) * s, g = twig([[x, y0 - 0.5, z], T(0.3), T(0.65), T(1)], (u) => r0 * (1.0 - 0.75 * u + (kind === 1 ? 0.35 : 1.0) * Math.pow(Math.max(0, 1 - u * 5), 2)), 0, 16, back ? 7 : 11);
    const M = kind === 1 ? white : z < -11 ? plain : bark, put = (q) => { if (kind !== 1) skin(q, y0); const o = mesh(q, M); o.castShadow = false; o.renderOrder = 2; tk.push(o); }; put(g);
    if (kind === 2) { for (let k = 0; k < 9; k++) { const v = 0.16 + k * 0.095, w = (3.1 - k * 0.31) * s * 0.85; fir.push([x + le * v * v, y0 + H * v, z, w, 0.5 * s, w * 0.8]); } continue; }
    const L = kind === 1 ? bir : back ? mid : near, n = kind === 1 ? 6 : 8;
    for (let k = 0; k < n; k++) { const v = (kind === 1 ? 0.42 : 0.4) + (k / n) * 0.55, a = k * 2.4 + R(), l = (kind === 1 ? 1.5 : 3.0 - Math.abs(v - 0.6) * 2.4) * s, [bx, by] = T(v), ex = bx + Math.cos(a) * l, ey = by + l * 0.42, ez = z + Math.sin(a) * l * 0.6; if (!back || k % 2) put(twig([[bx, by, z], [(bx + ex) / 2, by + l * 0.12, (z + ez) / 2], [ex, ey, ez]], r0 * 0.36, r0 * 0.1, 6, 6)); L.push([ex, ey + 0.2, ez, (kind === 1 ? 0.95 : 1.75) * s, (kind === 1 ? 0.65 : 0.95) * s, (kind === 1 ? 0.8 : 1.3) * s]); }
    L.push([x + le, y0 + H, z, (kind === 1 ? 1 : 2) * s, 1.2 * s, 1.4 * s]);
  }
  const bo = { sway: 0.045, glow: 1 };
  root.add(...tk, foliage(near, 9000, 0.6, ['#1f5c2a', '#37852f', '#62a838', '#a6d150'], 5, bo, LEAF.plain, false), foliage(mid, 6500, 0.95, ['#2f7436', '#4f9a3e', '#7dbb4c', '#b8d968'], 6, bo, LEAF.far, false), foliage(bir, 3000, 0.4, ['#4f9434', '#7dbb3e', '#b4db55', '#e2f08a'], 7, bo, LEAF.plain, false), foliage(fir, 6500, 0.62, ['#123f2c', '#1f5f3a', '#34804a', '#5fa65c'], 9, { sway: 0.02, glow: 0.6 }, LEAF.far, false), farForest());
  // 덤불과 고사리
  const bu = []; for (let i = 0; i < 64; i++) { const s = i % 2 ? 1 : -1, x = i < 26 ? s * (7 + R() * 14) : (R() - 0.5) * 42, z = i < 26 ? -6 - R() * 9 : -8 - R() * 14; bu.push([x, ground(x, z) + 0.45, z, 1.1 + R(), 0.75 + R() * 0.75, 0.9]); }
  bu.push(...[[-16.8, -4.6], [-10, -5.6], [-5.6, -6.4], [4.4, -6.4], [8.4, -5.8], [18, -4.6]].map(([x, z]) => [x, ground(x, z) + 0.4, z, 1.6, 1.0, 1]));
  root.add(foliage(bu, 11000, 0.4, ['#1f5a2a', '#3f8a30', '#79b83a', '#bfe05a'], 8, { sway: 0.025, glow: 0.7 }, LEAF.plain, false));
  { const FN = 78, K = 7, o = new THREE.Object3D(), im = new THREE.InstancedMesh(frond(), leafMat({ vertexColors: true, roughness: 0.65 }, { sway: 0.06, glow: 0.8, custom: false, root: true }), FN * K); for (let i = 0; i < FN; i++) { let x, z, k = 0; do { z = i < 46 ? -2 - R() * 5.5 : -7 - R() * 6; x = (R() - 0.5) * (36 - z); } while (k++ < 40 && (nearTree(x, z, 2.7) || Math.hypot(x - FLOWER[0], z - FLOWER[1]) < 1.6 || Math.hypot(x - 11.2, z) < 1.8)); const s = 0.9 + R() * 0.9, a = R() * 6; for (let j = 0; j < K; j++) { o.position.set(x, ground(x, z) - 0.03, z); o.rotation.set(0, a + (j / K) * 6.283 + (R() - 0.5) * 0.5, 0); o.scale.setScalar(s * (0.8 + R() * 0.35)); o.updateMatrix(); im.setMatrixAt(i * K + j, o.matrix); im.setColorAt(i * K + j, c.setHSL(0.27, 0.35, 0.72 + R() * 0.25)); } } im.receiveShadow = true; im.frustumCulled = false; root.add(im); }

  // 풀
  const blade = new THREE.PlaneGeometry(0.075, 1, 1, 2).translate(0, 0.5, 0), bp = blade.attributes.position, bc = new Float32Array(bp.count * 3);
  for (let i = 0; i < bp.count; i++) { const v = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - v * v * 0.92)); bp.setZ(i, v * v * 0.28); c.set('#2f5a1c').lerp(new THREE.Color('#ffffff'), 0.25 + v * 0.75); bc.set([c.r, c.g, c.b], i * 3); }
  blade.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const o = new THREE.Object3D(), front = new THREE.Group(); root.add(front); // front: 세로 화면에서만 보이는 앞쪽 들판
  const grass = (GN, z0, z1, wide, to) => {
    const geo = blade.clone(), gr = new THREE.InstancedMesh(geo, gmat, GN), aN = new Float32Array(GN * 3); let n = 0;
    while (n < GN) {
      const z = z0 - Math.pow(R(), 1.35) * (z0 - z1), x = (R() - 0.5) * wide(z); if (onPath(x, z) || nearTree(x, z, 2.2) || (Math.abs(x - HX) < 4.2 && z > HZ + 1.3 && z < HZ + 5 && R() < 0.72) || noise(x * 0.8, 5, z * 0.8) < 0.24) continue;
      const near = nearTree(x, z, 3.4) ? 0.55 : 1; o.position.set(x, ground(x, z) - 0.02, z); o.rotation.set((R() - 0.5) * 0.5, R() * 6.3, (R() - 0.5) * 0.5); o.scale.set(1 + R() * 0.5, (0.3 + R() * 0.42) * near * (inGlade(x, z) ? 0.4 : 1), 1); o.updateMatrix(); gr.setMatrixAt(n, o.matrix);
      aN.set([(R() - 0.5) * 0.4, 1, 0.25], n * 3); gr.setColorAt(n, c.setHSL(0.2 + noise(x * 0.35, 1, z * 0.35) * 0.09, 0.66, 0.2 + R() * 0.13)); n++;
    }
    geo.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 3)); gr.receiveShadow = true; gr.frustumCulled = false; gr.renderOrder = 1; to.add(gr);
  };
  const gmat = leafMat({ vertexColors: true }, { sway: 0.11, glow: 0.65, root: true });
  grass(22000, 11.5, -17, (z) => 27 + (11.5 - z) * 1.0, root); grass(15000, 26, 11, () => 28, front);

  // 들꽃: 종류마다 자기 자리를 골라 무리 지어 핌
  const fm = flowerMat(), taken = []; for (const f of [false, true]) FLOWERS.forEach((F, a) => {
    const tall = F.lo > 1.5, n = f ? (tall ? 0 : Math.ceil(F.n * 0.4)) : F.n, im = new THREE.InstancedMesh(flowerGeo(F), fm, n), h = new THREE.Vector3(); let i = 0, tries = 0;
    while (i < n && tries++ < 9000) {
      const z = f ? 9 + R() * 14 : tall ? -5.5 + R() * 3.5 : 9.5 - R() * 14.5, x = tall && !f ? (R() < 0.5 ? -10.3 + (R() - 0.5) * 2.4 : 8.7 + (R() - 0.5) * 2.4) : (R() - 0.5) * (f ? 30 : 38);
      if (onPath(x, z) || inGlade(x, z, 1.25) || nearTree(x, z, 2.7) || (!tall && tries < 6000 && noise(x * 0.33 + a * 9.7, a * 3.1, z * 0.42) < 0.6) || (Math.abs(x - HX) < 4.6 && z > HZ + 1 && z < HZ + 7.2) || Math.hypot(x - 11.2, z) < 1.7 || Math.hypot(x - FLOWER[0], z - FLOWER[1]) < 1.1 || taken.some((t) => Math.hypot(x - t[0], z - t[1]) < 0.34)) continue;
      taken.push([x, z]); const s = F.lo + R() * (F.hi - F.lo), y = ground(x, z); o.position.set(x, y, z); o.rotation.set((R() - 0.5) * 0.16, (R() - 0.5) * 1.7, (R() - 0.5) * 0.2); o.scale.set(s * 1.12, s, s * 1.12); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setScalar(0.92 + R() * 0.16)); i++;
      if (!f && !tall && Math.abs(x) < 14 && z < 6.5 && z > -4) { h.set(0, F.top + 0.06, 0.05).applyMatrix4(o.matrix); BLOOMS.push([h.x, h.y, h.z]); }
    }
    if (!i) return; im.count = i; im.receiveShadow = true; im.frustumCulled = false; (f ? front : root).add(im);
  });

  // 버섯·돌·징검돌
  const cap = new THREE.LatheGeometry([[0, 0.62], [0.3, 0.58], [0.62, 0.42], [0.86, 0.14], [0.9, 0], [0.8, -0.05], [0.3, 0.06], [0, 0.08]].map((p) => new THREE.Vector2(...p)).reverse(), 28);
  const stalk = new THREE.LatheGeometry([[0, -0.75], [0.3, -0.75], [0.22, -0.4], [0.17, 0.1], [0, 0.1]].map((p) => new THREE.Vector2(...p)), 16), wm = mat({ color: '#fff0d6', roughness: 0.6 }), dot = new THREE.SphereGeometry(1, 10, 8);
  const mush = (x, z, s, col, tilt = 0) => { const g = new THREE.Group(); g.add(mesh(stalk, wm), mesh(cap, mat({ color: col, roughness: 0.32, clearcoat: 0.5 }, { rim: 0.6 }))); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.15 + 0.6 * Math.sqrt(i / 9); g.add(mesh(dot, wm, [Math.cos(a) * r, 0.62 - r * r * 0.58, Math.sin(a) * r], [0, 0, 0], [0.09, 0.045, 0.09])); } g.scale.setScalar(s); g.position.set(x, ground(x, z) + 0.74 * s, z); g.rotation.z = tilt; root.add(g); SOLID.push([x, z, 0.75 * s]); if (s > 0.55) PERCH.push([x, ground(x, z) + 1.33 * s, z]); };
  mush(-9.8, 4.0, 0.72, '#e2452f', 0.1); mush(-9.1, 4.7, 0.46, '#e2452f', -0.15); mush(-4.4, -0.9, 0.6, '#c95fae', 0.1); mush(2.6, -0.6, 0.5, '#f08a3a', -0.1); mush(13.7, 0.8, 0.8, '#f08a3a', 0.08); mush(14.5, 0.2, 0.5, '#f08a3a', -0.12); mush(-15.2, 0.2, 0.6, '#c95fae', 0.1);
  const rock = (x, z, r, s) => { const g = sculpt([ball([0, 0, 0], r, '#a3a08f'), ball([r[0] * 0.5, r[1] * 0.1, r[2] * 0.2], r.map((v) => v * 0.7), '#a3a08f')], { cell: Math.max(...r) / 9, k: 0.2, disp: (a, b, d) => (noise(a * 3 + s, b * 3, d * 3) - 0.5) * 0.22 * r[0], paint: (q, a, b, d, nx, ny) => q.lerp(moss, THREE.MathUtils.smoothstep(ny + noise(a * 4 + s, b * 4, d * 4) * 0.5, 0.95, 1.3) * 0.8) }); root.add(mesh(g, mat({ vertexColors: true, roughness: 0.9 }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.05 }), [x, ground(x, z), z])); if (r[1] > 0.3) { SOLID.push([x, z, r[0] * 0.95]); PERCH.push([x, ground(x, z) + r[1] * 0.93, z]); } };
  rock(-4.8, 4.4, [0.75, 0.55, 0.6], 1); rock(15.5, -1.2, [1.05, 0.8, 0.8], 2); rock(10, 5.6, [0.5, 0.34, 0.4], 3);
  for (let i = 0; i < 7; i++) { const z = HZ + 3.7 + i * 0.82; rock(HX + Math.sin(z * 0.55) * 0.55 - 0.1 + (i % 2 ? 0.14 : -0.14), z, [0.4, 0.09, 0.3], 10 + i); }

  // 빛줄기
  const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: clock }, vertexShader: 'varying vec2 u;varying float s;void main(){u=uv;s=modelMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;varying float s;uniform float t;void main(){float e=sin(u.x*3.1416);float k=.65+.35*sin(u.x*17.+s+t*.25)*sin(u.x*7.-t*.17);gl_FragColor=vec4(vec3(1.,.86,.5)*e*e*k*smoothstep(0.,.35,u.y)*smoothstep(1.,.7,u.y)*.11,1.);}' });
  for (const [x, z, w, r] of [[-6, -3, 2.6, -0.5], [-3.2, -5, 3.4, -0.46], [4.6, -4, 2.2, -0.42], [8.5, -7, 4, -0.48], [-10, -8, 4, -0.5]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 19), beam); b.position.set(x, 6.5, z); b.rotation.z = r; root.add(b); }
  // 떠다니는 빛
  const pn = 230, pp = new Float32Array(pn * 3); for (let i = 0; i < pn; i++) pp.set([(R() - 0.5) * 20, R() * 10, 7 - R() * 15], i * 3);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const motes = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: clock }, vertexShader: 'uniform float t;varying float a;void main(){vec3 p=position;float s=p.x*13.7+p.z*7.;p+=vec3(sin(t*.25+s),sin(t*.33+s*2.),cos(t*.2+s))*.5;a=.35+.65*pow(sin(t*.8+s*3.)*.5+.5,3.);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=(fract(s)*46.+34.)/-m.z*2.;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.88,.5)*pow(max(0.,1.-d),2.2)*a*1.3,1.);}' }));
  motes.frustumCulled = false; root.add(motes);

  // 조명
  const sun = new THREE.DirectionalLight('#ffe9c0', 2.9); sun.position.copy(SUN).multiplyScalar(24); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 18, bottom: -16, near: 2, far: 60 }); sun.target.position.set(0, 3, 0);
  const back = new THREE.DirectionalLight('#ffcf7a', 2.1); back.position.copy(BACK).multiplyScalar(20);
  scene.add(sun, sun.target, back, new THREE.HemisphereLight('#cfeaf0', '#6a7a34', 0.85));
  scene.fog = new THREE.Fog('#7fae72', 24, 78);
  front.userData.anchor = true; return { front, root, maple };
}
