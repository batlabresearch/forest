// 놀이마다의 나이 단계와 지금까지 논 횟수. 이 기기의 브라우저에(웹 주소에서는 아이디마다 따로) 저장된다. 저장이 막힌 곳에서는 켜 둔 동안만 기억한다.
import { KEY } from './hub.js';
/** 놀이 이름 → 그 놀이를 하는 집 */
export const HOME = { nuts: 'squirrel', nest: 'bird', heart: 'hedgehog', map: 'bee', gift: 'butterfly' };
export const GAMES = Object.keys(HOME);
const num = (x, hi) => (Number.isFinite(x) && x > 0 ? Math.min(hi, Math.floor(x)) : 0);
let raw = {}; try { raw = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* 처음이거나 저장이 막힘 */ }
/** stage: 1 만 3세, 2 만 4세, 3~5 만 5~7세(아직 4세 놀이로 한다), 0 섞기. Rabbit Market 의 부모 화면도 같은 자리에 적는다 */
export const store = {
  stage: Object.fromEntries(GAMES.map((g) => [g, Number.isFinite(raw.stage?.[g]) ? num(raw.stage[g], 5) : 1])), done: Object.fromEntries(GAMES.map((g) => [g, num(raw.done?.[g], 1e6)])), sound: raw.sound !== false,
  /** limit 하루 사용 시간(분, 0 은 제한 없음), day 오늘 쓴 시간(day.js) */
  limit: [0, 10, 15, 20, 30].includes(raw.limit) ? raw.limit : 15, day: raw.day && typeof raw.day.date === 'string' ? { ...raw.day, used: num(raw.day.used, 1e6) } : null,
  /** 이번 놀이에 쓸 단계: 1 또는 2 */
  level(g) { const s = store.stage[g]; return s === 0 ? 1 + (Math.random() * 2 | 0) : Math.min(s, 2); },
  /** 집에 쌓인 물건(도토리, 꿀 등)의 양. 여섯 번이면 가득 차고, 그다음은 다시 조금부터 */
  pile(g) { const n = store.done[g]; return n ? 0.1 + 0.9 * (((n - 1) % 6) + 1) / 6 : 0.04; },
  save() { if (!KEY) return false; try { localStorage.setItem(KEY, JSON.stringify({ ...raw, v: 1, stage: store.stage, done: store.done, sound: store.sound, limit: store.limit, day: store.day })); return true; } catch { return false; } },
};
