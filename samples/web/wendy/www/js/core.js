/*
 * wendy's world — shared core.
 *
 * Everything lives in one localStorage document (KEY). If a family code is set
 * in 家长 › 设置 the document is mirrored to the server's /sync endpoint, and
 * every game batch is reported to /activities so the home feed and the
 * calendar read the same list. Both endpoints are optional: offline (or when
 * the pages are opened straight from disk) everything keeps working locally.
 *
 * Two parallel rewards:
 *   trophy 🏆  instant reward, given per correct answer
 *   star   ⭐  stage reward, given per finished batch / task / level
 */
(function (W) {
  'use strict';

  var KEY = 'ww:data';
  var ACT_KEY = 'ww:acts';
  var API = '';                // relative to the page, so the site also works under a sub-path such as /v1/
  var STAR_SCORE = 5;          // one star counts as 5 points in the daily game score

  W.ACCOUNTS = [
    { id: 'wendy', name: 'Wendy', av: 'W', avBg: '#FFE3DA', avFg: '#C2410C' },
    { id: 'eric', name: '爸爸', av: 'E', avBg: '#DCEFFF', avFg: '#1D5FA8' }
  ];
  W.acct = function (id) { return W.ACCOUNTS.filter(function (a) { return a.id === id; })[0] || W.ACCOUNTS[0]; };

  W.GAMES = {
    kousuan: { name: '口算', page: 'kousuan.html', buddy: 'fox', icon: 'gKousuan', bg: '#FFE3DA', solid: '#FF7A59', shadow: '#F5B9A6' },
    sudoku: { name: '数独', page: 'sudoku.html', buddy: 'panda', icon: 'gSudoku', bg: '#DCEFFF', solid: '#3E8EDE', shadow: '#A9D0F5' },
    errbook: { name: '错题本', page: 'errbook.html', buddy: 'bear', icon: 'gErrbook', bg: '#EEE6FF', solid: '#7C5CE0', shadow: '#CDBDF5' },
    antonyms: { name: '反义词', page: 'antonyms.html', buddy: 'capybara', icon: 'gAntonyms', bg: '#DDF5EC', solid: '#2FA585', shadow: '#A8E0CB' },
    listening: { name: '磨耳朵', page: 'listening.html', buddy: 'cat', icon: 'gListening', bg: '#FFE0EC', solid: '#E5578E', shadow: '#F5B3CC' }
  };

  var TASK_ICONS = {
    tBook: '#FFE3DA', tPicture: '#E6F0FF', tMath: '#FFF1CC', tTextbook: '#EEE6FF', tRun: '#DDF5EC'
  };
  W.TASK_ICONS = TASK_ICONS;

  /* ------------------------------------------------------------ dates */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  W.dateKey = function (d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  W.today = function () { return W.dateKey(new Date()); };
  W.parseDate = function (k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  W.addDays = function (k, n) { var d = W.parseDate(k); d.setDate(d.getDate() + n); return W.dateKey(d); };
  W.WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];
  W.fmtDay = function (k) { var d = W.parseDate(k); return (d.getMonth() + 1) + '月' + d.getDate() + '日 周' + W.WEEKDAY[d.getDay()]; };
  W.fmtWhen = function (ts) {
    var d = new Date(ts), now = new Date();
    var k = W.dateKey(d), t = W.today();
    var hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (k === t) {
      var min = Math.floor((now - d) / 60000);
      if (min < 1) return '刚刚';
      if (min < 60) return min + ' 分钟前';
      return '今天 ' + hm;
    }
    if (k === W.addDays(t, -1)) return d.getHours() >= 18 ? '昨天晚上' : '昨天 ' + hm;
    if (k === W.addDays(t, -2)) return '前天';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  };

  /* ------------------------------------------------------------ store */
  function defaultTasks() {
    var from = '2026-01-01';
    return [
      { id: 't1', name: '一新两旧', pts: 3, icon: 'tBook', confirm: false, from: from, to: '' },
      { id: 't2', name: '读四本绘本', pts: 2, icon: 'tPicture', confirm: true, from: from, to: '' },
      { id: 't3', name: '天天口算题', pts: 1, icon: 'tMath', confirm: false, from: from, to: '', link: 'kousuan.html' },
      { id: 't4', name: '读课本', pts: 2, icon: 'tTextbook', confirm: false, from: from, to: '' },
      { id: 't5', name: '运动一下', pts: 1, icon: 'tRun', confirm: true, from: from, to: '' }
    ];
  }
  function blank() {
    var accounts = {};
    W.ACCOUNTS.forEach(function (a) { accounts[a.id] = { stars: 0, trophies: 0 }; });
    return {
      v: 1, updatedAt: 0, current: 'wendy', accounts: accounts,
      ledger: [], daily: {}, tasks: defaultTasks(), checkins: {}, games: {},
      settings: { pin: '1234', family: '' }, since: W.today()
    };
  }
  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  var data;
  function load() {
    var raw = safeGet(KEY), d = null;
    try { d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
    var b = blank();
    if (!d || d.v !== 1) return b;
    if (!d.since) d.since = b.since;
    Object.keys(b).forEach(function (k) { if (d[k] === undefined) d[k] = b[k]; });
    W.ACCOUNTS.forEach(function (a) { if (!d.accounts[a.id]) d.accounts[a.id] = { stars: 0, trophies: 0 }; });
    return d;
  }
  data = load();
  W.data = function () { return data; };
  W.save = function (opts) {
    data.updatedAt = Date.now();
    safeSet(KEY, JSON.stringify(data));
    if (!(opts && opts.noSync)) schedulePush();
    W.emit('change');
  };

  /* tiny event bus */
  var listeners = {};
  W.on = function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); };
  W.emit = function (ev, arg) { (listeners[ev] || []).forEach(function (fn) { fn(arg); }); };

  /* per-game, per-account state bucket */
  W.gameState = function (game, acct, init) {
    acct = acct || data.current;
    data.games[game] = data.games[game] || {};
    if (!data.games[game][acct]) data.games[game][acct] = init ? init() : {};
    return data.games[game][acct];
  };

  /* ------------------------------------------------------------ accounts & points */
  W.current = function () { return data.current; };
  W.setCurrent = function (id) { data.current = id; W.save({ noSync: true }); };
  W.totals = function (acct) { return data.accounts[acct || data.current]; };

  /*
   * Give (or take back, with negative numbers) stars and trophies.
   * Game awards also count toward that day's score (for the calendar's 得分王).
   */
  W.award = function (o) {
    var acct = o.acct || data.current;
    var stars = o.stars || 0, trophies = o.trophies || 0;
    if (!stars && !trophies) return;
    var t = data.accounts[acct];
    t.stars = Math.max(0, t.stars + stars);
    t.trophies = Math.max(0, t.trophies + trophies);
    var date = o.date || W.today();
    data.ledger.unshift({ id: uid(), ts: Date.now(), date: date, acct: acct, stars: stars, trophies: trophies, reason: o.reason || '', game: o.game || '' });
    if (data.ledger.length > 3000) data.ledger.length = 3000;
    if (o.game && o.game !== 'checkin') {
      var day = data.daily[date] = data.daily[date] || {};
      var s = day[acct] = day[acct] || { score: 0, stars: 0, trophies: 0, games: {} };
      s.stars += stars; s.trophies += trophies;
      s.score = Math.max(0, s.trophies + s.stars * STAR_SCORE);
      s.games[o.game] = (s.games[o.game] || 0) + trophies + stars * STAR_SCORE;
    }
    W.save();
  };
  W.dayScore = function (date, acct) {
    var d = data.daily[date];
    return (d && d[acct]) || { score: 0, stars: 0, trophies: 0, games: {} };
  };
  /* 'wendy' | 'eric' | 'tie' | 'zero' | null (no data / future) */
  W.dayKing = function (date) {
    if (date > W.today() || date < (data.since || '')) return null;
    var a = W.dayScore(date, 'wendy').score, b = W.dayScore(date, 'eric').score;
    if (!a && !b) return date === W.today() ? null : 'zero';
    if (a === b) return 'tie';
    return a > b ? 'wendy' : 'eric';
  };

  /* ------------------------------------------------------------ tasks & check-ins */
  W.tasksFor = function (date) {
    return data.tasks.filter(function (t) { return (!t.from || t.from <= date) && (!t.to || t.to >= date); });
  };
  W.checkin = function (date, acct, taskId) {
    var d = data.checkins[date], a = d && d[acct || data.current];
    return (a && a[taskId]) || null;
  };
  function setCheckin(date, acct, taskId, val) {
    var d = data.checkins[date] = data.checkins[date] || {};
    var a = d[acct] = d[acct] || {};
    if (val) a[taskId] = val; else delete a[taskId];
  }
  W.taskById = function (id) { return data.tasks.filter(function (t) { return t.id === id; })[0]; };
  /* returns 'done' | 'pending' */
  W.doTask = function (date, acct, taskId) {
    var t = W.taskById(taskId);
    if (!t) return null;
    if (t.confirm) { setCheckin(date, acct, taskId, { state: 'pending', ts: Date.now() }); W.save(); return 'pending'; }
    setCheckin(date, acct, taskId, { state: 'done', ts: Date.now() });
    W.award({ acct: acct, date: date, stars: t.pts, reason: '打卡 · ' + t.name, game: 'checkin' });
    return 'done';
  };
  W.undoTask = function (date, acct, taskId) {
    var c = W.checkin(date, acct, taskId), t = W.taskById(taskId);
    if (!c) return;
    setCheckin(date, acct, taskId, null);
    if (c.state === 'done' && t) W.award({ acct: acct, date: date, stars: -t.pts, reason: '撤销 · ' + t.name, game: 'checkin' });
    else W.save();
  };
  W.confirmTask = function (date, acct, taskId, ok) {
    var t = W.taskById(taskId);
    if (!ok) { setCheckin(date, acct, taskId, null); W.save(); return; }
    setCheckin(date, acct, taskId, { state: 'done', ts: Date.now(), confirmed: true });
    W.award({ acct: acct, date: date, stars: t ? t.pts : 0, reason: '家长确认 · ' + (t ? t.name : ''), game: 'checkin' });
  };
  /* Tap on a task (home page and 打卡页): check in, or undo when tapped again within 5 s. */
  var UNDO_MS = 5000, recentTap = {};
  W.tapTask = function (id, render) {
    var today = W.today(), me = data.current, c = W.checkin(today, me, id), t = W.taskById(id);
    if (!t) return;
    var rowOf = function () { return document.querySelector('[data-task="' + id + '"]'); };
    var undo = function () { W.undoTask(today, me, id); delete recentTap[id]; render(); };
    if (c && recentTap[id] && Date.now() - recentTap[id] < UNDO_MS) { undo(); W.toast('已撤销「' + t.name + '」'); return; }
    if (c) { W.shake(rowOf()); W.toast(c.state === 'pending' ? '等爸爸妈妈确认哦' : '已经完成啦'); return; }
    var before = W.dayProgress(today, me).all;
    var res = W.doTask(today, me, id);
    recentTap[id] = Date.now();
    render();
    var row = rowOf();
    W.bounce(row);
    if (res === 'done' && row) W.fly(row.querySelector('.go, .check') || row, t.pts, 'star');
    W.toast(res === 'done' ? '打卡成功！5 秒内再点一下可撤销' : '已提交，等爸爸妈妈确认', { label: '撤销', fn: undo }, UNDO_MS);
    if (!before && W.dayProgress(today, me).all) setTimeout(function () { W.confetti(row); }, 450);
  };
  W.dayProgress = function (date, acct) {
    var list = W.tasksFor(date), done = 0, pending = 0;
    list.forEach(function (t) {
      var c = W.checkin(date, acct, t.id);
      if (c && c.state === 'done') done++; else if (c && c.state === 'pending') pending++;
    });
    return { total: list.length, done: done, pending: pending, all: list.length > 0 && done === list.length };
  };
  W.streak = function (acct) {
    var k = W.today(), n = 0;
    if (!W.dayProgress(k, acct).all) k = W.addDays(k, -1);
    while (W.dayProgress(k, acct).all && n < 999) { n++; k = W.addDays(k, -1); }
    return n;
  };

  /* ------------------------------------------------------------ activities */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  W.uid = uid;
  function localActs() { try { return JSON.parse(safeGet(ACT_KEY) || '[]'); } catch (e) { return []; } }
  function saveActs(list) { safeSet(ACT_KEY, JSON.stringify(list.slice(0, 500))); }
  function family() { return (data.settings.family || '').trim(); }

  /* Report one finished batch: { game, text, stars, trophies, acct } */
  W.report = function (o) {
    var a = {
      id: uid(), ts: Date.now(), date: W.today(), acct: o.acct || data.current, game: o.game,
      text: o.text, stars: o.stars || 0, trophies: o.trophies || 0, family: family(), sent: false
    };
    var list = localActs();
    list.unshift(a);
    saveActs(list);
    flushActs();
    W.emit('activity', a);
  };
  function flushActs() {
    var list = localActs(), todo = list.filter(function (a) { return !a.sent; });
    if (!todo.length || !window.fetch) return;
    todo.forEach(function (a) {
      fetch(API + 'activities', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) })
        .then(function (r) {
          if (!r.ok) return;
          var cur = localActs();
          cur.forEach(function (x) { if (x.id === a.id) x.sent = true; });
          saveActs(cur);
        })
        .catch(function () { /* offline: stays queued */ });
    });
  }
  /* -> Promise<list>, newest first. opts: { date, limit } */
  W.activities = function (opts) {
    opts = opts || {};
    var limit = opts.limit || 10;
    var mine = localActs().filter(function (a) { return !opts.date || a.date === opts.date; });
    var qs = '?limit=' + limit + (opts.date ? '&date=' + opts.date : '') + (family() ? '&family=' + encodeURIComponent(family()) : '');
    var merge = function (remote) {
      var seen = {}, out = [];
      remote.concat(mine).forEach(function (a) { if (!seen[a.id]) { seen[a.id] = 1; out.push(a); } });
      out.sort(function (x, y) { return y.ts - x.ts; });
      return out.slice(0, limit);
    };
    if (!window.fetch) return Promise.resolve(merge([]));
    return fetch(API + 'activities' + qs)
      .then(function (r) { return r.ok ? r.json() : { items: [] }; })
      .then(function (j) { return merge(j.items || []); })
      .catch(function () { return merge([]); });
  };

  /* ------------------------------------------------------------ cloud sync */
  var pushT = null;
  function schedulePush() {
    if (!family() || !window.fetch) return;
    clearTimeout(pushT);
    pushT = setTimeout(W.push, 1500);
  }
  W.push = function () {
    if (!family()) return Promise.resolve(false);
    return fetch(API + 'sync?family=' + encodeURIComponent(family()), {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updatedAt: data.updatedAt, data: data })
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  };
  W.pull = function () {
    if (!family() || !window.fetch) return Promise.resolve(false);
    return fetch(API + 'sync?family=' + encodeURIComponent(family()))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.data || !(j.updatedAt > data.updatedAt)) return false;
        var keep = { current: data.current, family: data.settings.family };
        data = j.data;
        data.current = keep.current;
        data.settings.family = keep.family;
        safeSet(KEY, JSON.stringify(data));
        W.emit('change');
        return true;
      })
      .catch(function () { return false; });
  };
  W.resetAll = function () {
    var fam = data.settings.family;
    data = blank();
    data.settings.family = fam;
    W.save();
  };

  /* ------------------------------------------------------------ markup helpers */
  W.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  W.svg = function (name, size, style) {
    var i = W.ICONS[name];
    if (!i) return '';
    return '<svg width="' + size + '" height="' + size + '" viewBox="' + i.vb + '" ' + i.a + ' aria-hidden="true"' +
      (style ? ' style="' + style + '"' : '') + '>' + i.b + '</svg>';
  };
  var STAR_PATH = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
  W.star = function (size, fill, stroke, style) {
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"' + (style ? ' style="' + style + '"' : '') +
      '><path d="' + STAR_PATH + '" fill="' + (fill || '#FFC93C') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="1"' : '') + '></path></svg>';
  };
  W.trophy = function (size) { return W.svg('trophy', size); };
  W.squiggle = function (width, color) {
    var n = Math.max(2, Math.floor((width - 4) / 12)), d = 'M2 6q6-6 12 0';
    for (var i = 1; i < n; i++) d += 't12 0';
    return '<svg width="' + width + '" height="10" viewBox="0 0 ' + width + ' 10" aria-hidden="true"><path d="' + d + '" stroke="' + color + '" stroke-width="3" fill="none" stroke-linecap="round"></path></svg>';
  };
  W.avatar = function (id, small) {
    var a = W.acct(id);
    return '<span class="av' + (small ? ' small' : '') + '" style="background:' + a.avBg + ';color:' + a.avFg + '">' + a.av + '</span>';
  };
  W.fmtNum = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

  /* Shared top bar of a game room: home button, buddy + title, star / trophy chips. */
  W.topbar = function (o) {
    var t = W.totals();
    return '<header class="topbar">' +
      '<a class="sq-btn" href="' + (o.back || 'index.html') + '" aria-label="回首页">' + W.svg('home', 22) + '</a>' +
      '<div class="title">' + (o.buddy ? '<span class="buddy" data-buddy role="img" aria-label="' + W.esc(o.buddyLabel || '') + '">' + W.svg(o.buddy, 40) + '</span>' : '') + '<span>' + W.esc(o.title) + '</span></div>' +
      '<div class="right">' +
      (o.trophies === false ? '' : '<button class="chip" data-switch data-trophy-chip aria-label="' + W.esc(W.acct(data.current).name) + ' 的奖杯，点一下换人" style="border:none;cursor:pointer;padding:5px 12px 5px 5px">' +
        '<span class="av" style="width:28px;height:28px;font-size:13px;background:' + W.acct(data.current).avBg + ';color:' + W.acct(data.current).avFg + '">' + W.acct(data.current).av + '</span>' + W.trophy(18) + '<span data-trophy-n>' + W.fmtNum(t.trophies) + '</span></button>') +
      '<span class="chip" data-chip aria-label="星星">' + W.star(20, '#FFC93C', '#F59E0B', 'animation: twinkle 2.4s ease-in-out infinite') + '<span data-star-n>' + W.fmtNum(t.stars) + '</span></span>' +
      '</div></header>';
  };
  W.refreshChips = function () {
    var t = W.totals();
    document.querySelectorAll('[data-star-n]').forEach(function (el) { el.textContent = W.fmtNum(t.stars); });
    document.querySelectorAll('[data-trophy-n]').forEach(function (el) { el.textContent = W.fmtNum(t.trophies); });
  };

  /* delegate clicks on [data-act] inside root to handlers[name](el, event) */
  W.bind = function (root, handlers) {
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el || !root.contains(el)) return;
      var fn = handlers[el.getAttribute('data-act')];
      if (fn) fn(el, e);
    });
  };
  W.toast = function (text, action, ms) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + W.esc(text) + '</span>' + (action ? '<button type="button">' + W.esc(action.label) + '</button>' : '');
    if (action) el.querySelector('button').onclick = function () { el.remove(); action.fn(); };
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, ms || 2400);
    return el;
  };

  /* ------------------------------------------------------------ effects */
  function center(el) { var b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }
  W.bounce = function (el) {
    if (el && el.animate) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(0.95)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' });
  };
  W.shake = function (el) {
    if (el && el.animate) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-9px) rotate(-3deg)' }, { transform: 'translateX(9px) rotate(3deg)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(0)' }], { duration: 420 });
  };
  W.hop = function () {
    var bd = document.querySelector('[data-buddy]');
    if (bd && bd.animate) bd.animate([{ transform: 'translateY(0) rotate(0deg)' }, { transform: 'translateY(-16px) rotate(-12deg)' }, { transform: 'translateY(0) rotate(8deg)' }, { transform: 'translateY(-6px) rotate(0deg)' }, { transform: 'translateY(0)' }], { duration: 700, easing: 'ease-out' });
  };
  /* n stars (kind 'star') or trophies (kind 'trophy') fly from src to their chip. */
  W.fly = function (src, n, kind) {
    if (!src || n <= 0) return;
    kind = kind || 'star';
    W.hop();
    var p = center(src);
    var target = document.querySelector(kind === 'trophy' ? '[data-trophy-chip]' : '[data-chip]') || document.querySelector('[data-chip]');
    var t = target ? center(target) : { x: window.innerWidth - 40, y: 40 };
    var shown = Math.min(n, 6);
    var pop = document.createElement('div');
    pop.className = 'pop';
    pop.textContent = '+' + n;
    pop.style.left = (p.x - 40) + 'px'; pop.style.top = (p.y - 56) + 'px';
    if (kind === 'trophy') pop.style.color = '#C2410C';
    document.body.appendChild(pop);
    pop.animate([{ transform: 'translateY(10px) scale(0.5)', opacity: 0 }, { transform: 'translateY(-10px) scale(1.3)', opacity: 1, offset: 0.3 }, { transform: 'translateY(-44px) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out', fill: 'both' }).onfinish = function () { pop.remove(); };
    for (var i = 0; i < shown; i++) {
      (function (i) {
        var ox = (i - (shown - 1) / 2) * 24;
        var el = document.createElement('div');
        el.className = 'fly';
        el.innerHTML = kind === 'trophy' ? W.trophy(30) : '<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="' + STAR_PATH + '" fill="#FFC93C" stroke="#F59E0B" stroke-width="1.2" stroke-linejoin="round"></path><circle cx="9.6" cy="10.2" r="1.2" fill="#FFFFFF"></circle></svg>';
        var x0 = p.x + ox - 17, y0 = p.y - 17, dx = t.x - p.x - ox, dy = t.y - p.y;
        el.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px)';
        el.style.opacity = 0;
        document.body.appendChild(el);
        var tr = function (x, y, s, r) { return 'translate(' + (x0 + x) + 'px,' + (y0 + y) + 'px) scale(' + s + ') rotate(' + r + 'deg)'; };
        var a = el.animate([
          { transform: tr(0, 0, 0.2, 0), opacity: 0 },
          { transform: tr(0, -26, 1.6, 60), opacity: 1, offset: 0.25 },
          { transform: tr(dx * 0.3, -80, 1.25, 220), opacity: 1, offset: 0.6 },
          { transform: tr(dx, dy, 0.55, 360), opacity: 1 }
        ], { duration: 1100, delay: i * 150, easing: 'ease-in-out', fill: 'both' });
        a.onfinish = function () {
          el.remove();
          if (target && target.animate) target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
          if (i === shown - 1) W.refreshChips();
        };
      })(i);
    }
  };
  /* big achievements: full-width confetti burst */
  W.confetti = function (src) {
    var Wd = window.innerWidth;
    var y = src ? center(src).y : 150;
    var cols = ['#FF7A59', '#FFC93C', '#3BB89A', '#3E8EDE', '#E5578E', '#7C5CE0'];
    for (var i = 0; i < 36; i++) {
      var round = Math.random() < 0.35;
      var el = document.createElement('div');
      el.className = 'fly';
      var w = round ? 10 : 8 + Math.round(Math.random() * 5), h = round ? 10 : 12 + Math.round(Math.random() * 8);
      el.style.cssText = 'width:' + w + 'px;height:' + h + 'px;border-radius:' + (round ? '50%' : '3px') + ';background:' + cols[i % cols.length] + ';opacity:0';
      document.body.appendChild(el);
      var x0 = Wd / 2 + (Math.random() - 0.5) * 80, dx = (Math.random() - 0.5) * Wd * 0.95, dy = 320 + Math.random() * 420, r = (Math.random() - 0.5) * 1080;
      var at = function (x, yy, rr) { return 'translate(' + (x0 + x) + 'px,' + (y + yy) + 'px) rotate(' + rr + 'deg)'; };
      el.animate([
        { transform: at(0, 0, 0), opacity: 1 },
        { transform: at(dx * 0.55, -130, r / 2), opacity: 1, offset: 0.35 },
        { transform: at(dx, dy, r), opacity: 0 }
      ], { duration: 1900, delay: Math.random() * 160, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).onfinish = (function (el) { return function () { el.remove(); }; })(el);
    }
  };

  /* ------------------------------------------------------------ speech */
  /*
   * Speak right away. Browsers may block speech until the page has been touched
   * once; in that case the sentence is replayed on the first touch or key press.
   */
  var pendingSay = null;
  function unlockSay() {
    if (!pendingSay) return;
    var p = pendingSay;
    pendingSay = null;
    speak(p.text, p.lang);
  }
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlockSay, true); });
  function speak(text, lang) {
    var started = false;
    var u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = lang.indexOf('en') === 0 ? 0.85 : 0.9;
    var voices = speechSynthesis.getVoices().filter(function (v) { return v.lang.replace('_', '-').indexOf(lang.slice(0, 2)) === 0; });
    var exact = voices.filter(function (v) { return v.lang.replace('_', '-') === lang; })[0];
    if (exact || voices[0]) u.voice = exact || voices[0];
    u.onstart = function () { started = true; };
    u.onerror = function (e) { if (!started && e.error === 'not-allowed') pendingSay = { text: text, lang: lang }; };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setTimeout(function () { if (!started && !speechSynthesis.speaking) pendingSay = { text: text, lang: lang }; }, 700);
  }
  W.say = function (text, lang) {
    if (!('speechSynthesis' in window)) return;
    pendingSay = null;
    speak(text, lang || 'zh-CN');
  };

  /* ------------------------------------------------------------ dialogs */
  function overlay(html) {
    var o = document.createElement('div');
    o.className = 'overlay';
    o.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(o);
    var f = o.querySelector('button, input');
    if (f) f.focus();
    return o;
  }
  W.overlay = overlay;

  /* -> Promise<accountId|null> */
  W.pickAccount = function (title) {
    return new Promise(function (resolve) {
      var o = overlay('<div class="big">' + W.esc(title || '谁来玩？') + '</div><div class="accounts">' +
        W.ACCOUNTS.map(function (a) {
          var t = W.totals(a.id);
          return '<button class="acct" data-id="' + a.id + '" aria-pressed="' + (a.id === data.current) + '">' + W.avatar(a.id) +
            '<span class="meta"><span class="name">' + a.name + '</span><span class="score"><span>' + W.trophy(14) + W.fmtNum(t.trophies) + '</span><span>' + W.star(14) + W.fmtNum(t.stars) + '</span></span></span></button>';
        }).join('') + '</div>');
      o.addEventListener('click', function (e) {
        var b = e.target.closest('[data-id]');
        if (b) { W.setCurrent(b.getAttribute('data-id')); o.remove(); resolve(b.getAttribute('data-id')); }
        else if (e.target === o) { o.remove(); resolve(null); }
      });
    });
  };

  /* Parent gate: 4-digit PIN or an arithmetic question. -> Promise<boolean> */
  W.parentGate = function () {
    try { if (+sessionStorage.getItem('ww:parent') > Date.now()) return Promise.resolve(true); } catch (e) { /* ignore */ }
    return new Promise(function (resolve) {
      var mode = 'pin', input = '', q = null;
      var newQ = function () { var a = 6 + Math.floor(Math.random() * 13), b = 3 + Math.floor(Math.random() * 7); q = { text: a + ' × ' + b + ' = ?', ans: String(a * b) }; };
      newQ();
      var o = overlay('');
      var sheet = o.querySelector('.sheet');
      var draw = function () {
        var dots = '';
        if (mode === 'pin') for (var i = 0; i < 4; i++) dots += '<span style="width:20px;height:20px;border-radius:50%;background:' + (i < input.length ? '#3A2E2A' : '#F1E3C8') + '"></span>';
        sheet.innerHTML =
          '<div class="big">家长入口</div>' +
          '<div class="tabs" role="tablist"><button role="tab" data-m="pin" aria-selected="' + (mode === 'pin') + '">输入密码</button><button role="tab" data-m="math" aria-selected="' + (mode === 'math') + '">做道算术题</button></div>' +
          (mode === 'pin'
            ? '<div style="display:flex;justify-content:center;gap:14px;padding:6px 0" aria-label="已输入 ' + input.length + ' 位">' + dots + '</div>'
            : '<div style="text-align:center;font-size:40px;font-weight:900">' + q.text + '</div><div style="text-align:center;font-size:32px;font-weight:800;min-height:44px">' + (input || '&nbsp;') + '</div>') +
          '<div class="keypad">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', 'del'].map(function (k) {
            if (k === 'x') return '<button class="key del" data-k="x" aria-label="取消" style="font-size:18px">取消</button>';
            if (k === 'del') return '<button class="key del" data-k="del" aria-label="删掉">' + W.svg('backspace', 30) + '</button>';
            return '<button class="key" data-k="' + k + '" style="min-height:60px">' + k + '</button>';
          }).join('') + '</div>' +
          (mode === 'math' ? '<button class="btn block" data-k="ok">确定</button>' : '');
      };
      var done = function (ok) {
        o.remove();
        if (ok) { try { sessionStorage.setItem('ww:parent', String(Date.now() + 10 * 60000)); } catch (e) { /* ignore */ } }
        resolve(ok);
      };
      var fail = function () { W.shake(sheet); input = ''; if (mode === 'math') newQ(); setTimeout(draw, 300); };
      draw();
      o.addEventListener('click', function (e) {
        if (e.target === o) return done(false);
        var m = e.target.closest('[data-m]');
        if (m) { mode = m.getAttribute('data-m'); input = ''; return draw(); }
        var b = e.target.closest('[data-k]');
        if (!b) return;
        var k = b.getAttribute('data-k');
        if (k === 'x') return done(false);
        if (k === 'del') { input = input.slice(0, -1); return draw(); }
        if (k === 'ok') return input === q.ans ? done(true) : fail();
        if (input.length >= 4) return;
        input += k;
        draw();
        if (mode === 'pin' && input.length === 4) {
          if (input === String(data.settings.pin || '1234')) done(true); else fail();
        }
      });
    });
  };

  /* the avatar in a game's top bar switches account; the game restarts for that person */
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-switch]')) return;
    var was = data.current;
    W.pickAccount('换谁来玩？').then(function (id) { if (id && id !== was) location.reload(); });
  });

  /* keep chips fresh, pull remote state once per page */
  W.on('change', W.refreshChips);
  W.ready = function (fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn();
    W.pull();     /* emits 'change' when newer data arrived */
    flushActs();
  };
})(window.WW = window.WW || {});
