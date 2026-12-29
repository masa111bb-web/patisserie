// 自動保存。Claude のページのデータベース（本人だけが読める場所）に置き、使えないときはこのブラウザに置く
window.makeStore = function (opt) {
'use strict';
const { onChange, onConflict, valid } = opt;
const KEY = 'patisserie-v1', me = Math.random().toString(36).slice(2);
const local = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } } };
const ok = d => d && typeof d.at === 'string' && valid(d.game) ? d : null;
const S = {
  col: null, state: 'loading', remote: null, seen: '', hold: false, busy: false, next: null, last: 0, failed: false, localOk: true,
  text() { return S.state === 'ok' ? (S.failed ? '保存先に書き込めませんでした。次の自動保存でもう一度試します' : '自動保存は有効。別の端末でも続きから遊べます') : S.state === 'loading' ? '保存データを確認しています' : S.localOk ? '自動保存は有効（このブラウザの中だけ）' : '保存できません。閉じると最初からになります'; },
  newest() { const a = ok(local.get()), b = ok(S.remote); return a && b ? (a.at > b.at ? a : b) : a || b; },
  // 確認が終わるまで待つ。長引くときは先に遊べるようにする
  open() {
    return new Promise(done => {
      const slow = setTimeout(done, 8000), off = () => { clearTimeout(slow); S.col = null; S.state = 'off'; onChange(); done(); };
      (async () => {
        if (!window.claude || !window.claude.use) return off();
        const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user && await user.id();
        if (!id) return off();
        S.col = db.collection('data/users/' + id);
        S.col.onSnapshot(snap => {
          if (snap.metadata.fromCache) return; // 確定した内容が届くまで判断しない
          clearTimeout(slow); const d = snap.docs.find(x => x.id === 'auto'); S.remote = d ? JSON.parse(JSON.stringify(d.data())) : null; S.state = 'ok'; onChange(); done();
          const r = ok(S.remote); if (r && r.by !== me && r.at !== S.seen && S.playing) { S.hold = true; onConflict(r); }
        }, off);
      })().catch(off);
    });
  },
  begin(d) { S.playing = true; S.seen = (d && d.at) || (S.remote && S.remote.at) || ''; S.hold = false; },
  save(game) {
    const d = { game, by: me, at: new Date().toISOString() }; S.localOk = local.set(d); S.last = Date.now();
    if (S.col && !S.hold && S.state === 'ok') { S.next = d; S.flush(); }
  },
  async flush() { // 書き込みは1件ずつ。途中で変わったら最新だけを続けて書く
    if (S.busy) return; S.busy = true;
    while (S.next && !S.hold) { const d = S.next; S.next = null; try { await S.col.doc('auto').set(d); S.failed = false; } catch { S.failed = true; } onChange(); }
    S.busy = false;
  },
};
return S;
};
