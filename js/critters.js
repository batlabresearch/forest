// 다람쥐·고슴도치·새·꿀벌·나비. 모두 +z 가 앞. update(t, dt, status) 는 표정과 몸짓만 맡고, 이동은 homes.js 가 맡는다.
import * as THREE from 'three';
import { SOFT, sculpt, ball, limb, rng, mat, mesh, furry, fuse } from './sculpt.js';
const S = new THREE.SphereGeometry(1, 24, 18), G = THREE.Group, sin = Math.sin, lerp = THREE.MathUtils.lerp;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const group = (p = [0, 0, 0], ...kids) => { const g = new G(); g.position.set(...p); if (kids.length) g.add(...kids); return g; };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', SOFT), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// 눈: 홍채가 그려진 구슬 + 반짝임 두 점 + 깜빡이는 눈꺼풀
const eyeGeo = (() => { const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) > -0.1 ? p.getX(i) * 0.5 + 0.5 : 0, p.getY(i) * 0.5 + 0.5); return g; })();
const lidGeo = new THREE.SphereGeometry(1, 22, 12, 0, 6.2832, 0, 1.62), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
// 속눈썹 선: 눈꺼풀 끝을 따라가다 감으면 웃는 눈 모양이 됨
const lashGeo = new THREE.TorusGeometry(1.03, 0.1, 6, 26, Math.PI * 0.86).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.07).translate(0, -0.05, 0), lash = new THREE.MeshStandardMaterial({ color: '#2b1509', roughness: 0.6 });
const eyeMats = {};
const eyeMat = (iris) => (eyeMats[iris] ??= new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, map: canvas(256, 256, (x) => {
  x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 256, 256); const a = (r, c) => { x.beginPath(); x.arc(128, 128, r, 0, 7); x.fillStyle = c; x.fill(); };
  a(106, '#1c0f08'); const g = x.createRadialGradient(128, 170, 8, 128, 128, 100); g.addColorStop(0, iris); g.addColorStop(0.55, iris); g.addColorStop(1, '#2a1408'); a(99, g); a(62, '#0b0605');
}) }));
function eyes(x, y, z, r, lidColor, { iris = '#a5622a', yaw = 0.32 } = {}) {
  const g = new G(), lids = [], hi = [], es = [], balls = [], lm = mat({ color: lidColor, roughness: 0.85 });
  for (const s of [-1, 1]) {
    const e = group([x * s, y, z]); e.rotation.y = s * yaw; const b = mesh(eyeGeo, eyeMat(iris), [0, 0, 0], [0, 0, 0], r); b.castShadow = false;
    const h1 = mesh(S, white, [-r * 0.3, r * 0.4, r * 0.84], [0, 0, 0], r * 0.2), h2 = mesh(S, white, [r * 0.32, -r * 0.3, r * 0.88], [0, 0, 0], r * 0.09); h1.castShadow = h2.castShadow = false;
    const lid = mesh(lidGeo, lm, [0, 0, 0], [0, 0, 0], r * 1.08); lid.add(mesh(lashGeo, lash)); lids.push(lid); hi.push(h1, h2); es.push(e); const shut = mesh(S, lm, [0, 0, 0], [0, 0, 0], r * 1.05); balls.push([b, shut]); e.add(b, h1, h2, lid, shut); g.add(e);
  }
  g.roll = 0.32; // 눈꼬리를 바깥으로 내린다. 0 이면 속눈썹이 안으로 기울어 화난 얼굴로 읽힌다
  let next = 1 + Math.random() * 3, open = 1;
  g.update = (t, dt, want = 1) => { if (t > next + 0.14) next = t + 1.6 + Math.random() * 3.4; open = damp(open, t > next ? 0 : want, 26, dt); for (const l of lids) l.rotation.x = lerp(0.4, -1.2, open); for (const h of hi) h.visible = open > 0.45; es.forEach((e, i) => { e.scale.z = lerp(0.88, 1, open); e.rotation.z = (i ? -1 : 1) * g.roll; }); for (const [b, c] of balls) { b.visible = open > 0.1; c.visible = !b.visible; } };
  return g;
}
const smile = (w, y, z, col = '#5a2a1c') => mesh(new THREE.TorusGeometry(w, w * 0.13, 6, 16, Math.PI * 0.8), mat({ color: col }), [0, y, z], [-0.25, 0, Math.PI * 1.1]);
/** 표정: 입 모양 셋(웃음, 처진 입, 벌린 입)과 눈썹, 눈물, 발그레한 볼. root.face 에 happy | sad | scared | surprised 를 넣으면 바뀐다 */
const FEEL = { happy: { roll: 0.46, open: 0.86, mouth: 'open', size: 1, brow: 0.02, tilt: 0 }, sad: { roll: 0.62, open: 0.66, mouth: 'sad', size: 1, brow: 0.01, tilt: 0.5 }, scared: { roll: 0.5, open: 1, mouth: 'sad', size: 0.85, brow: 0.03, tilt: 0.42, wide: 1.1 }, surprised: { roll: 0.34, open: 1, mouth: 'round', size: 1, brow: 0.075, tilt: 0.06, wide: 1.16 } };
const grinG = new THREE.SphereGeometry(1, 24, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2); // 위가 평평한 웃는 입
const maw = mat({ color: '#7a2018', roughness: 0.5, side: THREE.DoubleSide }), tongue = mat({ color: '#f58a86', roughness: 0.5 }), dropM = new THREE.MeshPhysicalMaterial({ color: '#9fdcff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9, emissive: '#3aa0e0', emissiveIntensity: 0.25 }), blush = new THREE.MeshBasicMaterial({ color: '#ff7f73', transparent: true, opacity: 0.5, depthWrite: false });
function feelings(head, ey, was, { x, y, z, r, my, mz, w, brow, yaw = 0.32 }) {
  const dark = was.material, own = (o) => { o.userData.anchor = true; o.visible = false; o.castShadow = false; head.add(o); return o; }; was.userData.anchor = true;
  const sad = own(mesh(new THREE.TorusGeometry(w * 1.1, w * 0.2, 6, 16, Math.PI * 0.8), dark, [0, my - w * 1.15, mz + w * 0.62], [-0.1, 0, Math.PI * 0.1]));
  const open = own(group([0, my - w * 0.1, mz + w * 0.3], mesh(grinG, maw, [0, 0, 0], [0.1, 0, 0], [w * 1.55, w * 1.5, w * 0.6]), mesh(S, tongue, [0, -w * 0.88, w * 0.18], [0.2, 0, 0], [w * 0.82, w * 0.46, w * 0.42]))), round = own(mesh(S, maw, [0, my - w * 0.75, mz + w * 0.35], [0, 0, 0], [w * 0.75, w * 1.02, w * 0.6]));
  const bm = mat({ color: brow, roughness: 0.8 }), brows = [-1, 1].map((s) => own(mesh(new THREE.CapsuleGeometry(r * 0.15, r * 0.95, 4, 8).rotateZ(Math.PI / 2), bm, [x * s + Math.sin(yaw * s) * r * 0.9, y + r * 1.32, z + r * 0.86], [0, yaw * s, 0]))), cheeks = [-1, 1].map((s) => own(mesh(S, blush, [x * s * 1.42, y - r * 1.25, z + r * 0.62], [0, yaw * s * 1.6, 0], [r * 0.52, r * 0.34, r * 0.16]))), tears = [-1, 1].map((s) => own(mesh(S, dropM, [x * s * 1.12, y, z + r * 1.02], [0, 0, 0], r * 0.2)));
  let up = 0, tilt = 0, wide = 1, roll = 0.32; const kids = ey.children;
  /** 표정을 그리고, 눈을 얼마나 뜰지 돌려준다 */
  return (t, dt, face, st) => {
    const f = FEEL[face]; was.visible = !f; sad.visible = f?.mouth === 'sad'; open.visible = f?.mouth === 'open'; round.visible = f?.mouth === 'round'; sad.scale.setScalar(f?.size ?? 1); open.scale.y = 0.85 + 0.15 * sin(t * 7);
    up = damp(up, f?.brow ?? 0, 10, dt); tilt = damp(tilt, f?.tilt ?? 0, 10, dt); wide = damp(wide, f?.wide ?? 1, 12, dt); ey.roll = roll = damp(roll, f?.roll ?? 0.32, 10, dt);
    brows.forEach((b, i) => { b.visible = !!f && face !== 'happy'; b.position.y = y + r * 1.32 + up; b.rotation.z = (i ? -1 : 1) * tilt; }); cheeks.forEach((c) => (c.visible = face === 'happy')); for (const e of kids) { e.scale.x = e.scale.y = wide; }
    tears.forEach((d, i) => { const k = (t * 0.55 + i * 0.47) % 1; d.visible = face === 'sad' && k < 0.86; d.position.y = y - r * (0.75 + 1.9 * k * k); d.scale.setScalar(r * 0.23 * Math.min(1, k * 6)); d.scale.y *= 1.25; });
    return f ? f.open : OPEN[st];
  };
}
const OPEN = { rest: 1, idle: 0, working: 1, need: 1, done: 0.9, error: 0.55 };

// 새처럼 톡톡 끊어지는 고갯짓: 잠깐 멈췄다가 빠르게 다른 곳을 봄 (-1~1)
const dart = (t, s) => { const k = Math.floor(t), h = (n) => { const x = sin(n * 127.1 + s * 311.7) * 43758.5; return (x - Math.floor(x)) * 2 - 1; }; return lerp(h(k - 1), h(k), THREE.MathUtils.smoothstep((t - k) * 5, 0, 1)); };
const ss = THREE.MathUtils.smoothstep, cos = Math.cos;

/** 말 없이 하는 몸짓: root.shake 고개 젓기, root.nod 끄덕이기, root.scare 떨기, root.jump 깜짝 뛰어오르기(한 번) */
function gestures(root, head, body, t, dt, id) {
  const q = (root.ges ??= { s: 0, n: 0, j: 9, c: 0 }); q.s = damp(q.s, root.shake ? 1 : 0, 9, dt); q.n = damp(q.n, root.nod ? 1 : 0, 9, dt); q.c = damp(q.c, root.scare ? 1 : 0, 8, dt); if (root.jump) { root.jump = 0; q.j = 0; } q.j += dt;
  head.rotation.y = head.rotation.y * (1 - q.s) + sin(t * 9.5) * 0.36 * q.s; head.rotation.x += Math.max(0, sin(t * 8)) * 0.3 * q.n + 0.08 * q.c; body.rotation.y = sin(t * 34 + id) * 0.02 * q.c; if (q.j < 0.5) body.position.y += Math.sin(q.j / 0.5 * Math.PI) * 0.3;
}
/** 네 발 짐승의 뼈대. g: 0 = 앉거나 선 자세, 1 = 네 발. ph: 걸은 거리(보폭 단위).
 *  발은 땅에 닿은 동안 제자리에 머물고(몸이 나아간 만큼 뒤로), 뜬 동안 앞으로 옮겨 감. 앞다리는 어깨·팔꿈치 두 관절로 발을 따라감. */
function rig({ body, torso, head, tail, arms, legs, hip, pitch, neck, sh, L1, L2, rump, back, gait }) {
  const { S: stride, D, lift, off } = gait, z0 = sh[1] * sin(pitch) + sh[2] * cos(pitch);
  const step = (p, span, lift) => { p -= Math.floor(p); if (p < D) return [span * (0.5 - p / D), 0, 0.6 * ss(p / D, 0.6, 1)]; const k = (p - D) / (1 - D); return [span * (ss(k, 0, 1) - 0.5), lift * sin(Math.PI * k), 0.6 * (1 - ss(k, 0, 0.7))]; };
  return (g, ph, up, k = 1, m = 1, low = 0) => { // k: 빠를수록 넓어지는 보폭, m: 0 이면 네 발을 가지런히 디디고 섬, low: 1 이면 배를 깔고 엎드림
    const f = off.map((o) => step(ph + o, stride * D * k, lift * (0.6 + 0.4 * k)).map((v) => v * m)), rs = (f[0][1] + f[1][1]) * 0.36, rh = (f[2][1] + f[3][1]) * 0.36, P = lerp(up.lean || 0, pitch + low * 0.3 - (rs - rh) / sh[1], g), hy = lerp(hip[0], hip[1] + rh - low * 0.05, g), c = cos(P), s = sin(P);
    torso.position.set(0, hy, 0); torso.rotation.x = P; body.position.z = -back * g; body.rotation.z = g * m * gait.roll * sin(ph * 6.2832);
    head.position.set(0, hy + neck[0] * c - neck[1] * s, neck[0] * s + neck[1] * c);
    if (tail) tail.position.set(0, hy + rump[0] * c - rump[1] * s, rump[0] * s + rump[1] * c);
    arms.forEach((a, i) => {
      const y = hy + sh[1] * c - sh[2] * s, z = sh[1] * s + sh[2] * c, dy = 0.05 + f[i][1] - y, dz = z0 + 0.03 + f[i][0] + low * 0.16 - z, d = Math.min(Math.hypot(dy, dz), (L1 + L2) * 0.995), th = Math.atan2(-dz, -dy);
      const A = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), B = Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
      a.rotation.set(lerp(up.U[i], th + A - P, g), 0, lerp(up.Z[i], low * (i ? 0.55 : -0.55), g)); a.fore.rotation.x = lerp(up.F[i], B - Math.PI, g);
    });
    legs.forEach(({ thigh, foot, x }, i) => {
      const [fz, fy, r] = f[i + 2], y = lerp(0.055, 0.055 + fy + sin(r) * 0.16, g), z = lerp(0.08, -0.04 + fz - low * 0.14, g), l = Math.hypot(hy - y, z);
      thigh.position.set(x, hy, 0); thigh.rotation.x = Math.atan2(-z, hy - y) + 0.4; thigh.scale.y = THREE.MathUtils.clamp(l / 0.2, 0.9, 1.4); foot.position.set(x * (1 + low * g * 0.45), y, z); foot.rotation.set(r * g, low * g * Math.sign(x) * 0.6, 0);
    });
  };
}
const limbs = (x, y, z, L1, L2, r, c1, c2, paw) => [-1, 1].map((s) => {
  const fore = group([0, -L1, 0], furry(sculpt([limb([0, 0, 0], [-0.012 * s, -L2 + 0.03, 0], r * 0.85, r * 0.66, c2), ball([-0.014 * s, -L2 + 0.012, 0.028], [r * 0.72, r * 0.6, r * 1.0], paw, 0.2)], { cell: 0.024, k: 0.04 }), 0.026, 58, 8));
  const a = group([x * s, y, z], furry(sculpt([ball([0, -0.01, 0], [r * 1.25, r * 1.5, r * 1.3], c1), limb([0, 0, 0], [0, -L1, 0], r, r * 0.85, c1)], { cell: 0.026, k: 0.05 }), 0.032, 58, 8), fore); a.fore = fore; return a;
});
const hind = (x, r, c, paw) => [-1, 1].map((s) => ({ x: x * s, thigh: group([x * s, 0, 0], furry(sculpt([ball([0, -0.05, 0], r, c), limb([0, -0.08, 0], [0, -0.17, -0.02], r[0] * 0.65, r[0] * 0.45, c)], { cell: 0.028, k: 0.06 }), 0.04, 52, 10)), foot: group([x * s, 0.055, 0], furry(sculpt([limb([0, 0, -0.02], [0.02 * s, -0.004, 0.2], 0.056, 0.05, paw, 0.3), ball([0.022 * s, -0.004, 0.22], [0.062, 0.046, 0.06], paw, 0.3)], { cell: 0.025, k: 0.04 }), 0.02, 58, 6)) }));

// ── 소품
const capM = mat({ color: '#6b4222', roughness: 0.85 }), nutM = mat({ color: '#c47a2c', roughness: 0.32, clearcoat: 0.6 });
const nutG = new THREE.LatheGeometry([[0, -0.62], [0.06, -0.55], [0.26, -0.36], [0.36, -0.05], [0.36, 0.14], [0, 0.2]].map((p) => new THREE.Vector2(...p)), 18), nutC = new THREE.SphereGeometry(0.41, 18, 10, 0, 6.3, 0, 1.6);
const shiny = mat({ vertexColors: true, roughness: 0.38 }, { rim: 0.6 }); let nutOne, berryOne;
export function acorn(s = 0.2) { if (nutOne) return mesh(nutOne, shiny, [0, 0, 0], [0, 0, 0], s); const g = new G(); g.add(mesh(nutG, nutM), mesh(nutC, capM, [0, 0.08, 0], [0, 0, 0], [1, 0.72, 1]), mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.2, 6), capM, [0, 0.44, 0], [0, 0, 0.2])); nutOne = fuse(g, shiny).geometry; return acorn(s); }
const berryM = mat({ color: '#e0223a', roughness: 0.28, clearcoat: 0.8 }), berryL = mat({ color: '#4f9a33' });
export function berry(s = 0.1) { if (berryOne) return mesh(berryOne, shiny, [0, 0, 0], [0, 0, 0], s); const g = new G(); g.add(mesh(S, berryM, [0, 0, 0], [0, 0, 0], [0.92, 1, 0.92])); for (let i = 0; i < 5; i++) { const a = i * 1.257; g.add(mesh(S, berryL, [sin(a) * 0.35, 0.92, Math.cos(a) * 0.35], [0, a, 0], [0.16, 0.06, 0.42])); } berryOne = fuse(g, shiny).geometry; return berry(s); }

