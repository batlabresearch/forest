// 숲의 소리 재료. 녹음 파일 없이 한 표본씩 계산해 만든다. 모든 함수는 Float32Array(모노, 44.1kHz)를 돌려준다.
export const SR = 44100;
const { sin, cos, exp, abs, min, max, floor, sqrt, PI, random } = Math;
const rnd = (a, b) => a + random() * (b - a), pick = (l) => l[floor(random() * l.length)], buf = (s) => new Float32Array(floor(s * SR)), ss = (x, a, b) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/** 2차 필터. type: lp | hp | bp */
function filter(x, type, f, q = 0.707) {
  const w = (2 * PI * min(f, SR * 0.45)) / SR, c = cos(w), al = sin(w) / (2 * q), a0 = 1 + al, a1 = (-2 * c) / a0, a2 = (1 - al) / a0; let b0, b1, b2; if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else { b0 = al; b1 = 0; b2 = -al; }
  b0 /= a0; b1 /= a0; b2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
}
const noise = (s) => { const b = buf(s); for (let i = 0; i < b.length; i++) b[i] = random() * 2 - 1; return b; };
const mix = (o, x, g = 1, at = 0) => { const k = floor(at * SR); for (let i = 0; i < x.length && i + k < o.length; i++) o[i + k] += x[i] * g; return o; };
const norm = (x, p = 0.9) => { let m = 1e-9, n = min(x.length >> 1, 260); for (const v of x) m = max(m, abs(v)); for (let i = 0; i < x.length; i++) x[i] *= p / m; for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };
/** 부딪혀 울리는 고유음 하나: 짧게 줄어드는 사인 */
const ping = (o, at, f, tau, g) => { const k = floor(at * SR), n = min(o.length - k, floor(tau * 7 * SR)), p = rnd(0, 1); for (let i = 0; i < n; i++) { const t = i / SR; o[k + i] += g * sin(2 * PI * f * t + p) * exp(-t / tau) * min(1, i / 12); } };
/** 풀잎 하나가 휘거나 미끄러지는 아주 짧은 마찰음 */
const grain = (o, at, f, tau, g) => { const k = floor(at * SR), n = min(o.length - k, floor(tau * 6 * SR)), r = exp(-PI * f * 0.35 / SR), a1 = 2 * r * cos((2 * PI * f) / SR), a2 = -r * r; let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const y = (random() * 2 - 1) * exp(-i / SR / tau) * (1 - r) + a1 * y1 + a2 * y2; y2 = y1; y1 = y; o[k + i] += y * g; } };

