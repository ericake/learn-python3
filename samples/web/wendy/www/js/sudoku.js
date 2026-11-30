/*
 * 数独: 6×6 / 8×8 / 9×9, three difficulties, Wendy vs 爸爸.
 *  - each correct cell: trophies by difficulty (first fill of that cell only)
 *  - solved: 1–10 stars by size and difficulty
 *  - 3 mistakes and the game is lost
 *  - undo, erase, pencil notes, limited hints, progress bar, new game
 */
(function (W) {
  'use strict';
  var app = document.getElementById('app');
  var BOX = { 6: [2, 3], 8: [2, 4], 9: [3, 3] };
  var DIFF = [
    { id: 0, name: '简单', remove: 0.42, trophies: 1, hints: 5 },
    { id: 1, name: '中等', remove: 0.55, trophies: 2, hints: 4 },
    { id: 2, name: '困难', remove: 0.66, trophies: 3, hints: 3 }
  ];
  var STARS = { 6: [1, 2, 4], 8: [2, 4, 6], 9: [3, 6, 10] };
  var MAX_MISTAKES = 3;

  /* ------------------------------------------------------------ generator */
  function peers(n) {
    var b = BOX[n], out = [];
    for (var i = 0; i < n * n; i++) {
      var r = Math.floor(i / n), c = i % n, set = {};
      for (var k = 0; k < n; k++) { set[r * n + k] = 1; set[k * n + c] = 1; }
      var br = Math.floor(r / b[0]) * b[0], bc = Math.floor(c / b[1]) * b[1];
      for (var y = br; y < br + b[0]; y++) for (var x = bc; x < bc + b[1]; x++) set[y * n + x] = 1;
      delete set[i];
      out.push(Object.keys(set).map(Number));
    }
    return out;
  }
  function candidates(g, i, P, n) {
    var used = 0;
    P[i].forEach(function (j) { if (g[j]) used |= 1 << g[j]; });
    var c = [];
    for (var v = 1; v <= n; v++) if (!(used & (1 << v))) c.push(v);
    return c;
  }
  /* counts solutions up to `limit`; fills g with the first one when fill=true */
  function solve(g, n, P, limit, shuffle) {
    var count = 0;
    (function rec() {
      if (count >= limit) return;
      var best = -1, bc = null;
      for (var i = 0; i < g.length; i++) {
        if (g[i]) continue;
        var c = candidates(g, i, P, n);
        if (!c.length) return;
        if (!bc || c.length < bc.length) { best = i; bc = c; if (c.length === 1) break; }
      }
      if (best < 0) { count++; if (shuffle) throw g.slice(); return; }
      if (shuffle) bc = W.shuffle(bc);
      for (var k = 0; k < bc.length && count < limit; k++) { g[best] = bc[k]; rec(); }
      g[best] = 0;
    })();
    return count;
  }
  function generate(n, diff) {
    var P = peers(n), sol;
    try { solve(new Array(n * n).fill(0), n, P, 1, true); } catch (full) { sol = full; }
    var puzzle = sol.slice(), target = Math.round(n * n * DIFF[diff].remove), removed = 0;
    W.shuffle(sol.map(function (_, i) { return i; })).forEach(function (i) {
      if (removed >= target) return;
      var keep = puzzle[i];
      puzzle[i] = 0;
      if (solve(puzzle.slice(), n, P, 2, false) !== 1) puzzle[i] = keep; else removed++;
    });
    return { n: n, diff: diff, sol: sol, given: puzzle.map(function (v) { return v ? 1 : 0; }), val: puzzle, notes: {}, sel: puzzle.indexOf(0), mistakes: 0, hints: DIFF[diff].hints, awarded: {}, undo: [], notesMode: false, trophies: 0, over: null };
  }

  /* ------------------------------------------------------------ state */
  function st(acct) { return W.gameState('sudoku', acct, function () { return { size: 6, diff: 0, cur: null, wins: 0, stars: 0 }; }); }
  var G = null;
  function persist() { st().cur = G; W.save(); }

  function vsCard() {
    var today = W.today();
    return '<section class="card" aria-label="双人对战（星星总数 · 今天奖杯）" style="flex-direction:row;align-items:center;gap:6px;padding:10px">' + W.ACCOUNTS.map(function (a, i) {
      var s = st(a.id), d = W.dayScore(today, a.id).games.sudoku || 0;
      return (i ? '<span class="display" style="font-size:24px;color:#6B5A50">VS</span>' : '') +
        '<div style="flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:8px;border-radius:18px;background:' + (a.id === W.current() ? '#EEF6FF' : '#FBF5EA') + '">' + W.avatar(a.id) +
        '<span style="display:flex;flex-direction:column;line-height:1.2;min-width:0"><span style="font-weight:800">' + a.name + '</span>' +
        '<span style="font-size:13px;font-weight:800;color:#9A4A00;display:inline-flex;gap:6px;white-space:nowrap"><span aria-label="数独星星">' + W.star(13) + s.stars + '</span><span aria-label="今天奖杯">' + W.trophy(13) + d + '</span></span></span></div>';
    }).join('') + '</section>';
  }

  /* size / difficulty sheet, opened from the size chip; picking one starts a new game */
  function setup() {
    var s = st();
    var o = W.overlay('<div class="big">换一局</div>' +
      '<div style="font-weight:800;font-size:18px">大小</div><div class="tabs" role="radiogroup">' + [6, 8, 9].map(function (n) {
        return '<button role="radio" data-n="' + n + '" aria-selected="' + (s.size === n) + '" aria-checked="' + (s.size === n) + '">' + n + '×' + n + '</button>';
      }).join('') + '</div>' +
      '<div style="font-weight:800;font-size:18px">难度</div><div class="tabs" role="radiogroup">' + DIFF.map(function (d) {
        return '<button role="radio" data-d="' + d.id + '" aria-selected="' + (s.diff === d.id) + '" aria-checked="' + (s.diff === d.id) + '">' + d.name + '</button>';
      }).join('') + '</div>' +
      '<div class="muted" style="font-size:14px" data-rules></div>' +
      '<button class="btn block" data-go style="height:60px;font-size:20px">开始</button>');
    var rules = function () {
      o.querySelector('[data-rules]').innerHTML = '每填对一格 ' + W.trophy(14) + '×' + DIFF[s.diff].trophies + ' · 通关 ' + W.star(14) + '×' + STARS[s.size][s.diff] + ' · 提示 ' + DIFF[s.diff].hints + ' 次 · 错 ' + MAX_MISTAKES + ' 次就失败';
    };
    rules();
    o.addEventListener('click', function (e) {
      if (e.target === o) return o.remove();
      var n = e.target.closest('[data-n]'), d = e.target.closest('[data-d]');
      if (n) s.size = +n.getAttribute('data-n');
      if (d) s.diff = +d.getAttribute('data-d');
      if (n || d) {
        o.querySelectorAll('[data-n]').forEach(function (b) { b.setAttribute('aria-selected', +b.getAttribute('data-n') === s.size); b.setAttribute('aria-checked', +b.getAttribute('data-n') === s.size); });
        o.querySelectorAll('[data-d]').forEach(function (b) { b.setAttribute('aria-selected', +b.getAttribute('data-d') === s.diff); b.setAttribute('aria-checked', +b.getAttribute('data-d') === s.diff); });
        W.save(); rules();
      }
      if (e.target.closest('[data-go]')) { o.remove(); newGame(); }
    });
  }

  /* ------------------------------------------------------------ board */
  function units(i) {
    var n = G.n, b = BOX[n], r = Math.floor(i / n), c = i % n, br = Math.floor(r / b[0]) * b[0], bc = Math.floor(c / b[1]) * b[1];
    var row = [], col = [], box = [];
    for (var k = 0; k < n; k++) { row.push(r * n + k); col.push(k * n + c); }
    for (var y = br; y < br + b[0]; y++) for (var x = bc; x < bc + b[1]; x++) box.push(y * n + x);
    return [row, col, box];
  }
  function okCell(i) { return G.val[i] === G.sol[i]; }
  function board() {
    var n = G.n, b = BOX[n], selV = G.val[G.sel], sr = Math.floor(G.sel / n), sc = G.sel % n;
    var fs = n === 6 ? 28 : (n === 8 ? 24 : 22), cells = '';
    for (var i = 0; i < n * n; i++) {
      var r = Math.floor(i / n), c = i % n, v = G.val[i], given = G.given[i] === 1, wrong = v && !given && v !== G.sol[i];
      var bg = '#FFFFFF';
      if (r === sr || c === sc) bg = '#EEF6FF';
      if (selV && v === selV) bg = '#DCEFFF';
      if (i === G.sel) bg = '#FFE9A8';
      var br = c === n - 1 ? 'none' : ((c + 1) % b[1] === 0 ? '3px solid #3E8EDE' : '1px solid #CFE3F7');
      var bb = r === n - 1 ? 'none' : ((r + 1) % b[0] === 0 ? '3px solid #3E8EDE' : '1px solid #CFE3F7');
      var inner = v ? v : '';
      var nt = G.notes[i];
      if (!v && nt && nt.length) {
        inner = '<span style="display:grid;grid-template-columns:repeat(' + b[1] + ',1fr);width:100%;height:100%;padding:2px;font-size:' + (n === 9 ? 9 : 11) + 'px;font-weight:700;color:#6B8FB8;line-height:1">';
        for (var k = 1; k <= n; k++) inner += '<span style="display:flex;align-items:center;justify-content:center">' + (nt.indexOf(k) >= 0 ? k : '') + '</span>';
        inner += '</span>';
      }
      cells += '<button data-act="cell" data-i="' + i + '" aria-label="第' + (r + 1) + '行第' + (c + 1) + '格' + (v ? ' ' + v : ' 空') + (given ? ' 题目' : '') + '" style="aspect-ratio:1;border:none;border-right:' + br + ';border-bottom:' + bb + ';background:' + bg + ';color:' + (given ? '#3A2E2A' : (wrong ? '#C2410C' : '#2F6FBA')) + ';font-size:' + fs + 'px;font-weight:' + (given ? 800 : 700) + ';cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;min-width:0">' + inner + '</button>';
    }
    return cells;
  }
  function play() {
    var n = G.n, filled = 0, empty0 = 0;
    for (var i = 0; i < n * n; i++) { if (!G.given[i]) { empty0++; if (okCell(i)) filled++; } }
    var pct = empty0 ? Math.round(filled / empty0 * 100) : 100;
    var counts = {};
    G.val.forEach(function (v, i) { if (v && v === G.sol[i]) counts[v] = (counts[v] || 0) + 1; });
    var pad = '';
    for (var k = 1; k <= n; k++) {
      var doneK = counts[k] === n;
      pad += '<button data-act="num" data-n="' + k + '" aria-label="填 ' + k + '"' + (doneK ? ' disabled' : '') + ' style="height:' + (n === 9 ? 54 : 60) + 'px;border:none;border-radius:16px;background:' + (G.notesMode ? '#FFFFFF' : '#DCEFFF') + ';color:#1D5FA8;font-size:' + (n === 9 ? 26 : 30) + 'px;font-weight:800;box-shadow:0 4px 0 #A9D0F5;cursor:pointer;padding:0">' + k + '</button>';
    }
    var tool = function (act, icon, label, extra, active) {
      return '<button data-act="' + act + '" aria-label="' + label + '"' + (active !== undefined ? ' aria-pressed="' + active + '"' : '') + ' style="position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;border:none;background:none;cursor:pointer;font-weight:800;font-size:13px;color:#3A2E2A;padding:0">' +
        '<span style="width:58px;height:58px;border-radius:50%;background:' + (active ? '#3E8EDE' : (act === 'hint' ? '#FFF1CC' : '#FFFFFF')) + ';color:' + (active ? '#FFFFFF' : '#3A2E2A') + ';box-shadow:0 4px 0 ' + (act === 'hint' ? '#F0D58A' : '#EADBC0') + ';display:flex;align-items:center;justify-content:center">' + icon + '</span>' + label + (extra || '') + '</button>';
    };
    var undoIcon = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"></path><path d="M4 9h10a6 6 0 0 1 0 12h-3"></path></svg>';
    var pencil = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"></path><path d="M14 6l3 3"></path></svg>';
    var plus = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>';
    var strikes = '';
    for (var m = 0; m < MAX_MISTAKES; m++) strikes += '<span style="width:14px;height:14px;border-radius:50%;background:' + (m < G.mistakes ? '#FF7A59' : '#F1E3C8') + '"></span>';
    app.innerHTML = W.topbar({ title: '数独', buddy: 'panda', buddyLabel: '熊猫' }) +
      '<div class="col">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
      '<button data-act="setup" aria-label="换大小或难度" style="border:none;cursor:pointer;font-size:16px;font-weight:800;color:#FFFFFF;background:#3E8EDE;border-radius:999px;padding:8px 14px;display:inline-flex;align-items:center;gap:4px">' + n + '×' + n + ' · ' + DIFF[G.diff].name + ' <span style="transform:rotate(90deg);display:inline-flex">' + W.svg('chevronRight', 14) + '</span></button>' +
      '<span style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:14px" aria-label="错误 ' + G.mistakes + '/' + MAX_MISTAKES + '">错误 ' + strikes + '</span></div>' +
      '<div style="height:12px;border-radius:999px;background:#DCEFFF;overflow:hidden" role="progressbar" aria-label="进度" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><div style="height:100%;width:' + pct + '%;background:#3E8EDE;border-radius:999px;transition:width .3s"></div></div>' +
      '<div data-board style="display:grid;grid-template-columns:repeat(' + n + ',minmax(0,1fr));border:3px solid #3E8EDE;border-radius:18px;overflow:hidden;background:#FFFFFF">' + board() + '</div>' +
      '</div><div class="col">' +
      '<div style="display:grid;grid-template-columns:repeat(' + (n === 9 ? 9 : n) + ',minmax(0,1fr));gap:' + (n === 9 ? 5 : 8) + 'px">' + pad + '</div>' +
      '<div style="display:flex;justify-content:space-around;gap:6px">' +
      tool('undo', undoIcon, '撤销') + tool('erase', W.svg('eraser', 26), '擦除') + tool('notes', pencil, '笔记', '', G.notesMode) +
      tool('hint', W.svg('bulb', 26), '提示', '<span style="position:absolute;top:-4px;right:-2px;width:24px;height:24px;border-radius:50%;background:#FF7A59;color:#FFFFFF;font-size:14px;display:flex;align-items:center;justify-content:center">' + G.hints + '</span>') +
      tool('newgame', plus, '新游戏') + '</div>' + vsCard() + '</div>';
  }
  function cellEl(i) { return app.querySelector('[data-i="' + i + '"]'); }

  function place(v, viaHint) {
    var i = G.sel;
    if (G.over || G.given[i] || okCell(i)) return;
    if (G.notesMode && !viaHint) {
      var nt = (G.notes[i] || []).slice(), at = nt.indexOf(v);
      G.undo.push({ i: i, val: G.val[i], notes: G.notes[i] || null });
      if (at >= 0) nt.splice(at, 1); else nt.push(v);
      G.notes[i] = nt; persist(); return play();
    }
    var before = units(i).map(function (u) { return u.every(okCell); });
    G.undo.push({ i: i, val: G.val[i], notes: G.notes[i] || null });
    G.val[i] = v; delete G.notes[i];
    if (v !== G.sol[i]) {
      G.mistakes++;
      persist(); play(); W.shake(cellEl(i));
      if (G.mistakes >= MAX_MISTAKES) lose();
      return;
    }
    // clear this number from notes of peers
    units(i).forEach(function (u) { u.forEach(function (j) { if (G.notes[j]) G.notes[j] = G.notes[j].filter(function (x) { return x !== v; }); }); });
    var t = 0;
    if (!G.awarded[i] && !viaHint) { G.awarded[i] = 1; t = DIFF[G.diff].trophies; G.trophies += t; W.award({ trophies: t, reason: '数独填对一格', game: 'sudoku' }); }
    persist(); play();
    var el = cellEl(i);
    W.bounce(el);
    if (t) W.fly(el, t, 'trophy');
    var completed = units(i).filter(function (u, k) { return !before[k] && u.every(okCell); }).length;
    if (completed) W.hop();
    if (G.val.every(function (x, j) { return x === G.sol[j]; })) setTimeout(win, 600);
  }
  function win() {
    var s = st(), stars = STARS[G.n][G.diff];
    G.over = 'win'; s.wins++; s.stars += stars;
    W.award({ stars: stars, reason: '数独通关 ' + G.n + '×' + G.n + ' ' + DIFF[G.diff].name, game: 'sudoku' });
    W.report({ game: 'sudoku', text: W.acct(W.current()).name + ' 玩了 1 局数独（' + G.n + '×' + G.n + ' ' + DIFF[G.diff].name + '）', stars: stars, trophies: G.trophies });
    persist();
    W.confetti(app.querySelector('[data-board]'));
    W.fly(app.querySelector('[data-board]'), stars, 'star');
    endSheet('通关啦！', '得到 ' + W.star(20) + ' ×' + stars + '，' + W.trophy(20) + ' ×' + G.trophies);
  }
  function lose() {
    G.over = 'lose'; persist();
    W.report({ game: 'sudoku', text: W.acct(W.current()).name + ' 挑战数独 ' + G.n + '×' + G.n + ' 没成功', stars: 0, trophies: G.trophies });
    endSheet('错了 3 次', '这局没成功，' + W.trophy(20) + ' ×' + G.trophies + ' 已经拿到了。再来一局吧！');
  }
  function endSheet(title, body) {
    var o = W.overlay('<div class="big">' + title + '</div><div style="text-align:center;font-size:18px;font-weight:800">' + body + '</div>' +
      '<div class="row"><button class="btn" data-x="again" style="flex:1">再来一局</button><button class="btn soft" data-x="setup" style="flex:1">换难度</button></div>');
    o.addEventListener('click', function (e) {
      var b = e.target.closest('[data-x]');
      if (!b) return;
      o.remove();
      if (b.getAttribute('data-x') === 'again') newGame(); else setup();
    });
  }
  function newGame() {
    var s = st();
    app.innerHTML = W.topbar({ title: '数独', buddy: 'panda', buddyLabel: '熊猫' }) + '<div class="card full empty">正在出题…</div>';
    setTimeout(function () { G = generate(s.size, s.diff); persist(); play(); }, 30);
  }

  W.bind(app, {
    setup: function () { if (!G || G.over || !G.undo.length || confirm('放弃这一局，换大小或难度？')) setup(); },
    cell: function (el) { G.sel = +el.getAttribute('data-i'); play(); },
    num: function (el) { place(+el.getAttribute('data-n')); },
    erase: function () {
      var i = G.sel;
      if (G.over || G.given[i] || okCell(i)) return;
      G.undo.push({ i: i, val: G.val[i], notes: G.notes[i] || null });
      G.val[i] = 0; delete G.notes[i]; persist(); play();
    },
    undo: function () {
      var u = G.undo.pop();
      if (!u || G.over) return;
      G.val[u.i] = u.val; if (u.notes) G.notes[u.i] = u.notes; else delete G.notes[u.i];
      G.sel = u.i; persist(); play();
    },
    notes: function () { G.notesMode = !G.notesMode; play(); },
    hint: function (el) {
      if (G.over) return;
      if (!G.hints) { W.shake(el); return W.toast('提示用完啦'); }
      if (G.given[G.sel] || okCell(G.sel)) {
        var j = G.val.findIndex(function (v, k) { return !G.given[k] && v !== G.sol[k]; });
        if (j < 0) return;
        G.sel = j;
      }
      G.hints--;
      place(G.sol[G.sel], true);
    },
    newgame: function () { if (!G || G.over || !G.undo.length || confirm('放弃这一局，开新游戏？')) newGame(); }
  });
  document.addEventListener('keydown', function (e) {
    if (!G || G.over || !app.querySelector('[data-board]') || document.querySelector('.overlay')) return;
    var n = +e.key;
    if (n >= 1 && n <= G.n) place(n);
    else if (e.key === 'Backspace') app.querySelector('[data-act="erase"]').click();
  });

  W.ready(function () {
    var s = st();
    if (s.cur && !s.cur.over) { G = s.cur; play(); } else newGame();
  });
})(window.WW);
