// 동물들의 하루: 자기 나무에서 지내다가 숲을 돌아다니고 다시 돌아온다. 자기 나무에 있는 시간과 나가 있는 시간이 반반이 되도록 맞춘다.
// 각 동물의 생활은 제너레이터 하나(life)로 적고, 한 프레임에 한 걸음씩 진행한다. 위치는 모두 숲 전체 좌표.
import * as THREE from 'three';
import { SOLID, BLOOMS, PERCH, TREES, CLIMB, ground } from './world.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: ss } = THREE.MathUtils, sin = Math.sin, cos = Math.cos, PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], wrap = (e) => { e = (e + PI) % (2 * PI); return e < 0 ? e + PI : e - PI; }, ease = (k, dt) => 1 - Math.exp(-k * dt);
const UP = V(0, 1, 0), M = new THREE.Matrix4(), X = V(), F = V(), Q = new THREE.Quaternion();
const facing = (up, f, q = new THREE.Quaternion()) => { X.crossVectors(up, f).normalize(); F.crossVectors(X, up).normalize(); return q.setFromRotationMatrix(M.makeBasis(X, up, F)); };
export const hear = { f: null }, say = (kind, a, g = 1) => hear.f?.(kind, a, g); // 발이 닿거나 날개를 친 순간을 소리 쪽에 알림
/** 놀이하는 동안 on 이면, 놀이에 나오지 않는 동물은 자기 집에 머문다 */
export const stage = { on: false };
export const crew = []; // 숲에 있는 모든 동물
const locks = new Map(); // 한 줄기 한쪽 면에는 한 마리만

/** 나무·바위·버섯을 비켜 가는 길 */
function plan(a, b, pad, depth = 0) {
  if (depth > 5) return [b]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1e-6; let hit = null, best = 1e9;
  for (const [x, z, r] of SOLID) {
    const R = Math.min(r + pad, Math.hypot(a[0] - x, a[1] - z) - 0.02, Math.hypot(b[0] - x, b[1] - z) - 0.02); if (R <= 0) continue;
    const t = ((x - a[0]) * dx + (z - a[1]) * dz) / (L * L); if (t <= 0 || t >= 1) continue; const px = a[0] + dx * t - x, pz = a[1] + dz * t - z, d = Math.hypot(px, pz); if (d < R && t < best) { best = t; hit = [x, z, r + pad, px, pz, d]; }
  }
  if (!hit) return [b]; let [x, z, R, px, pz, d] = hit; if (d < 0.05) { px = -dz / L; pz = dx / L; d = 1; }
  const w = [x + (px / d) * (R + 0.2), z + (pz / d) * (R + 0.2)]; return [...plan(a, w, pad, depth + 1), ...plan(w, b, pad, depth + 1)];
}
const clear = (x, z, pad, me) => SOLID.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + pad) && crew.every((c) => c === me || !c.walks || (Math.hypot(x - c.p.x, z - c.p.z) > 1.3 && (!c.goal || Math.hypot(x - c.goal[0], z - c.goal[1]) > 1.5)));

class Animal {
  /** w: 집 묶음, s: 집 안에서의 크기, home: [x,z,반지름] 자기 나무 둘레, span: 한 번에 머물거나 나가 있는 시간(초) */
  constructor(id, q, w, { s, home, span, lead = false }) {
    Object.assign(this, { id, q, w, home, span, lead, S: s * w.scale.x, p: V(), rot: new THREE.Quaternion(), yaw: rnd(-1, 1), dt: 0, t: 0, st: 'idle', since: 9, bal: rnd(-span, span) * 0.8, in: 0, out: 0, v: 0, goal: null, arrived: true });
    q.scale.setScalar(s); q.userData.anchor = true; crew.push(this);
  }
  start() { this.it = this.life(); }
  get away() { return Math.hypot(this.p.x - this.home[0], this.p.z - this.home[1]) > this.home[2]; }
  /** 쉬는 중·문제 생김이면 모두, 확인 필요면 대표 한 마리가 집에서 기다림 */
  get held() { return !this.scripted && (this.st === 'idle' || this.st === 'error' || (this.st === 'need' && this.lead)); }
  tick(t, dt, st) {
    if (st !== this.st) { this.st = st; this.since = 0; } this.since += dt; this.t = t; this.dt = dt; const a = this.away; if (!this.held) { if (a) this.out += dt; else this.in += dt; } this.bal = clamp(this.bal + (a ? -dt : dt), -this.span * 1.6, this.span * 1.6);
    this.it.next(); this.show(); this.q.position.copy(this.p).sub(this.w.position).divideScalar(this.w.scale.x); this.q.quaternion.copy(this.rot);
  }
  /** 표정에 쓰는 상태. 집에 도착하기 전에는 평소 얼굴, 완료의 기쁨은 처음 잠깐만 */
  get mood() { if (this.scripted) return this.act || 'rest'; if (this.held) return this.arrived ? this.st : 'rest'; if (this.st === 'done') return this.since < 3.2 && this.v < 0.05 && this.on !== 'trunk' ? 'done' : 'rest'; return this.st === 'working' ? 'working' : 'rest'; }
  *wait(T) { const h = this.held; while (T > 0 && h === this.held) { T -= this.dt; yield; } }
  until(home) { const lim = this.span * rnd(0.45, 1); return home ? () => !stage.on && !this.held && this.bal > lim : () => stage.on || this.held || this.bal < -lim; }
  /** 놀이에서 시키는 움직임. 끝나면 약속이 풀리고, 다음 것을 받을 때까지 그 자리에 있는다 */
  run(gen) { const me = this; this.scripted = true; return new Promise((r) => { this.it = (function* () { yield* gen.call(me); r(true); for (;;) yield; })(); }); }
  /** 놀이가 끝나면 표정과 몸짓을 지우고 집으로 돌아가 평소대로 산다 */
  release() { for (const [k, q] of locks) if (q === this) locks.delete(k); const q = this.q; Object.assign(q, { face: '', curl: 0, shake: 0, nod: 0, scare: 0, carry: false, visible: true }); Object.assign(this, { scripted: false, act: '', lie: '', leaping: false, v: 0, dipTo: 0, gw: 0, flying: false, sit: false }); this.vel?.set(0, 0, 0); q.scale.setScalar(this.S / this.w.scale.x); this.goHome(); this.start(); }
}

