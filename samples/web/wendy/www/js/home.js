/* 首页: accounts, today's to-dos, five games, recent activity. */
(function (W) {
  'use strict';
  var app = document.getElementById('app');
  var ZOO = [['zBird', '小鸟'], ['zButterfly', '蝴蝶'], ['zBear', '熊'], ['zPanda', '熊猫'], ['zCat', '猫'], ['zFox', '狐狸'], ['zCapybara', '卡皮巴拉'], ['zDeer', '梅花鹿'], ['zGiraffe', '长颈鹿']];
  var zi = 0;
  var feed = null;

  function greeting() {
    var h = new Date().getHours();
    if (h < 6 || h >= 18) return { night: true, text: '晚上好！' };
    if (h >= 11 && h < 13) return { night: false, text: '中午好！' };
    if (h >= 13) return { night: false, text: '下午好！' };
    return { night: false, text: '早上好！' };
  }

  function hero(today, me) {
    var g = greeting(), p = W.dayProgress(today, me), stars = '';
    for (var i = 0; i < p.total; i++) {
      var on = i < p.done;
      stars += W.star(36, on ? '#FFC93C' : '#F4EADB', on ? '#E0A100' : '#E2CFAE', on ? 'animation: popin .5s ease-out both' : '');
    }
    var z = ZOO[zi % ZOO.length];
    return '<section class="hero' + (g.night ? ' night' : '') + '" aria-label="今日进度">' +
      '<div class="row">' +
      (g.night ? W.svg('moon', 72, 'animation: bob 3.2s ease-in-out infinite; flex-shrink: 0; overflow: visible') : W.svg('sun', 72, 'animation: bob 2.6s ease-in-out infinite; flex-shrink: 0')) +
      '<div class="greet">' + W.esc(W.acct(me).name) + '，<br>' + g.text + '</div>' +
      '<div class="zoo" data-zoo><div role="img" aria-label="' + z[1] + '">' + W.svg(z[0], 70, 'overflow: visible') + '</div></div>' +
      '</div>' +
      '<a class="bar" href="checkin.html"><span class="stars">' + stars + '</span><span class="count">' + p.done + '/' + p.total + '</span></a>' +
      '</section>';
  }

  function accounts(me) {
    return '<div class="accounts" role="group" aria-label="切换账号">' + W.ACCOUNTS.map(function (a) {
      var t = W.totals(a.id);
      return '<button class="acct" data-act="acct" data-id="' + a.id + '" aria-pressed="' + (a.id === me) + '">' + W.avatar(a.id) +
        '<span class="meta"><span class="name">' + a.name + '</span><span class="score"><span>' + W.trophy(15) + W.fmtNum(t.trophies) + '</span><span>' + W.star(15) + W.fmtNum(t.stars) + '</span></span></span></button>';
    }).join('') + '</div>';
  }

  function tasks(today, me) {
    var list = W.tasksFor(today);
    var rows = list.map(function (t) {
      var c = W.checkin(today, me, t.id), st = c ? c.state : '';
      var sub = st === 'done' ? '已完成' : (st === 'pending' ? '等爸爸妈妈确认' : '待完成');
      return '<div class="task ' + st + '" data-task="' + t.id + '" data-act="task" data-id="' + t.id + '" style="cursor:pointer">' +
        '<span class="ic" style="background:' + (W.TASK_ICONS[t.icon] || '#FFF1CC') + '">' + W.svg(t.icon, 28) + '</span>' +
        '<span class="body"><span class="name">' + W.esc(t.name) + '</span><span class="sub">' + sub + '</span></span>' +
        '<span class="pill">' + W.star(16) + '+' + t.pts + '</span>' +
        '<button class="check" aria-label="' + (st ? '撤销或查看 ' : '打卡 ') + W.esc(t.name) + '">' + W.svg('check', 28) + '</button></div>';
    }).join('');
    return '<section class="tasks" aria-labelledby="h-tasks"><h2 class="h2" id="h-tasks">今天的任务' + W.squiggle(136, '#FF7A59') + '</h2>' +
      (rows || '<div class="card empty">今天没有任务，去玩游戏吧</div>') + '</section>';
  }

  function week(today, me) {
    var d = W.parseDate(today), mon = W.addDays(today, -((d.getDay() + 6) % 7)), cells = '';
    for (var i = 0; i < 7; i++) {
      var k = W.addDays(mon, i), isToday = k === today, lit = W.dayProgress(k, me).all;
      cells += '<div><span class="l' + (isToday ? ' today' : '') + '">' + (isToday ? '今天' : W.WEEKDAY[(i + 1) % 7]) + '</span>' +
        '<span class="d' + (lit ? ' lit' : '') + (isToday ? ' today' : '') + '">' +
        W.star(24, lit ? '#FFC93C' : '#EDE2CF', '', isToday ? 'animation: twinkle 1.6s ease-in-out infinite' : '') + '</span></div>';
    }
    return '<a class="card" href="checkin.html#calendar" aria-labelledby="h-week"><h3 class="h3" id="h-week">这一周' + W.squiggle(76, '#F59E0B') + '</h3><div class="week">' + cells + '</div></a>';
  }

  function gameSub(key, me, today) {
    var pts = W.dayScore(today, me).games[key] || 0;
    if (pts) return '<span class="gsub" style="color:#9A4A00">今天 ' + W.trophy(14) + ' ' + pts + ' 分</span>';
    return '<span class="gsub" style="color:#6B5A50">去练习</span>';
  }
  function games(me, today) {
    var G = W.GAMES;
    var tile = function (key, delay, badge) {
      var g = G[key];
      return '<a class="tile" href="' + g.page + '" style="background:' + g.bg + ';box-shadow:0 4px 0 ' + g.shadow + '">' +
        '<span class="gi" style="background:' + g.solid + ';animation-delay:' + delay + 's">' + W.svg(g.icon, 34) + '</span>' +
        '<span class="gname">' + g.name + '</span>' + gameSub(key, me, today) + (badge || '') +
        '<span class="peek" aria-hidden="true" style="animation-delay:' + (delay * 0.9) + 's">' + W.svg(g.buddy, 44) + '</span></a>';
    };
    var played = (W.dayScore(today, me).games.kousuan || 0) > 0;
    var due = W.errbookDue(me);
    var l = G.listening;
    return '<section aria-labelledby="h-games" style="display:flex;flex-direction:column;gap:12px"><h2 class="h2" id="h-games">游戏' + W.squiggle(56, '#3E8EDE') + '</h2>' +
      '<div class="games">' +
      tile('kousuan', 0, played ? '<span class="badge ok" aria-label="今天玩过">' + W.svg('check', 18) + '</span>' : '') +
      tile('sudoku', 0.4) +
      tile('errbook', 0.8, due ? '<span class="badge" aria-label="' + due + ' 道要复习">' + due + '</span>' : '') +
      tile('antonyms', 1.2) +
      '<a class="tile wide" href="' + l.page + '" style="background:' + l.bg + ';box-shadow:0 4px 0 ' + l.shadow + '">' +
      '<span class="gi" style="background:' + l.solid + ';animation-delay:1.6s;flex-shrink:0">' + W.svg(l.icon, 34) + '</span>' +
      '<span style="flex:1;display:flex;flex-direction:column;gap:4px"><span class="gname">' + l.name + '</span>' + gameSub('listening', me, today) + '</span>' +
      '<span class="peek" aria-hidden="true">' + W.svg(l.buddy, 44) + '</span><span style="color:#A3245A">' + W.svg('chevronRight', 28) + '</span></a>' +
      '</div></section>';
  }

  function feedHtml() {
    var items = feed === null ? '<div class="empty">加载中…</div>' : (feed.length ? feed.map(function (f) {
      return '<div class="it">' + W.avatar(f.acct, true) +
        '<div class="txt"><div class="t">' + W.esc(f.text) + '</div><div class="w">' + W.fmtWhen(f.ts) + '</div></div>' +
        (f.stars > 0 ? '<span class="pill">' + W.star(14) + '+' + f.stars + '</span>' : (f.trophies > 0 ? '<span class="pill trophy">' + W.trophy(14) + '+' + f.trophies + '</span>' : '')) + '</div>';
    }).join('') : '<div class="empty">还没有动态，玩一局游戏吧</div>');
    return '<section class="card" aria-labelledby="h-feed" style="padding-bottom:8px;gap:0"><h3 class="h3" id="h-feed" style="padding-bottom:6px">最近动态' + W.squiggle(100, '#7C5CE0') + '</h3><div class="feed" data-feed>' + items + '</div></section>';
  }

  function render() {
    var today = W.today(), me = W.current(), d = new Date();
    var t = W.totals();
    app.innerHTML =
      '<header class="topbar"><span class="display" style="font-size:21px">' + (d.getMonth() + 1) + '月' + d.getDate() + '日 周' + W.WEEKDAY[d.getDay()] + '</span>' +
      '<div class="right"><span class="chip" data-chip aria-label="星星">' + W.star(20, '#FFC93C', '#F59E0B', 'animation: twinkle 2.4s ease-in-out infinite') + '<span data-star-n>' + W.fmtNum(t.stars) + '</span></span>' +
      '<a class="sq-btn" href="checkin.html#calendar" aria-label="日历">' + W.svg('calendar', 22) + '</a>' +
      '<button class="sq-btn" data-act="parent" aria-label="家长入口" style="color:#8A7468">' + W.svg('lock', 20) + '</button></div></header>' +
      '<div class="col">' + hero(today, me) + accounts(me) + tasks(today, me) + week(today, me) + '</div>' +
      '<div class="col">' + games(me, today) + feedHtml() +
      '<a class="btn block" href="checkin.html" style="background:#FFC93C;color:#3A2E2A;box-shadow:0 4px 0 #E8AE1C">' + W.svg('calendar', 24) + '完整打卡页</a></div>';
  }

  function loadFeed() {
    W.activities({ limit: 10 }).then(function (list) {
      feed = list;
      var box = app.querySelector('[data-feed]');
      if (box) box.parentNode.outerHTML = feedHtml();
    });
  }

  W.bind(app, {
    task: function (el) { W.tapTask(el.getAttribute('data-id'), render); },
    acct: function (el) {
      W.setCurrent(el.getAttribute('data-id'));
      render();
      W.bounce(app.querySelector('.acct[aria-pressed="true"]'));
    },
    parent: function () {
      W.parentGate().then(function (ok) { if (ok) location.href = 'checkin.html#parent'; });
    }
  });

  W.ready(function () {
    render();
    loadFeed();
    setInterval(function () {
      zi++;
      var z = ZOO[zi % ZOO.length], box = app.querySelector('[data-zoo]');
      if (box) box.innerHTML = '<div role="img" aria-label="' + z[1] + '">' + W.svg(z[0], 70, 'overflow: visible') + '</div>';
    }, 3600);
  });
  W.on('change', function () { render(); });
  W.on('activity', loadFeed);
})(window.WW);