// ── 다람쥐
export function squirrel({ O = '#c8591c', O2 = '#e07c2e', tip = '#f0a04a', scarf = '#4e9a4a', lid = '#d06a26', paw = '#8f3f16' } = {}) {
  const C = '#ffe9c9', root = new G();
  // 몸통은 엉덩이를 축으로 앞으로 숙여 네 발 자세가 됨
  const body = new G(), torso = group([0, 0.24, 0], furry(sculpt([ball([0, 0.17, 0], [0.225, 0.33, 0.21], O), ball([0, -0.02, -0.03], [0.225, 0.19, 0.2], O), ball([0, 0.15, 0.11], [0.165, 0.27, 0.145], C, 1.1, 1.3), ball([0, 0.44, 0.02], [0.17, 0.14, 0.16], O)], { cell: 0.029, k: 0.09 }), 0.05, 52));
  const head = group([0, 0.8, 0.04]);
  head.add(furry(sculpt([ball([0, 0.2, 0], [0.3, 0.265, 0.255], O), ball([-0.15, 0.1, 0.13], [0.15, 0.13, 0.13], C), ball([0.15, 0.1, 0.13], [0.15, 0.13, 0.13], C), ball([0, 0.115, 0.23], [0.1, 0.078, 0.1], C, 0.3), ball([0, 0.31, 0.12], [0.07, 0.17, 0.12], O2),
    limb([-0.17, 0.38, -0.02], [-0.25, 0.6, -0.06], 0.085, 0.028, O, 1.3), limb([0.17, 0.38, -0.02], [0.25, 0.6, -0.06], 0.085, 0.028, O, 1.3)], { cell: 0.026, k: 0.07 }), 0.042, 58));
  const nose = mesh(S, mat({ color: '#5b2a22', roughness: 0.2, clearcoat: 1 }), [0, 0.155, 0.335], [0, 0, 0], [0.042, 0.031, 0.028]); const ey = eyes(0.128, 0.225, 0.195, 0.096, lid);
  const pink = mat({ color: '#f0a08a' }); const grin = smile(0.05, 0.1, 0.325), tooth = mesh(new THREE.BoxGeometry(0.036, 0.036, 0.012), white, [0, 0.066, 0.322]); tooth.userData.anchor = true; head.add(nose, ey, grin, tooth); const feel = feelings(head, ey, grin, { x: 0.128, y: 0.225, z: 0.195, r: 0.096, my: 0.1, mz: 0.325, w: 0.05, brow: paw });
  for (const s of [-1, 1]) head.add(mesh(S, pink, [0.205 * s, 0.47, 0.018], [0, 0.2 * s, -0.33 * s], [0.036, 0.095, 0.02]));
  // 연두 목도리
  const sc = mat({ color: scarf, roughness: 0.9, sheen: 1, sheenColor: '#fff0c0' });
  torso.add(mesh(new THREE.TorusGeometry(0.18, 0.055, 12, 30), sc, [0, 0.495, 0.03], [1.45, 0, 0]), mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 12), sc, [0.13, 0.36, 0.22], [-0.25, 0, 0.3], [1, 1, 0.45]));
  const tail = group([0, 0.14, -0.17], furry(sculpt([[0, 0, -0.02, 0.09], [0, 0.07, -0.22, 0.14], [0, 0.27, -0.36, 0.19], [0, 0.52, -0.41, 0.215], [0, 0.77, -0.38, 0.22], [0, 0.98, -0.28, 0.2], [0, 1.08, -0.12, 0.15], [0, 1.02, 0.0, 0.09]].map(([x, y, z, r], i) => ball([x, y, z], r, i > 4 ? tip : O)), { cell: 0.044, k: 0.13 }), 0.13, 34, 20));
  const L1 = 0.2, L2 = 0.22, sh = [0.17, 0.37, 0.05], arms = limbs(...sh, L1, L2, 0.066, O, O2, paw), legs = hind(0.165, [0.115, 0.165, 0.17], O2, O2); torso.add(...arms);
  const hold = group([0, 0.55, 0.37], acorn(0.2)); hold.userData.anchor = true; body.add(torso, head, tail, hold); for (const l of legs) body.add(l.thigh, l.foot); root.add(body);
  // 다람쥐는 앞발과 뒷발을 번갈아 모아 디디며 총총 뜀
  const pose = rig({ body, torso, head, tail, arms, legs, hip: [0.24, 0.31], pitch: 1.22, neck: [0.56, 0.04], sh, L1, L2, rump: [-0.1, -0.17], back: 0.26, gait: { S: 0.5, D: 0.52, lift: 0.13, roll: 0.02, off: [0, 0.1, 0.5, 0.56] } });
  root.stride = 0.5; root.off = [0, 0.1, 0.5, 0.56]; const id = Math.random() * 99, U = [-0.6, -0.6], F = [-1.1, -1.1], Z = [0.22, -0.22], hand = new THREE.Vector3(), mouth = new THREE.Vector3(); let h = 0, wave = 0, joy = 0, nap = 0;
  root.update = (t, dt, st, { g = 0, ph = 0, k = 1, m = 1, dip = 0 } = {}) => {
    const sad = st === 'error', c = ph * 6.2832, u = 1 - g; ey.update(t, dt, feel(t, dt, root.face, st)); tooth.visible = !root.face; hold.visible = (st === 'working' || st === 'rest') && !!root.carry;
    wave = damp(wave, st === 'need' ? u : 0, 8, dt); joy = damp(joy, st === 'done' ? u : 0, 7, dt); nap = damp(nap, st === 'idle' ? 1 : 0, 3, dt); h = damp(h, st === 'idle' ? 0.32 : sad ? 0.4 : 0, 4, dt);
    const nib = hold.visible ? sin(t * 17) * 0.07 * (sin(t * 1.9 + id) > -0.2 ? 1 : 0) : 0; // 도토리를 쥐고 오물오물
    U[0] = lerp(-0.6 + nib, -2.5, joy); U[1] = lerp(lerp(-0.6 + nib, -2.6, wave), -2.5, joy); F[0] = lerp(-1.1 - nib, -0.35, joy); F[1] = lerp(lerp(-1.1 - nib, -0.45, wave), -0.35, joy); Z[0] = lerp(0.22, -0.3, joy); Z[1] = lerp(lerp(-0.22, 0.3 + sin(t * 8) * 0.3, wave), 0.3, joy);
    pose(g, ph, { U, F, Z, lean: 0.06 + nap * 0.12 + sin(t * 2.2 + id) * 0.012 }, k, m); const gm = g * m, still = g * (1 - m) * (1 - dip); // gm: 달리는 중, still: 네 발로 멈춰 살피는 중
    body.position.y = joy * Math.abs(sin(t * 4.2 + id)) * 0.18; torso.scale.set(1 + sin(t * 2.6 + id) * 0.012, 1 + gm * 0.05 * cos(c), 1 + sin(t * 2.6 + id) * 0.016);
    const calm = (1 - nap) * u; head.rotation.set(h * u + nib * 0.5 - g * 0.05 + gm * 0.07 * sin(c + 0.8) + dip * (0.55 + 0.1 * sin(t * 11)) - still * 0.12 + dart(t * 0.7, id + 3) * 0.08 * (calm + still), dart(t * 0.9, id) * 0.42 * (calm + still) * (hold.visible ? 0.5 : 1), dart(t * 0.6, id + 7) * 0.1 * calm + sin(t * 1.1 + id) * 0.02 * u);
    // 꼬리: 앉으면 등 뒤로 세우고, 달리면 뒤로 뻗어 한 박자 늦게 출렁임
    const flick = Math.pow(Math.max(0, sin(t * 0.9 + id)), 14) * sin(t * 26) * 0.13 * (1 - nap); tail.rotation.set(lerp(sin(t * 1.3 + id) * 0.05 - (sad ? 0.5 : 0) - nap * 0.05 + flick, -0.66 + 0.15 * sin(c - 1.3) * m + 0.32 * (1 - m) + flick * 1.5, g), sin(t * 0.8 + id) * 0.06 * u, lerp(-0.36 + sin(t * 1.5 + id) * 0.09 + joy * sin(t * 7) * 0.25, 0.05 * sin(c * 0.5) * m, g));
    gestures(root, head, body, t, dt, id); hand.set(0, 0.56, 0.33); mouth.set(0, head.position.y + 0.07, head.position.z + 0.37); hold.position.lerpVectors(hand, mouth, g); hold.rotation.z = g * 1.5; hold.scale.setScalar(1 - g * 0.25);
  };
  return root;
}