/** 땅을 걷는 동물. 진행 방향으로 몸을 돌리며 걷고, 멈출 땐 속도를 줄여 네 발을 가지런히 둔다 */
class Walker extends Animal {
  constructor(id, q, w, o) { super(id, q, w, o); Object.assign(this, { walks: true, vmax: o.v, acc: o.acc, rate: o.rate, up: V(0, 1, 0), g: 0, gw: 0, m: 0, foot: Math.random(), dip: 0, dipTo: 0, on: 'ground', turnV: 0, stretch: 1 }); }
  floor(x, z) { return this.on === 'shelf' ? this.top(x, z) : ground(x, z) + 0.02; }
  put(x, z, on, yaw) { this.on = on; this.p.set(x, 0, z); this.p.y = this.floor(x, z); this.yaw = yaw; this.goal = [x, z]; facing(UP, F.set(sin(yaw), 0, cos(yaw)), this.rot); }
  tick(t, dt, st) { this.moved = 0; this.turned = 0; super.tick(t, dt, st); }
  step(d) { this.p.x += sin(this.yaw) * d; this.p.z += cos(this.yaw) * d; this.moved += d; }
  spin(want, dt) { const e = wrap(want - this.yaw), r = clamp(e * ease(9, dt), -this.rate * dt, this.rate * dt); this.yaw += r; this.turned += Math.abs(r); return e; }
  show() {
    const dt = this.dt, near = this.on !== 'trunk' && !this.leaping;
    if (near) {
      if (this.v > 0.05) for (const c of crew) { if (c === this || !c.walks || c.on !== this.on || c.leaping) continue; const dx = this.p.x - c.p.x, dz = this.p.z - c.p.z, d = Math.hypot(dx, dz) || 0.01, r = (this.S + c.S) * 0.42; if (d < r) { const k = Math.min((r - d) * 4, 1) * dt; this.p.x += (dx / d) * k; this.p.z += (dz / d) * k; } }
      this.p.y = this.floor(this.p.x, this.p.z); this.up.copy(UP); facing(UP, F.set(sin(this.yaw), 0, cos(this.yaw)), this.rot);
    }
    const gait = this.moved / Math.max(dt, 1e-4), busy = clamp(gait * 3 + (this.turned / Math.max(dt, 1e-4)) * 0.3, 0, 1); this.m += (busy - this.m) * ease(this.leaping ? 20 : 11, dt); this.stretch += (clamp(0.72 + (gait / this.vmax) * 0.62, 0.72, 1.34) - this.stretch) * ease(5, dt);
    const f0 = this.foot; this.foot += (this.moved + this.turned * 0.12 * this.S) / (this.S * this.q.stride * this.stretch); const g = this.on === 'trunk' || this.leaping || this.v > 0.05 || this.m > 0.4 ? 1 : this.gw; this.g += (g - this.g) * ease(g ? 11 : 6, dt); if (!this.leaping && this.m > 0.3 && this.g > 0.4) for (const o of this.q.off) if (Math.floor(this.foot + o) > Math.floor(f0 + o)) say('step', this, 0.45 + 0.55 * Math.min(1, gait / this.vmax)); this.dip += (this.dipTo - this.dip) * ease(6, dt);
    this.q.update(this.t, dt, this.mood, { g: this.g, ph: this.foot, k: this.stretch, m: this.m, dip: this.dip * this.g, lie: this.lie });
  }
  /** (x,z)까지 간다. gait: 속도 배율, bursts: 달리다 멈칫하기를 섞을지 */
  *to(x, z, { gait = 1, bursts = false, flat = false, stay = false } = {}) {
    this.goal = [x, z]; this.gw = 1; this.dipTo = 0; const way = flat ? [[x, z]] : plan([this.p.x, this.p.z], [x, z], this.S * 0.42); let run = rnd(2.2, 5), late = 0;
    for (let i = 0; i < way.length; i++) {
      const last = i === way.length - 1, [a, b] = way[i]; late = 0;
      for (;;) {
        if (!stay && this.held) { this.v = 0; return false; } const dt = this.dt, dx = a - this.p.x, dz = b - this.p.z, d = Math.hypot(dx, dz); if (d < (last ? 0.05 : 0.45)) break; late += dt; if (late > 14) break;
        const e = d < 0.3 && last ? 0 : this.spin(Math.atan2(dx, dz), dt), face = Math.max(0, cos(e)); const lim = Math.min(this.vmax * gait * (0.12 + 0.88 * face * face), Math.abs(e) > 0.35 ? this.rate * d * 0.5 : 99, last ? Math.sqrt(this.acc * 1.1 * d) : 99); this.v += clamp(lim - this.v, -this.acc * 2.5 * dt, this.acc * dt);
        const s = Math.min(this.v * dt * (Math.abs(e) > 1.9 ? 0 : 1), d); if (last && d < 0.6) { this.p.x += (dx / d) * s; this.p.z += (dz / d) * s; this.moved += s; } else this.step(s); run -= s; yield;
        if (bursts && run < 0 && d > 1.2) { yield* this.rest(rnd(0.35, 1.2), 1); if (Math.random() < 0.3) yield* this.rest(rnd(0.8, 1.8), 0); run = rnd(2.2, 5); this.gw = 1; }
      }
    }
    this.v = 0; return true;
  }
  /** 멈춰 있기. g = 1 네 발로 살피기, 0 앉기 */
  *rest(T, g = 0) { while (this.v > 0.08) { this.v = Math.max(0, this.v - this.acc * 3 * this.dt); this.step(this.v * this.dt); yield; } this.v = 0; this.gw = g; yield* this.wait(T); }
  *look(yaw) { let n = 0; this.gw = 1; while (Math.abs(wrap(yaw - this.yaw)) > 0.08 && n++ < 200) { this.spin(yaw, this.dt); yield; } }
  /** 고개 숙여 냄새 맡고 먹이 찾기 */
  *forage(n = 2) { for (let i = 0; i < n && !this.held; i++) { this.gw = 1; this.dipTo = 1; say('sniff', this); yield* this.wait(rnd(1.1, 2.4)); this.dipTo = 0; yield* this.wait(rnd(0.2, 0.6)); if (i < n - 1) { const a = this.yaw + rnd(-1.2, 1.2), d = rnd(0.35, 0.8) * this.S, x = this.p.x + sin(a) * d, z = this.p.z + cos(a) * d; if (clear(x, z, 0.3, this)) yield* this.to(x, z, { gait: 0.3 }); } } this.dipTo = 0; }
  /** 돌아다닐 빈자리 */
  spot(lo, hi) { for (let i = 0; i < 80; i++) { const a = rnd(0, 2 * PI), d = rnd(lo, hi), x = this.p.x + cos(a) * d, z = this.p.z + sin(a) * d; if (Math.abs(x) < 12.2 && z < 5.7 && z > (Math.abs(x) < 4 ? -0.4 : -3.6) && clear(x, z, 0.55, this) && Math.hypot(x - this.home[0], z - this.home[1]) > this.home[2] + 0.4) return [x, z]; } return [clamp(this.p.x, -11, 11), 4.8]; }
}

