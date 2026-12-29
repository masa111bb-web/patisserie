// お菓子・道具・厨房の3Dの形。素材ファイルは使わず、すべてここで作る
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = window.Core, TAU = Math.PI * 2, { clamp } = C;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const seeded = s => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
export const H = 1.0, R = 1.5; // ケーキ台の高さと半径

// ---- 質感 ----
const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
const cache = {}, once = (k, f) => cache[k] ||= f();
const crumb = () => once('crumb', () => { const t = tex(256, 256, (g, w, h) => { const r = seeded(5); g.fillStyle = '#999'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 70 + r() * 130 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(r() * w, r() * h, .6 + r() * 3.2, 0, TAU); g.fill(); } }, [3, 3]); t.colorSpace = T.NoColorSpace; return t; });
export const M = {
  sponge: c => new T.MeshStandardMaterial({ color: c, roughness: .95, bumpMap: crumb(), bumpScale: 2.2 }),
  crust: c => new T.MeshPhysicalMaterial({ color: c, roughness: .62, bumpMap: crumb(), bumpScale: .7, clearcoat: .22, clearcoatRoughness: .5 }),
  cream: c => new T.MeshPhysicalMaterial({ color: c, roughness: .5, clearcoat: .25, clearcoatRoughness: .45, sheen: .4, sheenColor: new T.Color('#ffffff') }),
  gloss: c => new T.MeshPhysicalMaterial({ color: c, roughness: .16, clearcoat: 1, clearcoatRoughness: .04 }),
  steel: () => once('steel', () => new T.MeshStandardMaterial({ color: '#f3f5f7', metalness: 1, roughness: .27, envMapIntensity: 1.9 })),
  copper: () => once('copper', () => new T.MeshStandardMaterial({ color: '#f09a6c', metalness: 1, roughness: .28, envMapIntensity: 1.6 })),
  gold: () => once('gold', () => new T.MeshStandardMaterial({ color: '#f5c451', metalness: 1, roughness: .28 })),
  wood: () => once('wood', () => new T.MeshStandardMaterial({ roughness: .6, map: tex(256, 64, (g, w, h) => { const r = seeded(9); g.fillStyle = '#d9a06a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(120,66,30,${.06 + r() * .14})`; g.lineWidth = .5 + r() * 2; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + r() * 8 - 4, w * .6, y + r() * 8 - 4, w, y); g.stroke(); } }) })),
  china: () => once('china', () => new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: .22, clearcoat: .8, side: T.DoubleSide })),
  glass: () => once('glass', () => new T.MeshPhysicalMaterial({ color: '#eaf6ff', roughness: .04, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false, clearcoat: 1 })),
  rubber: c => new T.MeshStandardMaterial({ color: c, roughness: .6 }),
};
export const mesh = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; };
export const lathe = (pts, seg = 64) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg);
const cyl = (a, b, h, s = 48, open = false) => new T.CylinderGeometry(a, b, h, s, 1, open);
export const col = c => new T.Color(c);
export const mix = (a, b, t) => col(a).lerp(col(b), clamp(t));
// 焼き色。0=生 0.55=ちょうどよい 1=焦げ
export function bakeColor(base, k) { const s = [[0, base], [.28, mix(base, '#f0c878', .5)], [.55, mix(base, '#c4823c', .68)], [.8, col('#7b4018')], [1.05, col('#2c1710')]]; for (let i = 1; i < s.length; i++) if (k <= s[i][0]) return col(s[i - 1][1]).lerp(col(s[i][1]), (k - s[i - 1][0]) / (s[i][0] - s[i - 1][0])); return col('#2c1710'); }

// ---- 厨房 ----
export function kitchen() {
  const g = new T.Group();
  const marble = tex(1024, 1024, (c, w, h) => { const r = seeded(21); c.fillStyle = '#aecbc2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { let x = r() * w, y = r() * h, a = .6 + r() * .5; c.strokeStyle = `rgba(255,255,255,${.12 + r() * .3})`; c.lineWidth = .6 + r() * 5; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 22; j++) { a += (r() - .5) * .8; x += Math.cos(a) * 34; y += Math.sin(a) * 34; c.lineTo(x, y); } c.stroke(); } });
  g.add(mesh(new T.BoxGeometry(24, .5, 18), new T.MeshPhysicalMaterial({ map: marble, roughness: .22, clearcoat: .5 }), 0, -.25, 4, false));
  const tile = tex(512, 512, (c, w, h) => { const r = seeded(3); c.fillStyle = '#f8c6d0'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { c.fillStyle = `hsl(${346 + r() * 4},${72 + r() * 5}%,${77 + r() * 3}%)`; c.beginPath(); c.roundRect(x * 128 + (y % 2) * 64 + 3, y * 64 + 3, 122, 58, 5); c.fill(); } }, [9, 5.5]);
  g.add(mesh(new T.PlaneGeometry(34, 16), new T.MeshPhysicalMaterial({ map: tile, roughness: .3, clearcoat: .4 }), 0, 5, -5.2, false));
  // 棚と道具
  g.add(mesh(new T.BoxGeometry(15, .16, 1.1), M.wood(), 0, 4.3, -4.6)); const r = seeded(8), jar = ['#fff6e6', '#8a4f30', '#c3cf8e', '#d8334f', '#ffd35c', '#fbeee0', '#7b2946'];
  for (let i = 0; i < 9; i++) { const x = -6.4 + i * 1.6, h = .8 + r() * .5; g.add(mesh(cyl(.42, .42, h * .7, 24), M.rubber(jar[i % 7]), x, 4.4 + h * .35, -4.6)); g.add(mesh(cyl(.47, .47, h, 24), M.glass(), x, 4.4 + h / 2, -4.6, false)); g.add(mesh(cyl(.45, .45, .14, 24), M.wood(), x, 4.45 + h, -4.6)); }
  g.add(mesh(cyl(.035, .035, 13, 8).rotateZ(Math.PI / 2), M.gold(), 0, 3.5, -4.4)); for (let i = 0; i < 6; i++) { const x = -6.2 + i * 2.5, s = .34 + r() * .1, q = new T.Group(); q.add(mesh(lathe([[0, 0], [s, 0], [s * 1.03, .02], [s * 1.05, .2], [s * .99, .2], [s * .95, .04], [0, .04]], 40).rotateX(Math.PI / 2), M.copper()), mesh(new T.BoxGeometry(.07, .5, .03), M.steel(), 0, s + .24, .1)); q.position.set(x, 3.42 - s - .46, -4.5); g.add(q); }
  g.traverse(m => { m.castShadow = false; });
  return g;
}
export function dispose(o) { o.traverse(m => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); }); o.removeFromParent(); }

// ---- 果物と飾り ----
const keep = g => (g.userData.keep = true, g);
const berryGeo = () => once('sbg', () => { const g = lathe([[0, 0], [.09, .005], [.17, .05], [.2, .11], [.19, .18], [.14, .27], [.08, .34], [.03, .375], [0, .38]], 28); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .035 * Math.sin(a * 3 + 1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return keep(g); });
const berryMat = () => once('sbm', () => { const w = 256, h = 256, dots = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 13; x++) dots.push([(x + (y % 2) / 2) * w / 13, (y + .7) * h / 9.6]);
  const map = tex(w, h, c => { const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#f8586a'); g.addColorStop(.25, '#e01733'); g.addColorStop(1, '#c00a24'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (const [x, y] of dots) { c.fillStyle = 'rgba(120,0,20,.5)'; c.beginPath(); c.ellipse(x, y, 4.4, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#ffd98a'; c.beginPath(); c.ellipse(x, y, 2, 3.6, 0, 0, TAU); c.fill(); } });
  const bump = tex(w, h, c => { c.fillStyle = '#bbb'; c.fillRect(0, 0, w, h); for (const [x, y] of dots) { c.fillStyle = '#333'; c.beginPath(); c.ellipse(x, y, 5, 7, 0, 0, TAU); c.fill(); c.fillStyle = '#999'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); } }); return new T.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2, roughness: .3, clearcoat: .9, clearcoatRoughness: .12 }); });
