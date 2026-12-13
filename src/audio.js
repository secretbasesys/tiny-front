/* ==== TINY FRONT · audio (WebAudio, no assets) ==== */
(function () {
  'use strict';
  var A = {
    ctx: null, master: null, musicGain: null, sfxGain: null,
    sfxOn: true, musicOn: true, mood: 'meadow', playing: false,
    step: 0, nextT: 0, timer: null, bpm: 96
  };

  var MOODS = {
    meadow: { bpm: 96, root: 48, scale: [0, 2, 4, 7, 9, 12, 14], mel: [0, 4, 7, 4, 9, 7, 4, 2] },
    snow: { bpm: 84, root: 45, scale: [0, 2, 3, 5, 7, 8, 12], mel: [0, 3, 7, 5, 3, 0, -2, 0] },
    volcano: { bpm: 108, root: 50, scale: [0, 1, 3, 5, 7, 8, 10], mel: [0, 3, 5, 3, 10, 7, 5, 3] }
  };

  function now() { return A.ctx ? A.ctx.currentTime : 0; }

  function make() {
    if (A.ctx) return;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    A.ctx = new C();
    A.master = A.ctx.createGain(); A.master.gain.value = 0.9;
    var lim = A.ctx.createDynamicsCompressor ? A.ctx.createDynamicsCompressor() : null;
    if (lim) {
      lim.threshold.value = -10; lim.knee.value = 12; lim.ratio.value = 6;
      lim.attack.value = 0.003; lim.release.value = 0.2;
      A.master.connect(lim); lim.connect(A.ctx.destination);
    } else A.master.connect(A.ctx.destination);
    A.musicGain = A.ctx.createGain(); A.musicGain.gain.value = A.musicOn ? 0.24 : 0;
    A.musicGain.connect(A.master);
    A.sfxGain = A.ctx.createGain(); A.sfxGain.gain.value = A.sfxOn ? 0.7 : 0;
    A.sfxGain.connect(A.master);
  }

  function freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function tone(o) {
    if (!A.ctx) return;
    var t0 = (o.t || now()) + (o.delay || 0);
    var osc = A.ctx.createOscillator(), g = A.ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + (o.dur || 0.2));
    var peak = o.vol == null ? 0.25 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (o.atk || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.2));
    var dest = o.bus || A.sfxGain;
    if (o.filter) {
      var bq = A.ctx.createBiquadFilter();
      bq.type = 'lowpass'; bq.frequency.value = o.filter;
      osc.connect(bq); bq.connect(g);
    } else osc.connect(g);
    g.connect(dest);
    osc.start(t0); osc.stop(t0 + (o.dur || 0.2) + 0.02);
  }

  function noise(o) {
    if (!A.ctx) return;
    var t0 = (o.t || now()) + (o.delay || 0), dur = o.dur || 0.15;
    var len = Math.max(1, Math.floor(A.ctx.sampleRate * dur));
    var buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = A.ctx.createBufferSource(); src.buffer = buf;
    var bq = A.ctx.createBiquadFilter(); bq.type = o.hp ? 'highpass' : 'lowpass';
    bq.frequency.value = o.freq || 1800; bq.Q.value = o.q || 0.8;
    var g = A.ctx.createGain();
    g.gain.setValueAtTime(o.vol == null ? 0.25 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bq); bq.connect(g); g.connect(o.bus || A.sfxGain);
    src.start(t0);
  }

  /* --- BGM scheduler --- */
  function schedule() {
    if (!A.ctx || !A.playing) return;
    var m = MOODS[A.mood] || MOODS.meadow;
    var spb = 60 / m.bpm / 2; // eighth notes
    while (A.nextT < A.ctx.currentTime + 0.25) {
      var s = A.step % 16;
      var bar = Math.floor(A.step / 16) % 4;
      var t = A.nextT;
      // drums
      if (s % 8 === 0) { tone({ f: 96, f2: 46, dur: 0.16, vol: 0.5, type: 'sine', t: t, bus: A.musicGain }); }
      if (s === 4 || s === 12) {
        noise({ freq: 2400, hp: true, dur: 0.09, vol: 0.1, t: t, bus: A.musicGain });
        tone({ f: 220, f2: 160, dur: 0.07, vol: 0.14, type: 'triangle', t: t, bus: A.musicGain });
      }
      if (s % 2 === 1) noise({ freq: 6000, hp: true, dur: 0.03, vol: 0.03, t: t, bus: A.musicGain });
      if (A.mood === 'volcano' && (s === 6 || s === 14)) tone({ f: 70, f2: 50, dur: 0.18, vol: 0.3, type: 'sine', t: t, bus: A.musicGain });
      // bass
      if (s % 4 === 0) {
        var bn = m.root - 12 + (s === 8 ? 7 : 0) + (bar === 3 ? 5 : 0);
        tone({ f: freq(bn), dur: spb * 1.8, vol: 0.14, type: 'triangle', t: t, bus: A.musicGain, filter: 420 });
      }
      // horn melody every bar, sparse
      if (s === 0 || s === 6 || s === 10) {
        var mi = m.mel[(A.step / 2 | 0) % m.mel.length];
        tone({ f: freq(m.root + 12 + mi), dur: spb * 1.5, vol: 0.055, type: 'sawtooth', t: t, bus: A.musicGain, filter: 1600, atk: 0.04 });
      }
      A.nextT += spb;
      A.step++;
    }
  }

  function startMusic() {
    make();
    if (!A.ctx || A.playing) return;
    if (A.ctx.state === 'suspended') A.ctx.resume();
    A.playing = true; A.step = 0; A.nextT = A.ctx.currentTime + 0.06;
    if (A.timer) clearInterval(A.timer);
    A.timer = setInterval(schedule, 60);
    schedule();
  }
  function stopMusic() { A.playing = false; if (A.timer) { clearInterval(A.timer); A.timer = null; } }
  function setMood(m) { A.mood = m; }

  /* --- SFX --- */
  var SFX = {
    click: function () { tone({ f: 660, f2: 880, dur: 0.06, vol: 0.12, type: 'triangle' }); },
    send: function (n) {
      var k = Math.min(1, (n || 10) / 40);
      noise({ freq: 900, dur: 0.12, vol: 0.07 + k * 0.06 });
      tone({ f: 200 + k * 60, f2: 140, dur: 0.12, vol: 0.1, type: 'triangle' });
    },
    clash: function (n) {
      var k = Math.min(1, (n || 8) / 24);
      noise({ freq: 3200, hp: true, dur: 0.07, vol: 0.06 + k * 0.07 });
      tone({ f: 300 + k * 80, f2: 160, dur: 0.07, vol: 0.06 + k * 0.06, type: 'square', filter: 2400 });
    },
    clashBig: function () {
      tone({ f: 118, f2: 50, dur: 0.28, vol: 0.3, type: 'sine' });
      noise({ freq: 900, dur: 0.22, vol: 0.16 });
      noise({ freq: 4200, hp: true, dur: 0.09, vol: 0.07 });
    },
    upgrade: function () {
      tone({ f: 523, dur: 0.1, vol: 0.16, type: 'triangle' });
      tone({ f: 784, dur: 0.16, vol: 0.14, type: 'triangle', delay: 0.07 });
      tone({ f: 1046, dur: 0.2, vol: 0.1, type: 'sine', delay: 0.14 });
    },
    build: function () {
      noise({ freq: 700, dur: 0.16, vol: 0.12 });
      tone({ f: 180, f2: 110, dur: 0.18, vol: 0.16, type: 'triangle' });
    },
    horn: function () {
      tone({ f: 196, f2: 294, dur: 0.5, vol: 0.22, type: 'sawtooth', filter: 1400, atk: 0.03 });
      tone({ f: 392, f2: 587, dur: 0.55, vol: 0.12, type: 'sawtooth', filter: 2000, atk: 0.04, delay: 0.05 });
      noise({ freq: 1200, dur: 0.3, vol: 0.05 });
    },
    cannon: function () {
      tone({ f: 90, f2: 40, dur: 0.32, vol: 0.34, type: 'sine' });
      noise({ freq: 900, dur: 0.26, vol: 0.26 });
    },
    gun: function () {
      tone({ f: 74, f2: 34, dur: 0.34, vol: 0.2, type: 'sine' });
      noise({ freq: 620, dur: 0.28, vol: 0.13 });
    },
    assault: function () {
      [0, 0.09, 0.18].forEach(function (d, i) {
        tone({ f: 128 - i * 10, f2: 58, dur: 0.17, vol: 0.19 - i * 0.03, type: 'sine', delay: d });
        noise({ freq: 420, dur: 0.1, vol: 0.09, delay: d });
      });
      tone({ f: 392, f2: 587, dur: 0.38, vol: 0.09, type: 'sawtooth', filter: 1600, delay: 0.22 });
    },
    capture: function () {
      [0, 4, 7, 12].forEach(function (s, i) {
        tone({ f: freq(60 + s), dur: 0.22, vol: 0.13, type: 'triangle', delay: i * 0.055 });
      });
      noise({ freq: 500, dur: 0.2, vol: 0.1 });
      // the pole slamming into the base
      tone({ f: 140, f2: 58, dur: 0.2, vol: 0.22, type: 'triangle', delay: 0.05 });
      noise({ freq: 700, dur: 0.12, vol: 0.12, delay: 0.05 });
    },
    captured: function () {
      [0, -3, -7].forEach(function (s, i) {
        tone({ f: freq(55 + s), dur: 0.3, vol: 0.12, type: 'triangle', delay: i * 0.08 });
      });
    },
    win: function () {
      var seq = [0, 4, 7, 12, 16, 12, 19];
      seq.forEach(function (s, i) { tone({ f: freq(60 + s), dur: 0.3, vol: 0.15, type: 'sawtooth', filter: 1800, delay: i * 0.12 }); });
      noise({ freq: 3000, hp: true, dur: 0.5, vol: 0.06 });
    },
    fail: function () {
      [0, -2, -5, -12].forEach(function (s, i) { tone({ f: freq(55 + s), dur: 0.4, vol: 0.14, type: 'sine', delay: i * 0.13 }); });
    },
    star: function () {
      tone({ f: 1320, dur: 0.12, vol: 0.1, type: 'sine' });
      tone({ f: 1760, dur: 0.16, vol: 0.08, type: 'sine', delay: 0.07 });
    },
    ach: function () {
      [0, 7, 12, 19].forEach(function (s, i) { tone({ f: freq(64 + s), dur: 0.22, vol: 0.1, type: 'triangle', delay: i * 0.07 }); });
    }
  };

  window.TFAUDIO = {
    startMusic: startMusic, stopMusic: stopMusic, setMood: setMood, sfx: SFX,
    unlock: function () { make(); if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); },
    toggleSfx: function (v) { A.sfxOn = v; if (A.sfxGain) A.sfxGain.gain.value = v ? 0.7 : 0; },
    toggleMusic: function (v) { A.musicOn = v; if (A.musicGain) A.musicGain.gain.value = v ? 0.24 : 0; },
    state: function () { return { sfx: A.sfxOn, music: A.musicOn, playing: A.playing, mood: A.mood }; }
  };
})();
