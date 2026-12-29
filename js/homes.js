// 다섯 집. 각 집은 { anchor(이름표 자리), cam(다가간 카메라), hit(누르는 범위), update(t, dt, state) } 를 돌려준다.
// 진행률은 눈에 보이는 물건으로 나타난다: 도토리 더미, 새 둥지 등불, 산딸기 바구니, 꿀단지, 꽃의 개화.
import * as THREE from 'three';
import { SOFT, sculpt, ball, limb, noise, rng, mat, mesh, leafMat, clock } from './sculpt.js';
import { squirrel, hedgehog, bird, bee, butterfly, acorn, berry } from './critters.js';
import { ground as land, TREES, FLOWER, SOLID } from './world.js';
import { foliage } from './plants.js';
import { Squirrel, Hedgehog, Bluebird, Bee, Butterfly } from './roam.js';
const G = THREE.Group, V = (x, y, z) => new THREE.Vector3(x, y, z), S = new THREE.SphereGeometry(1, 22, 16), sin = Math.sin, cos = Math.cos, L = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wood = (c = '#a8733f') => mat({ color: c, roughness: 0.8 }, { bump: 'vn(vec3(p.x*26.,p.y*2.5,p.z*26.))', amount: 0.011, rim: 0.5 });
const brass = mat({ color: '#e8b04a', metalness: 0.75, roughness: 0.3 }), glowM = (c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
function lantern(s = 1) { const g = new G(), lm = glowM('#ffc661', 2.4); g.add(mesh(S, lm, [0, 0, 0], [0, 0, 0], [0.085, 0.11, 0.085]), mesh(new THREE.ConeGeometry(0.13, 0.09, 14), brass, [0, 0.135, 0]), mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.035, 14), brass, [0, -0.115, 0]), mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14), brass, [0, 0.2, 0])); g.children.forEach((c) => (c.castShadow = false)); g.scale.setScalar(s); g.lm = lm; return g; }

function squirrelHome(w) {
  const g = new G(); w.add(g);
  // 선반버섯 발코니
  const shelf = sculpt([ball([0.05, 3.62, 1.35], [2.5, 0.18, 1.2], '#d9995a'), ball([0.05, 3.48, 1.05], [1.8, 0.27, 0.82], '#f0d3a2')], { cell: 0.05, k: 0.12, disp: (x, y, z) => sin(Math.hypot(x, z - 0.7) * 22) * 0.012, paint: (c, x, y, z, a, ny) => { const r = Math.hypot((x - 0.05) / 2.5, (z - 1.35) / 1.2); if (ny > 0.2) c.lerp(new THREE.Color(r > 0.86 ? '#f0cf98' : r > 0.62 ? '#a4562a' : '#c4813f'), 0.75); } });
  g.add(mesh(shelf, mat({ vertexColors: true, roughness: 0.65 }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.03, rim: 0.7 })));
  g.add(mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.02, 40), mat({ color: '#b9743c', roughness: 0.75 }, { bump: 'sin(length(p.xz)*60.)*.5+.5', amount: 0.012 }), [0.05, 3.795, 1.55], [0, 0, 0], [2.3, 1, 0.95]));
  // 굴 입구 나무 테
  const rim = new THREE.TorusGeometry(0.62, 0.095, 12, 48), rp = rim.attributes.position; for (let i = 0; i < rp.count; i++) { const n = 1 + (noise(rp.getX(i) * 4, rp.getY(i) * 4, 2) - 0.5) * 0.12; rp.setXYZ(i, rp.getX(i) * n * 0.95, rp.getY(i) * n * 1.18, rp.getZ(i)); } rim.computeVertexNormals(); g.add(mesh(rim, wood('#b98149'), [0.05, 4.5, 0.98]));
  const pl = new THREE.PointLight('#ff9a45', 1.6, 3.2, 1.8); pl.position.set(0.05, 4.7, 1.1); g.add(pl);
  const la = lantern(1.25); la.position.set(1.12, 5.42, 1.0); const hook = mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20, 2.6), wood('#6d4a2c'), [1.01, 5.67, 0.93], [0, 0, 0.3]); g.add(la, hook);
  // 세 마리: 나르는 다람쥐 둘(왼쪽·오른쪽 더미), 쌓는 막내 하나
  const sq = squirrel(), b2 = squirrel({ O: '#7d4526', O2: '#a3623a', tip: '#d9a066', scarf: '#e0a526', lid: '#8f5230', paw: '#4f2a16' }), b3 = squirrel({ O: '#d98a3c', O2: '#efae62', tip: '#ffe2ac', scarf: '#d9537f', lid: '#e09a4c', paw: '#a8622a' });
  const top = (x, z) => { const a = Math.hypot((x - 0.05) / 1.7, (z - 1.55) / 0.7), b = Math.hypot((x - 0.05) / 2.5, (z - 1.35) / 1.2); return a < 1 ? 3.806 : 3.63 + 0.18 * Math.sqrt(Math.max(0, 1 - b * b)); };
  g.add(sq, b2, b3); const W = w.position, k = w.scale.x, floor = (x, z) => W.y + top((x - W.x) / k, (z - W.z) / k) * k;
  // 발코니 위 자리: [x, z, 바라보는 방향]
  const spots = [[-0.45, 1.75, 0.1], [0.75, 1.75, -0.12], [-2.0, 1.6, 0.8], [0.15, 2.2, 0.05], [1.25, 2.05, 0.5], [-0.95, 2.1, -0.5]], [hx, hz] = TREES.squirrel;
  const crew = [[sq, 1.12], [b2, 1.08], [b3, 0.9]].map(([q, s], i) => new Squirrel('squirrel', q, w, { s, top: floor, spots, first: i, home: [hx, hz, 4.1], span: 13, lead: !i }));
  const nuts = []; const R = rng(3); for (const [y, n, px] of [[0, 6, -1.5], [0, 5, 1.9], [1, 4, -1.5], [1, 3, 1.9], [2, 3, -1.5], [2, 1, 1.9], [3, 1, -1.5]]) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + y, r = n === 1 ? 0 : 0.27 - y * 0.075, q = acorn(0.21); q.position.set(px + cos(a) * r, 3.87 + y * 0.125, 1.55 + sin(a) * r * 0.85); q.rotation.set(R() * 1.2 + 0.4, R() * 6, R()); nuts.push(q); g.add(q); } }
  return { anchor: V(0.05, 5.62, 1.3), cam: { t: V(0.05, 4.45, 1.2), p: V(0.45, 5.0, 9.6) }, hit: [V(0.05, 4.4, 1.3), 1.75],
    update(t, dt, s) {
      const st = s.status, on = st === 'working', n = Math.round(s.progress * nuts.length); nuts.forEach((q, i) => { const k = i < Math.max(n, 1) ? 1 : 0; q.scale.setScalar(damp(q.scale.x, k * 0.21, 9, dt)); q.visible = q.scale.x > 0.01; });
      crew.forEach((c) => c.tick(t, dt, st));
      la.rotation.z = sin(t * 1.3) * 0.07; pl.intensity = 1.6 + sin(t * 7) * 0.12;
    } };
}