// ── 고슴도치
export function hedgehog({ bow = '#d83f3f', tipC = '#f5deb0', rootC = '#5a3720', flower = false } = {}) {
  const F = '#f3d3a4', C = '#ffeccd', B = '#7a5334', root = new G(), body = new G(), head = group([0, 0.66, 0.06]), R = rng(4);
  const spines = (geo, ok, n, len) => {
    const p = geo.attributes.position, N = geo.attributes.normal, pick = []; for (let i = 0; i < p.count; i++) if (ok(p.getX(i), p.getY(i), p.getZ(i), N.getZ(i))) pick.push(i);
    const cg = new THREE.ConeGeometry(0.02, 1, 5, 3).translate(0, 0.45, 0), cp = cg.attributes.position, cc = new Float32Array(cp.count * 3), a = new THREE.Color(rootC), b = new THREE.Color(tipC), q = new THREE.Color();
    for (let i = 0; i < cp.count; i++) { q.copy(a).lerp(b, THREE.MathUtils.smoothstep(cp.getY(i), 0.3, 0.95)); cc.set([q.r, q.g, q.b], i * 3); } cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const im = new THREE.InstancedMesh(cg, mat({ vertexColors: true, roughness: 0.55 }, { rim: 1.1 }), n), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const v = pick[Math.floor(R() * pick.length)]; d.set(N.getX(v) + (R() - 0.5) * 0.4, N.getY(v) + (R() - 0.5) * 0.4 + 0.12, N.getZ(v) - 0.35 + (R() - 0.5) * 0.4).normalize(); o.position.set(p.getX(v), p.getY(v), p.getZ(v)); o.quaternion.setFromUnitVectors(up, d); o.scale.set(1, len * (0.75 + R() * 0.5), 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.castShadow = im.receiveShadow = true; return im;
  };
  const HY = 0.24, torso = group([0, HY, 0]), bg = sculpt([ball([0, 0.38 - HY, -0.05], [0.33, 0.36, 0.31], B, 0.2), ball([0, 0.35 - HY, 0.09], [0.25, 0.3, 0.22], C, 1, 1.5)], { cell: 0.031, k: 0.08 });
  torso.add(furry(bg, 0.045, 52, 14), spines(bg, (x, y, z, nz) => y > -0.17 && z < 0.1 && nz < 0.35, 950, 0.17));
  const hg = sculpt([ball([0, 0.17, -0.04], [0.3, 0.265, 0.25], B, 0.2), ball([0, 0.13, 0.09], [0.25, 0.2, 0.19], C, 1, 1.5), limb([0, 0.1, 0.2], [0, 0.125, 0.36], 0.105, 0.05, F, 0.5), ball([-0.15, 0.08, 0.15], [0.1, 0.085, 0.09], C), ball([0.15, 0.08, 0.15], [0.1, 0.085, 0.09], C)], { cell: 0.027, k: 0.07 });
  const ey = eyes(0.118, 0.19, 0.215, 0.088, F, { iris: '#7a4a26' }); head.add(furry(hg, 0.032, 60, 12), spines(hg, (x, y, z, nz) => y > 0.02 && z < 0.09 && nz < 0.5, 760, 0.17), ey,
    mesh(S, mat({ color: '#2b1a18', roughness: 0.15, clearcoat: 1 }), [0, 0.145, 0.41], [0, 0, 0], [0.05, 0.042, 0.04])); const grin = smile(0.045, 0.055, 0.3); head.add(grin); const feel = feelings(head, ey, grin, { x: 0.118, y: 0.19, z: 0.215, r: 0.088, my: 0.062, mz: 0.305, w: 0.047, brow: '#7a5334' });
  const em = mat({ color: '#e9b98c' }), pk = mat({ color: '#f49a8a' }); for (const s of [-1, 1]) head.add(mesh(S, em, [0.23 * s, 0.31, 0.08], [0, 0.4 * s, 0], [0.085, 0.09, 0.04]), mesh(S, pk, [0.235 * s, 0.305, 0.107], [0, 0.4 * s, 0], [0.052, 0.058, 0.025]), mesh(S, pk, [0.2 * s, 0.085, 0.215], [0, 0.7 * s, 0], [0.045, 0.03, 0.02]));
  if (flower) { const fl = group([0.17, 0.4, 0.12]), pm = mat({ color: '#ff8fb8', emissive: '#ff8fb8', emissiveIntensity: 0.15 }); fl.rotation.set(0.7, 0.35, -0.35); for (let i = 0; i < 6; i++) { const a = i * 1.047; fl.add(mesh(S, pm, [Math.cos(a) * 0.062, 0, sin(a) * 0.062], [0, -a, 0], [0.05, 0.014, 0.033])); } fl.add(mesh(S, mat({ color: '#ffd23e' }), [0, 0.012, 0], [0, 0, 0], [0.034, 0.024, 0.034])); head.add(fl); }
  const rd = mat({ color: bow, roughness: 0.85, sheen: 1, sheenColor: '#ffc0a0' }); const tie = group([0, 0, 0], mesh(new THREE.TorusGeometry(0.225, 0.045, 12, 30), rd, [0, -0.01, -0.01], [1.4, 0, 0]), mesh(S, rd, [-0.085, -0.05, 0.27], [0, -0.2, 0.35], [0.085, 0.055, 0.04]), mesh(S, rd, [0.085, -0.05, 0.27], [0, 0.2, -0.35], [0.085, 0.055, 0.04]), mesh(S, rd, [0, -0.05, 0.29], [0, 0, 0], 0.035)); body.add(tie);
  const L1 = 0.17, L2 = 0.2, sh = [0.2, 0.27, 0.07], arms = limbs(...sh, L1, L2, 0.062, F, F, '#e9b98c'), legs = hind(0.15, [0.1, 0.13, 0.13], F, F); torso.add(...arms);
  const hold = group([0, 0.5, 0.36], berry(0.1)); hold.userData.anchor = true; body.add(torso, head, hold); for (const l of legs) body.add(l.thigh, l.foot); root.add(body);
  // 고슴도치는 대각선 발을 함께 내디디며 뒤뚱뒤뚱 걸음
  const pose = rig({ body, torso, head, arms, legs, hip: [HY, 0.29], pitch: 1.2, neck: [0.42, 0.06], sh, L1, L2, back: 0.2, gait: { S: 0.36, D: 0.6, lift: 0.075, roll: 0.07, off: [0, 0.5, 0.55, 0.05] } });
  root.stride = 0.36; root.off = [0, 0.5, 0.55, 0.05]; const id = Math.random() * 99, U = [0, 0], F1 = [0, 0], Z = [0, 0], a = new THREE.Vector3(), b = new THREE.Vector3(); let h = 0, w = 0, joy = 0, nap = 0, low = 0, roll = 0, curl = 0;
  root.update = (t, dt, st, { g = 0, ph = 0, k = 1, m = 1, dip = 0, lie = '' } = {}) => {
    curl = damp(curl, root.curl || 0, 5, dt); low = damp(low, lie === 'prone' ? 1 : 0, 5, dt); roll = damp(roll, lie === 'supine' ? 1 : 0, 4.5, dt); // 엎드리기, 발라당 눕기
    const c = ph * 6.2832, u = 1 - g; const want = feel(t, dt, curl > 0.4 ? '' : root.face, st); ey.update(t, dt, lie === 'supine' || curl > 0.6 ? 0 : lie ? Math.min(want, 0.92) : want); hold.visible = (st === 'working' || st === 'rest') && !!root.carry; h = damp(h, st === 'idle' ? 0.35 : st === 'error' ? 0.45 : 0, 4, dt);
    w = damp(w, st === 'need' ? u : 0, 8, dt); joy = damp(joy, st === 'done' && !lie ? u : 0, 7, dt); nap = damp(nap, st === 'idle' ? 1 : 0, 3, dt);
    U[0] = lerp(-0.55, -2.4, joy); U[1] = lerp(lerp(-0.55, -2.5, w), -2.4, joy); F1[0] = lerp(-1.0, -0.3, joy); F1[1] = lerp(lerp(-1.0, -0.4, w), -0.3, joy); Z[0] = lerp(0.12, -0.35, joy); Z[1] = lerp(lerp(-0.12, 0.35 + sin(t * 8) * 0.3, w), 0.35, joy);
    for (const i of [0, 1]) { const s = i ? 1 : -1; U[i] = lerp(U[i], -1.15 + sin(t * 1.1 + id + i * 2) * 0.1, roll); F1[i] = lerp(F1[i], -1.25, roll); Z[i] = lerp(Z[i], s * 0.28, roll); } // 누우면 앞발을 가슴 위에 모음
    for (const i of [0, 1]) { const s = i ? 1 : -1; U[i] = lerp(U[i], -1.5, curl); F1[i] = lerp(F1[i], -1.75, curl); Z[i] = lerp(Z[i], s * 0.5, curl); }
    pose(g, ph, { U, F: F1, Z, lean: (nap * 0.1 + sin(t * 1.9 + id) * 0.012) * (1 - roll) }, k, m, low); const gm = g * m, still = g * (1 - m) * (1 - dip); body.position.y = joy * Math.abs(sin(t * 4.6 + id)) * 0.14; { const q = 1 + sin(t * 2.1 + id) * (0.012 + 0.012 * Math.max(low, roll)), f = low * g; torso.scale.set(q * (1 + f * 0.1), q, q * (1 - f * 0.12)); }
    { const th = -1.42 * roll + sin(t * 0.9 + id) * 0.03 * roll; body.rotation.x = th; if (roll > 0.001) { body.position.y += lerp(0.38, 0.45, roll) - (0.38 * cos(th) + 0.05 * sin(th)); body.position.z += -(0.38 * sin(th) - 0.05 * cos(th)) - 0.05; body.rotation.z += sin(t * 0.7 + id) * 0.07 * roll; } } // 등을 굴려 눕고, 누운 채 살짝 뒤척임
    legs.forEach(({ foot, thigh }, i) => { const kick = Math.max(0, sin(t * 1.4 + id + i * 2.6)) ** 6 * 0.3 * roll; foot.rotation.x += -0.35 * roll - kick; thigh.rotation.x -= kick * 0.4; });
    // 킁킁: 코끝을 잘게 들썩이며 냄새를 맡음
    const calm = 1 - nap, sniff = Math.max(0, sin(t * 1.3 + id)) * sin(t * 15) * 0.035 * calm; head.rotation.set(h * u + sniff + g * 0.12 + gm * 0.05 * sin(c * 2) + dip * (0.34 + 0.07 * sin(t * 12)), dart(t * 0.6, id) * 0.32 * calm * (u + still) + gm * 0.1 * sin(c) + dip * sin(t * 2.3 + id) * 0.18, dart(t * 0.5, id + 5) * 0.07 * calm * u - gm * 0.05 * sin(c));
    head.rotation.x += roll * 0.38 + low * g * 0.02; head.rotation.y *= 1 - 0.6 * roll; head.position.y -= low * g * 0.045; // 누우면 턱을 당기고, 엎드리면 턱을 땅에 굄
    gestures(root, head, body, t, dt, id); if (curl > 0.001) { const q = sin(t * 38 + id) * 0.012 * curl; head.rotation.x = lerp(head.rotation.x, 1.28, curl); head.rotation.y *= 1 - curl; head.position.y -= 0.2 * curl; head.position.z += 0.05 * curl; body.scale.set(1 + 0.08 * curl, 1 - 0.1 * curl, 1 + 0.08 * curl); body.position.x = q; } else { body.scale.setScalar(1); body.position.x = 0; } // 몸을 웅크려 얼굴을 숨기고 바들바들 떪
    tie.position.copy(head.position); tie.rotation.x = g * 0.25;
    a.set(0, 0.5, 0.36); b.set(0, 0.74, 0.02); hold.position.lerpVectors(a, b, g); hold.position.y += sin(g * Math.PI) * 0.25; // 걸을 땐 등 가시에 얹고 감
  };
  return root;
}

// ── 새
const featherM = mat({ vertexColors: true, roughness: 0.6 }, { rim: 0.7 });
export function bird(o = {}) {
  const { main = '#2f86d6', light = '#7cc4f2', belly = '#ffb877', chick = false } = o, root = new G(), body = new G(), head = group([0, 0.52, 0.12]);
  body.add(furry(sculpt([ball([0, 0.28, -0.02], [0.245, 0.24, 0.31], main), ball([0, 0.24, 0.1], [0.21, 0.2, 0.23], belly, 1, 1.3), limb([0, 0.3, -0.2], [0, 0.34, -0.45], 0.13, 0.05, main)], { cell: 0.029, k: 0.09 }), 0.03, 50, 12));
  head.add(furry(sculpt([ball([0, 0.09, 0], [0.235, 0.22, 0.215], main), ball([-0.1, 0.03, 0.1], [0.12, 0.11, 0.11], '#fff1dc'), ball([0.1, 0.03, 0.1], [0.12, 0.11, 0.11], '#fff1dc')], { cell: 0.026, k: 0.07 }), 0.026, 56, 12));
  const ey = eyes(0.112, 0.115, 0.15, 0.07, light, { iris: '#7a431c', yaw: 0.45 }), bm = mat({ color: '#ffa726', roughness: 0.35, clearcoat: 0.6 }); head.add(ey);
  const bill = group([0, 0.055, 0.2], mesh(new THREE.ConeGeometry(0.055, 0.15, 12), bm, [0, 0.012, 0.055], [1.5, 0, 0], [1.1, 1, 0.75])), jaw = group([0, 0.045, 0.2], mesh(new THREE.ConeGeometry(0.042, 0.11, 10), bm, [0, -0.012, 0.04], [1.6, 0, 0], [1.1, 1, 0.5])); head.add(bill, jaw);
  const fm = [main, light, '#1c5fa8'].map((c) => mat({ color: c, roughness: 0.6 }, { rim: 0.7 })), feather = (len, w, c, p, r) => mesh(S, fm[c], p, r, [w, len, 0.012]);
  for (let i = 0; i < 3; i++) head.add(mesh(S, fm[i % 2], [0, 0.31 + i * 0.012, -0.03 - i * 0.045], [-0.35 - i * 0.35, 0, 0], [0.028, 0.09, 0.016]));
  const wings = [-1, 1].map((s) => {
    const g = group([0.2 * s, 0.36, 0.05]); // 바깥쪽(±x)으로 편 날개
    for (let i = 0; i < 7; i++) { const u = i / 6; g.add(feather(0.17 + u * 0.09, 0.055, 2, [s * (0.1 + u * 0.4), -0.005, -0.16 - u * 0.02], [Math.PI / 2, 0, s * (0.15 + u * 0.75)])); }
    for (let i = 0; i < 6; i++) { const u = i / 5; g.add(feather(0.12, 0.055, 1, [s * (0.08 + u * 0.32), 0.014, -0.08], [Math.PI / 2, 0, s * (0.1 + u * 0.5)])); }
    g.add(mesh(S, fm[0], [s * 0.2, 0.015, 0.01], [0, s * 0.12, 0], [0.25, 0.038, 0.07])); const w = group([g.position.x, g.position.y, g.position.z]); g.position.set(0, 0, 0); w.add(fuse(g, featherM)); if (chick) w.scale.setScalar(0.6); body.add(w); return w;
  });
  const tail = group([0, 0.33, -0.4]); for (let i = -2; i <= 2; i++) tail.add(feather(0.2, 0.045, i % 2 ? 1 : 2, [i * 0.045, -Math.abs(i) * 0.008, -0.12], [Math.PI / 2 - 0.15, 0, -i * 0.16])); if (!chick) body.add(tail);
  for (const s of [-1, 1]) body.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6), bm, [0.08 * s, 0.03, 0.03]));
  const hold = group([0, 0.03, 0.31], mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.5, 6), capM, [0, 0, 0], [0, 0, 1.45]), mesh(S, mat({ color: '#8cc63f' }), [0.22, 0.05, 0], [0, 0, 0.6], [0.075, 0.035, 0.012])); hold.userData.anchor = true; head.add(hold); body.add(head); root.add(body);
  let fold = 1, h = 0, beat = 0, amp = 1; const ph = Math.random() * 9;
  let pk = 0; root.update = (t, dt, st, fly = 0, climb = 0, peck = 0) => {
    ey.update(t, dt, OPEN[st]); hold.visible = !!root.carry; fold = damp(fold, fly > 0.05 || st === 'done' || (st === 'need' && sin(t * 1.6) > 0) ? 0 : 1, 9, dt);
    // 몇 번 퍼덕이고 잠깐 활강. 오를 때는 쉬지 않고 퍼덕임
    const glide = fly && climb < 0.25 && sin(t * 2.1 + ph) > 0.35 ? 1 : 0; amp = damp(amp, glide ? 0.1 : 1, 7, dt); beat += dt * (fly ? 15 + climb * 4 : 13); const s0 = sin(beat), fl = (s0 + 0.25 * sin(beat * 2)) * amp; root.beat = beat; root.amp = amp;
    wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.set(lerp(-0.25 * cos(beat) * amp, 0.35, fold), s * lerp(0.12 * (1 - s0) * amp, 1.18, fold), s * lerp(fl * 0.8 + 0.18, -0.5, fold), 'YXZ'); w.position.y = 0.36; });
    h = damp(h, st === 'idle' ? 0.3 : st === 'error' ? 0.5 : 0, 4, dt); const nap = st === 'idle' ? 0 : 1, sing = st === 'working' || st === 'done' ? Math.max(0, sin(t * 6 + ph)) * (sin(t * 0.8 + ph) > -0.2 ? 1 : 0) : 0; jaw.rotation.x = root.voice > 0 ? 0.12 + 0.4 * Math.abs(sin(t * 17)) : chick || st === 'done' ? sing * 0.6 : 0; // 소리 내어 노래할 땐 부리도 함께
    head.rotation.set(h - sing * 0.1 + dart(t * 1.1, ph + 2) * 0.1 * nap * (1 - fly), dart(t * 1.3, ph) * 0.55 * nap * (1 - fly), dart(t * 0.9, ph + 4) * 0.2 * nap * (1 - fly));
    { const q = (root.ges ??= { s: 0, n: 0 }); q.s = damp(q.s, root.shake ? 1 : 0, 9, dt); q.n = damp(q.n, root.nod ? 1 : 0, 9, dt); head.rotation.y = head.rotation.y * (1 - q.s) + sin(t * 9.5) * 0.4 * q.s; head.rotation.x += Math.max(0, sin(t * 8)) * 0.3 * q.n; } const hop = Math.max(0, sin(t * 1.1 + ph)) > 0.93 && nap && !fly ? Math.abs(sin(t * 12)) * 0.05 : 0; body.position.y = fly ? -s0 * 0.045 * amp : st === 'done' ? Math.abs(sin(t * 5 + ph)) * 0.12 : hop; pk = damp(pk, peck, 24, dt); body.rotation.x = fly * THREE.MathUtils.clamp(0.12 - climb * 0.55, -0.5, 0.5) + pk * 0.85; body.scale.y = 1 + sin(t * 3.2 + ph) * 0.012; tail.rotation.x = fly * 0.12 * climb + Math.pow(Math.max(0, sin(t * 0.9 + ph)), 10) * sin(t * 20) * 0.15;
  };
  return root;
}

