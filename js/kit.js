// 놀이들이 함께 쓰는 도구: 시간, 말, 카메라, 무대에 세우기, 손으로 고르기. 놀이를 그만두면 기다리던 일이 모두 조용히 멈춘다(life).
import * as THREE from 'three';
import { say as speak, quiet } from './voice.js';
import { sfx } from './sound.js';
import { crew, stage } from './roam.js';
import { ui, at, el, $ } from './ui.js';
import { ground } from './world.js';
import { put } from './props.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const ss = (k) => k * k * (3 - 2 * k), { clamp, lerp } = THREE.MathUtils, wrap = (e) => { e = (e + Math.PI) % (2 * Math.PI); return e < 0 ? e + Math.PI : e - Math.PI; };
let life = 0, timers = [], follow = [], asked = null; const stuff = new Set();
/** 그만둔 놀이의 다음 줄은 실행되지 않는다 */
const alive = (p) => { const my = life; return new Promise((r) => p.then((v) => my === life && r(v))); };
export const K = {
  scene: null, cam: null, r: null, t: 0, fogless: false,
  say: (t) => alive(speak(t)), sfx, V, rnd,
  /** 숲 시간으로 sec 초 동안 매 프레임 f(0~1) */
  tween(sec, f, soft = true) { return alive(new Promise((r) => timers.push({ t: 0, sec, f: f && ((k) => f(soft ? ss(k) : k)), r }))); },
  wait: (sec) => K.tween(sec),
  /** 모두 멈추고 무대를 비운다 */
  stop() { life++; timers = []; follow = []; asked = null; for (const o of stuff) K.scene.remove(o.g); stuff.clear(); ui.clear(); for (const a of crew) if (a.scripted) a.release(); },
  // ── 물건
  add(o, x, z, y = 0, yaw = 0) { put(o, x, z, y); o.g.rotation.y = yaw; K.scene.add(o.g); stuff.add(o); o.lift?.(0); return o; },
  drop(o) { K.scene.remove(o.g); stuff.delete(o); },
  open: (o, up = true) => { sfx['open-' + o.id]?.(up ? 1 : 0.7); return K.tween(0.5, (k) => o.lift(up ? k : 1 - k)); },
  /** a 에서 b 로 포물선을 그리며 옮김 */
  arc(g, b, sec = 0.6, h = 1) { const a = g.position.clone(); return K.tween(sec, (k) => { g.position.lerpVectors(a, b, k); g.position.y += h * 4 * k * (1 - k); }, false); },
  top: (o, k = 1) => V(o.g.position.x, o.g.position.y + o.top * k, o.g.position.z),
  // ── 동물
  /** 무대에 세우기. size: 원래 크기의 몇 배 */
  on(a, x, z, yaw = 0, { size = 1, sit = true } = {}) { a.scripted = true; a.act = 'rest'; a.at = -1; a.arrived = true; a.lie = ''; a.v = 0; a.leaping = false; a.q.carry = false; a.big = size; a.q.scale.setScalar(a.S * size / a.w.scale.x); a.put(x, z, 'ground', yaw); a.gw = sit ? 0 : 1; a.run(function* () {}); return a; },
  /** 나는 동물을 어느 자리에 두기 */
  hang(a, p, { size = 1, yaw = 0 } = {}) { a.scripted = true; a.act = 'rest'; a.q.carry = false; a.big = size; a.q.scale.setScalar(a.S * size / a.w.scale.x); a.p.copy(p); a.vel.set(0, 0, 0); a.flying = false; a.want = yaw; a.run(function* () {}); return a; },
  act: (a, gen) => alive(a.run(gen)),
  face(a, k) { a.q.face = k || ''; },
  head: (a, k = 1) => V(a.p.x, a.p.y + a.S * (a.big ?? 1) * k, a.p.z),
  yaw: (a, p) => Math.atan2((p.x ?? p[0]) - a.p.x, (p.z ?? p[1]) - a.p.z),
  /** (x,z)로 걸어가서 어느 쪽을 볼지. pass: 지나갈 자리들 */
  go: (a, x, z, yaw, { pass = [], gait = 1, sit = true } = {}) => K.act(a, function* () { for (const [i, k] of pass) yield* a.to(i, k, { flat: true, gait }); yield* a.to(x, z, { flat: true, gait }); if (yaw != null) yield* a.look(yaw); a.gw = sit ? 0 : 1; yield* a.wait(0.25); }),
  turn: (a, yaw, sit = true) => K.act(a, function* () { yield* a.look(yaw); a.gw = sit ? 0 : 1; yield* a.wait(0.2); }),
  /** 고개를 저음 / 끄덕임 */
  async shake(a, sec = 1.3) { a.q.shake = 1; await K.wait(sec); a.q.shake = 0; }, async nod(a, sec = 1.1) { a.q.nod = 1; await K.wait(sec); a.q.nod = 0; },
  // ── 카메라: 바라보는 곳 t, 도는 각도 az, 올려다보는 각도 el, 화면에 꼭 들어와야 하는 가로·세로 반폭 half·high
  view: { t: V(0, 4.75, 0), az: 0, el: 0.168, dist: 24, fov: 30 }, want: null, fit: null,
  look(f, jump = false) { K.fit = f; K.solve(); if (jump) Object.assign(K.view, K.want, { t: K.want.t.clone() }); K.flying = false; },
  /** 화면 비율에 맞춘 거리 */
  solve() { const f = K.fit, fov = f.fov ?? 30, q = Math.tan(fov * Math.PI / 360); const tall = !f.home && !f.dist && K.cam.aspect < 1 ? (f.half / K.cam.aspect - f.high) * 0.34 : 0; /* 세로 화면에서는 무대를 조금 아래로 내려 빈 풀밭을 줄인다 */ K.want = { t: tall ? f.t.clone().setY(f.t.y + tall) : f.t, az: f.az ?? 0, el: f.el ?? 0.3, fov, dist: f.dist ?? Math.max(f.high / q, f.half / (q * K.cam.aspect)) + (f.pad ?? 0) }; },
  /** sec 초 동안 돌아서 날아감. 눈의 자리 eye 에서 to 를 바라보게 됨 */
  fly(eye, to, fov = 46, sec = 2.4) { const d = eye.clone().sub(to), dist = d.length(), b = { t: to.clone(), az: Math.atan2(d.x, d.z), el: Math.asin(d.y / dist), dist, fov }, a = { ...K.view, t: K.view.t.clone() }, turn = wrap(b.az - a.az); K.flying = true; sfx.whoosh?.(); K.fit = { t: b.t, az: b.az, el: b.el, dist, fov }; return K.tween(sec, (k) => { const w = K.view; w.t.lerpVectors(a.t, b.t, k); w.az = a.az + turn * k; w.el = lerp(a.el, b.el, k) + Math.sin(k * Math.PI) * 0.22; w.dist = lerp(a.dist, b.dist, k); w.fov = lerp(a.fov, b.fov, k); }); },
  // ── 고르기
  at: (p) => at(p, K.cam),
  /** 그림을 머리 위에 따라다니게 */
  pin(e, p, dy = 0) { const f = { e, p, dy }; follow.push(f); return { off() { follow = follow.filter((q) => q !== f); e.remove(); } }; },
  think(a, list, k = 1.55, cls) { return K.pin(ui.think(list, cls), () => K.head(a, k)); },
  pop(p, kind, n) { ui.pop(at(p, K.cam), kind, n); },
  /** 숲에서 하나 누르기. list: { id, p() 가운데 자리, r 반지름 }. 누르면 말이 멈추고 그것을 돌려줌 */
  tap(list, hint) { for (const q of list) { q.ring = el(`<div class="ring${q.id === hint ? ' hint' : ''}"><i></i></div>`); $('#layer').prepend(q.ring); } return alive(new Promise((r) => { asked = { list, r }; })); },
  /** 묻고, 맞을 때까지 다시 묻기. wrong(고른 것, 몇 번째) */
  async ask(q, list, right, wrong) { for (let n = 0; ; n++) { const t = K.tap(list, n > 1 ? right : null); asked.right = right; K.say(q); const c = await t; if (c.id === right) { sfx.right(); K.pop(c.p(), 'star', 3); return c; } sfx.no(); await wrong(c, n + 1); } },
  down(e) {
    if (!asked) return; const q = Math.tan(K.view.fov * Math.PI / 360); let best = null, bd = 1; for (const c of asked.list) { const p = c.p(), s = at(p, K.cam), R = Math.max(58, (c.r / (q * p.distanceTo(K.cam.position))) * innerHeight / 2 * 1.15), d = Math.hypot(s.x - e.clientX, s.y - e.clientY) / R; if (d < bd) { bd = d; best = c; } }
    if (!best) return; const { list, r } = asked; asked = null; for (const c of list) c.ring.remove(); quiet(); r(best);
  },
  /** 시험용: 지금 고를 수 있는 것 */
  get asked() { return asked; },
  update(dt) {
    K.t += dt; for (const q of [...timers]) { q.t += dt; const k = q.sec > 0 ? Math.min(1, q.t / q.sec) : 1; q.f?.(k); if (k >= 1) { timers.splice(timers.indexOf(q), 1); q.r(); } } for (const o of stuff) o.update?.(K.t, dt);
    if (!K.flying && K.fit) { K.solve(); const w = K.view, b = K.want, k = 1 - Math.exp(-2.6 * dt); w.t.lerp(b.t, k); w.az += wrap(b.az - w.az) * k; for (const n of ['el', 'dist', 'fov']) w[n] += (b[n] - w[n]) * k; }
  },
  /** 카메라가 정해진 뒤 화면 요소의 자리를 맞춤 */
  place() {
    const bar = follow.length ? $('#say').getBoundingClientRect().bottom + 6 : 0;
    for (const { e, p, dy } of follow) { const s = at(p(), K.cam), w = e.offsetWidth / 2 + 8, h = e.offsetHeight; e.style.transform = `translate(${clamp(s.x, w, innerWidth - w).toFixed(1)}px,${Math.max(s.y + dy, h + Math.max(8, bar)).toFixed(1)}px)`; }
    if (asked) { const q = Math.tan(K.view.fov * Math.PI / 360); for (const c of asked.list) { const p = c.p(), s = at(p, K.cam), R = (c.r / (q * p.distanceTo(K.cam.position))) * innerHeight / 2; c.ring.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; c.ring.style.setProperty('--r', R.toFixed(0) + 'px'); } }
  },
  crew, stage, ground,
  cast: { get squirrels() { return crew.filter((a) => a.id === 'squirrel'); }, get hogs() { return crew.filter((a) => a.id === 'hedgehog'); }, get bird() { return crew.find((a) => a.id === 'bird'); }, get bee() { return crew.find((a) => a.id === 'bee'); }, get flies() { return crew.filter((a) => a.id === 'butterfly'); } },
};
