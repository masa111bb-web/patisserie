// 音。録音素材は使わず、弦・鍵盤・金属・水の鳴り方を計算して波形を作り、その場で演奏する
const SR = 32000, TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), hz = m => 440 * 2 ** ((m - 69) / 12);
const len = s => new Float32Array(Math.round(s * SR));
function norm(a, peak) { let m = 0, dc = 0; for (const v of a) dc += v; dc /= a.length; for (let i = 0; i < a.length; i++) { a[i] -= dc; m = Math.max(m, Math.abs(a[i])); } if (m) for (let i = 0; i < a.length; i++) a[i] *= peak / m; const f = Math.min(400, a.length >> 2); for (let i = 0; i < f; i++) a[a.length - 1 - i] *= i / f; return a; }
function biquad(a, type, f, q = .7) { // 低域だけ・高域だけ・帯域だけを通す
  const w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / 2 / q, n = 1 + al, b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'hp' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al], o = new Float32Array(a.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i], y = (b[0] * x + b[1] * x1 + b[2] * x2 + 2 * c * y1 - (1 - al) * y2) / n; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; } return o;
}
const hiss = s => { const a = len(s); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; return a; };
function ring(a, at, f, amp, dec, bend = 0) { // 減っていく1本の響き。bend は音程の上がり方（水の泡）
  const s = Math.round(at * SR), n = Math.min(a.length - s, Math.round(dec * 7 * SR)); let p = rnd(TAU); for (let i = 0; i < n; i++) { const t = i / SR; p += TAU * f * (1 + bend * t) / SR; a[s + i] += Math.sin(p) * amp * Math.exp(-t / dec) * Math.min(1, i / 24); }
}
const addTo = (a, b, k = 1, at = 0) => { const s = Math.round(at * SR); for (let i = 0; i < b.length && s + i < a.length; i++) a[s + i] += b[i] * k; return a; };

// ---- 楽器 ----
function pluck(f, sec, t60, soft, pick) { // はじいた弦（弦を行き来する波を、少しずつ丸めていく）
  const o = len(sec), d = SR / f - soft, N = Math.floor(d), fr = d - N, line = new Float32Array(N + 1), g = 10 ** (-3 / (f * t60)); let e = biquad(hiss((N + 1) / SR + .001), 'lp', Math.min(5200, f * 9 + 900)); const k = Math.max(1, Math.round(N * pick)); for (let i = 0; i <= N; i++) line[i] = e[i] - (e[(i + k) % (N + 1)] || 0) * .8;
  let p = 0, lp = 0; for (let i = 0; i < o.length; i++) { const a = line[p], q = (p + 1) % (N + 1), x = a * fr + line[q] * (1 - fr); lp = x * (1 - soft) + lp * soft; line[p] = lp * g; o[i] = a; p = q; } return o;
}
function guitar(m) { const f = hz(m), s = pluck(f, 2.8, 3.2 - (m - 48) * .04, .42, .22), body = biquad(s, 'bp', 105, 2), b2 = biquad(s, 'bp', 215, 2.2), o = biquad(s, 'lp', 4200); addTo(o, body, 1.1); addTo(o, b2, .9); addTo(o, biquad(hiss(.012), 'bp', 1900, .8), .12); return norm(o, .8); }
function bass(m) { const s = pluck(hz(m), 1.7, 1.5, .5, .3), o = biquad(s, 'lp', 1100); addTo(o, biquad(s, 'bp', 160, 1.6), .8); addTo(o, biquad(hiss(.02), 'bp', 700, .9), .1); return norm(o, .85); }
function piano(m) { // 弦のわずかな硬さと、3本の弦のうなり、ハンマーの当たる音まで入れる
  const f = hz(m), o = len(3.4), B = .00025 * 2 ** ((m - 60) / 12); for (let n = 1; n <= 14; n++) { const fn = f * n * Math.sqrt(1 + B * n * n); if (fn > 9000) break; const a = Math.abs(Math.sin(n * Math.PI / 8.2)) * Math.exp(-n * f / 1500) / n ** .55, d = 1.9 / (1 + n * .32) * 2 ** (-(m - 60) / 26);
    for (const u of [-.35, 0, .4]) { const w = TAU * fn * (1 + u * .00045) / SR, c = 2 * Math.cos(w), ph = rnd(.5); const k1 = Math.exp(-2.6 / d / SR), k2 = Math.exp(-.75 / d / SR); let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e1 = .72 * a, e2 = .28 * a; for (let i = 0; i < o.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; o[i] += y * (e1 + e2); e1 *= k1; e2 *= k2; } } } for (let i = 0; i < 70; i++) o[i] *= i / 70;
  norm(o, .8); addTo(o, biquad(hiss(.05).map((v, i) => v * Math.exp(-i / 380)), 'lp', 420), .22); return biquad(o, 'lp', 5200);
}
function brush(long) { const s = long ? .34 : .13, a = hiss(s), n = a.length; for (let i = 0; i < n; i++) { const t = i / n; a[i] *= long ? Math.sin(Math.PI * t) ** 1.6 * (.75 + .25 * Math.random()) : Math.exp(-t * 6) * Math.min(1, i / 60); } return norm(biquad(biquad(a, 'hp', 1500), 'lp', 7500), .5); }