/** 잔디 밟는 소리: 풀잎 수십 장이 눌리고(앞) 다시 일어서며(뒤) 스치는 소리 + 흙에 닿는 낮은 울림. w: 무게 0~1 */
export function grass(w = 0.3) {
  const L = 0.11 + w * 0.26, o = buf(L + 0.06), press = 0.018 + w * 0.05, n = floor(26 + w * 80);
  for (let i = 0; i < n; i++) { const back = random() < 0.42, t = back ? press + 0.02 + (L - press - 0.03) * random() ** 1.5 : press * sqrt(random()) + 0.003; grain(o, t, rnd(1900, 7800 - w * 1800), rnd(0.0012, 0.0055), rnd(0.25, 1) ** 2 * (back ? 0.5 : 1)); }
  for (let i = 0; i < 2 + w * 8; i++) if (random() < 0.6) grain(o, rnd(0.004, L * 0.75), rnd(1100, 2600), rnd(0.001, 0.0022), rnd(0.8, 1.8)); // 마른 줄기가 똑
  const br = filter(filter(noise(L), 'hp', 1500), 'lp', 6200 - w * 1500); for (let i = 0; i < br.length; i++) { const t = i / SR; br[i] *= (ss(t, 0, press) * exp(-max(0, t - press) / (0.018 + w * 0.05)) + 0.22 * ss(t, press, press * 2.4) * exp(-t / (0.05 + w * 0.08))) * (0.7 + 0.3 * sin(t * 260 + w)); } mix(o, br, 0.2);
  const th = filter(noise(0.09), 'lp', 150 + (1 - w) * 130); for (let i = 0; i < th.length; i++) { const t = i / SR; th[i] *= ss(t, 0, 0.005) * exp(-t / (0.012 + w * 0.02)); } mix(o, th, 1.2 + w * 3.2, 0.002);
  return norm(o);
}
/** 나무껍질을 붙잡는 발톱: 네댓 개가 잇달아 박히고 살짝 긁힘 */
export function bark() {
  const o = buf(0.17), n = 3 + floor(random() * 3), b = rnd(0.88, 1.14); let t = 0.002;
  for (let i = 0; i < n; i++) { const g = rnd(0.45, 1); for (const [f, tau, a] of [[430, 0.009, 0.5], [1020, 0.006, 0.8], [1870, 0.0042, 0.75], [3150, 0.0028, 0.6], [4900, 0.0018, 0.4]]) ping(o, t, f * b * rnd(0.93, 1.07), tau, a * g * 0.4); grain(o, t, rnd(3500, 6500), 0.0014, g * 1.6); t += rnd(0.003, 0.011); }
  const sc = filter(filter(noise(rnd(0.03, 0.06)), 'bp', rnd(2300, 3700), 0.8), 'hp', 900), r = rnd(210, 380), sl = rnd(0.7, 1.3); // 긁힘: 붙었다 미끄러지기를 빠르게 되풀이
  for (let i = 0; i < sc.length; i++) { const u = i / sc.length, k = (i / SR) * r * (1 + (sl - 1) * u); sc[i] *= exp(-(k - floor(k)) * 4.5) * sin(PI * u) ** 0.7; } mix(o, sc, rnd(0.7, 1.5), t);
  if (random() < 0.4) for (let i = 0; i < 4; i++) grain(o, rnd(0.07, 0.15), rnd(2500, 6000), 0.0016, rnd(0.15, 0.4)); // 떨어지는 부스러기
  return norm(o);
}
/** 버섯 발코니(나무판) 위의 가벼운 발소리 */
export function wood() { const o = buf(0.14), b = rnd(0.92, 1.1); for (const [f, tau, a] of [[240, 0.02, 0.9], [415, 0.015, 0.8], [790, 0.009, 0.45], [1480, 0.005, 0.25]]) ping(o, 0.002, f * b * rnd(0.97, 1.03), tau, a); for (let i = 0; i < 3; i++) grain(o, 0.002 + i * rnd(0.002, 0.007), rnd(2600, 5200), 0.0012, rnd(0.5, 1.1)); return norm(o); }
/** 새의 날갯짓: 깃털이 공기를 미는 낮은 바람 + 깃 끝이 스치는 소리 */
export function flap() { const L = rnd(0.11, 0.15), o = buf(L + 0.03), a = filter(filter(noise(L), 'lp', 720), 'hp', 110), b = filter(filter(noise(L), 'bp', 2600, 0.6), 'lp', 5200); for (let i = 0; i < a.length; i++) { const u = i / a.length, e = sin(PI * u ** 0.65) ** 1.6; a[i] *= e; b[i] *= e * e * (0.6 + 0.4 * sin(i / SR * 2 * PI * 95)); } mix(o, a, 1.3); mix(o, b, 0.42); return norm(o); }
/** 부리로 땅을 콕 */
export function peck() { const o = buf(0.07); ping(o, 0.001, rnd(1250, 1700), 0.0032, 0.8); ping(o, 0.001, rnd(2700, 3500), 0.002, 0.5); ping(o, 0.001, rnd(260, 340), 0.007, 0.6); for (let i = 0; i < 6; i++) grain(o, rnd(0.004, 0.05), rnd(2500, 6500), 0.0018, rnd(0.2, 0.6)); return norm(o); }
/** 고슴도치 킁킁: 코로 짧게 들이쉬는 숨 */
export function sniff() { const n = 2 + floor(random() * 3), o = buf(n * 0.17 + 0.05); for (let k = 0; k < n; k++) { const L = rnd(0.06, 0.095), x = filter(noise(L), 'lp', 4300), a = filter(x.slice(), 'bp', rnd(1300, 1750), 2.2), b = filter(x, 'bp', rnd(3000, 3900), 1.8); for (let i = 0; i < a.length; i++) { const u = i / a.length; a[i] = (a[i] + b[i] * 0.55) * sin(PI * u ** 0.75) ** 1.3 * (0.8 + 0.2 * sin(i / SR * 2 * PI * 62)); } mix(o, a, rnd(0.65, 1), k * 0.165 + rnd(0, 0.02)); } return norm(o); }

