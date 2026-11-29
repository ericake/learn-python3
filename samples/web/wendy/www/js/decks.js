/* Question banks + spaced-repetition helpers shared by the games and the home page. */
(function (W) {
  'use strict';

  /*
   * 错题本 · 看图选音节 (front / back nasals). `say` is a word with the same
   * pronunciation, so the speech engine reads the syllable correctly.
   */
  W.PINYIN = [
    { id: 'p1', word: '老鹰', pic: 'eagle', right: { py: 'lǎo yīng', say: '老鹰' }, wrong: { py: 'lǎo yīn', say: '老音' } },
    { id: 'p2', word: '星星', pic: '⭐', right: { py: 'xīng xing', say: '星星' }, wrong: { py: 'xīn xin', say: '欣欣' } },
    { id: 'p3', word: '苹果', pic: '🍎', right: { py: 'píng guǒ', say: '苹果' }, wrong: { py: 'pín guǒ', say: '贫果' } },
    { id: 'p4', word: '太阳', pic: '☀️', right: { py: 'tài yáng', say: '太阳' }, wrong: { py: 'tài yán', say: '太炎' } },
    { id: 'p5', word: '铃铛', pic: '🔔', right: { py: 'líng dang', say: '铃铛' }, wrong: { py: 'lín dang', say: '林当' } },
    { id: 'p6', word: '帆船', pic: '⛵', right: { py: 'fān chuán', say: '帆船' }, wrong: { py: 'fāng chuán', say: '方船' } },
    { id: 'p7', word: '森林', pic: '🌲', right: { py: 'sēn lín', say: '森林' }, wrong: { py: 'sēng líng', say: '僧灵' } },
    { id: 'p8', word: '大象', pic: '🐘', right: { py: 'dà xiàng', say: '大象' }, wrong: { py: 'dà xiàn', say: '大县' } },
    { id: 'p9', word: '钢琴', pic: '🎹', right: { py: 'gāng qín', say: '钢琴' }, wrong: { py: 'gān qín', say: '甘琴' } },
    { id: 'p10', word: '冰淇淋', pic: '🍦', right: { py: 'bīng qí lín', say: '冰淇淋' }, wrong: { py: 'bīn qí lín', say: '宾奇林' } },
    { id: 'p11', word: '蛋糕', pic: '🎂', right: { py: 'dàn gāo', say: '蛋糕' }, wrong: { py: 'dàng gāo', say: '荡糕' } },
    { id: 'p12', word: '月亮', pic: '🌙', right: { py: 'yuè liang', say: '月亮' }, wrong: { py: 'yuè lian', say: '月莲' } },
    { id: 'p13', word: '香蕉', pic: '🍌', right: { py: 'xiāng jiāo', say: '香蕉' }, wrong: { py: 'xiān jiāo', say: '先交' } },
    { id: 'p14', word: '门', pic: '🚪', right: { py: 'mén', say: '门' }, wrong: { py: 'méng', say: '萌' } },
    { id: 'p15', word: '汉堡', pic: '🍔', right: { py: 'hàn bǎo', say: '汉堡' }, wrong: { py: 'hàng bǎo', say: '行宝' } },
    { id: 'p16', word: '熊猫', pic: '🐼', right: { py: 'xióng māo', say: '熊猫' }, wrong: { py: 'xíng māo', say: '行猫' } }
  ];

  /* 反义词: four pairs per level */
  W.ANTONYMS = [
    ['dirty', 'clean'], ['wet', 'dry'], ['big', 'small'], ['cold', 'hot'],
    ['up', 'down'], ['happy', 'sad'], ['fast', 'slow'], ['long', 'short'],
    ['open', 'close'], ['day', 'night'], ['old', 'new'], ['full', 'empty'],
    ['high', 'low'], ['hard', 'soft'], ['left', 'right'], ['in', 'out'],
    ['push', 'pull'], ['early', 'late'], ['strong', 'weak'], ['quiet', 'loud'],
    ['black', 'white'], ['near', 'far'], ['sweet', 'sour'], ['win', 'lose'],
    ['top', 'bottom'], ['thick', 'thin'], ['start', 'stop'], ['light', 'dark']
  ].map(function (p, i) { return { id: 'a' + (i + 1), a: p[0], b: p[1] }; });

  /* 磨耳朵: the target is read aloud, the other sentence differs by a word or a sound */
  W.LISTENING = [
    ['I like apples.', 'I like apes.'],
    ['This is my cat.', 'This is my cap.'],
    ['The ship is big.', 'The sheep is big.'],
    ['I can see a bee.', 'I can see a tree.'],
    ['Look at the moon.', 'Look at the spoon.'],
    ['She has a red hat.', 'She has a red bat.'],
    ['I want some rice.', 'I want some ice.'],
    ['He can run fast.', 'He can swim fast.'],
    ['Put on your coat.', 'Put on your boots.'],
    ['I have two pens.', 'I have ten pens.'],
    ["Let's play a game.", "Let's eat some cake."],
    ['My mom is cooking.', 'My mom is reading.'],
    ['It is hot today.', 'It is cold today.'],
    ['Can you jump?', 'Can you dance?'],
    ['The book is on the desk.', 'The book is under the desk.'],
    ['Good morning, teacher.', 'Good night, teacher.'],
    ['I see three birds.', 'I see three bears.'],
    ['Wash your hands.', 'Wash your face.'],
    ['The bus is yellow.', 'The bus is purple.'],
    ['My bag is blue.', 'My bed is blue.']
  ].map(function (p, i) { return { id: 'l' + (i + 1), target: p[0], other: p[1] }; });

  /* Leitner-style intervals in days, by level */
  W.INTERVALS = [0, 1, 2, 4, 7, 15, 30];
  W.srsNext = function (card, ok) {
    card.lvl = ok ? Math.min(card.lvl + 1, W.INTERVALS.length - 1) : 0;
    card.due = W.addDays(W.today(), ok ? W.INTERVALS[card.lvl] : 0);
    return card;
  };

  W.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };

  /* 错题本 state for one account: { pinyin: {id: {lvl, due}}, math: [{q, a, ok, ts}] } */
  W.errbook = function (acct) {
    var s = W.gameState('errbook', acct, function () { return { pinyin: {}, math: [] }; });
    W.PINYIN.forEach(function (it) { if (!s.pinyin[it.id]) s.pinyin[it.id] = { lvl: 0, due: W.today(), wrong: 0 }; });
    return s;
  };
  W.errbookDue = function (acct) {
    var s = W.errbook(acct), t = W.today();
    return W.PINYIN.filter(function (it) { return s.pinyin[it.id].due <= t; }).length + s.math.length;
  };
  /* a 口算 mistake goes into the book; it leaves after two correct answers in a row */
  W.addMathMistake = function (acct, q, a) {
    var s = W.errbook(acct);
    var hit = s.math.filter(function (m) { return m.q === q; })[0];
    if (hit) hit.ok = 0; else s.math.push({ q: q, a: a, ok: 0, ts: Date.now() });
    W.save();
  };
  W.mathReviewed = function (acct, q, right) {
    var s = W.errbook(acct);
    var hit = s.math.filter(function (m) { return m.q === q; })[0];
    if (!hit) return false;
    hit.ok = right ? hit.ok + 1 : 0;
    var cleared = hit.ok >= 2;
    if (cleared) s.math.splice(s.math.indexOf(hit), 1);
    W.save();
    return cleared;
  };
})(window.WW = window.WW || {});
