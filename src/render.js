/* ==== TINY FRONT · render ==== */
(function () {
  'use strict';
  var D = window.TFDATA;
  var R = {
    cv: null, ctx: null, w: 0, h: 0, dpr: 1,
    imgs: {}, tint: {}, t: 0, lay: null, ready: 0,
    dbg: { slow: 0, scan: 0, demo: 0, impact: 0 }
  };
  var ASSETS = window.TF_ASSETS || {};
  var NAMES = Object.keys(ASSETS);
  var FONT = '"BHS", system-ui, -apple-system, "Malgun Gothic", sans-serif';
  var NUM = '700 {S}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  R.init = function (cv) {
    R.cv = cv; R.ctx = cv.getContext('2d', { alpha: false });
    NAMES.forEach(function (k) {
      var im = new Image();
      im.onload = function () { R.ready++; };
      im.src = ASSETS[k];
      R.imgs[k] = im;
    });
    R.resize();
  };

  R.bg = null; R.bgKey = '';

  R.resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    // cap the backing store on very large viewports: a 2560x1600 software canvas
    // drops frames in scenes with many sprites, and the difference is invisible.
    var areaCap = Math.sqrt(2800000 / Math.max(1, w * h));
    if (dpr > areaCap) dpr = Math.max(1, areaCap);
    R.w = w; R.h = h; R.dpr = dpr;
    R.cv.width = Math.round(w * dpr); R.cv.height = Math.round(h * dpr);
    R.cv.style.width = w + 'px'; R.cv.style.height = h + 'px';
    R.bg = null; R.bgKey = '';
    R.computeLayout();
  };

  R.buildBg = function (G) {
    var key = (G.stage ? G.stage.id : 'x') + ':' + (G.seed || 0) + ':' + G.board + ':' + R.w + 'x' + R.h;
    if (R.bg && R.bgKey === key) return R.bg;
    var c = document.createElement('canvas');
    c.width = Math.round(R.w * R.dpr); c.height = Math.round(R.h * R.dpr);
    var x = c.getContext('2d');
    x.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    drawTable(x, R.lay);
    drawBoard(x, R.lay, R.imgs[G.board || 'board_meadow'], 0);
    // scenery is baked into the static layer
    props(G).forEach(function (pr) { drawProp(x, pr); });
    R.bg = c; R.bgKey = key;
    return c;
  };

  R.computeLayout = function () {
    var w = R.w, h = R.h;
    var portrait = h >= w * 1.02;
    var tbEl = document.querySelector('#hud .tb');
    var tbH = (tbEl && tbEl.offsetHeight) ? tbEl.offsetHeight : 0;
    var top = portrait ? Math.max(78, tbH + 24) : Math.max(54, tbH + 16);
    var bot = portrait ? 138 : 96;
    var pad = portrait ? 8 : 14;
    var bw = Math.min(w - pad * 2, portrait ? 9999 : 1220);
    var bh = h - top - bot;
    var bx = (w - bw) / 2, by = top;
    if (portrait && bh > 880) { bh = 880; by = top + (h - top - bot - bh) / 2; }
    var padIn = Math.max(18, Math.min(bw, bh) * 0.09);
    var px = bx + padIn, py = by + padIn, pw = bw - padIn * 2, ph = bh - padIn * 2;
    var minDim = Math.min(pw, ph);
    R.lay = {
      portrait: portrait, bx: bx, by: by, bw: bw, bh: bh,
      px: px, py: py, pw: pw, ph: ph, minDim: minDim,
      nodeR: Math.max(20, Math.min(46, minDim * 0.105)),
      unitH: Math.max(16, Math.min(42, minDim * 0.092)),
      speed: Math.max(minDim * 0.285, pw * 0.16),
      turretRange: minDim * 0.46
    };
    return R.lay;
  };

  R.relayout = function () {
    R.computeLayout();
    R.bg = null; R.bgKey = '';
    return R.lay;
  };

  R.mapX = function (nx) { var L = R.lay; return L.px + nx * L.pw; };
  R.mapY = function (ny) { var L = R.lay; return L.py + ny * L.ph; };
  R.nodePos = function (n) { return { x: R.mapX(n.x), y: R.mapY(n.y), r: R.lay.nodeR }; };
  R.spRange = function (type) {
    // battery reach is a screen-space circle; depot/watch zones are board rectangles drawn as ovals
    var L = R.lay;
    if (type === 4) return L.minDim * 0.50;
    return L.minDim * (type === 5 ? 0.32 : 0.34);
  };
  R.spZone = function (type) {
    var L = R.lay;
    return { rx: (type === 5 ? 0.32 : 0.34) * L.pw, ry: (type === 5 ? 0.32 : 0.34) * L.ph };
  };

  /* --- tinted sprites (faction colors for units) --- */
  var SNOW_BLUE = { main: '#1a4fd6', dark: '#08235f', light: '#f2f7ff' };
  R.fcolOf = function (G, fac) {
    if (fac === 1 && G && G.board === 'board_snow') return SNOW_BLUE;
    return D.FCOL[fac] || D.FCOL[0];
  };
  R.tinted = function (name, fac, board) {
    var snow = board === 'board_snow' && fac === 1;
    var key = name + ':' + fac + (snow ? ':snow' : '');
    if (R.tint[key]) return R.tint[key];
    var im = R.imgs[name];
    if (!im || !im.complete || !im.width) return null;
    var c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    var x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    var col = snow ? SNOW_BLUE.main : (D.FCOL[fac] ? D.FCOL[fac].main : '#888');
    x.globalCompositeOperation = 'color';
    x.globalAlpha = snow ? 0.96 : 0.85;
    x.fillStyle = col;
    x.fillRect(0, 0, c.width, c.height);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'source-over';
    R.tint[key] = c;
    return c;
  };

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function cover(ctx, im, dx, dy, dw, dh) {
    var s = Math.max(dw / im.width, dh / im.height);
    var sw = dw / s, sh = dh / s;
    var sx = (im.width - sw) / 2, sy = (im.height - sh) / 2;
    ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  function roundRectPath(ctx, x, y, w, h, r) { rr(ctx, x, y, w, h, r); }

  /* --- board & table --- */
  function drawTable(ctx, L) {
    var g = ctx.createRadialGradient(R.w / 2, R.h * 0.45, R.h * 0.1, R.w / 2, R.h * 0.5, Math.max(R.w, R.h) * 0.8);
    g.addColorStop(0, '#4a3320');
    g.addColorStop(1, '#21150d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, R.w, R.h);
    // subtle wood grain lines
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = '#000';
    for (var i = 0; i < 26; i++) {
      var y = (i * 53 + R.t * 6) % (R.h + 40) - 20;
      ctx.beginPath();
      ctx.moveTo(-10, y);
      for (var x = 0; x < R.w + 40; x += 40) ctx.lineTo(x, y + Math.sin((x + i * 30) * 0.01) * 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoard(ctx, L, boardImg, dt) {
    var x = L.bx, y = L.by, w = L.bw, h = L.bh;
    ctx.save();
    // shadow under board
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#5a3d26';
    roundRectPath(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.restore();

    // wooden rim
    var rg = ctx.createLinearGradient(x, y, x, y + h);
    rg.addColorStop(0, '#8a6039'); rg.addColorStop(0.08, '#6d4a2c');
    rg.addColorStop(0.92, '#5d3f26'); rg.addColorStop(1, '#3a2717');
    ctx.fillStyle = rg;
    roundRectPath(ctx, x, y, w, h, 18);
    ctx.fill();

    // felt inset
    var inset = 9;
    var ix = x + inset, iy = y + inset, iw = w - inset * 2, ih = h - inset * 2;
    ctx.save();
    roundRectPath(ctx, ix, iy, iw, ih, 12);
    ctx.clip();
    if (boardImg && boardImg.complete && boardImg.width) {
      cover(ctx, boardImg, ix, iy, iw, ih);
    } else {
      ctx.fillStyle = '#5f7d4c'; ctx.fillRect(ix, iy, iw, ih);
    }
    // lighting: warm top-left, shade at bottom
    var lg = ctx.createLinearGradient(ix, iy, ix + iw * 0.3, iy + ih);
    lg.addColorStop(0, 'rgba(255,236,200,.16)');
    lg.addColorStop(0.5, 'rgba(255,236,200,0)');
    lg.addColorStop(1, 'rgba(20,10,0,.28)');
    ctx.fillStyle = lg; ctx.fillRect(ix, iy, iw, ih);
    var vg = ctx.createRadialGradient(ix + iw / 2, iy + ih / 2, Math.min(iw, ih) * 0.2, ix + iw / 2, iy + ih / 2, Math.max(iw, ih) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.34)');
    ctx.fillStyle = vg; ctx.fillRect(ix, iy, iw, ih);
    ctx.restore();
    // rim highlight + inner shadow
    ctx.strokeStyle = 'rgba(255,220,170,.25)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, x + 1, y + 1, w - 2, h - 2, 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.42)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, ix + 1, iy + 1, iw - 2, ih - 2, 11);
    ctx.stroke();
  }

  /* --- board props (miniature scenery) --- */
  R.propCache = { key: null, list: [] };
  function props(G) {
    var key = (G.stage && G.stage.id) + ':' + G.seed;
    if (R.propCache.key === key) return R.propCache.list;
    var rnd = D.mulberry32(((G.seed || 1) * 977 + 13) >>> 0);
    var names = ['prop_tree', 'prop_rocks', 'prop_bush', 'prop_tree', 'prop_rocks', 'prop_bush', 'prop_dice', 'prop_rocks'];
    var list = [];
    for (var i = 0; i < 9; i++) {
      var x, y, ok = false, tries = 0;
      while (tries++ < 24) {
        x = 0.045 + rnd() * 0.91; y = 0.045 + rnd() * 0.91;
        ok = true;
        for (var j = 0; j < G.nodes.length; j++) {
          var n = G.nodes[j];
          if (Math.hypot(n.x - x, (n.y - y) * 0.75) < 0.185) { ok = false; break; }
        }
        if (ok) break;
      }
      if (!ok) continue;
      list.push({ x: x, y: y, n: names[i % names.length], s: 0.72 + rnd() * 0.5, flip: rnd() < 0.5 });
    }
    R.propCache = { key: key, list: list };
    return list;
  }

  function drawProp(ctx, pr) {
    var im = R.imgs[pr.n];
    if (!im || !im.complete || !im.width) return;
    var h = R.lay.unitH * 1.85 * pr.s * (pr.n === 'prop_dice' ? 0.75 : 1);
    var w = h * (im.width / im.height);
    var x = R.mapX(pr.x), y = R.mapY(pr.y);
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,4,.2)';
    ctx.beginPath(); ctx.ellipse(x, y + h * 0.06, w * 0.42, h * 0.1, 0, 0, 6.2832); ctx.fill();
    if (pr.flip) { ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -h, w, h); }
    else ctx.drawImage(im, x - w / 2, y - h, w, h);
    ctx.restore();
  }

  /* --- runes --- */
  function drawRunes(ctx, G) {
    var t = R.t;
    var icon = R.imgs.icon_rune;
    (G.runes || []).forEach(function (r) {
      var x = R.mapX(r.x), y = R.mapY(r.y), rad = r.r * R.lay.minDim;
      ctx.save();
      ctx.translate(x, y);
      var pulse = 0.55 + Math.sin(t * 2.2) * 0.2;
      var g = ctx.createRadialGradient(0, 0, rad * 0.1, 0, 0, rad * 1.05);
      g.addColorStop(0, 'rgba(255,220,130,' + (0.55 * pulse) + ')');
      g.addColorStop(0.55, 'rgba(255,176,70,' + (0.28 * pulse) + ')');
      g.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rad * 1.05, 0, 6.2832); ctx.fill();
      // rotating dash ring
      ctx.save();
      ctx.rotate(t * 0.45);
      ctx.strokeStyle = 'rgba(255,214,140,' + (0.55 + 0.25 * Math.sin(t * 2.2)) + ')';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.arc(0, 0, rad * 0.94, 0, 6.2832); ctx.stroke();
      ctx.restore();
      // rune tablet
      if (icon && icon.complete && icon.width) {
        var ih = rad * 1.35, iw = ih * (icon.width / icon.height);
        ctx.globalAlpha = 0.92;
        ctx.drawImage(icon, -iw / 2, -ih / 2, iw, ih);
        ctx.globalAlpha = 1;
      }
      // rising motes
      for (var i = 0; i < 3; i++) {
        var ph = (t * 0.6 + i * 0.33) % 1;
        var a = i * 2.1;
        ctx.globalAlpha = (1 - ph) * 0.7;
        ctx.fillStyle = '#ffe2a4';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rad * 0.55, -ph * rad * 0.9 + rad * 0.2, 2.2, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    });
  }

  /* --- nodes --- */
  function spriteFor(n) {
    var t = D.TYPES[n.type] || D.TYPES[0];
    var lv = Math.max(1, Math.min(3, n.level | 0));
    return t.sprite + lv;
  }

  function drawFlag(ctx, x, y, col, t, scale, back, plant) {
    var h = 26 * scale, w = 15 * scale;
    if (plant != null) {
      var k = Math.max(0, Math.min(1, plant));
      var pop = 1.45 - 0.45 * k;           // slams in big, settles to the normal flag
      scale *= pop;
      h = 26 * scale; w = 15 * scale;
      y -= (1 - k) * (1 - k) * 34;         // drops onto the base
    }
    ctx.save();
    ctx.translate(x, y);
    if (back) {
      // pale backing flag: keeps a blue banner readable on the snow board
      var swayB = Math.sin(t * 3 + x * 0.05) * 2 * scale;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(w + 2.6 * scale + swayB, -h + 5 * scale);
      ctx.lineTo(0, -h + 11 * scale + 2.2 * scale);
      ctx.closePath();
      ctx.fillStyle = back;
      ctx.fill();
    }
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h); ctx.stroke();
    var sway = Math.sin(t * 3 + x * 0.05) * 2 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w + sway, -h + 5 * scale);
    ctx.lineTo(0, -h + 11 * scale);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = back ? 'rgba(8,22,60,.55)' : 'rgba(0,0,0,.35)';
    ctx.lineWidth = (back ? 1.4 : 1) * scale;
    ctx.stroke();
    ctx.restore();
  }

  /* small brass badge that marks a battlefield-only site at a glance */
  function drawSpBadge(ctx, x, y, rad, type) {
    var col = type === 4 ? '#ffb072' : type === 5 ? '#ffd166' : '#9fe8f5';
    ctx.save();
    ctx.fillStyle = 'rgba(24,15,6,.82)';
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4;
    if (type === 4) {            // shell
      ctx.beginPath();                            //
      ctx.moveTo(x - rad * 0.15, y + rad * 0.42);
      ctx.quadraticCurveTo(x - rad * 0.55, y - rad * 0.1, x + rad * 0.05, y - rad * 0.28);
      ctx.quadraticCurveTo(x + rad * 0.6, y - rad * 0.12, x + rad * 0.34, y + rad * 0.42);
      ctx.closePath(); ctx.fill();
    } else if (type === 5) {     // crate
      var s = rad * 0.62;
      ctx.strokeRect(x - s / 2, y - s / 2, s, s);
      ctx.beginPath(); ctx.moveTo(x - s / 2, y - s / 2); ctx.lineTo(x + s / 2, y + s / 2);
      ctx.moveTo(x + s / 2, y - s / 2); ctx.lineTo(x - s / 2, y + s / 2); ctx.stroke();
    } else {                     // eye
      ctx.beginPath();
      ctx.moveTo(x - rad * 0.6, y);
      ctx.quadraticCurveTo(x, y - rad * 0.52, x + rad * 0.6, y);
      ctx.quadraticCurveTo(x, y + rad * 0.52, x - rad * 0.6, y);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, rad * 0.18, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  function drawNode(ctx, G, n) {
    var p = R.nodePos(n), r = p.r;
    var im = R.imgs[spriteFor(n)];
    var fc = R.fcolOf(G, n.owner);
    var snowBlue = G.board === 'board_snow' && n.owner === 1;
    var t = R.t;

    // base shadow
    ctx.save();
    ctx.fillStyle = snowBlue ? 'rgba(14,30,80,.34)' : 'rgba(20,12,4,.30)';
    ctx.beginPath();
    ctx.ellipse(p.x + r * 0.06, p.y + r * 0.72, r * (snowBlue ? 1.02 : 0.95), r * 0.34, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();

    // faction base ring
    if (n.owner !== 0) {
      ctx.save();
      if (snowBlue) {   // dark bed + ice highlight under the blue ring so it reads on white snow
        ctx.strokeStyle = 'rgba(7,22,62,.72)';
        ctx.lineWidth = Math.max(5.6, r * 0.2);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + r * 0.68, r * 0.79, r * 0.265, 0, 0, 6.2832);
        ctx.stroke();
      }
      ctx.strokeStyle = fc.main;
      ctx.lineWidth = Math.max(snowBlue ? 3.4 : 2.2, r * (snowBlue ? 0.12 : 0.095));
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + r * 0.68, r * 0.78, r * 0.26, 0, 0, 6.2832);
      ctx.stroke();
      ctx.globalAlpha = snowBlue ? 1 : 0.3;
      ctx.strokeStyle = fc.light;
      ctx.lineWidth = Math.max(1, r * (snowBlue ? 0.055 : 0.035));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + r * 0.67, r * 0.84, r * 0.29, 0, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(60,50,38,.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + r * 0.66, r * 0.82, r * 0.28, 0, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
    }

    // special outpost aura: a faint base glow marks a site worth fighting for
    if (n.type >= 4) {
      ctx.save();
      var aura = n.type === 4 ? '255,150,90' : n.type === 5 ? '255,205,110' : '130,218,238';
      var pulse = 0.5 + 0.5 * Math.sin(t * 2.3 + n.id * 1.7);
      var ag = ctx.createRadialGradient(p.x, p.y + r * 0.24, r * 0.15, p.x, p.y + r * 0.24, r * 1.42);
      ag.addColorStop(0, 'rgba(' + aura + ',' + (0.10 + 0.07 * pulse) + ')');
      ag.addColorStop(1, 'rgba(' + aura + ',0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.24, r * 1.42, r * 0.98, 0, 0, 6.2832); ctx.fill();
      ctx.restore();
    }

    // a watchtower that has spotted an enemy column sweeps its radius on the board
    var scanning = false;
    if (n.type === 6 && n.owner !== 0 && G.groups && G.groups.length) {
      var reach = R.lay.minDim * 0.34;
      for (var gi = 0; gi < G.groups.length; gi++) {
        var gg = G.groups[gi];
        if (gg.owner === n.owner) continue;
        var gpz = R.nodePos(gg);
        if (Math.hypot(gpz.x - p.x, gpz.y - p.y) <= reach) { scanning = true; break; }
      }
    }
    if (scanning) {
      var mz = R.spZone(6);
      R.dbg.scan++;
      ctx.save();
      var sp2 = 0.55 + 0.25 * Math.sin(t * 3.2);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, mz.rx, mz.ry, 0, 0, 6.2832);
      ctx.fillStyle = 'rgba(116,212,242,' + (0.07 + 0.04 * Math.sin(t * 3.2)) + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(150,232,250,' + sp2 + ')';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([13, 11]); ctx.lineDashOffset = -t * 42;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, mz.rx, mz.ry, 0, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }

    // sprite
    if (im && im.complete && im.width) {
      var ih = r * 2.32, iw = ih * (im.width / im.height);
      if (snowBlue) {
        ctx.save();
        ctx.shadowColor = 'rgba(9,22,64,.55)';
        ctx.shadowBlur = 7; ctx.shadowOffsetY = 2;
        ctx.drawImage(im, p.x - iw / 2, p.y + r * 0.62 - ih, iw, ih);
        ctx.restore();
      }
      ctx.drawImage(im, p.x - iw / 2, p.y + r * 0.62 - ih, iw, ih);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = fc.main;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.8, 0, 6.2832); ctx.fill();
    }

    // special outpost badge
    if (n.type >= 4) {
      drawSpBadge(ctx, p.x - r * 0.92, p.y - r * 0.95, Math.max(7.5, r * 0.3), n.type);
      if (scanning) {
        ctx.save();
        ctx.strokeStyle = 'rgba(160,238,255,' + (0.55 + 0.35 * Math.sin(t * 6)) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x - r * 0.92, p.y - r * 0.95, Math.max(7.5, r * 0.3) + 4 + 2 * Math.sin(t * 6), 0, 6.2832);
        ctx.stroke();
        ctx.restore();
      }
    }

    // banner flag
    if (n.owner !== 0) {
      var pk = n.plant > 0 ? 1 - n.plant / 0.5 : null;
      drawFlag(ctx, p.x - r * 0.78, p.y - r * 0.12, fc.main, t, r / 34, snowBlue ? '#f6faff' : '', pk);
      if (n.plant > 0.22) {   // dust ring when the pole hits the base
        ctx.save();
        ctx.globalAlpha = Math.min(1, (n.plant - 0.22) * 3.4);
        ctx.strokeStyle = '#ffe6a3';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x - r * 0.78, p.y - r * 0.12, r * 0.62, r * 0.22, 0, 0, 6.2832);
        ctx.stroke();
        ctx.restore();
      }
    }

    // ruin marker
    if (n.ruin) {
      var ri = R.imgs.ruin;
      if (ri && ri.complete) {
        var rs = r * 0.85;
        ctx.globalAlpha = 0.92;
        ctx.drawImage(ri, p.x + r * 0.42, p.y + r * 0.32, rs, rs * (ri.height / ri.width));
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(255,214,120,.28)';
      ctx.beginPath(); ctx.arc(p.x + r * 0.84, p.y + r * 0.72, r * 0.38, 0, 6.2832); ctx.fill();
    }

    // selected ring
    if (G.sel.indexOf(n) >= 0) {
      ctx.save();
      ctx.strokeStyle = '#ffe6a3';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.75 + Math.sin(t * 8) * 0.2;
      ctx.beginPath(); ctx.arc(p.x, p.y + r * 0.18, r * 1.18, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    // target ring
    if (G.hover === n) {
      ctx.save();
      ctx.strokeStyle = '#fff3cf';
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(p.x, p.y + r * 0.2, r * 1.3 + Math.sin(t * 10) * 2, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,.5)';
      ctx.lineWidth = 10;
      ctx.globalAlpha = 0.25;
      ctx.beginPath(); ctx.arc(p.x, p.y + r * 0.2, r * 1.34, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    // capture / hammering: a warm rim, so the hit reads as a strike, not a blue wash
    if (n.hitT > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, n.hitT * 2.2);
      ctx.strokeStyle = '#ffe6a3';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(p.x, p.y + r * 0.12, r * 1.02, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }

    // unit count pill
    var num = Math.floor(n.units);
    var label = String(num);
    var fs = Math.max(11, Math.min(18, r * 0.62));
    ctx.save();
    ctx.font = NUM.replace('{S}', fs);
    var tw = ctx.measureText(label).width;
    var pw = tw + fs * 1.15, ph = fs * 1.5;
    var bx = p.x - pw / 2, byy = p.y + r * 0.86;
    // keep pill inside board
    var L = R.lay;
    bx = Math.max(L.bx + 4, Math.min(L.bx + L.bw - pw - 4, bx));
    byy = Math.min(L.by + L.bh - ph - 4, byy);
    ctx.fillStyle = 'rgba(24,14,4,.22)';
    rr(ctx, bx, byy + 2, pw, ph, ph * 0.42); ctx.fill();
    ctx.fillStyle = n.owner === 0 ? 'rgba(246,236,216,.95)' : 'rgba(255,250,238,.98)';
    rr(ctx, bx, byy, pw, ph, ph * 0.42); ctx.fill();
    ctx.strokeStyle = n.owner === 0 ? 'rgba(90,78,62,.5)' : fc.main;
    ctx.lineWidth = 2;
    rr(ctx, bx, byy, pw, ph, ph * 0.42); ctx.stroke();
    ctx.fillStyle = '#241a10';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + pw / 2, byy + ph / 2 + 0.5);
    // level pips
    var pr = fs * 0.17, gap = fs * 0.52;
    var startX = bx + pw / 2 - gap * (n.level - 1) / 2;
    for (var i = 0; i < n.level; i++) {
      ctx.beginPath();
      ctx.arc(startX + i * gap, byy + 2, pr, 0, 6.2832);
      ctx.fillStyle = '#c8962c';
      ctx.fill();
    }
    ctx.restore();

    // range rings: turret fire, siege battery, depot supply, watch shield
    var inspected = (G.inspect === n && G.inspectT > 0) || (G.menu && G.menu.node === n) || G.hover === n;
    var showRange = G.sel.indexOf(n) >= 0 || inspected;
    if (n.type !== 0 && showRange && (n.type === 2 || n.type >= 4)) {
      var rad = n.type === 2 ? R.lay.turretRange : R.spRange(n.type);
      var zone = n.type >= 5 ? R.spZone(n.type) : null;
      var ringCol = n.type === 2 ? 'rgba(255,190,120,.42)' :
        n.type === 4 ? 'rgba(255,150,90,.48)' : n.type === 5 ? 'rgba(255,205,110,.46)' : 'rgba(130,218,238,.5)';
      ctx.save();
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      if (zone) ctx.ellipse(p.x, p.y, zone.rx, zone.ry, 0, 0, 6.2832);
      else ctx.arc(p.x, p.y, rad, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
      if (n.owner !== 0 && n.type >= 5) {
        ctx.save();
        G.nodes.forEach(function (o) {
          if (o === n || o.owner !== n.owner) return;
          var q = R.nodePos(o);
          if (Math.hypot(o.x - n.x, o.y - n.y) > (n.type === 5 ? 0.32 : 0.34)) return;
          ctx.strokeStyle = n.type === 5 ? 'rgba(255,205,110,.5)' : 'rgba(130,218,238,.5)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 5]);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          if (n.type === 6) {
            ctx.strokeStyle = 'rgba(150,228,245,.75)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([]);
            ctx.beginPath(); ctx.arc(q.x, q.y + q.r * 0.15, q.r * 1.1, -2.5, -0.65); ctx.stroke();
          }
        });
        ctx.restore();
      }
    }
  }

  function drawSlowTag(ctx, x, y, rad, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(9,26,40,.8)';
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(130,224,252,' + (0.7 + 0.3 * Math.sin(t * 5)) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.stroke();
    // hourglass: the column is being dragged down
    ctx.fillStyle = '#a9ecff';
    ctx.fillRect(x - rad * 0.46, y - rad * 0.46, rad * 0.92, rad * 0.18);
    ctx.fillRect(x - rad * 0.46, y + rad * 0.28, rad * 0.92, rad * 0.18);
    ctx.beginPath();
    ctx.moveTo(x - rad * 0.4, y - rad * 0.32);
    ctx.lineTo(x + rad * 0.4, y - rad * 0.32);
    ctx.lineTo(x, y + rad * 0.02);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - rad * 0.4, y + rad * 0.32);
    ctx.lineTo(x + rad * 0.4, y + rad * 0.32);
    ctx.lineTo(x, y - rad * 0.02);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* --- marching groups --- */
  function drawGroup(ctx, G, g) {
    var L = R.lay;
    var x = R.mapX(g.x), y = R.mapY(g.y);
    var dx = g.tx - g.x, dy = g.ty - g.y;
    var len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len;
    var px = -uy, py = ux;
    var n = Math.max(3, Math.min(18, Math.ceil(g.n / 3.2)));
    var sp = L.unitH * (g.engaged ? 0.46 : 0.6);
    var bob = Math.sin(R.t * (g.engaged ? 13 : 9) + g.seed) * L.unitH * (g.engaged ? 0.09 : 0.06);
    var imgA = R.tinted('unit_inf', g.owner, G.board);
    var imgB = R.tinted('unit_banner', g.owner, G.board);
    var snowBlue = G.board === 'board_snow' && g.owner === 1;
    ctx.save();
    // snow: a soft dark plate keeps the blue column readable on white felt
    if (snowBlue) {
      var half = sp * n * 0.45 + L.unitH * 0.3;
      var ang = Math.atan2(uy, ux);
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#0d1f52';
      ctx.beginPath();
      ctx.ellipse(x - ux * sp * (n - 1) * 0.5, y - uy * sp * (n - 1) * 0.5 + L.unitH * 0.3, half, L.unitH * 0.42, ang, 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // dust trail
    if (g.n > 6 && !snowBlue) {
      ctx.globalAlpha = 0.13;
      ctx.fillStyle = '#fff0d0';
      ctx.beginPath();
      ctx.ellipse(x - ux * sp * n * 0.6, y - uy * sp * n * 0.6 + L.unitH * 0.3, sp * n * 0.7, L.unitH * 0.18, Math.atan2(uy, ux), 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // a column locked in a clash kicks up dust where it stands
    if (g.engaged) {
      ctx.globalAlpha = 0.15 + 0.05 * Math.sin(R.t * 14 + g.seed);
      ctx.fillStyle = snowBlue ? '#dfe9ff' : '#fff0d0';
      ctx.beginPath();
      ctx.ellipse(x, y + L.unitH * 0.3, sp * n * 0.5, L.unitH * 0.22, 0, 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // spotted by a watchtower: blue band under the column + an eye over the head
    var slow = (window.TF && window.TF.slowOf) ? window.TF.slowOf(g) : 0;
    if (slow > 0) {
      var cxx = x - ux * sp * (n - 1) * 0.5, cyy = y - uy * sp * (n - 1) * 0.5 + L.unitH * 0.34;
      var cang = Math.atan2(uy, ux);
      ctx.save();
      ctx.translate(cxx, cyy);
      ctx.rotate(cang);
      ctx.beginPath();
      ctx.ellipse(0, 0, sp * n * 0.5 + L.unitH * 0.42, L.unitH * 0.27, 0, 0, 6.2832);
      ctx.fillStyle = 'rgba(110,214,246,' + (0.16 + 0.05 * Math.sin(R.t * 5)) + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(132,226,252,' + (0.65 + 0.2 * Math.sin(R.t * 5)) + ')';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([9, 7]); ctx.lineDashOffset = -R.t * 26;
      ctx.stroke();
      ctx.restore();
      var er = Math.max(6.5, L.unitH * 0.3);
      drawSlowTag(ctx, cxx, cyy - L.unitH * 1.05, er, R.t);
      R.dbg.slow++;
    }
    for (var i = n - 1; i >= 0; i--) {
      var bx = x - ux * sp * i + px * ((i % 2) ? sp * 0.55 : -sp * 0.55) * (i ? 1 : 0);
      var by = y - uy * sp * i + py * ((i % 2) ? sp * 0.55 : -sp * 0.55) * (i ? 1 : 0);
      // ground shadow
      ctx.fillStyle = 'rgba(20,12,4,.22)';
      ctx.beginPath();
      ctx.ellipse(bx, by + L.unitH * 0.38, L.unitH * 0.3, L.unitH * 0.11, 0, 0, 6.2832);
      ctx.fill();
      var ih = L.unitH * (i === 0 ? 1 : 0.95), iw = ih * 0.62;
      var im = (i === 0 ? imgB : imgA) || imgA;
      if (im) {
        var wob = i === 0 ? bob : Math.sin(R.t * 9 + i * 0.9 + g.seed) * L.unitH * 0.04;
        if (snowBlue) {
          ctx.save();
          ctx.shadowColor = 'rgba(8,20,58,.6)';
          ctx.shadowBlur = 3;
          ctx.drawImage(im, bx - iw / 2, by - ih * 0.66 + wob, iw, ih);
          ctx.restore();
        }
        ctx.drawImage(im, bx - iw / 2, by - ih * 0.66 + wob, iw, ih);
      } else {
        ctx.fillStyle = R.fcolOf(G, g.owner).main;
        ctx.beginPath(); ctx.arc(bx, by, L.unitH * 0.22, 0, 6.2832); ctx.fill();
      }
    }
    // group size chip for real armies; in a clash it steps aside so both counts read
    if (g.n >= 14) {
      var cfs = Math.max(10, Math.min(13, L.unitH * 0.5));
      var cx2 = x, cy2 = y - L.unitH * 0.95;
      if (g.engaged) {
        var side = g.owner === 1 ? -1 : 1;
        cx2 += px * side * L.unitH * 0.55;
        cy2 += py * side * L.unitH * 0.55 + 2;
      }
      ctx.font = '800 ' + cfs + 'px ' + NUM.replace('{S}', cfs);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(24,14,4,.82)';
      ctx.strokeText(Math.round(g.n), cx2, cy2);
      ctx.fillStyle = R.fcolOf(G, g.owner).light;
      ctx.fillText(Math.round(g.n), cx2, cy2);
    }
    // rally glow
    if (g.horn) {
      ctx.globalAlpha = 0.4 + 0.2 * Math.sin(R.t * 10);
      ctx.strokeStyle = '#ffd469';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, L.unitH * 0.55, 0, 6.2832); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* --- drag arrow --- */
  function drawPill(ctx, x, y, text, col, big) {
    var fs = big ? 15 : 12;
    ctx.save();
    ctx.font = '800 ' + fs + 'px ' + NUM.replace('{S}', fs);
    var w = ctx.measureText(text).width + fs * 1.3, h = fs * 1.75;
    var L = R.lay;
    x = Math.max(L.bx + w / 2 + 3, Math.min(L.bx + L.bw - w / 2 - 3, x));
    y = Math.max(L.by + h / 2 + 3, Math.min(L.by + L.bh - h / 2 - 3, y));
    ctx.fillStyle = 'rgba(26,16,6,.86)';
    rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = big ? '#ffe6a3' : 'rgba(255,230,163,.55)';
    ctx.lineWidth = big ? 2 : 1.2;
    rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.stroke();
    ctx.fillStyle = col;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawArrow(ctx, G, from, to, col, alpha) {
    var a = R.nodePos(from), b = R.nodePos(to);
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len;
    var s = { x: a.x + ux * a.r * 0.9, y: a.y + uy * a.r * 0.9 };
    var e = { x: b.x - ux * b.r * 0.55, y: b.y - uy * b.r * 0.55 };
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.setLineDash([13, 10]);
    ctx.lineDashOffset = -R.t * 46;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
    ctx.setLineDash([]);
    // arrow head
    var ang = Math.atan2(uy, ux);
    ctx.translate(e.x, e.y); ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-4, -9); ctx.lineTo(-1, 0); ctx.lineTo(-4, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* --- fx --- */
  function drawFx(ctx, G) {
    for (var i = 0; i < G.fx.length; i++) {
      var f = G.fx[i];
      var k = 1 - f.t / f.dur;
      if (k <= 0) continue;
      var x = R.mapX(f.x), y = R.mapY(f.y);
      ctx.save();
      if (f.type === 'ring') {
        ctx.globalAlpha = Math.max(0, k * 0.62);
        ctx.strokeStyle = f.col;
        ctx.lineWidth = 1.2 + 3 * k;
        ctx.beginPath(); ctx.arc(x, y, 12 + (1 - k) * f.r, 0, 6.2832); ctx.stroke();
      } else if (f.type === 'puff') {
        ctx.fillStyle = f.col || '#efe2c8';
        for (var j = 0; j < 5; j++) {
          var a = j * 1.3 + f.seed;
          ctx.globalAlpha = Math.max(0, k * 0.3);
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * (1 - k + 0.25) * f.r, y + Math.sin(a) * (1 - k + 0.25) * f.r * 0.55,
            2 + 4.5 * k, 0, 6.2832);
          ctx.fill();
        }
      } else if (f.type === 'spark') {
        ctx.globalAlpha = Math.max(0, k);
        ctx.strokeStyle = f.col || '#ffe6a3';
        ctx.lineWidth = 2;
        for (var s = 0; s < 6; s++) {
          var aa = s * 1.05 + f.seed;
          var d0 = (1 - k) * f.r, d1 = d0 + 7;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(aa) * d0, y + Math.sin(aa) * d0 * 0.7);
          ctx.lineTo(x + Math.cos(aa) * d1, y + Math.sin(aa) * d1 * 0.7);
          ctx.stroke();
        }
      } else if (f.type === 'shards') {
        // miniature shards / clay dust when a banner is planted
        for (var q2 = 0; q2 < 18; q2++) {
          var a2 = q2 * 2.399 + f.seed;
          var sp2 = (0.55 + ((q2 * 13) % 7) / 7) * f.r * 1.7;
          var dist2 = (1 - k) * sp2;
          var drop = (1 - k) * (1 - k) * 16;
          var sxp = x + Math.cos(a2) * dist2;
          var syp = y + Math.sin(a2) * dist2 * 0.55 + drop - 6;
          var sz = 2.2 + ((q2 * 7) % 5) * 0.7;
          ctx.globalAlpha = Math.max(0, k * 1.2);
          ctx.fillStyle = q2 % 3 === 0 ? '#c79a5e' : q2 % 3 === 1 ? (f.col2 || '#ffe6a3') : (f.col || '#fff1cc');
          ctx.save(); ctx.translate(sxp, syp); ctx.rotate(a2 + (1 - k) * 3);
          ctx.fillRect(-sz / 2, -sz / 3, sz, sz * 0.62);
          ctx.restore();
        }
      } else if (f.type === 'impact') {
        R.dbg.impact++;
        // two columns meeting, a shell landing, a banner going in: white core, rings, debris
        ctx.globalAlpha = Math.max(0, k * k * 0.42);
        var icr = f.r * (0.45 + (1 - k) * 0.6);
        var ig = ctx.createRadialGradient(x, y, 0, x, y, icr);
        ig.addColorStop(0, f.col || '#fff1cc');
        ig.addColorStop(0.45, 'rgba(255,226,170,0.2)');
        ig.addColorStop(1, 'rgba(255,210,140,0)');
        ctx.fillStyle = ig;
        ctx.beginPath(); ctx.arc(x, y, icr, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = Math.max(0, k * 0.9);
        ctx.strokeStyle = f.col2 || f.col || '#ffe6a3';
        ctx.lineWidth = 2 + 3 * k;
        ctx.beginPath(); ctx.arc(x, y, (1 - k) * f.r * 0.9 + 6, 0, 6.2832); ctx.stroke();
        ctx.globalAlpha = Math.max(0, k * 0.45);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(x, y + 2, (1 - k) * f.r * 1.15 + 10, (1 - k) * f.r * 0.7 + 6, 0, 0, 6.2832); ctx.stroke();
        var deb = 8 + Math.min(6, (f.size || 10) / 4);
        for (var d3 = 0; d3 < deb; d3++) {
          var aa3 = d3 * 2.399 + f.seed;
          var sp3 = (0.4 + ((d3 * 11) % 7) / 7) * f.r * 1.5;
          var dst3 = (1 - k) * sp3;
          var dr3 = (1 - k) * (1 - k) * 14;
          ctx.globalAlpha = Math.max(0, k * 1.1);
          ctx.fillStyle = d3 % 3 === 0 ? '#c79a5e' : d3 % 3 === 1 ? (f.col2 || '#ffe6a3') : (f.col || '#fff1cc');
          var sz3 = 2 + ((d3 * 5) % 4) * 0.8;
          ctx.save();
          ctx.translate(x + Math.cos(aa3) * dst3, y + Math.sin(aa3) * dst3 * 0.5 + dr3 - 4);
          ctx.rotate(aa3 + (1 - k) * 4);
          ctx.fillRect(-sz3 / 2, -sz3 / 3, sz3, sz3 * 0.6);
          ctx.restore();
        }
      } else if (f.type === 'flash') {
        ctx.globalAlpha = Math.max(0, k * k * 0.3);
        var fr = f.r * (0.62 + (1 - k) * 0.35);
        var fg = ctx.createRadialGradient(x, y, 0, x, y, fr);
        fg.addColorStop(0, f.col || '#fff6dc');
        fg.addColorStop(0.4, 'rgba(255,240,200,0.22)');
        fg.addColorStop(1, 'rgba(255,235,190,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(x, y, fr, 0, 6.2832); ctx.fill();
      } else if (f.type === 'text') {
        ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.font = '700 ' + (f.size || 16) + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillStyle = f.col || '#fff1cc';
        ctx.strokeStyle = 'rgba(40,26,10,.6)'; ctx.lineWidth = 3;
        ctx.strokeText(f.text, x, y - (1 - k) * 30);
        ctx.fillText(f.text, x, y - (1 - k) * 30);
      }
      ctx.restore();
    }
  }

  function drawShells(ctx, G) {
    G.shells.forEach(function (s) {
      var x = R.mapX(s.x), y = R.mapY(s.y);
      var k = s.life / s.max;
      // siege shells fly an arc from the battery to the landing point
      var arc = null;
      if (s.sx != null) {
        var f = 1 - k;
        var ax = R.mapX(s.sx) + (x - R.mapX(s.sx)) * f;
        var ay = R.mapY(s.sy) + (y - R.mapY(s.sy)) * f;
        var dist = Math.hypot(x - R.mapX(s.sx), y - R.mapY(s.sy));
        arc = { x: ax, y: ay - Math.sin(f * Math.PI) * (26 + dist * 0.22) };
      }
      ctx.save();
      // shadow on the ground where it will land
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(x, y + 7, 8, 3.5, 0, 0, 6.2832); ctx.fill();
      if (arc) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = 'rgba(255,214,150,.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(R.mapX(s.sx), R.mapY(s.sy)); ctx.lineTo(arc.x, arc.y); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // smoke trail
      for (var j = 0; j < 3; j++) {
        ctx.globalAlpha = 0.12 * (3 - j);
        ctx.fillStyle = '#e8dcc4';
        ctx.beginPath();
        ctx.arc(x - s.vx * 0.006 * (j + 1), y - s.vy * 0.006 * (j + 1) - 10, 4 + j * 2, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // ball
      if (arc) {
        ctx.translate(arc.x, arc.y);
        ctx.fillStyle = '#241f19';
        ctx.beginPath(); ctx.arc(0, 0, s.gun ? 8 : 7, 0, 6.2832); ctx.fill();
      } else {
        ctx.translate(x, y - Math.sin((1 - k) * Math.PI) * 24 * s.hop - 8);
        ctx.fillStyle = '#241f19';
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,190,90,' + (0.5 + 0.5 * Math.sin(R.t * 30)) + ')';
      ctx.beginPath(); ctx.arc(1.6, -2, 2.4, 0, 6.2832); ctx.fill();
      ctx.restore();
    });
  }

  function drawTurretShots(ctx, G) {
    G.shots.forEach(function (s) {
      var x = R.mapX(s.x), y = R.mapY(s.y);
      ctx.save();
      ctx.fillStyle = '#3a3128';
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,180,80,.85)';
      ctx.beginPath(); ctx.arc(x + 1, y - 1, 1.6, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#ffd08a';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - s.vx * 0.03, y - s.vy * 0.03); ctx.stroke();
      ctx.restore();
    });
  }

  /* --- radial menu --- */
  R.menuStyle = {
    fill: '#fff9ec', ink: '#171008', border: '#2b1a0a', ring: 'rgba(22,13,4,.55)',
    offFill: '#d8ccb2', offInk: '#3f362a', offBorder: 'rgba(74,62,44,.9)',
    cost: '#8a5300', offCost: '#4a4136', demo: '#9c3f16'
  };
  function upCostFor(n) {
    return (window.TF && window.TF.upCostOf) ? window.TF.upCostOf(n) : D.UPCOST[n.level];
  }
  function typeCostFor() {
    return (window.TF && window.TF.typeCostOf) ? window.TF.typeCostOf() : D.TYPECOST;
  }
  function demoCostFor() {
    return (window.TF && window.TF.demoCostOf) ? window.TF.demoCostOf() : D.DEMOCOST;
  }
  function menuItems(n) {
    var items = [];
    items.push({ k: 'up', label: n.level >= 3 ? '최대' : '승급', cost: n.level >= 3 ? 0 : upCostFor(n) });
    // Battlefield-only sites keep their name but can be torn down into a normal building.
    var demo = n.type >= 4;
    var bc = demo ? demoCostFor() : typeCostFor();
    items.push({ k: 'b', label: '병영', cost: bc, demo: demo });
    items.push({ k: 't', label: '포탑', cost: bc, demo: demo });
    items.push({ k: 'f', label: '대장간', cost: bc, demo: demo });
    return items;
  }
  R.menuLayout = function (n) {
    var p = R.nodePos(n), L = R.lay;
    var items = menuItems(n);
    var br = Math.max(19, Math.min(27, p.r * 0.8));
    var rad = p.r * 1.42 + br + 6;
    // shift the whole ring so it stays on the board instead of squashing buttons
    var ox = 0, oy = 0, need = rad + br + 2;
    if (p.x - need < L.px) ox = L.px - (p.x - need);
    if (p.x + need > L.px + L.pw) ox = (L.px + L.pw) - (p.x + need);
    if (p.y - need < L.py) oy = L.py - (p.y - need);
    if (p.y + need > L.py + L.ph) oy = (L.py + L.ph) - (p.y + need);
    var cx = p.x + ox, cy = p.y + oy;
    var pos = [
      { x: cx, y: cy - rad },
      { x: cx - rad * 0.94, y: cy + rad * 0.10 },
      { x: cx + rad * 0.94, y: cy + rad * 0.10 },
      { x: cx, y: cy + rad * 1.02 }
    ];
    for (var i = 0; i < pos.length; i++) {
      pos[i].x = Math.max(L.px + br + 2, Math.min(L.px + L.pw - br - 2, pos[i].x));
      pos[i].y = Math.max(L.py + br + 2, Math.min(L.py + L.ph - br - 2, pos[i].y));
      pos[i].r = br;
      pos[i].item = items[i];
    }
    return { node: n, cx: cx, cy: cy, items: pos };
  };

  function drawMenu(ctx, G) {
    var m = G.menu;
    if (!m) return;
    var L = R.layout || R.menuLayout(m.node);
    var S = R.menuStyle;
    ctx.save();
    // dim
    ctx.fillStyle = 'rgba(10,7,3,.30)';
    ctx.fillRect(R.lay.bx, R.lay.by, R.lay.bw, R.lay.bh);
    // link lines
    var c = R.nodePos(m.node);
    ctx.strokeStyle = 'rgba(255,240,200,.45)';
    ctx.lineWidth = 1.5;
    L.items.forEach(function (it) {
      ctx.beginPath(); ctx.moveTo(c.x, c.y + 4); ctx.lineTo(it.x, it.y); ctx.stroke();
    });
    L.items.forEach(function (it) {
      var on = canDo(m.node, it.item);
      var r = it.r;
      ctx.save();
      ctx.translate(it.x, it.y);
      // dark outer ring: the button never melts into the board art
      ctx.beginPath(); ctx.arc(0, 0, r + 4.5, 0, 6.2832);
      ctx.fillStyle = S.ring;
      ctx.fill();
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832);
      ctx.fillStyle = on ? S.fill : S.offFill;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = on ? S.border : S.offBorder;
      ctx.lineWidth = on ? 3 : 2.2;
      ctx.stroke();
      if (!on) {
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(0, 0, r - 4.5, 0, 6.2832);
        ctx.strokeStyle = 'rgba(74,62,44,.55)'; ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // label
      ctx.fillStyle = on ? S.ink : S.offInk;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var fs = Math.max(10.5, Math.min(14, r * 0.54));
      ctx.font = '700 ' + fs + 'px ' + FONT;
      ctx.fillText(it.item.label, 0, -fs * 0.66);
      if (it.item.cost) {
        ctx.font = '800 ' + (fs * (it.item.demo ? 0.72 : 0.9)) + 'px ' + NUM.replace('{S}', fs * (it.item.demo ? 0.72 : 0.9));
        ctx.fillStyle = on ? (it.item.demo ? S.demo : S.cost) : S.offCost;
        ctx.fillText(it.item.demo ? '철거 ' + it.item.cost : it.item.cost + '', 0, fs * 0.82);
      } else if (it.item.lock) {
        ctx.font = '700 ' + (fs * 0.72) + 'px ' + FONT;
        ctx.fillStyle = S.offCost;
        ctx.fillText('고정', 0, fs * 0.82);
      } else {
        ctx.font = '700 ' + (fs * 0.72) + 'px ' + FONT;
        ctx.fillStyle = on ? S.cost : S.offCost;
        ctx.fillText('완료', 0, fs * 0.82);
      }
      // current type check
      var isCur = (it.item.k === 'b' && m.node.type === 1) || (it.item.k === 't' && m.node.type === 2) ||
        (it.item.k === 'f' && m.node.type === 3);
      if (isCur) {
        ctx.strokeStyle = '#2f6feb'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, 6.2832); ctx.stroke();
      }
      ctx.restore();
    });
    ctx.restore();
  }
  function canDo(n, it) {
    if (it.k === 'up') return n.level < 3 && n.units >= (upCostFor(n) || 999);
    if (n.type >= 4) return n.units >= demoCostFor();
    if (it.k === 'b' && n.type === 1) return false;
    if (it.k === 't' && n.type === 2) return false;
    if (it.k === 'f' && n.type === 3) return false;
    return n.units >= typeCostFor();
  }
  R.canDo = canDo;

  /* --- main draw --- */
  R.draw = function (G, dt) {
    var ctx = R.ctx;
    R.t += dt;
    R.dbg.slow = 0; R.dbg.scan = 0; R.dbg.impact = 0;
    var L = R.lay;
    var bg = R.buildBg(G);
    var sx = 0, sy = 0;
    if (G.shake > 0.01) {
      sx = (Math.random() - 0.5) * G.shake * 2; sy = (Math.random() - 0.5) * G.shake * 2;
    }
    // The cached board is opaque and covers the viewport, so it replaces the clear.
    // Blit it 1:1 in device pixels (no resampling) and only then switch to CSS units:
    // this is the single biggest per-frame cost on a 2560x1600 software canvas.
    ctx.setTransform(1, 0, 0, 1, Math.round(sx * R.dpr), Math.round(sy * R.dpr));
    if (bg) ctx.drawImage(bg, 0, 0);
    else {
      ctx.setTransform(R.dpr, 0, 0, R.dpr, sx * R.dpr, sy * R.dpr);
      drawTable(ctx, L); drawBoard(ctx, L, R.imgs[G.board || 'board_meadow'], dt);
    }
    ctx.setTransform(R.dpr, 0, 0, R.dpr, sx * R.dpr, sy * R.dpr);
    drawRunes(ctx, G);

    // groups behind nodes slightly
    var items = [];
    G.nodes.forEach(function (n) { items.push({ y: n.y, f: function () { drawNode(ctx, G, n); } }); });
    G.groups.forEach(function (g) { items.push({ y: g.y - 0.02, f: function () { drawGroup(ctx, G, g); } }); });
    items.sort(function (a, b) { return a.y - b.y; });
    items.forEach(function (it) { it.f(); });

    drawShells(ctx, G);
    drawTurretShots(ctx, G);
    drawFx(ctx, G);

    // drag arrows, mass-assault chain and preview labels
    if (G.drag && G.drag.active) {
      var ratio = G.ratio, tot = 0, cnt = 0;
      G.sel.forEach(function (s) {
        if (s.owner !== 1) return;
        tot += ratio >= 0.999 ? Math.floor(s.units) : Math.max(1, Math.floor(s.units * ratio));
        cnt++;
      });
      // golden rope through every source, in sweep order
      if (G.sel.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,214,140,.5)';
        ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
        ctx.setLineDash([7, 6]); ctx.lineDashOffset = -R.t * 30;
        ctx.beginPath();
        G.sel.forEach(function (s, i) { var q = R.nodePos(s); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); });
        ctx.stroke();
        ctx.restore();
      }
      // how much each source will send
      G.sel.forEach(function (s) {
        if (s.owner !== 1) return;
        var amt = ratio >= 0.999 ? Math.floor(s.units) : Math.max(1, Math.floor(s.units * ratio));
        var q = R.nodePos(s);
        drawPill(ctx, q.x, q.y - q.r * 1.3, '+' + amt, '#ffe6a3');
      });
      if (G.hover) {
        G.sel.forEach(function (s) {
          if (s !== G.hover && s.owner === 1) drawArrow(ctx, G, s, G.hover, '#ffe6a3', 0.95);
        });
        var hp = R.nodePos(G.hover);
        var label = cnt >= 3 ? '일제 돌격 ' + cnt + '거점 · ' + tot + '명' : cnt === 2 ? '협공 ' + tot + '명' : '파견 ' + tot + '명';
        drawPill(ctx, hp.x, hp.y - hp.r * 2.15, label, cnt >= 3 ? '#ffe1a0' : '#fff3d4', true);
      } else {
        // free finger line from the starting outpost
        var a = R.nodePos(G.drag.node);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,230,163,.75)';
        ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.setLineDash([12, 9]); ctx.lineDashOffset = -R.t * 40;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(G.drag.fx, G.drag.fy); ctx.stroke();
        ctx.restore();
      }
    }
    // armed bombard cursor
    if (G.armed) {
      var mx = G.pointer ? G.pointer.x : R.w / 2, my = G.pointer ? G.pointer.y : R.h / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(216,64,59,.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(mx, my, R.lay.minDim * 0.16, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx - 12, my); ctx.lineTo(mx + 12, my);
      ctx.moveTo(mx, my - 12); ctx.lineTo(mx, my + 12); ctx.stroke();
      ctx.restore();
    }

    drawMenu(ctx, G);

    // reset transform cleanly every frame (no accumulation)
    ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    ctx.globalAlpha = 1;
  };

  R.hitNode = function (G, x, y) {
    var best = null, bd = 1e9;
    for (var i = 0; i < G.nodes.length; i++) {
      var n = G.nodes[i], p = R.nodePos(n);
      var d = Math.hypot(x - p.x, y - (p.y + p.r * 0.15));
      var rad = p.r * 1.28;
      if (d < rad && d < bd) { bd = d; best = n; }
    }
    return best;
  };

  R.menuHit = function (G, x, y) {
    if (!G.menu) return null;
    var L = R.layout || R.menuLayout(G.menu.node);
    for (var i = 0; i < L.items.length; i++) {
      var it = L.items[i];
      if (Math.hypot(x - it.x, y - it.y) <= it.r + 6) return it.item;
    }
    return null;
  };

  R.setMenu = function (G, n) {
    if (!n) { G.menu = null; G.layout = null; return; }
    G.menu = { node: n };
    G.layout = R.menuLayout(n);
  };

  R.toWorld = function (x, y) {
    var L = R.lay;
    return { x: (x - L.px) / L.pw, y: (y - L.py) / L.ph };
  };

  window.TFR = R;
})();