function birdHome(w, ground) {
  const g = new G(), N = V(-2.35, 7.02, 0.95), R = rng(21); w.add(g); g.position.copy(N);
  const bowl = new THREE.LatheGeometry([[0, -0.32], [0.4, -0.27], [0.66, -0.06], [0.74, 0.16], [0.6, 0.18], [0.5, 0], [0.3, -0.08], [0, -0.1]].map((p) => new THREE.Vector2(...p)), 36); g.add(mesh(bowl, mat({ color: '#7a5530', roughness: 1, side: THREE.DoubleSide }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.05 })));
  const tw = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.019, 1, 5), mat({ roughness: 0.9 }, { rim: 0.8 }), 520), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < 520; i++) { const a = R() * 6.2832, v = R(), r = 0.42 + 0.32 * sin(v * 1.75) + (R() - 0.5) * 0.09, y = -0.3 + v * 0.52; o.position.set(cos(a) * r, y, sin(a) * r); o.rotation.set(0, -a, 0); o.rotateX(Math.PI / 2 + (R() - 0.5) * 0.55); o.rotateZ((R() - 0.5) * 0.5); o.scale.set(1, 0.32 + R() * 0.42, 1); o.updateMatrix(); tw.setMatrixAt(i, o.matrix); tw.setColorAt(i, c.set(['#a87a48', '#c89a5c', '#7d5631', '#e0bd7f'][i % 4])); }
  tw.castShadow = tw.receiveShadow = true; g.add(tw);
  const down = mat({ color: '#fff4e0', roughness: 1 }); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.12 + (i % 5) * 0.075; g.add(mesh(S, down, [cos(a) * r, -0.03, sin(a) * r], [R(), a, 0], [0.13, 0.05, 0.09])); }
  const chicks = [['#ffd257', '#ffe89a'], ['#ffd257', '#ffe89a']].map(([m, l], i) => { const b = bird({ main: m, light: l, belly: '#fff0c0', chick: true }); b.scale.setScalar(0.62); b.position.set(-0.3 + i * 0.3, -0.03, 0.28 - i * 0.02); b.rotation.y = 0.25 - i * 0.3; g.add(b); return b; });
  for (const [x, z] of [[-0.62, -0.32], [0.7, -0.25], [-0.85, 0.15]]) g.add(mesh(S, mat({ color: '#7cb33a' }, { rim: 1 }), [x, 0.08, z], [0.3, x, 0.4], [0.2, 0.03, 0.1]));
  const b = bird(); w.add(b);
  // 가지에 매단 등불 = 진행률
  const line = new THREE.CatmullRomCurve3([V(-1.5, 1.05, 0.1), V(-1.15, 0.1, 0.8), V(-0.5, -0.5, 1.1), V(0.5, -0.5, 1.1), V(1.15, 0.1, 0.8), V(1.5, 1.1, 0.1)]); g.add(mesh(new THREE.TubeGeometry(line, 40, 0.012, 5), mat({ color: '#6b4a2c' })));
  const las = [0.13, 0.28, 0.43, 0.57, 0.72, 0.87].map((u) => { const l = lantern(0.95), p = line.getPoint(u); l.position.set(p.x, p.y - 0.2, p.z); g.add(l); return l; });
  const me = new Bluebird('bird', b, w, { s: 1.12, lead: true, span: 9, home: [...TREES.bird, 3.6], nest: V(0.3, 0.02, -0.12).add(N).multiplyScalar(w.scale.x).add(w.position) });
  return { anchor: V(-2.35, 8.22, 1.0), cam: { t: V(-2.2, 7.15, 1.0), p: V(-1.6, 8.0, 7.4) }, hit: [V(-2.3, 7.1, 1), 1.15],
    update(t, dt, s) {
      const st = s.status, on = st === 'working'; me.tick(t, dt, st); chicks.forEach((k) => k.update(t, dt, on ? 'working' : st === 'done' && me.since > 3.2 ? 'rest' : st)); const n = s.progress * las.length;
      las.forEach((l, i) => { l.lm.emissiveIntensity = damp(l.lm.emissiveIntensity, i < Math.round(n) ? 3.4 : 0.05, 5, dt); l.lm.color.set(i < Math.round(n) ? '#ffc661' : '#8d7350'); l.rotation.z = sin(t * 1.5 + i) * 0.1; });
    } };
}