// ---- 一度だけ鳴る音 ----
const knock = (l, s, n) => { const a = len(s); for (const [f, k, d] of l) ring(a, 0, f * rnd(1.04, .96), k, d); addTo(a, biquad(hiss(.012), 'lp', n), .5); return a; };
const bell = (f, d) => { const a = len(d * 3.2); [[1, 1, 1], [2.02, .35, .7], [2.76, .5, .55], [5.4, .3, .28], [8.93, .14, .13]].forEach(([r, k, q]) => { if (f * r < 14000) { ring(a, 0, f * r, k, d * q); ring(a, 0, f * r * 1.0016, k * .5, d * q); } }); return a; };
const HIT = {
  tap: () => norm(knock([[1150, .5, .012], [2300, .2, .007], [520, .4, .016]], .12, 3500), .32), // 木の台を指で軽くたたく
  pop: () => norm(knock([[290, .8, .03], [640, .7, .018], [1250, .25, .01]], .25, 1900), .5), // やわらかい物を置く
  bad: () => { const a = len(.5); [0, .13].forEach(t => addTo(a, knock([[230, .8, .05], [520, .8, .03], [980, .35, .015]], .3, 1500), 1, t)); return norm(a, .5); },
  good: () => norm(bell(2093, .5), .3), // 受け渡し口のベル
  door: () => { const a = len(2.4); [[0, 2637], [.09, 3136], [.23, 2637], [.34, 3520], [.52, 3136]].forEach(([t, f]) => addTo(a, bell(f, .28), rnd(1, .5), t)); return norm(a, .22); }, // 店の扉の鈴
  coin: () => { const a = len(.7); for (let i = 0; i < 4; i++) addTo(a, bell(rnd(5200, 3600), .05), rnd(1, .4), i * .055 + rnd(.02)); return norm(a, .16); },
  dish: () => { const a = len(.5); for (let i = 0; i < 2; i++) for (const f of [1720, 2890, 4310, 6100]) ring(a, i * rnd(.13, .07), f * rnd(1.08, .94), rnd(.6, .2), rnd(.07, .03)); return norm(a, .3); }, // 遠くで皿が触れ合う
};
// ---- 作業の物音 ----
const bubbles = (a, n, lo, hi, amp, d) => { const s = a.length / SR; for (let i = 0; i < n; i++) { const f = lo * (hi / lo) ** Math.random(); ring(a, rnd(Math.max(.01, s - .06)), f, amp * rnd(1, .2), d * rnd(1.4, .6) * (lo / f) ** .4, rnd(9, 2)); } return a; };
const swell = (a, fn) => { for (let i = 0; i < a.length; i++) a[i] *= fn(i / SR); return a; };
const hump = (s, p = 1) => t => Math.max(0, Math.sin(Math.PI * Math.min(1, t / s))) ** p, fade = (d, up = .004) => t => Math.min(1, t / up) * Math.exp(-t / d);
const grit = (s, n, lo, hi) => { const a = len(s); for (let i = 0; i < n; i++) a[Math.floor(Math.random() * a.length)] += rnd(1, -1) * Math.random() ** 2; return norm(biquad(biquad(a, 'hp', lo), 'lp', hi), 1); }; // 細かな粒がこすれる音
const air = (s, f, q, top = 9000) => norm(biquad(biquad(hiss(s), 'bp', f, q), 'lp', top), 1);
const mixOf = (s, peak, ...l) => { const a = len(s); for (const [b, k, at = 0] of l) addTo(a, b, k, at); return norm(a, peak); };
Object.assign(HIT, {
  cutter: () => mixOf(.35, .6, [swell(grit(.1, 260, 350, 2400), hump(.1)), .5], [knock([[430, 1, .022], [980, .5, .014], [2150, .3, .02], [3900, .16, .03]], .2, 2600), .8, .085]), // 生地に沈み、台に当たる
  saw: () => mixOf(1, .5, ...[0, .2, .41, .6].map((t, i) => [swell(addTo(grit(.22, 900, 600, 3800), air(.22, i % 2 ? 1500 : 1150, 1), .35), hump(.22, .8)), rnd(1, .7), t])), // 波刃でスポンジを切る
  prick: () => mixOf(.12, .4, [swell(grit(.03, 60, 800, 4500), fade(.01, .001)), .6], [knock([[720, .8, .012], [1650, .4, .008]], .1, 2400), .5]),
  poke: () => mixOf(.2, .3, [swell(air(.16, 520, .8, 1500), fade(.035)), 1]),
  lay: () => mixOf(.2, .42, [swell(air(.12, 900, .6, 2600), fade(.018, .002)), 1], [bubbles(len(.12), 3, 500, 1100, .4, .01), .5, .01]), // 湿った物をそっと置く
  blob: () => mixOf(.34, .5, [swell(air(.2, 480, .7, 1800), fade(.04, .006)), 1], [bubbles(len(.2), 5, 320, 700, .5, .018), .6, .03]),
  powder: () => mixOf(.7, .4, [swell(air(.65, 1700, .4, 5500), fade(.16, .03)), .8], [swell(grit(.6, 700, 900, 5000), fade(.14, .03)), .4]), // 粉がぱさっと落ちる
  sugar: () => mixOf(.65, .36, [swell(grit(.6, 3200, 2400, 9500), hump(.6, .7)), 1]),
  egg: () => mixOf(.6, .5, [swell(grit(.05, 120, 1300, 7000), fade(.012, .001)), .8], [swell(grit(.09, 160, 1500, 7500), fade(.03, .002)), .5, .11], [HIT.blob(), 1, .23]),
  splash: () => mixOf(.75, .42, [swell(bubbles(norm(air(.7, 1150, .5), .4), 90, 480, 2300, .3, .012), hump(.7, .6)), 1]),
  ignite: () => mixOf(.75, .5, ...[0, .1, .2].map(t => [swell(grit(.012, 30, 2500, 9000), fade(.003, .0005)), .6, t]), [swell(air(.4, 380, .4, 1800), fade(.09, .03)), 1, .22]), // カチカチ、ボッ
  oven: () => mixOf(.75, .55, [swell(grit(.24, 80, 700, 2600), hump(.24)), .22], [knock([[240, 1, .05], [560, .7, .04], [1270, .35, .03], [2380, .16, .025]], .4, 1700), 1, .22]), // 重い扉
  tray: () => mixOf(.8, .5, [swell(grit(.34, 800, 1200, 6000), hump(.34)), .4], [knock([[690, .7, .05], [1430, .6, .06], [2610, .4, .05], [4150, .2, .035]], .4, 3500), .8, .32]), // 天板を滑らせて置く
  dial: () => mixOf(.08, .3, [knock([[1900, .6, .005], [3300, .4, .004]], .05, 5000), 1]),
  timer: () => mixOf(1.3, .2, [bell(2489, .22), 1], [bell(2489, .22), .9, .2]),
  lift: () => mixOf(.16, .3, [bubbles(len(.1), 2, 420, 700, .6, .016), .8], [swell(air(.08, 1300, .8, 3200), fade(.014)), .4]), // 口金を離す
  shut: () => mixOf(.3, .3, [knock([[520, .8, .02], [1300, .4, .012], [3100, .2, .03]], .25, 2600), 1]),
});
// 手の動き1回ぶんの短い物音。動く速さに合わせて重ねていく
const GRAIN = {
  clink: () => { const a = len(.2), n = 4 + Math.floor(rnd(5)); for (let j = 0; j < n; j++) { const u = rnd(.05); for (const [f, k, d] of [[610, .22, .03], [1240, .4, .022], [2380, .5, .02], [3750, .4, .016], [5300, .26, .011], [7400, .14, .007]]) ring(a, u, f * rnd(1.03, .97), k * rnd(1, .1), d * rnd(1.3, .7)); addTo(a, swell(grit(.02, 30, 1800, 9000), fade(.004, .0005)), rnd(.5, .15), u); } return norm(a, .5); }, // 細い針金の束が、ボウルの肌に次々触れる
  slosh: () => mixOf(.36, .5, [swell(bubbles(norm(air(.34, rnd(820, 620), .5, 3500), .5), 26, 380, 1700, .3, .012), hump(.34, 1.1)), 1]),
  foam: () => mixOf(.32, .5, [swell(air(.3, rnd(1700, 1300), .4, 3800), hump(.3, 1.4)), .8], [swell(grit(.3, 500, 1500, 6000), hump(.3, 1.4)), .35]),
  smear: () => mixOf(.55, .5, [swell(air(.5, rnd(760, 560), .6, 2200), hump(.5, 1.4)), .8], [swell(bubbles(len(.5), 16, 300, 950, .5, .014), hump(.5)), .5], [swell(grit(.5, 400, 700, 2800), hump(.5, 1.4)), .25]),
  scrape: () => mixOf(.36, .5, [swell(biquad(grit(.34, 700, 500, 4000), 'bp', rnd(1600, 1150), 1.6), hump(.34, .8)), 1], [swell(air(.34, 2500, 1, 5000), hump(.34)), .12]), // ゴムべらがボウルをこする
  spread: () => mixOf(.34, .5, [swell(air(.32, rnd(1150, 850), .5, 2600), hump(.32, 1.2)), .8], [swell(bubbles(len(.32), 9, 500, 1300, .4, .008), hump(.32)), .3]),
  steel: () => mixOf(.4, .5, [swell(air(.36, rnd(3500, 2900), 2.2, 6500), hump(.36, .9)), .8], [swell(grit(.36, 700, 2000, 7000), hump(.36)), .3]), // 薄い鋼のパレット
  roll: () => mixOf(.4, .5, [swell(air(.36, rnd(520, 400), .7, 1500), hump(.36)), .8], [swell(grit(.36, 260, 350, 1600), hump(.36)), .7], [swell(grit(.36, 500, 1800, 5000), hump(.36)), .14]),
  peg: () => norm(knock([[390, .8, .02], [870, .6, .014], [1720, .25, .009]], .12, 2200), .5), // 麺棒の軸
  squish: () => mixOf(.24, .5, [swell(bubbles(len(.22), 15, 480, 1500, .5, .009), hump(.22)), .8], [swell(air(.22, 1000, .9, 2600), hump(.22)), .3]),
  dab: () => mixOf(.24, .5, [swell(air(.2, rnd(1700, 1300), .6, 4500), fade(.045, .02)), .7], [swell(bubbles(len(.2), 8, 800, 2100, .5, .008), hump(.2)), .5]),
  press: () => mixOf(.3, .5, [swell(air(.28, 540, .7, 1700), hump(.28)), .8], [swell(grit(.28, 160, 400, 2000), hump(.28)), .5]),
};
// どの動きで、どの物音を、どれくらい重ねるか。v は速さ、x は生地の状態（0 さらさら〜1 もったり）
const STROKE = {
  whisk: { rate: v => 2 + 6 * v, go(g, v, x, n) { const p = n % 2 ? .18 : -.18; g('slosh', (1 - x) * (.22 + .5 * v), .85 + .3 * v, 0, p); g('foam', x * (.2 + .45 * v), .85 + .25 * v, 0, p); g('clink', (.12 + .42 * v) * (1 - .5 * x), 1 - .06 * x, 9000 - 6400 * x, p); } }, // 泡立つほど、金属の音がこもる
  fold: { rate: v => 1.5 + 2.6 * v, go(g, v, x, n) { g('smear', .3 + .4 * v, .85 + .3 * v); if (n % 3 === 0) g('scrape', .1 + .24 * v, rnd(1.1, .9), 0, rnd(.2, -.2)); } },
  spread: { rate: v => 4 + 4 * v, go(g, v, x, n) { g('spread', (.36 + .5 * v) * (.5 + .5 * x), .85 + .3 * v); if (n % 4 === 0 || x < .35) g('steel', (.08 + .18 * v) * (1.3 - x), rnd(1.06, .94)); } }, // クリームが減ると、鋼の音が出る
  roll: { rate: v => 4 + 5 * v, go(g, v, x, n, m) { g('roll', .35 + .5 * v, .85 + .3 * v); if (m.x !== x) g('peg', .22 + .2 * v, rnd(1.08, .92)); } }, // 向きを変えると、軸が鳴る
  squeeze: { rate: () => 7, go(g, v, x, n) { g('squish', .3 * v + .1, .85 + .02 * (n % 9)); } },
  brush: { rate: () => 3.6, go(g, v, x) { g('dab', .2 + .4 * v, rnd(1.1, .9)); } },
  press: { rate: () => 4, go(g, v) { g('press', .3 + .3 * v, rnd(1.1, .9)); } },
  stir: { rate: () => 1.5, go(g, v, x, n) { g('smear', .22, 1); g('scrape', .13, n % 2 ? .82 : .9); } },
};
// ---- 続けて鳴る音（つなぎ目が出ないよう、頭と終わりを重ねる） ----
const loopOf = a => { const f = Math.round(.25 * SR), n = a.length - f, o = a.slice(0, n); for (let i = 0; i < f; i++) { const k = i / f; o[i] = a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k); } return o; };
const LOOP = {
  pour() { return norm(bubbles(norm(biquad(hiss(3.25), 'bp', 800, .5), .24), 230, 260, 1150, .24, .016), .5); }, // とろみのあるものが流れ落ちる
  flame() { const a = norm(biquad(biquad(hiss(4.25), 'bp', 420, .4), 'lp', 1600), .5); let g = 1, to = 1; for (let i = 0; i < a.length; i++) { if (i % 900 === 0) to = rnd(1, .55); g += (to - g) * .002; a[i] *= g; } return addTo(a, norm(biquad(hiss(4.25), 'hp', 3500), .05)); },
  simmer() { return norm(bubbles(norm(biquad(hiss(3.25), 'bp', 900, .5), .05), 85, 420, 1500, .3, .014), .5); }, // 鍋肌の小さな泡
  boil() { return norm(bubbles(bubbles(norm(biquad(hiss(3.25), 'bp', 700, .4), .2), 330, 230, 950, .28, .022), 200, 800, 2000, .12, .009), .5); }, // ぐらぐら
  sizzle() { const a = norm(biquad(hiss(3.25), 'hp', 2600), .1); for (let i = 0; i < 1100; i++) ring(a, rnd(3.15), rnd(8500, 1800), rnd(.3, .02) * Math.random(), rnd(.003, .0007)); return norm(a, .5); }, // バターの水分がはぜる
  fan() { const a = biquad(hiss(6.25), 'lp', 260); for (let i = 0; i < a.length; i++) a[i] += .05 * Math.sin(TAU * 100 * i / SR) + .02 * Math.sin(TAU * 200 * i / SR); return norm(a, .5); }, // 換気扇と冷蔵庫
  oven() { const a = biquad(hiss(5.25), 'bp', 210, .5); norm(a, .5); for (let i = 0; i < 14; i++) ring(a, rnd(5.1), rnd(3200, 1500), rnd(.05, .01), .004); return a; },
  rain() { const a = norm(biquad(biquad(hiss(6.25), 'hp', 700), 'lp', 6500), .3); for (let i = 0; i < 500; i++) ring(a, rnd(6.1), rnd(5200, 1400), rnd(.13, .02), rnd(.005, .0015)); return norm(bubbles(a, 40, 600, 1500, .1, .012), .5); },
  crowd() { const o = len(8.25); for (let v = 0; v < 9; v++) { const f = rnd(230, 105), a = len(8.25); let p = 0, g = 0, to = 0, nx = 0, pit = f; for (let i = 0; i < a.length; i++) { if (i >= nx) { to = Math.random() < .34 ? 0 : rnd(1, .4); pit = f * rnd(1.18, .88); nx = i + rnd(.24, .09) * SR; } g += (to - g) * .0016; p += pit / SR; p %= 1; a[i] = (p * 2 - 1 + rnd(.3, -.3)) * g; } const c = biquad(a, 'bp', rnd(720, 380), 2.2); addTo(c, biquad(a, 'bp', rnd(1700, 1050), 3), .45); addTo(o, c, rnd(1, .5)); } return norm(biquad(o, 'lp', 1500), .5); }, // 言葉にならない店内の話し声
};
const LEVEL = { pour: .6, flame: .42, simmer: .6, boil: .7, sizzle: .5 }, EVERY = .2;

