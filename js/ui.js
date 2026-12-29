// 숲 위에 놓이는 화면 요소: 집 단추, 그림 고르기, 생각 구름, 지도, 하트.
import * as THREE from 'three';
import { pics } from './pics.js';
export const $ = (s) => document.querySelector(s); const layer = $('#layer'), v = new THREE.Vector3();
export const el = (h, fn) => { const t = document.createElement('template'); t.innerHTML = h.trim(); const e = t.content.firstChild; if (fn) e.addEventListener('click', fn); return e; };
export const HAND = '<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M38 14a11 11 0 0 1 22 0v42l4-1a9 9 0 0 1 12 5 9 9 0 0 1 13 7c4 1 7 5 7 10 0 28-9 47-36 47-20 0-28-11-36-27L9 74c-4-9 6-16 14-9l15 14Z" fill="#fff" stroke="#2b3a1c" stroke-width="6" stroke-linejoin="round"/><path d="M60 56v16M76 60v14M89 68v10" stroke="#2b3a1c" stroke-width="5" stroke-linecap="round"/></svg>';
const HEART = '<svg viewBox="0 0 100 100"><path d="M50 88C10 60 6 38 12 26 20 10 42 12 50 30 58 12 80 10 88 26 94 38 90 60 50 88Z" fill="#ff5b7c" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>', STAR = '<svg viewBox="0 0 100 100"><path d="m50 8 12 27 29 3-22 20 7 29-26-15-26 15 7-29L9 38l29-3Z" fill="#ffc62e" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>';
export const ICON = { heart: HEART, star: STAR };
/** 숲의 자리를 화면 자리로 */
export const at = (p, cam) => { v.copy(p).project(cam); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, out: v.z > 1 }; };
export const ui = {
  /** 그림 가운데 하나 고르기. 맞은 것을 고르면 끝나고, 아니면 no(id, 몇 번째 실수) 를 부른다. photo: 숲을 찍은 가로 그림 */
  choose(ids, right, no, { photo = false, keep = false } = {}) {
    let n = 0, busy = false; const p = el(`<div id="pick" class="${photo ? 'photo' : ''}"></div>`);
    const done = new Promise((r) => { for (const id of ids) { const b = el(`<button type="button"><img src="${pics[id]}" alt="${id}"></button>`); b.dataset.id = id; b.onclick = async () => { if (busy || p.classList.contains('done')) return; if (id === right) { p.classList.add('done'); b.classList.add('yes'); if (!keep) setTimeout(() => p.remove(), 900); r(p); } else if (!b.classList.contains('off')) { b.classList.add('off'); busy = true; p.classList.add('busy'); n++; if (n > 1) p.querySelector(`[data-id="${right}"]`).classList.add('hint'); await no(id, n); busy = false; p.classList.remove('busy'); if (ids.length === 2) b.classList.remove('off'); } }; p.append(b); } });
    p.right = right; layer.append(p); return done;
  },
  /** 머리 위 생각 구름. list: 그림 이름들 */
  think(list, cls = '') { const b = el(`<div class="think ${cls}">${list.map((k) => `<img src="${pics[k]}" alt="">`).join('')}<i></i><i></i></div>`); layer.append(b); return b; },
  /** 하트나 별이 퐁퐁 올라옴 */
  pop(p, kind = 'heart', n = 5) { for (let i = 0; i < n; i++) { const e = el(`<div class="pop">${ICON[kind]}</div>`); e.style.cssText = `left:${p.x + (i - (n - 1) / 2) * 26}px;top:${p.y - (i % 2) * 18}px;animation-delay:${i * 0.09}s`; layer.append(e); setTimeout(() => e.remove(), 1900 + i * 90); } },
  /** 세 판 가운데 몇 판째인지 */
  dots(n, of = 3) { $('#dots').replaceChildren(...(n < 0 ? [] : Array.from({ length: of }, (_, i) => el(`<i class="${i < n ? 'on' : ''}">${STAR}</i>`)))); },
  clear() { layer.replaceChildren(); },
};
