/* ==== TINY FRONT · main (loop + gestures) ==== */
(function () {
  'use strict';
  var R = window.TFR, E = window.TF, UI = window.TFUI, A = window.TFAUDIO, D = window.TFDATA;
  var cv = document.getElementById('cv');
  var EMPTY = {
    nodes: [], groups: [], shells: [], shots: [], fx: [], runes: [],
    sel: [], hover: null, drag: null, menu: null, layout: null, armed: false,
    skills: { horn: { cd: 0, act: 0 }, bomb: { cd: 0 } }, shake: 0, board: 'board_meadow',
    ratio: 0.5, mods: []
  };
  var down = null, activeId = null;

  function pt(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function game() { return UI.game && !UI.game.over ? UI.game : null; }

  function worldOf(p) {
    var L = R.lay;
    var nx = (p.x - L.px) / L.pw, ny = (p.y - L.py) / L.ph;
    return { x: Math.max(0.02, Math.min(0.98, nx)), y: Math.max(0.02, Math.min(0.98, ny)) };
  }
  function inside(p) {
    var L = R.lay;
    return p.x >= L.px - 6 && p.x <= L.px + L.pw + 6 && p.y >= L.py - 6 && p.y <= L.py + L.ph + 6;
  }

  cv.addEventListener('pointerdown', function (e) {
    A.unlock();
    var g = game();
    if (!g || e.button === 2) return;
    var p = pt(e);
    UI.hideCoach();
    g.pointer = p;

    // menu buttons first
    if (g.menu) {
      var it = R.menuHit(g, p.x, p.y);
      if (it) {
        var n = g.menu.node;
        var ok = false;
        if (it.k === 'up') ok = E.upgrade(n);
        else if (n.type >= 4) ok = E.demolish(n, it.k === 'b' ? 1 : it.k === 't' ? 2 : 3);
        else if (it.k === 'b') ok = E.setType(n, 1);
        else if (it.k === 't') ok = E.setType(n, 2);
        else if (it.k === 'f') ok = E.setType(n, 3);
        if (!ok) {
          if (n.type >= 4) UI.toast((it.k === 'up' && n.level >= 3 ? '이미 최대 레벨입니다' :
            '병력이 모자랍니다 — 철거에는 ' + E.demoCostOf() + '명이 필요합니다'));
          else UI.toast(it.k === 'up' && n.level >= 3 ? '이미 최대 레벨입니다' : '병력이 모자랍니다');
        }
        R.setMenu(g, null);
        return;
      }
      R.setMenu(g, null);
    }

    var node = R.hitNode(g, p.x, p.y);

    if (g.armed) {
      if (inside(p)) {
        var w = worldOf(p);
        E.fireBomb(w.x, w.y);
      } else {
        g.armed = false;
      }
      return;
    }

    if (node && node.owner === 1) {
      activeId = e.pointerId;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { }
      down = { x: p.x, y: p.y, t: performance.now(), node: node, moved: false };
      g.sel = [node];
      g.drag = { node: node, active: false, fx: p.x, fy: p.y };
      e.preventDefault();
      return;
    }
    if (node) {
      g.inspect = node; g.inspectT = 3.2;
      var fc = D.FCOL[node.owner];
      var tt = D.TYPES[node.type] || D.TYPES[0];
      UI.toast(fc.name + ' ' + tt.name + ' · 병력 ' + Math.floor(node.units) + ' · Lv' + node.level +
        (node.type >= 4 ? ' — ' + tt.short : ''), 1800);
      return;
    }
    if (!inside(p)) return;
  });

  cv.addEventListener('pointermove', function (e) {
    var g = game();
    if (!g) return;
    var p = pt(e);
    g.pointer = p;
    if (!down || e.pointerId !== activeId) return;
    if (!down.moved && Math.hypot(p.x - down.x, p.y - down.y) > 10) {
      down.moved = true;
      g.drag.active = true;
    }
    if (g.drag && g.drag.active) {
      g.drag.fx = p.x; g.drag.fy = p.y;
      // sweep-select own nodes
      var hit = R.hitNode(g, p.x, p.y);
      if (hit && hit.owner === 1 && g.sel.indexOf(hit) < 0) g.sel.push(hit);
      // hover target (not one of ours)
      var t = R.hitNode(g, p.x, p.y);
      g.hover = (t && g.sel.indexOf(t) < 0) ? t : null;
    }
    e.preventDefault();
  });

  function endDrag(e) {
    var g = game();
    if (!g || !down) return;
    if (e && e.pointerId !== activeId) return;
    var p = e ? pt(e) : { x: down.x, y: down.y };
    if (g.drag && g.drag.active) {
      var t = R.hitNode(g, p.x, p.y);
      if (t && g.sel.indexOf(t) < 0) {
        E.dispatch(g.sel.slice(), t, g.ratio, true);
      } else if (down.moved) {
        g.sel = []; g.hover = null;
      }
    } else if (!down.moved) {
      // tap own node -> radial menu
      R.setMenu(g, down.node);
      if (down.node.owner === 1) {
        var n = down.node;
        var tips = [];
        tips.push(D.TYPES[n.type].name + ' · 병력 ' + Math.floor(n.units) + ' · Lv' + n.level);
        UI.coach(tips.join(' · ') + (n.type >= 4
          ? ' — 승급하거나, 병력을 내고 일반 건물로 철거할 수 있습니다.'
          : ' — 승급·건물 전환은 동그라미를 누르세요.'), 3200);
      }
    }
    g.sel = []; g.hover = null; g.drag = null; down = null; activeId = null;
    if (e) e.preventDefault();
  }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', function (e) {
    var g = game();
    if (g) { g.sel = []; g.hover = null; g.drag = null; }
    down = null; activeId = null;
  });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* pause on E key, ratios on 1-4 */
  window.addEventListener('keydown', function (e) {
    var g = game();
    if (!g) return;
    if (e.key === 'Escape') { UI.pause(true); }
    if (e.key >= '1' && e.key <= '4') {
      var r = [0.25, 0.5, 0.75, 1][+e.key - 1];
      g.ratio = r; UI.syncRatio();
    }
    if (e.key === 'q' || e.key === 'Q') E.useHorn();
    if (e.key === 'e' || e.key === 'E') E.armBomb();
  });

  window.addEventListener('resize', function () {
    R.resize();
    var g = game();
    if (g && g.menu) R.setMenu(g, g.menu.node);
  });
  window.addEventListener('orientationchange', function () { setTimeout(function () { R.resize(); }, 250); });

  /* ---------- loop ---------- */
  var last = performance.now(), fpsN = 0, fpsT = 0, fpsVal = 0;
  function frame(now) {
    var dt = (now - last) / 1000;
    last = now;
    if (dt > 0.12) dt = 0.12;
    var g = UI.game;
    var playing = g && !g.paused && UI.screen === 'play';
    if (playing) E.update(dt);
    if (g) {
      // Freeze the canvas while a modal (pause / result) covers it: redrawing under a
      // full-screen backdrop blur costs a whole extra composite and nothing changes.
      if (UI.screen === 'play') {
        R.draw(g, playing ? dt : dt * 0.25);
        UI.tickHUD(dt);
      }
    } else {
      R.draw(EMPTY, dt * 0.2);
    }
    fpsN++; fpsT += dt;
    if (fpsT > 0.5) { fpsVal = fpsN / fpsT; fpsN = 0; fpsT = 0; }
    requestAnimationFrame(frame);
  }

  /* ---------- boot ---------- */
  R.init(cv);
  UI.init();
  window.TFDBG = {
    state: function () { return E.state(); },
    game: function () { return UI.game; },
    nodePos: function (i) { var n = UI.game.nodes[i]; return R.nodePos(n); },
    layout: function () { return R.lay; },
    spRange: function (t) { return R.spRange(t); },
    personas: function () { return UI.game ? UI.game.aiP : {}; },
    spawn: function (type, fac) {
      var G = UI.game; if (!G) return null;
      var base = G.nodes[G.nodes.length - 1];
      G.nodes.push({ id: G.nodes.length, x: base.x, y: base.y, owner: fac || 2, units: 20, level: 1, type: type || 4, ruin: false, hitT: 0, turretT: 1 });
      return G.nodes.length - 1;
    },
    fps: function () { return fpsVal; },
    dbg: function () { return R.dbg; },
    ready: function () { return R.ready; },
    start: function (id) { UI.startCampaign(id); },
    endless: function (r, seed) { UI.startEndless(r || 1, seed || 12345); },
    resume: function () { return UI.resumeRun(); },
    hasRun: function () { return !!UI.hasRun(); },
    runSave: function () { try { return JSON.parse(localStorage.getItem('tinyfront_run_v1') || 'null'); } catch (e) { return null; } },
    setCmdr: function (k) { UI.S.cmdr = k; },
    assets: function () { return Object.keys(window.TF_ASSETS || {}); },
    save: function () { return JSON.parse(JSON.stringify(UI.S)); }
  };
  requestAnimationFrame(frame);
})();