/** 꿀벌 날갯짓(이음매 없이 되풀이). 초당 약 230번 치는 날개의 배음 + 날개 바람. 높낮이와 세기가 쉬지 않고 흔들림 */
export function buzz(f0 = 230) {
  const L = 3, X = 0.35, N = floor(L * SR), n = floor((L + X) * SR), x = new Float32Array(n), T = 2048, tab = new Float32Array(T + 1);
  for (let h = 1; h <= 22; h++) { const f = h * f0, a = (h === 1 ? 0.75 : h === 2 ? 1 : 1.25 / h ** 1.05) * (1 + 1.1 * exp(-(((f - 520) / 240) ** 2)) + 0.5 * exp(-(((f - 1900) / 500) ** 2))) * (f > 3500 ? 0.4 : 1), p = rnd(0, 6.28); for (let i = 0; i <= T; i++) tab[i] += a * sin((2 * PI * h * i) / T + p); }
  let ph = 0, j = 0, a = 0, slow = 0; const ns = filter(filter(noise(L + X), 'bp', 1500, 0.5), 'lp', 4200);
  for (let i = 0; i < n; i++) { if (!(i & 31)) { j += -j * 0.03 + rnd(-1, 1) * 0.0022; slow += -slow * 0.002 + rnd(-1, 1) * 0.0011; a += -a * 0.05 + rnd(-1, 1) * 0.06; } ph += (f0 * (1 + j + slow)) / SR; ph -= floor(ph); const q = ph * T, k = q | 0; x[i] = (tab[k] + (tab[k + 1] - tab[k]) * (q - k)) * (1 + a) + ns[i] * 1.7 * (0.45 + 0.55 * sin(2 * PI * ph)); }
  filter(x, 'hp', 120); const o = new Float32Array(N), m = n - N; for (let i = 0; i < N; i++) o[i] = i < m ? x[i] * sqrt(i / m) + x[N + i] * sqrt(1 - i / m) : x[i]; let pk = 0; for (const v of o) pk = max(pk, abs(v)); for (let i = 0; i < N; i++) o[i] *= 0.8 / pk;
  return o;
}

