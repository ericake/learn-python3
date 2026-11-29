/*
 * 磨耳朵: listen to a sentence, pick A or B.
 *  - correct (first try): 1–3 trophies by 熟练度, 熟练度 +5
 *  - wrong: 熟练度 −4, try again
 *  - 10 sentences a round, reported every 5
 */
(function (W) {
  'use strict';
  var app = document.getElementById('app');
  var ROUND = 10, BATCH = 5;
  var R = null;

  function st(acct) { return W.gameState('listening', acct, function () { return { prof: 0, items: {} }; }); }
  function trophiesFor(prof) { return prof >= 80 ? 3 : (prof >= 40 ? 2 : 1); }

  function newRound() {
    var s = st();
    // weaker sentences first: more misses, fewer hits
    var ranked = W.shuffle(W.LISTENING).sort(function (a, b) {
      var x = s.items[a.id] || { r: 0, w: 0 }, y = s.items[b.id] || { r: 0, w: 0 };
      return (y.w - y.r * 0.5) - (x.w - x.r * 0.5);
    });
    R = {
      qs: ranked.slice(0, ROUND).map(function (it) { return { it: it, opts: W.shuffle([it.target, it.other]) }; }),
      i: 0, picked: null, tried: false, solved: false, right: 0, trophies: 0, batch: { n: 0, t: 0 }
    };
  }

  function render() {
    var s = st(), q = R.qs[R.i], segs = '';
    for (var k = 0; k < ROUND; k++) segs += '<div style="background:' + (k < R.i ? '#E5578E' : (k === R.i ? '#F5A3C3' : '#F1E3C8')) + '"></div>';
    var opt = function (k) {
      var text = q.opts[k], right = text === q.it.target, cls = '';
      if (R.picked === k) cls = right ? ' right' : ' wrong';
      return '<div style="display:flex;gap:10px">' +
        '<button class="opt' + cls + '" data-act="pick" data-k="' + k + '" style="flex:1;min-height:92px;padding:12px 14px;display:flex;align-items:center;gap:12px;text-align:left">' +
        '<span style="width:40px;height:40px;border-radius:50%;background:#FFE0EC;color:#A3245A;font-size:20px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0">' + 'AB'[k] + '</span>' +
        '<span style="font-size:22px;font-weight:800;font-family:Nunito,system-ui,sans-serif">' + W.esc(text) + '</span></button>' +
        '<button class="say" data-act="hear" data-k="' + k + '" aria-label="听 ' + 'AB'[k] + '" style="width:64px;align-self:stretch">' + W.svg('speaker', 28) + '</button></div>';
    };
    app.innerHTML = W.topbar({ title: '磨耳朵', buddy: 'cat', buddyLabel: '猫' }) +
      '<div class="col">' +
      '<div class="segs" style="grid-template-columns:repeat(10,minmax(0,1fr));gap:4px" aria-label="第 ' + (R.i + 1) + ' 句，共 ' + ROUND + ' 句">' + segs + '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px">' +
      '<span style="font-weight:800">熟练度 <span class="num">' + s.prof + '</span></span>' +
      '<div style="flex:1;height:12px;border-radius:999px;background:#FFE0EC;overflow:hidden" role="progressbar" aria-label="熟练度" aria-valuenow="' + s.prof + '" aria-valuemin="0" aria-valuemax="100"><div style="height:100%;width:' + s.prof + '%;background:#E5578E;border-radius:999px;transition:width .4s"></div></div>' +
      '<span class="pill trophy">答对 ' + W.trophy(14) + '×' + trophiesFor(s.prof) + '</span></div>' +
      '<section style="background:#FFE0EC;border-radius:28px;min-height:260px;padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;box-shadow:0 4px 0 #F5B3CC">' +
      '<div style="position:relative;width:140px;height:140px;display:flex;align-items:center;justify-content:center">' +
      '<span style="position:absolute;inset:0;border-radius:50%;background:#FFB0CC;animation:ring 1.8s ease-out infinite"></span>' +
      '<span style="position:absolute;inset:0;border-radius:50%;background:#FFB0CC;animation:ring 1.8s ease-out .9s infinite"></span>' +
      '<button data-act="play" aria-label="播放句子" style="position:relative;width:124px;height:124px;border:none;border-radius:50%;background:#E5578E;color:#FFFFFF;box-shadow:0 6px 0 #B93A6C;display:flex;align-items:center;justify-content:center;cursor:pointer">' + W.svg('speakerBig', 58) + '</button></div>' +
      (R.solved ? '<div style="font-size:22px;font-weight:800;color:#A3245A;background:#FFFFFF;border-radius:999px;padding:8px 20px;font-family:Nunito,system-ui,sans-serif;animation:popin .5s ease-out both;text-align:center">' + W.esc(q.it.target) + '</div>' : '<div style="font-weight:800;color:#A3245A">听一听，是 A 还是 B？</div>') +
      '</section></div>' +
      '<div class="col" style="gap:12px">' + opt(0) + opt(1) + '</div>';
  }

  function playTarget() { W.say(R.qs[R.i].it.target, 'en-US'); }

  function pick(el) {
    if (R.solved) return;
    var k = +el.getAttribute('data-k'), q = R.qs[R.i], s = st(), right = q.opts[k] === q.it.target;
    var rec = s.items[q.it.id] = s.items[q.it.id] || { r: 0, w: 0 };
    R.picked = k;
    if (right) {
      R.solved = true;
      var t = R.tried ? 0 : trophiesFor(s.prof);
      if (!R.tried) { R.right++; rec.r++; s.prof = Math.min(100, s.prof + 5); }
      R.batch.n++;
      if (t) { R.trophies += t; R.batch.t += t; W.award({ trophies: t, reason: '磨耳朵 · ' + q.it.target, game: 'listening' }); } else W.save();
      render();
      var btn = app.querySelector('[data-act="pick"][data-k="' + k + '"]');
      W.bounce(btn);
      if (t) W.fly(btn, t, 'trophy');
      if (R.batch.n >= BATCH) flush();
      setTimeout(next, 1600);
    } else {
      R.tried = true; rec.w++;
      s.prof = Math.max(0, s.prof - 4);
      W.save();
      render();
      W.shake(app.querySelector('[data-act="pick"][data-k="' + k + '"]'));
      setTimeout(playTarget, 500);
    }
  }
  function flush() {
    if (!R.batch.n) return;
    W.report({ game: 'listening', text: W.acct(W.current()).name + ' 听了 ' + R.batch.n + ' 句英语', stars: 0, trophies: R.batch.t });
    R.batch = { n: 0, t: 0 };
  }
  function next() {
    R.i++; R.picked = null; R.tried = false; R.solved = false;
    if (R.i < ROUND) { render(); return setTimeout(playTarget, 300); }
    flush();
    var s = st(), perfect = R.right === ROUND;
    if (perfect) W.award({ stars: 1, reason: '磨耳朵全对', game: 'listening' });
    W.confetti(app.querySelector('[data-act="play"]'));
    var o = W.overlay('<span class="buddy" style="width:80px;height:80px;align-self:center">' + W.svg('cat', 64) + '</span>' +
      '<div class="big">听完啦！</div>' +
      '<div class="stats"><div class="stat"><b>' + R.right + '/' + ROUND + '</b><span>一次听对</span></div><div class="stat"><b>' + W.trophy(24) + R.trophies + '</b><span>奖杯' + (perfect ? ' · 全对 +1 星' : '') + '</span></div>' +
      '<div class="stat" style="grid-column:span 2"><b>' + s.prof + '</b><span>熟练度（满分 100）</span></div></div>' +
      '<div class="row"><button class="btn" data-x="again" style="flex:1;background:#E5578E">再来一轮</button><a class="btn soft" href="index.html" style="flex:1">回首页</a></div>');
    o.addEventListener('click', function (e) {
      if (!e.target.closest('[data-x]')) return;
      o.remove(); newRound(); render(); playTarget();
    });
  }

  function startMask() {
    var first = !st().seenIntro;
    var o = document.createElement('div');
    o.className = 'overlay';
    o.style.background = 'rgba(229,87,142,.92)';
    o.innerHTML = '<button style="border:none;background:none;color:#FFFFFF;display:flex;flex-direction:column;align-items:center;gap:18px;cursor:pointer;font-family:inherit">' +
      '<span style="width:150px;height:150px;border-radius:50%;background:#FFFFFF;color:#E5578E;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 0 #B93A6C;animation:bob 2s ease-in-out infinite">' + W.svg('speakerBig', 72) + '</span>' +
      '<span class="display" style="font-size:34px">点一下开始听</span>' +
      (first ? '<span style="font-size:17px;font-weight:700;max-width:280px;line-height:1.5">听大喇叭里的句子，选出你听到的是 A 还是 B。每个选项也可以单独再听一遍。</span>' : '') + '</button>';
    document.body.appendChild(o);
    o.querySelector('button').focus();
    o.addEventListener('click', function () {
      o.remove();
      st().seenIntro = true; W.save();
      playTarget();
    });
  }

  W.bind(app, {
    play: playTarget,
    hear: function (el) { W.say(R.qs[R.i].opts[+el.getAttribute('data-k')], 'en-US'); },
    pick: pick
  });
  if ('speechSynthesis' in window) speechSynthesis.getVoices();

  W.ready(function () {
    W.pickAccount('谁来磨耳朵？').then(function () { newRound(); render(); startMask(); });
  });
})(window.WW);