/** 다람쥐: 버섯 발코니, 줄기 오르내리기, 땅 위 달리기, 이웃 나무 구경 */
export class Squirrel extends Walker {
  constructor(id, q, w, o) { super(id, q, w, { v: 3.3, acc: 9, rate: 7.5, ...o }); this.tree = TREES.squirrel; this.top = o.top; this.spots = o.spots; const [x, z, r] = this.seat(o.first); this.put(x, z, 'shelf', r); this.start(); }
  seat(i) { const [x, z, r] = this.spots[i], s = this.w.scale.x; this.at = i; return [this.w.position.x + x * s, this.w.position.z + z * s, r]; }
  goHome() { this.at = -1; const [x, z, r] = this.seat(this.free() ?? 0); this.put(x, z, 'shelf', r); }
  free() { const l = this.spots.map((_, i) => i).filter((i) => crew.every((c) => c === this || c.spots !== this.spots || c.at !== i)); return pick(l); }
  /** 몸을 웅크렸다가 포물선으로 뛰어 옮겨 앉음 */
  *leap(p1, up1, f1, on, h = 0.5) {
    const p0 = this.p.clone(), q0 = this.rot.clone(), q1 = facing(up1, f1), T = clamp(0.26 + p0.distanceTo(p1) * 0.1, 0.3, 0.55); let k = 0; this.leaping = true; this.v = 0;
    while (k < 1) { k = Math.min(1, k + this.dt / T); this.p.lerpVectors(p0, p1, k); this.p.y += h * 4 * k * (1 - k); this.rot.slerpQuaternions(q0, q1, ss(k, 0.1, 0.95)); this.moved = this.S * 0.62 * this.q.stride * this.stretch * (this.dt / T); yield; }
    this.leaping = false; this.on = on; say('land', this); this.up.copy(up1); F.set(0, 0, 1).applyQuaternion(this.rot); if (on !== 'trunk') this.yaw = Math.atan2(F.x, F.z);
  }
  /** 줄기 겉면을 따라 (방향 a, 높이 y)로 기어감. 내려올 땐 머리부터 */
  *crawl(id, a1, y1, gait = 1) {
    const [a0, y0] = this.hold, L = Math.hypot((a1 - a0) * 1.5, y1 - y0) || 0.01, n = V(), p = V(), p2 = V(), n2 = V(), wob = rnd(-0.22, 0.22); let s = 0, v = 0, run = rnd(1.2, 3), pause = 0;
    const at = (k, P, N) => CLIMB[id](lerp(a0, a1, ss(k, 0, 1)) + wob * sin(k * PI), lerp(y0, y1, k), P, N);
    while (s < L) {
      const dt = this.dt, k = s / L; at(k, p, n); at(Math.min(1, k + 0.12 / L), p2, n2); if (k > 0.97) { at(k - 0.1 / L, p2, n2); p2.sub(p).negate(); } else p2.sub(p);
      this.up.lerp(n, ease(9, dt)).normalize(); facing(this.up, p2, Q); const ok = Math.max(0, 1 - this.rot.angleTo(Q) * 0.9); this.rot.slerp(Q, ease(8, dt));
      if (pause > 0) { pause -= dt; v = 0; } else { v += clamp(2.3 * gait * ok - v, -14 * dt, 7 * dt); if (run < 0 && L - s > 0.8) { pause = rnd(0.3, 1.1); run = rnd(1.2, 3); } }
      const d = Math.min(v * dt, L - s + 1e-4); s += d; run -= d; this.moved = d; this.turned = v < 0.1 && !(pause > 0) ? 0.9 * dt : 0; this.p.lerp(p.addScaledVector(n, -0.05), ease(30, dt)); yield;
    }
    this.hold = [a1, y1];
  }
  *mount(id, a, y, down) { const p = V(), n = V(); CLIMB[id](a, y, p, n); yield* this.leap(p.addScaledVector(n, 0.02), n, V(0, down ? -1 : 1, 0), 'trunk', 0.35); this.hold = [a, y]; }
  *claim(id, side) { const k = id + side, k2 = id + !side; let n = 0; while (n < 6) { for (const [q, s] of [[k, side], [k2, !side]]) if (!locks.get(q) || locks.get(q) === this) { locks.set(q, this); return s; } n += this.dt; this.v = 0; this.gw = 0; yield; } return side; }
  let(id) { for (const s of [true, false]) if (locks.get(id + s) === this) locks.delete(id + s); }
  foot0(id, a, r = 3.3) { const [x, z] = TREES[id]; return [x + cos(a) * r, z + sin(a) * r]; }
  *down() { // 발코니 → 줄기 → 땅
    const right = yield* this.claim('squirrel', this.p.x > this.tree[0]), A = (a) => (right ? a : PI - a), s = this.w.scale.x; yield* this.to(this.w.position.x + (right ? 1.5 : -1.4) * s, this.w.position.z + 0.95 * s, { flat: true, stay: true }); this.at = -1; yield* this.look(right ? 2.6 : -2.6);
    yield* this.mount('squirrel', A(0.02), 4.35, true); if (Math.random() < 0.4) yield* this.crawl('squirrel', A(-0.1), 5.5); yield* this.crawl('squirrel', A(-0.05), 2.7); yield* this.crawl('squirrel', A(0.5), 1.15);
    const [x, z] = this.foot0('squirrel', A(0.5), 3.5); yield* this.leap(V(x, ground(x, z) + 0.02, z), UP, V(cos(A(0.5)), 0, sin(A(0.5))), 'ground', 0.3); this.let('squirrel');
  }
  *enter() { // 땅 → 줄기 → 발코니
    const right = yield* this.claim('squirrel', this.p.x > this.tree[0]), A = (a) => (right ? a : PI - a), s = this.w.scale.x; yield* this.to(...this.foot0('squirrel', A(0.5), 3.4), { stay: true, bursts: !this.held }); yield* this.look(Math.atan2(-cos(A(0.5)), -sin(A(0.5))));
    yield* this.mount('squirrel', A(0.5), 1.2, false); yield* this.crawl('squirrel', A(-0.05), 2.7); yield* this.crawl('squirrel', A(0.02), 4.4); const i = this.free(); this.at = i;
    const x = this.w.position.x + (right ? 1.5 : -1.4) * s, z = this.w.position.z + 0.95 * s; yield* this.leap(V(x, this.top(x, z), z), UP, V(right ? 0.3 : -0.3, 0, 1), 'shelf', 0.35); this.let('squirrel');
  }
  *visit() { // 이웃 나무에 올라가 보기
    const id = pick(['bird', 'bee', 'hedgehog'].sort((a, b) => Math.hypot(this.p.x - TREES[a][0], this.p.z - TREES[a][1]) - Math.hypot(this.p.x - TREES[b][0], this.p.z - TREES[b][1])).slice(0, 2)), right = yield* this.claim(id, this.p.x > TREES[id][0]), A = (a) => (right ? a : PI - a), a = id === 'hedgehog' ? 0.1 : 0.55, hi = { bird: 3.9, bee: 4.6, hedgehog: 2.9 }[id];
    if (yield* this.to(...this.foot0(id, A(a), id === 'hedgehog' ? 3.3 : 2.7), { bursts: true })) {
      yield* this.look(Math.atan2(-cos(A(a)), -sin(A(a)))); yield* this.mount(id, A(a), 1.1, false); yield* this.crawl(id, A(a + 0.2), hi * rnd(0.75, 1)); yield* this.wait(rnd(0.8, 2.6)); yield* this.crawl(id, A(a), 1.15);
      const [x, z] = this.foot0(id, A(a), id === 'hedgehog' ? 3.4 : 2.9); yield* this.leap(V(x, ground(x, z) + 0.02, z), UP, V(cos(A(a)), 0, sin(A(a))), 'ground', 0.3);
    }
    this.let(id);
  }
  *life() {
    for (;;) {
      // 집에서: 자리를 옮겨 다니며 도토리를 먹고, 줄기를 오르내림
      let done = this.until(true); this.arrived = false;
      do {
        if (!this.arrived || !this.held) { if (this.at < 0 || this.arrived) this.at = this.free() ?? this.at; const [x, z, r] = this.seat(Math.max(0, this.at)); yield* this.to(x, z, { flat: true, stay: true, gait: 0.5 }); yield* this.look(r + rnd(-0.25, 0.25)); }
        this.q.carry = Math.random() < 0.75; this.arrived = true; yield* this.rest(this.held ? 1 : rnd(3.5, 8), 0);
        if (!this.held && !done() && Math.random() < 0.35) { const right = yield* this.claim('squirrel', this.p.x > this.tree[0]), A = (a) => (right ? a : PI - a), s = this.w.scale.x, x = this.w.position.x + (right ? 1.5 : -1.4) * s, z = this.w.position.z + 0.95 * s; this.q.carry = false; yield* this.to(x, z, { flat: true, stay: true }); yield* this.look(right ? 2.6 : -2.6); yield* this.mount('squirrel', A(0.02), 4.4, false); yield* this.crawl('squirrel', A(-0.15), 5.7); yield* this.wait(rnd(0.8, 2.2)); yield* this.crawl('squirrel', A(0.02), 4.4); yield* this.leap(V(x, this.top(x, z), z), UP, V(right ? 0.3 : -0.3, 0, 1), 'shelf', 0.35); this.let('squirrel'); }
      } while (!done());
      // 밖에서: 달리다 멈칫, 땅을 뒤지고, 앉아서 먹고, 이웃 나무에 올라감
      this.q.carry = false; yield* this.down(); done = this.until(false);
      while (!done()) {
        const r = Math.random(); if (r < 0.27) { yield* this.visit(); continue; }
        if (!(yield* this.to(...this.spot(2.5, 7.5), { bursts: true, gait: rnd(0.75, 1) }))) break;
        if (r < 0.7) { yield* this.forage(1 + Math.floor(rnd(0, 3))); if (!this.held && Math.random() < 0.7) { this.q.carry = true; yield* this.rest(rnd(2.5, 5.5), 0); this.q.carry = Math.random() < 0.4; } } else yield* this.rest(rnd(1.2, 3.5), r < 0.82 ? 1 : 0);
      }
      this.q.carry = this.st === 'working'; yield* this.enter();
    }
  }
}