/** 문 안쪽으로 보이는 아늑한 방 그림 */
function room() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d', SOFT), rr = (a, b, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); }, el = (a, b, w, h, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(a, b, w, h, 0, 0, 7); x.fill(); };
  let g = x.createRadialGradient(330, 250, 20, 290, 260, 330); g.addColorStop(0, '#ffc46b'); g.addColorStop(0.45, '#b9692c'); g.addColorStop(1, '#3d1c0c'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  g = x.createLinearGradient(0, 360, 0, 512); g.addColorStop(0, '#8a4d22'); g.addColorStop(1, '#4a2611'); x.fillStyle = g; x.fillRect(0, 362, 512, 150); el(270, 420, 170, 30, '#b8402f'); el(270, 420, 130, 21, '#e8a24e');
  rr(272, 190, 150, 180, 16, '#7b5a48'); rr(260, 178, 174, 22, 8, '#9c6a3c'); x.fillStyle = '#2a0f07'; x.beginPath(); x.arc(347, 300, 50, Math.PI, 0); x.lineTo(397, 368); x.lineTo(297, 368); x.fill(); el(347, 348, 34, 20, '#ff6a1a'); el(340, 330, 18, 36, '#ff9d2e'); el(357, 338, 13, 25, '#ffd65c'); el(345, 345, 11, 19, '#fff3b0');
  rr(92, 210, 130, 11, 4, '#7a4520'); rr(92, 276, 130, 11, 4, '#7a4520'); ['#d84a3a', '#f0c04a', '#6fa345'].forEach((q, i) => { rr(102 + i * 40, 174, 28, 36, 8, q); rr(106 + i * 40, 168, 20, 8, 3, '#f3deb0'); }); ['#5a8fb5', '#d9803a', '#e8d2a0', '#8c5fa8', '#b8402f'].forEach((q, i) => rr(102 + i * 21, 236 - (i % 2) * 6, 17, 40 + (i % 2) * 6, 3, q));
  rr(100, 336, 104, 14, 6, '#a56a35'); rr(112, 348, 10, 50, 3, '#7a4520'); rr(182, 348, 10, 50, 3, '#7a4520'); rr(138, 312, 30, 24, 8, '#f6ead0'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function hedgehogHome(w, ground) {
  const g = new G(); w.add(g); const frame = wood('#8a5a30'), plank = wood('#b87a3e');
  // 안쪽 불빛, 돌 문틀, 둥근 문
  g.add(mesh(new THREE.CircleGeometry(0.8, 40), new THREE.MeshBasicMaterial({ map: room() }), [-0.1, 0.78, 1.56])); const pl = new THREE.PointLight('#ff9d42', 1.6, 3.4, 1.7); pl.position.set(-0.1, 0.9, 2.0); g.add(pl);
  const R = rng(9), st = mat({ vertexColors: true, roughness: 0.9 }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.04 });
  for (let i = 0; i < 15; i++) { const a = -0.45 + (i / 14) * (Math.PI + 0.9), r = 0.76, k = 0.145 + R() * 0.03; g.add(mesh(sculpt([ball([0, 0, 0], [k * 1.15, k, k * 1.1], ['#b5ab94', '#9d9684', '#c9bd9f'][i % 3])], { cell: 0.035, k: 0.02, disp: (x, y, z) => (noise(x * 9 + i * 5, y * 9, z * 9) - 0.5) * 0.09 }), st, [-0.1 + cos(a) * r, 0.78 + sin(a) * r, 1.88 - Math.abs(cos(a)) * 0.05], [0, 0, a])); }
  const hinge = new G(); hinge.position.set(-0.73, 0.76, 1.9); g.add(hinge); const door = new G(); door.position.x = 0.63; hinge.add(door);
  for (let i = -3; i <= 3; i++) { const x = i * 0.176, h = Math.sqrt(Math.max(0.02, 0.62 * 0.62 - Math.pow(Math.max(0, Math.abs(x) - 0.06), 2))) * 2; door.add(mesh(new THREE.BoxGeometry(0.168, h, 0.075, 1, 1, 1), i % 2 ? plank : wood('#c98a49'), [x, 0, 0])); }
  door.add(mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 44), frame, [0, 0, 0.02]), mesh(new THREE.BoxGeometry(1.05, 0.085, 0.03), brass, [0, 0.27, 0.05]), mesh(new THREE.BoxGeometry(1.05, 0.085, 0.03), brass, [0, -0.27, 0.05]), mesh(S, brass, [0.42, 0, 0.09], [0, 0, 0], 0.055), mesh(new THREE.CircleGeometry(0.15, 24), glowM('#ffc866', 1.6), [0, 0.06, 0.06]), mesh(new THREE.TorusGeometry(0.155, 0.028, 8, 28), frame, [0, 0.06, 0.065]));
  // 버섯 지붕
  const capG = new THREE.SphereGeometry(1, 44, 22, 0, 6.2832, 0, 1.75), cp = capG.attributes.position; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); cp.setXYZ(i, x * 1.24, y * 0.56 - (x * x + z * z) * 0.12 + noise(x * 2, y * 2, z * 2) * 0.05, z * 0.86); } capG.computeVertexNormals();
  const cap = new G(); cap.position.set(-0.1, 1.66, 1.72); cap.rotation.x = 0.14; cap.add(mesh(capG, mat({ color: '#d5382b', roughness: 0.3, clearcoat: 0.7, side: THREE.DoubleSide }, { rim: 0.7 }))); const spot = mat({ color: '#fff3dc', roughness: 0.6 });
  for (const [a, e, r] of [[1.5, 0.95, 0.15], [0.8, 0.8, 0.12], [2.3, 0.85, 0.13], [1.15, 1.35, 0.1], [1.9, 1.38, 0.11], [0.35, 1.2, 0.1], [2.85, 1.2, 0.1], [1.5, 0.35, 0.12], [0.2, 0.5, 0.11], [3, 0.55, 0.12]]) { const x = sin(e) * cos(a), y = cos(e), z = sin(e) * sin(a); cap.add(mesh(S, spot, [x * 1.245, y * 0.56 - sin(e) ** 2 * 0.12 + 0.028, z * 0.865], [Math.atan2(z, y) * 0.85, 0, -Math.atan2(x, y) * 0.75], [r, r * 0.3, r])); } g.add(cap);
  // 옆 창문
  for (const [x, y, z, ry] of [[1.12, 1.62, 1.12, 0.75], [-1.32, 1.72, 0.92, -0.9]]) { const q = new G(); q.position.set(x, y, z); q.rotation.y = ry; q.add(mesh(new THREE.CircleGeometry(0.2, 26), glowM('#ffc866', 1.9)), mesh(new THREE.TorusGeometry(0.21, 0.05, 10, 30), frame), mesh(new THREE.BoxGeometry(0.4, 0.026, 0.03), frame), mesh(new THREE.BoxGeometry(0.026, 0.4, 0.03), frame)); g.add(q); }
  // 산딸기 바구니와 덤불
  const bk = new G(), bx = 2.4, bz = 3.2; bk.position.set(bx, ground(bx, bz), bz); bk.add(mesh(new THREE.LatheGeometry([[0, 0.02], [0.27, 0.02], [0.36, 0.36], [0.33, 0.36], [0.25, 0.06], [0, 0.06]].map((p) => new THREE.Vector2(...p)), 32), mat({ color: '#c99555', roughness: 0.9, side: THREE.DoubleSide }, { bump: 'step(.5,fract(atan(p.z,p.x)*5.1+floor(p.y*22.)*.5))*.6+abs(sin(p.y*69.))*.4', amount: 0.03 })), mesh(new THREE.TorusGeometry(0.35, 0.03, 8, 32), wood('#a8743c'), [0, 0.36, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 30, Math.PI), wood('#a8743c'), [0, 0.36, 0])); g.add(bk);
  const bs = []; [9, 8, 6, 3].forEach((n, y) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + y * 0.7, r = [0.2, 0.22, 0.17, 0.08][y], q = berry(0.085); q.position.set(cos(a) * r, 0.14 + y * 0.095, sin(a) * r); q.rotation.set(R(), R() * 6, R()); bk.add(q); bs.push(q); } });
  // 산딸기 덤불
  const by = ground(-3.65, 2.75), bush = foliage([[-3.65, by + 0.42, 2.75, 0.55, 0.5, 0.45], [-3.3, by + 0.3, 2.95, 0.38, 0.34, 0.32]], 420, 0.26, ['#28602c', '#4a8a30', '#86b33c'], 31, { sway: 0.012, glow: 0.5 }); g.add(bush);
  for (let i = 0; i < 20; i++) { const a = i * 2.4, v = 0.15 + (i / 20) * 0.75, q = berry(0.075); q.position.set(-3.6 + cos(a) * 0.58 * Math.sqrt(1 - v * v * 0.8), by + 0.28 + v * 0.62, 2.8 + Math.abs(sin(a)) * 0.46); g.add(q); }
  // 두 마리: 바구니까지 나르는 고슴도치, 덤불에서 따 오는 고슴도치
  const h = hedgehog(), h2 = hedgehog({ bow: '#4f8fd6', tipC: '#fff0d0', rootC: '#8a5f3c', flower: true }); g.add(h, h2); let open = 0; SOLID.push([w.position.x - 3.5 * w.scale.x, w.position.z + 2.8 * w.scale.x, 0.75], [w.position.x + bx * w.scale.x, w.position.z + bz * w.scale.x, 0.5]);
  const spots = [[1.3, 3.25, 0.05], [-1.7, 3.2, 0.12], [1.72, 2.75, 1.0], [-2.6, 3.0, -1.2], [0.0, 3.35, 0.1]], [hx, hz] = TREES.hedgehog; // [x, z, 바라보는 방향]
  const pair = [[h, 1.15], [h2, 1.02]].map(([q, s], i) => new Hedgehog('hedgehog', q, w, { s, spots, nap: i, home: [hx, hz, 5.5], span: 16, lead: !i }));
  return { anchor: V(-0.1, 2.5, 2.0), cam: { t: V(-0.3, 1.05, 2.4), p: V(0.1, 2.0, 10.4) }, hit: [V(0.1, 0.95, 2.4), 1.6], hit2: [V(-2.3, 0.7, 2.9), 1.2],
    update(t, dt, s) {
      const st = s.status, on = st === 'working', n = Math.round(s.progress * bs.length); bs.forEach((q, i) => { q.scale.setScalar(damp(q.scale.x, i < Math.max(2, n) ? 0.085 : 0, 9, dt)); q.visible = q.scale.x > 0.01; });
      pair.forEach((c) => c.tick(t, dt, st));
      open = damp(open, st === 'idle' ? 0.12 : 1, 3, dt); hinge.rotation.y = -open * 1.75; pl.intensity = 0.7 + open * 1.1 + sin(t * 6) * 0.08;
    } };
}

