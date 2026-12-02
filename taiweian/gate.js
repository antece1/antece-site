/* The login page in front of everything under www.antece.com/taiweian/.
   <html class="gate"> hides the page (gate.css) until the password has been typed in this browser
   tab. The password itself is not here: data-login on <html> is "salt.hash" (PBKDF2-SHA256), from
   `login:` in _data/taiweian.yml. This keeps casual visitors out; it does not encrypt the page. */
(function () {
  'use strict';
  var root = document.documentElement, STORE = 'taiweian-login', ROUNDS = 600000;
  if (!root.classList.contains('gate')) return;  // no login is set
  var want = root.getAttribute('data-login') || '';
  function loggedIn() {
    try { return sessionStorage.getItem(STORE) === want; } catch (e) { return false; }
  }
  if (loggedIn()) { root.classList.remove('gate'); return; }
  // the page stays hidden even if gate.css does not load
  var hide = document.createElement('style');
  hide.textContent = 'html.gate body > :not(#gate):not(noscript) { display: none !important; }';
  document.head.appendChild(hide);
  // the login page came back from the browser's history after a login
  window.addEventListener('pageshow', function (e) { if (e.persisted && loggedIn()) location.reload(); });

  function bytes(b64) { return Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); }); }
  function base64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
  function hash(password) {
    var subtle = window.crypto.subtle;
    return subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']).then(function (key) {
      return subtle.deriveBits({ name: 'PBKDF2', salt: bytes(want.split('.')[0]), iterations: ROUNDS, hash: 'SHA-256' }, key, 256);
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
        if (h !== want.split('.')[1]) {
          msg.textContent = '密码不对 · Wrong password';
          void form.offsetWidth;
          form.classList.add('is-wrong');
          if (input.value === typed) input.select();  // unless the next try is being typed
          btn.disabled = false;
          return;
        }
        try { sessionStorage.setItem(STORE, want); } catch (err) {
          msg.textContent = '浏览器不允许保存登录 · This browser does not keep the login';
          btn.disabled = false;
          return;
        }
        location.reload();  // the page starts from the beginning, at the same address
      }).catch(function () {
        msg.textContent = '现在无法登录 · Could not check the password';
        btn.disabled = false;
      });
    });
  }
})();