/** 고슴도치가 가만히 있을 때의 자세별 시간 비율: 네 발로 서기, 앉기, 엎드리기, 눕기 */
const REST = { stand: 0.25, sit: 0.25, prone: 0.25, supine: 0.25 };
/** 고슴도치: 느긋하게 걸으며 킁킁거리고, 산딸기를 등에 지고 돌아옴 */
export class Hedgehog extends Walker {
  constructor(id, q, w, o) { super(id, q, w, { v: 1.05, acc: 2.6, rate: 2.8, ...o }); this.spots = o.spots; this.nap = o.nap; this.at = o.nap; const [x, z, r] = this.seat(o.nap); this.put(x, z, 'ground', r); this.start(); }
  seat(i) { const [x, z, r] = this.spots[i], s = this.w.scale.x; this.at = i; return [this.w.position.x + x * s, this.w.position.z + z * s, r]; }
  goHome() { const [x, z, r] = this.seat(this.nap); this.put(x, z, 'ground', r); }
  /** T초 쉬기. 지금까지 가장 덜 한 자세를 골라 네 자세의 시간이 정한 비율로 맞춰짐 */
  *settle(T) {
    const u = (this.used ??= { stand: rnd(0, 4), sit: rnd(0, 4), prone: rnd(0, 4), supine: rnd(0, 4) }), wave = this.held && this.st === 'need', k = wave ? 'sit' : Object.keys(REST).filter((q) => REST[q] > 0).sort((a, b) => u[a] / REST[a] - u[b] / REST[b])[0], h = this.held, st = this.st;
    this.posture = k; this.gw = k === 'stand' || k === 'prone' ? 1 : 0; this.lie = k === 'prone' || k === 'supine' ? k : '';
    while (T > 0 && h === this.held && st === this.st) { T -= this.dt; if (!wave) u[k] += this.dt; yield; }
    this.posture = ''; if (this.lie) { const w = this.lie === 'supine' ? 0.9 : 0.5; this.lie = ''; let n = w; while (n > 0) { n -= this.dt; yield; } } // 일어난 뒤에 움직임
  }
  *life() {
    for (;;) {
      let done = this.until(true); this.arrived = false;
      do {
        const l = this.spots.map((_, i) => i).filter((i) => crew.every((c) => c === this || c.spots !== this.spots || c.at !== i));
        if (!this.arrived || !this.held) { const i = this.held ? this.nap : pick(l) ?? this.nap, [x, z, r] = this.seat(i); yield* this.to(x, z, { stay: true }); yield* this.look(r); if (!this.held && Math.random() < 0.4) yield* this.forage(1); }
        this.arrived = true; yield* this.settle(this.held ? rnd(9, 16) : rnd(4, 8)); if (Math.random() < 0.6) this.q.carry = !this.q.carry;
      } while (!done());
      done = this.until(false); this.at = -1; this.q.carry = false;
      while (!done()) {
        if (!(yield* this.to(...this.spot(2, 5.5), { gait: rnd(0.8, 1) }))) break; const r = Math.random();
        if (r < 0.65) yield* this.forage(1 + Math.floor(rnd(0, 3))); if (r > 0.45 && !this.held) { this.q.carry = Math.random() < 0.6; yield* this.settle(rnd(3.5, 6.5)); }
      }
      this.q.carry = this.st === 'working';
    }
  }
}