function beeHome(w, ground) {
  const g = new G(), H = V(3.35, 4.95, 0.95); w.add(g); const pts = [[0, 0.82]]; for (let i = 0; i < 9; i++) { const y0 = 0.78 - i * 0.185, r = 0.78 * Math.pow(sin(Math.min(1, (i + 0.8) / 7.4) * 1.75), 0.8) * (i > 6 ? 1 - (i - 6) * 0.13 : 1); for (let j = 0; j < 7; j++) { const a = -Math.PI / 2 + (j / 6) * Math.PI; pts.push([Math.max(0.01, r + cos(a) * 0.075), y0 - sin(a) * 0.09 - 0.09]); } } pts.push([0.01, -0.92]);
  const hive = new G(); hive.position.copy(H); g.add(hive); hive.add(mesh(new THREE.LatheGeometry(pts.reverse().map((p) => new THREE.Vector2(...p)), 56), mat({ color: '#eeb040', roughness: 0.62, side: THREE.DoubleSide }, { bump: 'vn(vec3(atan(p.z,p.x)*34.,p.y*9.,1.))*.7+vn(p*30.)*.3', amount: 0.035, rim: 1, rimColor: '#ffe08a' })));
  hive.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), wood('#8a6236'), [0, 1.5, -0.05]), mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 26), wood('#8a6236'), [0, 2.12, -0.2], [0, Math.PI / 2, 0]));
  const door = new G(); door.position.set(-0.08, -0.18, 0.8); door.rotation.set(0.06, -0.08, 0); door.add(mesh(new THREE.CircleGeometry(0.21, 28), new THREE.MeshBasicMaterial({ color: '#4a2408' }), [0, 0, 0.045]), mesh(new THREE.TorusGeometry(0.215, 0.05, 10, 32), wood('#9a6430'), [0, 0, 0.05]), mesh(new THREE.BoxGeometry(0.42, 0.04, 0.2), wood('#b87a3e'), [0, -0.25, 0.12])); hive.add(door);
  const honey = new THREE.MeshPhysicalMaterial({ color: '#ffa20a', roughness: 0.08, clearcoat: 1, emissive: '#ff7a00', emissiveIntensity: 0.32 });
  hive.add(mesh(sculpt([ball([0.32, 0.53, 0.55], [0.3, 0.1, 0.14], '#fff'), limb([0.22, 0.5, 0.64], [0.23, 0.18, 0.84], 0.07, 0.075, '#fff'), limb([0.42, 0.5, 0.56], [0.5, 0.28, 0.72], 0.06, 0.065, '#fff'), limb([0.08, 0.52, 0.62], [0.05, 0.36, 0.76], 0.055, 0.06, '#fff')], { cell: 0.028, k: 0.1 }), honey));
  // 그루터기 위 꿀단지
  const jx = 3.75, jz = 2.35, y0 = ground(jx, jz), stump = sculpt([limb([0, -0.2, 0], [0, 0.72, 0], 0.62, 0.5, '#8a5c38'), ...[0.5, 1.9, 3.2, 4.4, 5.5].map((a) => limb([cos(a) * 0.35, 0.2, sin(a) * 0.35], [cos(a) * 0.95, -0.1, sin(a) * 0.95], 0.2, 0.09, '#7d5233'))], { cell: 0.05, k: 0.18, cut: [ball([0, 2.75, 0], [2.6, 2.0, 2.6])], disp: (x, y, z) => (noise(x * 7, y, z * 7) - 0.5) * 0.09, paint: (c, x, y, z, a, ny) => { if (ny > 0.8 && y > 0.6) c.set('#e6b877').lerp(new THREE.Color('#b9803f'), sin(Math.hypot(x, z) * 60) * 0.3 + 0.3); else if (noise(x * 3, y * 3, z * 3) + ny * 0.4 > 0.72) c.set('#7da036'); } });
  g.add(mesh(stump, mat({ vertexColors: true, roughness: 0.9 }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.05 }), [jx, y0, jz]));
  const jar = new G(); jar.position.set(jx, y0 + 0.76, jz); g.add(jar); const prof = [[0, 0], [0.33, 0], [0.42, 0.08], [0.44, 0.35], [0.4, 0.6], [0.29, 0.72], [0.29, 0.8], [0.32, 0.83]].map((p) => new THREE.Vector2(...p));
  const glass = mesh(new THREE.LatheGeometry(prof, 44), new THREE.MeshPhysicalMaterial({ color: '#eafcff', transparent: true, opacity: 0.24, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); glass.castShadow = false; glass.renderOrder = 3;
  const fill = mesh(new THREE.LatheGeometry([[0, 0.02], [0.32, 0.02], [0.4, 0.09], [0.415, 0.35], [0.395, 0.54], [0, 0.54]].map((p) => new THREE.Vector2(...p)), 40), honey); jar.add(glass, fill, mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 36), wood('#c49358'), [0, 0.74, 0], [Math.PI / 2, 0, 0]));
  const dip = new G(); dip.position.set(0.1, 0.55, 0); dip.rotation.z = -0.3; dip.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8), wood('#c98a49'), [0, 0.35, 0])); jar.add(dip);
  const W = (x, y, z) => V(x, y, z).multiplyScalar(w.scale.x).add(w.position), mouth = W(3.25, 4.8, 1.95), top = W(jx, y0 + 1.75, jz + 0.1), [hx, hz] = TREES.bee; let level = 0; SOLID.push([w.position.x + jx * w.scale.x, w.position.z + jz * w.scale.x, 1.0]);
  const bees = [...Array(8)].map((_, i) => { const b = bee(); g.add(b); return new Bee('bee', b, w, { i, s: i ? 1.05 + (i % 3) * 0.12 : 1.65, lead: !i, span: 8, mouth, jar: top, home: [hx - 1.2, hz + 1.6, 3.4] }); });
  return { anchor: V(3.4, 6.12, 1.2), cam: { t: V(3.6, 3.65, 1.5), p: V(4.3, 4.6, 12.0) }, hit: [V(3.4, 4.85, 1), 1.15], hit2: [V(jx, y0 + 0.9, jz), 0.9],
    update(t, dt, s) {
      const st = s.status, on = st === 'working'; hive.rotation.z = sin(t * 1.1) * 0.025; level = damp(level, 0.06 + s.progress * 0.94, 3, dt); fill.scale.y = level;
      bees.forEach((b) => b.tick(t, dt, st));
    } };
}

