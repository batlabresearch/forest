// 꿀벌: 지도를 보고 진짜 숲에서 꽃 찾기 (만 3세 색나무 지도, 만 4세 앞과 뒤가 있는 하늘 지도)
import { K, V } from '../kit.js';
import { tree, bud, mushroom, log, flower } from '../props.js';
import { ui, el, $ } from '../ui.js';
import { pick, shuffle } from '../data.js';
const { PI } = Math, COL = { yellow: '#f7c62e', green: '#63b33c', red: '#e2452f', pink: '#ff9cc4' }, DARK = { yellow: '#d9960f', green: '#3d8a34', red: '#a92626', pink: '#e0608f' };
let trees = {}, buds, marks, plan = [], S;
const X0 = -6, X1 = 6.4, Z0 = -0.9, Z1 = 6.6, mx = (x) => (x - X0) / (X1 - X0) * 124, my = (z) => (z - Z0) / (Z1 - Z0) * 75;
const HONEY = (x, y) => `<g class="goal" transform="translate(${x} ${y})"><g>${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="0" cy="-5" rx="2.9" ry="4.3" transform="rotate(${a})" fill="#ffb01f" stroke="#a85f00" stroke-width=".7"/>`).join('')}<circle r="3" fill="#fff0b8" stroke="#a85f00" stroke-width=".7"/></g></g>`;
/** 하늘에서 내려다본 그림. 위쪽이 먼 곳 */
function draw() {
  const f = (o) => [mx(o.g.position.x), my(o.g.position.z)], p = []; for (const o of S.things) { const [x, y] = f(o); if (o.id === 'tree') p.push(`<path d="M${x - 1.6} ${y + 7}h3.2v6h-3.2z" fill="#8a5c38"/><circle cx="${x}" cy="${y}" r="9.5" fill="${COL[o.kind]}" stroke="${DARK[o.kind]}" stroke-width="1.4"/><path d="M${x - 5} ${y - 2}q3-4 6-1M${x - 1} ${y + 4}q3 2 6-1" stroke="${DARK[o.kind]}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`); if (o.id === 'mushroom') p.push(`<circle cx="${x}" cy="${y}" r="7.5" fill="#e2452f" stroke="#9c2217" stroke-width="1.3"/>${[[0, 0], [-4, -2], [3.5, -3.5], [4, 2.5], [-2, 4.5]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="1.5" fill="#fff"/>`).join('')}`); if (o.id === 'log') p.push(`<rect x="${x - 13}" y="${y - 7}" width="26" height="14" rx="3" fill="#a9744a" stroke="#6b4022" stroke-width="1.3"/><path d="M${x - 9} ${y - 3}h14M${x - 6} ${y}h16M${x - 10} ${y + 3}h12" stroke="#6b4022" stroke-width="1" stroke-linecap="round"/>`); if (o.id === 'flower') p.push(`<g transform="translate(${x} ${y})">${[...Array(9)].map((_, i) => `<ellipse cx="0" cy="-6" rx="2.6" ry="4.2" transform="rotate(${i * 40})" fill="#ff7fb6" stroke="#c43a7c" stroke-width=".7"/>`).join('')}<circle r="3.4" fill="#ffd24a"/></g>`); }
  const [gx, gy] = f(S.goal); return `<div id="map"><svg viewBox="0 0 124 75"><path d="M3 5Q30 1 62 3T121 4Q123 38 121 71 92 74 60 72T3 71Q1 38 3 5Z" fill="#fbeec6" stroke="#a7783d" stroke-width="2"/><path d="M8 12Q62 5 116 12V64Q62 70 8 64Z" fill="#cfe39a"/>${p.map((h, i) => `<g class="ink" style="animation-delay:${0.25 + i * 0.45}s">${h}</g>`).join('')}<g class="ink" style="animation-delay:${0.4 + p.length * 0.45}s">${HONEY(gx, gy)}</g></svg></div>`;
}
const aim = (b) => ({ id: b.n, b, r: 1.0, p: () => V(b.g.position.x, b.g.position.y + 0.95, b.g.position.z) });
export const map = {
  bye: 'Draw a map of your room with your family!',
  start(lv) { plan = lv === 1 ? [3, 3, 3] : shuffle([['mushroom', 'log'], ['log', 'flower'], ['mushroom', 'flower']]); S = { last: -1 }; },
  scene(lv, i) {
    const bee = K.cast.bee, last = S.last; buds ??= [0, 1, 2, 3, 4].map((n) => Object.assign(bud(), { n })); buds.forEach((b) => { b.want = b.k = 0; b.honey.visible = false; }); S = { bee, lv, last, things: [], spots: [] }; const T = (o, x, z, yaw) => { K.add(o, x, z, 0, yaw); S.things.push(o); return o; }, B = (x, z, why) => { const b = buds[S.spots.length]; K.add(b, x, z); b.why = why; S.spots.push(b); };
    if (lv === 1) { shuffle(Object.keys(COL)).slice(0, 3).forEach((c, j) => { const x = -3.7 + j * 3.95; T((trees[c] ??= tree(c)), x, 1.5); B(x + 0.15, 3.15, `It was under the ${c} tree.`); }); } else {
      marks ??= { mushroom: mushroom('#e2452f', 1.0), log: log(0.7, 2.7), flower: flower('pink', 1.9) }; const l = shuffle(plan[i]), put = { mushroom(x) { T(marks.mushroom, x, 3.0); B(x, 5.0, 'It was in front of the mushroom.'); B(x, 1.0, 'It was behind the mushroom.'); }, log(x) { T(marks.log, x, 3.0, PI / 2); B(x, 5.0, 'It was in front of the log.'); B(x, 1.0, 'It was behind the log.'); }, flower(x) { T(marks.flower, x, 3.0); B(x + (x > 0 ? 1.35 : -1.35), 3.1, 'It was next to the big flower.'); } }; put[l[0]](-2.7); put[l[1]](3.1);
      if (i === 2) { const c = 'yellow'; T((trees[c] ??= tree(c)), 0.2, 0.2); B(0.3, 1.9, 'It was under the yellow tree.'); }
    }
    let n; do n = (Math.random() * S.spots.length) | 0; while (n === last); S.last = n; S.goal = S.spots[n]; K.hang(bee, V(6.8, 4.6, 3.5), { size: 1.15, yaw: -0.6 }); K.look({ t: V(0.2, lv === 1 ? 2.05 : 1.5, 2.6), half: 5.6, high: 3.9, el: lv === 1 ? 0.26 : 0.46 }, true);
  },
  guide(lv) { const m = () => { const r = $('#map')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { x: innerWidth * 0.8, y: 120 }; }; return [{ say: 'This is the map of the bee.', at: () => { if (!$('#map')) { $('#layer').append(el(draw())); K.sfx.draw(); } return m(); } }, ...(lv === 2 ? [{ say: 'This map looks down from the sky.', at: m }] : []), { say: 'Look at the map, and tap the same place in the forest.', at: () => [m(), K.at(aim(S.goal).p())], tap: true }]; },
  async play() {
    const { bee, goal } = S, fly = (p, v = 3) => K.act(bee, function* () { yield* bee.go(p, v, { stay: true, low: 0.02 }); bee.flying = false; bee.want = 0; yield* bee.wait(0.2); }), home = () => (K.cam.aspect < 1 ? V(4.3, 4.3, 3.6) : V(1.5, 3.7, 3.9)); K.face(bee, 'happy');
    await Promise.all([K.say('The bee found a honey flower.'), fly(home())]); if (!$('#map')) { $('#layer').append(el(draw())); K.sfx.draw(); } await K.say('This is the map of the bee.');
    const onto = (b) => V(b.g.position.x, b.g.position.y + 1.62, b.g.position.z + 0.5);
    await K.ask('Where is the honey flower?', S.spots.map(aim), goal.n, async ({ b }) => { await fly(onto(b), 5); b.want = 1; K.sfx.bloom(); await K.wait(0.7); await K.say('There is no honey here.'); b.want = 0; $('#map').classList.add('look'); fly(home(), 4); await K.say('Look at the map again.'); await K.wait(0.5); $('#map')?.classList.remove('look'); });
    await fly(onto(goal), 5); goal.want = 1; goal.honey.visible = true; K.sfx.bloom(); await K.wait(0.7); K.pop(goal.g.position.clone().add(V(0, 2, 0)), 'heart'); await K.say('You found it!'); K.sfx.yum(); await K.say('Yum, yum!'); $('#map').classList.add('look'); await K.say(goal.why); await K.wait(0.5);
  },
};
