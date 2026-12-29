// 3D表示の土台。光・カメラ・サムネイル
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { kitchen, dispose } from './models.js';
export function makeView(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color('#f3a9bb'); const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .42;
  const key = new T.DirectionalLight('#fff1dc', 2.9); key.position.set(-5.5, 6.6, 3.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 5;
  const rim = new T.DirectionalLight('#ffd3e0', .9); rim.position.set(5, 4, -3); scene.add(key, rim, new T.HemisphereLight('#fff6f2', '#e8a5b4', .3));
  const room = kitchen(); scene.add(room); const root = new T.Group(); scene.add(root);
  const cam = new T.PerspectiveCamera(32, 1, .1, 60), ray = new T.Raycaster(), want = { at: new T.Vector3(0, .8, 0), elev: .5, az: 0, w: 5, h: 4 }, now = { at: want.at.clone(), elev: .5, az: 0, dist: 12 }; let inset = [0, 0, 0], size = [1, 1], snap = true;
  const V = {
    T, scene, root, room, gl, cam, key,
    shot(o, cut) { Object.assign(want, { az: 0 }, o); if (o.at) want.at = new T.Vector3(...o.at); if (cut) snap = true; },
    insets(top, bottom, right = 0) { inset = [top, bottom, right]; },
    resize() { const w = innerWidth, h = innerHeight; size = [w, h]; gl.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 2 : 1.75)); gl.setSize(w, h, false); cam.aspect = w / h; },
    clear() { [...root.children].forEach(dispose); },
    pick(x, y) { ray.setFromCamera(new T.Vector2(x / size[0] * 2 - 1, 1 - y / size[1] * 2), cam); return ray; },
    frame(dt) {
      const k = snap ? 1 : 1 - Math.exp(-dt * 5), tan = Math.tan(cam.fov * Math.PI / 360), free = Math.max(.3, (size[1] - inset[0] - inset[1]) / size[1]); snap = false;
      const dist = Math.max(want.w / (2 * tan * cam.aspect * (1 - inset[2] / size[0])), want.h / (2 * tan * free)); now.at.lerp(want.at, k); now.elev += (want.elev - now.elev) * k; now.az += (want.az - now.az) * k; now.dist += (dist - now.dist) * k;
      cam.position.set(now.at.x + Math.sin(now.az) * Math.cos(now.elev) * now.dist, now.at.y + Math.sin(now.elev) * now.dist, now.at.z + Math.cos(now.az) * Math.cos(now.elev) * now.dist); cam.lookAt(now.at);
      cam.setViewOffset(size[0], size[1], inset[2] / 2, (inset[1] - inset[0]) / 2, size[0], size[1]); cam.updateMatrixWorld(); gl.render(scene, cam);
    },
    // 物をひとつだけ小さな絵にする
    thumb(obj, w = 200, h = 160, o = {}) {
      const s = new T.Scene(), box = new T.Box3().setFromObject(obj), c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2; s.environment = scene.environment; s.environmentIntensity = .5; const l = new T.DirectionalLight('#fff1dc', 1.5); l.position.set(-3, 6, 4); s.add(l, obj);
      const cm = new T.PerspectiveCamera(26, w / h, .01, 60), e = o.elev ?? .6, d = r / Math.sin(13 * Math.PI / 180) * (o.fit || .8); cm.position.set(c.x, c.y + Math.sin(e) * d, c.z + Math.cos(e) * d); cm.lookAt(c);
      const rt = new T.WebGLRenderTarget(w * 2, h * 2, { samples: 4, colorSpace: T.SRGBColorSpace }), px = new Uint8Array(w * h * 16), bg = gl.getClearAlpha(); gl.setClearAlpha(0); gl.setRenderTarget(rt); gl.clear(); gl.render(s, cm); gl.readRenderTargetPixels(rt, 0, 0, w * 2, h * 2, px); gl.setRenderTarget(null); gl.setClearAlpha(bg); rt.dispose();
      const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const g = cv.getContext('2d'), im = g.createImageData(w * 2, h * 2); for (let y = 0; y < h * 2; y++) im.data.set(px.subarray((h * 2 - 1 - y) * w * 8, (h * 2 - y) * w * 8), y * w * 8); g.putImageData(im, 0, 0); dispose(obj); return cv.toDataURL('image/png');
    },
  };
  addEventListener('resize', () => V.resize()); V.resize(); return V;
}
