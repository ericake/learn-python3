/* 打卡页: 今天 / 日历 / 家长 */
(function (W) {
  'use strict';
  var app = document.getElementById('app');
  var UNDO_MS = 5000;
  var S = {
    tab: 'today', sub: 'overview', parentOk: false,
    month: W.today().slice(0, 7), sel: W.today(), dayActs: null,
    recent: {},            // taskId -> timestamp of the check-in (for the 5 s undo)
    edit: null, ledgerAcct: 'all'
  };

  function readHash() {
    var h = location.hash.replace('#', '');
    if (h === 'calendar') S.tab = 'calendar';
    else if (h === 'parent') S.tab = 'parent';
    else { S.tab = 'today'; S.focus = h || null; }
  }

  /* ------------------------------------------------------------ 今天 */
  function cheer(p) {
    if (p.total && p.all) return '全部完成！今天你是最棒的！';
    var left = p.total - p.done;
    if (new Date().getHours() >= 17) return '天快黑啦，还差 ' + left + ' 个，加油！';
    if (p.done * 2 >= p.total && p.done > 0) return '已经过半啦，继续冲！';
    if (p.done > 0) return '开了个好头，接着来！';
    return '新的一天，从第一个任务开始吧！';
  }
  function todayTab() {
    var today = W.today(), me = W.current(), p = W.dayProgress(today, me);
    var pct = p.total ? Math.round(p.done / p.total * 100) : 0;
    var rows = W.tasksFor(today).map(function (t) {
      var c = W.checkin(today, me, t.id), st = c ? c.state : '';
      var label = st === 'done' ? '已完成' : (st === 'pending' ? '等确认' : '打卡');
      var sub = st === 'done' ? (c.confirmed ? '爸爸妈妈确认过啦' : '完成啦') : (st === 'pending' ? '等爸爸妈妈确认' : (t.confirm ? '完成后需要爸爸妈妈确认' : '待完成'));
      return '<div class="task ' + st + '" id="task-' + t.id + '" data-task="' + t.id + '">' +
        '<span class="ic" style="background:' + (W.TASK_ICONS[t.icon] || '#FFF1CC') + '">' + W.svg(t.icon, 28) + '</span>' +
        '<span class="body"><span class="name">' + W.esc(t.name) + '</span><span class="sub">' + sub + '</span></span>' +
        '<span class="pill">' + W.star(16) + '+' + t.pts + '</span>' +
        (t.link && !st ? '<a class="sq-btn" href="' + t.link + '" aria-label="去做 ' + W.esc(t.name) + '" style="background:#FFF1CC">' + W.svg('chevronRight', 20) + '</a>' : '') +
        '<button class="go" data-act="task" data-id="' + t.id + '" aria-label="' + label + ' ' + W.esc(t.name) + '">' + label + '</button></div>';
    }).join('');
    return '<section class="hero" style="gap:12px" aria-label="今日进度">' +
      '<div class="row"><span class="buddy" data-buddy role="img" aria-label="长颈鹿" style="width:72px;height:72px">' + W.svg('giraffe', 58) + '</span>' +
      '<div style="flex:1;min-width:0"><div style="display:flex;align-items:baseline;gap:8px"><span class="display" style="font-size:44px;line-height:1">' + p.done + '/' + p.total + '</span><span style="font-size:18px;font-weight:800;color:#5C4320">今日完成</span></div>' +
      '<div class="cheer" style="margin-top:6px">' + cheer(p) + '</div></div></div>' +
      '<div style="height:16px;border-radius:999px;background:#FFF3C4;overflow:hidden" role="progressbar" aria-valuemin="0" aria-valuemax="' + p.total + '" aria-valuenow="' + p.done + '"><div style="height:100%;width:' + pct + '%;background:#3BB89A;border-radius:999px;transition:width .4s"></div></div>' +
      (p.pending ? '<div style="font-size:15px;font-weight:800;color:#5C4320">还有 ' + p.pending + ' 个等爸爸妈妈确认</div>' : '') +
      '</section>' +
      '<section class="tasks" aria-label="今天的任务">' + (rows || '<div class="card empty">今天没有任务</div>') + '</section>';
  }
  function onTask(el) {
    var id = el.getAttribute('data-id'), today = W.today(), me = W.current();
    var c = W.checkin(today, me, id), t = W.taskById(id);
    var recent = S.recent[id] && Date.now() - S.recent[id] < UNDO_MS;
    if (c && recent) {               // second tap within 5 s: undo
      W.undoTask(today, me, id);
      delete S.recent[id];
      render();
      W.toast('已撤销「' + t.name + '」');
      return;
    }
    if (c) { W.shake(el); W.toast(c.state === 'pending' ? '等爸爸妈妈确认哦' : '已经完成啦'); return; }
    var before = W.dayProgress(today, me);
    var res = W.doTask(today, me, id);
    S.recent[id] = Date.now();
    render();
    var row = app.querySelector('[data-task="' + id + '"]'), btn = row && row.querySelector('.go');
    W.bounce(row);
    if (res === 'done') W.fly(btn, t.pts, 'star');
    W.toast(res === 'done' ? '打卡成功！5 秒内再点一下可撤销' : '已提交，等爸爸妈妈确认', {
      label: '撤销', fn: function () { W.undoTask(today, me, id); delete S.recent[id]; render(); }
    }, UNDO_MS);
    var after = W.dayProgress(today, me);
    if (after.all && !before.all) setTimeout(function () { W.confetti(row); }, 450);
  }

  /* ------------------------------------------------------------ 日历 */
  var KING = { wendy: ['👑', 'Wendy 得分王'], eric: ['👨', '爸爸得分王'], tie: ['🏆', '并列'], zero: ['🙁', '两人都是 0 分'] };
  function calendarTab() {
    var me = W.current(), today = W.today();
    var y = +S.month.slice(0, 4), m = +S.month.slice(5, 7);
    var first = new Date(y, m - 1, 1), daysIn = new Date(y, m, 0).getDate();
    var lead = (first.getDay() + 6) % 7, cells = '', monthDone = 0;
    for (var i = 0; i < lead; i++) cells += '<span aria-hidden="true"></span>';
    for (var n = 1; n <= daysIn; n++) {
      var k = S.month + '-' + (n < 10 ? '0' : '') + n;
      var future = k > today, all = !future && W.dayProgress(k, me).all, king = W.dayKing(k);
      if (all) monthDone++;
      var ring = k === today ? '#FF7A59' : (k === S.sel ? '#3A2E2A' : (all ? '#FFE08A' : 'transparent'));
      var bg = all ? '#FFF1CC' : (future ? '#FFFFFF' : '#FBF5EA');
      var mark = king ? '<span style="font-size:17px;line-height:1">' + KING[king][0] + '</span>' :
        W.star(18, future ? '#F7F1E6' : '#EDE2CF', '', k === today ? 'animation: twinkle 1.4s ease-in-out infinite' : '');
      cells += '<button data-act="day" data-k="' + k + '"' + (future ? ' disabled' : '') + ' aria-label="' + m + '月' + n + '日' + (king ? ' ' + KING[king][1] : '') + (all ? ' 全部完成' : '') + '" aria-pressed="' + (k === S.sel) + '" ' +
        'style="height:50px;border-radius:14px;border:2px solid ' + ring + ';background:' + bg + ';cursor:' + (future ? 'default' : 'pointer') + ';padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;opacity:1">' +
        '<span style="font-size:13px;font-weight:700;color:' + (future ? '#A8968A' : '#3A2E2A') + ';line-height:1">' + n + '</span>' + mark + '</button>';
    }
    var streak = W.streak(me);
    var legend = ['wendy', 'eric', 'tie', 'zero'].map(function (k) { return '<span>' + KING[k][0] + ' ' + KING[k][1].replace('两人都是 0 分', '都是 0') + '</span>'; }).join('');
    return '<div style="background:#FFC93C;border-radius:24px;padding:16px 20px;display:flex;flex-direction:column;gap:6px;box-shadow:0 4px 0 #E8AE1C">' +
      '<div style="display:flex;align-items:center;justify-content:space-between"><div style="display:flex;align-items:baseline;gap:8px"><span style="font-size:17px;font-weight:800;color:#5C4320">本月</span><span class="display" style="font-size:40px;line-height:1">' + monthDone + ' 天</span></div>' +
      '<div style="display:flex;gap:2px">' + [0, .3, .6].map(function (d) { return W.star(30, '#FFF3C4', '', 'animation: twinkle 1.8s ease-in-out ' + d + 's infinite'); }).join('') + '</div></div>' +
      '<div style="font-size:17px;font-weight:800;color:#5C4320">🔥 已连续 ' + streak + ' 天全部完成</div></div>' +
      '<section class="card" style="padding:14px 12px 16px;gap:10px" aria-label="月历">' +
      '<div style="display:flex;align-items:center;justify-content:space-between">' +
      '<button class="sq-btn" data-act="month" data-d="-1" aria-label="上个月" style="background:#FBF5EA;box-shadow:none">' + W.svg('chevronLeft', 20) + '</button>' +
      '<div style="font-size:20px;font-weight:800">' + (y !== new Date().getFullYear() ? y + ' 年 ' : '') + m + ' 月</div>' +
      '<button class="sq-btn" data-act="month" data-d="1" aria-label="下个月" style="background:#FBF5EA;box-shadow:none"' + (S.month >= today.slice(0, 7) ? ' disabled' : '') + '>' + W.svg('chevronRight', 20) + '</button></div>' +
      '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center;font-size:14px;font-weight:700;color:#6B5A50"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px">' + cells + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;font-size:13px;font-weight:700;color:#6B5A50">' + legend + '</div>' +
      '</section>' + dayPanel();
  }
  function dayPanel() {
    var k = S.sel, me = W.current();
    var list = W.tasksFor(k), p = W.dayProgress(k, me);
    var rows = list.map(function (t) {
      var c = W.checkin(k, me, t.id), st = c ? c.state : '';
      return '<div style="display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:14px;background:' + (st === 'done' ? '#F0FBF6' : (st === 'pending' ? '#FFF4E6' : '#FBF5EA')) + '">' +
        '<span style="width:28px;height:28px;border-radius:50%;background:' + (st === 'done' ? '#3BB89A' : (st === 'pending' ? '#FF9F43' : '#E2CFAE')) + ';color:#FFFFFF;display:flex;align-items:center;justify-content:center;flex-shrink:0">' + W.svg('check', 16) + '</span>' +
        '<span style="flex:1;font-size:17px;font-weight:700">' + W.esc(t.name) + '</span>' +
        '<span style="font-size:13px;font-weight:700;color:#6B5A50">' + (st === 'done' ? new Date(c.ts).toTimeString().slice(0, 5) : (st === 'pending' ? '待确认' : '没做')) + '</span></div>';
    }).join('');
    var a = W.dayScore(k, 'wendy'), b = W.dayScore(k, 'eric'), king = W.dayKing(k);
    var side = function (id, s) {
      var win = king === id || king === 'tie';
      return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px;border-radius:18px;background:' + (win && s.score ? '#FFF1CC' : '#FBF5EA') + '">' + W.avatar(id) +
        '<span class="num" style="font-size:30px;font-weight:900;line-height:1">' + s.score + '</span>' +
        '<span style="font-size:12px;font-weight:700;color:#6B5A50;display:inline-flex;gap:6px"><span>' + W.trophy(12) + s.trophies + '</span><span>' + W.star(12) + s.stars + '</span></span></div>';
    };
    var acts = S.dayActs === null ? '<div class="empty">加载中…</div>' : (S.dayActs.length ? S.dayActs.map(function (f) {
      return '<div class="it">' + W.avatar(f.acct, true) + '<div class="txt"><div class="t">' + W.esc(f.text) + '</div><div class="w">' + new Date(f.ts).toTimeString().slice(0, 5) + '</div></div>' +
        (f.stars > 0 ? '<span class="pill">' + W.star(14) + '+' + f.stars + '</span>' : (f.trophies > 0 ? '<span class="pill trophy">' + W.trophy(14) + '+' + f.trophies + '</span>' : '')) + '</div>';
    }).join('') : '<div class="empty">这天没有游戏动态</div>');
    return '<section class="card" data-panel aria-live="polite">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline"><div class="display" style="font-size:22px">' + (k === W.today() ? '今天' : W.fmtDay(k)) + '</div>' +
      '<div style="font-size:17px;font-weight:800">' + p.done + '/' + p.total + '</div></div>' + (rows || '<div class="empty">这天没有任务</div>') +
      '<div style="font-weight:800;font-size:16px;margin-top:4px">' + (king ? KING[king][0] + ' ' + KING[king][1] : '比分') + '</div>' +
      '<div style="display:flex;align-items:center;gap:8px">' + side('wendy', a) + '<span class="display" style="font-size:22px;color:#6B5A50">VS</span>' + side('eric', b) + '</div>' +
      '<div style="font-weight:800;font-size:16px;margin-top:4px">当天动态</div><div class="feed">' + acts + '</div></section>';
  }
  function loadDay() {
    S.dayActs = null;
    var k = S.sel;
    W.activities({ date: k, limit: 50 }).then(function (list) {
      if (k !== S.sel || S.tab !== 'calendar') return;
      S.dayActs = list;
      var p = app.querySelector('[data-panel]');
      if (p) p.outerHTML = dayPanel();
    });
  }

  /* ------------------------------------------------------------ 家长 */
  function parentTab() {
    if (!S.parentOk) {
      return '<section class="card" style="align-items:center;text-align:center;padding:28px 18px">' + W.svg('lock', 48) +
        '<div class="display" style="font-size:26px">家长区域</div><div class="muted">需要输入 4 位密码或做一道算术题</div>' +
        '<button class="btn" data-act="gate">进入家长区域</button></section>';
    }
    var subs = [['overview', '今日概览'], ['tasks', '任务管理'], ['ledger', '积分流水'], ['settings', '设置']];
    var body = { overview: overview, tasks: taskAdmin, ledger: ledger, settings: settings }[S.sub]();
    return '<div class="tabs" role="tablist" style="background:#FFFFFF;box-shadow:0 3px 0 #F1E3C8">' + subs.map(function (s) {
      return '<button role="tab" data-act="sub" data-s="' + s[0] + '" aria-selected="' + (S.sub === s[0]) + '" style="font-size:15px">' + s[1] + '</button>';
    }).join('') + '</div>' + body;
  }
  function overview() {
    var today = W.today(), pendings = [];
    var cards = W.ACCOUNTS.map(function (a) {
      var p = W.dayProgress(today, a.id), net = { stars: 0, trophies: 0 };
      W.data().ledger.forEach(function (l) { if (l.date === today && l.acct === a.id) { net.stars += l.stars; net.trophies += l.trophies; } });
      W.tasksFor(today).forEach(function (t) { var c = W.checkin(today, a.id, t.id); if (c && c.state === 'pending') pendings.push({ acct: a.id, t: t }); });
      return '<section class="card"><div class="row">' + W.avatar(a.id) + '<span style="font-size:20px;font-weight:800">' + a.name + '</span></div>' +
        '<div class="stats">' +
        '<div class="stat"><b>' + p.done + '/' + p.total + '</b><span>完成数</span></div>' +
        '<div class="stat"><b>' + p.pending + '</b><span>待确认</span></div>' +
        '<div class="stat"><b>' + W.star(22) + (net.stars >= 0 ? '+' : '') + net.stars + '</b><span>今日星星净增</span></div>' +
        '<div class="stat"><b>' + W.trophy(22) + (net.trophies >= 0 ? '+' : '') + net.trophies + '</b><span>今日奖杯净增</span></div>' +
        '</div></section>';
    }).join('');
    var pend = pendings.length ? pendings.map(function (x) {
      return '<div class="list-row">' + W.avatar(x.acct, true) + '<span class="grow" style="font-weight:800">' + W.esc(x.t.name) + ' <span class="pill">' + W.star(14) + '+' + x.t.pts + '</span></span>' +
        '<button class="btn small" data-act="confirm" data-a="' + x.acct + '" data-id="' + x.t.id + '" style="background:#3BB89A">确认</button>' +
        '<button class="btn small soft" data-act="reject" data-a="' + x.acct + '" data-id="' + x.t.id + '">退回</button></div>';
    }).join('') : '<div class="empty">没有要确认的任务</div>';
    return '<section class="card"><h3 class="h3">等你确认' + W.squiggle(76, '#FF9F43') + '</h3>' + pend + '</section>' + cards;
  }
  function taskAdmin() {
    var e = S.edit || { id: '', name: '', pts: 1, icon: 'tBook', confirm: false, from: W.today(), to: '', link: '' };
    var icons = Object.keys(W.TASK_ICONS);
    var iconNames = { tBook: '书本', tPicture: '绘本', tMath: '算术', tTextbook: '课本', tRun: '运动' };
    var list = W.data().tasks.map(function (t) {
      var active = (!t.from || t.from <= W.today()) && (!t.to || t.to >= W.today());
      return '<div class="list-row"><span class="ic" style="width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:' + W.TASK_ICONS[t.icon] + '">' + W.svg(t.icon, 22) + '</span>' +
        '<span class="grow"><span style="font-weight:800;font-size:17px">' + W.esc(t.name) + '</span> <span class="pill">' + W.star(13) + '+' + t.pts + '</span>' +
        '<br><span class="muted" style="font-size:13px">' + (t.from || '一直') + ' 起' + (t.to ? ' · 到 ' + t.to : '') + (t.confirm ? ' · 需确认' : '') + (active ? '' : ' · 未生效') + '</span></span>' +
        '<button class="btn small soft" data-act="editTask" data-id="' + t.id + '">改</button>' +
        '<button class="btn small soft" data-act="delTask" data-id="' + t.id + '" style="color:#C2410C">删</button></div>';
    }).join('');
    return '<section class="card"><h3 class="h3">任务列表' + W.squiggle(76, '#FF7A59') + '</h3>' + (list || '<div class="empty">还没有任务</div>') + '</section>' +
      '<form class="card" data-form="task"><h3 class="h3">' + (e.id ? '修改任务' : '新增任务') + '</h3>' +
      '<label class="field">名称<input name="name" required maxlength="20" value="' + W.esc(e.name) + '"></label>' +
      '<div class="row"><label class="field" style="flex:1">星星<input name="pts" type="number" min="1" max="20" required value="' + e.pts + '"></label>' +
      '<label class="field" style="flex:1">图标<select name="icon">' + icons.map(function (i) { return '<option value="' + i + '"' + (i === e.icon ? ' selected' : '') + '>' + iconNames[i] + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="row"><label class="field" style="flex:1">生效日期<input name="from" type="date" required value="' + W.esc(e.from) + '"></label>' +
      '<label class="field" style="flex:1">结束日期（可空）<input name="to" type="date" value="' + W.esc(e.to || '') + '"></label></div>' +
      '<label class="field" style="flex-direction:row;align-items:center;gap:10px"><input name="confirm" type="checkbox" style="width:24px;height:24px"' + (e.confirm ? ' checked' : '') + '>需要家长确认</label>' +
      '<div class="row"><button class="btn" type="submit">' + (e.id ? '保存' : '添加') + '</button>' + (e.id ? '<button class="btn soft" type="button" data-act="cancelEdit">取消</button>' : '') + '</div></form>';
  }
  function ledger() {
    var rows = W.data().ledger.filter(function (l) { return S.ledgerAcct === 'all' || l.acct === S.ledgerAcct; }).slice(0, 200).map(function (l) {
      var amt = (l.stars ? '<span class="pill">' + W.star(13) + (l.stars > 0 ? '+' : '') + l.stars + '</span>' : '') + (l.trophies ? ' <span class="pill trophy">' + W.trophy(13) + (l.trophies > 0 ? '+' : '') + l.trophies + '</span>' : '');
      var d = new Date(l.ts);
      return '<div class="list-row">' + W.avatar(l.acct, true) + '<span class="grow"><span style="font-weight:700">' + W.esc(l.reason || l.game) + '</span><br><span class="muted" style="font-size:13px">' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + d.toTimeString().slice(0, 5) + '</span></span>' + amt + '</div>';
    }).join('');
    var filt = [['all', '全部']].concat(W.ACCOUNTS.map(function (a) { return [a.id, a.name]; }));
    return '<div class="tabs" role="tablist">' + filt.map(function (f) { return '<button role="tab" data-act="ledgerAcct" data-a="' + f[0] + '" aria-selected="' + (S.ledgerAcct === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<section class="card">' + (rows || '<div class="empty">还没有积分记录</div>') + '</section>';
  }
  function settings() {
    var s = W.data().settings;
    return '<form class="card" data-form="pin"><h3 class="h3">家长密码</h3>' +
      '<label class="field">新的 4 位密码<input name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required placeholder="····"></label>' +
      '<button class="btn" type="submit">保存密码</button></form>' +
      '<form class="card" data-form="sync"><h3 class="h3">云同步</h3>' +
      '<div class="muted" style="font-size:14px">两台设备填同一个家庭码，就能同步分数、任务和错题本。动态流无论是否填写都会上报到服务器。</div>' +
      '<label class="field">家庭码<input name="family" maxlength="32" pattern="[A-Za-z0-9_-]{0,32}" value="' + W.esc(s.family || '') + '" placeholder="例如 wendy-home"></label>' +
      '<div class="row"><button class="btn" type="submit">保存并同步</button><button class="btn soft" type="button" data-act="pull">从云端拉取</button></div></form>' +
      '<section class="card"><h3 class="h3">数据</h3><div class="muted" style="font-size:14px">清空本机的分数、打卡、错题本和任务设置（不可恢复）。</div>' +
      '<button class="btn soft" data-act="reset" style="color:#C2410C">清空所有数据</button></section>';
  }

  /* ------------------------------------------------------------ shell */
  function render() {
    var tabs = [['today', '今天'], ['calendar', '日历'], ['parent', '家长']];
    var body = { today: todayTab, calendar: calendarTab, parent: parentTab }[S.tab]();
    app.innerHTML = W.topbar({ title: '打卡', buddy: S.tab === 'calendar' ? 'giraffe' : null, buddyLabel: '长颈鹿' }) +
      '<div class="accounts" role="group" aria-label="切换账号">' + W.ACCOUNTS.map(function (a) {
        return '<button class="acct" style="height:52px" data-act="acct" data-id="' + a.id + '" aria-pressed="' + (a.id === W.current()) + '">' + W.avatar(a.id, true) + '<span class="name" style="font-size:17px;font-weight:800">' + a.name + '</span></button>';
      }).join('') + '</div>' +
      '<div class="tabs" role="tablist" aria-label="打卡页">' + tabs.map(function (t) {
        return '<button role="tab" data-act="tab" data-t="' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '">' + t[1] + '</button>';
      }).join('') + '</div>' + body;
  }

  W.bind(app, {
    tab: function (el) {
      S.tab = el.getAttribute('data-t');
      history.replaceState(null, '', S.tab === 'today' ? location.pathname : '#' + S.tab);
      render();
      if (S.tab === 'calendar') loadDay();
    },
    acct: function (el) { W.setCurrent(el.getAttribute('data-id')); },
    task: onTask,
    day: function (el) {
      S.sel = el.getAttribute('data-k');
      render(); loadDay();
      W.bounce(app.querySelector('[data-k="' + S.sel + '"]'));
      W.bounce(app.querySelector('[data-panel]'));
    },
    month: function (el) {
      var y = +S.month.slice(0, 4), m = +S.month.slice(5, 7) + (+el.getAttribute('data-d'));
      if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
      S.month = y + '-' + (m < 10 ? '0' : '') + m;
      render();
    },
    gate: function () { W.parentGate().then(function (ok) { S.parentOk = ok; render(); }); },
    sub: function (el) { S.sub = el.getAttribute('data-s'); S.edit = null; render(); },
    confirm: function (el) {
      var acct = el.getAttribute('data-a'), id = el.getAttribute('data-id'), t = W.taskById(id);
      W.confirmTask(W.today(), acct, id, true);
      W.toast('已确认「' + t.name + '」，+' + t.pts + ' 星');
    },
    reject: function (el) { W.confirmTask(W.today(), el.getAttribute('data-a'), el.getAttribute('data-id'), false); W.toast('已退回'); },
    editTask: function (el) { S.edit = JSON.parse(JSON.stringify(W.taskById(el.getAttribute('data-id')))); render(); var f = app.querySelector('[data-form="task"]'); if (f) f.scrollIntoView({ behavior: 'smooth' }); },
    cancelEdit: function () { S.edit = null; render(); },
    delTask: function (el) {
      var t = W.taskById(el.getAttribute('data-id'));
      if (!t || !confirm('删除任务「' + t.name + '」？过去的打卡记录会保留。')) return;
      var y = W.addDays(W.today(), -1), list = W.data().tasks;
      if (t.from && t.from <= y) t.to = y;          // keep history: just end it yesterday
      else list.splice(list.indexOf(t), 1);
      W.save();
    },
    ledgerAcct: function (el) { S.ledgerAcct = el.getAttribute('data-a'); render(); },
    pull: function () { W.pull().then(function (ok) { W.toast(ok ? '已从云端更新' : '云端没有更新的数据'); }); },
    reset: function () { if (confirm('确定清空所有数据？')) { W.resetAll(); W.toast('已清空'); } }
  });

  app.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, kind = f.getAttribute('data-form'), fd = new FormData(f), d = W.data();
    if (kind === 'task') {
      var t = {
        id: S.edit && S.edit.id ? S.edit.id : 't' + W.uid(),
        name: String(fd.get('name')).trim(), pts: Math.max(1, Math.min(20, +fd.get('pts') || 1)),
        icon: fd.get('icon'), confirm: !!fd.get('confirm'), from: fd.get('from'), to: fd.get('to') || '',
        link: S.edit ? S.edit.link || '' : ''
      };
      if (!t.name) return;
      var old = W.taskById(t.id);
      if (old) Object.assign(old, t); else d.tasks.push(t);
      S.edit = null;
      W.save();
      W.toast('任务已保存');
    } else if (kind === 'pin') {
      var pin = String(fd.get('pin'));
      if (!/^\d{4}$/.test(pin)) return W.toast('密码要 4 位数字');
      d.settings.pin = pin; W.save(); W.toast('密码已更新');
    } else if (kind === 'sync') {
      d.settings.family = String(fd.get('family') || '').trim();
      W.save();
      W.pull().then(function () { return W.push(); }).then(function (ok) { W.toast(d.settings.family ? (ok ? '已同步' : '同步失败，稍后会重试') : '已关闭云同步'); });
    }
  });

  W.on('change', render);
  window.addEventListener('hashchange', function () { readHash(); render(); if (S.tab === 'calendar') loadDay(); });

  W.ready(function () {
    readHash();
    render();
    if (S.tab === 'calendar') loadDay();
    if (S.tab === 'parent') app.querySelector('[data-act="gate"]').click();
    if (S.focus) {
      var row = document.getElementById('task-' + S.focus);
      if (row) { row.scrollIntoView({ block: 'center' }); W.bounce(row); }
    }
  });
})(window.WW);
