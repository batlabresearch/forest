// 나비: 나는 이 꽃이 좋은데, 나비는 어떤 꽃을 좋아할까? (만 3세 나와 다른 취향, 만 4세 저마다 다른 두 나비)
import { K, V } from '../kit.js';
import { flower } from '../props.js';
import { el, ICON } from '../ui.js';
import { pick, shuffle } from '../data.js';
const KINDS = ['red', 'yellow', 'blue', 'pink', 'white', 'purple']; let all = {}, plan = [], S;
const head = (f) => V(f.g.position.x, f.g.position.y + f.head, f.g.position.z), aim = (f) => ({ id: f.kind, f, r: 0.95, p: () => V(f.g.position.x, f.g.position.y + f.top * 0.62, f.g.position.z) });
export const gift = {
  bye: 'Ask your family which snack they like best!',
  start(lv) { plan = shuffle(lv === 1 ? ['other', 'other', 'same'] : ['other', 'other', 'other']); if (plan[0] === 'same') plan = ['other', 'same', 'other']; },
  scene(lv, i) {
    const f = shuffle(KINDS).slice(0, lv + 1), X = lv === 1 ? [-1.9, 2.3] : [-3.1, 0.2, 3.5]; S = { lv, how: plan[i], fl: f.map((k, j) => K.add((all[k] ??= flower(k, 1.95)), X[j], 2.7)), b: K.cast.flies.slice(0, lv) };
    S.b.forEach((b, j) => K.hang(b, V(j ? 7.5 : -7.2, 4.6, 2.6), { size: SIZE(b) })); K.look({ t: V(0.2, 1.75, 2.7), half: 5.0, high: 2.9, el: 0.2 }, true);
  },
  guide() { return [{ say: 'Everyone likes different things.', at: () => S.fl.map((f) => K.at(head(f))) }, { say: 'Watch the butterfly, and pick a present it likes.', at: () => K.at(aim(S.fl[0]).p()), tap: true }]; },
  async play() {
    const { fl, b, lv, how } = S, mine = (await (async () => { const t = K.tap(fl.map(aim)); K.say('Which flower do you like?'); return t; })()).f; K.sfx.hearts(); K.pop(head(mine), 'heart', 3); K.pin(el(`<div class="mine">${ICON.heart}</div>`), () => V(mine.g.position.x + 0.62, mine.g.position.y + 0.55, mine.g.position.z)); await K.say('You like this one!');
    const others = shuffle(fl.filter((f) => f !== mine)), love = lv === 1 ? [how === 'same' ? mine : others[0]] : shuffle([others[0], pick([mine, others[1]])]); S.love = love;
    for (const [j, q] of b.entries()) { await K.say(j ? 'Now watch the other butterfly.' : 'Now watch the butterfly.'); await taste(q, love[j], lv === 1 ? fl : shuffle([love[j], pick(fl.filter((f) => f !== love[j]))])); }
    await K.say("Let's give the butterfly a present."); const turn = lv === 1 ? [0] : shuffle([0, 1]), given = [];
    for (const j of turn) {
      const q = b[j], want = love[j], left = fl.filter((f) => !given.includes(f)); await Promise.all([hop(q, V(0.2, 3.75, 3.9)), ...b.filter((x) => x !== q).map((x) => hop(x, V(b.indexOf(x) ? 5.0 : -4.6, 3.9, 2.2)))]);
      await K.ask(lv === 1 ? 'Which flower does the butterfly want?' : 'Which flower does this butterfly want?', left.map(aim), want.kind, async (c, n) => {
        await hop(q, over(c.f)); await no(q); if (lv === 2 && love[1 - j] === c.f) await K.say('That is for the other butterfly.'); else if (c.f === mine) await K.say('That is the one you like.'); else await K.say('This butterfly did not like that one.'); await K.say('What did the butterfly like?'); if (n > 1) await taste(q, want, [want]); await hop(q, V(0.2, 3.75, 3.9));
      });
      const g = want.g, a = g.position.clone(); K.sfx.leaf(); await K.arc(g, V(0.2, 2.0, 3.8), 0.9, 0.5); K.sfx.hearts(); K.pop(q.p.clone(), 'heart', 6); joy(q); await K.say('This is my favorite flower!'); given.push(want); if (turn.length > 1) { await K.tween(0.6, (k) => { g.position.set(j ? 5.6 : -5.2, a.y, 2.0).lerp(V(0.2, 2.0, 3.8), 1 - k); }); }
    }
    if (lv === 1) await K.say(love[0] === mine ? 'You both like the same flower.' : 'You and the butterfly like different flowers.'); else await K.say('Everyone likes different things.');
  },
};
const SIZE = (b) => 1.75 * 0.36 / (b.S / b.w.scale.x) * (b.i ? 0.92 : 1), over = (f) => head(f).add(V(0, 0.62, 0.45));
const hop = (q, p, v = 6.5) => K.act(q, function* () { yield* q.go(p, v, { stay: true, low: 0.05, soft: 0.6 }); });
/** 싫음: 꽃 앞에서 물러나 좌우로 젓는다 */
const no = (q) => K.act(q, function* () { const a = q.p.clone(); let t = 0; q.flying = true; while (t < 1.15) { t += q.dt; q.p.set(a.x + Math.sin(t * 13) * 0.32, a.y + Math.min(t, 0.7) * 0.75, a.z + Math.min(t, 0.7) * 0.5); q.vel.set(Math.cos(t * 13) * 3.4, 0.4, 0); yield; } q.vel.set(0, 0, 0); });
/** 좋음: 꽃 둘레를 빙글빙글 돈다 */
const joy = (q, sec = 1.8) => K.act(q, function* () { const a = q.p.clone(); let t = 0; q.flying = true; while (t < sec) { t += q.dt; const w = t / sec * Math.PI * 4; q.p.set(a.x + Math.sin(w) * 0.85, a.y + Math.sin(w * 2) * 0.2, a.z + (1 - Math.cos(w)) * 0.35); q.vel.set(Math.cos(w) * 2.6, Math.cos(w * 2), 0); yield; } });
/** 꽃을 하나씩 들러 보고, 좋아하는 꽃에서만 기뻐한다 */
async function taste(q, love, fl) { for (const f of shuffle(fl)) { await hop(q, over(f)); await K.wait(0.15); if (f === love) { K.sfx.hearts(); K.pop(head(f), 'heart', 5); await Promise.all([joy(q), K.say('I love this one!')]); } else { K.sfx.no(0.5); await Promise.all([no(q), K.say('No, thank you.')]); } } }
