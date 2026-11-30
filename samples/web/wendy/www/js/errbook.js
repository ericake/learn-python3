/*
 * 错题本: 看图选音节.
 *  - each correct answer +2 trophies, every 5 correct +1 star
 *  - correct cards move up the review ladder (1, 2, 4, 7, 15, 30 days);
 *    a wrong card drops to the bottom and comes back in the same session
 */
(function (W) {
  'use strict';
  var app = document.getElementById('app');
  var TROPHIES = 2, STAR_EVERY = 5;
  var S = { view: 'today', q: [], i: 0, picked: null, order: [0, 1], right: 0, done: 0, batch: { n: 0, t: 0, s: 0 }, missed: {} };

  function item(id) { return W.PINYIN.filter(function (p) { return p.id === id; })[0]; }
  function startSession() {
    var me = W.current(), book = W.errbook(me), t = W.today();
    S.q = W.shuffle(W.PINYIN.filter(function (p) { return book.pinyin[p.id].due <= t; }).map(function (p) { return p.id; }));
    S.i = 0; S.picked = null; S.right = 0; S.done = 0; S.missed = {};
    S.order = W.shuffle([0, 1]);
    S.total = S.q.length;
  }

  /* read the word aloud as soon as a question shows up */
  function announce() {
    if (S.view === 'today' && S.i < S.q.length) W.say(item(S.q[S.i]).word, 'zh-CN');
  }

  function pic(it) {
    if (it.pic === 'eagle') return W.svg('eagle', 220, 'animation: bob 2.4s ease-in-out infinite');
    return '<span role="img" aria-label="' + W.esc(it.word) + '" style="font-size:120px;line-height:1;animation:bob 2.4s ease-in-out infinite;display:inline-block">' + it.pic + '</span>';
  }

  function practice() {
    if (!S.q.length || S.i >= S.q.length) return finished();
    var it = item(S.q[S.i]), dots = '';
    var n = Math.min(S.total, 10), at = Math.min(S.done, n);
    for (var k = 0; k < n; k++) dots += '<span style="width:' + (n > 6 ? 20 : 28) + 'px;height:10px;border-radius:5px;background:' + (k < at ? '#7C5CE0' : (k === at ? '#B9A5F0' : '#E4D9FB')) + '"></span>';
    var opts = S.order.map(function (k) {
      var o = k === 0 ? it.right : it.wrong, cls = '';
      if (S.picked === k) cls = k === 0 ? ' right' : ' wrong';
      if (S.picked === 1 && k === 0) cls = ' right';
      return '<div style="display:flex;gap:10px">' +
        '<button class="opt' + cls + '" data-act="pick" data-k="' + k + '" style="flex:1;height:70px;font-size:30px;font-weight:700;font-family:Nunito,system-ui,sans-serif;box-shadow:0 4px 0 #E4D9FB">' + W.esc(o.py) + '</button>' +
        '<button class="say" data-act="say" data-t="' + W.esc(o.say) + '" aria-label="听这个拼音" style="width:70px;height:70px">' + W.svg('speaker', 28) + '</button></div>';
    }).join('');
    return '<div class="col">' +
      '<div style="display:flex;justify-content:center;gap:8px" aria-label="第 ' + (at + 1) + ' 题，共 ' + S.total + ' 题">' + dots + '</div>' +
      '<section style="background:#FFFFFF;border-radius:28px;padding:16px;display:flex;flex-direction:column;gap:14px;box-shadow:0 4px 0 #CDBDF5">' +
      '<div style="height:210px;border-radius:20px;background:#F3EEFF;display:flex;align-items:center;justify-content:center;overflow:hidden">' + pic(it) + '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div style="font-size:24px;font-weight:800">' + W.esc(it.word) + '</div>' +
      '<button data-act="say" data-t="' + W.esc(it.word) + '" aria-label="听一听" style="width:48px;height:48px;border:none;border-radius:50%;background:#7C5CE0;color:#FFFFFF;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0">' + W.svg('speaker', 26) + '</button></div>' +
      '</section></div>' +
      '<div class="col" style="gap:12px">' + opts +
      '<div class="muted" style="text-align:center;font-size:14px">答对一题 ' + W.trophy(14) + '×2 · 每 5 题 ' + W.star(14) + '+1</div></div>';
  }
  function finished() {
    flush();
    var me = W.current(), book = W.errbook(me), next = null;
    W.PINYIN.forEach(function (p) { var d = book.pinyin[p.id].due; if (d > W.today() && (!next || d < next)) next = d; });
    return '<section class="card full" style="align-items:center;text-align:center;padding:28px 16px;border-radius:28px;box-shadow:0 4px 0 #CDBDF5">' +
      '<span class="buddy" style="width:80px;height:80px">' + W.svg('bear', 64) + '</span>' +
      '<div class="display" style="font-size:30px">' + (S.done ? '今天的题都复习完啦！' : '今天没有要复习的题') + '</div>' +
      (S.done ? '<div style="font-weight:800">做了 ' + S.done + ' 题，答对 ' + S.right + ' 题</div>' : '') +
      (next ? '<div class="muted">下次复习：' + W.fmtDay(next) + '</div>' : '') +
      (W.errbook(me).math.length ? '<a class="btn" href="kousuan.html">去口算复习 ' + W.errbook(me).math.length + ' 道算术错题</a>' : '') +
      '<button class="btn soft" data-act="view" data-v="all">看全部错题</button></section>';
  }
  function allView() {
    var me = W.current(), book = W.errbook(me), t = W.today();
    var rows = W.PINYIN.slice().sort(function (a, b) { return book.pinyin[a.id].due < book.pinyin[b.id].due ? -1 : 1; }).map(function (p) {
      var c = book.pinyin[p.id], lv = '';
      for (var k = 1; k < W.INTERVALS.length; k++) lv += W.star(12, k <= c.lvl ? '#FFC93C' : '#EDE2CF');
      return '<div class="list-row"><span style="width:44px;height:44px;border-radius:12px;background:#F3EEFF;display:flex;align-items:center;justify-content:center;font-size:26px;flex-shrink:0">' + (p.pic === 'eagle' ? W.svg('eagle', 40) : p.pic) + '</span>' +
        '<span class="grow"><span style="font-weight:800;font-size:17px">' + W.esc(p.word) + '</span> <span class="num" style="font-weight:700;color:#5B3DB5">' + W.esc(p.right.py) + '</span><br><span style="display:inline-flex;gap:1px" aria-label="掌握 ' + c.lvl + ' 级">' + lv + '</span>' + (c.wrong ? ' <span class="muted" style="font-size:12px">错过 ' + c.wrong + ' 次</span>' : '') + '</span>' +
        '<span class="pill" style="' + (c.due <= t ? 'background:#FFE3DA;color:#C2410C' : 'background:#F3EEFF;color:#5B3DB5') + '">' + (c.due <= t ? '今天' : W.fmtDay(c.due).replace(/ 周.$/, '')) + '</span>' +
        '<button class="say" data-act="say" data-t="' + W.esc(p.word) + '" aria-label="听 ' + W.esc(p.word) + '" style="width:44px;height:44px;border-radius:14px">' + W.svg('speaker', 20) + '</button></div>';
    }).join('');
    var math = book.math.map(function (m) {
      return '<div class="list-row"><span class="grow num" style="font-weight:800;font-size:20px">' + W.esc(m.q.replace('-', '−')) + ' = ' + W.esc(m.a) + '</span><span class="muted" style="font-size:13px">再连对 ' + (2 - m.ok) + ' 次移出</span></div>';
    }).join('');
    return '<section class="card full"><h3 class="h3">看图选音节' + W.squiggle(100, '#7C5CE0') + '</h3>' + rows + '</section>' +
      '<section class="card full"><h3 class="h3">口算错题' + W.squiggle(76, '#FF7A59') + '</h3>' + (math || '<div class="empty">口算没有错题，真棒！</div>') +
      (math ? '<a class="btn" href="kousuan.html">去口算复习</a>' : '') + '</section>';
  }

  function render() {
    app.innerHTML = W.topbar({ title: '错题本', buddy: 'bear', buddyLabel: '熊' }) +
      '<div class="tabs full" role="tablist"><button role="tab" data-act="view" data-v="today" aria-selected="' + (S.view === 'today') + '">今天</button><button role="tab" data-act="view" data-v="all" aria-selected="' + (S.view === 'all') + '">全部</button></div>' +
      (S.view === 'today' ? practice() : allView());
  }

  function pick(el) {
    if (S.picked === 0) return;
    var k = +el.getAttribute('data-k'), id = S.q[S.i], me = W.current(), book = W.errbook(me), card = book.pinyin[id], it = item(id);
    var firstTry = S.picked === null;
    S.picked = k;
    if (k === 0) {
      if (firstTry) S.done++;
      S.right += firstTry ? 1 : 0;
      if (S.missed[id]) { card.lvl = 0; card.due = W.addDays(W.today(), 1); }   // got it after a miss: see it again tomorrow
      else W.srsNext(card, true);
      W.award({ trophies: TROPHIES, reason: '错题本 · ' + it.word, game: 'errbook' });
      S.batch.n++; S.batch.t += TROPHIES;
      var star = S.right > 0 && firstTry && S.right % STAR_EVERY === 0;
      if (star) { S.batch.s++; W.award({ stars: 1, reason: '错题本答对 ' + S.right + ' 题', game: 'errbook' }); }
      if (S.batch.n >= STAR_EVERY) flush();
      render();
      var btn = app.querySelector('[data-act="pick"][data-k="0"]');
      W.bounce(btn); W.fly(btn, TROPHIES, 'trophy');
      if (star) setTimeout(function () { W.fly(btn, 1, 'star'); W.confetti(btn); }, 500);
      W.say(it.right.say);
      setTimeout(function () { S.i++; S.picked = null; S.order = W.shuffle([0, 1]); render(); announce(); }, 1300);
    } else {
      if (firstTry) S.done++;
      S.missed[id] = 1;
      card.wrong = (card.wrong || 0) + 1;
      W.srsNext(card, false);
      S.q.push(id);                     // not mastered yet: comes back later
      W.save();
      render();
      W.shake(app.querySelector('[data-act="pick"][data-k="1"]'));
      setTimeout(function () { if (S.picked === 1) { S.picked = null; render(); } }, 900);
    }
  }
  function flush() {
    if (!S.batch.n) return;
    W.report({ game: 'errbook', text: W.acct(W.current()).name + ' 复习了 ' + S.batch.n + ' 道错题', stars: S.batch.s, trophies: S.batch.t });
    S.batch = { n: 0, t: 0, s: 0 };
  }

  W.bind(app, {
    view: function (el) { S.view = el.getAttribute('data-v'); if (S.view === 'today' && S.i >= S.q.length) startSession(); render(); announce(); },
    pick: pick,
    say: function (el) { W.say(el.getAttribute('data-t'), 'zh-CN'); }
  });
  window.addEventListener('pagehide', flush);

  W.ready(function () {
    startSession(); render(); announce();
  });
})(window.WW);