function flowerHome(w, ground) {
  const g = new G(), fx = -4.35, fz = 1.75, y0 = ground(fx, fz); w.add(g); g.position.set(fx, y0, fz);
  const green = mat({ color: '#5a9a34', roughness: 0.6 }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.03, rim: 0.7 }), stem = new THREE.CatmullRomCurve3([V(0.25, -0.2, -0.15), V(0.3, 1.0, -0.25), V(0.02, 2.1, -0.22), V(0, 2.75, 0.05)]); g.add(mesh(new THREE.TubeGeometry(stem, 30, 0.12, 12), green));
  const sheet = (w0, len, bend, cup, cols, seg = 14) => { const q = new THREE.PlaneGeometry(1, 1, 12, seg), p = q.attributes.position, C = new Float32Array(p.count * 3), c = new THREE.Color(), pal = cols.map((k) => new THREE.Color(k)); for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, W = w0 * Math.pow(sin(Math.PI * Math.pow(v * 0.93 + 0.035, 0.72)), 0.62), a = bend * v, r = len / bend; p.setXYZ(i, u * W, sin(a) * r + (Math.abs(u) > 0.7 ? sin(v * 19) * 0.012 : 0), (1 - cos(a)) * r + cup * u * u * W - Math.max(0, 0.12 - Math.abs(u)) * 0.13); const h = v * (pal.length - 1), k = Math.min(pal.length - 2, Math.floor(h)); c.copy(pal[k]).lerp(pal[k + 1], h - k).multiplyScalar(0.94 + 0.09 * cos(u * 24)); C.set([c.r, c.g, c.b], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.computeVertexNormals(); return q; };
  const leaf = sheet(0.42, 1.7, -1.1, 0.5, ['#3d7a26', '#5fa535', '#a5cf4e']), lm = mat({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, clearcoat: 0.25 }, { rim: 0.7 }); g.add(mesh(leaf, lm, [0.3, 0.55, -0.25], [0.5, 1.5, -0.35]), mesh(leaf, lm, [0.24, 0.95, -0.25], [0.55, -1.35, 0.35], 0.9), mesh(leaf, lm, [0.25, 0.1, -0.1], [0.9, 0.4, 0], 0.75));
  const head = new G(); head.position.set(0, 2.78, 0.08); head.rotation.set(0.72, 0.22, 0); g.add(head);
  const pm = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, sheen: 0.8, sheenRoughness: 0.4, sheenColor: '#ffd9ec', emissive: '#ff4d8d', emissiveIntensity: 0.04 }), petals = [];
  pm.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.45;\n#include <opaque_fragment>'); }; // 빛이 비쳐 드는 꽃잎
  [[9, 0.5, 1.6, 0.18, 1.72, ['#ffe6a6', '#ff8fb8', '#f2558f', '#ffc2da']], [8, 0.44, 1.32, 0.13, 1.32, ['#ffe6a6', '#ff9dc2', '#f76a9f', '#ffd3e4']], [6, 0.34, 0.98, 0.08, 0.9, ['#fff0b8', '#ffb0ce', '#fb86b2', '#ffe2ee']]].forEach(([n, w0, len, c, o, cols], r) => { const q = sheet(w0, len, -0.75, 0.42, cols); for (let i = 0; i < n; i++) { const pv = new G(), t = new G(); pv.rotation.y = (i / n) * 6.2832 + r * 0.37; t.position.z = 0.1; t.add(mesh(q, pm)); pv.add(t); head.add(pv); petals.push({ t, c, o, r, k: sin(i * 7.3) * 0.07 }); } });
  head.add(mesh(S, mat({ color: '#f7b52a', roughness: 0.8 }, { bump: 'vn(p*12.)*.6+vn(p*30.)*.4', amount: 0.08 }), [0, 0.08, 0], [0, 0, 0], [0.27, 0.17, 0.27])); const sg = new THREE.CapsuleGeometry(0.02, 0.17, 4, 8).translate(0, 0.1, 0), sm = new THREE.InstancedMesh(sg, mat({ color: '#ffd54a', emissive: '#ffa000', emissiveIntensity: 0.35 }), 80), o = new THREE.Object3D(); for (let i = 0; i < 80; i++) { const a = i * 2.4, r = Math.sqrt(i / 80) * 0.27; o.position.set(cos(a) * r, 0.17 - r * 0.3, sin(a) * r); o.rotation.set(sin(a) * r * 2.6, 0, -cos(a) * r * 2.6); o.scale.setScalar(0.75 + (i % 4) * 0.13); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); } head.add(sm);
  const pl = new THREE.PointLight('#ffd08a', 2.2, 2.6, 1.8); pl.position.set(0, 3.3, 0.7); g.add(pl);
  const pal = [['#54c8ff', '#1c6fe0', '#0e2350'], ['#ffc04d', '#ff7a1f', '#43200f'], ['#d9a4ff', '#8c4fe0', '#2a1650'], ['#fff09a', '#ffcf33', '#6a4310'], ['#8ff0cf', '#1fae93', '#0c3b38'], ['#ffb3cf', '#f0568f', '#4c1230']], bf = pal.map((c, i) => { const b = butterfly(c); w.add(b); return b; });
  const seat = [[-0.95, 3.35, 0.95], [0.95, 3.0, 1.0], [0.1, 2.35, 1.6], [-1.2, 2.2, 1.0], [1.2, 3.75, 0.0], [-0.1, 4.0, -0.15]].map(([x, y, z]) => V(fx + x, y0 + y, fz + z).multiplyScalar(w.scale.x).add(w.position)); let bloom = 0.6, look = 0;
  const flock = bf.map((b, i) => new Butterfly('butterfly', b, w, { i, s: [0.36, 0.3, 0.31, 0.25, 0.28, 0.25][i], seats: seat, span: 9, lead: !i, home: [...FLOWER, 3.0] }));
  return { anchor: V(fx, y0 + 4.75, fz), cam: { t: V(fx + 0.1, y0 + 2.75, fz + 0.4), p: V(fx + 0.9, y0 + 3.9, fz + 7) }, hit: [V(fx, y0 + 2.9, fz + 0.4), 1.4],
    update(t, dt, s) {
      const st = s.status, on = st === 'working', want = st === 'error' ? 0.32 : 0.45 + 0.55 * s.progress; bloom = damp(bloom, want, 2, dt); for (const q of petals) q.t.rotation.x = L(q.c, q.o + q.k, bloom) + sin(t * 1.2 + q.r + q.k * 40) * 0.018; look = damp(look, st === 'error' ? 0.45 : 0, 2, dt); head.rotation.x = 0.72 + look + sin(t * 0.8) * 0.03; head.rotation.z = sin(t * 0.65) * 0.04;
      flock.forEach((b) => b.tick(t, dt, st));
    } };
}

