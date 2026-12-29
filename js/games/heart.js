// 고슴도치: 왜 그런 마음일까? (만 3세 표정과 있었던 일로 마음 알기, 만 4세 얼굴이 안 보일 때 있었던 일로 마음 알기와 까닭)
import { K, V } from '../kit.js';
import { bigBerry, cloud, bigLeaf, flower, boulder } from '../props.js';
import { pics, snap } from '../pics.js';
import { ui } from '../ui.js';
import { pick, shuffle } from '../data.js';
const X = 0.2, Z = 3.6, SIZE = 1.5;
let props, plan = [], S;
const FEEL = { berry: 'sad', flower: 'happy', rain: 'scared', boo: 'surprised', alone: 'sad' }, HELP = { berry: 'h-berry', rain: 'h-leaf', alone: 'h-play' }, CAUSE = { flower: 'h-flower', boo: 'h-momo' };
export const heart = {
  bye: 'Ask your family what made them happy today!',
  start(lv) { const [a, b] = shuffle(['berry', 'rain', 'alone']), c = pick(['flower', 'boo']); plan = shuffle([a, b, c]); if (lv === 1 && plan[0] === c) plan = [a, c, b]; },
  scene(lv, i) {
    const [h, f] = K.cast.hogs, momo = K.cast.squirrels[1], k = plan[i]; props ??= { berry: bigBerry(0.34), cloud: cloud(), leaf: bigLeaf(), flower: flower('pink', 1.15), rock: boulder() }; S = { h, f, momo, lv, k };
    K.on(h, X, Z, 0, { size: SIZE }); K.look({ t: V(X, 1.35, 3.2), half: 4.7, high: 2.9, el: 0.24 }, true);
    if (k === 'berry') { K.add(props.berry, X + 1.35, Z + 0.75, 0.3); h.yaw = 0.85; K.face(h, 'happy'); }
    if (k === 'rain') { K.add(props.cloud, X, Z - 0.1, 4.0); props.cloud.on = false; props.cloud.h = 3.3; props.cloud.g.children[0].scale.setScalar(0); }
    if (k === 'flower') { K.add(props.flower, 9, Z); K.on(f, 7.6, 4.0, -1.5, { size: SIZE, sit: false }); }
    if (k === 'alone') { K.on(f, X + 1.95, Z + 0.1, -0.9, { size: SIZE }); h.yaw = 0.9; K.face(h, 'happy'); K.face(f, 'happy'); }
    if (k === 'boo') { K.add(props.rock, 3.1, 2.7); props.rock.g.scale.setScalar(0.95); K.on(momo, 3.2, 1.2, -0.6, { size: 1.35 }); }
  },
  guide() { const at = () => K.at(K.head(S.h, 0.6)), low = () => ({ x: innerWidth / 2, y: innerHeight * 0.85 }); return [{ say: 'Watch what happens to the hedgehog.', at }, { say: 'Then tap how the hedgehog feels.', at: low, tap: true }, { say: 'And choose how to help.', at: low, tap: true }]; },
  play,
};
/** 그 순간을 사진으로 남겨 두었다가, 다시 생각할 때 보여 준다 */
const keep = () => { const v = K.view, d = V(Math.sin(v.az) * Math.cos(v.el), Math.sin(v.el), Math.cos(v.az) * Math.cos(v.el)), t = V(X + 0.6, 1.5, 3.4); pics.moment = snap(K.r, K.scene, t.clone().addScaledVector(d, 13), t, 26); };
async function event(k) {
  const { h, f, momo, lv } = S, p = props, hideIt = () => { if (lv === 2) h.q.curl = 1; };
  if (k === 'berry') { await K.wait(0.6); K.sfx.roll(); const g = p.berry.g, a = g.position.clone(); K.face(h, 'surprised'); const roll = K.tween(1.9, (q) => { g.position.set(a.x + 7.5 * q * q, a.y - 0.02, a.z + 0.7 * q); g.rotation.z = -q * q * 20; }, false); await K.wait(0.45); keep(); await Promise.all([K.say('Oh no!'), roll]); K.face(h, 'sad'); hideIt(); await K.say('The berry rolled away!'); }
  if (k === 'flower') { const g = p.flower.g; K.pinned = true; K.tween(99, () => { if (S.f === f && !S.given) g.position.set(f.p.x + Math.sin(f.yaw) * 0.95, f.p.y + 0.25, f.p.z + Math.cos(f.yaw) * 0.95); }); if (lv === 1) h.yaw = 0.7; else { h.yaw = 2.5; } K.face(f, 'happy'); await Promise.all([K.say('A friend brings a pretty flower.'), K.go(f, X + 2.35, Z - (lv === 2 ? 0.7 : -0.1), null, { sit: false })]); await K.turn(f, K.yaw(f, h.p), false); S.given = true; K.face(h, 'happy'); if (lv === 1) h.q.jump = 1; K.sfx.leaf(); keep(); await K.wait(0.6); }
  if (k === 'rain') { p.cloud.on = true; K.sfx.rain(); await K.wait(1.0); p.cloud.flash = 1.0; K.sfx.thunder(); K.face(h, 'scared'); h.q.jump = 1; h.q.scare = 1; await K.wait(0.25); keep(); await K.say('Boom!'); hideIt(); K.sfx.rain(); await K.say('It is thunder and rain.'); }
  if (k === 'boo') { await K.wait(0.7); K.sfx.boo(); K.face(momo, 'happy'); momo.p.y += 0; await K.act(momo, function* () { yield* momo.leap(V(2.5, K.ground(2.5, 4.5) + 0.02, 4.5), V(0, 1, 0), V(-1, 0, -0.2), 'ground', 1.5); momo.gw = 0; }); K.face(h, 'surprised'); h.q.jump = 1; await K.wait(0.15); keep(); await K.say('Boo!'); hideIt(); await K.say('Momo jumped out!'); }
  if (k === 'alone') { await K.wait(0.5); keep(); await Promise.all([K.say('The friend goes home.'), K.go(f, 8.2, 4.6, null, { sit: false })]); f.q.visible = false; K.face(h, 'sad'); await K.turn(h, 0); hideIt(); await K.say('The hedgehog is all alone.'); }
}
/** 한 번 더 생각하기: 조금 전 모습을 크게 보여 줌 */
async function remember() { const m = K.pin(ui.think(['moment'], 'big'), () => K.head(S.h, 1.75)); await K.say('Think about what just happened.'); await K.wait(1.1); m.off(); }
async function play(lv) {
  const { h, k } = S, feel = FEEL[k], all = ['happy', 'sad', 'scared', 'surprised']; await event(k); K.fit.t.y = 0.75;
  // 만 3세: 얼굴이 보이고 둘 가운데 고르기. 만 4세: 얼굴이 안 보이고 셋 가운데 고르기. 놀람과 무서움은 함께 나오지 않게 한다
  const near = { scared: 'surprised', surprised: 'scared' }[feel], rest = shuffle(all.filter((q) => q !== feel && q !== near)).slice(0, lv); if (lv === 2) await K.say('The face is hidden.');
  K.say('How does the hedgehog feel?'); await ui.choose(shuffle([feel, ...rest]).map((q) => 'f-' + q), 'f-' + feel, async () => { K.sfx.no(); await remember(); }); K.sfx.right(); h.q.curl = 0; if (k === 'flower' && lv === 2) await K.turn(h, 0.3); await K.say(`The hedgehog is ${feel}.`);
  if (CAUSE[k]) {
    if (lv === 2) { K.say(`Why is the hedgehog ${feel}?`); await ui.choose(shuffle([CAUSE[k], ...shuffle(['h-cloud', 'h-berry', k === 'flower' ? 'h-momo' : 'h-flower']).slice(0, 2)]), CAUSE[k], async () => { K.sfx.no(); await remember(); }); K.sfx.right(); }
    if (k === 'boo') { K.face(h, 'happy'); K.face(S.momo, 'happy'); S.momo.q.jump = 1; } K.pop(K.head(h, 1.2), 'heart'); K.sfx.hearts(); h.q.jump = 1; await K.say(k === 'boo' ? "Let's play together!" : 'Thank you!'); return;
  }
  const right = HELP[k], others = shuffle(Object.values(HELP).filter((q) => q !== right)).slice(0, lv); K.say('How can we help?');
  await ui.choose(shuffle([right, ...others]), right, async () => { K.sfx.no(); await Promise.all([K.shake(h), K.say('That does not help right now.')]); await K.say('What does the hedgehog need?'); }); K.sfx.right(); K.fit.t.y = 1.35;
  if (k === 'berry') { const g = props.berry.g; g.position.set(X + 0.9, 5.2, Z + 0.9); g.rotation.set(0, 0, 0); await Promise.all([K.say('Here is a new berry!'), K.arc(g, V(h.p.x + Math.sin(h.yaw) * 0.8, h.p.y + 1.0, h.p.z + Math.cos(h.yaw) * 0.8), 1.2, 0.2)]); g.visible = false; h.act = 'working'; h.q.carry = true; K.sfx.pop(); }
  if (k === 'rain') { K.add(props.leaf, X, Z, 6.2); K.sfx.leaf(); const g = props.leaf.g, y = h.p.y + 2.75; await Promise.all([K.tween(1.3, (q) => { g.position.set(X - 0.1, y + 3.4 * (1 - q), Z); g.rotation.z = Math.sin(q * 9) * 0.3 * (1 - q); }), K.say('A big leaf keeps the rain away.')]); props.cloud.h = 0.95; h.q.scare = 0; await K.wait(0.6); }
  if (k === 'alone') { const f = S.f; f.q.visible = true; K.face(f, 'happy'); await Promise.all([K.say("Let's play together!"), K.go(f, X + 1.95, Z + 0.1, -0.9)]); await K.turn(h, 0.8); }
  K.face(h, 'happy'); h.q.scare = 0; h.q.jump = 1; K.sfx.hearts(); K.pop(K.head(h, 1.2), 'heart'); await K.say('I feel better now.');
}
