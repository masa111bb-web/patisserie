// レシピ・注文・採点・お店の計算。画面に依存しない（Node でも動く）
(function (root) {
'use strict';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const cv = a => { const m = mean(a); return m ? Math.sqrt(mean(a.map(x => (x - m) ** 2))) / m : 0; }; // ばらつき÷平均
// 範囲 [a,b] の中なら1、外れるほど下がり soft だけ外れると0
const inZone = (x, [a, b], soft) => x < a ? clamp(1 - (a - x) / soft) : x > b ? clamp(1 - (x - b) / soft) : 1;

const RANKS = [
  { name: '見習い', at: 0 }, { name: 'コミ', at: 50 }, { name: 'ドゥミ・シェフ', at: 130 },
  { name: 'シェフ・ド・パルティ', at: 250 }, { name: 'スー・シェフ', at: 420 }, { name: 'シェフ・パティシエ', at: 650 },
];
const GOAL_PROFIT = 1500000, DAYS_IN_WEEK = 5, SLOTS = 2;
const weekGoal = w => Math.round((60000 + 95000 * (w - 1) + 12000 * (w - 1) ** 2) / 5000) * 5000;

const FLAVORS = {
  vanilla: { name: 'バニラ', tint: '#fffaf1', batter: '#f3d992' },
  matcha: { name: '抹茶', tint: '#c3cf8e', batter: '#a9b55c' },
  choco: { name: 'ショコラ', tint: '#a87452', batter: '#7a4a2e' },
  framboise: { name: 'フランボワーズ', tint: '#f6a9bb', batter: '#e88299' },
  citron: { name: 'シトロン', tint: '#fff0a0', batter: '#f5dc6e' },
};
const SUGARS = { low: { name: '控えめ', k: .8 }, mid: { name: '標準', k: 1 }, high: { name: 'しっかり', k: 1.15 } };
const FRUITS = {
  strawberry: { name: '苺', cost: 45, r: .2, h: .36 }, blueberry: { name: 'ブルーベリー', cost: 15, r: .09, h: .16 },
  raspberry: { name: 'フランボワーズ', cost: 30, r: .12, h: .2 }, kiwi: { name: 'キウイ', cost: 25, r: .23, h: .06 },
  orange: { name: 'オレンジ', cost: 25, r: .25, h: .06 }, mint: { name: 'ミント', cost: 8, r: .1, h: .05 },
  gold: { name: '金箔', cost: 60, r: .06, h: .02 }, shard: { name: 'チョコ細工', cost: 40, r: .12, h: .5 },
};
const PLATES = { none: 'なし', birthday: 'Happy Birthday', thanks: 'ありがとう', congrats: 'おめでとう' };
const SHAPES = { heart: 'ハート', star: '星', flower: '花', round: '丸' };

// whisk の目標は 0（液体）〜1（行きすぎ）。words はその手前までの状態名
const FOAMS = {
  egg: { name: '卵の泡立て', goal: [.7, .82], from: '#f0b63e', to: '#fdf0c4', want: 'リボン状に落ちて、跡がゆっくり消えるまで', words: [[.2, 'まだ液状'], [.45, '白っぽくなってきた'], [.7, 'もったりしてきた'], [.82, 'リボン状'], [2, '泡が粗くなってきた']] },
  cream: { name: '生クリーム', goal: [.6, .72], from: '#fffaf0', to: '#fffdf8', want: '跡が残り、ツノがおじぎする七分立て', words: [[.25, 'まだ液状'], [.45, 'とろみが出てきた'], [.6, '六分立て'], [.72, '七分立て'], [.86, '九分立て'], [2, 'ボソボソに分離']] },
  meringue: { name: 'メレンゲ', goal: [.8, .9], from: '#f6efd8', to: '#ffffff', want: 'つやがあり、ツノがピンと立つまで', words: [[.25, '大きな泡'], [.5, '白くなってきた'], [.8, 'ツノがおじぎする'], [.9, 'ツノがピンと立つ'], [2, '離水してきた']] },
  butter: { name: 'バターと砂糖', goal: [.66, .8], from: '#f0c750', to: '#fbeeba', want: '空気を含んで白っぽく、ふんわりするまで', words: [[.3, 'まだかたい'], [.66, 'なめらか'], [.8, '白っぽくふんわり'], [2, '空気の入れすぎ']] },
};
// 温度の道のり [秒, ℃]
const HEATS = {
  noisette: { name: '焦がしバター', tol: 7, path: [[0, 60], [4, 112], [7, 114], [12, 152], [15, 152]], from: '#ffd95a', to: '#a8621c', tip: '110℃あたりで水分を飛ばし、150℃でヘーゼルナッツ色に' },
  panade: { name: 'パナード', tol: 6, path: [[0, 40], [5, 100], [8, 100], [11, 80], [15, 80]], from: '#fff2c9', to: '#efcf7f', tip: 'しっかり沸かしてから粉を入れ、80℃で水分を飛ばす' },
  custard: { name: 'カスタード', tol: 6, path: [[0, 40], [6, 100], [11, 100], [16, 35]], from: '#fff0b8', to: '#f9d35a', tip: '沸騰しても炊き続け、コシが切れてつやが出たら、すぐ冷ます' },
  glacage: { name: 'グラサージュ', tol: 5, path: [[0, 40], [6, 103], [9, 103], [13, 60], [16, 60], [20, 35]], from: '#5a2c18', to: '#3a180c', tip: '103℃まで煮て、60℃でゼラチンを溶かし、35℃まで冷ます' },
};
// ---- 材料棚 ----
// 粉・糖・油脂・卵・水分への寄与（目安）。yen は1gあたり。small は少量なので手で計らず自動で加える
const CATS = { flour: '粉', sugar: '糖', fat: '油脂', egg: '卵', liquid: '水分' };
const GROUPS = { flour: '粉', sugar: '糖', rich: '卵・油脂', liquid: '水分', aroma: '香りほか' };
const STOCK = {
  cake: { name: '薄力粉', g: 'flour', c: { flour: 1 }, yen: .3, col: '#fffaf0', text: '軽くほどける生地の土台' },
  bread: { name: '強力粉', g: 'flour', c: { flour: 1 }, yen: .35, col: '#fbf1dc', text: '骨組みが強い。多いと固くなる' },
  corn: { name: 'コーンスターチ', g: 'flour', c: { flour: 1 }, yen: .5, col: '#fffef8', text: '粉の一部を替えると軽くなる' },
  almond: { name: 'アーモンドプードル', g: 'flour', c: { flour: .5, fat: .5 }, yen: 3, col: '#efd9b0', text: 'コクとしっとり感を足す' },
  gran: { name: 'グラニュー糖', g: 'sugar', c: { sugar: 1 }, yen: .3, col: '#ffffff', text: 'すっきりした甘さ。泡を安定させる' },
  icing: { name: '粉糖', g: 'sugar', c: { sugar: 1 }, yen: .6, col: '#fefdfb', text: '溶けやすく、きめが細かくなる' },
  kibi: { name: 'きび糖', g: 'sugar', c: { sugar: 1 }, yen: .5, col: '#d9b27a', text: 'まろやかなコクのある甘さ' },
  honey: { name: 'はちみつ', g: 'sugar', c: { sugar: .8, liquid: .2 }, yen: 3, col: '#eaa21e', wet: 1, text: 'しっとりして、焼き色が早くつく' },
  egg: { name: '全卵', g: 'rich', c: { egg: 1 }, yen: .5, col: '#f7b733', wet: 1, text: '膨らみとまとまりを作る' },
  yolk: { name: '卵黄', g: 'rich', c: { egg: .7, fat: .3 }, yen: 1, col: '#f59a1b', wet: 1, text: 'コクが出て、さっくり仕上がる' },
  white: { name: '卵白', g: 'rich', c: { egg: 1 }, yen: .5, col: '#f5f0dc', wet: 1, text: '軽い泡になる。油脂があると立たない' },
  butter: { name: 'バター', g: 'rich', c: { fat: 1 }, yen: 2, col: '#ffe07a', text: '香りと口どけ。多いと重くなる' },
  cream: { name: '生クリーム', g: 'liquid', c: { fat: .4, liquid: .6 }, yen: 1.5, col: '#fffaf0', wet: 1, text: '乳のコクと水分を足す' },
  milk: { name: '牛乳', g: 'liquid', c: { liquid: 1 }, yen: .25, col: '#fffdf7', wet: 1, text: 'やわらかさと焼き色を足す' },
  water: { name: '水', g: 'liquid', c: { liquid: 1 }, yen: 0, col: '#cfe8f2', wet: 1, text: '蒸気で膨らませる。味は軽い' },
  vanilla: { name: 'バニラ', g: 'aroma', c: {}, yen: 40, col: '#3a2015', small: 1, d: 2, max: 8, flavor: 'vanilla', text: '甘い香り' },
  matcha: { name: '抹茶', g: 'aroma', c: { flour: .8 }, yen: 15, col: '#8aa53a', small: 1, d: 8, max: 40, flavor: 'matcha', text: 'ほろ苦い和の香り。多いと苦い' },
  cocoa: { name: 'ココア', g: 'aroma', c: { flour: .8 }, yen: 3, col: '#6b3a22', small: 1, d: 16, max: 60, flavor: 'choco', text: 'チョコの香り。多いと苦い' },
  berry: { name: 'フランボワーズ', g: 'aroma', c: { flour: .5 }, yen: 14, col: '#d8335f', small: 1, d: 10, max: 40, flavor: 'framboise', text: '木いちごの粉末。甘ずっぱい香り' },
  lemon: { name: 'レモンの皮', g: 'aroma', c: {}, yen: 8, col: '#ffd93b', small: 1, d: 5, max: 20, flavor: 'citron', text: 'さわやかな香り' },
  bp: { name: 'ベーキングパウダー', g: 'aroma', c: {}, yen: 1, col: '#ffffff', small: 1, d: 3, max: 15, text: 'ふくらませる。粉の4%を超えると苦い' },
  salt: { name: '塩', g: 'aroma', c: {}, yen: .2, col: '#ffffff', small: 1, d: 1, max: 12, text: 'ひとつまみで甘さが引き立つ' },
};
const MAX_KINDS = 8;
const W = base => [{ k: 'mix', name: '配合', axis: 'taste', base }];
const shares = mix => { const total = Object.values(mix).reduce((a, b) => a + b, 0), q = { flour: 0, sugar: 0, fat: 0, egg: 0, liquid: 0 }; for (const k in mix) for (const c in STOCK[k].c) q[c] += mix[k] * STOCK[k].c[c] / (total || 1); return { total, q, of: k => (mix[k] || 0) / (total || 1) }; };
const feel = s => ({ moist: s.q.fat + s.q.liquid + .35 * s.q.egg + .6 * s.of('honey') + .25 * s.of('almond'), light: s.q.egg + .3 * s.q.liquid + 6 * s.of('bp') + .6 * s.of('corn') - .4 * s.q.fat });
// 配合を読む。割合がお菓子ごとの範囲に入っているか、甘さと食感はどう傾くか
function analyze(r, mix, wide) {
  const tol = RECIPES[r].tol * (wide ? 4 / 3 : 1), base = RECIPES[r].steps[0].base, B = shares(base), S = shares(mix), fb = feel(B), fs = feel(S), notes = [], zones = {}, pts = [];
  for (const c in CATS) { const b = B.q[c], z = zones[c] = [b * (1 - tol), b * (1 + tol) + (c === 'liquid' ? .035 : .015)], v = inZone(S.q[c], z, b * .45 + .04); pts.push(v); if (v < 1) notes.push([v, S.q[c] < z[0] ? { flour: '粉が少なく、形を保てません', sugar: '糖が少なく、泡が弱くぱさつきます', fat: '油脂が少なく、口どけが物足りません', egg: '卵が少なく、まとまりと膨らみが弱めです', liquid: '水分が少なく、生地がかためです' }[c] : { flour: '粉が多く、重くぱさつきます', sugar: '糖が多く、焦げやすく甘すぎます', fat: '油脂が多く、重く流れやすい生地です', egg: '卵が多く、卵の香りが勝ちます', liquid: '水分が多く、生地がゆるくなります' }[c]]); }
  const size = S.total / B.total, amount = inZone(size, [.8, 1.35], .5); if (S.total && amount < 1) notes.push([amount, size < 1 ? '全体の量が足りません' : '全体の量が多すぎます']);
  let bad = 0; const hit = (x, p, t) => { if (x) { bad += p; notes.push([1 - p, t]); } }, flour = ['cake', 'bread', 'corn', 'almond'].reduce((a, k) => a + (mix[k] || 0), 0) || 1;
  hit(r !== 'choux' && (mix.bread || 0) / flour > .35, .18, '強力粉が多く、固い食感になります'); hit((mix.corn || 0) / flour > .4, .15, 'コーンスターチが多く、粉っぽくなります'); hit((mix.bp || 0) / flour > .04, .2, 'ベーキングパウダーが多く、苦みが出ます'); hit(S.of('salt') > .009, .4, '塩が多すぎます'); hit(S.of('matcha') > .05 || S.of('cocoa') > .1 || S.of('berry') > .08 || S.of('lemon') > .035, .2, '香りの材料が多く、苦みやえぐみが出ます');
  if (r === 'macaron') { hit(S.of('almond') < .18, .5, 'アーモンドプードルが足りず、マカロンの生地になりません'); hit((mix.egg || 0) + (mix.yolk || 0) > 0, .5, '卵黄の油脂で、メレンゲが立ちません'); hit(mix.bp > 0, .15, 'ベーキングパウダーで表面が割れます'); }
  // 味の深み：控えめに効かせた材料が2つあると満点
  const accents = [['salt', .001, .009], ['honey', .015, .09], ['kibi', .03, .4], ['almond', .03, .16], ['yolk', .02, .2], ['vanilla', .001, .02]].filter(([k, a, b]) => k in mix && S.of(k) >= a && S.of(k) <= b).map(a => a[0]);
  const flavorKey = Object.keys(mix).filter(k => STOCK[k].flavor).sort((a, b) => mix[b] / STOCK[b].d - mix[a] / STOCK[a].d)[0], sw = S.q.sugar / B.q.sugar, moist = fs.moist / fb.moist, light = fs.light / fb.light;
  const fit = clamp((mean(pts) * .5 + Math.min(...pts) * .5) * (.4 + .6 * amount) - bad), score = S.total ? fit * (.9 + .05 * Math.min(2, accents.length)) : 0;
  return { q: S.q, zones, total: S.total, score, notes: notes.sort((a, b) => a[0] - b[0]).map(n => n[1]), accents, sweet: sw, moist, light, cost: Math.round(Object.entries(mix).reduce((a, [k, g]) => a + STOCK[k].yen * g, 0)),
    traits: { sugar: sw < .9 ? 'low' : sw > 1.1 ? 'high' : 'mid', feel: moist > 1.07 && moist - 1 >= light - 1 ? 'moist' : light > 1.07 ? 'light' : 'even', flavor: flavorKey ? STOCK[flavorKey].flavor : 'vanilla', plain: !flavorKey, fx: { brown: +clamp(1 + (sw - 1) * .55 + S.of('honey') * 1.6, .7, 1.5).toFixed(3), foam: +clamp(1 + (.95 - sw) * .9 + Math.max(0, S.q.fat - B.q.fat) * 2, .8, 1.7).toFixed(3), rise: +(.8 + .2 * fit).toFixed(3) } } };
}
// 配合が、このあとの作業にどう響くか
function effects(r, a) {
  const f = a.traits.fx, st = RECIPES[r].steps, out = [];
  if (st.some(s => s.foam === 'egg' || s.foam === 'meringue')) out.push(f.foam > 1.12 ? '泡立ち：早く進む' : f.foam < .9 ? '泡立ち：ゆっくり進む' : '泡立ち：標準');
  out.push(f.brown > 1.1 ? '焼き色：早くつく' : f.brown < .92 ? '焼き色：つきにくい' : '焼き色：標準');
  if (RECIPES[r].cake) out.push(f.rise > .97 ? 'ふくらみ：よい' : f.rise > .9 ? 'ふくらみ：やや低い' : 'ふくらみ：低い');
  return out;
}
const FEELS = { moist: 'しっとり', light: '軽い', even: '標準' };
// tol は、配合で「よい」と認める割合の幅（基本の割合に対して）。繊細なお菓子ほど狭い
const RECIPES = {
  madeleine: { tol: .3, name: 'マドレーヌ', unit: '8個入り', price: 2400, piece: 260, rank: 0, hard: 1, flavors: ['vanilla', 'citron', 'matcha', 'choco'],
    steps: [...W({ egg: 100, gran: 90, cake: 100, butter: 100, bp: 3 }), { k: 'heat', name: '焦がしバター', axis: 'taste', heat: 'noisette' }, { k: 'fold', name: '生地合わせ', axis: 'texture', tip: '粉が見えなくなるまで。混ぜすぎると固くなる' }, { k: 'dots', name: '型に流す', axis: 'look', mode: 'shell', n: 8 }, { k: 'bake', name: '焼成', axis: 'texture', T: 190, min: 12 }] },
  sabre: { tol: .3, name: '型抜きサブレ', unit: '1缶', price: 2200, piece: 240, rank: 0, hard: 1, flavors: ['vanilla', 'choco', 'matcha', 'citron'],
    steps: [...W({ butter: 120, icing: 80, yolk: 20, cake: 200 }), { k: 'whisk', name: 'すり混ぜ', axis: 'texture', foam: 'butter' }, { k: 'rest', name: '生地を休ませる', axis: 'texture', mode: 'chill', v: 3 }, { k: 'roll', name: '生地のばし', axis: 'texture', mm: 4 }, { k: 'cut', name: '型抜き', axis: 'look' }, { k: 'bake', name: '焼成', axis: 'texture', T: 165, min: 15 }] },
  shortcake: { tol: .2, name: '苺のショートケーキ', unit: '6号', price: 4800, piece: 540, rank: 0, hard: 1.4, flavors: ['vanilla', 'choco', 'matcha', 'framboise'], plate: true, cake: true,
    steps: [...W({ egg: 180, gran: 100, cake: 90, butter: 25, milk: 30 }), { k: 'whisk', name: '卵の泡立て', axis: 'texture', foam: 'egg' }, { k: 'fold', name: '粉合わせ', axis: 'texture', tip: '泡を消さないよう、底から大きくすくう' }, { k: 'bake', name: '焼成', axis: 'texture', T: 170, min: 28 }, { k: 'whisk', name: '生クリーム', axis: 'taste', foam: 'cream' }, { k: 'soak', name: '切り分けとシロップ', axis: 'texture', v: 3 }, { k: 'sand', name: 'サンド', axis: 'taste', v: 3 }, { k: 'nappe', name: '下塗り', axis: 'look', thin: true, v: 3 }, { k: 'nappe', name: '本塗り', axis: 'look' }, { k: 'pipe', name: '絞り', axis: 'look' }, { k: 'deco', name: '飾りつけ', axis: 'look' }] },
  choux: { tol: .15, name: 'シュー・ア・ラ・クレーム', unit: '6個', price: 2800, piece: 320, rank: 1, hard: 1.3, flavors: ['vanilla', 'choco', 'matcha', 'framboise'],
    steps: [...W({ water: 60, milk: 60, butter: 55, cake: 70, egg: 120, gran: 10 }), { k: 'heat', name: 'パナード', axis: 'texture', heat: 'panade' }, { k: 'dots', name: '生地を絞る', axis: 'look', mode: 'choux', n: 6 }, { k: 'bake', name: '焼成', axis: 'texture', T: 185, min: 30, shy: true }, { k: 'heat', name: 'カスタード', axis: 'taste', heat: 'custard' }, { k: 'dots', name: 'クリームを詰める', axis: 'taste', mode: 'filling', n: 6 }] },
  tart: { tol: .3, name: '季節のフルーツタルト', unit: '7号', price: 5600, piece: 620, rank: 1, hard: 1.4, flavors: ['vanilla', 'citron', 'matcha'], plate: true, full: true,
    steps: [...W({ butter: 120, icing: 80, egg: 35, cake: 200, almond: 30 }), { k: 'rest', name: '生地を休ませる', axis: 'texture', mode: 'chill', v: 3 }, { k: 'roll', name: '生地のばし', axis: 'texture', mm: 3 }, { k: 'line', name: '敷き込みとピケ', axis: 'look', v: 3 }, { k: 'bake', name: '空焼き', axis: 'texture', T: 175, min: 22 }, { k: 'heat', name: 'カスタード', axis: 'taste', heat: 'custard' }, { k: 'deco', name: '果物を並べる', axis: 'look' }] },
  macaron: { tol: .15, name: 'マカロン・パリジャン', unit: '8個入り', price: 4200, piece: 330, rank: 2, hard: 1.7, flavors: ['framboise', 'matcha', 'citron', 'choco', 'vanilla'],
    steps: [...W({ almond: 130, icing: 130, white: 100, gran: 100 }), { k: 'whisk', name: 'メレンゲ', axis: 'texture', foam: 'meringue' }, { k: 'fold', name: 'マカロナージュ', axis: 'texture', macaron: true, tip: '泡を適度につぶし、つやが出たら止める' }, { k: 'dots', name: '生地を絞る', axis: 'look', mode: 'macaron', n: 8 }, { k: 'rest', name: '表面を乾かす', axis: 'texture', mode: 'dry', v: 3 }, { k: 'bake', name: '焼成', axis: 'texture', T: 150, min: 14 }, { k: 'dots', name: 'ガナッシュを絞る', axis: 'taste', mode: 'ganache', n: 8 }] },
  glacage: { tol: .2, name: 'ガトー・グラサージュ', unit: '6号', price: 6800, piece: 680, rank: 3, hard: 1.9, flavors: ['choco', 'framboise', 'matcha'], plate: true, cake: true,
    steps: [...W({ egg: 200, gran: 110, cake: 85, cocoa: 20, butter: 30 }), { k: 'whisk', name: '卵の泡立て', axis: 'texture', foam: 'egg' }, { k: 'fold', name: '生地合わせ', axis: 'texture', tip: '泡を消さないよう、底から大きくすくう' }, { k: 'bake', name: '焼成', axis: 'texture', T: 165, min: 32 }, { k: 'heat', name: 'グラサージュを炊く', axis: 'taste', heat: 'glacage' }, { k: 'glaze', name: 'グラサージュがけ', axis: 'look' }, { k: 'pipe', name: '絞り', axis: 'look' }, { k: 'deco', name: '飾りつけ', axis: 'look' }] },
};
const FILLS = { strawberry: { name: '苺', col: '#d81b37', inner: '#ffc9c4' }, orange: { name: 'オレンジ', col: '#f58a1f', inner: '#ffc065' }, kiwi: { name: 'キウイ', col: '#7fb12e', inner: '#e4efae' } };
const AXES = { taste: '味', texture: '食感', look: '見た目' };

// 注文。want は採点する要望、text は会話。要望は会話から読み取れるように書く
const ORDERS = [
  { r: 'madeleine', who: '小学校の先生', face: 1, text: '職員室へのお礼に。年配の先生が多いので、甘さは控えめでお願いします。', want: { sugar: 'low' } },
  { r: 'madeleine', who: '茶道教室の生徒', face: 2, text: 'お茶会の手土産です。お抹茶の香りで、口の中がぱさつかない、しっとりしたものにできますか。', want: { flavor: 'matcha', feel: 'moist' } },
  { r: 'madeleine', who: '夏好きの大学生', face: 3, text: 'レモンみたいな、さわやかな香りのが食べたい！ ずっしりより、ふわっと軽いのが好き。', want: { flavor: 'citron', feel: 'light' } },
  { r: 'madeleine', who: 'チョコ党の兄弟', face: 4, text: 'チョコ味がいい！ それから、うんと甘くして！', want: { flavor: 'choco', sugar: 'high' } },
  { r: 'sabre', who: '保育園の園長', face: 5, text: '七夕会で配ります。夜空にちなんだ形で、小さい子向けなので甘さは控えめに。', want: { shape: 'star', sugar: 'low' } },
  { r: 'sabre', who: '新婚のふたり', face: 6, text: '結婚式のお礼に添えたいんです。愛情が伝わる形がいいな。', want: { shape: 'heart' } },
  { r: 'sabre', who: '花屋の店主', face: 7, text: '春の売り出しでお客さんに渡します。うちの店らしい形で、バニラの香りを。', want: { shape: 'flower', flavor: 'vanilla' } },
  { r: 'shortcake', who: 'はるとくんの母', face: 2, text: '息子の誕生日です。プレートをのせてください。家族6人でけんかせず分けられるよう、苺は6で割れる数に。', want: { plate: 'birthday', fruit: 'strawberry', split: 6 } },
  { r: 'shortcake', who: '定年を迎える会社員の部下', face: 4, text: 'お世話になった部長へ、感謝の言葉をのせて。甘いものは得意じゃない方なので控えめに。', want: { plate: 'thanks', sugar: 'low' } },
  { r: 'shortcake', who: 'ひとり暮らしの祖父', face: 8, text: '孫が来るんだ。ピンク色のクリームが好きでね。キウイは食べると口がかゆくなるそうだから、使わんでくれ。', want: { flavor: 'framboise', avoid: 'kiwi' } },
  { r: 'shortcake', who: '合格した高校生', face: 3, text: '友だち5人で合格祝い！ お祝いの言葉と、苺は5で割れる数がいいです。', want: { plate: 'congrats', fruit: 'strawberry', split: 5 } },
  { r: 'shortcake', who: '和菓子屋の若旦那', face: 7, text: '抹茶で一台。落ち着いた味が好みなので甘さは控えめに。', want: { flavor: 'matcha', sugar: 'low' } },
  { r: 'choux', who: '建設会社の事務員', face: 5, text: '現場のみんなへ差し入れ。体を使う仕事だから、甘さはしっかりめで。', want: { sugar: 'high' } },
  { r: 'choux', who: 'カフェの店長', face: 6, text: 'コーヒーに合うものを。チョコレートのクリームでお願いできますか。', want: { flavor: 'choco' } },
  { r: 'choux', who: 'ベリー好きの姉妹', face: 2, text: '木いちごのクリームがいい！ 甘すぎないほうが好き。', want: { flavor: 'framboise', sugar: 'low' } },
  { r: 'tart', who: '写真が趣味の夫婦', face: 8, text: '結婚記念日に。オレンジを主役に、おめでとうの言葉も。', want: { fruit: 'orange', plate: 'congrats' } },
  { r: 'tart', who: '料理教室の主宰', face: 5, text: 'ブルーベリーをたっぷり10粒以上。クリームはレモンの香りで。', want: { fruit: 'blueberry', min: 10, flavor: 'citron' } },
  { r: 'tart', who: '小児科の看護師', face: 1, text: '退職する先輩へ、ありがとうを伝えたくて。苺アレルギーの同僚がいるので苺は抜いてください。', want: { plate: 'thanks', avoid: 'strawberry' } },
  { r: 'macaron', who: 'ブティックの店主', face: 6, text: '春の新作に合わせて、木いちご色のマカロンを。すっきりした甘さで。', want: { flavor: 'framboise', sugar: 'low' } },
  { r: 'macaron', who: 'フランス帰りの教授', face: 7, text: 'パリで食べた、レモンのマカロンが忘れられなくてね。本場どおりしっかり甘く。', want: { flavor: 'citron', sugar: 'high' } },
  { r: 'macaron', who: '旅館の女将', face: 5, text: 'お着き菓子に使いたいの。お抹茶でお願いね。甘さは標準で。', want: { flavor: 'matcha', sugar: 'mid' } },
  { r: 'glacage', who: 'ホテルの支配人', face: 4, text: '晩餐会のデザートです。しっとりした生地に、金箔を添えて品よく。', want: { feel: 'moist', fruit: 'gold' } },
  { r: 'glacage', who: '劇団の座長', face: 8, text: '千秋楽の祝いに。木いちごの赤いつやで、お祝いの言葉も頼む。', want: { flavor: 'framboise', plate: 'congrats' } },
  { r: 'glacage', who: '料理評論家', face: 7, text: 'チョコレートで腕を見せてほしい。飾りはフランボワーズを。余計な言葉はいらない。', want: { flavor: 'choco', fruit: 'raspberry', plate: 'none' } },
];
const GEAR = {
  scale: { name: '精密スケール', price: 12000, rank: 0, text: '配合で「よい」と認められる範囲が広がる' },
  whip: { name: '銅ボウルと手打ちの泡立て器', price: 18000, rank: 0, text: '泡立ての見きわめに余裕ができる' },
  thermo: { name: '赤外線温度計', price: 20000, rank: 0, text: '火入れで外れてもよい幅が広がる' },
  bag: { name: '職人の絞り袋', price: 26000, rank: 1, text: '絞りの量がゆっくり増えて、そろえやすい' },
  table: { name: '鋳物の回転台', price: 32000, rank: 1, text: 'ナッペがなめらかに仕上がりやすい' },
  oven: { name: '石床の平窯', price: 60000, rank: 2, text: '日ごとの温度のクセがなくなる' },
  butter: { name: '発酵バター', price: 24000, rank: 1, text: '味の評価が上がる。材料費は1割増し', stock: true },
  vanilla: { name: 'マダガスカル産バニラ', price: 45000, rank: 2, text: '味の評価がさらに上がる。材料費は1割増し', stock: true },
};

// ---- お菓子作りの難易度。ふつう＝もとの決まり。配合の「よい」範囲は、どの難易度でも同じ ----
// band：ねらう範囲の広さ、loss：外したときの減点、pace：火・絞り・乾燥などの進む速さ
const MAKE = {
  easy: { name: 'やさしい', band: 1.45, loss: .7, pace: .8, text: 'ねらう範囲が広く、火や絞りがゆっくり進みます。外したときの減点も小さめです。' },
  normal: { name: 'ふつう', band: 1, loss: 1, pace: 1, text: '標準の難しさです。' },
  hard: { name: 'むずかしい', band: .65, loss: 1.25, pace: 1.15, text: 'ねらう範囲が狭く、進みも速くなります。外したときの減点が大きくなります。' },
};
let LV = MAKE.normal; const setMake = k => { LV = MAKE[k] || MAKE.normal; }, pace = () => LV.pace, ease = s => clamp(1 - (1 - s) * LV.loss);
const band = ([a, b]) => { const c = (a + b) / 2, h = (b - a) / 2 * LV.band; return [c - h, c + h]; }; // 画面の黄色い帯と採点の両方に使う
const foldZone = macaron => macaron ? band([.5, .64]) : [clamp(.62 - (LV.band - 1) * .13), 1];

// ---- 採点（0〜1） ----
const scoreWhisk = (p, foam, steady, wide) => { const m = wide ? .03 : 0, g = band(FOAMS[foam].goal); return .8 * inZone(p, [g[0] - m, g[1] + m], .22) + .2 * steady; };
const scoreFold = (even, air, macaron) => { const e = clamp((even - .55) / .37); return macaron ? e * .45 + .55 * inZone(air, foldZone(1), .25) * (e > .3 ? 1 : .5) : e * (.45 + .55 * inZone(air, [foldZone()[0], 2], .4)); };
const scoreBake = (core, color) => .5 * inZone(core, band([.93, 1.14]), .3) + .5 * inZone(color, band([.46, .62]), .24);
const scoreHeat = devs => mean(devs); // devs は各瞬間の 0〜1
const heatAt = (path, t) => { for (let i = 1; i < path.length; i++) if (t <= path[i][0]) { const [a, b] = [path[i - 1], path[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return path[path.length - 1][1]; };
const scoreDots = ds => mean(ds.map(d => clamp(1 - (Math.abs(d.size - 1) - .05 * LV.band) / .4) * clamp(1 - (d.off - .15) / .85)));
const scoreCoat = (cover, rough) => clamp((cover - .6) / .39) * (.3 + .7 * clamp(1 - (rough - .16) / .6));
const scoreRoll = (mm, goal, uneven, round) => .5 * clamp(1 - (Math.abs(mm - goal) - .15 * LV.band) / 1.8) + .25 * clamp(1 - (uneven - .06) / .4) + .25 * clamp((round - .55) / .37);
function scorePipe(ps) { // ps: [x, z, 大きさ]
  const ring = ps.filter(p => Math.hypot(p[0], p[1]) > .45), n = ring.length; if (!n) return ps.length ? .25 : 0;
  const a = ring.map(p => Math.atan2(p[1], p[0])).sort((x, y) => x - y), gaps = a.map((x, i) => (i + 1 < n ? a[i + 1] : a[0] + Math.PI * 2) - x);
  const gap = clamp(1 - (cv(gaps) - .08) / .6), size = clamp(1 - (cv(ps.map(p => p[2])) - .05) / .4), line = clamp(1 - (cv(ring.map(p => Math.hypot(p[0], p[1]))) - .03) / .3);
  return (gap * .45 + size * .35 + line * .2) * clamp(n / 6);
}
function symmetry(items) { // 何回か回しても重なる並びほど1に近い
  let best = 0; const out = items.filter(i => Math.hypot(i[1], i[2]) > .12); if (out.length < 2) return 0;
  for (let k = 2; k <= 16; k++) { const c = Math.cos(2 * Math.PI / k), s = Math.sin(2 * Math.PI / k);
    best = Math.max(best, mean(out.map(([t, x, z]) => { const X = x * c - z * s, Z = x * s + z * c; let d = 9; for (const o of out) if (o[0] === t) d = Math.min(d, Math.hypot(o[1] - X, o[2] - Z)); return clamp(1 - (d - .08) / .3); }))); }
  return best;
}
function scoreDeco(items, full) { // items: [種類, x, z, 向き]
  if (!items.length) return 0;
  const R = 1.4, area = items.reduce((s, i) => s + FRUITS[i[0]].r ** 2, 0) / R ** 2, cx = mean(items.map(i => i[1])), cz = mean(items.map(i => i[2]));
  const bal = Math.max(clamp(1 - Math.hypot(cx, cz) / .5) * .85, symmetry(items)), fill = full ? clamp((area - .08) / .42) : clamp(area / .1) * clamp(1 - (area - .75) / .4);
  let hit = 0; items.forEach((a, i) => items.forEach((b, j) => { if (j > i && Math.hypot(a[1] - b[1], a[2] - b[2]) < (FRUITS[a[0]].r + FRUITS[b[0]].r) * .5) hit++; }));
  const kinds = new Set(items.map(i => i[0])).size;
  return bal * .45 + fill * .35 + clamp(1 - hit / items.length) * .1 + clamp(kinds / (full ? 3 : 2)) * .1;
}
// 点の散らばりが、半径Rの円をどれだけ覆うか
function spread(ps, R, reach) { let ok = 0, n = 0; for (let j = 0; j < 9; j++) for (let i = 0; i < 24; i++) { const r = R * Math.sqrt((j + .5) / 9), a = (i + j * .5) / 24 * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; n++; if (ps.some(p => Math.hypot(p[0] - x, p[1] - z) < reach)) ok++; } return ok / n; }
const scoreSoak = (good, over, cut) => clamp(.8 * clamp((good - .4) / .5) - clamp((over - .2) / .5) * .5 + .2 * clamp(1 - (Math.abs(cut - .5) - .05) / .2));
const scoreSand = (even, cov) => .5 * clamp((even - .35) / .5) + .5 * clamp((cov - .3) / .58);
const scoreRest = (d, early) => clamp(inZone(d, band([.88, 1.18]), .6) - early * .04);
const scoreLine = (ok, cov) => .6 * clamp((ok - .4) / .54) + .4 * clamp((cov - .3) / .58);
const grade = s => s >= .92 ? '完璧' : s >= .78 ? '上出来' : s >= .6 ? 'まずまず' : s >= .4 ? 'もう一歩' : '失敗';

function checkWants(want, w) {
  const n = k => (w.deco || []).filter(i => i[0] === k).length, out = [];
  if (want.flavor) out.push({ label: FLAVORS[want.flavor].name + '味', ok: w.flavor === want.flavor && !w.plain });
  if (want.sugar) out.push({ label: '甘さ' + SUGARS[want.sugar].name, ok: w.sugar === want.sugar });
  if (want.feel) out.push({ label: FEELS[want.feel] + (want.feel === 'moist' ? 'した' : '') + '食感', ok: w.feel === want.feel });
  if (want.plate) out.push({ label: want.plate === 'none' ? 'プレートなし' : `「${PLATES[want.plate]}」のプレート`, ok: (w.plate || 'none') === want.plate });
  if (want.fruit) { const c = n(want.fruit), nm = FRUITS[want.fruit].name; out.push(want.split ? { label: `${nm}を${want.split}で割れる数`, ok: c > 0 && c % want.split === 0 } : want.min ? { label: `${nm}を${want.min}個以上`, ok: c >= want.min } : { label: nm + 'を使う', ok: c > 0 }); }
  if (want.avoid) out.push({ label: FRUITS[want.avoid].name + 'は使わない', ok: n(want.avoid) === 0 && (w.fill || {}).k !== want.avoid });
  if (want.shape) out.push({ label: SHAPES[want.shape] + 'の形', ok: (w.cuts || []).length > 0 && w.cuts.every(c => c[0] === want.shape) });
  return out;
}
function judge(recipe, scores, work, want, gear = {}) {
  const st = RECIPES[recipe].steps, ax = {}; for (const a in AXES) { const v = scores.filter((_, i) => st[i].axis === a); ax[a] = Math.round(100 * (.8 * mean(v) + .2 * Math.min(...v))); }
  ax.taste = Math.min(100, ax.taste + (gear.butter ? 4 : 0) + (gear.vanilla ? 5 : 0));
  const wants = checkWants(want || {}, work), wish = wants.length ? mean(wants.map(x => x.ok ? 1 : 0)) : 1;
  const craft = (ax.taste + ax.texture + ax.look) / 3, body = work.mix ? .5 + .5 * clamp(scores[0] / .85) : 1, q = Math.round(craft * (.72 + .28 * wish) * body); // 配合が崩れていると、技だけでは補えない
  return { ax, wants, wish, q };
}

// ---- お店 ----
const rankOf = rep => { let i = 0; while (i + 1 < RANKS.length && rep >= RANKS[i + 1].at) i++; return i; };
const newGame = () => ({ v: 1, day: 1, rep: 0, profit: 0, week: 0, budget: 5000, done: 0, shelf: {}, gear: {}, album: [], orders: [], recent: [], job: null, book: {}, today: { sales: 0, cost: 0, q: [] }, cleared: false, diff: { make: 'normal', shop: 'normal' } });
const valid = g => !!g && g.v === 1 && Number.isFinite(g.day) && Number.isFinite(g.rep) && Number.isFinite(g.profit) && !!g.shelf && !!g.gear && Array.isArray(g.album) && Array.isArray(g.orders) && !!g.today;
const unlocked = g => Object.keys(RECIPES).filter(k => RECIPES[k].rank <= rankOf(g.rep));
function fillOrders(g, rnd = Math.random) { // 1日3件の注文票。別々のお菓子になるように選ぶ
  const can = unlocked(g), pool = ORDERS.map((o, i) => i).filter(i => can.includes(ORDERS[i].r)); g.orders = [];
  const pick = list => { const f = list.filter(i => !g.recent.includes(i)); const l = f.length ? f : list; return l[Math.floor(rnd() * l.length)]; };
  while (g.orders.length < 3) { const used = g.orders.map(i => ORDERS[i].r); let l = pool.filter(i => !used.includes(ORDERS[i].r)); if (!l.length) l = pool.filter(i => !g.orders.includes(i)); g.orders.push(pick(l)); }
}
const materialCost = (g, r, work) => Math.round(((RECIPES[r].price * .19 + (work.mix ? analyze(r, work.mix).cost : RECIPES[r].price * .06)) * (1 + (g.gear.butter ? .1 : 0) + (g.gear.vanilla ? .1 : 0)) + (work.deco || []).reduce((s, i) => s + FRUITS[i[0]].cost, 0) + (work.fillCost || 0) + (work.redo || 0)) / 10) * 10;
function deliver(g, oi, scores, work) { // お渡し。評価とお金が動く
  const o = ORDERS[oi], R = RECIPES[o.r], j = judge(o.r, scores, work, o.want, g.gear), cost = materialCost(g, o.r, work);
  const pay = Math.round(R.price * (j.q >= 90 ? 1.3 : j.q >= 75 ? 1.12 : j.q >= 50 ? 1 : .6) / 10) * 10, was = rankOf(g.rep);
  const rep = Math.max(-g.rep, Math.round((j.q - 48) * .75 * R.hard * (j.q < 48 ? .5 : 1)));
  if (g.shop) g.shop.unit[o.r] = Math.max(1, Math.round(R.piece * (cost - (work.redo || 0)) / R.price)); // 店頭で売る1個ぶんの材料費
  g.rep += rep; g.today.sales += pay; g.today.cost += cost; g.today.q.push(j.q); g.done++;
  g.shelf[o.r] = g.shelf[o.r] ? Math.round(g.shelf[o.r] * .4 + j.q * .6) : j.q;
  g.recent = [...g.recent, oi].slice(-6); g.orders = g.orders.filter(x => x !== oi); g.job = null;
  return { ...j, pay, cost, rep, up: rankOf(g.rep) > was ? rankOf(g.rep) : 0 };
}
// 前の版の保存を読み込めるようにする。配合の工程が最初に増えたので、作りかけの位置をずらす
function upgrade(g) {
  g.book ||= {}; g.diff = { make: 'normal', shop: 'normal', ...g.diff }; const j = g.job;
  if (j && !j.w.mix && !j.mixed) { j.mixed = 1; if (j.step > 0) { const m = { ...RECIPES[j.w.recipe].steps[0].base }, sw = { low: .8, high: 1.2 }[j.w.sugar] || 1; for (const k in m) if (STOCK[k].g === 'sugar') m[k] = Math.round(m[k] * sw / 5) * 5; j.w.mix = m; j.w.feel = 'even'; j.step++; j.scores.unshift(j.scores[0]); } }
  if (j && !j.rev) j.rev = 2; const steps = j && RECIPES[j.w.recipe].steps;
  // 第3版で増えた工程は、済んだものとして平均点を入れる（第3版までは2番目に計量があったので、番号を1つ足して比べる）
  if (j && j.rev < 3) { j.rev = 3; steps.forEach((s, i) => { if (s.v === 3 && j.step > i + 1) { j.scores.splice(i + 1, 0, +mean(j.scores).toFixed(3)); j.step++; } }); }
  if (j && j.rev < 4) { j.rev = 4; if (j.step > 1) { j.scores.splice(1, 1); j.step--; } } // 第4版で計量をなくした
  return g;
}
// ---- 指で置くときの吸いつき（弱め。採点の決まりは変えない） ----
// 15度きざみの向き（6・8・12等分がすべて乗る）に近ければそろえ、rs のどれかの半径に近ければ寄せる
function snapRing(x, z, rs, reach, pull = 1) {
  let d = Math.hypot(x, z), a = Math.atan2(z, x); const S = Math.PI / 12, k = Math.round(a / S) * S, r = rs.reduce((b, q) => Math.abs(q - d) < Math.abs(b - d) ? q : b, 99);
  if (Math.abs(a - k) < .055) a = k; if (Math.abs(r - d) < reach) d += (r - d) * pull;
  return [Math.cos(a) * d, Math.sin(a) * d];
}
// 型抜き：となりの跡や縁に少し重なるときは、抜ける所まで押し戻す。近いときは軽く寄せる。遠すぎれば元のまま
function snapCut(x, z, cuts, gap, edge) {
  let X = x, Z = z; const near = cuts.map(c => Math.hypot(c[1] - x, c[2] - z)), m = Math.min(9, ...near), c = cuts[near.indexOf(m)];
  if (c && m > gap && m < gap + .1) { X = c[1] + (x - c[1]) * gap / m; Z = c[2] + (z - c[2]) * gap / m; }
  for (let n = 0; n < 12; n++) { const d = Math.hypot(X, Z); if (d > edge) { X *= edge / d; Z *= edge / d; } for (const q of cuts) { const dx = X - q[1], dz = Z - q[2], e = Math.hypot(dx, dz); if (e < gap && e > .01) { X = q[1] + dx / e * gap; Z = q[2] + dz / e * gap; } } }
  const ok = Math.hypot(X, Z) <= edge + .001 && cuts.every(q => Math.hypot(q[1] - X, q[2] - Z) >= gap - .003);
  return ok && Math.hypot(X - x, Z - z) < .2 ? [X, Z] : [x, z];
}
const api = { MAKE, setMake, pace, ease, band, foldZone, snapRing, snapCut, effects, FILLS, spread, scoreSoak, scoreSand, scoreRest, scoreLine, CATS, GROUPS, STOCK, MAX_KINDS, FEELS, analyze, upgrade, clamp, mean, cv, inZone, RANKS, GOAL_PROFIT, DAYS_IN_WEEK, SLOTS, weekGoal, FLAVORS, SUGARS, FRUITS, PLATES, SHAPES, FOAMS, HEATS, RECIPES, AXES, ORDERS, GEAR, heatAt, scoreWhisk, scoreFold, scoreBake, scoreHeat, scoreDots, scoreCoat, scoreRoll, scorePipe, scoreDeco, symmetry, grade, checkWants, judge, rankOf, newGame, valid, unlocked, fillOrders, materialCost, deliver };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(typeof window === 'undefined' ? globalThis : window);
