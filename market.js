// 開店の準備・営業中・閉店の損益計算書・帳簿・計算機の画面
import { T, product, stand, dispose } from './models.js';
export function makeMarket(x) {
  const C = window.Core, S = window.Shop, R = C.RECIPES, { view, sfx, yen, esc, face, pic, dialog, show, save } = x, $ = id => document.getElementById(id), G = () => x.G;
  const man = n => (n / 10000).toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + '万円', per = v => Math.round(v * 100) + '%', set = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
  let sim = null, clock = 0, fast = false, spots = {}, talk = [], hold = 0;
  const step = (a, v, label, unit) => `<span class="stp"><button data-a="${a}" data-v="${v}:-1" aria-label="${label}を減らす">−</button><output id="${a}-${v}"></output><button data-a="${a}" data-v="${v}:1" aria-label="${label}を増やす">＋</button><small>${unit}</small></span>`;
  const forecastText = f => { const w = S.WEATHER[f.w], e = S.EVENTS[f.e].name; return `${w.name}${f.we ? '、週末で客足が多い日' : ''}${e ? `。${e}` : ''}`; };

  // 店頭。並べたお菓子を、実際に作った姿で置く
  function shelf(rs) {
    view.clear(); view.room.visible = true; spots = {}; const m = innerWidth < 760 || x.side.matches, n = Math.max(1, rs.length), cols = m ? Math.min(3, n) : Math.min(5, n), rows = Math.ceil(n / cols);
    rs.forEach((r, i) => { const s = new T.Group(), row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), a = [...G().album].reverse().find(q => q.w.recipe === r); s.add(stand()); const p = product(a ? a.w : x.ideal(r)); p.position.y = .75; s.add(p); s.position.set((i % cols - (inRow - 1) / 2) * 4.1, row * 1.05, -row * 3.2); s.userData.p = p; view.root.add(s); spots[r] = s; });
    if (!rs.length) { const s = stand(); view.root.add(s); }
    view.shot({ at: [0, 1.1 + (rows - 1) * .8, -(rows - 1) * 1.4], elev: .3, w: cols * 4.1 + (m ? .6 : 2.6), h: 3 + (rows - 1) * 1.9 });
  }
  const light = h => { const k = C.clamp((h - 5.5) / 3.5); view.key.color.set('#fff1dc').lerp(new T.Color('#ff9a5c'), k * .75); view.key.intensity = 2.9 - k * .9; view.scene.environmentIntensity = .42 - k * .12; };

  // ---- 開店の準備 ----
  function prep() {
    const g = G(), s = S.ready(g), rs = S.items(g).sort((a, b) => R[b].piece - R[a].piece); x.screen = 'prep'; sim = null; light(0); x.topShop(); shelf(rs); const fresh = !S.planned(g); if (fresh) S.auto(g);
    show(`<div class="head"><h2>開店の準備</h2><p class="say" id="fc">今日は${forecastText(s.fc)}</p></div>
<div class="crew">${Object.entries(S.ROLES).map(([k, r]) => `<div><b>${r.name}</b>${step('staff', k, r.name, '')}</div>`).join('')}<div class="ads"><b>宣伝</b><span>${Object.entries(S.ADS).map(([k, a]) => `<button data-a="ad" data-v="${k}">${a.name}${a.cost ? `<small>${yen(a.cost)}</small>` : ''}</button>`).join('')}</span></div></div>
<div class="goods" tabindex="0" aria-label="店頭に並べるお菓子">${rs.map(r => `<div class="good"><img src="${pic(r)}" alt=""><h3>${R[r].name}</h3><p id="i-${r}"></p><div><span>値段</span>${step('price', r, R[r].name + 'の値段', '')}</div><div><span>仕込み</span>${step('n', r, R[r].name + 'の仕込み', '')}</div></div>`).join('')}</div>
<div class="sum"><p id="cap"></p><p id="est"></p></div><div class="btns"><button class="main" data-a="open">開店する</button><button data-a="auto">おまかせ</button></div>`, {
      staff(v) { const [k, d] = v.split(':'); s.staff[k] = C.clamp(s.staff[k] + +d, 0, S.MAX_STAFF); S.cut(g); draw(); }, ad(k) { s.ad = k; draw(); },
      price(v) { const [r, d] = v.split(':'), p = S.planOf(g, r); p.p = C.clamp(p.p + d * 20, 20, R[r].piece * 2); draw(); },
      n(v) { const [r, d] = v.split(':'), p = S.planOf(g, r), free = S.capPrep(g) - S.planned(g); if (d > 0 && free <= 0) return x.toast('仕込める数がいっぱいです。仕込み係を増やすと作れます。'); p.n = Math.max(0, p.n + Math.min(d > 0 ? 5 - p.n % 5 : p.n % 5 ? -(p.n % 5) : -5, free)); draw(); },
      auto() { S.auto(g); draw(); x.toast('いつもの値段で、売れそうな数を仕込みます'); }, open: sell,
    }, true);
    const draw = () => { const e = S.estimate(g); for (const k in S.ROLES) set('staff-' + k, s.staff[k] + '人'); document.querySelectorAll('#panel .ads button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === s.ad));
      for (const i of e.list) { const p = S.planOf(g, i.r), c = S.unitCost(g, i.r), st = S.stockOf(g, i.r); set('price-' + i.r, yen(p.p)); set('n-' + i.r, p.n + '個'); set('i-' + i.r, `出来ばえ${g.shelf[i.r]}、原価率${per(c / p.p)}、見込み${Math.round(i.d * (.98 - S.level(g).wob))}〜${Math.round(i.d * (1.02 + S.level(g).wob))}個${st ? `、持ち越し${st}個` : ''}`); }
      set('cap', `仕込み ${S.planned(g)}／${S.capPrep(g)}個、接客 ${S.capSales(g)}個まで${e.busy ? '（接客が追いつかない見込み）' : ''}`); const el = $('est'); el.innerHTML = `売り上げ ${yen(e.sales)}、固定費 ${yen(e.fix)}、<b class="${e.net < 0 ? 'neg' : ''}">店頭の利益 約${yen(Math.round(e.net / 100) * 100)}</b>`; save(); };
    draw(); x.fit();
  }

  // ---- 営業中 ----
  function sell() {
    const g = G(); sim = S.open(g); x.screen = 'sell'; clock = 0; fast = false; talk = []; hold = .9; const rs = Object.keys(sim.l).filter(r => sim.l[r].on), soft = rs.some(r => !S.DRY[r]); shelf(rs); x.topShop(false); sfx('door');
    show(`<div class="head"><h2 id="clk"></h2><p class="take" id="take"></p></div><div class="prog day"><i id="dayp"></i></div><div class="guests" id="talk"></div><div class="left">${rs.map(r => `<div id="g-${r}"><b>${R[r].name}</b><span id="l-${r}"></span><div class="prog"><i id="b-${r}"></i></div></div>`).join('') || '<p class="say">今日は店頭に何も並べていません。</p>'}</div><div class="btns">${soft ? '<button data-a="off" id="off" aria-pressed="false">17時から生菓子を2割引</button>' : ''}<button data-a="fast" id="fast" aria-pressed="false">早送り</button></div>`, { off() { sim.off = !sim.off; $('off').setAttribute('aria-pressed', sim.off); }, fast() { fast = !fast; $('fast').setAttribute('aria-pressed', fast); } });
    board();
  }
  function board() { set('clk', sim.h >= S.HOURS.length ? '閉店' : `${S.OPEN + sim.h}時`); let t = 0; for (const r in sim.l) { const l = sim.l[r]; t += l.rev; if (!l.on) continue; const n = S.leftOf(l), all = n + l.sold; set('l-' + r, n ? `残り${n}個` : '売り切れ'); const b = $('b-' + r); if (b) b.style.width = n / all * 100 + '%'; $('g-' + r)?.classList.toggle('gone', !n); if (!n && spots[r]?.userData.p) { dispose(spots[r].userData.p); spots[r].userData.p = null; } } set('take', `${yen(t)}（${sim.count}個）`); $('dayp').style.width = sim.h / S.HOURS.length * 100 + '%'; }
  function tick(dt) { // 1時間を約1.3秒で進める
    if (!sim || x.screen !== 'sell') return; hold -= dt * (fast ? 4 : 1); clock += (sim.h - clock) * Math.min(1, dt * 2); light(clock); if (hold > 0) return; if (sim.h >= S.HOURS.length) return close(); hold = 1.3;
    const ev = S.hour(G(), sim).sort((a, b) => b.n - a.n); for (const e of ev.slice(0, 3).reverse()) talk.unshift({ f: 1 + Math.floor(Math.random() * 8), t: e.n ? `${R[e.r].name} ${e.n}個` : `${R[e.r].name}は売り切れ？`, no: !e.n }); const gone = ev.find(e => e.out); if (gone) x.toast(`${R[gone.r].name}が売り切れました`); talk = talk.slice(0, 4);
    $('talk').innerHTML = talk.map(q => `<span class="${q.no ? 'no' : ''}">${face(q.f)}${q.t}</span>`).join(''); if (ev.some(e => e.n)) sfx('sale'); if (sim.h >= S.HOURS.length) hold = 1.6; board();
  }

  // ---- 閉店：損益計算書 ----
  function close() {
    const g = G(), d = S.closeDay(g, sim); sim = null; x.screen = 'closed'; C.fillOrders(g); light(0); save(); sfx(d.profit > 0 ? 'fan' : 'pop'); const wk = d.weekEnd, row = (n, v, c = '') => `<tr class="${c}"><td>${n}</td><td>${yen(v)}</td></tr>`, ls = d.lines.filter(l => l.made || l.sold || l.keep || l.waste);
    dialog(`<h2 id="dlgh">${d.day}日目の損益</h2><p class="tip">${esc(S.advice(d))}</p><table>${row('店頭の売り上げ', d.shop)}${row('注文の売り上げ', d.orders)}${row('材料費', -d.cogs)}${d.waste ? row('売れ残りの廃棄', -d.waste) : ''}${row(`粗利（売り上げの${per(d.rate)}）`, d.gross, 'mid')}${d.f.wages ? row('人件費', -d.f.wages) : ''}${row('家賃', -d.f.rent)}${row('光熱費', -d.f.power)}${d.f.ad ? row('宣伝費', -d.f.ad) : ''}${row('今日の利益', d.profit, 'sum')}</table>
${ls.length ? `<h3>お菓子ごとの売れ行き</h3><div class="wide"><table class="cols"><thead><tr><th>お菓子</th><th>粗利</th><th>販売</th><th>廃棄</th><th>翌日へ</th><th>逃した数</th></tr></thead><tbody>${ls.map(l => `<tr><td>${R[l.r].name}</td><td>${yen(l.rev - l.cost - l.wasteCost)}</td><td>${l.sold}</td><td>${l.waste}</td><td>${l.keep}</td><td>${l.lost}</td></tr>`).join('')}</tbody></table></div>` : ''}
<p>${d.be ? `損益分岐点（赤字にならない売り上げ）は${yen(Math.ceil(d.be / 100) * 100)}でした。` : ''}投資の予算に${yen(d.share)}が加わりました。</p>${wk ? `<div class="week">${wk.w}週目の利益は${yen(wk.got)}（目標${yen(wk.goal)}）。${wk.ok ? `オーナー「見事だ。投資の予算に${yen(wk.bonus)}足しておくよ」` : 'オーナー「目標には届かなかったね。帳簿で、もうけの大きいお菓子を確かめてごらん」'}</div>` : ''}<p class="say">明日の予報：${forecastText(g.shop.fc)}</p><div class="btns" style="margin-top:14px"><button class="main" data-a="next">${d.day + 1}日目へ</button></div>`, { must: 1, next() { x.dlg.close(); x.hub(); if (d.clear) x.ending(); } });
  }

  // ---- 帳簿 ----
  function chart(l, on) { // 日ごとの利益。0の線から上が黒字、下が赤字。色だけに頼らない
    const W = 640, H = 190, L = 58, top = 12, bot = 26, hi = Math.max(10000, ...l.map(d => d.net)), lo = Math.min(0, ...l.map(d => d.net)), y = v => top + (hi - v) / (hi - lo) * (H - top - bot), w = (W - L) / Math.max(7, l.length), bw = Math.min(24, w - 4), raw = (hi - lo) / 3, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(q => q * p).find(q => q >= raw), ticks = []; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) ticks.push(v);
    const bar = (d, i) => { const X = L + w * i + (w - bw) / 2, a = y(0), b = y(d.net), h = Math.abs(a - b), r = Math.min(4, h, bw / 2), up = d.net >= 0, q = up ? `M${X} ${a}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` : `M${X} ${a}v${h - r}q0 ${r} ${r} ${r}h${bw - 2 * r}q${r} 0 ${r} ${-r}v${-(h - r)}z`; return `<g data-a="day" data-v="${i}" class="${i === on ? 'on' : ''}"><title>${d.d}日目 ${yen(d.net)}</title><rect x="${L + w * i}" y="0" width="${w}" height="${H}" fill="transparent"/><path d="${q}" fill="${up ? '#007a99' : '#c4164f'}"/><text x="${X + bw / 2}" y="${H - 7}" text-anchor="middle">${d.d}</text></g>`; };
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="日ごとの利益">${ticks.map(v => `<path d="M${L} ${y(v)}H${W}" stroke="${v ? '#f0d6dd' : '#7a4a5e'}"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${v ? (v / 10000).toLocaleString('ja-JP') + '万' : '0'}</text>`).join('')}${l.map(bar).join('')}</svg>`;
  }
  function ledger() {
    const g = G(), s = S.ready(g), l = s.ledger.slice(-14); if (!s.ledger.length) return dialog(`<h2 id="dlgh">帳簿</h2><p>まだ記録がありません。一日の営業を終えると、売り上げと利益がここに残ります。</p><div class="btns" style="margin-top:16px"><button class="main" data-a="calc">原価と利益を計算する</button><button data-a="close">閉じる</button></div>`, { calc });
    let on = l.length - 1; const tot = k => s.ledger.reduce((a, d) => a + d[k], 0), by = {}; for (const d of s.ledger) for (const r in d.u) { const u = d.u[r], b = by[r] ||= [0, 0, 0, 0, 0]; u.forEach((v, i) => b[i] += v); } const w = Math.ceil(g.day / C.DAYS_IN_WEEK), goal = S.goal(g, w), sales = tot('shop') + tot('orders');
    const pick = () => { const d = l[on]; $('dayline').innerHTML = `<b>${d.d}日目</b> 売り上げ ${yen(d.shop + d.orders)}、材料費と廃棄 ${yen(d.cogs + d.waste)}、固定費 ${yen(d.rent + d.power + d.wages + d.ad)}、利益 ${yen(d.net)}`; $('ch').innerHTML = chart(l, on); };
    dialog(`<h2 id="dlgh">帳簿</h2><div class="facts"><div><span>累計の利益</span><b>${yen(g.profit)}</b></div><div><span>今週の利益（目標${man(goal)}）</span><b>${yen(g.week)}</b></div><div><span>材料費と廃棄の割合</span><b>${sales ? per((tot('cogs') + tot('waste')) / sales) : '0%'}</b></div><div><span>人件費の割合</span><b>${sales ? per(tot('wages') / sales) : '0%'}</b></div></div><h3>日ごとの利益</h3><div id="ch"></div><p id="dayline" class="tip" role="status"></p>
<h3>お菓子ごとの成績（直近${s.ledger.length}日）</h3><div class="wide"><table class="cols"><thead><tr><th>お菓子</th><th>粗利</th><th>粗利率</th><th>売り上げ</th><th>販売</th></tr></thead><tbody>${Object.entries(by).sort((a, b) => (b[1][1] - b[1][2] - b[1][3]) - (a[1][1] - a[1][2] - a[1][3])).map(([r, b]) => { const m = b[1] - b[2] - b[3]; return `<tr><td>${R[r].name}</td><td>${yen(m)}</td><td>${b[1] ? per(m / b[1]) : '0%'}</td><td>${yen(b[1])}</td><td>${b[0]}個</td></tr>`; }).join('')}</tbody></table></div><div class="btns"><button class="main" data-a="calc">原価と利益を計算する</button><button data-a="close">閉じる</button></div>`, { calc, day(v) { on = +v; pick(); } }); pick();
  }

  // ---- 計算機。ゲームの数字でも、自分の店の数字でも使える ----
  function calc() {
    const g = G(), s = S.ready(g), rs = S.items(g), r = rs[0], f = S.fixed(g), last = s.ledger.at(-1), v0 = r ? { price: S.planOf(g, r).p, cost: S.unitCost(g, r) } : { price: 500, cost: 150 }, fld = (id, n, v, u) => `<label>${n}<span><input id="${id}" type="number" inputmode="numeric" min="0" value="${v}">${u}</span></label>`;
    dialog(`<h2 id="dlgh">原価と利益の計算</h2><p>数字を書きかえると、すぐに計算します。実際のお店の数字を入れても使えます。</p>${rs.length ? `<div class="from">${rs.map(q => `<button data-a="use" data-v="${q}">${R[q].name}</button>`).join('')}</div>` : ''}<div class="calc">${fld('c-price', '1個の値段', v0.price, '円')}${fld('c-cost', '1個の材料費', v0.cost, '円')}${fld('c-fix', '1日の固定費（家賃、人件費など）', f.rent + f.power + f.wages, '円')}${fld('c-n', '1日に売れる数', last ? Object.values(last.u).reduce((a, u) => a + u[0], 0) : 60, '個')}${fld('c-ratio', 'ねらう原価率', 30, '%')}</div><table id="c-out"></table><div class="btns"><button class="main" data-a="close">閉じる</button><button data-a="book">帳簿へ</button></div>`, { book: ledger, use(q) { $('c-price').value = S.planOf(g, q).p; $('c-cost').value = S.unitCost(g, q); run(); } });
    const num = id => Math.max(0, parseFloat($(id).value) || 0), run = () => { const p = num('c-price'), c = num('c-cost'), k = S.calc({ price: p, cost: c, fix: num('c-fix'), n: num('c-n') }), t = S.priceFor(c, num('c-ratio') / 100), row = (n, v, cl = '') => `<tr class="${cl}"><td>${n}</td><td>${v}</td></tr>`;
      $('c-out').innerHTML = row('原価率', k.ratio == null ? '値段を入れてください' : per(k.ratio)) + row('1個の粗利', yen(k.unit)) + row('赤字にならない販売数', k.need == null ? '値段が材料費以下です' : `${k.need.toLocaleString('ja-JP')}個（${yen(k.sales)}）`) + row(`原価率${num('c-ratio')}%にする値段`, t ? yen(t) : '原価率を入れてください') + row('1日の利益', yen(k.net), 'sum'); };
    x.dlg.querySelectorAll('.calc input').forEach(e => e.addEventListener('input', run)); run();
  }

  const equipCards = rk => Object.entries(S.EQUIP).map(([k, e]) => { const own = S.ready(G()).equip[k], b = G().budget; return `<div class="card"><h3>${e.name}</h3><p>${e.text}</p><button class="main" data-a="equip" data-v="${k}" ${own || rk < e.rank || b < e.price ? 'disabled' : ''}>${own ? '使用中' : rk < e.rank ? `「${C.RANKS[e.rank].name}」で解放` : b < e.price ? `${yen(e.price)}（予算不足）` : `${yen(e.price)}で買う`}</button></div>`; }).join('');
  const buy = k => { const g = G(), e = S.EQUIP[k], s = S.ready(g); if (s.equip[k] || g.budget < e.price) return false; g.budget -= e.price; s.equip[k] = 1; return true; };
  return { prep, sell, tick, ledger, calc, equipCards, buy, light, get sim() { return sim; } };
}
