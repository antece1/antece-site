/* The switch on the privacy page (/taiweian/privacy/): record this browser's visits or not.
   The page itself has no login and is not recorded (no gate.js on it). Turning recording off keeps
   'taiweian-no-record' in this browser (gate.js then sends nothing), deletes the rows this browser
   left, with the same 'forget' note the owner's login sends, and drops its random number. */
(function () {
  'use strict';
  var OWNER = 'taiweian-owner', VISITOR = 'taiweian-visitor', NO_RECORD = 'taiweian-no-record';
  var log = document.documentElement.getAttribute('data-log') || '';
  var box = document.getElementById('pChoice');
  if (!box) return;
  var state = box.querySelector('.p-state'), btn = box.querySelector('button'), msg = box.querySelector('.p-msg');
  var RECORDING = /^https:\/\//.test(log);

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch (e) { return false; } }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) { /* nothing kept anyway */ } }
  function forget(v) {
    if (!RECORDING || !/^[0-9a-f]{10}$/.test(v || '')) return;
    try {
      fetch(log, { method: 'POST', mode: 'no-cors', keepalive: true, credentials: 'omit', body: JSON.stringify({ e: 'forget', v: v }) })
        .catch(function () { /* the rows stay; the browser is still not recorded from now on */ });
    } catch (e) { /* old browser */ }
  }

  function show() {
    btn.hidden = true;
    box.classList.remove('is-off');
    if (!RECORDING) { state.textContent = '现在不记录任何访问。 · No visits are recorded at the moment.'; return; }
    if (get(OWNER) === '1') {
      state.textContent = '这是网站主人的浏览器，不会被记录。 · This is the site owner’s browser: it is never recorded.';
      return;
    }
    if (!put('taiweian-check', '1')) {
      state.textContent = '这个浏览器不让网站保存设置，所以这里的选择无法保存（也无法登录）。 · ' +
        'This browser does not let the site keep settings, so a choice here cannot be kept (and logging in does not work either).';
      return;
    }
    drop('taiweian-check');
    btn.hidden = false;
    if (get(NO_RECORD) === '1') {
      box.classList.add('is-off');
      state.textContent = '这个浏览器不会被记录。 · This browser is not recorded.';
      btn.textContent = '恢复记录 · Record this browser again';
    } else {
      state.textContent = '这个浏览器的访问会被记录。 · Visits from this browser are recorded.';
      btn.textContent = '不再记录，并删除已有记录 · Stop recording and delete its records';
    }
  }

  btn.addEventListener('click', function () {
    if (get(NO_RECORD) === '1') {
      drop(NO_RECORD);
      msg.textContent = '已恢复。 · Done: this browser is recorded again.';
    } else {
      if (!put(NO_RECORD, '1')) { msg.textContent = '没能保存。 · Could not save the choice.'; return; }
      var v = get(VISITOR);
      forget(v);
      drop(VISITOR);
      msg.textContent = v ? '已关闭，这个浏览器之前的记录已发送删除。 · Done: not recorded from now on, and its earlier records were sent for deletion.'
        : '已关闭，以后不再记录。 · Done: not recorded from now on.';
    }
    show();
  });
  show();
})();