const disc = (k, draw) => { const t = tex(256, 256, draw); return [M.gloss(k), new T.MeshPhysicalMaterial({ map: t, roughness: .2, clearcoat: 1 }), new T.MeshPhysicalMaterial({ map: t, roughness: .2, clearcoat: 1 })]; };
const maker = {
  strawberry: () => new T.Mesh(berryGeo(), berryMat()),
  blueberry: () => { const g = new T.Group(), m = once('blm', () => new T.MeshPhysicalMaterial({ color: '#39467e', roughness: .55, sheen: 1, sheenColor: col('#b9c6ff'), sheenRoughness: .4 })); g.add(new T.Mesh(once('blg', () => keep(new T.SphereGeometry(.09, 20, 14).translate(0, .08, 0))), m)); g.add(new T.Mesh(once('blc', () => keep(new T.TorusGeometry(.03, .012, 6, 10).rotateX(Math.PI / 2).translate(0, .168, 0))), once('blk', () => M.rubber('#20284f')))); return g; },
  raspberry: () => new T.Mesh(once('rbg', () => { const l = []; for (let j = 0; j < 6; j++) { const y = .03 + j * .035, rr = [.085, .105, .1, .083, .055, .012][j], n = [10, 11, 10, 8, 6, 1][j]; for (let i = 0; i < n; i++) { const a = (i + (j % 2) / 2) / n * TAU; l.push(new T.SphereGeometry(.032, 9, 7).translate(Math.cos(a) * rr, y, Math.sin(a) * rr)); } } return keep(mergeGeometries(l)); }), once('rbm', () => new T.MeshPhysicalMaterial({ color: '#d11f4d', roughness: .36, clearcoat: .6, sheen: .5, sheenColor: col('#ff9db5') }))),
  kiwi: () => new T.Mesh(once('kwg', () => keep(cyl(.23, .23, .05, 40).translate(0, .025, 0))), once('kwm', () => disc('#8a9a3a', (c, w) => { const m = w / 2, g = c.createRadialGradient(m, m, 0, m, m, m); g.addColorStop(0, '#f6f7d0'); g.addColorStop(.22, '#eef0b4'); g.addColorStop(.34, '#a9cf45'); g.addColorStop(.9, '#86b92c'); g.addColorStop(1, '#6b8f26'); c.fillStyle = g; c.fillRect(0, 0, w, w); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; c.strokeStyle = 'rgba(235,245,170,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(m + Math.cos(a) * 30, m + Math.sin(a) * 30); c.lineTo(m + Math.cos(a) * 112, m + Math.sin(a) * 112); c.stroke(); c.fillStyle = '#1f2411'; c.save(); c.translate(m + Math.cos(a) * (46 + i % 3 * 9), m + Math.sin(a) * (46 + i % 3 * 9)); c.rotate(a); c.beginPath(); c.ellipse(0, 0, 6, 2.7, 0, 0, TAU); c.fill(); c.restore(); } }))),
  orange: () => new T.Mesh(once('org', () => keep(cyl(.25, .25, .05, 40).translate(0, .025, 0))), once('orm', () => disc('#ff9a1f', (c, w) => { const m = w / 2; c.fillStyle = '#ff9417'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff0cf'; c.beginPath(); c.arc(m, m, 116, 0, TAU); c.fill(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; c.save(); c.translate(m, m); c.rotate(a); const g = c.createLinearGradient(0, 0, 108, 0); g.addColorStop(0, '#ffbf4d'); g.addColorStop(1, '#ff9d1c'); c.fillStyle = g; c.beginPath(); c.moveTo(10, 0); c.lineTo(100, -27); c.quadraticCurveTo(114, 0, 100, 27); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,235,170,.6)'; for (let j = 0; j < 7; j++) { c.beginPath(); c.moveTo(40 + j * 8, -8 + j * 3); c.lineTo(56 + j * 6, -9 + j * 3); c.stroke(); } c.restore(); } }))),
  mint: () => { const g = new T.Group(), m = once('mim', () => new T.MeshStandardMaterial({ color: '#4d9a3f', roughness: .6, side: T.DoubleSide })), geo = once('mig', () => { const p = new T.PlaneGeometry(.2, .11, 10, 4), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) + .1, k = Math.sin(clamp(x / .2) * Math.PI) ** .7, y = a.getY(i) * k; a.setXYZ(i, x, .04 + Math.abs(y) * .5 + .05 * Math.sin(x / .2 * Math.PI) + (i % 2) * .004, y); } p.computeVertexNormals(); return keep(p); }); [0, 2.2, 4.1].forEach((r, i) => { const l = new T.Mesh(geo, m); l.rotation.y = r; l.scale.setScalar(1 - i * .13); g.add(l); }); return g; },
  gold: () => { const g = new T.Group(); for (let i = 0; i < 4; i++) { const l = new T.Mesh(once('gog', () => keep(new T.PlaneGeometry(.075, .06, 2, 2).rotateX(-Math.PI / 2 + .3))), once('gom', () => new T.MeshStandardMaterial({ color: '#ffcf4a', metalness: 1, roughness: .2, side: T.DoubleSide }))); l.position.set(Math.sin(i * 2.4) * .035, .02 + i * .012, Math.cos(i * 2.4) * .035); l.rotation.set(i, i * 1.7, i * .4); g.add(l); } return g; },
  shard: () => { const m = new T.Mesh(once('shg', () => { const s = new T.Shape(); s.moveTo(-.12, 0); s.lineTo(.13, 0); s.quadraticCurveTo(.05, .3, .16, .62); s.quadraticCurveTo(-.06, .36, -.12, 0); return keep(new T.ExtrudeGeometry(s, { depth: .022, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }).translate(0, -.04, -.01)); }), once('shm', () => M.gloss('#3b1a0e'))); m.rotation.x = -.18; const g = new T.Group(); g.add(m); return g; },
};
export function fruit(kind) { const o = new T.Group(); o.add(maker[kind]()); o.traverse(m => { m.castShadow = m.receiveShadow = true; }); return o; }
export function plate(key) { // チョコのメッセージプレート
  const t = tex(512, 220, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a2214'; c.beginPath(); c.roundRect(0, 0, w, h, 0); c.fill(); c.strokeStyle = '#ffe9c4'; c.lineWidth = 7; c.beginPath(); c.roundRect(20, 20, w - 40, h - 40, 44); c.stroke(); c.fillStyle = '#fff4de'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${key === 'birthday' ? 58 : 78}px "Kaisei Decol", serif`; c.fillText(C.PLATES[key], w / 2, h / 2 + 4); });
  const g = new T.Group(), m = mesh(new T.BoxGeometry(1.16, .5, .05), [M.gloss('#43200f'), M.gloss('#43200f'), M.gloss('#43200f'), M.gloss('#43200f'), new T.MeshPhysicalMaterial({ map: t, roughness: .3, clearcoat: .6 }), M.gloss('#43200f')], 0, .27, 0); m.rotation.x = -.5; g.add(m); return g;
}
// 星口金の絞り。大きさ1で直径がおよそ1
const roseGeo = () => once('rose', () => { const N = 72, K = 30, pos = [], idx = []; for (let j = 0; j <= K; j++) { const t = j / K, y = t * .95, r = .5 * (1 - t) ** .72 * (1 + .1 * Math.sin(t * 3.1 * TAU - 1.2)); for (let i = 0; i <= N; i++) { const a = i / N * TAU, rr = r * (1 + .17 * Math.cos(7 * (a + t * 2.6))); pos.push(Math.cos(a) * rr + Math.sin(t * 5) * .02 * t, y, Math.sin(a) * rr); } } for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return keep(g); });
export const rosette = mat => mesh(roseGeo(), mat);

// ---- 焼き菓子 ----
const SH = {}; const shape2d = k => SH[k] ||= (() => { const s = new T.Shape(); if (k === 'round') s.absarc(0, 0, .34, 0, TAU); else { const N = 60; for (let i = 0; i <= N; i++) { const a = i / N * TAU; let x, y; if (k === 'heart') { x = .0225 * 16 * Math.sin(a) ** 3; y = .0225 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + .04; } else { const r = k === 'flower' ? .3 + .07 * Math.cos(6 * a) : .27 + .115 * Math.cos(5 * a) + .02 * Math.cos(10 * a); x = Math.sin(a) * r; y = Math.cos(a) * r; } i ? s.lineTo(x, y) : s.moveTo(x, y); } } return s; })();
export const cookieGeo = k => once('ck' + k, () => { const g = new T.ExtrudeGeometry(shape2d(k), { depth: .06, bevelSize: .025, bevelThickness: .025, bevelSegments: 3, curveSegments: 40 }); g.rotateX(-Math.PI / 2).translate(0, .025, 0); return keep(g); });
export const cutterGeo = k => once('ct' + k, () => { const p = shape2d(k).getSpacedPoints(80), pos = [], idx = []; p.forEach(v => pos.push(v.x, 0, -v.y, v.x * 1.02, .34, -v.y * 1.02)); for (let i = 0; i < p.length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return keep(g); });
const madeGeo = () => once('made', () => { const N = 60, K = 16, pos = [], idx = []; for (const side of [1, -1]) for (let j = 0; j <= K; j++) for (let i = 0; i < N; i++) { const q = j / K, a = i / N * TAU, up = Math.sin(a), wide = .25 * (.62 + .38 * smooth(up, -1, .5)), x = Math.cos(a) * wide * q, z = -up * .37 * q, fan = Math.atan2(x, .5 - z), dome = Math.sqrt(Math.max(0, 1 - q * q)); pos.push(x, side > 0 ? .1 + dome * .15 + .034 * Math.cos(fan * 24) * smooth(q, .12, .5) * dome : .1 - dome * .06, z); }
  for (let s = 0; s < 2; s++) for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const o = s * (K + 1) * N, a = o + j * N + i, b = o + j * N + (i + 1) % N, c = a + N, d = b + N; s ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return keep(g); });
const chouxGeo = () => once('chx', () => { const g = new T.SphereGeometry(.42, 48, 32), p = g.attributes.position, r = seeded(12), bumps = Array.from({ length: 26 }, () => new T.Vector3(r() - .5, r() * .8 - .1, r() - .5).normalize()); const v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); let k = 0; for (const b of bumps) { const d = n.dot(b); k = Math.max(k, smooth(d, .8, 1)); } v.multiplyScalar(.9 + .15 * k); if (v.y < -.2) v.y = -.2; p.setXYZ(i, v.x, v.y + .2, v.z); } g.computeVertexNormals(); return keep(g); });
const shellGeo = () => once('mcs', () => keep(lathe([[0, .075], [.3, .075], [.335, .085], [.35, .11], [.33, .17], [.26, .225], [.14, .25], [0, .255]], 48)));
const footGeo = () => once('mcf', () => { const g = lathe([[0, 0], [.33, 0], [.365, .02], [.36, .05], [.375, .07], [.34, .09], [0, .09]], 90), p = g.attributes.position, r = seeded(4), n = Array.from({ length: 91 }, r); n[90] = n[0]; for (let i = 0; i < p.count; i++) { const k = 1 + (n[Math.floor(i / 7)] - .5) * .07; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return keep(g); });
export const tint = (f, k = 'tint') => C.FLAVORS[f || 'vanilla'][k];
// 生地の風味。ガトー・グラサージュは、ココアを抜かないかぎりショコラ生地
export const batterOf = w => w.recipe === 'glacage' && !(w.mix && !w.mix.cocoa) ? 'choco' : w.flavor;
const macBase = f => ({ vanilla: '#f6e3bd', matcha: '#a9bd62', choco: '#8b5638', framboise: '#ea6d8c', citron: '#f7dc59' })[f];
// 1個ぶん。k=焼き色、s=大きさ、fill=詰めた量
export function piece(kind, w, k, s = 1, fill = 0) {
  const g = new T.Group(), b = tint(w.flavor, 'batter');
  if (kind === 'shell') { const m = mesh(madeGeo(), M.crust(bakeColor(b, k))); m.scale.set(s, .55 + .45 * s, s); g.add(m); }
  if (kind === 'choux') { const m = mesh(chouxGeo(), M.crust(bakeColor('#f6df9d', k))), low = w.fallen ? .55 : 1; m.scale.set(s, s * low, s); g.add(m); if (fill) { const c = rosette(M.cream(mix(tint(w.flavor), '#ffe08a', w.flavor === 'vanilla' ? .5 : 0))); c.scale.set(.72 * fill, .34 * fill, .72 * fill); c.position.y = .33 * s * low; m.scale.y *= .72; const lid = mesh(chouxGeo(), m.material); lid.scale.set(s * .74, s * .36 * low, s * .74); lid.position.y = .37 * s * low + .15 * fill; lid.rotation.set(-.16, 1, .06); g.add(c, lid); const sug = mesh(new T.SphereGeometry(.29 * s, 24, 8, 0, TAU, 0, .75), new T.MeshStandardMaterial({ color: '#fffdfa', roughness: 1, transparent: true, opacity: .6 }), 0, lid.position.y + .04 * s, 0, false); sug.scale.y = .62; g.add(sug); } }
  if (kind === 'macaron') { const c = mix(macBase(w.flavor), '#b98a4c', smooth(k, .5, .95)), top = M.cream(c), ft = M.sponge(mix(c, '#fff', .12)); const half = () => { const h = new T.Group(); const fm = mesh(footGeo(), ft), dr = w.dry ?? 1; h.add(mesh(shellGeo(), top), fm); if (dr < .88 || dr > 1.3) fm.scale.set(.93, 1, .93); if (dr < .6) for (let i = 0; i < 3; i++) { const c0 = mesh(new T.BoxGeometry(.2 - i * .04, .012, .014), M.rubber(mix(c, '#5a3418', .45)), -.05 + i * .07, .252, -.03 + i * .05, false); c0.rotation.y = i * 1.1; h.add(c0); } return h; }; const a = half(); a.scale.setScalar(s); if (fill) { const lo = half(); lo.scale.set(s, -s, s); lo.position.y = .255 * s; const gan = mesh(lathe([[0, 0], [.3, 0], [.335, .5], [.3, 1], [0, 1]], 40), M.cream(w.flavor === 'choco' ? '#4a2415' : mix(tint(w.flavor), macBase(w.flavor), .25)), 0, .25 * s, 0), t = .1 * fill; gan.scale.set(s * (.8 + .22 * fill), t, s * (.8 + .22 * fill)); a.position.y = .25 * s + t; g.add(lo, gan); } g.add(a); }
  if (kind in C.SHAPES) { const m = mesh(cookieGeo(kind), M.crust(bakeColor(mix(b, '#fff3d4', .35), k))); g.add(m); }
  return g;
}
// タルト台
// rim：縁をどれだけ型に沿わせたか（0〜1の並び、または保存した数字の列）。足りない所は内へ倒れて低くなる
export function tartShell(k, flavor, rim) { const rr = rim && [...rim].map(v => clamp(typeof v === 'string' ? v / 9 : v)), at = a => { if (!rr) return 1; const q = a / TAU * rr.length, i = Math.floor(q), f = q - i; return lerp(rr[i % rr.length], rr[(i + 1) % rr.length], f); }; const N = 180, prof = [[0, .02, 0], [1.5, .02, 0], [1.62, .42, 1], [1.7, .46, 1], [1.72, .42, 1], [1.6, 0, .6], [0, 0, 0]], pos = [], idx = []; prof.forEach(([r, y, w]) => { for (let i = 0; i <= N; i++) { const a = i / N * TAU, f = at(a), q = (r + w * .045 * Math.cos(a * 30) * f) * (y > .1 ? lerp(.87, 1, f) : 1); pos.push(Math.cos(a) * q, y > .1 ? y * lerp(.74, 1, f) : y, Math.sin(a) * q); } }); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = M.crust(bakeColor(mix(tint(flavor, 'batter'), '#fff3d4', .35), k)); m.side = T.DoubleSide; m.bumpMap = null; return mesh(g, m); }
// スポンジ。layers=true で生クリームと苺をはさんだ状態
export function sponge(w, layers) {
  const g = new T.Group(), b = tint(batterOf(w), 'batter'), k = w.bake ? w.bake.color : .5, h = H * (w.bake ? w.bake.rise : 1), side = M.sponge(mix(b, '#fff2c8', .25)), top = M.sponge(bakeColor(b, k * .85));
  if (layers) { for (const y of [0, .54]) g.add(mesh(cyl(R - .02, R - .02, .46, 80), side, 0, y + .23, 0)); g.add(mesh(cyl(R - .04, R - .04, .09, 64), M.cream(tint(w.flavor)), 0, .5, 0)); if (w.recipe === 'shortcake') for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, f = mesh(new T.SphereGeometry(.05, 10, 8), M.gloss(C.FILLS[w.fill ? w.fill.k : 'strawberry'].col), Math.cos(a) * (R - .06), .5, Math.sin(a) * (R - .06)); g.add(f); } }
  else { g.add(mesh(lathe([[0, 0], [R - .04, 0], [R, .05], [R, h - .1], [R - .08, h], [R * .5, h + .05], [0, h + .07]], 80), top)); }
  return g;
}

// ---- 塗った層（ナッペとグラサージュ）。厚みを格子で持ち、形にそのまま反映する ----
export class Coat {
  constructor(kind, color) {
    this.CL = 96; const p = []; for (let i = 0; i <= 11; i++) p.push([(R - .07) * i / 11, H, 0, 1]); for (const a of [.4, .8, 1.2]) p.push([R - .07 + Math.sin(a) * .07, H - .07 + Math.cos(a) * .07, Math.sin(a), Math.cos(a)]); for (let i = 0; i < 9; i++) p.push([R, H - .07 - (H - .07) * i / 8, 1, 0]);
    this.p = p; this.RW = p.length; this.top = 12; this.t = new Float32Array(this.RW * this.CL);
    const seg = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); this.area = p.map((q, i) => q[0] * ((i ? seg(q, p[i - 1]) : 0) + (i + 1 < p.length ? seg(q, p[i + 1]) : 0)) / 2 / this.CL); const sum = this.area.reduce((a, b) => a + b) * this.CL; this.area = this.area.map(a => a / sum);
    const idx = []; for (let j = 0; j < this.RW - 1; j++) for (let i = 0; i < this.CL; i++) { const a = j * this.CL + i, b = j * this.CL + (i + 1) % this.CL, c = a + this.CL, d = b + this.CL; idx.push(a, b, c, b, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.RW * this.CL * 3), 3)); g.setIndex(idx); this.mesh = mesh(g, kind === 'glaze' ? M.gloss(color) : M.cream(color)); this.mesh.material.side = T.DoubleSide; this.mesh.frustumCulled = false; this.sync();
  }
  sync() { const a = this.mesh.geometry.attributes.position, C0 = this.CL; let m = 0; for (let i = 0; i < C0; i++) m += this.t[i]; m /= C0; for (let j = 0; j < this.RW; j++) { const [r, y, nr, ny] = this.p[j]; for (let i = 0; i < C0; i++) { const t = (j ? this.t[j * C0 + i] : m) - .014, q = r + nr * t, an = i / C0 * TAU; a.setXYZ(j * C0 + i, Math.cos(an) * q, y + ny * t, Math.sin(an) * q); } } a.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); }
  // 塗れている割合と、表面のむら
  stats(goal) { let cov = 0, e = 0; for (let j = 0; j < this.RW; j++) for (let i = 0; i < this.CL; i++) { const t = this.t[j * this.CL + i], a = this.area[j]; if (t > .03) cov += a; e += Math.min(3, Math.abs(t - goal) / goal) * a; } return { cover: cov, rough: e }; }
  pack() { let s = ''; for (let j = 0; j < this.RW; j++) for (let i = 0; i < this.CL; i += 2) s += String.fromCharCode(48 + Math.round(clamp(this.t[j * this.CL + i] / .35) * 74)); return s; }
  unpack(s) { const h = this.CL / 2; for (let j = 0; j < this.RW; j++) for (let i = 0; i < h; i++) { const a = (s.charCodeAt(j * h + i) - 48) / 74 * .35, b = (s.charCodeAt(j * h + (i + 1) % h) - 48) / 74 * .35; this.t[j * this.CL + i * 2] = a; this.t[j * this.CL + i * 2 + 1] = (a + b) / 2; } this.sync(); return this; }
}
export const coatColor = w => w.recipe === 'glacage' ? { choco: '#35160b', framboise: '#b3123c', matcha: '#6f8a34', citron: '#e9b91c', vanilla: '#f6ead2' }[w.flavor] || '#35160b' : tint(w.flavor);
export const topY = w => w.recipe === 'tart' ? .4 : w.coat ? H + .075 : H;
// 飾りを、その下にある物の高さに合わせて置く
export function decoY(w, items, i) { const [k, x, z] = items[i]; let y = topY(w); for (const p of w.pipes || []) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < p[2] * .42) y = Math.max(y, topY(w) + p[2] * .95 * (.72 - d / p[2] * .6)); } for (let j = 0; j < i; j++) { const f = C.FRUITS[items[j][0]], d = Math.hypot(items[j][1] - x, items[j][2] - z); if (d < f.r * .8) y = Math.max(y, items[j].y + f.h * (f.h > .1 ? .75 : 1) * (1 - d / f.r * .4)); } items[i].y = y; return y; }
export function addDeco(g, w) { const items = (w.deco || []).map(d => [...d]); items.forEach((d, i) => { const f = fruit(d[0]); f.position.set(d[1], decoY(w, items, i), d[2]); f.rotation.y = d[3] || 0; g.add(f); }); }
export const PLATE_AT = [0, .1];
export const onPlate = (w, k, x, z) => !!w.plate && w.plate !== 'none' && Math.abs(x) < .58 + C.FRUITS[k].r * .7 && Math.abs(z - PLATE_AT[1]) < .24 + C.FRUITS[k].r * .7;
export function cakeBody(w) { // 塗りと絞りまで
  const g = new T.Group(); if (w.recipe === 'tart') { g.add(tartShell(w.bake.color, w.flavor, w.rim)); const c = mesh(lathe([[1.6, .3], [1.6, .36], [1.3, .39], [0, .4]], 64), M.gloss(mix(tint(w.flavor), '#ffdb70', w.flavor === 'vanilla' ? .6 : .1))); g.add(c); }
  else { g.add(sponge(w, true)); if (w.coat) g.add(new Coat(w.recipe === 'glacage' ? 'glaze' : 'cream', coatColor(w)).unpack(w.coat).mesh); const m = M.cream(w.recipe === 'glacage' ? mix(tint(w.flavor), '#fff8ec', .55) : tint(w.flavor)); for (const p of w.pipes || []) { const r = rosette(m); r.scale.setScalar(p[2]); r.position.set(p[0], topY(w) - .01, p[1]); r.rotation.y = p[0] * 9; g.add(r); } }
  if (w.plate && w.plate !== 'none') { const p = plate(w.plate); p.position.set(PLATE_AT[0], topY(w) + .06, PLATE_AT[1]); g.add(p); }
  return g;
}
export function stand(r = 1.95, h = .75) { const g = new T.Group(); g.add(mesh(lathe([[0, h - .05], [r - .1, h - .05], [r, h + .05], [r - .03, h + .07], [r - .12, h], [0, h]], 80), M.china())); g.add(mesh(lathe([[.75, 0], [.7, .06], [.25, .16], [.16, h * .5], [.3, h - .05]], 48), M.china())); g.add(mesh(new T.TorusGeometry(r - .01, .018, 8, 90).rotateX(Math.PI / 2), M.gold(), 0, h + .06, 0)); return g; }
// 完成品。保存した w だけから、いつでも同じ姿を作り直せる
export function product(w) {
  const g = new T.Group(), put = (o, x, y, z, ry = 0, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); }, k = w.bake ? w.bake.color : .55, ds = w.dots || [], fl = w.fills || [];
  if (C.RECIPES[w.recipe].cake || w.recipe === 'tart') { g.add(cakeBody(w)); addDeco(g, w); }
  if (w.recipe === 'madeleine') for (let i = 0; i < 8; i++) { const a = i / 6 * TAU, m = piece('shell', w, k, ds[i] || 1); m.scale.setScalar(1.5); i < 6 ? put(m, Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05, a + Math.PI) : put(m, i === 6 ? -.22 : .27, i === 6 ? 0 : .2, i === 6 ? -.05 : .12, i === 6 ? .5 : -1, 0, i === 6 ? 0 : -.25); }
  if (w.recipe === 'sabre') { const cs = (w.cuts || []).slice(0, 12), n = cs.length; cs.forEach((c, i) => { const inn = i >= 8, a = i / (inn ? Math.max(1, n - 8) : Math.min(8, n)) * TAU; put(piece(c[0], w, k), Math.sin(a) * (inn ? .42 : 1.12), inn ? .1 + (i - 8) * .085 : .02, Math.cos(a) * (inn ? .42 : 1.12), a, inn ? 0 : .12, 0); }); }
  if (w.recipe === 'choux') for (let i = 0; i < 6; i++) { const a = i / 5 * TAU; i < 5 ? put(piece('choux', w, k, ds[i] || 1, fl[i] || 1), Math.sin(a) * .92, 0, Math.cos(a) * .92, a) : put(piece('choux', w, k, ds[5] || 1, fl[5] || 1), 0, .5, 0, 1); }
  if (w.recipe === 'macaron') for (let i = 0; i < 8; i++) { const a = i / 5 * TAU; i < 5 ? put(piece('macaron', w, k, ds[i] || 1, fl[i] || 1), Math.sin(a) * .84, .02, Math.cos(a) * .84, a) : put(piece('macaron', w, k, ds[i] || 1, fl[i] || 1), Math.sin((i - 5) / 3 * TAU + .5) * .4, .64, Math.cos((i - 5) / 3 * TAU + .5) * .4, a, .06, .05); }
  return g;
}
export { T, TAU, cyl, seeded };
