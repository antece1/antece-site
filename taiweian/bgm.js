/* Background music for www.antece.com/taiweian/: the ♪ button at the bottom right.
   Off by default. When the page has a music file (bgm: in _data/taiweian.yml), it plays that
   file on a loop; without one it plays soft ambient music made in the browser (Web Audio).
   The choice is remembered; browsers only start sound after a click or a key press, so a
   visitor who left it on hears it again from their first click on the page. */
(function () {
  'use strict';

  var btn = document.getElementById('bgmToggle');
  if (!btn) return;
  if (document.documentElement.classList.contains('gate')) return;  // the login page is showing (gate.js); the page reloads after login
  var STORE = 'taiweian-bgm';
  var VOLUME = 0.5;           // the music file
  var SYNTH_VOLUME = 0.16;    // the ambient music
  var file = btn.dataset.src || '';
  var on = false, player = null;

  function remember(v) { try { localStorage.setItem(STORE, v ? 'on' : 'off'); } catch (e) { /* private mode */ } }
  function wanted() { try { return localStorage.getItem(STORE) === 'on'; } catch (e) { return false; } }

  function show() {
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('is-on', on);
    btn.title = on ? '关闭音乐 · Music off' : '背景音乐 · Music on';
  }

  // ---------- A music file ----------
  function filePlayer() {
    var audio = new Audio(file);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    var fade;
    function ramp(to, ms, then) {
      clearInterval(fade);
      var from = audio.volume, t0 = Date.now();
      fade = setInterval(function () {
        var p = Math.min(1, (Date.now() - t0) / ms);
        audio.volume = from + (to - from) * p;
        if (p >= 1) { clearInterval(fade); if (then) then(); }
      }, 40);
    }
    return {
      start: function () {
        var p = audio.play();
        ramp(VOLUME, 1200);
        return p && p.catch ? p : Promise.resolve();
      },
      stop: function () { ramp(0, 500, function () { audio.pause(); }); }
    };
  }

  // ---------- Ambient music made in the browser ----------
  // Four slow chords, each held 8 seconds with a long fade, and now and then a soft high note.
  function synthPlayer() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    var ctx = null, master, bus, timer = null, step = 0;
    var CHORDS = [
      [48, 55, 59, 64, 71],   // Cmaj9
      [45, 52, 59, 60, 67],   // Am9
      [41, 48, 55, 57, 64],   // Fmaj9
      [43, 50, 57, 59, 66]    // G6/9
    ];
    var BELL = [72, 74, 76, 79, 81, 84];  // C major pentatonic, high
    var HOLD = 8;
    function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

    function build() {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1800; lp.Q.value = 0.3;
      lp.connect(master);
      // a soft echo for space
      var delay = ctx.createDelay(2), fb = ctx.createGain(), wet = ctx.createGain();
      delay.delayTime.value = 0.42; fb.gain.value = 0.38; wet.gain.value = 0.35;
      delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(lp);
      bus = ctx.createGain();
      bus.connect(lp); bus.connect(delay);
    }

    function tone(midi, t, len, level, type, detune) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = hz(midi); o.detune.value = detune || 0;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + Math.min(3, len / 3));
      g.gain.setValueAtTime(level, t + len - 3);
      g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(g); g.connect(bus);
      o.start(t); o.stop(t + len + 0.1);
    }
    function bell(midi, t) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = hz(midi);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      o.connect(g); g.connect(bus);
      o.start(t); o.stop(t + 3.6);
    }
    // plan the next chord a little before the current one ends
    function plan() {
      var t = ctx.currentTime + 0.1, chord = CHORDS[step % CHORDS.length];
      chord.forEach(function (m, i) {
        var lvl = i === 0 ? 0.07 : 0.035;
        tone(m, t, HOLD + 3, lvl, 'sine', 0);
        if (i > 0) tone(m, t, HOLD + 3, lvl * 0.5, 'triangle', i % 2 ? 6 : -6);
      });
      for (var k = 0; k < 3; k++) {
        if (Math.random() < 0.6) bell(BELL[Math.floor(Math.random() * BELL.length)], t + 1 + Math.random() * (HOLD - 2));
      }
      step++;
      timer = setTimeout(plan, HOLD * 1000);
    }

    return {
      start: function () {
        if (!ctx) build();
        var resumed = ctx.resume();
        return Promise.resolve(resumed).then(function () {
          if (ctx.state !== 'running') throw new Error('blocked');
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
          master.gain.linearRampToValueAtTime(SYNTH_VOLUME, ctx.currentTime + 2);
          if (!timer) plan();
        });
      },
      stop: function () {
        if (!ctx) return;
        clearTimeout(timer); timer = null;
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
        master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
        setTimeout(function () { if (!timer) ctx.suspend(); }, 700);
      }
    };
  }

  function getPlayer() {
    if (!player) player = file ? filePlayer() : synthPlayer();
    return player;
  }

  function start() {
    var p = getPlayer();
    if (!p) { btn.hidden = true; return; }
    on = true; show();
    p.start().catch(function () {
      // the browser wants a click first: keep the button off until then
      on = false; show();
      waitForClick();
    });
  }
  function stop() {
    on = false; show();
    if (player) player.stop();
  }

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (on) { stop(); remember(false); } else { start(); remember(true); }
  });

  // music left on last time: start at the first click or key press on the page
  function waitForClick() {
    var go = function (e) {
      if (e.target === btn) return cleanup();  // the button does it itself
      cleanup();
      if (!on && wanted()) start();
    };
    function cleanup() { ['pointerdown', 'keydown'].forEach(function (ev) { window.removeEventListener(ev, go, true); }); }
    ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, go, true); });
  }

  // quiet while the tab is in the background
  document.addEventListener('visibilitychange', function () {
    if (!player || !on) return;
    if (document.hidden) player.stop(); else player.start().catch(function () {});
  });

  show();
  if (wanted()) waitForClick();
})();