/** 나는 동물: 줄기를 비켜 가는 곡선을 골라 날아감 */
class Flyer extends Animal {
  constructor(id, q, w, o) { super(id, q, w, o); this.fly = 0; this.vel = V(); this.bank = 0; this.climb = 0; }
  path(b, low) { const a = this.p, L = a.distanceTo(b); let best = null, bc = 1e9; const p = V(); for (let k = 0; k < 14; k++) { const c1 = V(lerp(a.x, b.x, 0.3) + rnd(-1, 1) * L * 0.25, lerp(a.y, b.y, 0.3) + rnd(low, 0.22) * L + 0.3, lerp(a.z, b.z, 0.3) + rnd(-0.1, 1) * L * 0.3), c2 = V(lerp(a.x, b.x, 0.75) + rnd(-1, 1) * L * 0.15, lerp(a.y, b.y, 0.75) + rnd(0.02, 0.2) * L + 0.25, lerp(a.z, b.z, 0.75) + rnd(-0.1, 1) * L * 0.2), cv = new THREE.CubicBezierCurve3(a.clone(), c1, c2, b.clone()); let cost = cv.getLength() * 0.3; for (let i = 1; i < 12; i++) { cv.getPoint(i / 12, p); for (const [x, z, r] of SOLID) if (r > 1.9) { const d = Math.hypot(p.x - x, p.z - z), R = (p.y > 7.5 ? 3.4 : p.y > 2 ? r * 0.72 + 0.3 : r + 0.1); if (d < R) cost += (R - d) * 6; } cost += Math.max(0, ground(p.x, p.z) + 0.5 - p.y) * 4 + Math.max(0, p.z - 7.5) * 3 + Math.max(0, Math.abs(p.x) - 14.5) * 2; } if (cost < bc) { bc = cost; best = cv; } } return best; }
  *go(b, v, { soft = 0.4, low = -0.05, stay = false } = {}) { // soft: 출발·도착에서 속도를 줄이는 정도
    const cv = this.path(b, low), L = Math.max(0.1, cv.getLength()), T = L / v + soft * 0.8, last = this.p.clone(); let k = 0; this.flying = true; this.goal = [b.x, b.z];
    while (k < 1) { if (!stay && this.held) return false; k = Math.min(1, k + this.dt / T); cv.getPointAt(lerp(k, ss(k, 0, 1), soft), this.p); this.vel.copy(this.p).sub(last).divideScalar(Math.max(this.dt, 1e-4)); last.copy(this.p); yield; }
    return true;
  }
  turnTo(yaw, k) { const y0 = this.yaw; this.yaw += wrap(yaw - this.yaw) * ease(k, this.dt); return wrap(this.yaw - y0) / Math.max(this.dt, 1e-3); }
}

