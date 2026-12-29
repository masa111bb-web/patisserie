// お店の経営：仕込み・値付け・客足・損益。画面とは切り離してあり、node でも動く
(root => {
const C = typeof module !== 'undefined' ? require('./core.js') : root.Core, { clamp, RECIPES } = C;
const r10 = n => Math.round(n / 10) * 10, sum = a => a.reduce((x, y) => x + y, 0);
const DRY = { madeleine: 1, sabre: 1, macaron: 1 }; // 焼き菓子は5日もつ。ほかは当日かぎり
const HOURS = [.07, .1, .13, .1, .12, .16, .14, .1, .08], OPEN = 10, SALE_H = 7; // 10時から19時。17時から値引きできる
const RENT = 12000, POWER = 4000, WAGE = 8500, MAX_STAFF = 5;
const WEATHER = { sun: { name: '晴れ', all: 1.1, p: .42 }, cloud: { name: 'くもり', all: 1, p: .28 }, rain: { name: '雨', all: .72, p: .2 }, hot: { name: '蒸し暑い', all: 1, dry: .8, fresh: 1.1, p: .1 } };
const EVENTS = { none: { name: '', all: 1 }, gift: { name: '近くで行事があり、差し入れの焼き菓子が人気', all: 1, dry: 1.5 }, party: { name: 'お祝いごとが多く、生菓子が人気', all: 1, fresh: 1.35 }, pay: { name: '給料日で、街がにぎやか', all: 1.2 } };
const ADS = { none: { name: 'なし', cost: 0, k: 1 }, flyer: { name: 'チラシ', cost: 5000, k: 1.15 }, mag: { name: '街の情報誌', cost: 16000, k: 1.35 } };
// 経営の難易度。ふつう＝もとの決まり。guest：客足、rent：家賃と光熱費、goal：週の目標、wob：見込みとのずれ
const LEVELS = {
  easy: { name: 'やさしい', guest: 1.4, rent: .6, goal: .65, wob: .05, text: '客足が多く、家賃と光熱費が安くなります。週の目標も低めです。' },
  normal: { name: 'ふつう', guest: 1, rent: 1, goal: 1, wob: .1, text: '標準の難しさです。' },
  hard: { name: 'むずかしい', guest: .72, rent: 1.6, goal: .85, wob: .22, text: '客足が少なく、見込みもはずれやすくなります。家賃と光熱費も高くなります。週の目標は、客足に合わせて少し下げています。' },
};
const level = g => LEVELS[g.diff && g.diff.shop] || LEVELS.normal, goal = (g, w) => Math.round(C.weekGoal(w) * level(g).goal / 5000) * 5000;
const ROLES = { prep: { name: '仕込み係', per: 110, text: '1日に仕込める数が増える' }, sales: { name: '販売係', per: 140, text: '1日に接客できる数が増える' } };
const EQUIP = {
  sign: { name: '新しい看板', price: 30000, rank: 0, text: '客足がいつも1割増える' },
  oven2: { name: '2台目のオーブン', price: 50000, rank: 1, text: '仕込める数が120個増える。光熱費は1日1,500円増し' },
  chill: { name: '冷蔵ショーケース', price: 70000, rank: 1, text: '売れ残った生菓子を、翌日まで売れる' },
  pos: { name: '自動レジ', price: 60000, rank: 2, text: '接客できる数が150個増える' },
};
const emptyShop = () => ({ plan: {}, stock: {}, unit: {}, staff: { prep: 0, sales: 0 }, ad: 'none', equip: {}, ledger: [], fc: null });
const pick = (o, x) => { let last; for (const k in o) { last = k; if ((x -= o[k].p) < 0) return k; } return last; };
const forecast = (day, rnd = Math.random) => ({ day, w: pick(WEATHER, rnd()), e: rnd() < .35 ? ['gift', 'party', 'pay'][Math.floor(rnd() * 3)] : 'none', we: day % C.DAYS_IN_WEEK === 0 });
function ready(g, rnd) { // 足りない項目を補う。前の版の保存もここで読み替える
  const s = g.shop = { ...emptyShop(), ...g.shop }; if (!s.fc || s.fc.day !== g.day) s.fc = forecast(g.day, rnd); if (!s.next || s.next.day !== g.day + 1) s.next = forecast(g.day + 1, rnd); return s;
}
const items = g => Object.keys(RECIPES).filter(r => g.shelf[r] != null), kind = r => DRY[r] ? 'dry' : 'fresh';
const life = (g, r) => DRY[r] ? 5 : g.shop.equip.chill ? 2 : 1;
const unitCost = (g, r) => g.shop.unit[r] || Math.round(RECIPES[r].piece * .3);
const stockOf = (g, r) => sum((g.shop.stock[r] || []).map(b => b[0]));
const capPrep = g => 120 + g.shop.staff.prep * ROLES.prep.per + (g.shop.equip.oven2 ? 120 : 0);
const capSales = g => 170 + g.shop.staff.sales * ROLES.sales.per + (g.shop.equip.pos ? 150 : 0);
// 出来ばえに見合った値段。高いと客足が落ち、安いと増える
const fair = (r, q) => RECIPES[r].piece * (.71 + .004 * q);
const pull = (r, q, p) => 2 / (1 + Math.pow(p / fair(r, q), 3.2));
const trend = (r, f) => { const w = WEATHER[f.w], e = EVENTS[f.e], k = kind(r); return w.all * (w[k] || 1) * e.all * (e[k] || 1) * (f.we ? 1.3 : 1); };
const demand = (g, r, p, f = g.shop.fc) => 55 * level(g).guest * (g.shelf[r] / 100) ** 1.7 * (1 + g.rep / 420) * trend(r, f) * pull(r, g.shelf[r], p) * ADS[g.shop.ad].k * (g.shop.equip.sign ? 1.1 : 1);
const planOf = (g, r) => g.shop.plan[r] ||= { n: 0, p: RECIPES[r].piece };
const planned = g => sum(items(g).map(r => planOf(g, r).n));
const fixed = g => ({ rent: r10(RENT * level(g).rent), power: r10((POWER + (g.shop.equip.oven2 ? 1500 : 0)) * level(g).rent), wages: (g.shop.staff.prep + g.shop.staff.sales) * WAGE, ad: ADS[g.shop.ad].cost });
// おまかせ：いつもの値段で、見込みの9割を仕込む。足りない手は、もうけの大きいものから回す
function auto(g) {
  let left = capPrep(g), room = capSales(g); const l = items(g).map(r => { const pl = planOf(g, r); pl.p = RECIPES[r].piece; pl.n = 0; return { r, pl, m: pl.p - unitCost(g, r), want: Math.round(demand(g, r, pl.p) * .9) }; }).sort((a, b) => b.m - a.m);
  for (const x of l) { const st = stockOf(g, x.r), sell = Math.min(x.want, room); x.pl.n = clamp(sell - st, 0, left); left -= x.pl.n; room -= Math.min(sell, x.pl.n + st); }
}
const cut = g => { let over = planned(g) - capPrep(g); for (const r of items(g).reverse()) { if (over <= 0) break; const pl = planOf(g, r), d = Math.min(pl.n, over); pl.n -= d; over -= d; } }; // 人手を減らしたときに、仕込みも減らす
// 見込みの損益。仕込み画面に出す
function estimate(g) {
  const l = items(g).map(r => { const pl = planOf(g, r), d = demand(g, r, pl.p), have = pl.n + stockOf(g, r); return { r, d, have, sell: Math.min(d, have) }; }), all = sum(l.map(x => x.sell)), k = Math.min(1, capSales(g) / Math.max(1, all));
  let sales = 0, cogs = 0, waste = 0; for (const x of l) { const n = x.sell * k, c = unitCost(g, x.r); x.n = n; sales += n * planOf(g, x.r).p; cogs += n * c; if (!DRY[x.r] && !g.shop.equip.chill) waste += (x.have - n) * c; }
  const f = fixed(g), fix = sum(Object.values(f)); return { list: l, sales, cogs, waste, fix, net: sales - cogs - waste - fix, busy: all > capSales(g) * 1.03, short: sum(l.map(x => Math.max(0, x.d - x.have))) };
}
// 開店から閉店まで。hour() を9回呼ぶと1日が終わる
function open(g, rnd = Math.random) {
  const s = g.shop, day = 1 + (rnd() * 2 - 1) * level(g).wob, sim = { h: 0, off: false, count: 0, l: {} };
  for (const r of items(g)) { const pl = planOf(g, r), b = (s.stock[r] || []).map(x => [...x]); if (pl.n > 0) b.push([pl.n, g.day, unitCost(g, r)]); sim.l[r] = { b, on: b.length > 0, p: pl.p, made: pl.n, want: demand(g, r, pl.p) * day, acc: 0, sold: 0, rev: 0, cost: 0, lost: 0 }; }
  return sim;
}
const leftOf = x => sum(x.b.map(b => b[0]));
function hour(g, sim, rnd = Math.random) {
  if (sim.h >= HOURS.length) return []; const w = HOURS[sim.h], late = sim.off && sim.h >= SALE_H, l = [];
  for (const r in sim.l) { const x = sim.l[r], sale = late && !DRY[r]; if (!x.on) continue; x.acc += x.want * w * (.8 + rnd() * .4) * (sale ? 1.8 : 1); const n = Math.floor(x.acc); x.acc -= n; l.push({ r, x, n, p: sale ? r10(x.p * .8) : x.p }); }
  // 欲しいお菓子が売り切れなら、3割の人は残っている別のお菓子を選ぶ
  let move = 0; for (const i of l) { const miss = Math.max(0, i.n - leftOf(i.x)); i.x.lost += miss; i.miss = miss; i.n -= miss; move += miss * .3; } const rest = l.filter(i => leftOf(i.x) > i.n); if (rest.length) for (const i of rest) i.n = Math.min(leftOf(i.x), i.n + Math.round(move / rest.length));
  let room = Math.round(capSales(g) * w * 1.15); const all = sum(l.map(i => i.n)), k = Math.min(1, room / Math.max(1, all)), out = [];
  for (const i of l) { const n = Math.min(Math.round(i.n * k), room); room -= n; if (n < i.n) sim.queue = (sim.queue || 0) + i.n - n; let m = n; while (m > 0) { const b = i.x.b[0], t = Math.min(m, b[0]); b[0] -= t; m -= t; i.x.cost += t * b[2]; if (!b[0]) i.x.b.shift(); } i.x.sold += n; i.x.rev += n * i.p; sim.count += n; if (n || i.miss) out.push({ r: i.r, n, miss: i.miss, out: n > 0 && !leftOf(i.x) }); }
  sim.h++; return out;
}
// 閉店。売れ残りを片づけ、損益計算書を作る
function closeDay(g, sim, rnd = Math.random) {
  const s = g.shop, lines = []; let shop = 0, shopCost = 0, waste = 0;
  for (const r in sim.l) { const x = sim.l[r], keep = [], L = life(g, r); let wn = 0, wc = 0; for (const b of x.b) if (g.day - b[1] >= L - 1) { wn += b[0]; wc += b[0] * b[2]; } else keep.push(b); if (keep.length) s.stock[r] = keep; else delete s.stock[r]; shop += x.rev; shopCost += x.cost; waste += wc; lines.push({ r, q: g.shelf[r], made: x.made, sold: x.sold, rev: x.rev, cost: x.cost, waste: wn, wasteCost: wc, keep: sum(keep.map(b => b[0])), lost: x.lost }); }
  const f = fixed(g), fix = sum(Object.values(f)), orders = g.today.sales, sales = shop + orders, cogs = shopCost + g.today.cost, gross = sales - cogs - waste, profit = gross - fix;
  const rate = sales ? gross / sales : 0, be = rate > 0 ? fix / rate : null, day = g.day; // 損益分岐点＝固定費÷粗利率
  g.profit += profit; g.week += profit; const share = Math.max(0, Math.round(profit * .25 / 100) * 100); let budget = share, weekEnd = null;
  if (day % C.DAYS_IN_WEEK === 0) { const w = day / C.DAYS_IN_WEEK, aim = goal(g, w), ok = g.week >= aim, bonus = ok ? 10000 + 5000 * w : 0; weekEnd = { w, goal: aim, got: g.week, ok, bonus }; budget += bonus; g.week = 0; }
  g.budget += budget; s.ledger = [...s.ledger, { d: day, shop, orders, cogs, waste, ...f, net: profit, u: Object.fromEntries(lines.map(l => [l.r, [l.sold, l.rev, l.cost, l.wasteCost, l.lost]])) }].slice(-30);
  for (const r in s.plan) s.plan[r].n = 0; s.ad = 'none'; g.day++; g.today = { sales: 0, cost: 0, q: [] }; s.fc = s.next; s.next = null; ready(g, rnd);
  const clear = !g.cleared && C.rankOf(g.rep) === C.RANKS.length - 1 && g.profit >= C.GOAL_PROFIT; if (clear) g.cleared = true;
  return { day, lines, shop, orders, sales, cogs, waste, gross, rate, f, fix, profit, be, share, weekEnd, clear, queue: sim.queue || 0 };
}
// 計算機：1個の値段と材料費、1日の固定費と販売数から
function calc({ price, cost, fix, n }) { const m = price - cost; return { ratio: price > 0 ? cost / price : null, unit: m, need: m > 0 ? Math.ceil(fix / m) : null, sales: m > 0 ? Math.ceil(fix / m) * price : null, net: m * n - fix }; }
const priceFor = (cost, ratio) => ratio > 0 ? Math.ceil(cost / ratio / 10) * 10 : null;
// 帳簿から、今の弱点をひとつだけ伝える
function advice(d) {
  const by = k => d.lines.reduce((a, l) => !a || l[k] > a[k] ? l : a, null), nm = l => RECIPES[l.r].name, lost = by('lost'), wst = by('wasteCost');
  if (!d.lines.some(l => l.made || l.sold)) return '店頭に何も並べませんでした。固定費はかかるので、少しでも仕込むと赤字が減ります。';
  if (d.queue > 15) return `接客が追いつかず、約${d.queue}個ぶんのお客さんが帰りました。販売係を増やすと売れます。`;
  if (wst && wst.wasteCost > d.sales * .05) return `${nm(wst)}が${wst.waste}個売れ残りました。仕込みを減らすか、夕方の値引きで売り切りましょう。`;
  if (lost && lost.lost > 12) return `${nm(lost)}は、あと${lost.lost}個ほど売れました。仕込みを増やすか、値段を少し上げてみましょう。`;
  if (d.profit < 0) return `固定費に届いていません。損益がゼロになる売り上げは約${(Math.round((d.be || 0) / 1000) * 1000).toLocaleString('ja-JP')}円です。`;
  return '仕込みの数も値段も、うまくかみ合っています。';
}
const api = { LEVELS, level, goal, DRY, HOURS, OPEN, SALE_H, WAGE, MAX_STAFF, WEATHER, EVENTS, ADS, ROLES, EQUIP, ready, forecast, items, life, unitCost, stockOf, capPrep, capSales, fair, demand, trend, planOf, planned, fixed, auto, cut, estimate, open, hour, leftOf, closeDay, calc, priceFor, advice };
if (typeof module !== 'undefined') module.exports = api; else root.Shop = api;
})(typeof window === 'undefined' ? globalThis : window);
