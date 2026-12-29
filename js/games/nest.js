// 파랑새: 저쪽에서 보면 어떻게 보일까? (만 3세 무엇이 보이고 가려지는지, 만 4세 어떤 모습으로 보이는지)
import { K, V } from '../kit.js';
import { log, stump, basket, mushroom, bigAcorn, flower } from '../props.js';
import { pics, snap } from '../pics.js';
import { ui } from '../ui.js';
import { pick, shuffle } from '../data.js';
const { PI, sin, cos } = Math, C = [0.2, 3.0], SEE = { acorn: 'I see the acorn!', flower: 'I see the flower!', basket: 'I see the basket!', mushroom: 'I see the mushroom!' }, WANT = { acorn: 'I want to see the acorn.', flower: 'I want to see the flower.', basket: 'I want to see the basket.', mushroom: 'I want to see the mushroom.' };
const FROM = { back: 'From here you see the back.', face: 'From here you see the face.', side: 'From here you see the side.', above: 'From here you look down from above.' };
let box, wall, seats, tall, plan = [], S;
const at = (o) => o.g.position, seat = (o) => V(at(o).x, at(o).y + o.top, at(o).z), eye = (b) => K.head(b, 0.62), aim = (o) => ({ id: o.id, r: o.r * 1.2, p: () => V(at(o).x, at(o).y + o.top * 0.5, at(o).z) });
const SIZE = 1.25, EYE = 62; const fly = (b, p, yaw) => K.act(b, function* () { yield* b.land(p, { stay: true }); b.want = yaw; yield* b.wait(0.5); });

export const nest = {
  bye: 'Sit across from your family, and ask what they see!',
  start(lv) {
    if (lv === 1) { const l = pick([['fb', 'lr'], ['lr', 'fb']]); plan = [{ k: 'see', o: l[0] }, { k: 'see', o: l[1] }, { k: 'sit', o: pick(l) }]; return; }
    // [보는 자리, 동물이 향한 쪽]. 너한테 보이는 모습과 새한테 보이는 모습이 언제나 다르다
    plan = [['behind', 0], ...shuffle([['above', pick([0, PI])], ['left', 0], ['right', PI], ['behind', PI], ['left', PI / 2]]).slice(0, 2)];
  },
  scene(lv, i) {
    const b = K.cast.bird, p = plan[i]; S = { b, lv, p, i }; box ??= { acorn: bigAcorn(1.0), flower: flower('red', 1.75), basket: basket(), mushroom: mushroom('#e2452f', 0.95) }; seats ??= [stump(0.75), stump(0.75)];
    if (lv === 1) {
      wall ??= log(0.92, 3.3); const fb = p.o === 'fb', d = fb ? [0, 1] : [1, 0], [m, n] = shuffle(Object.keys(box)), s = pick([-1, 1]), near = fb ? 2.0 : 2.05, far = fb ? 3.65 : 4.15; S.side = s; S.obj = { [s]: box[m], [-s]: box[n] };
      K.add(wall, C[0], C[1], 0, fb ? PI / 2 : 0); for (const k of [-1, 1]) { K.add(S.obj[k], C[0] + d[0] * near * k, C[1] + d[1] * near * k); K.add(seats[(k + 1) / 2], C[0] + d[0] * far * k, C[1] + d[1] * far * k); } S.seat = { [-1]: seats[0], 1: seats[1] }; S.yaw = (k) => Math.atan2(-d[0] * k, -d[1] * k);
      K.hang(b, V(-6.6, 5.4, 1.5), { size: SIZE, yaw: 0.6 }); K.look({ t: V(0.2, p.k === 'sit' ? 1.55 : fb ? 1.0 : 0.95, fb ? 2.8 : 3.1), half: 5.6, high: fb ? 4.3 : p.k === 'sit' ? 3.9 : 3.5, el: fb ? 0.8 : 0.42 }, true);
    } else {
      const [where, yaw] = p, hog = i % 2 === 1, a = S.a = hog ? K.cast.hogs[0] : K.cast.squirrels[0]; tall ??= stump(3.1, 0.55); K.on(a, C[0], C[1] + 0.3, yaw, { size: hog ? 1.45 : 1.7, sit: !hog });
      const az = { behind: -PI + 0.52, left: -PI / 2, right: PI / 2, above: -PI + 0.4 }[where], r = where === 'above' ? 2.2 : where === 'behind' ? 3.7 : 3.9, o = where === 'above' ? tall : seats[0]; K.add(o, C[0] + sin(az) * r, C[1] + 0.3 + cos(az) * r); S.o = o; S.az = az;
      K.hang(b, V(-6.6, 5.4, 1.5), { size: SIZE, yaw: 0.6 }); K.look({ t: V(0.2, 1.15, 3.1), half: 5.2, high: 3.1, el: 0.36 }, true);
    }
  },
  guide(lv) { const g = (o) => K.at(aim(o).p()); return lv === 1 ? [{ say: 'The bluebird looks from over there.', at: () => g(S.seat[S.side]) }, { say: 'The big log is in the way.', at: () => g(wall) }, { say: 'Tap the thing that the bluebird can see.', at: () => [g(S.obj[1]), g(S.obj[-1])], tap: true }] : [{ say: S.a.id === 'hedgehog' ? 'You see the hedgehog from here.' : 'You see the squirrel from here.', at: () => K.at(K.head(S.a, 0.5)) }, { say: 'The bluebird looks from over there.', at: () => K.at(seat(S.o)) }, { say: 'Pick the picture that the bluebird sees.', at: () => ({ x: innerWidth / 2, y: innerHeight * 0.82 }), tap: true }]; },
  play: (lv) => (lv === 2 ? how() : S.p.k === 'see' ? see() : sit()),
};
/** 새의 눈으로 날아가서 봄 */
async function visit(to, fov = 52) { const b = S.b, e = eye(b); b.q.visible = false; K.scene.userData.around.visible = true; await K.fly(e, to, fov, 2.6); }