// ── 꿀벌
const wingM = new THREE.MeshPhysicalMaterial({ color: '#f2fbff', transparent: true, opacity: 0.5, roughness: 0.12, iridescence: 1, iridescenceIOR: 1.5, side: THREE.DoubleSide, depthWrite: false });
let beeGeo;
export function bee() {
  beeGeo ??= sculpt([ball([0, 0, -0.05], [0.15, 0.14, 0.2], '#ffc021'), ball([0, 0.03, 0.17], [0.125, 0.12, 0.11], '#ffd35c')], { cell: 0.021, k: 0.03, paint: (c, x, y, z) => { if (z < 0.05 && sin(z * 48 + 1.2) > 0.15) c.set('#3a2113'); } });
  const g = new G(), b = new G(); b.add(furry(beeGeo, 0.024, 80, 9)); const ey = eyes(0.062, 0.05, 0.245, 0.042, '#ffd35c', { iris: '#5a3518', yaw: 0.4 }); b.add(ey, smile(0.024, -0.005, 0.278));
  const k = mat({ color: '#3a2113' }); for (const s of [-1, 1]) b.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5), k, [0.04 * s, 0.18, 0.2], [0.35, 0, -0.35 * s]), mesh(S, k, [0.062 * s, 0.235, 0.22], [0, 0, 0], 0.017));
  const w = [-1, 1].map((s) => { const q = group([0.05 * s, 0.12, 0], mesh(S, wingM, [0.14 * s, 0, -0.02], [0, 0.3 * s, 0], [0.15, 0.006, 0.075]), mesh(S, wingM, [0.1 * s, -0.005, -0.12], [0, 0.8 * s, 0], [0.1, 0.006, 0.05])); q.children.forEach((c) => (c.castShadow = false)); b.add(q); return q; });
  const pail = group([0, -0.17, 0.05], mesh(S, mat({ color: '#ffb300', roughness: 0.15, clearcoat: 1, emissive: '#ff9800', emissiveIntensity: 0.35 }), [0, 0, 0], [0, 0, 0], [0.055, 0.062, 0.055])); pail.userData.anchor = true; b.add(pail); g.add(b);
  const ph = Math.random() * 9; g.update = (t, dt, st, sp = 0, bank = 0) => { ey.update(t, dt, st === 'idle' ? 0.8 : OPEN[st]); pail.visible = !!g.carry; w.forEach((q, i) => (q.rotation.z = (i ? 1 : -1) * (0.35 + sin(t * 55 + ph) * 0.6))); b.rotation.set(0.05 + Math.min(0.45, sp * 0.22) + sin(t * 3 + ph) * 0.05, 0, bank + sin(t * 3.4 + ph) * 0.06); pail.rotation.x = -b.rotation.x * 1.6; pail.rotation.z = -b.rotation.z; };
  return g;
}