/** 파랑새: 둥지에서 아기새를 돌보고, 들판·바위·버섯에 내려앉아 콩콩 뛰며 쪼아 먹음 */
export class Bluebird extends Flyer {
  constructor(id, q, w, o) { super(id, q, w, o); this.nest = o.nest; this.p.copy(o.nest); this.want = 0.2; this.peck = 0; this.start(); }
  show() {
    const dt = this.dt; this.fly += ((this.flying ? 1 : 0) - this.fly) * ease(this.flying ? 9 : 7, dt); const h = Math.hypot(this.vel.x, this.vel.z); let tw = 0;
    if (this.flying) { if (h > 0.4) tw = this.turnTo(Math.atan2(this.vel.x, this.vel.z), 6); } else this.turnTo(this.want, 7);
    this.climb += ((this.flying ? clamp(this.vel.y / (h + 0.5), -1, 1) : 0) - this.climb) * ease(5, dt); this.bank += (clamp(tw * -0.25, -0.75, 0.75) - this.bank) * ease(4, dt); this.rot.setFromEuler(new THREE.Euler(0, this.yaw, this.bank, 'YXZ')); const b0 = this.q.beat; this.q.update(this.t, dt, this.mood, this.fly > 0.05 ? this.fly : 0, this.climb, this.peck); if (this.fly > 0.25 && this.q.amp > 0.4 && Math.floor(this.q.beat / 6.2832 - 0.25) > Math.floor(b0 / 6.2832 - 0.25)) say('flap', this, 0.7 + 0.3 * Math.max(0, this.climb));
  }
  goHome() { this.p.copy(this.nest); this.want = 0.2; this.peck = 0; }
  *land(b, o) { const r = yield* this.go(b, 5.2, { soft: 0.75, ...o }); this.flying = false; this.vel.set(0, 0, 0); return r; }
  /** 땅에서 두 발로 콩콩 */
  *hops(n) { for (let i = 0; i < n && !this.held; i++) { const a = this.want + rnd(-0.5, 0.5), x = this.p.x + sin(a) * 0.38, z = this.p.z + cos(a) * 0.38; if (!clear(x, z, 0.25, this)) { this.want += rnd(1.5, 2.5); continue; } this.want = a; const p0 = this.p.clone(), p1 = V(x, ground(x, z) + 0.02, z); let k = 0; while (k < 1) { k = Math.min(1, k + this.dt / 0.2); this.p.lerpVectors(p0, p1, k); this.p.y += 0.62 * k * (1 - k); yield; } say('hop', this); yield* this.wait(rnd(0.06, 0.35)); } }
  *pecks(n) { for (let i = 0; i < n && !this.held; i++) { this.peck = 1; yield* this.wait(0.1); say('peck', this); yield* this.wait(0.06); this.peck = 0; yield* this.wait(rnd(0.18, 0.6)); } }
  *life() {
    for (;;) {
      let done = this.until(true); this.arrived = true;
      do { this.want = this.held ? 0.2 : -0.75; yield* this.wait(this.held ? 1 : rnd(1.5, 3)); this.q.carry = false; if (!this.held) { this.want = rnd(-0.4, 0.7); yield* this.wait(rnd(2, 5)); } } while (!done());
      done = this.until(false); this.arrived = false;
      while (!done()) {
        if (Math.random() < 0.45 && PERCH.length) { const [x, y, z] = pick(PERCH.filter(([x, , z]) => Math.abs(x) < 13 && Math.hypot(x - this.p.x, z - this.p.z) > 1.5)); if (!(yield* this.land(V(x, y, z)))) break; this.want = rnd(-0.9, 0.9); yield* this.wait(rnd(2, 4.5)); }
        else { let x = 0, z = 4, n = 0; do { x = rnd(-11.5, 11.5); z = rnd(-0.5, 5.6); } while (n++ < 60 && !(clear(x, z, 0.6, this) && Math.hypot(x - this.p.x, z - this.p.z) > 2.5)); if (!(yield* this.land(V(x, ground(x, z) + 0.02, z)))) break; this.want = this.yaw; for (let i = 0; i < 3 && !done(); i++) { yield* this.pecks(1 + Math.floor(rnd(0, 3))); yield* this.hops(1 + Math.floor(rnd(0, 4))); yield* this.wait(rnd(0.4, 1.4)); } }
      }
      this.q.carry = this.st === 'working'; yield* this.land(this.nest.clone(), { stay: true, low: 0.1 });
    }
  }
}

