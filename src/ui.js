/* ==== TINY FRONT · UI / save ==== */
(function () {
  'use strict';
  var D = window.TFDATA, A = window.TFAUDIO;
  var ASSETS = window.TF_ASSETS || {};
  var KEY = 'tinyfront_save_v1';
  var S = {
    v: 1, stars: 0, spent: 0, up: { grow: 0, march: 0, start: 0, def: 0, bomb: 0 },
    cleared: {}, best: {}, ach: {}, stats: D.blankStats(),
    settings: { sfx: true, music: true }, daily: {}, tutorial: 0, seen: {}
  };
  var UI = { S: S, screen: 'title', cur: null };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }); };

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
  }
  UI.starBal = function () { return S.stars; };

  /* ---------- screens ---------- */
  var SCREENS = ['title', 'campaign', 'hq', 'codex', 'skirmish', 'daily', 'pause', 'result'];
  UI.show = function (name) {
    SCREENS.forEach(function (s) {
      var el = $('scr-' + s);
      if (el) el.classList.toggle('show', s === name);
    });
    $('hud').classList.toggle('hidden', !(name === 'play'));
    UI.screen = name;
    if (name === 'title') { A.setMood('meadow'); A.startMusic(); }
  };
  UI.show('title');

  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._h);
    toast._h = setTimeout(function () { t.classList.remove('on'); }, ms || 1900);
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
    $('goHQ').onclick = function () { A.sfx.click(); renderHQ(); UI.show('hq'); };
    $('goCodex').onclick = function () { A.sfx.click(); renderCodex(); UI.show('codex'); };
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
    $('dailySub').textContent = done ? '오늘 최고 ' + '★'.repeat(done) : '매일 새 전장';
  }
  UI.refreshTitle = refreshTitle;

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
    if (el) el.innerHTML = img(mp.board) + '<div><b>' + D.CONTS[mp.cont].name + '</b><span>거점 ' + mp.nodes.length + ' · 내 ' +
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
    $('dailyMap').innerHTML = img(dm.board) + '<div><b>' + boardName + '</b><span>거점 ' + dm.nodes.length + ' · 적 ' + (dm.threeWay ? 2 : 1) + '세력</span></div>';
    var html = '';
    dm.mods.forEach(function (k) {
      var m = D.MODS.filter(function (x) { return x.key === k; })[0];
      html += '<div class="mod"><b>' + m.name + '</b><span>' + m.desc + '</span></div>';
    });
    $('dailyMods').innerHTML = html;
    var best = S.daily[dm.dateStr];
    $('dailyBest').textContent = best ? '오늘 최고 ' + '★'.repeat(best) + ' · 승리하면 별 2개' : '오늘 첫 도전 · 승리하면 별 2개';
    $('startDaily').onclick = function () { A.sfx.click(); UI.startFree(D.dailyMap(), 'daily'); };
  }
  function diffName(d) { return d === 'easy' ? '보통' : d === 'hard' ? '격전' : '어려움'; }

  /* ---------- play launch ---------- */
  UI.startCampaign = function (id) {
    var st = D.STAGES.filter(function (s) { return s.id === id; })[0];
    UI.launch(st, { mode: 'campaign', up: copyUp(), stats: S.stats });
  };
  UI.startFree = function (st, mode) {
    UI.launch(st, { mode: mode, up: copyUp(), stats: S.stats, mods: st.mods || [], diff: st.diff || 'normal' });
  };
  function copyUp() { var o = {}; for (var k in S.up) o[k] = S.up[k]; return o; }
  UI.launch = function (stage, opts) {
    UI.cur = { stage: stage, opts: opts };
    var g = window.TF.start(stage, opts);
    g.onEvent = onGameEvent;
    UI.game = g;
    A.setMood(stage.cont === 0 ? 'meadow' : stage.cont === 1 ? 'snow' : 'volcano');
    A.startMusic();
    $('hudStage').textContent = stage.name + (stage.free ? '' : ' · ' + D.CONTS[stage.cont].name.slice(0, 2));
    $('hud').classList.remove('hidden');
    UI.show('play');
    UI.syncRatio();
    syncHUD(true);
    if (!S.seen) S.seen = {};
    if (stage.tip && !S.seen[stage.id]) {
      coach(stage.tip, 5400);
      if (!stage.free) { S.seen[stage.id] = 1; save(); }
    }
  };
  UI.restart = function () {
    if (!UI.cur) return;
    UI.launch(UI.cur.stage, UI.cur.opts);
  };
  UI.quit = function () {
    UI.show(UI.cur && UI.cur.opts.mode === 'campaign' ? 'campaign' : 'title');
    if (UI.screen === 'campaign') renderCampaign(); else refreshTitle();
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
    return '<span>시간 <b class="num">' + fmtTime(g.t) + '</b></span><span>내 거점 <b class="num">' + own + '</b></span>' +
      '<span>점령 <b class="num">' + g.captured + '</b></span><span>처치 <b class="num">' + g.kills + '</b></span>';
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
    // objectives
    var st = g.stage;
    var foe = g.nodes.filter(function (n) { return n.owner === 2 || n.owner === 3; }).length;
    var o2 = '<span class="ob foe">적 거점 ' + foe + '</span>', o3 = '';
    if (st.star2 && st.star2.type === 'time' && g.mode === 'campaign') {
      var left = Math.max(0, st.star2.v - g.t);
      var ok = g.t <= st.star2.v;
      o2 += '<span class="ob' + (ok ? '' : ' bad') + '">⏱ ' + (ok ? fmtTime(left) + ' 안에' : '시간 초과') + '</span>';
    }
    if (st.star3 && g.mode === 'campaign') {
      if (st.star3.type === 'hold') o3 = '<span class="ob' + (g.lost ? ' bad' : '') + '">' + (g.lost ? '거점 ' + g.lost + '개 잃음' : '거점 사수') + '</span>';
      else {
        var own = g.nodes.filter(function (n) { return n.owner === 1; }).length;
        o3 = '<span class="ob' + (own >= st.star3.v ? '' : '') + '">거점 ' + own + '/' + st.star3.v + '</span>';
      }
    }
    if (g.press > 1) o2 = '<span class="ob rush">총력전 ×' + g.press.toFixed(1) + '</span>' + o2;
    if (g.mode !== 'campaign') o2 = '<span class="ob">' + (g.mode === 'daily' ? '오늘의 전선' : '자유 대전') + '</span>' + o2;
    $('objChips').innerHTML = o2 + o3;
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
  var achT = 0;
  UI.tickHUD = function (dt) {
    hudT += dt; if (hudT > 0.12) { hudT = 0; syncHUD(); }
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
      case 'clash': A.sfx.clash(); break;
      case 'capture': A.sfx.capture(); break;
      case 'lostNode': A.sfx.captured(); toast('거점을 빼앗겼습니다'); break;
      case 'upgrade': A.sfx.upgrade(); S.stats.builds = (S.stats.builds || 0) + 1; break;
      case 'build': A.sfx.build(); S.stats.builds = (S.stats.builds || 0) + 1; break;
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
    var gained = 0, extra = '';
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
      }
    } else {
      if (res.win) { gained = 1 + (res.time <= 120 ? 1 : 0); S.stats.skirmishWins = (S.stats.skirmishWins || 0) + 1; }
    }
    if (res.win) {
      S.stats.wins = (S.stats.wins || 0) + 1;
      if (res.lost === 0) S.stats.noLossWins = (S.stats.noLossWins || 0) + 1;
      if (res.time <= 60) S.stats.fastWins = (S.stats.fastWins || 0) + 1;
      if (g.threeWay) S.stats.threeWayWins = (S.stats.threeWayWins || 0) + 1;
      S.best[bestKey] = Math.max(S.best[bestKey] || 0, res.stars);
      S.stars += gained;
    }
    recount();
    var newAch = checkAch();
    save();
    // result UI
    $('resK').textContent = res.win ? '승리' : '패배';
    $('resK').className = 'res-k ' + (res.win ? 'win' : 'lose');
    $('resTitle').textContent = res.win
      ? (res.stars === 3 ? '완벽한 전선입니다' : res.stars === 2 ? '전선을 밀어냈습니다' : '겨우 버텨냈습니다')
      : '전선이 무너졌습니다';
    var stars = $('resStars').children;
    for (var i = 0; i < 3; i++) stars[i].className = res.win && i < res.stars ? 'on' : '';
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
    $('resAch').innerHTML = newAch.map(function (a) { return '<div class="ach-toast">업적 — ' + a.name + '</div>'; }).join('');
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
