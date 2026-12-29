// 고르기 그림: 실제 모형을 미리 찍어 둔 파일(tools/pics.mjs 가 만듦). snap() 은 숲속의 한 자리에서 바라본 모습을 찍는다.
import * as THREE from 'three';
import { SOFT } from './sculpt.js';
export const pics = Object.fromEntries(['squirrel', 'bird', 'hedgehog', 'bee', 'butterfly', 'acorn', 'basket', 'pot', 'leaves', 'flower', 'mushroom', 'f-happy', 'f-sad', 'f-scared', 'f-surprised', 'h-momo', 'h-play', 'h-cloud', 'h-leaf', 'h-berry', 'h-flower'].map((k) => [k, `pics/${k}.webp`]));
/** 처음 고를 때 그림이 늦게 뜨지 않도록 미리 읽어 둔다 */
export const loadPics = () => Promise.all(Object.values(pics).map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); }));
function grab(r, rt, w, h) {
  const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', SOFT), im = x.createImageData(w, h), D = im.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = ((h - 1 - j) * w + i) * 4, b = (j * w + i) * 4, al = px[a + 3] / 255; for (let k = 0; k < 3; k++) { const v = al ? px[a + k] / 255 / al : 0; D[b + k] = 255 * Math.min(1, 1.055 * Math.min(1, v * 1.05) ** (1 / 2.4) - 0.055); } D[b + 3] = px[a + 3]; } x.putImageData(im, 0, 0); return c;
}
/** 숲속 한 자리에서 본 모습. from, to: 눈의 자리와 바라보는 곳 */
export function snap(r, scene, from, to, fov = 34, w = 420, h = 340) {
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType }), cam = new THREE.PerspectiveCamera(fov, w / h, 0.2, 200), old = r.getRenderTarget(), f = [scene.fog.near, scene.fog.far]; cam.position.copy(from); cam.lookAt(to); cam.updateMatrixWorld(); scene.fog.near = 30; scene.fog.far = 84;
  r.setRenderTarget(rt); r.clear(); r.render(scene, cam); const c = grab(r, rt, w, h); r.setRenderTarget(old); [scene.fog.near, scene.fog.far] = f; rt.dispose(); return c.toDataURL('image/jpeg', 0.9);
}
