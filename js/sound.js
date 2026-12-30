// 숲의 소리: 동물이 실제로 발을 딛고, 날개를 치고, 나무를 붙잡는 순간에 맞춰 울린다. 화면 속 위치에 따라 좌우와 크기가 달라짐.
import * as THREE from 'three';
import * as V from './voices.js';
import { hear, crew } from './roam.js';
import { TREES } from './world.js';
import { speaker, keepSound } from './hub.js';
import { store } from './store.js';
let ac = null, unlock = () => {}, duckTo = () => {}, cutOff = () => {};
/** 화면을 새로 열기 전에: 소리 장치는 마켓의 것이라 저절로 멈추지 않는다 */
export const stopSound = () => cutOff();
/** 말소리가 쓰는 소리 장치 */
export const ctx = () => ac;
/** 손가락을 뗀 순간(touchend, click)이나 자판에서만 부른다: 아이폰은 그때만 소리를 허락함 */
export const wake = () => unlock();
keepSound(ctx, wake);
/** 말하는 동안 숲 소리를 낮춤 */
export const duck = (on) => duckTo(on ? 0.3 : 1);
/** 놀이에서 바로 부르는 소리: sfx.right() 등 */
export const sfx = {};
const rnd = (a, b) => a + Math.random() * (b - a), { clamp } = THREE.MathUtils;
/** 소리마다 [만들 가짓수, 만드는 법, 크기, 울림의 양] */
const SET = {
  grassL: [10, () => V.grass(rnd(0.05, 0.22)), 0.5, 0.12], grassH: [8, () => V.grass(rnd(0.5, 0.8)), 0.62, 0.12], bark: [10, V.bark, 0.6, 0.22], wood: [6, V.wood, 0.42, 0.2], flap: [6, V.flap, 0.42, 0.15], peck: [4, V.peck, 0.4, 0.2], sniff: [5, V.sniff, 0.2, 0.08], rustle: [4, V.rustle, 0.32, 0.25],
  song: [9, V.song, 0.34, 0.5], chick: [4, V.chick, 0.13, 0.35], tit: [2, () => V.far('tit'), 0.035, 2.4], finch: [2, () => V.far('finch'), 0.04, 2.4], cuckoo: [2, () => V.far('cuckoo'), 0.07, 2.4],
};
/** 벌 소리: loud 크기 배율, often 소리가 들리는 시간의 비율(나머지는 조용히 낢) */
const BEE = { loud: 0.21, often: 0.3 };
/** 발소리의 빈도: 1 = 발이 닿을 때마다, 0.25 = 네 번에 한 번. walk 걷기·뛰기, climb 나무 타기 */
const STEPS = { walk: 0.25, climb: 0.5 };
/** 바람 소리 크기 */
const WIND = 0.035;
export function forestSound(cam) {
  let ctx = null, out, calm, wet, on = false, live = 0, n = 0, farT = 5, songT = 2, chickT = 5, gustT = 2.5; const gust = [], crowns = Object.values(TREES).map(([x, z]) => new THREE.Vector3(x, 8, z)); const bank = {}, last = {}, bees = [], v = new THREE.Vector3(), seen = { gain: 0, pan: 0 };
  const toBuffer = (...ch) => { const b = new AudioBuffer({ length: ch[0].length, numberOfChannels: ch.length, sampleRate: V.SR }); ch.forEach((c, i) => b.copyToChannel(c, i)); return b; };
  // 화면이 끊기지 않게 한 번에 하나씩 만듦. 바탕(바람·벌·울림)이 되면 바로 켤 수 있고, 나머지는 만들어지는 대로 더해짐
  const rest = () => new Promise((r) => setTimeout(r, 12));
  const base = (async () => { await rest(); bank.woods = toBuffer(V.woods(), V.woods()); bank.buzz = []; for (const f of [212, 226, 238, 251]) { bank.buzz.push(toBuffer(V.buzz(f))); await rest(); } const a = V.leaves(); await rest(); bank.leaves = toBuffer(a, V.leaves()); })();
  const all = base.then(async () => { for (const k in V.GAME) { bank['g-' + k] = [toBuffer(V.GAME[k][1]())]; await rest(); } for (let i = 0; i < 10; i++) for (const k in SET) if (i < SET[k][0]) { (bank[k] ??= []).push(toBuffer(SET[k][1]())); await rest(); } });
  /** 카메라에서 본 위치 → 크기와 좌우 */
  const place = (p) => { const d = p.distanceTo(cam.position); v.copy(p).project(cam); const off = Math.max(0, Math.abs(v.x) - 1); seen.gain = Math.min(1.15, (10 / d) ** 1.35) * (v.z > 1 ? 0.25 : 1 / (1 + off * 1.2)); seen.pan = v.z > 1 ? 0 : clamp(v.x * 0.72, -0.85, 0.85); return seen; };
  function play(k, p, g = 1, rate = 1) {
    if (!on || !wet || !bank[k]?.length || live > 40) return 0; const [, , vol, echo] = SET[k], s = p ? place(p) : { gain: 1, pan: rnd(-0.8, 0.8) }, a = vol * g * s.gain; if (a < 0.004) return 0;
    let i = Math.floor(Math.random() * bank[k].length); if (i === last[k]) i = (i + 1) % bank[k].length; last[k] = i; // 같은 소리가 잇달아 나지 않게
    const src = new AudioBufferSourceNode(ctx, { buffer: bank[k][i], playbackRate: rate }), dry = new GainNode(ctx, { gain: a }), pan = new StereoPannerNode(ctx, { pan: s.pan }), send = new GainNode(ctx, { gain: echo * (p ? 1.25 - Math.min(1, s.gain) * 0.6 : 1) });
    src.connect(dry).connect(pan); if (p) pan.connect(out); pan.connect(send).connect(wet); live++; src.onended = () => { live--; pan.disconnect(); send.disconnect(); }; src.start(); return bank[k][i].duration / rate;
  }
  hear.f = (kind, a, g) => {
    if (!on || !wet) return; if (kind === 'step' || kind === 'land') { const w = a.on === 'trunk' ? 'climb' : 'walk', c = (a.heard ??= {}), k = kind + w; c[k] = (c[k] || 0) + STEPS[w]; if (c[k] < 1) return; c[k] -= 1; } // 고르게 건너뛰어 걸음 박자는 유지
    const small = 1.5 / (a.S + 0.6), sq = a.id === 'squirrel';
    if (kind === 'step') { if (a.on === 'trunk') play('bark', a.p, g * rnd(0.55, 1), rnd(0.9, 1.14)); else if (a.on === 'shelf') play('wood', a.p, g * rnd(0.5, 0.9), rnd(0.92, 1.12)); else play(sq ? 'grassL' : 'grassH', a.p, g * rnd(0.6, 1), rnd(0.88, 1.14) * (sq ? 1 : clamp(small, 0.85, 1.15))); }
    else if (kind === 'land') { const k = a.on === 'trunk' ? 'bark' : a.on === 'shelf' ? 'wood' : 'grassH'; play(k, a.p, 1.15, rnd(0.88, 1)); if (a.on === 'trunk') play('bark', a.p, 0.8, rnd(0.8, 0.9)); }
    else if (kind === 'hop') play('grassL', a.p, 0.6, rnd(1.05, 1.25)); else if (kind === 'flap') play('flap', a.p, g * rnd(0.75, 1), rnd(0.92, 1.1)); else if (kind === 'peck') play('peck', a.p, rnd(0.7, 1), rnd(0.92, 1.1)); else if (kind === 'sniff') play('sniff', a.p, 1, sq ? rnd(1.3, 1.5) : rnd(0.95, 1.1));
  };
  /** 숲의 메아리(1.5초 울림)를 이 기기의 소리 빠르기에 맞춤 */
  const refit = (b, rate) => { if (b.sampleRate === rate) return b; const n = Math.floor(b.duration * rate), o = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate }); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c), y = o.getChannelData(c), k = b.sampleRate / rate; for (let i = 0; i < n; i++) { const q = i * k, a = q | 0; y[i] = x[a] + ((x[a + 1] ?? 0) - x[a]) * (q - a); } } return o; };
  async function start() {
    on = true; if (!ctx) {
      ac = ctx = speaker(); ctx.resume?.().catch?.(() => {}); out = new GainNode(ctx, { gain: 0 }); calm = new GainNode(ctx, { gain: 1 }); const comp = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 3, attack: 0.004, release: 0.2 }), curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.5 ? a : 0.5 + 0.4 * Math.tanh((a - 0.5) / 0.4)); }); out.connect(calm).connect(comp).connect(new GainNode(ctx, { gain: 0.8 })).connect(new WaveShaperNode(ctx, { curve })).connect(ctx.destination); // 여러 소리가 겹쳐도 찢어지지 않게 부드럽게 눌러 줌
      fade(1); await base; const echo = new ConvolverNode(ctx, { buffer: refit(bank.woods, ctx.sampleRate) }); echo.connect(out); const wind = new AudioBufferSourceNode(ctx, { buffer: bank.leaves, loop: true }); wind.connect(new GainNode(ctx, { gain: WIND })).connect(out); wind.start();
      crew.filter((a) => a.id === 'bee').forEach((a, i) => { const src = new AudioBufferSourceNode(ctx, { buffer: bank.buzz[i % 4], loop: true }), g = new GainNode(ctx, { gain: 0 }), pan = new StereoPannerNode(ctx); src.connect(g).connect(pan).connect(out); src.start(0, rnd(0, 2.9)); bees.push({ a, src, g, pan, base: rnd(0.96, 1.05), hum: Math.random() < BEE.often, left: rnd(0, 4) }); }); wet = echo; // 여기까지 준비된 뒤에만 숲 소리를 냄
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  const fade = (g) => { if (!out) return; const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(g * 2.3 * (store.sound ? 1 : 0), t, g ? 0.5 : 0.06); };
  unlock = () => { start(); }; duckTo = (g) => calm && calm.gain.setTargetAtTime(g, ctx.currentTime, g < 1 ? 0.05 : 0.35);
  for (const k in V.GAME) sfx[k] = (g = 1) => { window.__fx?.push(k); const b = bank['g-' + k]?.[0]; if (!ctx || !out || !b) return; const s = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: rnd(0.97, 1.03) }), n = new GainNode(ctx, { gain: V.GAME[k][0] * g }); s.connect(n).connect(calm ? out : ctx.destination); if (wet && /open|nut|boo|win|right/.test(k)) n.connect(new GainNode(ctx, { gain: 0.3 })).connect(wet); s.start(); };
  cutOff = () => calm?.disconnect();
  /** 자장가: 작은 별, 오르골 소리로 */
  sfx.sleep = () => {
    if (!store.sound) return; window.__fx?.push('sleep'); if (!ctx || !out) return; const C = [523.25, 587.33, 659.26, 698.46, 783.99, 880], n = [0, 0, 4, 4, 5, 5, 4, -1, 3, 3, 2, 2, 1, 1, 0, -1, 4, 4, 3, 3, 2, 2, 1, -1, 4, 4, 3, 3, 2, 2, 1, -1, 0, 0, 4, 4, 5, 5, 4, -1, 3, 3, 2, 2, 1, 1, 0], t0 = ctx.currentTime + 0.05;
    n.forEach((k, i) => { if (k >= 0) for (const [m, len, v] of [[1, 1.5, 0.042], [2, 0.8, 0.009], [6.27, 0.16, 0.007]]) { const t = t0 + i * 0.46, w = new OscillatorNode(ctx, { frequency: C[k] * m }), g = new GainNode(ctx, { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0002, t + len); w.connect(g).connect(out); w.start(t); w.stop(t + len + 0.02); } });
  };
  const sing = (a, dur) => { a.q.voice = dur; };
  /** 매 프레임: 벌의 날개 소리와 새들의 노래 */
  function update(dt) {
    for (const a of crew) if (a.q.voice > 0) a.q.voice -= dt; if (!on || !wet) return;
    for (const b of bees) if ((b.left -= dt) < 0) { b.hum = !b.hum; b.left = rnd(2, 4) * (b.hum ? 1 : (1 - BEE.often) / BEE.often); }
    if (++n % 3 === 0) { const t = ctx.currentTime; for (const b of bees) { const a = b.a, s = place(a.p), sp = a.vel.length(), calm = a.st === 'idle' && a.arrived; b.g.gain.setTargetAtTime(!a.q.visible || !b.hum ? 0 : BEE.loud * s.gain * (calm ? 0.012 : a.sit ? 0.02 : 0.05 + Math.min(sp, 3) * 0.016), t, 0.3); b.src.playbackRate.setTargetAtTime(b.base * (calm ? 0.82 : a.sit ? 0.88 : 0.96 + Math.min(sp, 3) * 0.045), t, 0.12); b.pan.pan.setTargetAtTime(s.pan, t, 0.06); } }
    const bird = crew.find((a) => a.id === 'bird');
    if (bird) { const awake = !['idle', 'error'].includes(bird.st); if ((songT -= dt) < 0) { if (awake && !bird.flying && !bird.peck) { sing(bird, play('song', bird.p, rnd(0.8, 1), rnd(0.97, 1.04))); songT = Math.random() < 0.4 ? rnd(2.2, 3.4) : rnd(5, 10); } else songT = 0.8; } if ((chickT -= dt) < 0) { const home = bird.p.distanceTo(bird.nest) < 1.2; if (awake) play('chick', bird.nest, home ? 1.3 : 0.6, rnd(0.96, 1.06)); chickT = home ? rnd(2.5, 5) : rnd(8, 15); } }
    // 바람결: 한쪽 나무에서 다른 쪽으로 차례로 지나가며 잎을 흔듦
    if ((gustT -= dt) < 0) { const l = crowns.slice().sort((a, b) => a.x - b.x); if (Math.random() < 0.5) l.reverse(); const from = Math.floor(rnd(0, 2)), power = rnd(0.55, 1); l.slice(from, from + 3).forEach((p, i) => gust.push({ p, t: i * rnd(0.7, 1.2), g: power * rnd(0.7, 1) })); gustT = rnd(6, 12); }
    for (let i = gust.length - 1; i >= 0; i--) if ((gust[i].t -= dt) < 0) { play('rustle', gust[i].p, gust[i].g, rnd(0.9, 1.08)); gust.splice(i, 1); }
    if ((farT -= dt) < 0) { const k = ['tit', 'finch', 'cuckoo', 'tit', 'finch'][Math.floor(Math.random() * 5)]; play(k, null, rnd(0.6, 1), rnd(0.97, 1.03)); farT = rnd(7, 17); }
  }
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
  return { update, all, bees, fade, get on() { return on; }, get live() { return live; }, get out() { return out; }, get ctx() { return ctx; } };
}
