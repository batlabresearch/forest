// 화면, 카메라, 장면 돌리기와 놀이의 차례. 숲과 동물은 '숲속 작업실' 그대로이고, 놀이는 games/ 에 하나씩 들어 있다.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import './press.js';
import { clock, batch } from './sculpt.js';
import { buildWorld } from './world.js';
import { farForest } from './plants.js';
import { buildHomes, effects } from './homes.js';
import { crew, stage } from './roam.js';
import { forestSound, wake, sfx, stopSound } from './sound.js';
import { day, night, tired, bedtime, keepTime } from './day.js';
import { useLang, lang } from './lang.js';
import { loadVoice, hush, say, talking } from './voice.js';
import { hub, inside, me, toMarket, marketButton } from './hub.js';
import { NAMES } from './data.js';
import { store, GAMES, HOME } from './store.js';
import { K, V } from './kit.js';
import { ui, el, at, $ } from './ui.js';
import { guide } from './guide.js';
import { pics, loadPics } from './pics.js';
import { openParent, holdButton } from './parent.js';
import * as P from './props.js';
import { nuts } from './games/nuts.js';
import { nest } from './games/nest.js';
import { heart } from './games/heart.js';
import { map } from './games/map.js';
import { gift } from './games/gift.js';

const PLAY = { nuts, nest, heart, map, gift }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, bar = $('.load i'), body = document.body;
const step = async (pct) => { bar.style.width = pct + '%'; await new Promise((r) => setTimeout(r, 20)); };
marketButton(() => { wake(); sfx.tap?.(); hush(); }); if (hub && !me) toMarket(); useLang('forest', me?.k ?? (hub ? undefined : ''));
try {
  const chars = (l) => NAMES.map((n) => n[l]).join(''), fonts = Promise.race([Promise.all([document.fonts.load('700 30px Quicksand'), document.fonts.load('400 30px Jua', chars('ko')), document.fonts.load('400 30px "ZCOOL KuaiLe"', chars('zh'))]).catch(() => {}), new Promise((r) => setTimeout(r, 9000))]);
  const voice = loadVoice(), cv = $('#c'), r = new THREE.WebGLRenderer({ canvas: cv, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92;
  let frames = 0; const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.5, 200); await step(8);
  /** 환경광: 하늘·숲·햇살 색을 단순한 방에서 구움. 기기가 그래픽 연결을 끊었다가 돌려주면 다시 굽는다 */
  const bake = () => {
    const e = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); e.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.16,.22,.08),vec3(.55,.8,.85),smoothstep(-.3,.6,n.y));c+=vec3(9.,7.,4.)*pow(max(dot(n,normalize(vec3(-.6,.8,.6))),0.),60.)+vec3(3.,2.,.8)*pow(max(dot(n,normalize(vec3(.5,.4,-.8))),0.),12.);gl_FragColor=vec4(c,1.);}' }))); scene.environment = pm.fromScene(e, 0.02).texture; scene.environmentIntensity = 0.42;
  }; bake(); cv.addEventListener('webglcontextrestored', () => setTimeout(() => { bake(); frames = 0; }, 0));
  const world = buildWorld(scene); await step(48);
  // 숲은 앞에서만 보도록 만들어져 있어서, 새의 눈으로 이쪽을 볼 때만 뒤쪽에 먼 숲을 둘러 세운다
  const around = new THREE.Group(), far = farForest(); for (const a of [Math.PI, Math.PI / 2, -Math.PI / 2]) { const q = new THREE.Group(), m = far.clone(); m.position.set(0, 14, 26); q.add(m); q.rotation.y = a; around.add(q); } around.visible = false; scene.add(around); scene.userData.around = around;
  const homes = buildHomes(scene), fx = effects(scene, homes), state = Object.fromEntries(GAMES.map((g) => [HOME[g], { status: 'working', get progress() { return store.pile(g); } }]));
  // 모든 동작을 미리 돌려 보고, 함께 움직이는 부품끼리 합쳐 그리기 횟수를 줄임
  batch(world.root); { let t = 0; const T = 22; for (const id in homes) { t = 0; batch(homes[id].g, (look) => { for (const [status, sec] of [['idle', 2], ['working', 14], ['need', 2], ['error', 2], ['done', 2]]) for (let k = 0; k < sec * 10; k++) { t += 0.1; homes[id].update(t, 0.1, { status, progress: status === 'working' ? k / 140 : status === 'done' ? 1 : 0.5 }); look(); } }); } clock.value = T; }
  // 고슴도치네 나무와 버섯집은 놀이하는 풀밭의 오른쪽을 가려서, 놀이하는 동안 고슴도치만 남기고 치운다
  const house = [world.maple]; { const split = (n) => { const me = (o) => { let y = false; o.traverse((q) => { y ||= crew.some((a) => a.q === q); }); return y; }, box = new THREE.Group(); for (const c of [...n.children]) if (me(c)) { if (!crew.some((a) => a.q === c)) split(c); } else box.add(c); n.add(box); house.push(box); }; split(homes.hedgehog.g); } const clearing = (on) => { for (const o of house) o.visible = !on; };
  await step(72);

  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }), comp = new EffectComposer(r, rt); comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.24, 0.7, 0.95); { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); } comp.addPass(bloom); comp.addPass(new OutputPass());
  // 색 보정: 따뜻한 밝은 곳, 서늘한 그늘, 채도, 가장자리 어둡게
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 u;void main(){vec3 c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.2);c+=mix(vec3(-.012,.004,.03),vec3(.03,.012,-.03),smoothstep(.1,.85,l));c=mix(c,c*c*(3.-2.*c),.22);vec2 q=u-.5;c*=1.-dot(q,q)*.55;gl_FragColor=vec4(c,1.);}' }));

  // ── 카메라. 놀이 때의 자리는 kit.js 가 정하고, 숲 전체를 볼 때는 여기서 정한다
  let W = 1, H = 1, dpr = Math.min(devicePixelRatio, 1.75, Math.sqrt(1.5e6 / (innerWidth * innerHeight))), pan = 0, game = null;
  Object.assign(K, { scene, cam, r }); const homeView = (jump) => { const f = K.fit?.home ? K.fit : { t: V(0, 4.75, 0), el: 0.168, pad: 1.5, home: true }; f.half = cam.aspect < 1 ? 5.6 : 15.2; f.high = 6.35; if (cam.aspect >= 1) pan = 0; f.t.x = pan; K.look(f, jump); };
  const size = () => { W = innerWidth; H = innerHeight; cam.aspect = W / H; r.setPixelRatio(dpr); r.setSize(W, H, false); comp.setPixelRatio(dpr); comp.setSize(W, H); if (!game && K.fit?.home) homeView(); }; size(); homeView(true); addEventListener('resize', size);
  for (const k of ['contextmenu', 'gesturestart']) document.addEventListener(k, (e) => e.preventDefault());

  for (let i = 0; i < 20; i++) { clock.value += 1 / 30; for (const id in homes) homes[id].update(clock.value, 1 / 30, state[id]); }
  const drawn = loadPics(); await step(80);

  // 집 단추: 동물 얼굴. 가로 화면에서는 집 위에, 세로 화면에서는 아래에 나란히
  const dock = $('#homes'), doors = GAMES.map((g) => { const b = el(`<button type="button" class="door" data-g="${g}" aria-label="${HOME[g]}"><img src="${pics[HOME[g]]}" alt=""></button>`, () => enter(g)); dock.append(b); return { g, b, h: homes[HOME[g]] }; });
  const DOOR = { squirrel: V(0, 0.55, 0), bird: V(0, 0.5, 0), hedgehog: V(0, 0.5, 0), bee: V(0, 0.4, 0), butterfly: V(0, 0.4, 0) }, vv = V();
  const doorsAt = () => { if (body.dataset.scene !== 'home') return; const up = W / H < 1; dock.classList.toggle('row', up); for (const { b, h, g } of doors) { if (up) { b.style.transform = ''; continue; } const s = at(vv.copy(h.anchor).add(DOOR[HOME[g]]), cam), w = b.offsetWidth / 2 + 8; b.style.transform = `translate(${Math.min(Math.max(s.x, w), W - w).toFixed(1)}px,${Math.max(s.y, w * 2).toFixed(1)}px) translate(-50%,-100%)`; } };

  /** 첫 그리기를 조금씩 나눠서 한다. 한꺼번에 그리면 느린 기기에서 그래픽 칩이 멈춘 것으로 보고 연결을 끊는다 */
  const warm = async () => {
    const gl = r.getContext(), all = []; scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isSprite) { all.push([o, o.layers.mask, o.frustumCulled]); o.layers.mask = 0; o.frustumCulled = false; } });
    const log = []; for (let i = 0; i < all.length; i += 12) {
      const l = all.slice(i, i + 12), t = performance.now(); l.forEach(([o, m]) => (o.layers.mask = m)); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; r.setRenderTarget(comp.renderTarget1); r.render(scene, cam); r.setRenderTarget(null); l.forEach(([o]) => (o.layers.mask = 0));
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (!gl.isContextLost() && performance.now() - t < 4000) { const q = gl.clientWaitSync(f, 0, 0); if (q === gl.ALREADY_SIGNALED || q === gl.CONDITION_SATISFIED) break; await new Promise((k) => setTimeout(k, 3)); } gl.deleteSync(f); log.push([i, Math.round(performance.now() - t), gl.isContextLost()]); if (gl.isContextLost()) break;
    }
    all.forEach(([o, m, c]) => { o.layers.mask = m; o.frustumCulled = c; }); window.WARM = [all.length, log];
  };
  r.setRenderTarget(comp.renderTarget1); for (const o of [P.basket(), P.tree('pink'), P.log(), P.flower('red'), P.bud(), P.cloud()]) { o.g.position.set(0, -30, 0); scene.add(o.g); o.g.userData.trial = true; } const ready = r.compileAsync(scene, cam); r.setRenderTarget(null); await ready; await step(80); await warm(); for (const o of scene.children.filter((q) => q.userData.trial)) scene.remove(o); await step(92);
  // 화면에서 점만 하게 보이는 부품은 멀리서 그리지 않고, 털은 가까울 때만 촘촘히 그린다
  const bits = [], furs = []; for (const id in homes) homes[id].g.traverse((q) => { if (!q.isMesh || q.isInstancedMesh) return; q.geometry.boundingSphere || q.geometry.computeBoundingSphere(); const w = q.matrixWorld.getMaxScaleOnAxis(), R = q.geometry.boundingSphere.radius * w; if (R > 0 && R < 0.12) bits.push([q, R]); }); scene.traverse((q) => q.userData.fur && furs.push(q));
  const v = V(), sound = forestSound(cam); let last = performance.now(), slow = 0.03, calmF = 0, fixed = false, light = false;
  /** 느린 기기용: 번짐 효과와 계단 줄임을 끄고, 그림자를 드물게 다시 그린다. 물체 수와 모양은 그대로다 */
  const lighten = () => { light = true; bloom.enabled = false; for (const q of [comp.renderTarget1, comp.renderTarget2]) { q.samples = 0; q.dispose(); } };
  function frame(now, sim, draw) {
    const raw = sim ?? (now - last) / 1000, dt = Math.min(Math.max(raw, 0), 0.05); if (sim == null) last = now; clock.value += calm ? dt * 0.35 : dt; const t = clock.value;
    for (const id in homes) { homes[id].update(t, dt, state[id]); fx[id].update(t, dt, state[id]); } K.update(dt);
    const w = K.view, sway = K.fit?.home && !calm ? Math.sin(t * 0.13) * 0.035 : 0, az = w.az + sway, c = Math.cos(w.el); cam.position.set(w.t.x + Math.sin(az) * c * w.dist, Math.max(w.t.y + Math.sin(w.el) * w.dist, 0.9), w.t.z + Math.cos(az) * c * w.dist); if (cam.fov !== w.fov || cam.userData.a !== cam.aspect) { cam.fov = w.fov; cam.userData.a = cam.aspect; cam.updateProjectionMatrix(); } cam.near = w.dist < 7 ? 0.15 : 0.5; cam.lookAt(w.t); cam.updateMatrixWorld(); const pos = cam.position; scene.fog.near = Math.max(24, pos.z + 1); scene.fog.far = scene.fog.near + 54; world.front.visible = around.visible || cam.aspect < 1 || (!!K.fit?.home && cam.aspect < 1.72);
    if (frames % 10 === 0 || sim != null) for (const q of furs) { const near = v.setFromMatrixPosition(q.matrixWorld).distanceTo(pos) < 17; q.count = q.userData.fur[near ? 1 : 0]; q.visible = near || q.userData.fur[1] > 8; }
    if (frames % 10 === 5 || sim != null) { const px = H / (2 * Math.tan(cam.fov * Math.PI / 360)); for (const [q, R] of bits) q.layers.set((R * px) / v.setFromMatrixPosition(q.matrixWorld).distanceTo(pos) > 1.6 ? 0 : 5); }
    sound.update(dt); K.place(); doorsAt(); r.shadowMap.autoUpdate = false; if (++frames % (light ? 8 : 4) === 0 || frames < 10 || draw) r.shadowMap.needsUpdate = true; if (sim == null || draw) comp.render(); if (sim != null) return;
    // 느린 기기에서는 해상도를 낮춤
    if (!fixed && frames > 12 && raw < 0.4 && !document.hidden) { slow += (raw - slow) * 0.12; if (++calmF > 24 && slow > 0.036 && !light && dpr < 0.95) { lighten(); calmF = -30; } else if (calmF > 24 && slow > 0.036 && dpr > 0.62) { dpr = Math.max(0.62, dpr * Math.max(0.7, Math.sqrt(0.03 / slow))); calmF = 0; size(); comp.render(); } }
    if (!window.__hold) requestAnimationFrame(frame);
  }

  // ── 놀이의 차례
  let turn = 0, round = 0, lv = 1; const told = new Set(), nap = (ms) => new Promise((r) => setTimeout(r, window.__fast ? 20 : ms)), veil = async (on) => { $('#veil').classList.toggle('on', on); await nap(430); };
  const goHome = (greet) => { turn++; hush(); K.stop(); stage.on = false; around.visible = false; clearing(false); game = null; body.dataset.scene = 'home'; ui.dots(-1); K.fit = null; homeView(true); if (greet) say(greet); };
  /** 하루 놀이가 끝나면: 모두 집으로 돌아가 눈을 감는다. 깨어나는 것은 부모 화면에서 */
  const BED = { soon: 'The forest friends are getting sleepy. You can play one more game!', night: 'The forest friends are sleepy now. Good night!', hush: 'Hush. The forest friends are sleeping. See you tomorrow!', bye: 'See you tomorrow!' };
  function sleep() {
    if (night()) return; if (body.dataset.scene !== 'home') goHome(); turn++; hush(); drag = null; body.dataset.scene = 'night'; let down = false;
    return bedtime({ text: BED, nap: () => { down = true; for (const g of GAMES) state[HOME[g]].status = 'idle'; }, heads: () => (down ? doors.map(({ h }) => at(vv.copy(h.anchor), cam)).filter((q) => q.x > 0 && q.x < W && q.y > 60) : []) });
  }
  async function enter(g) {
    if (game || body.dataset.scene !== 'home') return; const my = ++turn; game = g; round = 0; lv = store.level(g); wake(); sfx.tap(); hush(); body.dataset.scene = 'go'; const h = homes[HOME[g]].cam; K.look({ t: h.t.clone(), az: Math.atan2(h.p.x - h.t.x, h.p.z - h.t.z), el: 0.12, dist: h.p.distanceTo(h.t) * Math.max(1, 0.95 / cam.aspect) });
    await Promise.all([say(`{${HOME[g]}}!`), nap(1500)]); if (my !== turn) return; PLAY[g].start(lv); run(my, !told.has(g + lv));
  }
  /** 한 판씩: 막을 내리고 무대를 차린 뒤, 처음이면 놀이 방법을 보여 준다 */
  async function run(my, teach) {
    const G = PLAY[game]; for (; round < 3; round++) { await veil(true); if (my !== turn) return; K.stop(); stage.on = true; around.visible = false; for (const a of crew) a.release(); clearing(true); G.scene(lv, round); for (const a of K.cast.hogs) if (!a.scripted) a.q.visible = false; body.dataset.scene = 'play'; ui.dots(round); await nap(120); await veil(false); if (my !== turn) return;
      if (teach) { teach = false; told.add(game + lv); await guide(G.guide(lv), () => my !== turn); if (my !== turn) return; } await G.play(lv, round); if (my !== turn) return; ui.dots(round + 1); sfx.star(); await K.wait(0.7); if (my !== turn) return; }
    sfx.win(); store.done[game]++; store.save(); const id = HOME[game], bye = G.bye; await say('That was fun!'); if (my !== turn) return; await veil(true); goHome(); my = turn; await veil(false); fx[id].burst(); sfx.hearts(); await say(bye); if (my !== turn) return; if (tired()) return sleep(); await say('Who do you want to play with next?');
  }
  $('#back').onclick = () => { sfx.tap(); veil(false); goHome('Who do you want to play with next?'); };
  $('#help').onclick = () => { sfx.tap(); if (body.dataset.scene === 'home') { hush(); say('Tap a friend to play.'); return; } if (body.dataset.scene !== 'play') return; const my = ++turn; hush(); K.stop(); run(my, true); };
  // 손가락: 놀이에서는 고르기, 숲에서는 집 누르기와 (세로 화면에서) 옆으로 끌어 보기
  const hits = Object.entries(homes).flatMap(([id, h]) => [h.hit, h.hit2].filter(Boolean).map(([c, rad]) => ({ id, s: new THREE.Sphere(c, rad) }))), ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let drag = null;
  cv.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; if (body.dataset.scene === 'play') return K.down(e); drag = { x: e.clientX, y: e.clientY, p: pan, m: 0 }; try { cv.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ } });
  cv.addEventListener('pointermove', (e) => { if (!drag || body.dataset.scene !== 'home') return; const dx = e.clientX - drag.x; drag.m = Math.max(drag.m, Math.hypot(dx, e.clientY - drag.y)); if (cam.aspect < 1 && drag.m > 10) { pan = THREE.MathUtils.clamp(drag.p - (dx / W) * 11, -12.5, 12.5); homeView(); } });
  cv.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (!d || d.m > 24 || body.dataset.scene !== 'home') return; m2.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2); ray.setFromCamera(m2, cam); let b = null, bd = 1e9; for (const h of hits) if (ray.ray.intersectSphere(h.s, v)) { const q = v.distanceTo(cam.position); if (q < bd) { bd = q; b = h.id; } } for (const a of crew) if (a.q.visible && ray.ray.intersectSphere(new THREE.Sphere(a.p.clone().setY(a.p.y + a.S * 0.4), Math.max(0.4, a.S * 0.7)), v)) { const q = v.distanceTo(cam.position); if (q < bd) { bd = q; b = a.id; } } if (b) enter(GAMES.find((g) => HOME[g] === b)); }); cv.addEventListener('pointercancel', () => (drag = null));
  const reload = () => { hush(); stopSound(); location.reload(); }, tick = keepTime({ playing: () => $('#start').hidden && !$('#parent').open, calm: () => body.dataset.scene === 'home' && !talking, soon: () => say(BED.soon), end: (late) => { const s = body.dataset.scene; if ((s === 'home' && (!talking || late >= 60)) || (s === 'play' && late >= 300)) sleep(); }, reload });
  const hint = $('#hint'); let hintT = 0; holdButton($('#gear'), () => { hint.classList.remove('on'); hush(); openParent(() => { if (night() && !day().asleep) return reload(); sound.fade(1); }); }, () => { hint.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => hint.classList.remove('on'), 3000); });

  window.forest = { tick, state, K, store, enter, goHome, frame, cam, scene, r, crew, homes, comp, lighten, sound, lang, get turn() { return turn; }, get round() { return round; }, get lv() { return lv; }, get light() { return light; }, get dpr() { return dpr; }, set dpr(x) { fixed = true; dpr = x; size(); } };
  frame(performance.now()); if (!(await voice)) $('#start p').textContent = '음성 파일을 받지 못했습니다. 인터넷 연결을 확인하고 새로 고쳐 주세요.'; await fonts; await drawn; await step(100); $('#start').classList.add('ready');
  const play = () => { if (hub && !me) return toMarket(); wake(); sfx.tap(); $('#start').hidden = true; if (!inside) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); navigator.wakeLock?.request('screen').then((l) => { const q = setInterval(() => { if (night()) { clearInterval(q); setTimeout(() => l.release().catch(() => {}), 90000); } }, 5000); }).catch(() => {}); if (tired()) { goHome(); sleep(); } else goHome('Welcome to the forest! Tap a friend to play.'); };
  $('#play').onclick = play; if (inside && me) play();
} catch (e) { console.error(e); $('#start p').textContent = '3D 숲을 열지 못했습니다. 크롬이나 엣지를 최신 버전으로 바꾸고 다시 열어 주세요.'; }