// ---- 曲（このゲームのために作ったボサノバ風の16小節） ----
const CH = { F: [[52, 57, 60, 67], 41, 36], Dm: [[53, 57, 60, 64], 38, 45], Gm: [[53, 58, 62, 69], 43, 38], C: [[52, 58, 62, 69], 36, 43], Am: [[55, 60, 64, 67], 45, 40], D: [[54, 60, 63, 69], 38, 45], Cs: [[53, 58, 62, 67], 36, 43], Bb: [[50, 57, 60, 65], 46, 41], Bbm: [[49, 55, 58, 65], 46, 41] };
const FORM = ['F', 'Dm', 'Gm', 'C', 'Am', 'D', 'Gm', 'Cs', 'Bb', 'Bbm', 'Am', 'Dm', 'Gm', 'C', 'F', 'F'];
const TUNE = [[[2, 72], [3, 69], [4, 72]], [[0, 69], [3, 67], [4, 65]], [[1, 69], [2, 70], [3, 74], [6, 72]], [[0, 69], [6, 67], [7, 69]], [[0, 67], [3, 64], [4, 67]], [[0, 66], [3, 69], [4, 72], [6, 75]], [[0, 74], [4, 70], [5, 69], [6, 67]], [[0, 67]], [[1, 65], [2, 69], [3, 72], [6, 77]], [[0, 77], [3, 73], [4, 70]], [[0, 72], [4, 67], [5, 69], [6, 72]], [[0, 69]], [[1, 74], [2, 72], [3, 70], [4, 69], [6, 67]], [[0, 64], [3, 67], [4, 69], [6, 70], [7, 69]], [[0, 67], [2, 69]], [[4, 84]]];
const E8 = 60 / 92 / 2; // 8分音符の長さ
const near = (o, m) => Object.keys(o).map(Number).reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a);
// 1小節ぶんの演奏を [楽器, 音, 時刻, 強さ] の並びで返す
function bar(n) {
  const i = n % 16, turn = Math.floor(n / 16) % 4, [v, b1, b2] = CH[FORM[i]], l = [], t = (e, w = .009) => Math.max(0, e * E8 + rnd(w, -w)), hum = k => k * rnd(1.12, .86);
  for (const [e, k] of i % 2 ? [[2, .8], [5, .9]] : [[0, .9], [3, .75], [6, .85]]) { const at = t(e); v.forEach((m, j) => l.push(['guitar', m, at + j * rnd(.014, .006), hum(k * .26)])); }
  l.push(['bass', b1, t(0), hum(.6)], ['bass', b2, t(4), hum(.5)]); if (Math.random() < .55) l.push(['bass', b2, t(3), hum(.3)]); if (Math.random() < .4) l.push(['bass', CH[FORM[(i + 1) % 16]][1], t(7), hum(.32)]);
  for (let e = 0; e < 8; e++) l.push(['brush', e % 4 === 2 ? 1 : 0, t(e, .006), hum(e % 4 === 2 ? .17 : e % 2 ? .05 : .08)]);
  if (turn === 1 || turn === 2 && i >= 8) for (const [e, m] of TUNE[i]) l.push(['piano', m, t(e, .016), hum(.4)]); // 主旋律
  if (turn === 2 && i < 8) for (const [e, m] of TUNE[i]) l.push(['guitar', m - 12, t(e, .012), hum(.5)]);
  if (turn === 3) { const q = [...v, v[1] + 12, v[2] + 12], k = 1 + Math.floor(rnd(3)); let e = Math.floor(rnd(4)); for (let j = 0; j < k && e < 8; j++, e += 1 + Math.floor(rnd(3))) l.push(['piano', q[2 + Math.floor(rnd(q.length - 2))] + 12, t(e, .016), hum(.3)]); } // 和音の音で軽く遊ぶ
  if (i === 15) v.forEach((m, j) => l.push(['piano', m, t(2) + j * .045, hum(.2)]));
  return l;
}
const NOTES = { piano: [49, 53, 57, 60, 63, 66, 69, 72, 75, 79, 84], guitar: [49, 52, 55, 58, 61, 64, 67, 70], bass: [36, 39, 42, 45] };