async function see() {
  const { b, obj, side } = S; await Promise.all([fly(b, seat(S.seat[side]), S.yaw(side)), K.say('The bluebird looks from over there.')]);
  await K.ask('What can the bluebird see?', [aim(obj[1]), aim(obj[-1])], obj[side].id, async () => { await K.shake(b); await K.say('I can not see that one from here.'); await K.say('The big log is in the way.'); });
  await K.say("Let's fly over and look!"); await visit(aim(obj[side]).p()); K.pop(aim(obj[side]).p(), 'star', 3); await K.say(SEE[obj[side].id]); await K.say('The log hides the other one.'); await K.wait(0.5);
}
async function sit() {
  const { b, obj, side } = S, up = V(at(wall).x - (S.p.o === 'fb' ? 1.15 : 0), at(wall).y + wall.top, at(wall).z), o = obj[side]; await fly(b, up, 0); const t = K.think(b, [o.id], 1.7); await K.say(WANT[o.id]);
  const perch = (k) => ({ id: k, r: 1.0, p: () => V(at(S.seat[k]).x, at(S.seat[k]).y + 0.6, at(S.seat[k]).z) });
  await K.ask('Where should I sit?', [perch(1), perch(-1)], side, async () => { await fly(b, seat(S.seat[-side]), S.yaw(-side)); await K.shake(b); await K.say('I can not see that one from here.'); await K.say('The big log is in the way.'); await fly(b, up, 0); });
  t.off(); await fly(b, seat(S.seat[side]), S.yaw(side)); await K.say("Let's fly over and look!"); await visit(aim(o).p()); K.pop(aim(o).p(), 'star', 3); await K.say(SEE[o.id]); await K.wait(0.6);
}
/** 어느 쪽에서 보면 무엇이 보이는지 */
const kind = (az, yaw) => { const e = Math.abs((((az - yaw) % (2 * PI)) + 3 * PI) % (2 * PI) - PI); return e < 0.7 ? 'face' : e > 2.4 ? 'back' : 'side'; };
async function how() {
  const { b, a, o, p, i } = S, [where, yaw] = p, mid = K.head(a, 0.62), hog = a.id === 'hedgehog';
  await K.say(hog ? 'You see the hedgehog from here.' : 'You see the squirrel from here.'); await Promise.all([fly(b, seat(o), K.yaw({ p: seat(o) }, mid)), K.say('The bluebird looks from over there.')]);
  // 사진: 새의 자리, 네 자리, 그리고 다른 한 자리에서 찍는다
  const e = eye(b), R = e.distanceTo(mid), from = (az, el, r = R) => V(mid.x + sin(az) * cos(el) * r, mid.y + sin(el) * r, mid.z + cos(az) * cos(el) * r), low = 0.16, mine = kind(0, yaw), his = where === 'above' ? 'above' : kind(S.az, yaw), shot = (id, f) => (pics[id] = snap(K.r, K.scene, f, mid, EYE)), list = ['p-bird', 'p-me'], sideAz = his === 'side' ? S.az : yaw + PI / 2;
  b.q.visible = o.g.visible = false; K.scene.userData.around.visible = true; const other = pick(['face', 'back', 'side', 'above'].filter((k) => k !== mine && k !== his)); shot('p-bird', e); shot('p-me', from(0, low)); if (i) { list.push('p-more'); shot('p-more', other === 'above' ? from(yaw + PI, 1.05) : from(other === 'face' ? yaw : other === 'back' ? yaw + PI : sideAz, low)); } b.q.visible = o.g.visible = true; K.scene.userData.around.visible = false;
  K.say('How does it look to the bluebird?'); K.fit.t.y = 0.35;
  const box = await ui.choose(shuffle(list), 'p-bird', async (id) => { K.sfx.no(); if (id === 'p-me') await K.say('That is how you see it.'); await K.say('Look where the bluebird is.'); K.pop(K.head(b, 1.1), 'star', 3); await K.wait(0.6); }, { photo: true, keep: true });
  K.sfx.right(); await K.say("Let's fly over and look!"); await visit(mid, EYE); await K.say(FROM[his]); K.sfx.star(); await K.say("That's right!"); await K.wait(0.5); box.remove();
}