// 문제 = 비구름, 완료 = 반짝이
export function effects(w, homes) {
  const cm = mat({ color: '#8fa0b0', roughness: 1 }, { rim: 1.2, rimColor: '#ffffff' }), rm = new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.8 }), dg = new THREE.CapsuleGeometry(0.012, 0.1, 3, 6), fx = {}, o = new THREE.Object3D();
  for (const [id, h] of Object.entries(homes)) {
    const c = new G(), at = h.hit[0]; c.position.set(at.x, h.anchor.y - 0.72 * h.s, at.z + 1.15 * h.s); for (const [x, y, r] of [[0, 0, 0.3], [-0.34, -0.05, 0.21], [0.34, -0.04, 0.23], [0.13, 0.14, 0.22], [-0.16, 0.11, 0.2]]) c.add(mesh(S, cm, [x, y, 0], [0, 0, 0], [r, r * 0.8, r * 0.9])); const rain = new THREE.InstancedMesh(dg, rm, 26); rain.frustumCulled = false; c.add(rain); c.scale.setScalar(0); w.add(c);
    const n = 70, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = i * 2.4, y = 1 - (2 * i) / n, r = Math.sqrt(1 - y * y); a.set([cos(q) * r, y, sin(q) * r], i * 3); } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(a, 3)); const u = { a: { value: 9 } };
    const pt = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float a;varying float k;varying vec3 c;void main(){float s=fract(position.x*91.7+position.z*37.);float l=clamp(a/(1.2+s),0.,1.);vec3 p=position*(.5+1.5*(1.-pow(1.-l,3.)))*(.7+.6*s);p.y-=l*l*.9;k=(1.-l)*(.6+.4*sin(a*22.+s*40.));c=mix(vec3(1.,.8,.3),vec3(1.,.55,.8),step(.6,s));vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=(150.+190.*s)/-m.z;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float k;varying vec3 c;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float d=length(q);float s=max(0.,1.-d)*.5+pow(max(0.,1.-q.x*q.y*26.),3.)*pow(max(0.,1.-d),1.5);gl_FragColor=vec4(c*s*k*2.2,1.);}' })); pt.position.set(at.x, at.y + 0.3, at.z + 1); pt.scale.setScalar(h.s); pt.frustumCulled = false; w.add(pt);
    fx[id] = { burst: () => (u.a.value = 0), update(t, dt, s) { u.a.value += dt; pt.visible = u.a.value < 3; const k = damp(c.scale.x, s.status === 'error' ? h.s : 0, 6, dt); c.scale.setScalar(k); c.visible = k > 0.01; if (c.visible) { for (let i = 0; i < 26; i++) { o.position.set(sin(i * 5.1) * 0.42, -0.25 - ((t * 1.7 + i * 0.137) % 1) * 1.05, cos(i * 3.3) * 0.18); o.updateMatrix(); rain.setMatrixAt(i, o.matrix); } rain.instanceMatrix.needsUpdate = true; } } };
  }
  return fx;
}
// 집 안쪽 좌표는 그대로 두고, 통째로 s 배 키워 from → to 로 옮긴다. to[1] 이 null 이면 땅 높이에 맞춘다.
function place(make, scene, s, from, to) {
  const f = V(...from), d = V(to[0], to[1] ?? land(to[0], to[2]), to[2]), g = new G(); g.scale.setScalar(s); g.position.copy(d).addScaledVector(f, -s); scene.add(g);
  const out = (v) => v.multiplyScalar(s).add(g.position), h = make(g, (x, z) => (land(x * s + g.position.x, z * s + g.position.z) - g.position.y) / s);
  out(h.anchor); out(h.cam.t); out(h.cam.p); for (const q of [h.hit, h.hit2]) if (q) { out(q[0]); q[1] *= s; } h.s = s; h.g = g; return h;
}
const on = (id, x, y, z) => { const [a, b] = TREES[id]; return [a + x, land(a, b) + y, b + z]; }; // 나무 밑동에서 잰 자리
export const buildHomes = (w) => ({
  squirrel: place(squirrelHome, w, 1.2, [0, 3.62, 0], on('squirrel', 0, 3.4, 0.42)),
  bird: place(birdHome, w, 1.3, [-2.35, 7.02, 0.95], on('bird', 0, 6.15, 0.4)),
  hedgehog: place(hedgehogHome, w, 1.3, [0, 0, 0], on('hedgehog', 0, 0, 0)),
  bee: place(beeHome, w, 1.25, [3.35, 4.95, 0.95], on('bee', -2.1, 4.95, 1.5)),
  butterfly: place(flowerHome, w, 1.35, [-4.35, 0, 1.75], [FLOWER[0], null, FLOWER[1]]),
});