export function makeSound({ scene, make = () => new (window.AudioContext || window.webkitAudioContext)() }) {
  let ac = null, out, music, amb, fx, room, grains = {}, moves = {}, on = { music: true, sfx: true }, hits = {}, loops = {}, inst = {}, n = 0, nextAt = 0, ready = false, last = {}, dishAt = 0; try { for (const k in on) on[k] = (localStorage.getItem('patisserie-' + k) ?? localStorage.getItem('patisserie-sound')) !== 'off'; } catch {}
  const buf = (a, c = 1) => { const b = ac.createBuffer(c, a.length, SR); b.copyToChannel(a, 0); return b; }, rest = () => new Promise(f => setTimeout(f, 0));
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  function play(b, at, v, to, rate = 1, pan = 0, top = 0) { const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; let g = gain(v, to); const end = g; if (top) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = top; f.connect(g); g = f; } if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(g); s.connect(p); } else s.connect(g); s.start(Math.max(at, ac.currentTime)); s.onended = () => end.disconnect(); }
  function graph() {
    out = ac.createDynamicsCompressor(); out.threshold.value = -12; out.ratio.value = 6; out.attack.value = .004; out.release.value = .2; const safe = ac.createWaveShaper(); safe.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < .6 ? a : .6 + .32 * Math.tanh((a - .6) / .32)); }); out.connect(safe); safe.connect(ac.destination); // 大きすぎる音だけを丸めて、音割れを防ぐ
    const k = SR / ac.sampleRate, ir = ac.createBuffer(2, Math.floor(1.5 * ac.sampleRate), ac.sampleRate); // 響きの部品は、再生側と同じ周波数でないと使えない
    for (let c = 0; c < 2; c++) { let a = biquad(hiss(1.5), 'lp', 3400); for (let i = 0; i < a.length; i++) a[i] *= Math.exp(-i / SR / .26) * Math.min(1, i / 300) * .8; for (let j = 0; j < 7; j++) a[Math.round(rnd(.05, .008) * SR)] += rnd(.6, .2); a = norm(a, .5); ir.copyToChannel(Float32Array.from({ length: ir.length }, (_, i) => { const x = i * k, q = Math.floor(x); return (a[q] || 0) * (1 - x + q) + (a[q + 1] || 0) * (x - q); }), c); }
    room = ac.createConvolver(); room.buffer = ir; const wet = gain(.5, out); room.connect(wet); // 小さな店の響き
    const bus = (v, send) => { const g = gain(v, out); const s = gain(send, room); g.connect(s); return g; }; music = bus(0, .5); amb = bus(1, .1); fx = bus(1, .22);
  }
  async function build() { // 画面が止まらないよう、1音ずつ間をあけて作る
    for (const k in HIT) { hits[k] = []; for (let i = 0; i < (['good', 'door', 'coin', 'timer', 'bad'].includes(k) ? 1 : 3); i++) hits[k].push(buf(HIT[k]())); await rest(); }
    for (const k in GRAIN) { grains[k] = []; for (let i = 0; i < 6; i++) grains[k].push(buf(GRAIN[k]())); await rest(); }
    for (const k in LOOP) { const b = buf(loopOf(LOOP[k]())), s = ac.createBufferSource(), g = gain(0, k in LEVEL ? fx : amb); s.buffer = b; s.loop = true; s.connect(g); s.start(0, rnd(1)); loops[k] = { s, g: g.gain }; await rest(); }
    inst.brush = { 0: buf(brush(false)), 1: buf(brush(true)) }; const F = { piano, guitar, bass }; for (const k of ['guitar', 'bass', 'piano']) { const o = {}; for (const m of NOTES[k]) { o[m] = buf(F[k](m)); await rest(); } inst[k] = o; } ready = true;
  }
  const PAN = { guitar: -.28, piano: .26, bass: 0, brush: .12 };
  const perform = (k, m, at, v) => { const o = inst[k]; if (k === 'brush') return play(o[m], at, v, music, rnd(1.06, .94), PAN.brush); const q = near(o, m); play(o[q], at, v, music, 2 ** ((m - q) / 12), PAN[k]); };
  function tick() { // 少し先の1小節を予約する。場面に合わせて環境音も切り替える
    if (!ac || ac.state !== 'running') return; const t = ac.currentTime, s = scene(), to = (p, v, k = .5) => p.setTargetAtTime(v, t, k);
    to(music.gain, on.music ? s.work ? .2 : .75 : 0, .6);
    if (loops.crowd) { const e = on.sfx ? 1 : 0; to(loops.fan.g, e * (s.work ? .1 : .05)); to(loops.oven.g, e * (s.bake ? .3 : 0)); to(loops.rain.g, e * (s.rain ? s.shop ? .2 : .11 : 0)); to(loops.crowd.g, e * (s.shop ? .17 : 0), .9); if (on.sfx && s.work && t > dishAt) { if (dishAt) hit('dish', rnd(.16, .05), rnd(1.1, .85)); dishAt = t + rnd(19, 7); } }
    if (!ready || !on.music) { nextAt = 0; return; } if (nextAt < t) nextAt = t + .15; while (nextAt < t + 1.2) { for (const [k, m, at, v] of bar(n)) perform(k, m, nextAt + at, v); n++; nextAt += E8 * 8; }
  }
  function hit(k, v = 1, rate = rnd(1.05, .95)) { const l = hits[k]; if (l) play(l[Math.floor(rnd(l.length))], 0, v, fx, rate); }
  const grain = (k, v, rate = 1, top = 0, pan = 0) => { const l = grains[k]; if (!l || v < .01) return; let i = Math.floor(rnd(l.length)); if (i === l.at) i = (i + 1) % l.length; l.at = i; play(l[i], 0, v * rnd(1.15, .8), fx, rate * rnd(1.05, .95), pan, top); }; // 同じ波形を続けて使わない
  function stroke(k, v, x, t) { const m = moves[k] || (moves[k] = { due: 0, seen: 0, n: 0, x }), q = STROKE[k]; if (t - m.seen > .25) m.due = t; m.seen = t; if (t < m.due) return; q.go(grain, v, x, m.n++, m); m.x = x; m.due = t + rnd(1.18, .84) / q.rate(v); }
  // k：種類、v：強さや速さ（0〜1）、x：生地の状態
  function sfx(k, v = 1, x = 0) {
    if (!on.sfx || !ac || ac.state !== 'running') return; const t = ac.currentTime; v = Math.max(0, Math.min(1, v)); if (k in STROKE) return stroke(k, v, x, t);
    if (k in LEVEL) { const l = loops[k]; if (!l || t - (last[k] || 0) < .05) return; last[k] = t; const g = l.g; if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); g.setTargetAtTime(LEVEL[k] * v, t, .03); g.setTargetAtTime(0, t + EVERY, .07); l.s.playbackRate.setTargetAtTime(x || 1, t, .1); return; }
    if (t - (last[k] ?? -1) < .05) return; last[k] = t; // 同じ音の重なりすぎを防ぐ
    if (k === 'fan') { hit('good', .8, 1); if (inst.piano) [53, 57, 60, 64, 67, 72, 76].forEach((m, i) => { const q = near(inst.piano, m); play(inst.piano[q], t + .1 + i * .075, .17 + i * .012, fx, 2 ** ((m - q) / 12)); }); return; }
    if (k === 'sale') { hit('coin', .8); if (Math.random() < .5) hit('door', .6); return; }
    hit(k, 1, k === 'good' ? 1 : undefined);
  }
  // 音は、画面に最初に触れたときから出せる（ブラウザの決まり）
  const wake = () => { try { if (!ac) { ac = make(); graph(); build(); setInterval(tick, 200); } if (ac.state !== 'running') ac.resume(); } catch (e) { console.warn('音を出せません', e); } };
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); }); // 別の画面に移ったら止める
  return { sfx, on, set(k, v) { on[k] = v; try { localStorage.setItem('patisserie-' + k, v ? 'on' : 'off'); } catch {} tick(); }, get state() { return { ready, bars: n, state: ac && ac.state }; } };
}
export const _test = { SR, HIT, GRAIN, LOOP, loopOf, guitar, bass, piano, brush, bar, E8, NOTES, near }; // 検証用
