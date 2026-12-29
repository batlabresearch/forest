// 다람쥐: 도토리를 어디에 숨겼는지 누가 알까? (만 3세 본 친구 찾기, 만 4세 못 본 친구의 생각 알기)
import { K, V } from '../kit.js';
import { basket, pot, leaves, boulder } from '../props.js';
import { acorn } from '../critters.js';
import { pick, shuffle } from '../data.js';
const { PI } = Math, IN = { basket: 'in the basket', leaves: 'in the leaves', pot: 'in the pot' }, TO = { basket: 'to the basket', leaves: 'to the leaves', pot: 'to the pot' };
let box, nut, rock, plan = [], S;
const make = () => (box ??= { basket: basket(), leaves: leaves(), pot: pot() }), spot = (o) => o.g.position, side = (o) => (spot(o).x > 0.2 ? -1 : 1);
const cam = (jump) => K.look({ t: V(0.2, 1.35, 2.6), half: 6.0, high: 3.3, el: 0.3 }, jump);
/** 도토리를 들고 가서 넣기. 앞쪽에 서므로 숨기는 모습이 보인다 */
const beside = (o) => [spot(o).x + side(o) * 1.25, spot(o).z + 0.75];
async function reach(a, o) { const [x, z] = beside(o); await K.go(a, x, z, Math.atan2(spot(o).x - x, spot(o).z - z)); }
async function hide(a, o) { await K.open(o); a.q.carry = false; nut.g.visible = true; nut.g.position.copy(K.head(a, 0.6)); K.sfx.pop(0.5); await K.arc(nut.g, V(spot(o).x, spot(o).y + o.mouth * 0.6, spot(o).z), 0.6, 0.7); K.sfx.nut(); nut.g.visible = false; await K.open(o, false); }
async function take(a, o) { await K.open(o); nut.g.visible = true; nut.g.position.set(spot(o).x, spot(o).y + o.mouth * 0.6, spot(o).z); K.sfx.nut(0.6); await K.arc(nut.g, K.head(a, 0.6), 0.6, 0.7); nut.g.visible = false; a.q.carry = true; await K.open(o, false); }
const target = (o) => ({ id: o.id, r: o.r * 1.15, p: () => V(spot(o).x, spot(o).y + o.top * 0.5, spot(o).z) }), who = (a, id) => ({ id, a, r: 1.05, p: () => K.head(a, 0.55) });
const nutProp = () => { if (!nut) { const g = acorn(0.42); nut = { g, id: 'nut', top: 0, r: 0.4 }; } K.add(nut, 0, 3); nut.g.visible = false; };
const NAME = { momo: 'Momo', coco: 'Coco' };

export const nuts = {
  bye: 'Hide a toy at home, and play this with your family!',
  start(lv) { plan = lv === 1 ? shuffle(['sleep', 'away', 'rock']) : pick([['no', 'saw', 'no'], ['no', 'no', 'saw'], ['no', 'saw', 'no']]); },
  scene(lv, i) {
    const [toto, momo, coco] = K.cast.squirrels, B = make(), ids = shuffle(Object.keys(B)); nutProp(); rock ??= boulder(); S = { toto, momo, coco, lv, how: plan[i] };
    if (lv === 1) {
      const [a, b] = ids; K.add(B[a], -1.0, 1.9); K.add(B[b], 1.6, 1.9); S.put = B[pick([a, b])]; S.see = pick(['momo', 'coco']); S.not = S.see === 'momo' ? 'coco' : 'momo';
      const s = { momo: -1, coco: 1 }, w = 1.3; for (const id of ['momo', 'coco']) { const k = s[id], x = 0.3 + k * 4.4; K.on(S[id], x, 3.5, -k * PI / 2 + k * 0.5, { size: w }); }
      const k = s[S.not], a2 = S[S.not]; S.back = () => { if (S.how === 'sleep') { a2.act = 'idle'; a2.yaw = -k * 0.5; } if (S.how === 'away') a2.yaw = k * PI / 2 + k * 0.5; if (S.how === 'rock') a2.yaw = -k * PI / 2 + k * 0.7; }; S.back(); if (S.how === 'rock') { K.add(rock, 0.3 + k * 2.75, 3.75); rock.g.scale.setScalar(0.82); }
    } else {
      const n = i ? 3 : 2, X = n === 2 ? [-1.9, 2.3] : [-2.9, 0.3, 3.5]; X.forEach((x, j) => K.add(B[ids[j]], x, 1.7)); const l = ids.slice(0, n); S.put = B[l[0]]; S.move = B[l[1]]; const q = shuffle(l); S.put = B[q[0]]; S.move = B[q[1]]; S.all = l.map((k) => B[k]);
      K.on(coco, -20, -20); coco.q.visible = false; K.on(momo, 4.55, 4.2, -0.5, { size: 1.3 }); K.add(rock, -5.0, 2.7); rock.g.scale.setScalar(0.72);
    }
    K.on(toto, 0.3, 4.6, 0, { size: 1.3 }); toto.act = 'working'; toto.q.carry = true; cam(true);
  },
  guide(lv) { const { toto, momo, coco } = S, h = (a) => K.at(K.head(a, 0.6)); return lv === 1 ? [{ say: 'Look who is watching.', at: () => [h(momo), h(coco)] }, { say: 'Then tap the friend who saw it.', at: () => h(S[S.see]), tap: true }] : [{ say: 'Toto hides the acorn and goes away.', at: () => h(toto) }, { say: 'Then somebody moves it.', at: () => h(momo) }, { say: 'Tap the place where Toto will look first.', at: () => S.all.map((o) => K.at(target(o).p())), tap: true }]; },
  play: (lv) => (lv === 1 ? saw() : look()),
};