// ── 나비
const wingShape = (pts) => { const s = new THREE.Shape(); s.moveTo(0, 0); for (const p of pts) s.bezierCurveTo(...p); const g = new THREE.ShapeGeometry(s, 14), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); u.setXY(i, x, y * 0.5 + 0.5); p.setZ(i, sin(x * 3) * 0.05); } g.computeVertexNormals(); return g; };
const upW = wingShape([[0.1, 0.35, 0.45, 0.95, 0.88, 0.88], [1.02, 0.8, 0.86, 0.35, 0.62, 0.08], [0.4, -0.06, 0.15, -0.03, 0, 0]]), loW = wingShape([[0.25, 0.04, 0.7, 0.1, 0.72, -0.25], [0.74, -0.55, 0.52, -0.62, 0.45, -0.88], [0.38, -0.9, 0.36, -0.7, 0.3, -0.6], [0.15, -0.5, 0.02, -0.2, 0, 0]]);
export function butterfly([a, b, edge]) {
  const map = canvas(256, 512, (x, w, h) => {
    const g = x.createRadialGradient(0, 256, 10, 0, 256, 300); g.addColorStop(0, '#fff6d8'); g.addColorStop(0.28, a); g.addColorStop(0.72, b); g.addColorStop(0.9, edge); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = edge; x.globalAlpha = 0.55; x.lineWidth = 3; for (let i = -9; i < 10; i++) { x.beginPath(); x.moveTo(0, 256); x.quadraticCurveTo(110, 256 + i * 14, 260, 256 + i * 36); x.stroke(); }
    x.globalAlpha = 0.95; x.fillStyle = '#fffbe8'; for (const [px, py, r] of [[208, 58, 8], [226, 92, 7], [222, 128, 6], [190, 40, 6], [160, 390, 7], [150, 420, 6], [170, 355, 6]]) { x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
    for (const [px, py, r] of [[165, 105, 21], [128, 350, 17]]) { x.fillStyle = edge; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.fillStyle = '#ffe07a'; x.beginPath(); x.arc(px, py, r * 0.62, 0, 7); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(px, py, r * 0.32, 0, 7); x.fill(); }
  });
  const m = new THREE.MeshPhysicalMaterial({ map, side: THREE.DoubleSide, roughness: 0.4, iridescence: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.28 }), dk = mat({ color: '#3a2a2a', roughness: 0.7 }, { rim: 1 });
  const g = new G(), w = [-1, 1].map((s) => { const q = new G(); q.add(mesh(upW, m), mesh(loW, m, [0, 0, -0.012])); q.scale.x = s; g.add(q); return q; });
  const bd = new G(); bd.add(mesh(new THREE.CapsuleGeometry(0.045, 0.42, 6, 12), dk, [0, -0.05, 0.02]), mesh(S, dk, [0, 0.26, 0.03], [0, 0, 0], 0.075), mesh(S, white, [-0.035, 0.29, 0.092], [0, 0, 0], 0.024), mesh(S, white, [0.035, 0.29, 0.092], [0, 0, 0], 0.024));
  for (const s of [-1, 1]) { const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.02 * s, 0.3, 0.03), new THREE.Vector3(0.06 * s, 0.5, 0.05), new THREE.Vector3(0.18 * s, 0.6, 0.1)); bd.add(mesh(new THREE.TubeGeometry(cv, 10, 0.007, 5), dk), mesh(S, dk, [0.18 * s, 0.6, 0.1], [0, 0, 0], 0.02)); }
  g.add(bd); const ph = Math.random() * 9; let beat = ph, amp = 1; g.update = (t, dt, st, fly = 1) => {
    // 팔랑팔랑: 서너 번 치고 잠깐 날개를 편 채 미끄러짐
    const glide = sin(t * 1.7 + ph * 3) > 0.62; amp = damp(amp, glide ? 0.12 : 1, 8, dt); beat += dt * (glide ? 5 : 15); const s0 = sin(beat), f = fly ? 0.2 + s0 * 0.95 * amp : 0.75 + sin(t * 1.1 + ph) * 0.5; w.forEach((q, i) => (q.rotation.y = damp(q.rotation.y, (i ? -1 : 1) * f, fly ? 60 : 8, dt))); g.lift = fly ? s0 * amp : 0; };
  return g;
}
