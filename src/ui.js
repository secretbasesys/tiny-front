/* ==== TINY FRONT · UI / save ==== */
(function () {
  'use strict';
  var D = window.TFDATA, A = window.TFAUDIO;
  var ASSETS = window.TF_ASSETS || {};
  var KEY = 'tinyfront_save_v1';
  var RUNKEY = 'tinyfront_run_v1';
  var S = {
    v: 1, stars: 0, spent: 0, up: { grow: 0, march: 0, start: 0, def: 0, bomb: 0 },
    cleared: {}, best: {}, ach: {}, stats: D.blankStats(),
    settings: { sfx: true, music: true }, daily: {}, tutorial: 0, seen: {},
    cmdr: 'leo', endlessBest: 0, cmdrWins: {}, tplWins: {},
    dailyStreak: 0, dailyLast: '', runStreak: 0, endlessStreakBest: 0, endlessBadges: {}
  };

  var ENDLESS_BADGES = [
    { r: 5, name: '5R 청동 훈장', col: '#c8962c' },
    { r: 10, name: '10R 은장', col: '#cfd8e3' },
    { r: 15, name: '15R 금장', col: '#ffd465' },
    { r: 20, name: '20R 전설', col: '#ff9b4a' }
  ];
  function badgeFor(round) {
    var out = null;
    ENDLESS_BADGES.forEach(function (b) { if (round >= b.r) out = b; });
    return out;
  }
  var UI = { S: S, screen: 'title', cur: null };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }); };
  // Korean particle that follows the last syllable (을/를, 이/가 ...)
  function josa(word, pair) {
    var w = String(word), parts = pair.split('|'), last = w.charCodeAt(w.length - 1);
    if (last < 0xAC00 || last > 0xD7A3) return parts[1] || parts[0];
    return (last - 0xAC00) % 28 > 0 ? parts[0] : parts[1];
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && o.v === 1) {
          S.stars = o.stars || 0; S.spent = o.spent || 0;
          if (o.up) for (var k in S.up) S.up[k] = o.up[k] | 0;
          S.cleared = o.cleared || {}; S.best = o.best || {}; S.ach = o.ach || {};
          S.daily = o.daily || {}; S.tutorial = o.tutorial | 0; S.seen = o.seen || {};
          if (o.stats) for (var s in S.stats) S.stats[s] = o.stats[s] | 0;
          if (o.settings) S.settings = { sfx: o.settings.sfx !== false, music: o.settings.music !== false };
          S.cmdr = D.cmdrOf(o.cmdr).key;
          S.endlessBest = o.endlessBest | 0;
          S.cmdrWins = o.cmdrWins || {}; S.tplWins = o.tplWins || {};
          S.dailyStreak = o.dailyStreak | 0; S.dailyLast = o.dailyLast || '';
          S.runStreak = o.runStreak | 0; S.endlessStreakBest = o.endlessStreakBest | 0;
          S.endlessBadges = o.endlessBadges || {};
        }
      }
    } catch (e) { }
    recount();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  }
  function recount() {
    S.stats.clears = 0; S.stats.threeStars = 0;
    for (var id in S.cleared) { S.stats.clears++; if (S.cleared[id] >= 3) S.stats.threeStars++; }
    S.stats.starTotal = S.stars + S.spent;
    S.stats.endlessBest = S.endlessBest | 0;
    S.stats.cmdrWins3 = Object.keys(S.cmdrWins || {}).length;
    S.stats.tplWins5 = Object.keys(S.tplWins || {}).length;
  }
  UI.starBal = function () { return S.stars; };

  /* ---------- screens ---------- */
  var SCREENS = ['title', 'campaign', 'hq', 'codex', 'skirmish', 'daily', 'cmdr', 'endless', 'pause', 'result'];
  UI.show = function (name) {
    SCREENS.forEach(function (s) {
      var el = $('scr-' + s);
      if (el) el.classList.toggle('show', s === name);
    });
    $('hud').classList.toggle('hidden', !(name === 'play'));
    UI.screen = name;
    $('toast').classList.toggle('low', name !== 'play');
    if (name === 'title') { A.setMood('meadow'); A.startMusic(); }
  };
  UI.show('title');

  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    var play = UI.screen === 'play';
    var scr = document.querySelector('.screen.show');
    t.classList.toggle('low', !play);
    if (!play && scr) {
      // not over the battle: drop it under the screen header and give the list room,
      // so an achievement toast never covers the title or a row
      var hd = scr.querySelector('.sh');
      var top = hd ? Math.round(hd.getBoundingClientRect().bottom + 6) : 70;
      t.style.top = top + 'px'; t.style.bottom = 'auto';
      var sc = scr.querySelector('.scroll');
      if (sc) sc.style.paddingTop = '44px';
    } else {
      t.style.top = ''; t.style.bottom = '';
      document.querySelectorAll('.scroll').forEach(function (el) { el.style.paddingTop = ''; });
    }
    clearTimeout(toast._h);
    toast._h = setTimeout(function () {
      t.classList.remove('on');
      t.style.top = ''; t.style.bottom = '';
      document.querySelectorAll('.scroll').forEach(function (el) { el.style.paddingTop = ''; });
    }, ms || 1900);
  }
  UI.toast = toast;

  /* ---------- assets helper ---------- */
  function img(name, cls) {
    if (!ASSETS[name]) return '';
    return '<img class="' + (cls || '') + '" src="' + ASSETS[name] + '" alt="">';
  }

  /* ---------- title ---------- */
  function initTitle() {
    var art = document.querySelector('.title-art');
    if (art && ASSETS.title) art.style.backgroundImage = 'url(' + ASSETS.title + ')';
    ['icon_star'].forEach(function (k) {
      document.querySelectorAll('.star-ico').forEach(function (el) {
        if (el.dataset.ico === k && ASSETS[k]) { el.style.backgroundImage = 'url(' + ASSETS[k] + ')'; }
      });
    });
    document.querySelectorAll('.sk-ico').forEach(function (el) {
      var k = el.dataset.ico;
      if (ASSETS[k]) el.style.backgroundImage = 'url(' + ASSETS[k] + ')';
    });
    $('goCampaign').onclick = function () { A.sfx.click(); renderCampaign(); UI.show('campaign'); };
    $('goSkirmish').onclick = function () { A.sfx.click(); renderSkirmish(); UI.show('skirmish'); };
    $('goDaily').onclick = function () { A.sfx.click(); renderDaily(); UI.show('daily'); };
    $('goEndless').onclick = function () { A.sfx.click(); renderEndless(); UI.show('endless'); };
    $('goHQ').onclick = function () { A.sfx.click(); renderHQ(); UI.show('hq'); };
    $('goCmdr').onclick = function () { A.sfx.click(); renderCmdr(); UI.show('cmdr'); };
    $('goCodex').onclick = function () { A.sfx.click(); renderCodex(); UI.show('codex'); };
    $('goResume').onclick = function () { A.sfx.click(); UI.resumeRun(); };
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.onclick = function () { A.sfx.click(); UI.show(b.dataset.back); refreshTitle(); };
    });
    $('tgSfx').onclick = function () { toggleSfx(); };
    $('tgMusic').onclick = function () { toggleMusic(); };
    $('tgSfx2').onclick = function () { toggleSfx(); };
    $('tgMusic2').onclick = function () { toggleMusic(); };
    $('btnPause').onclick = function () { UI.pause(true); };
    $('btnResume').onclick = function () { A.sfx.click(); UI.pause(false); };
    $('btnRestart').onclick = function () { A.sfx.click(); UI.pause(false); UI.restart(); };
    $('btnQuit').onclick = function () { A.sfx.click(); UI.quit(); };
    $('btnNext').onclick = function () { A.sfx.click(); UI.next(); };
    $('btnAgain').onclick = function () { A.sfx.click(); UI.restart(); };
    $('btnToMap').onclick = function () { A.sfx.click(); UI.quit(); };
  }

  function refreshTitle() {
    $('starBal').textContent = S.stars;
    $('campStars').textContent = S.stars;
    $('hqStars').textContent = S.stars;
    var unlock = achCount();
    $('codexSub').textContent = unlock + '/' + D.ACHS.length;
    $('tgSfx').classList.toggle('on', S.settings.sfx);
    $('tgMusic').classList.toggle('on', S.settings.music);
    $('tgSfx2').classList.toggle('on', S.settings.sfx);
    $('tgMusic2').classList.toggle('on', S.settings.music);
    var dm = D.dailyMap();
    var done = S.daily[dm.dateStr];
    var dsub = done ? '오늘 최고 ' + '★'.repeat(done) : '매일 새 전장';
    if (S.dailyStreak >= 2) dsub += ' · ' + S.dailyStreak + '일 연승';
    $('dailySub').textContent = dsub;
    $('endlessSub').textContent = S.endlessBest ? '최고 ' + S.endlessBest + '라운드' : '무한 정복';
    $('cmdrSub').textContent = D.cmdrOf(S.cmdr).name;
    refreshBadges();
    var rs = loadRun();
    var rb = $('goResume');
    if (rb) {
      rb.classList.toggle('hidden', !rs);
      if (rs) $('resumeSub').textContent = runLabel(rs);
    }
  }
  UI.refreshTitle = refreshTitle;

  /* compact earned-badge strip on the title: only what the player has actually done */
  function refreshBadges() {
    var el = $('titleBadges');
    if (!el) return;
    var h = '';
    if (S.dailyStreak >= 2) h += '<span class="bdg hot">오늘의 전선 ' + S.dailyStreak + '일 연승</span>';
    var best = S.endlessBest | 0, eb = badgeFor(best);
    if (eb) h += '<span class="bdg med" style="--c:' + eb.col + '">끝없는 전선 ' + eb.name + '</span>';
    if ((S.endlessStreakBest | 0) >= 3) h += '<span class="bdg">무손실 연승 ' + S.endlessStreakBest + '</span>';
    el.innerHTML = h;
    el.classList.toggle('hidden', !h);
  }

  function achCount() { var c = 0; for (var k in S.ach) if (S.ach[k]) c++; return c; }
  function toggleSfx() { S.settings.sfx = !S.settings.sfx; A.toggleSfx(S.settings.sfx); save(); refreshTitle(); }
  function toggleMusic() { S.settings.music = !S.settings.music; A.toggleMusic(S.settings.music); save(); refreshTitle(); A.startMusic(); }

  /* ---------- campaign ---------- */
  function stageUnlocked(id) {
    if (id <= 1) return true;
    return !!S.cleared[id - 1];
  }
  function renderCampaign() {
    var html = '';
    D.CONTS.forEach(function (c, ci) {
      var stages = D.STAGES.filter(function (s) { return s.cont === ci; });
      html += '<div class="cont" style="--acc:' + c.color + ';--bg:url(' + ASSETS[c.board] + ')">' +
        '<div class="cont-h"><b>' + c.name + '</b><span>' + c.en + '</span></div>' +
        '<p class="cont-d">' + c.desc + '</p><div class="stage-grid">';
      stages.forEach(function (s) {
        var st = S.cleared[s.id] || 0, un = stageUnlocked(s.id);
        html += '<button class="stage' + (un ? '' : ' locked') + '" data-stage="' + s.id + '">' +
          (un ? '' : '<span class="lock">잠김</span>') +
          '<span class="st-n">' + (s.id < 10 ? '0' : '') + s.id + '</span>' +
          '<b>' + esc(s.name) + '</b>' +
          '<span class="st-stars">' + starRow(st) + '</span></button>';
      });
      html += '</div></div>';
    });
    if (S.stars >= 2) {
      html = '<button class="hq-hint" id="campHQ"><span class="star-mini"></span>별 ' + S.stars + '개 — 사령부에서 영구 강화</button>' + html;
    }
    $('campList').innerHTML = html;
    $('campStars').textContent = S.stars;
    var hqBtn = $('campHQ');
    if (hqBtn) hqBtn.onclick = function () { A.sfx.click(); renderHQ(); UI.show('hq'); };
    $('campList').querySelectorAll('[data-stage]').forEach(function (b) {
      b.onclick = function () {
        var id = +b.dataset.stage;
        if (!stageUnlocked(id)) { toast('이전 전장을 먼저 끝내야 합니다.'); return; }
        A.sfx.click();
        UI.startCampaign(id);
      };
    });
  }
  function starRow(n) {
    var s = '';
    for (var i = 0; i < 3; i++) s += '<i class="' + (i < n ? 'on' : '') + '"></i>';
    return s;
  }

  /* ---------- HQ ---------- */
  function renderHQ() {
    $('hqStars').textContent = S.stars;
    var html = '';
    D.UPGRADES.forEach(function (u) {
      var lv = S.up[u.key] | 0, max = lv >= u.max, cost = D.upCost(lv);
      html += '<div class="hq-row">' +
        '<div class="hq-txt"><b>' + u.name + '</b><span>' + u.desc + '</span>' +
        '<div class="pips">' + pips(lv, u.max) + '</div></div>' +
        (max ? '<div class="hq-max">최대</div>' :
          '<button class="buy' + (S.stars < cost ? ' off' : '') + '" data-up="' + u.key + '">' +
          '<span class="star-mini"></span>' + cost + '</button>') +
        '</div>';
    });
    $('hqList').innerHTML = html;
    $('hqHint').textContent = '별 ' + S.stars + '개 · 강화 5종은 모든 전장에 적용됩니다.';
    $('hqList').querySelectorAll('[data-up]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.up, u = D.UPGRADES.filter(function (x) { return x.key === k; })[0];
        var lv = S.up[k] | 0;
        if (lv >= u.max) return;
        var cost = D.upCost(lv);
        if (S.stars < cost) { toast('별이 모자랍니다.'); return; }
        S.stars -= cost; S.spent += cost; S.up[k] = lv + 1;
        A.sfx.upgrade(); save(); recount(); renderHQ(); refreshTitle();
        toast(u.name + ' ' + (lv + 1) + '단계');
      };
    });
  }
  function pips(n, max) {
    var s = '';
    for (var i = 0; i < max; i++) s += '<i class="' + (i < n ? 'on' : '') + '"></i>';
    return s;
  }

  /* ---------- codex ---------- */
  var codexTab = 'codex';
  function renderCodex() {
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('on', t.dataset.tab === codexTab); });
    if (codexTab === 'codex') {
      var html = '';
      D.CODEX.forEach(function (sec) {
        html += '<div class="cx-sec"><h3>' + sec.sec + '</h3><div class="cx-grid">';
        sec.items.forEach(function (it) {
          html += '<div class="cx"><div class="cx-img">' + img(it.img) + '</div>' +
            '<div class="cx-t"><b>' + esc(it.name) + '</b><span>' + esc(it.text) + '</span></div></div>';
        });
        html += '</div></div>';
      });
      $('codexBody').innerHTML = html;
    } else {
      var h = '<div class="ach-head">달성 ' + achCount() + ' / ' + D.ACHS.length + '</div>';
      D.ACHS.forEach(function (a) {
        var v = S.stats[a.stat] || 0, on = !!S.ach[a.id];
        var pct = Math.min(100, Math.round(v / a.need * 100));
        h += '<div class="ach' + (on ? ' on' : '') + '"><div class="ach-i">' + (on ? '★' : '') + '</div>' +
          '<div class="ach-t"><b>' + a.name + '</b><span>' + a.desc + '</span>' +
          '<div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
          '<span class="ach-v num">' + Math.min(v, a.need) + '/' + a.need + '</span></div>';
      });
      $('codexBody').innerHTML = h;
    }
  }
  document.querySelectorAll('.tab').forEach(function (t) {
    t.onclick = function () { codexTab = t.dataset.tab; A.sfx.click(); renderCodex(); };
  });

  /* ---------- skirmish / daily ---------- */
  var sk = { diff: 'easy', mode: '1', seed: 123456 };
  function renderSkirmish() {
    sk.seed = (Date.now() ^ (Math.random() * 1e6)) % 1000000;
    $('seedVal').textContent = D.pad6(sk.seed);
    paintChips();
    $('startSkirmish').onclick = function () { A.sfx.click(); UI.startFree(D.skirmishMap(sk.seed, sk.mode === '3', sk.diff), 'skirmish'); };
    $('reroll').onclick = function () { A.sfx.click(); sk.seed = (Math.random() * 1e6) | 0; $('seedVal').textContent = D.pad6(sk.seed); paintChips(); };
    document.querySelectorAll('#diffChips .chip').forEach(function (c) {
      c.onclick = function () { sk.diff = c.dataset.d; paintChips(); };
    });
    document.querySelectorAll('#modeChips .chip').forEach(function (c) {
      c.onclick = function () { sk.mode = c.dataset.m; paintChips(); };
    });
  }
  function paintChips() {
    document.querySelectorAll('#diffChips .chip').forEach(function (c) { c.classList.toggle('on', c.dataset.d === sk.diff); });
    document.querySelectorAll('#modeChips .chip').forEach(function (c) { c.classList.toggle('on', c.dataset.m === sk.mode); });
    var mp = D.skirmishMap(sk.seed, sk.mode === '3', sk.diff);
    var el = $('skirmInfo');
    if (el) el.innerHTML = img(mp.board) + '<div><b>' + D.CONTS[mp.cont].name + ' · ' + mp.tplName + '</b><span>거점 ' + mp.nodes.length + ' · 내 ' +
      mp.nodes.filter(function (n) { return n.owner === 1; }).length + ' · 적 ' +
      mp.nodes.filter(function (n) { return n.owner === 2 || n.owner === 3; }).length + '</span></div>';
    $('skirmHint').textContent = sk.mode === '3'
      ? '세 세력이 서로를 견제합니다. 남은 두 왕이 싸울 때 밀어붙이세요.'
      : '봇은 사람처럼 거점을 키우고 다발로 밀어옵니다.';
  }

  function renderDaily() {
    var dm = D.dailyMap();
    $('dailyDate').textContent = dm.dateStr + ' · ' + (dm.threeWay ? '3파전' : '1 대 1') + ' · ' + diffName(dm.diff);
    var boardName = D.CONTS[dm.cont].name;
    $('dailyMap').innerHTML = img(dm.board) + '<div><b>' + boardName + ' · ' + dm.tplName + '</b><span>거점 ' + dm.nodes.length + ' · 적 ' + (dm.threeWay ? 2 : 1) + '세력</span></div>';
    var html = '';
    dm.mods.forEach(function (k) {
      var m = D.MODS.filter(function (x) { return x.key === k; })[0];
      html += '<div class="mod"><b>' + m.name + '</b><span>' + m.desc + '</span></div>';
    });
    $('dailyMods').innerHTML = html;
    var sp = D.TYPES[dm.dailySpecial || 4];
    if ($('dailySpecial')) {
      $('dailySpecial').innerHTML = '<span class="sp-ico"></span><div><b>오늘의 특수 거점 — ' + sp.name + '</b><span>' + sp.desc + '</span></div>';
      var ico = $('dailySpecial').querySelector('.sp-ico');
      if (ico && ASSETS[sp.sprite + '2']) ico.style.backgroundImage = 'url(' + ASSETS[sp.sprite + '2'] + ')';
    }
    var best = S.daily[dm.dateStr];
    var line = best ? '오늘 최고 ' + '★'.repeat(best) + ' · 승리하면 별 2개' : '오늘 첫 도전 · 승리하면 별 2개';
    if (S.dailyStreak >= 2) line += ' · ' + S.dailyStreak + '일 연승';
    $('dailyBest').textContent = line;
    $('startDaily').onclick = function () { A.sfx.click(); UI.startFree(D.dailyMap(), 'daily'); };
  }
  function diffName(d) { return d === 'easy' ? '보통' : d === 'hard' ? '격전' : '어려움'; }

  /* ---------- commanders ---------- */
  function renderCmdr() {
    var html = '';
    D.CMDRS.forEach(function (c) {
      var on = c.key === S.cmdr;
      html += '<div class="cmdr-card' + (on ? ' on' : '') + '" data-cmdr="' + c.key + '">' +
        img(c.img) +
        '<div class="cmdr-i"><b>' + c.name + '</b><small>' + c.title + '</small>' +
        '<p>' + c.line + '</p><div class="cmdr-traits">' +
        c.traits.map(function (t) { return '<span>' + t + '</span>'; }).join('') +
        '</div></div>' +
        '<button class="cmdr-pick" data-pick="' + c.key + '">' + (on ? '선택됨' : '선택') + '</button></div>';
    });
    $('cmdrList').innerHTML = html;
    $('cmdrList').querySelectorAll('[data-pick]').forEach(function (b) {
      b.onclick = function () {
        S.cmdr = D.cmdrOf(b.dataset.pick).key;
        save(); recount(); A.sfx.upgrade(); renderCmdr(); refreshTitle();
        toast(D.cmdrOf(S.cmdr).name + '이(가) 전선에 나섭니다');
      };
    });
  }

  /* ---------- endless ---------- */
  var endlessSeed = 0;
  function renderEndless() {
    $('endlessBest').textContent = S.endlessBest || 0;
    if (!endlessSeed) endlessSeed = ((Date.now() ^ (Math.random() * 1e6)) | 0) >>> 0;
    var info = D.endlessMap(1, endlessSeed);
    var foes = info.nodes.filter(function (n) { return n.owner === 2 || n.owner === 3; }).length;
    $('endlessInfo').innerHTML = img(info.board) + '<div><b>1라운드 · ' + info.tplName + '</b><span>거점 ' + info.nodes.length +
      ' · 적 거점 ' + foes + ' · ' + (info.threeWay ? '3파전' : '1 대 1') + '</span></div>';
    var best = S.endlessBest | 0;
    var medals = $('endlessMedals');
    if (medals) {
      medals.innerHTML = ENDLESS_BADGES.map(function (b) {
        var got = best >= b.r;
        return '<span class="medal' + (got ? ' on' : '') + '" style="--c:' + b.col + '"><i></i>' + b.r + 'R</span>';
      }).join('');
    }
    var st = $('endlessStreak');
    if (st) {
      var stxt = '무손실 연승 최고 <b>' + (S.endlessStreakBest | 0) + '</b> — 거점 하나도 잃지 않고 넘긴 라운드';
      if (S.runStreak) stxt += ' · 이번 판 <b>' + S.runStreak + '</b>';
      st.innerHTML = stxt;
    }
    $('startEndless').onclick = function () {
      A.sfx.click();
      UI.startEndless(1, endlessSeed || 0);
    };
  }

  /* ---------- run save / resume ---------- */
  function loadRun() {
    try {
      var raw = localStorage.getItem(RUNKEY);
      if (!raw) return null;
      var r = JSON.parse(raw);
      if (r && r.v === 1 && r.mode) return r;
    } catch (e) { }
    return null;
  }
  function clearRun() { try { localStorage.removeItem(RUNKEY); } catch (e) { } }
  UI.clearRun = clearRun;
  function runLabel(r) {
    var name = r.mode === 'campaign' ? (stageName(r.stageId)) :
      r.mode === 'daily' ? '오늘의 전선' : r.mode === 'endless' ? '끝없는 ' + (r.round || 1) + '라운드' : '자유 대전';
    return name + ' · ' + fmtTime(r.t) + ' · ' + D.cmdrOf(r.cmdr).name.split(' ').pop();
  }
  function stageName(id) {
    var st = D.STAGES.filter(function (s) { return s.id === id; })[0];
    return st ? st.name : '전장';
  }
  function saveRun() {
    var g = UI.game;
    if (!g || !g.running || g.over || UI.screen !== 'play') return;
    try {
      var op = (UI.cur && UI.cur.opts) || {};
      localStorage.setItem(RUNKEY, JSON.stringify({
        v: 1, mode: g.mode, stageId: g.stage.id, t: Math.round(g.t * 10) / 10, ratio: g.ratio,
        kills: g.kills, captured: g.captured, lost: g.lost, ts: Date.now(),
        up: g.up, mods: g.mods, diff: g.diff, cmdr: g.cmdr ? g.cmdr.key : 'leo',
        seed: g.stage.seed || op.seed, dateStr: g.stage.dateStr || '',
        threeWay: !!g.stage.threeWay, round: g.round || 0,
        seed0: op.seed0 || g.stage.baseSeed || 0,
        nodes: g.nodes.map(function (n) { return { o: n.owner, u: Math.round(n.units * 100) / 100, l: n.level, y: n.type }; }),
        groups: g.groups.map(function (x) {
          return { o: x.owner, n: x.n, x: x.x, y: x.y, tx: x.tx, ty: x.ty, t: x.target ? x.target.id : 0 };
        }),
        horn: { cd: g.skills.horn.cd, act: g.skills.horn.act }, bomb: { cd: g.skills.bomb.cd },
        press: g.press
      }));
    } catch (e) { }
  }
  UI.saveRun = saveRun;
  UI.hasRun = function () { return !!loadRun(); };

  function rebuildStage(r) {
    if (r.mode === 'campaign') return D.STAGES.filter(function (s) { return s.id === r.stageId; })[0];
    if (r.mode === 'daily') return D.dailyMap(r.dateStr);
    if (r.mode === 'endless') return D.endlessMap(r.round || 1, r.seed0 || 0);
    return D.skirmishMap(r.seed, !!r.threeWay, r.diff || 'normal');
  }
  UI.resumeRun = function () {
    var r = loadRun();
    if (!r) { refreshTitle(); return false; }
    var st = rebuildStage(r);
    if (!st) { clearRun(); refreshTitle(); return false; }
    var opts = { mode: r.mode, up: r.up || copyUp(), stats: S.stats, mods: r.mods || [],
      diff: r.diff || 'normal', cmdr: D.cmdrOf(r.cmdr), seed0: r.seed0 || 0, round: r.round || 1 };
    UI.launch(st, opts, true);
    var g = UI.game;
    g.t = r.t || 0; g.ratio = r.ratio || 0.5;
    g.kills = r.kills || 0; g.captured = r.captured || 0; g.lost = r.lost || 0;
    if (r.press) g.press = r.press;
    (r.nodes || []).forEach(function (s, i) {
      var n = g.nodes[i];
      if (!n) return;
      n.owner = s.o | 0; n.units = s.u || 0; n.level = s.l || 1; n.type = s.y || 0;
    });
    g.groups = (r.groups || []).map(function (s) {
      return { owner: s.o | 0, n: s.n, x: s.x, y: s.y, tx: s.tx, ty: s.ty,
        target: g.nodes[s.t] || g.nodes[0], horn: false, seed: Math.random() * 9, alive: true };
    });
    if (r.horn) g.skills.horn = { cd: r.horn.cd || 0, act: r.horn.act || 0 };
    if (r.bomb) g.skills.bomb = { cd: r.bomb.cd || 0 };
    UI.syncRatio(); syncHUD(true);
    coach('이어서 — ' + runLabel(r), 3000);
    return true;
  };

  /* ---------- play launch ---------- */
  UI.startCampaign = function (id) {
    var st = D.STAGES.filter(function (s) { return s.id === id; })[0];
    UI.launch(st, { mode: 'campaign', up: copyUp(), stats: S.stats });
  };
  UI.startFree = function (st, mode) {
    UI.launch(st, { mode: mode, up: copyUp(), stats: S.stats, mods: st.mods || [], diff: st.diff || 'normal' });
  };
  UI.startEndless = function (round, seed0) {
    var s0 = seed0 || ((Date.now() ^ (Math.random() * 1e6)) | 0) >>> 0;
    if ((round | 0) <= 1) { S.runStreak = 0; save(); }
    var st = D.endlessMap(round, s0);
    UI.launch(st, { mode: 'endless', up: copyUp(), stats: S.stats, mods: st.mods || [],
      diff: st.diff || 'normal', seed0: s0, round: round });
  };
  function copyUp() { var o = {}; for (var k in S.up) o[k] = S.up[k]; return o; }
  UI.launch = function (stage, opts, noCoach) {
    opts = opts || {};
    UI.cur = { stage: stage, opts: opts };
    if (!opts.cmdr) opts.cmdr = D.cmdrOf(S.cmdr);
    var g = window.TF.start(stage, opts);
    g.onEvent = onGameEvent;
    UI.game = g;
    A.setMood(stage.cont === 0 ? 'meadow' : stage.cont === 1 ? 'snow' : 'volcano');
    A.startMusic();
    var cm = g.cmdr || D.cmdrOf(S.cmdr);
    $('hudStage').textContent = stage.name + (stage.free ? '' : ' · ' + D.CONTS[stage.cont].name.slice(0, 2));
    if (stage.endless) $('hudStage').textContent = '끝없는 전선 · ' + (stage.round || 1) + 'R';
    $('cmdrImg').src = ASSETS[cm.img] || '';
    $('cmdrImg').alt = cm.name;
    $('cmdrFace').title = cm.name + ' — ' + cm.traits.join(' · ');
    $('cmdrName').textContent = cm.name;
    $('hud').classList.remove('hidden');
    UI.show('play');
    UI.syncRatio();
    syncHUD(true);
    if (window.TFR && window.TFR.relayout) window.TFR.relayout();
    if (!S.seen) S.seen = {};
    var tipShown = false;
    if (!noCoach && stage.tip && !S.seen[stage.id]) {
      coach(stage.tip, 5400);
      tipShown = true;
      if (!stage.free) { S.seen[stage.id] = 1; save(); }
    }
    // announce the enemy commander so its behaviour reads as a person, not a dice roll
    var pk = g.aiP && g.aiP[2], pn = pk ? D.PERSONAS[pk] : null;
    if (!noCoach && pn) {
      var line = '적 ' + D.FOES[2].name + ' · ' + pn.name + ' 성향 — ' + pn.desc;
      if (g.aiP[3] && D.PERSONAS[g.aiP[3]]) line += ' (보랏빛 ' + D.PERSONAS[g.aiP[3]].name + ') — ' + D.PERSONAS[g.aiP[3]].desc;
      setTimeout(function () { if (UI.game === g && UI.screen === 'play') coach(line, 4600); }, tipShown ? 5500 : 400);
    }
    saveT = 0;
  };
  UI.restart = function () {
    if (!UI.cur) return;
    UI.launch(UI.cur.stage, UI.cur.opts);
  };
  UI.quit = function () {
    clearRun();
    var mode = UI.cur && UI.cur.opts.mode;
    if (mode === 'campaign') { renderCampaign(); UI.show('campaign'); }
    else if (mode === 'endless') { endlessSeed = 0; renderEndless(); UI.show('endless'); }
    else { refreshTitle(); UI.show('title'); }
    UI.game = null; A.setMood('meadow');
  };
  UI.pause = function (on) {
    var g = UI.game;
    if (!g || !g.running) return;
    g.paused = on;
    if (on) { $('pauseStat').innerHTML = pauseStat(g); UI.show('pause'); }
    else { UI.show('play'); }
  };
  function pauseStat(g) {
    var own = g.nodes.filter(function (n) { return n.owner === 1; }).length;
    var cm = g.cmdr || D.cmdrOf(S.cmdr);
    return '<span>시간 <b class="num">' + fmtTime(g.t) + '</b></span><span>내 거점 <b class="num">' + own + '</b></span>' +
      '<span>점령 <b class="num">' + g.captured + '</b></span><span>처치 <b class="num">' + g.kills + '</b></span>' +
      '<span class="wide">지휘관 <b>' + cm.name + '</b></span>';
  }

  /* ---------- HUD ---------- */
  function fmtTime(t) { var m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }
  UI.fmtTime = fmtTime;

  var hudT = 0;
  function syncHUD(force) {
    var g = UI.game;
    if (!g) return;
    $('hudTime').textContent = fmtTime(g.t);
    // share bar
    var cnt = [0, 0, 0, 0];
    g.nodes.forEach(function (n) { cnt[n.owner]++; });
    var tot = g.nodes.length || 1;
    var bar = $('shareBar');
    bar.children[0].style.width = (cnt[1] / tot * 100).toFixed(1) + '%';
    bar.children[1].style.width = (cnt[3] / tot * 100).toFixed(1) + '%';
    bar.children[2].style.width = (cnt[2] / tot * 100).toFixed(1) + '%';
    bar.children[3].style.width = (cnt[0] / tot * 100).toFixed(1) + '%';
    // objectives (compact: at most one row of two chips plus the commander chips)
    var st = g.stage;
    var foe = g.nodes.filter(function (n) { return n.owner === 2 || n.owner === 3; }).length;
    var o2 = '', o3 = '';
    if (g.mode !== 'campaign' && g.mode !== 'endless') {
      o2 += '<span class="ob">' + (g.mode === 'daily' ? '오늘의 전선' : '자유 대전') + '</span>';
    }
    var foeTxt = '적 ' + foe, late = false;
    if (st.star2 && st.star2.type === 'time' && g.mode === 'campaign') {
      var left = Math.max(0, st.star2.v - g.t);
      late = g.t > st.star2.v;
      foeTxt += ' · ⏱ ' + (late ? '초과' : fmtTime(left));
    }
    o2 += '<span class="ob foe' + (late ? ' bad' : '') + '">' + foeTxt + '</span>';
    if (g.press > 1) o2 += '<span class="ob rush">총력전 ×' + g.press.toFixed(1) + '</span>';
    if (st.star3 && g.mode === 'campaign') {
      if (st.star3.type === 'hold') o3 = '<span class="ob' + (g.lost ? ' bad' : '') + '">' + (g.lost ? '거점 ' + g.lost + '개 잃음' : '사수') + '</span>';
      else {
        var own = g.nodes.filter(function (n) { return n.owner === 1; }).length;
        o3 = '<span class="ob">거점 ' + own + '/' + st.star3.v + '</span>';
      }
    }
    var cm = g.cmdr || D.cmdrOf(S.cmdr);
    var cchips = '<span class="ob cm nm" title="' + cm.name + ' · ' + cm.title + ' — ' + cm.traits.join(' · ') + '">' +
      cm.name.split(' ').pop() + '</span>' +
      '<span class="ob cm" title="' + cm.name + ' — ' + cm.traits.join(' · ') + '">' + cm.chips.join(' · ') + '</span>';
    $('objChips').innerHTML = cchips + o2 + o3;
    // skills
    var hb = $('skHorn'), bb = $('skBomb');
    hb.classList.toggle('ready', g.skills.horn.cd <= 0);
    hb.querySelector('.sk-cd').style.height = (g.skills.horn.cd / (30 * (g.mods.indexOf('rally') >= 0 ? 0.6 : 1)) * 100) + '%';
    hb.querySelector('.sk-cd').textContent = g.skills.horn.cd > 0 ? Math.ceil(g.skills.horn.cd) : '';
    bb.classList.toggle('ready', g.skills.bomb.cd <= 0);
    bb.classList.toggle('armed', !!g.armed);
    bb.querySelector('.sk-cd').style.height = (g.skills.bomb.cd / 40 * 100) + '%';
    bb.querySelector('.sk-cd').textContent = g.skills.bomb.cd > 0 ? Math.ceil(g.skills.bomb.cd) : '';
  }
  UI.syncHUD = syncHUD;
  var achT = 0, saveT = 0;
  UI.tickHUD = function (dt) {
    hudT += dt; if (hudT > 0.12) { hudT = 0; syncHUD(); }
    if (UI.screen === 'play' && UI.game && UI.game.running && !UI.game.over) {
      saveT += dt;
      if (saveT >= 6) { saveT = 0; saveRun(); }
    }
    achT += dt;
    if (achT > 2.5) {
      achT = 0;
      var got = checkAch();
      if (got.length) { A.sfx.ach(); toast('업적 — ' + got[0].name, 2200); }
    }
  };

  function coach(text, ms) {
    var c = $('coach');
    c.textContent = text;
    c.classList.remove('hidden');
    clearTimeout(coach._h);
    if (ms) coach._h = setTimeout(function () { c.classList.add('hidden'); }, ms);
  }
  UI.coach = coach;
  UI.hideCoach = function () { $('coach').classList.add('hidden'); };

  UI.syncRatio = function () {
    var g = UI.game;
    document.querySelectorAll('#ratios .rt').forEach(function (b) {
      b.classList.toggle('on', Math.abs(+b.dataset.r - g.ratio) < 0.001);
    });
  };
  document.querySelectorAll('#ratios .rt').forEach(function (b) {
    b.onclick = function () {
      if (!UI.game) return;
      UI.game.ratio = +b.dataset.r; UI.syncRatio(); A.sfx.click();
    };
  });
  $('skHorn').onclick = function () {
    if (!UI.game) return;
    if (window.TF.useHorn()) { UI.hideCoach(); }
  };
  $('skBomb').onclick = function () {
    if (!UI.game) return;
    window.TF.armBomb();
    if (UI.game.armed) coach('포격할 지점을 지도에서 누르세요.', 2200);
  };

  /* ---------- game events ---------- */
  function onGameEvent(name, d) {
    switch (name) {
      case 'send':
        A.sfx.send(d.n);
        if (S.tutorial === 0) { S.tutorial = 1; save(); coach('거점을 톡 누르면 승급 · 병영 · 포탑 · 대장간', 3600); }
        else if (S.tutorial === 1) { S.tutorial = 2; save(); setTimeout(function () { coach('나팔과 포격으로 판을 여세요', 3200); }, 3800); }
        break;
      case 'multi': S.stats.multiSends = (S.stats.multiSends || 0) + 1; break;
      case 'assault':
        S.stats.assaults = (S.stats.assaults || 0) + 1;
        S.stats.multiSends = (S.stats.multiSends || 0) + 1;
        A.sfx.assault();
        coach('일제 돌격 — ' + d.count + '거점에서 ' + d.n + '명이 함께 밀어냅니다', 2400);
        break;
      case 'clash': A.sfx.clash(d.n); break;
      case 'clashBig': A.sfx.clashBig(); break;
      case 'aiSplit':
        if (UI.game && !UI.game.splitTip) {
          UI.game.splitTip = 1;
          coach('적이 두 갈래로 나눠 밀어옵니다 — 빈 옆구리를 지키세요', 3200);
        }
        break;
      case 'capture':
        A.sfx.capture();
        if (d.special && D.TYPES[d.type]) {
          var spT = D.TYPES[d.type];
          setTimeout(function () {
            if (UI.screen === 'play') coach(spT.name + ' 확보 — ' + spT.short, 3200);
          }, 420);
        }
        saveRun();
        break;
      case 'lostNode':
        A.sfx.captured();
        toast(d.node && d.node.type >= 4
          ? D.TYPES[d.node.type].name + josa(D.TYPES[d.node.type].name, '을|를') + ' 빼앗겼습니다'
          : '거점을 빼앗겼습니다');
        break;
      case 'aiWave':
        A.sfx.horn();
        toast('적 대공세 — ' + d.n + '명이 한 점으로 몰려옵니다');
        break;
      case 'aiFeint':
        A.sfx.send(20);
        break;
      case 'slowed':
        if (!S.seen.slowTip) {
          S.seen.slowTip = 1; save();
          coach('감시탑 반경을 지나는 부대는 파란 띠·모래시계가 붙고 15% 느려집니다', 3800);
        }
        break;
      case 'upgrade': A.sfx.upgrade(); S.stats.builds = (S.stats.builds || 0) + 1; break;
      case 'build': A.sfx.build(); S.stats.builds = (S.stats.builds || 0) + 1; break;
      case 'demolish':
        A.sfx.build();
        S.stats.builds = (S.stats.builds || 0) + 1;
        saveRun();
        setTimeout(function () {
          if (UI.screen === 'play') coach(D.TYPES[d.prev].name + ' → ' + D.TYPES[d.type].name + ' 철거 — 특수 효과는 사라졌습니다', 3000);
        }, 320);
        break;
      case 'horn': A.sfx.horn(); S.stats.hornUses = (S.stats.hornUses || 0) + 1; break;
      case 'bombCall': A.sfx.cannon(); break;
      case 'bombHit': A.sfx.cannon(); break;
      case 'repelled': toast('공격이 막혔습니다'); break;
      case 'press': toast(d.press > 2 ? '총력전 — 생산 ×2.2 · 수용 +120%' : '총력전 — 생산 ×1.5 · 수용 +50%'); A.sfx.horn(); break;
      case 'end': finishGame(d); break;
    }
  }

  function finishGame(res) {
    UI.hideCoach();
    $('toast').classList.remove('on');
    var g = UI.game;
    var gained = 0, extra = '', note = '';
    var newBadge = null, streakLine = '';
    var bestKey = res.mode === 'campaign' ? 'c' + res.stageId : res.mode === 'daily' ? 'd' + g.stage.dateStr : '';
    if (res.mode === 'campaign') {
      var prev = S.cleared[res.stageId] || 0;
      if (res.win) { gained = Math.max(0, res.stars - prev); S.cleared[res.stageId] = Math.max(prev, res.stars); }
    } else if (res.mode === 'daily') {
      if (res.win) {
        gained = 2;
        var d = g.stage.dateStr;
        S.daily[d] = Math.max(S.daily[d] || 0, res.stars);
        S.stats.dailyWins = (S.stats.dailyWins || 0) + 1;
        // consecutive days: yesterday's win keeps the streak alive
        var gap = S.dailyLast ? Math.round((new Date(d) - new Date(S.dailyLast)) / 86400000) : 99;
        S.dailyStreak = S.dailyLast === d ? Math.max(1, S.dailyStreak | 0) : gap === 1 ? (S.dailyStreak | 0) + 1 : 1;
        S.dailyLast = d;
        if (S.dailyStreak >= 2) streakLine = '오늘의 전선 ' + S.dailyStreak + '일 연승';
      }
    } else if (res.mode === 'endless') {
      var rnd = g.round || 1;
      var reached = res.win ? rnd : Math.max(0, rnd - 1);
      var prevBest = S.endlessBest | 0;
      S.endlessBest = Math.max(prevBest, reached);
      S.stats.endlessBest = S.endlessBest;
      if (res.win) {
        S.runStreak = res.lost === 0 ? (S.runStreak | 0) + 1 : 0;
        S.endlessStreakBest = Math.max(S.endlessStreakBest | 0, S.runStreak);
      } else S.runStreak = 0;
      if (reached > prevBest) {
        ENDLESS_BADGES.forEach(function (b) { if (reached >= b.r && prevBest < b.r) newBadge = b; });
        if (newBadge) S.endlessBadges[newBadge.r] = 1;
      }
      extra = reached + '라운드';
      if (S.runStreak) streakLine = '무손실 연승 ' + S.runStreak;
    } else {
      if (res.win) { gained = 1 + (res.time <= 120 ? 1 : 0); S.stats.skirmishWins = (S.stats.skirmishWins || 0) + 1; }
    }
    if (res.win) {
      S.stats.wins = (S.stats.wins || 0) + 1;
      if (res.lost === 0) S.stats.noLossWins = (S.stats.noLossWins || 0) + 1;
      if (res.time <= 60) S.stats.fastWins = (S.stats.fastWins || 0) + 1;
      if (g.threeWay) S.stats.threeWayWins = (S.stats.threeWayWins || 0) + 1;
      if (g.cmdr) { S.cmdrWins[g.cmdr.key] = 1; S.stats.cmdrWins3 = Object.keys(S.cmdrWins).length; }
      if (g.stage.tpl) { S.tplWins[g.stage.tpl] = 1; S.stats.tplWins5 = Object.keys(S.tplWins).length; }
      S.best[bestKey] = Math.max(S.best[bestKey] || 0, res.stars);
      S.stars += gained;
    }
    recount();
    var newAch = checkAch();
    save();
    clearRun();
    // result UI
    $('resK').textContent = res.win ? '승리' : '패배';
    $('resK').className = 'res-k ' + (res.win ? 'win' : 'lose');
    var endl = res.mode === 'endless';
    $('resTitle').textContent = endl
      ? (res.win ? '라운드 ' + (g.round || 1) + ' 클리어' : '전선이 무너졌습니다')
      : (res.win
        ? (res.stars === 3 ? '완벽한 전선입니다' : res.stars === 2 ? '전선을 밀어냈습니다' : '겨우 버텨냈습니다')
        : '전선이 무너졌습니다');
    var stars = $('resStars').children;
    for (var i = 0; i < 3; i++) stars[i].className = res.win && i < res.stars ? 'on' : '';
    $('resStars').classList.toggle('hidden', endl);
    var rr = $('resRound');
    rr.classList.toggle('hidden', !endl);
    if (endl) {
      rr.innerHTML = (res.win
        ? '최고 <b>' + (S.endlessBest || 0) + '</b>라운드'
        : '도달 <b>' + Math.max(0, (g.round || 1) - 1) + '</b>라운드 · 최고 <b>' + (S.endlessBest || 0) + '</b>라운드') +
        (S.runStreak ? ' · 연승 <b>' + S.runStreak + '</b>' : '');
    }
    var rb = $('resBadges');
    if (rb) {
      var bh = '';
      if (newBadge) bh += '<div class="rb gold">새 배지 — ' + newBadge.name + '</div>';
      else if (endl) {
        var eb2 = badgeFor(S.endlessBest | 0);
        if (eb2) bh += '<div class="rb">보유 배지 — ' + eb2.name + '</div>';
      }
      if (streakLine) bh += '<div class="rb">' + streakLine + '</div>';
      if (res.mode === 'daily') bh += '<div class="rb dim">특수 거점 — ' + D.TYPES[g.stage.dailySpecial || 4].name + '</div>';
      rb.innerHTML = bh;
      rb.classList.toggle('hidden', !bh);
    }
    // battle report: who held the other side, and how they fought
    var rf = $('resFoe');
    if (rf) {
      var me = g.cmdr || D.cmdrOf(S.cmdr);
      var foes = res.foes || [];
      var fh = '';
      if (foes.length) {
        fh = '<div class="rf-row">' +
          '<div class="rf me">' + (ASSETS[me.img] ? '<img src="' + ASSETS[me.img] + '" alt="">' : '') +
          '<b>' + me.name.split(' ').pop() + '</b><span>내 지휘관</span></div>' +
          '<div class="rf-vs">대</div>' +
          foes.map(function (f) {
            var col = (D.FCOL[f.fac] || D.FCOL[2]).main;
            return '<div class="rf foe">' + (ASSETS[f.img] ? '<img src="' + ASSETS[f.img] + '" alt="" style="border-color:' + col + '">' : '') +
              '<b>' + f.name + '</b><span style="color:' + col + '">' + f.pName + '</span></div>';
          }).join('') +
          '</div>' +
          '<div class="rf-note">' + foes.map(function (f) { return '적 ' + f.name + ' · ' + f.pName + ' — ' + f.pDesc; }).join('<br>') + '</div>';
      }
      rf.innerHTML = fh;
      rf.classList.toggle('hidden', !fh);
    }
    var st = g.stage;
    var obj2 = st.star2 ? (st.star2.type === 'time' ? fmtTime(st.star2.v) + ' 안에 승리' : '') : '';
    var obj3 = st.star3 ? (st.star3.type === 'hold' ? '거점 하나도 잃지 않기' : '거점 ' + st.star3.v + '개 이상 보유') : '';
    if (res.mode !== 'campaign') { obj2 = ''; obj3 = ''; }
    $('resObj').innerHTML = (obj2 ? '<div class="' + (res.obj2 ? 'ok' : 'no') + '">' + (res.obj2 ? '★ ' : '☆ ') + obj2 + '</div>' : '') +
      (obj3 ? '<div class="' + (res.obj3 ? 'ok' : 'no') + '">' + (res.obj3 ? '★ ' : '☆ ') + obj3 + '</div>' : '');
    $('resGrid').innerHTML =
      '<div><span>시간</span><b class="num">' + fmtTime(res.time) + '</b></div>' +
      '<div><span>점령</span><b class="num">' + res.captured + '</b></div>' +
      '<div><span>처치</span><b class="num">' + res.kills + '</b></div>' +
      '<div><span>내 거점</span><b class="num">' + res.nodes + '</b></div>' +
      (gained ? '<div class="wide"><span>별</span><b class="num">+' + gained + '</b></div>' : '');
    $('btnNext').textContent = endl ? (res.win ? '다음 라운드' : '확인') : '다음';
    $('btnAgain').classList.toggle('hidden', endl && res.win);
    // a big win can unlock many at once: show the first three and count the rest,
    // so the settlement card always stays one screen tall
    var achHtml = newAch.slice(0, 3).map(function (a) { return '<div class="ach-toast">업적 — ' + a.name + '</div>'; }).join('');
    if (newAch.length > 3) achHtml += '<div class="ach-toast">업적 ' + (newAch.length - 3) + '개 더</div>';
    $('resAch').innerHTML = achHtml;
    UI.show('result');
    if (res.win) { A.sfx.win(); } else { A.sfx.fail(); }
    if (newAch.length) setTimeout(function () { A.sfx.ach(); }, 500);
  }

  function checkAch() {
    var out = [];
    D.ACHS.forEach(function (a) {
      if (S.ach[a.id]) return;
      if ((S.stats[a.stat] || 0) >= a.need) { S.ach[a.id] = 1; out.push(a); }
    });
    if (out.length) save();
    return out;
  }
  UI.checkAch = checkAch;

  UI.next = function () {
    if (!UI.cur) { UI.show('title'); return; }
    if (UI.cur.opts.mode === 'endless' && UI.game && UI.game.over && UI.game.over.win) {
      UI.startEndless((UI.cur.opts.round || 1) + 1, UI.cur.opts.seed0 || 0);
      return;
    }
    if (UI.cur.opts.mode === 'campaign' && UI.game && UI.game.over && UI.game.over.win) {
      var nid = UI.game.over.stageId + 1;
      if (nid <= 12 && stageUnlocked(nid)) { UI.startCampaign(nid); return; }
    }
    UI.quit();
  };

  /* ---------- boot ---------- */
  UI.init = function () {
    load();
    initTitle();
    refreshTitle();
    A.toggleSfx(S.settings.sfx); A.toggleMusic(S.settings.music);
    if (S.settings.music) A.startMusic();
  };

  window.TFUI = UI;
})();
