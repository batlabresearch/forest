// 놀이 시범: 말로 설명하는 동안 손이 진짜 무대를 가리켜 보인다. SKIP 으로 건너뛸 수 있다.
import { say, quiet } from './voice.js';
import { sfx } from './sound.js';
import { el, HAND } from './ui.js';
/** steps: { say, at() 손의 자리(여럿이면 차례로 가리킴), tap 누르는 시늉 } */
export async function guide(steps, dead = () => false) {
  let skip = false, step = null, t0 = 0, x = innerWidth / 2, y = innerHeight * 0.8, stop = false, n = -1; const s = el(`<div class="shield"><div class="hand">${HAND}</div><button type="button" class="skip">SKIP</button></div>`), hand = s.querySelector('.hand'); s.querySelector('.skip').onclick = () => { skip = true; sfx.tap(); quiet(); }; document.querySelector('#layer').append(s);
  const tick = () => { if (stop || !s.isConnected) return; if (step) { const t = (performance.now() - t0) / 1000, l = [step.at()].flat(), p = l[Math.floor(t / 1.1) % l.length], b = Math.floor(t / 0.9); x += (p.x - x) * 0.16; y += (p.y - y) * 0.16; if (step.tap && b !== n && b > 0) sfx.tap(0.6); n = b; const push = step.tap ? 1 - 0.13 * Math.max(0, Math.sin(t * 7)) : 1 + 0.05 * Math.sin(t * 5); hand.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${push.toFixed(3)})`; hand.classList.add('on'); } requestAnimationFrame(tick); }; tick();
  for (const st of steps) { if (skip || dead()) break; step = st; t0 = performance.now(); n = -1; await say(st.say); if (!skip) await new Promise((r) => setTimeout(r, window.__fast ? 30 : 300)); }
  stop = true; s.remove();
}