/** 꿀벌: 벌집과 꿀단지를 오가고, 들꽃을 찾아다니며 꿀을 모음 */
export class Bee extends Flyer {
  constructor(id, q, w, o) { super(id, q, w, o); Object.assign(this, { i: o.i, mouth: o.mouth, jar: o.jar, k: rnd(0, 99), d: V() }); this.p.copy(this.near()); this.start(); }
  goHome() { this.p.copy(this.near()); }
  near() { const a = this.i * 0.785 + rnd(-0.6, 0.6); return V(this.mouth.x + cos(a) * rnd(1.1, 1.7), this.mouth.y + rnd(-0.9, 0.7), this.mouth.z + 0.2 + Math.abs(sin(a)) * 0.9); }
  show() {
    const dt = this.dt, t = this.t, k = this.k, h = Math.hypot(this.vel.x, this.vel.z), tw = h > 0.35 ? this.turnTo(Math.atan2(this.vel.x, this.vel.z), 6) : this.turnTo(this.want ?? 0, 3); if (!this.flying) this.vel.multiplyScalar(Math.exp(-6 * dt)); this.bank += (clamp(tw * -0.16, -0.5, 0.5) - this.bank) * ease(5, dt);
    this.rot.setFromEuler(new THREE.Euler(0, this.yaw, 0)); this.q.visible = !(this.st === 'idle' && this.arrived && this.i > 4); this.q.update(t, dt, this.mood, h * 0.55, this.bank); this.d.set(sin(t * 2.3 + k) * 0.09 + sin(t * 5.3 + k) * 0.03, sin(t * 3.1 + k * 2) * 0.09 + sin(t * 1.3 + k) * 0.07, sin(t * 1.9 + k * 3) * 0.09);
  }
  tick(t, dt, st) { super.tick(t, dt, st); this.q.position.addScaledVector(this.d, (this.sit ? 0.25 : 1) / this.w.scale.x); }
  *hover(T) { this.flying = false; this.want = rnd(-0.8, 0.8); yield* this.wait(T); }
  *life() {
    for (;;) {
      let done = this.until(true), carry = true; this.arrived = true;
      do { if (this.held) { yield* this.go(this.lead ? V(this.mouth.x - 0.7, this.mouth.y - 0.3, this.mouth.z + 0.75) : this.near(), 0.8, { stay: true }); yield* this.hover(rnd(1.5, 4)); continue; } this.q.carry = carry && this.st === 'working'; yield* this.go(carry && Math.random() < 0.7 ? this.jar.clone().add(V(rnd(-0.3, 0.3), rnd(0, 0.3), rnd(-0.2, 0.3))) : this.near(), 1.9); yield* this.hover(rnd(0.6, 1.6)); if (!this.held) { this.q.carry = false; yield* this.go(Math.random() < 0.5 ? this.mouth.clone() : this.near(), 1.9); yield* this.hover(rnd(0.5, 1.4)); } carry = !carry; } while (!done());
      done = this.until(false); this.arrived = false; this.q.carry = false;
      while (!done()) { const l = BLOOMS.filter(([x, , z]) => { const d = Math.hypot(x - this.p.x, z - this.p.z); return d > 0.7 && d < (this.away ? 3.6 : 9) && Math.hypot(x - this.home[0], z - this.home[1]) > this.home[2]; }), b = pick(l.length ? l : BLOOMS); if (!(yield* this.go(V(b[0], b[1] + 0.16, b[2] + 0.04), 2.3, { low: 0 }))) break; this.sit = true; yield* this.hover(rnd(1.2, 3)); this.sit = false; }
      this.q.carry = this.st === 'working'; yield* this.go(this.near(), 2.5, { stay: true });
    }
  }
}