/** 새소리 한 음절. pts: [[시간비율, Hz], ...] 휘파람의 높낮이 길, burr: 떨림 [속도, 폭] */
function note(o, at, L, pts, g = 1, { burr, att = 0.012, rel = 0.03, h2 = 0.07 } = {}) {
  const k = floor(at * SR), n = floor(L * SR); let ph = rnd(0, 6), j = 0, am = 0; const tilt = rnd(-0.15, 0.15);
  for (let i = 0; i < n && k + i < o.length; i++) {
    const t = i / SR, u = i / n; let s = 0; while (s < pts.length - 2 && u > pts[s + 1][0]) s++; const [u0, f0] = pts[s], [u1, f1] = pts[s + 1]; if (!(i & 15)) { j += -j * 0.05 + rnd(-1, 1) * 0.0007; am += -am * 0.02 + rnd(-1, 1) * 0.012; }
    let f = (f0 + (f1 - f0) * ss(u, u0, u1)) * (1 + j); let e = ss(t, 0, att) * ss(L - t, 0, rel) * (1 + tilt * (u - 0.5) + am); if (burr) { const b = sin(2 * PI * burr[0] * t); f += b * burr[1]; e *= 0.72 + 0.28 * b; }
    ph += (2 * PI * f) / SR; o[k + i] += g * e * (sin(ph) + h2 * sin(2 * ph + 0.4) + h2 * 0.25 * sin(3 * ph));
  }
}
/** 파랑새 노래: 부드럽고 낮은 휘파람이 굴러가는 짧은 가락 */
export function song() {
  const o = buf(1.75), n = 4 + floor(random() * 3), key = rnd(0.94, 1.08); let t = 0.02;
  for (let i = 0; i < n && t < 1.45; i++) {
    const b = key * rnd(0.95, 1.06) * 1000, r = random(), g = (i === 0 ? 0.6 : 1) * rnd(0.7, 1); let L;
    if (r < 0.28) { L = rnd(0.13, 0.19); note(o, t, L, [[0, 2.3 * b], [0.4, 3.05 * b], [1, 2.35 * b]], g); }
    else if (r < 0.52) { L = rnd(0.12, 0.17); note(o, t, L, [[0, 3.15 * b], [0.25, 2.95 * b], [1, 2.05 * b]], g); }
    else if (r < 0.74) { L = rnd(0.15, 0.21); note(o, t, L, [[0, 2.15 * b], [0.6, 2.5 * b], [1, 2.3 * b]], g, { burr: [rnd(68, 92), 210] }); }
    else if (r < 0.88) { L = rnd(0.17, 0.23); note(o, t, L, [[0, 2.0 * b], [0.3, 2.7 * b], [0.55, 2.3 * b], [1, 2.9 * b]], g); }
    else { L = 0.045; note(o, t, L, [[0, 4.1 * b], [1, 2.6 * b]], g * 0.75, { att: 0.004, rel: 0.02 }); }
    t += L + rnd(0.025, 0.1);
  }
  return norm(o.slice(0, min(o.length, floor((t + 0.05) * SR))), 0.85);
}
/** 아기새: 밥 달라고 짧고 높게 */
export function chick() { const n = 3 + floor(random() * 4), o = buf(n * 0.17 + 0.1), f = rnd(4300, 5000); for (let i = 0; i < n; i++) note(o, 0.01 + i * 0.165 + rnd(0, 0.03), rnd(0.055, 0.085), [[0, f * 0.86], [0.35, f * rnd(1.05, 1.16)], [1, f * 0.8]], rnd(0.6, 1), { att: 0.006, rel: 0.03, h2: 0.14 }); return norm(o, 0.8); }
/** 멀리서 들리는 다른 새들 */
export function far(kind) {
  if (kind === 'tit') { const n = 3 + floor(random() * 3), o = buf(n * 0.36 + 0.2), f = rnd(0.95, 1.06); for (let i = 0; i < n; i++) { note(o, i * 0.36 + 0.01, 0.11, [[0, 5100 * f], [1, 4900 * f]], 0.8); note(o, i * 0.36 + 0.15, 0.15, [[0, 3750 * f], [1, 3650 * f]], 1); } return norm(o, 0.8); }
  if (kind === 'finch') { const o = buf(2.3); let t = 0.02, f = rnd(4500, 5000), L = 0.12; for (let i = 0; i < 13; i++) { note(o, t, L * 0.72, [[0, f * 1.12], [1, f * 0.82]], 0.5 + i * 0.04); t += L; L = max(0.085, L * 0.965); f *= 0.95; } note(o, t + 0.02, 0.12, [[0, 2300], [0.5, 3900], [1, 2700]], 1); note(o, t + 0.17, 0.16, [[0, 3600], [1, 2100]], 0.9); return norm(o, 0.8); }
  const n = 2 + floor(random() * 3), o = buf(n * 1.35 + 0.2), f = rnd(0.96, 1.05); for (let i = 0; i < n; i++) { note(o, i * 1.35 + 0.02, 0.2, [[0, 640 * f], [0.3, 668 * f], [1, 650 * f]], 1, { att: 0.03, rel: 0.08, h2: 0.1 }); note(o, i * 1.35 + 0.45, 0.34, [[0, 515 * f], [0.3, 533 * f], [1, 522 * f]], 0.9, { att: 0.04, rel: 0.14, h2: 0.1 }); } return norm(o, 0.8); // 뻐꾸기
}
/** 바람에 잎이 스치는 바탕 소리(이음매 없이 되풀이) */
export function leaves() {
  const L = 9, N = L * SR, X = SR, x = filter(filter(filter(noise(L + 1), 'hp', 140, 0.5), 'lp', 950, 0.5), 'lp', 2300, 0.5), lo = filter(noise(L + 1), 'lp', 240, 0.5), p = [rnd(0, 6), rnd(0, 6), rnd(0, 6)], o = new Float32Array(N); // 바람결은 9초마다 제자리로 돌아오는 사인으로
  for (let i = 0; i < x.length; i++) { const u = (2 * PI * i) / N, g = 0.66 + 0.16 * sin(u + p[0]) + 0.1 * sin(2 * u + p[1]) + 0.06 * sin(5 * u + p[2]); x[i] = x[i] * g * g + lo[i] * 0.5 * g; }
  for (let i = 0; i < N; i++) o[i] = i < X ? x[i] * sqrt(i / X) + x[N + i] * sqrt(1 - i / X) : x[i]; let m = 0; for (const v of o) m = max(m, abs(v)); for (let i = 0; i < N; i++) o[i] *= 0.7 / m; return o;
}
/** 바람결 한 번에 나뭇잎이 사락거리는 소리: 잎끼리 살짝 스치는 소리 수백 개가 밀려왔다 잦아듦 */
export function rustle() {
  const L = rnd(2.6, 4), o = buf(L + 0.1), pk = rnd(0.3, 0.45), n = floor(L * 260), r = [rnd(5, 8), rnd(0, 6), rnd(11, 15), rnd(0, 6)];
  const env = (u) => (u < pk ? ss(u, 0, pk) : 1 - ss(u, pk, 1)) ** 1.3, flutter = (t) => 0.62 + 0.24 * sin(t * r[0] + r[1]) + 0.14 * sin(t * r[2] + r[3]); // 가지가 흔들리는 박자
  for (let i = 0; i < n; i++) { const u = random(), g = env(u) * flutter(u * L); if (g > 0.02) grain(o, u * L, rnd(900, 3000), rnd(0.003, 0.009), g * rnd(0.5, 1)); }
  const b = filter(filter(noise(L), 'bp', 1300, 0.5), 'lp', 2600); for (let i = 0; i < b.length; i++) b[i] *= env(i / b.length) * flutter(i / SR); mix(o, b, 0.4);
  return norm(filter(filter(o, 'lp', 3200, 0.5), 'hp', 300), 0.8);
}
/** 숲의 울림: 나무 사이를 돌아오는 짧은 메아리. 뒤로 갈수록 어두워짐 */
export function woods() { const L = 1.5, o = buf(L); let y = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, a = 0.34 * exp(-t * 2.2) + 0.03; y += a * ((random() * 2 - 1) * (random() < 0.12 + t ? 1.6 : 0.25) - y); o[i] = t < 0.012 ? 0 : y * exp(-t * 4.6); } filter(o, 'hp', 220); return norm(o, 0.5); }

