/*
 * 反义词: tap two English words that mean the opposite.
 *  - each pair matched: +1 star
 *  - a wrong match drops both word pairs one level on the review ladder
 *  - four pairs per level; finishing shows 第 N 关完成 → 下一关 / 再来一次
 */
(function (W) {
  'use strict';
  var app = document.getElementById('app');
  var PER_LEVEL = 4;
  var L = null;    // { pairs: [pairId], cards: [{word, pair}], sel, matched: [pairId], missed: {} }

  function st(acct) { return W.gameState('antonyms', acct, function () { return { level: 1, pairs: {} }; }); }
  function pair(id) { return W.ANTONYMS.filter(function (p) { return p.id === id; })[0]; }

  function choosePairs() {
    var s = st(), t = W.today(), seen = [], fresh = [];
    W.ANTONYMS.forEach(function (p) { if (s.pairs[p.id]) seen.push(p.id); else fresh.push(p.id); });
    var due = seen.filter(function (id) { return s.pairs[id].due <= t; }).sort(function (a, b) { return s.pairs[a].lvl - s.pairs[b].lvl; });
    var pick = due.slice(0, fresh.length ? 2 : PER_LEVEL);
    fresh.forEach(function (id) { if (pick.length < PER_LEVEL) pick.push(id); });
    if (pick.length < PER_LEVEL) {
      seen.filter(function (id) { return pick.indexOf(id) < 0; })
        .sort(function (a, b) { return s.pairs[a].due < s.pairs[b].due ? -1 : (s.pairs[a].due > s.pairs[b].due ? 1 : s.pairs[a].lvl - s.pairs[b].lvl); })
        .forEach(function (id) { if (pick.length < PER_LEVEL) pick.push(id); });
    }
    return pick;
  }
  function startLevel(pairs) {
    pairs = pairs || choosePairs();
    var left = [], right = [];
    W.shuffle(pairs).forEach(function (id) { var p = pair(id); left.push({ word: p.a, pair: id }); right.push({ word: p.b, pair: id }); });
    right = W.shuffle(right);
    var cards = [];
    for (var i = 0; i < left.length; i++) cards.push(left[i], right[i]);   // two columns
    L = { pairs: pairs, cards: cards, sel: null, matched: [], missed: {} };
    render();
  }

  function render() {
    var s = st(), slots = '';
    for (var i = 0; i < PER_LEVEL; i++) {
      var on = i < L.matched.length;
      slots += W.star(34, on ? '#FFC93C' : '#F4EADB', on ? '#E0A100' : '#E2CFAE', on ? 'animation: popin .5s ease-out both' : '');
    }
    var cards = L.cards.map(function (c, i) {
      var done = L.matched.indexOf(c.pair) >= 0, sel = L.sel === i;
      return '<button data-act="card" data-i="' + i + '"' + (done ? ' aria-disabled="true"' : '') + ' aria-pressed="' + sel + '" style="position:relative;height:112px;border-radius:24px;border:3px solid ' + (done ? '#3BB89A' : (sel ? '#2FA585' : '#F1E3C8')) + ';background:' + (done ? '#F0FBF6' : (sel ? '#DDF5EC' : '#FFFFFF')) + ';box-shadow:0 5px 0 ' + (done ? '#BDE8D8' : (sel ? '#A8E0CB' : '#EADBC0')) + ';cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:' + (done ? 0.7 : 1) + '">' +
        '<span style="font-size:' + (c.word.length > 6 ? 30 : 36) + 'px;font-weight:800;font-family:Nunito,system-ui,sans-serif">' + W.esc(c.word) + '</span>' +
        (done ? '<span style="position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;background:#3BB89A;color:#FFFFFF;display:flex;align-items:center;justify-content:center;animation:popin .45s ease-out both">' + W.svg('check', 16) + '</span>' : '') + '</button>';
    }).join('');
    app.innerHTML = W.topbar({ title: '反义词', buddy: 'capybara', buddyLabel: '卡皮巴拉' }) +
      '<div style="display:flex;align-items:center;justify-content:space-between;background:#FFFFFF;border-radius:22px;padding:10px 12px 10px 16px;box-shadow:0 3px 0 #F1E3C8">' +
      '<div style="display:flex;flex-direction:column;gap:4px"><span style="font-weight:800;font-size:15px;color:#0F7A5C">第 ' + s.level + ' 关</span><div style="display:flex;gap:8px" aria-label="已配对 ' + L.matched.length + '/' + PER_LEVEL + '">' + slots + '</div></div>' +
      '<button data-act="help" aria-label="听说明" style="width:48px;height:48px;border:none;border-radius:50%;background:#2FA585;color:#FFFFFF;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0">' + W.svg('speaker', 24) + '</button></div>' +
      '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">' + cards + '</div>' +
      '<div class="muted" style="text-align:center;font-size:14px">点两个意思相反的词，配对成功 ' + W.star(14) + '+1</div>';
  }
  function cardEl(i) { return app.querySelector('[data-act="card"][data-i="' + i + '"]'); }

  function tap(el) {
    var i = +el.getAttribute('data-i'), c = L.cards[i];
    if (L.matched.indexOf(c.pair) >= 0) return;
    W.say(c.word, 'en-US');
    if (L.sel === null) { L.sel = i; render(); return W.bounce(cardEl(i)); }
    if (L.sel === i) { L.sel = null; return render(); }
    var j = L.sel, other = L.cards[j], s = st();
    L.sel = null;
    if (other.pair === c.pair) {
      L.matched.push(c.pair);
      var card = s.pairs[c.pair] || { lvl: 0, due: W.today(), wrong: 0 };
      if (L.missed[c.pair]) { card.lvl = 0; card.due = W.addDays(W.today(), 1); } else W.srsNext(card, true);
      s.pairs[c.pair] = card;
      W.award({ stars: 1, reason: '反义词 ' + pair(c.pair).a + ' ↔ ' + pair(c.pair).b, game: 'antonyms' });
      render();
      W.bounce(cardEl(i)); W.bounce(cardEl(j));
      W.fly(cardEl(i), 1, 'star');
      if (L.matched.length === L.pairs.length) setTimeout(levelDone, 700);
    } else {
      [c.pair, other.pair].forEach(function (pid) {
        var cd = s.pairs[pid] || { lvl: 0, due: W.today(), wrong: 0 };
        cd.lvl = Math.max(0, cd.lvl - 1);
        cd.due = W.addDays(W.today(), W.INTERVALS[cd.lvl]);
        cd.wrong = (cd.wrong || 0) + 1;
        s.pairs[pid] = cd;
        L.missed[pid] = 1;
      });
      W.save();
      render();
      W.shake(cardEl(i)); W.shake(cardEl(j));
    }
  }
  function levelDone() {
    var s = st(), n = s.level;
    s.level++;
    W.save();
    W.report({ game: 'antonyms', text: W.acct(W.current()).name + ' 配对了 ' + L.pairs.length + ' 组反义词（第 ' + n + ' 关）', stars: L.pairs.length, trophies: 0 });
    W.confetti(app.querySelector('[data-act="card"]'));
    var o = W.overlay('<span class="buddy" style="width:80px;height:80px;align-self:center">' + W.svg('capybara', 64) + '</span>' +
      '<div class="big">第 ' + n + ' 关完成</div>' +
      '<div style="text-align:center;font-weight:800">' + L.pairs.map(function (id) { var p = pair(id); return W.esc(p.a + ' ↔ ' + p.b); }).join('<br>') + '</div>' +
      '<div class="row"><button class="btn" data-x="next" style="flex:1;background:#2FA585">下一关</button><button class="btn soft" data-x="again" style="flex:1">再来一次</button></div>');
    o.addEventListener('click', function (e) {
      var b = e.target.closest('[data-x]');
      if (!b) return;
      o.remove();
      if (b.getAttribute('data-x') === 'next') startLevel(); else { s.level = n; W.save(); startLevel(L.pairs); }
    });
  }

  W.bind(app, {
    card: tap,
    help: function () { W.say('把意思相反的两个英文单词连在一起', 'zh-CN'); }
  });

  W.ready(function () {
    W.pickAccount('谁来玩反义词？').then(function () { startLevel(); });
  });
})(window.WW);
