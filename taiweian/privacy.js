/* The switch on the privacy page (/taiweian/privacy/): record this browser's visits or not.
   The page itself has no login and writes no row (no gate.js on it). Turning recording off keeps
   'taiweian-no-record' in this browser (gate.js then sends nothing) and asks the records to delete
   this browser's rows, with the same 'forget' note the owner's login sends. The browser's number
   is dropped only once the records say the rows are gone; until then the page tries again each
   time it is opened. data-recording on #pChoice says whether visits are recorded at all
   (`login:` and `visit_log:` both set, as gate.js needs). */
(function () {
  'use strict';
  var OWNER = 'taiweian-owner', VISITOR = 'taiweian-visitor', NO_RECORD = 'taiweian-no-record';
  var ID = /^[0-9a-f]{10}$/;
  var log = document.documentElement.getAttribute('data-log') || '';
  var box = document.getElementById('pChoice');
  if (!box) return;
  var state = box.querySelector('.p-state'), num = box.querySelector('.p-num'), btn = box.querySelector('button'),
    msg = box.querySelector('.p-msg');
  var RECORDING = box.getAttribute('data-recording') === '1' && /^https:\/\//.test(log);
  var busy = false;

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch (e) { return false; } }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) { /* nothing kept anyway */ } }
  function number() { var v = get(VISITOR); return ID.test(v || '') ? v : ''; }

  // true once the records answer that this browser's rows are deleted
  function forget(v) {
    if (!window.fetch) return Promise.resolve(false);
    return fetch(log, { method: 'POST', credentials: 'omit', body: JSON.stringify({ e: 'forget', v: v }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { return !!(d && d.ok); })
      .catch(function () { return false; });
  }
  // off, with a number left: its rows are not deleted yet
  function deleteRows(after) {
    var v = number();
    if (!v || get(NO_RECORD) !== '1') { after(true); return; }
    busy = true; btn.disabled = true;
    msg.textContent = '正在删除这个浏览器的记录… · Deleting this browser’s records…';
    forget(v).then(function (ok) {
      busy = false; btn.disabled = false;
      if (ok && number() === v) drop(VISITOR);
      after(ok);
    });
  }

  function show() {
    btn.hidden = true;
    num.textContent = '';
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
    var v = number();
    if (v) num.textContent = '这个浏览器的编号 · This browser’s number: ' + v;
    btn.hidden = false;
    if (get(NO_RECORD) === '1') {
      box.classList.add('is-off');
      state.textContent = '这个浏览器不会被记录。 · This browser is not recorded.';
      btn.textContent = '恢复记录 · Record this browser again';
      btn.setAttribute('data-action', 'on');
    } else {
      state.textContent = '这个浏览器的访问会被记录。 · Visits from this browser are recorded.';
      btn.textContent = '不再记录，并删除已有记录 · Stop recording and delete its records';
      btn.setAttribute('data-action', 'off');
    }
  }

  function deleted(ok) {
    msg.textContent = ok ? '已关闭：以后不再记录，这个浏览器之前的记录已删除。 · Done: not recorded from now on, and this browser’s earlier records are deleted.'
      : '已关闭，以后不再记录。之前的记录还没删掉，下次打开这一页会再试。 · Done: not recorded from now on. ' +
        'Its earlier records could not be deleted yet; this page tries again the next time you open it.';
    show();
  }

  btn.addEventListener('click', function () {
    if (busy) return;
    var want = btn.getAttribute('data-action'), off = get(NO_RECORD) === '1';
    if ((want === 'off') === off) { show(); return; }  // changed elsewhere (another tab, a page from the history)
    if (want === 'on') {
      drop(NO_RECORD);
      msg.textContent = '已恢复。 · Done: this browser is recorded again.';
      show();
      return;
    }
    if (!put(NO_RECORD, '1')) { msg.textContent = '没能保存。 · Could not save the choice.'; return; }
    show();
    deleteRows(deleted);
  });
  // the choice may have changed in another tab, or this page may come back from the history
  window.addEventListener('pageshow', function (e) { if (e.persisted && !busy) show(); });
  window.addEventListener('storage', function () { if (!busy) show(); });

  show();
  // turned off before, but the rows were not deleted then: try again
  if (RECORDING && get(NO_RECORD) === '1' && number() && get(OWNER) !== '1') deleteRows(function (ok) { if (ok) deleted(true); else msg.textContent = ''; show(); });
})();
