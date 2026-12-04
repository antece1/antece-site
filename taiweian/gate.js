/* The login page in front of everything under www.antece.com/taiweian/, and the visit records.
   <html class="gate"> hides the page (gate.css) until a password has been typed in this browser tab.
   The passwords are not here: data-salt, data-owner and data-guest on <html> are PBKDF2-SHA256
   hashes, from `login:` in _data/taiweian.yml. The owner's password marks this browser as the
   owner's: nothing it does is recorded, and the rows it left before logging in are deleted.
   With data-log (`visit_log:`), everyone else's visits are sent to that address (see _HOW-TO.md);
   only while there is a login page, which tells visitors so and links to the privacy page, where a
   browser can be taken out of the records (privacy.js). This keeps casual visitors out; it does
   not encrypt the page. */
(function () {
  'use strict';
  var root = document.documentElement, ROUNDS = 600000, MAX_NOTES = 300;
  var LOGIN = 'taiweian-login', OWNER = 'taiweian-owner', VISITOR = 'taiweian-visitor',
    VISIT = 'taiweian-visit', SAW_GATE = 'taiweian-gate-seen', SENT_FROM = 'taiweian-from-sent',
    NO_RECORD = 'taiweian-no-record';  // set on the privacy page (privacy.js): this browser is not recorded
  function attr(n) { return root.getAttribute(n) || ''; }
  var cfg = { salt: attr('data-salt'), owner: attr('data-owner'), guest: attr('data-guest'), log: attr('data-log') };
  function get(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function put(store, k, v) { try { window[store].setItem(k, v); return true; } catch (e) { return false; } }
  function drop(store, k) { try { window[store].removeItem(k); } catch (e) { /* nothing kept anyway */ } }

  // ---------- Visit records ----------
  var RECORDING = /^https:\/\//.test(cfg.log) && !!cfg.salt;
  function role() {
    var v = get('sessionStorage', LOGIN);
    return !v ? '' : cfg.owner && v === cfg.owner ? 'owner' : cfg.guest && v === cfg.guest ? 'guest' : '';
  }
  function isOwner() { return get('localStorage', OWNER) === '1' || role() === 'owner'; }
  function optedOut() { return get('localStorage', NO_RECORD) === '1'; }
  function newId() {
    var a = new Uint8Array(5);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (var i = 0; i < a.length; i++) a[i] = Math.random() * 256;
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  // a random number for this browser (visitor) and for this tab (visit). Read from storage each
  // time, so a number the privacy page dropped is not used again; kept here only for when storage
  // is blocked
  var ids = {};
  function idIn(store, k) {
    var v = get(store, k);
    if (!/^[0-9a-f]{10}$/.test(v || '')) {
      v = newId();
      if (!put(store, k, v) && ids[k]) v = ids[k];
    }
    ids[k] = v;
    return v;
  }
  // without the visitor's cookies where the browser can; sendBeacon otherwise
  function send(note) {
    var body = JSON.stringify(note);
    try {
      if (window.fetch) {
        fetch(cfg.log, { method: 'POST', mode: 'no-cors', keepalive: true, credentials: 'omit', body: body }).catch(function () { /* not recorded */ });
        return;
      }
    } catch (err) { /* fall through */ }
    try { if (navigator.sendBeacon) navigator.sendBeacon(cfg.log, new Blob([body], { type: 'text/plain' })); } catch (err) { /* not recorded */ }
  }
  var notes = 0;
  function record(e, hash) {
    if (!RECORDING || isOwner() || optedOut() || notes >= MAX_NOTES) return;
    notes++;
    var first = !get('sessionStorage', SENT_FROM);
    if (first) put('sessionStorage', SENT_FROM, '1');
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (err) { /* old browser */ }
    send({
      e: e, v: idIn('localStorage', VISITOR), s: idIn('sessionStorage', VISIT),
      host: location.hostname, path: location.pathname, hash: hash == null ? location.hash : hash,
      ref: first ? document.referrer : '', lang: navigator.language || '', tz: tz,
      scr: screen.width + 'x' + screen.height, ua: navigator.userAgent
    });
  }
  // the owner's browser: the rows it left before logging in are deleted
  function forget() {
    var v = ids[VISITOR] || get('localStorage', VISITOR);
    if (RECORDING && /^[0-9a-f]{10}$/.test(v || '')) send({ e: 'forget', v: v });
  }
  // not for a page the browser loads ahead and nobody may ever look at
  function whenShown(fn) {
    if (document.prerendering) document.addEventListener('prerenderingchange', fn, { once: true });
    else fn();
  }
  // the nodes opened on the flowchart (flow.js says which); not the one the page opened with,
  // which the 'view' row already has
  function watchNodes() {
    var shown = location.hash.slice(1).split('/').pop(), waiting = null, timer = 0, closing = 0, started = false;
    document.addEventListener('DOMContentLoaded', function () { started = true; });  // flow.js (defer) has run by then
    function flush() { clearTimeout(timer); if (waiting !== null) { var h = waiting; waiting = null; record('open', h); } }
    document.addEventListener('taiweian:node', function (ev) {
      var id = (ev.detail && ev.detail.id) || '';
      if (!started) { shown = id; return; }
      if (!id) {  // closed; unless the same node opens again at once (switching views)
        clearTimeout(closing);
        closing = setTimeout(function () { closing = 0; shown = ''; flush(); }, 0);
        return;
      }
      if (closing) { clearTimeout(closing); closing = 0; flush(); }
      if (id === shown) return;
      shown = id;
      clearTimeout(timer);  // a quick hop to the next node: only the last one counts
      waiting = location.hash;
      timer = setTimeout(flush, 1200);
    });
    window.addEventListener('pagehide', flush);
  }

  if (!root.classList.contains('gate') || role()) {
    root.classList.remove('gate');
    if (isOwner()) {  // the owner's browser: say once more that its rows go, then it keeps no number
      if (RECORDING && get('localStorage', VISITOR)) { forget(); drop('localStorage', VISITOR); }
      return;
    }
    whenShown(function () { record('view'); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) record('view'); });  // back to this page
    watchNodes();
    return;
  }

  // ---------- The login page ----------
  // the page stays hidden even if gate.css does not load
  var hide = document.createElement('style');
  hide.textContent = 'html.gate body > :not(#gate):not(noscript) { display: none !important; }';
  document.head.appendChild(hide);
  // the login page came back from the browser's history after a login
  window.addEventListener('pageshow', function (e) { if (e.persisted && role()) location.reload(); });
  if (!get('sessionStorage', SAW_GATE)) {
    put('sessionStorage', SAW_GATE, '1');
    whenShown(function () { record('gate'); });
  }

  function bytes(b64) { return Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); }); }
  function base64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
  function hash(password) {
    var subtle = window.crypto.subtle;
    return subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']).then(function (key) {
      return subtle.deriveBits({ name: 'PBKDF2', salt: bytes(cfg.salt), iterations: ROUNDS, hash: 'SHA-256' }, key, 256);
    }).then(base64);
  }

  // as soon as there is a body: DOMContentLoaded would wait for flow.js
  if (document.body) build();
  else new MutationObserver(function (_, seen) {
    if (document.body) { seen.disconnect(); build(); }
  }).observe(root, { childList: true });

  function build() {
    var gate = document.createElement('main');
    gate.id = 'gate';
    gate.innerHTML =
      '<form class="gate-box">' +
        '<p class="gate-kicker">ANTECE.COM / TAIWEIAN</p>' +
        '<h1>登录<span> Log in</span></h1>' +
        '<label for="gateInput">请输入密码 · Enter the password</label>' +
        '<div class="gate-row"><input id="gateInput" type="password" autocomplete="current-password" placeholder="密码 · Password">' +
        '<button type="submit">进入 · Enter</button></div>' +
        '<p class="gate-msg" role="status" aria-live="polite"></p>' +
        (RECORDING ? '<p class="gate-note">本站会记录访问，只有站长本人能看；浏览器里会存一个随机编号（不是 Cookie）。 · ' +
          'Visits are recorded for the site owner only, with a random number kept in this browser (not a cookie).</p>' : '') +
        '<p class="gate-links"><a href="/taiweian/privacy/">隐私和你的选择 · Privacy &amp; your choices</a></p>' +
      '</form>';
    document.body.insertBefore(gate, document.body.firstChild);
    var form = gate.firstChild, input = form.querySelector('input'), btn = form.querySelector('button'), msg = form.querySelector('.gate-msg');
    input.focus();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      form.classList.remove('is-wrong');
      if (!input.value) { input.focus(); return; }
      if (!window.crypto || !window.crypto.subtle) { msg.textContent = '此浏览器无法登录 · This browser cannot log in (needs HTTPS)'; return; }
      msg.textContent = '登录中… · Logging in…';
      btn.disabled = true;
      var typed = input.value;
      Promise.resolve(typed).then(hash).then(function (h) {
        var who = cfg.owner && h === cfg.owner ? 'owner' : cfg.guest && h === cfg.guest ? 'guest' : '';
        if (!who) {
          record('fail');
          msg.textContent = '密码不对 · Wrong password';
          void form.offsetWidth;
          form.classList.add('is-wrong');
          if (input.value === typed) input.select();  // unless the next try is being typed
          btn.disabled = false;
          return;
        }
        if (!put('sessionStorage', LOGIN, h)) {
          msg.textContent = '浏览器不允许保存登录 · This browser does not keep the login';
          btn.disabled = false;
          return;
        }
        if (who === 'owner') {
          forget();
          put('localStorage', OWNER, '1');  // this browser is the owner's: never recorded
        } else record('login');
        location.reload();  // the page starts from the beginning, at the same address
      }).catch(function () {
        msg.textContent = '现在无法登录 · Could not check the password';
        btn.disabled = false;
      });
    });
  }
})();
