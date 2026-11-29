/*
 * 口算: one round = 30 questions.
 *  - correct: 1–4 trophies by tier; 10 correct in a row moves up a tier (max 9)
 *  - every 10 questions: +1 star
 *  - wrong: goes into 错题本, comes back later in the round; it leaves the book
 *    after two correct answers in a row
 *  - every 5 questions the batch is reported to /activities
 */
(function (W) {
  'use strict';
  var app = document.getElementById('app');
  var ROUND = 30, BATCH = 5, MAX_TIER = 9;
  var TROPHIES = [1, 1, 2, 2, 3, 3, 4, 4, 4];
  var TIER_NAME = ['10 以内加法', '10 以内减法', '20 以内不进退位', '20 以内进退位', '50 以内加减', '100 以内加减一位数', '100 以内两位数加减', '乘法口诀', '乘除混合'];

  var R = null;          // current round
  var timer = null;

  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function mk(a, op, b) { var ans = op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : a / b; return { a: a, op: op, b: b, ans: String(ans), q: a + op + b }; }
  function gen(tier) {
    var a, b, c;
    switch (tier) {
      case 1: a = rnd(0, 9); return mk(a, '+', rnd(0, 10 - a));
      case 2: a = rnd(1, 10); return mk(a, '-', rnd(0, a));
      case 3:
        if (Math.random() < 0.5) { a = rnd(10, 18); c = a % 10; return mk(a, '+', rnd(0, 9 - c)); }
        a = rnd(11, 19); return mk(a, '-', rnd(0, a % 10));
      case 4:
        if (Math.random() < 0.5) { a = rnd(2, 9); return mk(a, '+', rnd(11 - a, 9)); }
        a = rnd(11, 18); return mk(a, '-', rnd(a % 10 + 1, 9));
      case 5:
        if (Math.random() < 0.5) { a = rnd(5, 45); return mk(a, '+', rnd(1, 50 - a)); }
        a = rnd(10, 50); return mk(a, '-', rnd(1, a));
      case 6:
        if (Math.random() < 0.5) { a = rnd(10, 91); return mk(a, '+', rnd(1, Math.min(9, 100 - a))); }
        a = rnd(10, 99); return mk(a, '-', rnd(1, 9));
      case 7:
        if (Math.random() < 0.5) { a = rnd(10, 80); return mk(a, '+', rnd(10, 100 - a)); }
        a = rnd(20, 99); return mk(a, '-', rnd(10, a - 1));
      case 8: return mk(rnd(2, 9), '×', rnd(2, 9));
      default:
        if (Math.random() < 0.5) return mk(rnd(2, 9), '×', rnd(2, 9));
        b = rnd(2, 9); c = rnd(2, 9); return mk(b * c, '÷', b);
    }
  }
  function parseQ(q) {
    var m = /^(\d+)([+\-×÷])(\d+)$/.exec(q);
    return m ? mk(+m[1], m[2], +m[3]) : null;
  }
  function hintText(x) {
    var a = x.a, b = x.b;
    if (x.op === '+') {
      var need = (10 - a % 10) % 10;
      if (need && b > need && a % 10 + b % 10 >= 10) return '先凑十：' + a + ' + ' + need + ' = ' + (a + need) + '，再加 ' + (b - need);
      return '想一想：从 ' + a + ' 往后数 ' + b + ' 个';
    }
    if (x.op === '-') {
      var ones = a % 10;
      if (b > ones && ones > 0 && a > 10) return '先减到整十：' + a + ' − ' + ones + ' = ' + (a - ones) + '，再减 ' + (b - ones);
      return '想一想：从 ' + a + ' 往前数 ' + b + ' 个';
    }
    if (x.op === '×') return '口诀：' + Math.min(a, b) + ' 乘 ' + Math.max(a, b) + '，就是 ' + b + ' 个 ' + a + ' 相加';
    return '想一想：几 × ' + b + ' = ' + a + '？';
  }

  function state(acct) { return W.gameState('kousuan', acct, function () { return { tier: 1, streak: 0, best: 0 }; }); }

  /* ------------------------------------------------------------ start / result */
  function startScreen() {
    var me = W.current(), s = state(me), book = W.errbook(me).math.length;
    stopTimer();
    app.innerHTML = W.topbar({ title: '口算', buddy: 'fox', buddyLabel: '狐狸' }) +
      '<div class="col full">' +
      '<button class="acct" data-act="who" aria-pressed="true" style="height:64px">' + W.avatar(me) + '<span class="meta"><span class="name">' + W.acct(me).name + '</span><span class="score" style="color:#6B5A50">点这里换人</span></span></button>' +
      '<section class="card" style="box-shadow:0 4px 0 #F5B9A6;border:3px solid #FFE3DA;border-radius:28px;align-items:center;text-align:center;padding:24px 16px">' +
      '<div class="display" style="font-size:30px">第 ' + s.tier + ' 档</div><div class="muted">' + TIER_NAME[s.tier - 1] + ' · 答对一题 ' + W.trophy(16) + '×' + TROPHIES[s.tier - 1] + '</div>' +
      tierBar(s) +
      '<div class="muted" style="font-size:14px">一轮 30 题 · 每 10 题 +1 星 · 连对 10 题升一档</div>' +
      '<button class="btn block" data-act="start" style="height:64px;font-size:22px">开始一轮</button>' +
      (book ? '<div class="muted" style="font-size:14px">错题本里有 ' + book + ' 道口算题，会混在这一轮里复习</div>' : '') +
      '</section></div>';
  }
  function tierBar(s) {
    var segs = '';
    for (var i = 0; i < 10; i++) segs += '<div style="background:' + (i < s.streak % 10 ? '#FF7A59' : '#F1E3C8') + '"></div>';
    return '<div style="width:100%;display:flex;flex-direction:column;gap:6px"><div class="segs" style="grid-template-columns:repeat(10,minmax(0,1fr))" aria-label="连对 ' + (s.streak % 10) + '/10">' + segs + '</div>' +
      '<div class="muted" style="font-size:13px">' + (s.tier >= MAX_TIER ? '已经是最高档啦' : '再连对 ' + (10 - s.streak % 10) + ' 题升到第 ' + (s.tier + 1) + ' 档') + '</div></div>';
  }
  function resultScreen() {
    stopTimer();
    var me = W.current(), s = state(me);
    var acc = R.answered ? Math.round(R.right / R.answered * 100) : 0;
    var secs = Math.round((Date.now() - R.t0) / 1000);
    app.innerHTML = W.topbar({ title: '口算', buddy: 'fox', buddyLabel: '狐狸' }) +
      '<section class="card full" style="border-radius:28px;box-shadow:0 4px 0 #F5B9A6;padding:22px 16px">' +
      '<div class="display" style="font-size:34px;text-align:center">这一轮完成啦！</div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + acc + '%</b><span>正确率（' + R.right + '/' + R.answered + '）</span></div>' +
      '<div class="stat"><b>' + Math.floor(secs / 60) + ':' + ('0' + secs % 60).slice(-2) + '</b><span>用时</span></div>' +
      '<div class="stat"><b>' + W.trophy(24) + R.trophies + '</b><span>奖杯</span></div>' +
      '<div class="stat"><b>' + W.star(24) + R.stars + '</b><span>星星</span></div>' +
      '</div>' +
      '<div style="font-weight:800">第 ' + s.tier + ' 档 · ' + TIER_NAME[s.tier - 1] + (R.tierUps ? '（这轮升了 ' + R.tierUps + ' 档）' : '') + '</div>' + tierBar(s) +
      (R.wrong.length ? '<div style="font-weight:800">进了错题本：' + R.wrong.map(function (q) { return '<span class="pill" style="background:#FFF1EC;color:#C2410C">' + W.esc(q.replace('-', '−')) + '</span>'; }).join(' ') + '</div>' : '') +
      '<div class="row"><button class="btn" data-act="start" style="flex:1">再来一轮</button><a class="btn soft" href="index.html" style="flex:1">回首页</a></div>' +
      '</section>';
    if (acc >= 90) setTimeout(function () { W.confetti(app.querySelector('.display')); }, 200);
  }

  /* ------------------------------------------------------------ round */
  function startRound() {
    var me = W.current(), s = state(me);
    var review = W.errbook(me).math.slice(0, 5).map(function (m) { var x = parseQ(m.q); if (x) x.review = true; return x; }).filter(Boolean);
    var qs = [];
    for (var i = 0; i < ROUND - review.length; i++) qs.push(gen(s.tier));
    // spread the review questions over the first half of the round
    review.forEach(function (r, i) { qs.splice(Math.min(qs.length, 2 + i * 3), 0, r); });
    R = { qs: qs, i: 0, input: '', status: null, hint: false, answered: 0, right: 0, trophies: 0, stars: 0, wrong: [], tierUps: 0, t0: Date.now(), batch: { n: 0, t: 0, s: 0 }, requeue: [] };
    timer = setInterval(updateTimer, 1000);
    play();
  }
  function stopTimer() { clearInterval(timer); timer = null; }
  function updateTimer() {
    var el = app.querySelector('[data-time]');
    if (!el || !R) return;
    var s = Math.round((Date.now() - R.t0) / 1000);
    el.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  }
  function current() { return R.qs[R.i]; }

  function play() {
    var x = current(), s = state();
    var segs = '';
    for (var i = 0; i < ROUND; i++) segs += '<div style="background:' + (i < R.answered ? '#FF7A59' : (i === R.answered ? '#FFB8A3' : '#F1E3C8')) + '"></div>';
    var ansBg = '#FFF1EC', ansBorder = '#FF7A59', ansColor = R.input ? '#3A2E2A' : '#FFB8A3', ansLine = 'dashed';
    if (R.status === 'right') { ansBg = '#DDF5EC'; ansBorder = '#3BB89A'; ansColor = '#0F7A5C'; ansLine = 'solid'; }
    if (R.status === 'wrong') { ansBg = '#FFF1CC'; ansBorder = '#FF9F43'; ansColor = '#9A4A00'; ansLine = 'solid'; }
    var big = x.ans.length > 2 || String(x.a).length > 2;
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'del'].map(function (k) {
      if (k === 'del') return '<button class="key del" data-act="key" data-k="del" aria-label="删掉">' + W.svg('backspace', 34) + '</button>';
      return '<button class="key" data-act="key" data-k="' + k + '"' + (k === '0' ? ' style="grid-column:span 2"' : '') + '>' + k + '</button>';
    }).join('');
    app.innerHTML = W.topbar({ title: '口算', buddy: 'fox', buddyLabel: '狐狸' }) +
      '<div class="col">' +
      '<div class="segs" style="grid-template-columns:repeat(30,minmax(0,1fr));gap:2px" aria-label="第 ' + (R.answered + 1) + ' 题，共 ' + ROUND + ' 题">' + segs + '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
      '<span class="pill" style="background:#FFFFFF;color:#3A2E2A;box-shadow:0 2px 0 #F1E3C8">第 ' + s.tier + ' 档 · 连对 ' + s.streak % 10 + '/10</span>' +
      (x.review ? '<span class="pill" style="background:#EEE6FF;color:#5B3DB5">错题复习</span>' : '') +
      '<span class="pill" style="background:#FFFFFF;color:#3A2E2A;box-shadow:0 2px 0 #F1E3C8" aria-label="用时"><span data-time>0:00</span></span></div>' +
      '<div data-card style="background:#FFFFFF;border-radius:28px;padding:34px 12px;display:flex;flex-direction:column;align-items:center;gap:14px;box-shadow:0 4px 0 #F5B9A6;border:3px solid #FFE3DA">' +
      '<div style="display:flex;align-items:center;gap:' + (big ? 8 : 12) + 'px;font-size:' + (big ? 46 : 60) + 'px;font-weight:800;line-height:1">' +
      '<span>' + x.a + '</span><span style="color:#FF7A59">' + (x.op === '-' ? '−' : x.op) + '</span><span>' + x.b + '</span><span style="color:#8A7468">=</span>' +
      '<span data-ans aria-live="polite" style="min-width:' + (big ? 80 : 92) + 'px;height:80px;padding:0 8px;border-radius:18px;background:' + ansBg + ';border:3px ' + ansLine + ' ' + ansBorder + ';display:flex;align-items:center;justify-content:center;color:' + ansColor + '">' + (R.status === 'wrong' ? x.ans : (R.input || '?')) + '</span></div>' +
      (R.hint ? '<div style="font-size:17px;font-weight:800;color:#9A4A00;background:#FFF1CC;border-radius:14px;padding:8px 12px;text-align:center">' + hintText(x) + '</div>' : '') +
      '</div>' +
      '<div style="display:flex;justify-content:center"><button data-act="hint" aria-label="提示" style="width:64px;height:64px;border:none;border-radius:50%;background:#FFF1CC;box-shadow:0 4px 0 #F0D58A;cursor:pointer;display:flex;align-items:center;justify-content:center"' + (R.hint || R.status ? ' disabled' : '') + '>' + W.svg('bulb', 28) + '</button></div>' +
      '</div>' +
      '<div class="col"><div class="keypad">' + keys + '</div></div>';
    updateTimer();
  }

  function press(k, btn) {
    if (!R || R.status) return;
    var x = current();
    if (k === 'del') { R.input = R.input.slice(0, -1); return play(); }
    if (R.input.length >= 4) return;
    R.input += k;
    if (R.input.length < x.ans.length) return play();
    var right = R.input === x.ans, me = W.current(), s = state(me);
    R.status = right ? 'right' : 'wrong';
    if (!x.again) R.answered++;
    play();
    var box = app.querySelector('[data-ans]');
    if (right) {
      R.right += x.again ? 0 : 1;
      var t = R.hint ? 1 : TROPHIES[s.tier - 1];
      s.streak++;
      s.best = Math.max(s.best, s.streak);
      var up = s.streak % 10 === 0 && s.tier < MAX_TIER;
      if (up) { s.tier++; R.tierUps++; }
      R.trophies += t; R.batch.t += t;
      W.award({ trophies: t, reason: '口算 ' + x.q.replace('-', '−') + ' = ' + x.ans, game: 'kousuan' });
      W.bounce(app.querySelector('[data-card]'));
      W.fly(box, t, 'trophy');
      if (x.review) { if (W.mathReviewed(me, x.q, true)) W.toast('「' + x.q.replace('-', '−') + '」移出错题本啦'); }
      if (up) { setTimeout(function () { W.confetti(box); W.toast('升到第 ' + s.tier + ' 档：' + TIER_NAME[s.tier - 1]); }, 300); }
    } else {
      s.streak = 0;
      W.shake(box);
      W.addMathMistake(me, x.q, x.ans);
      if (R.wrong.indexOf(x.q) < 0) R.wrong.push(x.q);
      // ask it again three questions later (review queue)
      var again = parseQ(x.q); again.review = true; again.again = true;
      R.qs.splice(Math.min(R.qs.length, R.i + 4), 0, again);
    }
    W.save();
    if (!x.again) {
      R.batch.n++;
      if (R.answered % 10 === 0) {
        R.stars++; R.batch.s++;
        W.award({ stars: 1, reason: '口算完成 ' + R.answered + ' 题', game: 'kousuan' });
        setTimeout(function () { W.fly(box, 1, 'star'); }, 500);
      }
      if (R.batch.n >= BATCH) flushBatch();
    }
    setTimeout(next, right ? 900 : 1500);
  }
  function flushBatch() {
    if (!R.batch.n) return;
    W.report({ game: 'kousuan', text: W.acct(W.current()).name + ' 做了 ' + R.batch.n + ' 道口算', stars: R.batch.s, trophies: R.batch.t });
    R.batch = { n: 0, t: 0, s: 0 };
  }
  function next() {
    R.i++; R.input = ''; R.status = null; R.hint = false;
    if (R.answered >= ROUND && !R.qs.slice(R.i).some(function (q) { return q.again; })) { flushBatch(); return resultScreen(); }
    if (R.i >= R.qs.length) { flushBatch(); return resultScreen(); }
    play();
  }

  W.bind(app, {
    start: startRound,
    who: function () { W.pickAccount().then(function (id) { if (id) startScreen(); }); },
    key: function (el) { press(el.getAttribute('data-k'), el); },
    hint: function () { if (!R.status) { R.hint = true; play(); } }
  });
  document.addEventListener('keydown', function (e) {
    if (!R || !app.querySelector('.keypad') || document.querySelector('.overlay')) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
  });

  W.ready(function () {
    W.pickAccount('谁来做口算？').then(startScreen);
  });
})(window.WW);
