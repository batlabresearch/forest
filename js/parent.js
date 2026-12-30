// 부모 화면(한국어, 소리 내어 읽지 않음). 톱니바퀴를 1.5초 누르고 있으면 열린다.
import { store } from './store.js';
import { AGES, ABOUT } from './stages.js';
import { say } from './voice.js';
import { wake } from './sound.js';
import { langRows, langTap, lang, setLang } from './lang.js';
import { hub, me, toMarket } from './hub.js';
import { day, LIMITS, setLimit, wakeUp } from './day.js';
const dlg = document.getElementById('parent'), esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const seg = (id, list, val) => `<div class="seg" id="${id}" role="group">${list.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === val}">${t}</button>`).join('')}</div>`;
const MIX = [0, '섞기'], LIST = [...AGES.map((t, i) => [i + 1, t]), MIX], show = (s) => (s === 0 ? 0 : Math.min(s, 2));
export function openParent(after) {
  let next = null; const keys = Object.keys(ABOUT);
  const draw = () => {
    const same = keys.every((k) => show(store.stage[k]) === show(store.stage[keys[0]])) ? show(store.stage[keys[0]]) : null, older = keys.some((k) => store.stage[k] > 2);
    dlg.innerHTML = `<div class="sheet"><header><h2>부모 화면</h2><button type="button" id="p-close">닫기</button></header>
    ${hub ? `<section><h3>아이디</h3><div class="row"><span><b>${esc(me?.name)}</b></span><button type="button" id="p-market">아이디 바꾸기</button></div><p>아이디는 Rabbit Market에서 한 번에 만들고 고칩니다. 다섯 앱이 같은 아이디를 씁니다. <strong>아래 설정은 이 아이디에만 적용됩니다.</strong></p></section>` : ''}
    <section><h3>하루 사용 시간</h3>${seg('p-limit', LIMITS, store.limit)}<p>오늘 ${Math.round(day().used / 60)}분 썼습니다. 시간이 되어도 하던 놀이는 마친 뒤 숲속 친구들이 잠듭니다. 다음 날에는 처음부터 다시 셉니다.</p>${day().asleep ? '<div class="row"><span>지금은 자고 있습니다. 깨우면 5분 더 놉니다.</span><button type="button" id="p-wake">깨우기</button></div>' : ''}</section>
    <section><h3>나이별 단계</h3>${seg('p-age', LIST, same)}<p>나이를 누르면 다섯 놀이가 모두 그 단계로 바뀝니다. 놀이마다 따로 고를 수도 있습니다. 섞기로 두면 놀 때마다 두 단계 가운데 하나가 나옵니다. 만 5~7세 단계는 아직 없습니다.${older ? ' 지금은 만 5세 이상으로 골라 둔 놀이가 있어서 만 4세 놀이가 나옵니다.' : ''}</p>
    ${keys.map((k) => { const [name, what, list] = ABOUT[k], s = show(store.stage[k]); return `<div class="game"><div class="row"><span>${name}<small>${what}</small></span>${seg('s-' + k, LIST, s)}</div><p>${s ? list[s - 1] : list.join(' ')}</p><p class="count">지금까지 ${store.done[k]}번 놀았습니다.</p></div>`; }).join('')}</section>
    <section><h3>함께 하면 좋은 것</h3><p>놀이가 끝나면 앱이 집에서 해 볼 것을 하나 말해 줍니다. "토토는 왜 거기를 찾았을까?", "너라면 어떤 마음일까?"처럼 까닭을 물어봐 주시면 좋습니다. 틀려도 괜찮은 놀이입니다. 남의 생각을 짐작하는 일은 만 4세 앞뒤로 천천히 자라고, 아이마다 때가 많이 다릅니다. 이 놀이의 결과로 발달을 판단할 수는 없습니다.</p></section>
    <section><h3>언어</h3>${langRows('동물과 물건 이름을')}</section>
    <section><h3>소리</h3>${[['en', '영어'], ['ko', '한국어'], ['zh', '중국어']].map(([l, t]) => `<div class="row"><span>${t} 음성</span><button type="button" data-l="${l}">들어 보기</button></div>`).join('')}<div class="row"><span>숲 소리와 효과음</span>${seg('p-sound', [[true, '켜기'], [false, '끄기']], store.sound)}</div></section>
    <footer>숲과 동물, 효과음은 이 앱을 위해 직접 만들었습니다. 글꼴: Quicksand, Jua, ZCOOL KuaiLe, Noto Sans KR (OFL). 3D: three.js (MIT). 음성: Qwen3-TTS (설명, Apache 2.0), Matcha-TTS와 Baker 음성 자료 (중국어 이름, 비상업용)로 만든 합성 음성.</footer></div>`;
  };
  draw(); dlg.showModal(); const was = lang.say;
  dlg.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return; const g = b.parentElement.id, v = b.dataset.v, again = () => { store.save(); const y = dlg.scrollTop; draw(); dlg.scrollTop = y; };
    if (b.id === 'p-close') return dlg.close(); if (b.id === 'p-market') { next = toMarket; return dlg.close(); }
    if (langTap(b)) return again(); if (b.id === 'p-wake') { wakeUp(); return again(); }
    if (b.dataset.l) { wake(); const now = lang.say, l = b.dataset.l; if (now !== l) lang.say = l; const p = say("Let's play together!"); await p; if (lang.say === l) lang.say = now; return; }
    if (g === 'p-age') for (const k of keys) store.stage[k] = +v; else if (g.startsWith('s-')) store.stage[g.slice(2)] = +v; else if (g === 'p-limit') setLimit(+v); else if (g === 'p-sound') store.sound = v === 'true'; else return; again();
  };
  dlg.onclose = () => { dlg.innerHTML = ''; next?.(); after?.(); };
}
/** A button for parents: keep the finger on it for 1.5 seconds. The ring starts at once and fills fast, then slowly, so that even a short tap shows that one has to go on pressing.
 *  short(): the finger was lifted too early. The ring itself is drawn by common.css, from --fill. */
export function holdButton(b, fn, short) {
  const MS = 1500, full = t => .55 * (1 - Math.exp(-12 * t)) + .45 * t; let timer = 0, from = 0, now = 0, turn = 0;
  const show = v => { now = v; b.style.setProperty('--fill', `${(v * 100).toFixed(1)}%`); b.classList.toggle('gauge', v > 0); };
  const fill = () => { if (!timer) return; show(Math.min(1, full((performance.now() - from) / MS))); turn = requestAnimationFrame(fill); };
  const drain = () => { cancelAnimationFrame(turn); const t0 = performance.now(), v = now, down = () => { if (timer) return; const k = Math.min(1, (performance.now() - t0) / 420); show(v * (1 - k * k)); if (k < 1) turn = requestAnimationFrame(down); }; down(); };
  // The page that opens lies under the finger that is still down: the click that comes when it is lifted belongs to the button, not to the new page (a click beside a dialog closes it).
  const lifted = () => { const eat = e => { e.stopPropagation(); e.preventDefault(); }, up = () => setTimeout(() => removeEventListener('click', eat, true), 80); addEventListener('click', eat, { capture: true, once: true }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, up, { capture: true, once: true }); };
  const stop = () => { const early = !!timer; clearTimeout(timer); timer = 0; b.classList.remove('held'); return early; };
  b.onpointerdown = () => { stop(); cancelAnimationFrame(turn); b.classList.add('held'); from = performance.now(); timer = setTimeout(() => { stop(); cancelAnimationFrame(turn); show(0); lifted(); fn(); }, MS); show(.06); fill(); };
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => { if (stop()) { drain(); short?.(); } };
  b.onkeydown = e => { if (e.key === 'Enter') fn(); };
}