async function saw() {
  const { toto, see, not, how, put } = S, A = S[see], N = S[not], n = NAME[see], m = NAME[not]; K.face(A, 'happy');
  const word = { sleep: `${m} is sleeping.`, away: `${m} is looking the other way.`, rock: `${m} is behind the big rock.` }[how]; if (Math.random() < 0.5) { await K.say(`${n} is watching.`); await K.say(word); } else { await K.say(word); await K.say(`${n} is watching.`); }
  await Promise.all([K.say('Toto hides the acorn.'), (async () => { await reach(toto, put); await hide(toto, put); })()]); await K.wait(0.3); await K.go(toto, 0.3, 4.6, 0);
  const ready = async () => { K.face(A, ''); N.act = 'rest'; await Promise.all([K.turn(A, 0), K.turn(N, 0)]); }; await ready(); toto.act = 'rest';
  await K.ask('Who knows where the acorn is?', [who(S.momo, 'momo'), who(S.coco, 'coco')], see, async () => {
    await K.shake(N); await K.say({ sleep: 'I was sleeping.', away: 'I was looking the other way.', rock: 'I was behind the big rock.' }[how]); S.back(); await K.wait(1.4); await K.say('I did not see it.'); await ready(); await K.say('Who was watching?');
  });
  K.face(A, 'happy'); A.q.jump = 1; await Promise.all([K.nod(A), K.say(`${n} saw it, so ${n} knows.`)]); await reach(A, put); await take(A, put); A.act = 'working'; K.pop(K.head(A, 1.1), 'heart', 3); await K.say('I found it!');
}

async function look() {
  const { toto, momo, put, move, how } = S, saw = how === 'saw';
  await Promise.all([K.say(`Toto hides the acorn ${IN[put.id]}.`), (async () => { await reach(toto, put); await hide(toto, put); })()]); toto.act = 'rest';
  // 물 마시러 나무 뒤로 감. '봤다' 판에서는 바위 뒤로 돌아와 몰래 봄
  await Promise.all([K.say('Toto goes to drink some water.'), K.go(toto, -8.4, 0.2, null, { pass: [[-3.6, 4.6], [-6.4, 4.7], [-9.2, 3.8]] })]); toto.q.visible = false; K.sfx.lap(0.6); await K.wait(0.7);
  if (saw) { toto.q.visible = true; toto.put(-5.5, 0.6, 'ground', 1.2); await K.go(toto, -5.0, 1.75, 1.35, { gait: 0.5, sit: false }); await Promise.all([K.say('Look!'), K.wait(0.5)]); K.face(toto, 'surprised'); await K.say('Toto is peeking from behind the rock.'); }
  await Promise.all([K.say(`Momo moves the acorn ${TO[move.id]}.`), (async () => { await reach(momo, put); await take(momo, put); momo.act = 'working'; await reach(momo, move); await hide(momo, move); momo.act = 'rest'; })()]);
  await K.go(momo, 4.55, 4.2, -0.5); K.face(toto, '');
  if (saw) { await K.go(toto, -6.6, 0.4, null, { gait: 0.6 }); toto.q.visible = false; await K.wait(0.5); toto.q.visible = true; toto.put(-8.8, 3.9, 'ground', 1.5); } else { toto.q.visible = true; toto.put(-8.8, 3.9, 'ground', 1.5); }
  await Promise.all([K.say('Toto is back.'), K.go(toto, 0.3, 4.6, 0, { pass: [[-6.4, 4.8], [-3.6, 4.8]] })]); await K.say('Toto wants the acorn.');
  const right = saw ? move : put, cloud = () => K.think(toto, [put.id, 'acorn'], 1.5);
  await K.ask('Where will Toto look first?', S.all.map(target), right.id, async (c) => {
    if (saw) { await K.say('Toto was peeking.'); await K.say('Toto saw Momo move it.'); return; }
    if (c.id === move.id) { await K.say('You know where it is.'); await K.say('But does Toto know?'); } const q = cloud(); await K.say('Toto remembers this.'); await K.wait(0.6); q.off();
  });
  await reach(toto, right);
  if (saw) { await take(toto, right); K.face(toto, 'happy'); toto.act = 'working'; toto.q.jump = 1; K.pop(K.head(toto, 1.1), 'heart', 3); await K.say('I found it!'); await K.say('Toto saw Momo move it.'); return; }
  await K.open(right); K.face(toto, 'surprised'); await K.say('Where is my acorn?'); K.face(toto, 'sad'); await K.say('Toto did not see Momo move it.'); await K.open(right, false);
  await K.turn(momo, K.yaw(momo, toto.p)); await Promise.all([K.nod(momo), K.say('Sorry, Toto!')]); await Promise.all([K.say('It is over here.'), reach(momo, move)]); await K.open(move); nut.g.visible = true; nut.g.position.set(spot(move).x, spot(move).y + move.top + 0.1, spot(move).z); K.pop(nut.g.position, 'star', 3); K.face(toto, 'happy'); toto.q.jump = 1; await K.arc(nut.g, K.head(toto, 0.6), 0.9, 1.1); nut.g.visible = false; toto.q.carry = true; toto.act = 'working'; await K.say('I found it!');
}