// ── 놀이에서 나는 소리. 모두 나무, 잎, 물, 열매처럼 숲에 있는 것에서 가져온 소리다.
/** 나무 막대(마림바) 한 음 */
const bar = (o, at, f, g = 1, tau = 0.22) => { ping(o, at, f, tau, g); ping(o, at, f * 3.93, tau * 0.22, g * 0.28); ping(o, at, f * 9.2, 0.008, g * 0.12); };
const tune = (L, l, tau) => { const o = buf(L); for (const [at, f, g] of l) bar(o, at, f, g ?? 1, tau); return norm(o, 0.8); };
/** 짚이나 나뭇가지가 삐걱: 짧은 마찰이 점점 빨라짐 */
const creak = (L, f, up) => { const o = buf(L + 0.05); let t = 0.01, d = 0.026; while (t < L) { grain(o, t, f * rnd(0.85, 1.15) * (1 + up * t / L), 0.0035, rnd(0.4, 1)); ping(o, t, f * 0.42 * (1 + up * t / L), 0.006, 0.35); t += d * rnd(0.7, 1.3); d *= 0.955; } return o; };
const shush = (L, lo, hi, e) => { const x = filter(filter(noise(L), 'hp', lo), 'lp', hi); for (let i = 0; i < x.length; i++) x[i] *= e(i / x.length); return x; };
export const GAME = {
  tap: [0.3, () => { const o = buf(0.12); for (const [f, t, g] of [[520, 0.018, 1], [1180, 0.008, 0.5], [2300, 0.004, 0.25]]) ping(o, 0.001, f, t, g); return norm(o); }],
  right: [0.34, () => tune(0.9, [[0, 659], [0.09, 784], [0.18, 1047, 0.9]])],
  no: [0.26, () => tune(0.6, [[0, 392, 0.8], [0.16, 349, 0.7]], 0.14)],
  win: [0.36, () => tune(2.2, [[0, 523], [0.12, 659], [0.24, 784], [0.36, 1047], [0.62, 784, 0.8], [0.74, 1047, 1], [0.74, 659, 0.6]], 0.34)],
  star: [0.2, () => tune(0.7, [[0, 1319, 0.8], [0.07, 1760, 0.7]], 0.2)],
  'open-basket': [0.3, () => { const o = creak(0.32, 1500, 0.5); mix(o, shush(0.2, 900, 5000, (u) => sin(PI * u) ** 2), 0.3, 0.05); return norm(o); }],
  'open-pot': [0.26, () => { const o = buf(0.6); for (const [f, t, g] of [[1240, 0.07, 1], [2010, 0.05, 0.6], [3420, 0.03, 0.35], [610, 0.03, 0.5]]) { ping(o, 0.002, f, t, g); ping(o, 0.09, f * 1.01, t * 0.7, g * 0.35); } mix(o, shush(0.22, 1200, 5200, (u) => sin(PI * u)), 0.22, 0.02); return norm(o); }],
  'open-leaves': [0.42, () => { const o = buf(0.7); for (let i = 0; i < 90; i++) { const u = random(); grain(o, u * 0.6, rnd(1300, 5200), rnd(0.002, 0.007), rnd(0.3, 1) * sin(PI * u ** 0.6)); } mix(o, shush(0.55, 700, 4200, (u) => sin(PI * u ** 0.6) ** 2), 0.4); return norm(o); }],
  nut: [0.34, () => { const o = buf(0.5); [0, 0.11, 0.185, 0.235, 0.27].forEach((t, i) => { const g = 0.72 ** i; ping(o, t + 0.002, 900 * rnd(0.95, 1.05), 0.012, g); ping(o, t + 0.002, 2100, 0.005, g * 0.5); ping(o, t + 0.002, 330, 0.014, g * 0.7); }); return norm(o); }],
  roll: [0.36, () => { const o = buf(1.6); let t = 0, d = 0.075; while (t < 1.45) { grain(o, t, rnd(300, 800), 0.006, 0.9 * (1 - t / 1.6)); ping(o, t, rnd(170, 230), 0.012, 0.5 * (1 - t / 1.6)); t += d * rnd(0.8, 1.2); d *= 1.03; } mix(o, shush(1.5, 400, 2600, (u) => (1 - u) * 0.5), 0.35); return norm(o); }],
  thunder: [0.55, () => { const L = 3.2, o = buf(L), a = filter(filter(noise(L), 'lp', 170, 0.6), 'lp', 260), hit = [0, 0.28, 0.7, 1.25].map((t) => [t + rnd(0, 0.08), rnd(0.5, 1), rnd(0.22, 0.5)]); hit[0][1] = 1; for (let i = 0; i < a.length; i++) { const t = i / SR; let e = 0; for (const [s, g, w] of hit) if (t > s) e += g * ss(t, s, s + 0.03) * exp(-(t - s) / w); a[i] *= e; } mix(o, a, 1); return norm(filter(o, 'hp', 38), 0.9); }],
  rain: [0.2, () => { const L = 3, o = shush(L, 900, 5200, (u) => ss(u, 0, 0.15) * (1 - ss(u, 0.75, 1)) * 0.5); for (let i = 0; i < 240; i++) { const u = random(); ping(o, u * (L - 0.1), rnd(900, 2600), 0.006, rnd(0.1, 0.45) * ss(u, 0, 0.15) * (1 - ss(u, 0.75, 1))); } return norm(o); }],
  pop: [0.3, () => { const o = buf(0.25); note(o, 0, 0.12, [[0, 330], [1, 820]], 1, { att: 0.004, rel: 0.04 }); grain(o, 0.002, 1800, 0.004, 0.8); return norm(o); }],
  boo: [0.3, () => { const o = buf(0.6); mix(o, grass(0.8), 0.8); note(o, 0.04, 0.26, [[0, 380], [0.5, 900], [1, 1150]], 0.7, { att: 0.01, rel: 0.09 }); return norm(o); }],
  hearts: [0.22, () => tune(1.2, [[0, 784], [0.1, 988], [0.2, 1175], [0.3, 1568, 0.8]], 0.26)],
  draw: [0.3, () => { const o = buf(1.5); let t = 0; while (t < 1.35) { const L = rnd(0.1, 0.2), x = shush(L, 1500, 4800, (u) => sin(PI * u) ** 0.8); for (let i = 0; i < x.length; i++) x[i] *= 0.7 + 0.3 * sin(i * 0.09 + random()); mix(o, x, rnd(0.5, 1), t); t += L + rnd(0.02, 0.07); } return norm(o); }],
  bloom: [0.24, () => { const o = buf(0.8); mix(o, shush(0.45, 500, 3200, (u) => sin(PI * u) ** 2), 0.5); note(o, 0.05, 0.5, [[0, 520], [1, 880]], 0.5, { att: 0.12, rel: 0.25 }); return norm(o); }],
  yum: [0.34, () => { const o = buf(0.75); [0, 0.2, 0.4].forEach((t, i) => { mix(o, shush(0.09, 500, 2600, (u) => sin(PI * u) ** 1.5), 0.8, t); note(o, t, 0.09, [[0, 420 + i * 40], [1, 300]], 0.45, { att: 0.01, rel: 0.03 }); }); return norm(o); }],
  whoosh: [0.2, () => shush(1.7, 180, 1100, (u) => sin(PI * u) ** 2)],
  lap: [0.22, () => { const o = buf(1.1); for (let i = 0; i < 5; i++) note(o, i * 0.19 + rnd(0, 0.03), 0.07, [[0, rnd(500, 650)], [1, rnd(900, 1200)]], rnd(0.5, 1), { att: 0.006, rel: 0.03 }); return norm(o); }],
  leaf: [0.3, () => { const o = shush(0.7, 300, 2600, (u) => sin(PI * u ** 0.6) ** 2); return norm(o); }],
};