/** 나비: 큰 꽃에서 쉬다가 들꽃을 옮겨 다님 */
export class Butterfly extends Flyer {
  constructor(id, q, w, o) { super(id, q, w, o); Object.assign(this, { i: o.i, seats: o.seats, k: rnd(0, 99), rx: -0.5, ry: 0, rz: 0, d: V() }); this.p.copy(o.seats[o.i]); this.start(); }
  show() {
    const dt = this.dt, t = this.t, f = this.flying, v = this.vel, e = this.e ??= new THREE.Euler(0, 0, 0, 'YXZ'), S = this.seats[this.i]; if (!f) v.multiplyScalar(Math.exp(-8 * dt));
    this.rz += ((f ? clamp(Math.atan2(-v.x, Math.max(0.35, v.y + 0.9)), -1.15, 1.15) : this.lean ?? 0) - this.rz) * ease(4, dt); this.ry += ((f ? clamp(v.x * 0.35, -0.6, 0.6) : 0) - this.ry) * ease(4, dt); this.rx += ((f ? -0.55 + clamp(v.y * 0.2, -0.25, 0.25) : -0.8) - this.rx) * ease(4, dt); this.rot.setFromEuler(e.set(this.rx, this.ry, this.rz)); this.q.update(t, dt, this.mood, f ? 1 : 0);
    const a = this.amp = (this.amp ?? 0) + ((f ? 1 : 0) - (this.amp ?? 0)) * ease(4, dt); this.d.set(sin(t * 1.7 + this.k) * 0.16, sin(t * 2.6 + this.k * 2) * 0.17 - (this.q.lift || 0) * 0.05, sin(t * 1.3 + this.k) * 0.1).multiplyScalar(a);
  }
  tick(t, dt, st) { super.tick(t, dt, st); this.q.position.addScaledVector(this.d, 1 / this.w.scale.x); }
  goHome() { this.p.copy(this.seats[this.i]); }
  *perch(T, lean = 0) { this.flying = false; this.lean = lean; yield* this.wait(T); }
  *life() {
    for (;;) {
      let done = this.until(true); this.arrived = true;
      do { const s = this.seats[this.i]; if (this.p.distanceTo(s) > 0.05) yield* this.go(s, 1.3, { stay: true }); yield* this.perch(this.held ? 1 : rnd(2.5, 6), s.x > this.home[0] ? -0.45 : 0.45); if (!this.held && !done()) { const a = rnd(0, 2 * PI); yield* this.go(V(this.home[0] + cos(a) * 2.1, s.y + rnd(-0.6, 1), this.home[1] + 0.4 + sin(a) * 1.6), 1.4, { soft: 0.1 }); } } while (!done());
      done = this.until(false); this.arrived = false;
      while (!done()) { const l = BLOOMS.filter(([x, , z]) => { const d = Math.hypot(x - this.p.x, z - this.p.z); return d > 0.9 && d < (this.away ? 4.5 : 10) && Math.hypot(x - this.home[0], z - this.home[1]) > this.home[2]; }), b = pick(l.length ? l : BLOOMS); if (!(yield* this.go(V(b[0], b[1] + 0.07, b[2] + 0.1), 1.5, { low: 0.02 }))) break; yield* this.perch(rnd(1.8, 4.5), rnd(-0.4, 0.4)); }
    }
  }
}
