/* The visit records page, www.antece.com/taiweian/visits/: reads the rows from the Apps Script
   of the Google Sheet (data-log on <html>), with the viewer key, and shows them per visitor.
   Every value in a row may have been sent by anyone, so it is only ever put in as text. */
(function () {
  'use strict';
  var LOG = document.documentElement.getAttribute('data-log') || '', KEY_STORE = 'taiweian-visits-key';
  var SITE = 'www.antece.com', MAX_ROWS = 5000;  // MAX_ROWS_READ in the Apps Script
  var $ = function (id) { return document.getElementById(id); };
  var EVENTS = {
    gate: ['打开了登录页', 'Saw the login page'],
    fail: ['输错密码', 'Wrong password'],
    login: ['登录', 'Logged in'],
    view: ['打开页面', 'Opened a page'],
    open: ['看了', 'Opened']
  };
  // rows may hold any text, also 'constructor' or '__proto__': lists keyed by it have no built-in keys
  function dict() { return Object.create(null); }
  function eventOf(e) { return Object.prototype.hasOwnProperty.call(EVENTS, e) ? EVENTS[e] : null; }
  var names = { nodes: dict(), chapters: dict(), posts: dict(), locked: dict() };
  try {
    var raw = JSON.parse($('vNames').textContent);
    (raw.locked || []).forEach(function (id) { if (id) names.locked[id] = 1; });
    ['nodes', 'chapters', 'posts'].forEach(function (k) {
      (raw[k] || []).forEach(function (p) { if (p && p[1]) names[k][p[0]] = p[1]; });
    });
  } catch (e) { /* names stay empty: ids are shown instead */ }

  var rows = [], days = 30;
  try { days = +localStorage.getItem('taiweian-visits-days') || (localStorage.getItem('taiweian-visits-days') === '0' ? 0 : 30); } catch (e) { /* default */ }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function both(pair) { return pair[0] + ' · ' + pair[1]; }
  function getKey() { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch (e) { /* this tab only */ } }
  var keyInTab = '';
  function msg(t) { $('vMsg').textContent = t || ''; }

  // ---------- Reading a row ----------
  // columns: time, event, visitor, session, host, page, address, from, language, time zone, screen, browser
  function toRow(r) {
    return { t: new Date(r[0]), e: String(r[1]), v: String(r[2] || '?'), s: String(r[3]), host: String(r[4]), path: String(r[5]),
      hash: String(r[6]), ref: String(r[7]), lang: String(r[8]), tz: String(r[9]), scr: String(r[10]), ua: String(r[11]) };
  }
  function isBot(ua) { return /bot|crawl|spider|slurp|HeadlessChrome|Lighthouse|preview|facebookexternalhit|curl|python/i.test(ua); }
  function isTest(r) { return r.host !== SITE || isBot(r.ua); }
  function device(ua) {
    var os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
      : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
    var br = /LinkedInApp/.test(ua) ? 'LinkedIn' : /MicroMessenger/.test(ua) ? 'WeChat' : /Edg[A-Z]?\//.test(ua) ? 'Edge'
      : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
      : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
    var d = [os, br].filter(Boolean).join(' · ') || '未知 · Unknown';
    return isBot(ua) ? d + ' · 机器人/测试 Bot' : d;
  }
  // what a page and address show: the node's title where there is one
  function where(r) {
    var p = r.path || '';
    if (/^\/taiweian\/visits\//.test(p)) return '访问记录页 · This page';
    if (/^\/taiweian\/blog\/$/.test(p)) return '博客 · Blog';
    if (/^\/taiweian\/blog\//.test(p)) return '博客 · ' + (names.posts[p] || p.replace(/^\/taiweian\/blog\/|\/$/g, ''));
    if (p !== '/taiweian/' && p !== '/taiweian/index.html') return p;
    var h = r.hash.replace(/^#/, '');
    try { h = decodeURIComponent(h); } catch (e) { /* keep it as it is */ }
    if (!h) return '首页 · Home';
    var parts = h.split('/'), id = parts[0] === 'timeline' ? parts[1] : parts[1] || parts[0];
    if (parts[0] === 'timeline' && !id) return '时间线 · Timeline';
    if (!parts[1] && names.chapters[id]) return '章节 · ' + names.chapters[id];
    if (names.nodes[id]) return names.nodes[id];
    return names.locked[id] ? '加密节点 · Locked: ' + id : '#' + h;  // a locked node's title is encrypted
  }
  function when(d) {
    if (isNaN(d)) return '?';
    var now = new Date(), o = { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric';
    return d.toLocaleString('zh-CN', o);
  }
  function ago(d) {
    var s = (Date.now() - d) / 1000;
    if (s < 90) return '刚才 · just now';
    if (s < 3600) return Math.round(s / 60) + ' 分钟前 · min ago';
    if (s < 86400 * 2) return Math.round(s / 3600) + ' 小时前 · h ago';
    return Math.round(s / 86400) + ' 天前 · days ago';
  }
  function fromSite(ref) {
    if (!ref) return '';
    try { var u = new URL(ref); return u.hostname === SITE ? '' : u.hostname.replace(/^www\./, ''); } catch (e) { return ref.slice(0, 60); }
  }

  // ---------- Drawing ----------
  function shown() {
    var tests = $('vTests').checked, since = days ? Date.now() - days * 86400000 : 0;
    return rows.filter(function (r) { return (tests || !isTest(r)) && (!since || r.t >= since); });
  }
  function draw() {
    document.querySelectorAll('.v-range button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.days === days ? 'true' : 'false'); });
    var list = shown(), people = dict(), order = [];
    list.forEach(function (r) {
      var p = people[r.v];
      if (!p) { p = people[r.v] = { id: r.v, rows: [], sessions: dict(), counts: dict() }; order.push(p); }
      p.rows.push(r);
      p.sessions[r.s] = 1;
      p.counts[r.e] = (p.counts[r.e] || 0) + 1;
    });
    order.forEach(function (p) {
      p.rows.sort(function (a, b) { return a.t - b.t; });
      p.first = p.rows[0].t; p.last = p.rows[p.rows.length - 1].t;
      p.inside = !!(p.counts.login || p.counts.view || p.counts.open);
    });
    order.sort(function (a, b) { return b.last - a.last; });

    // numbers
    var stats = $('vStats');
    stats.textContent = '';
    var inside = order.filter(function (p) { return p.inside; }).length;
    [[order.length, '访客 · Visitors'], [inside, '进入了 · Got in'], [order.length - inside, '没进入 · Did not get in'],
      [list.filter(function (r) { return r.e === 'fail'; }).length, '输错密码 · Wrong passwords'],
      [list.filter(function (r) { return r.e === 'view' || r.e === 'open'; }).length, '浏览 · Page and node views']].forEach(function (s) {
      var tile = el('div', 'v-stat');
      tile.appendChild(el('b', null, String(s[0])));
      tile.appendChild(el('span', null, s[1]));
      stats.appendChild(tile);
    });

    // visitors
    var ol = $('vPeople');
    ol.textContent = '';
    if (!order.length) ol.appendChild(el('li', 'v-empty', '这段时间没有记录。 · Nothing in this time range.'));
    order.forEach(function (p) {
      var li = el('li', 'v-person' + (p.inside ? ' is-in' : ''));
      var last = p.rows[p.rows.length - 1];
      var head = el('div', 'v-person-head');
      head.appendChild(el('b', 'v-id', '访客 ' + p.id.slice(0, 6)));
      head.appendChild(el('span', 'v-tag', p.inside ? '进入了 · Got in' : '没进入 · Did not get in'));
      head.appendChild(el('span', 'v-when', ago(p.last) + '  ·  ' + when(p.last)));
      li.appendChild(head);
      var facts = el('dl', 'v-facts');
      function fact(k, v) { if (!v) return; facts.appendChild(el('dt', null, k)); facts.appendChild(el('dd', null, v)); }
      fact('设备 · Device', device(last.ua) + (last.scr ? '  ·  ' + last.scr : ''));
      fact('语言 · Language', [last.lang, last.tz].filter(Boolean).join('  ·  '));
      var from = p.rows.map(function (r) { return fromSite(r.ref); }).filter(Boolean);
      fact('来自 · From', from.filter(function (x, i) { return from.indexOf(x) === i; }).join(', '));
      fact('次数 · Visits', Object.keys(p.sessions).length + ' 次 · times' + (p.counts.fail ? '  ·  输错 ' + p.counts.fail + ' 次 wrong' : '') +
        '  ·  ' + when(p.first) + ' → ' + when(p.last));
      if (p.rows.some(function (r) { return r.host !== SITE; })) fact('网站 · Site', p.rows[0].host + '（测试 · test）');
      li.appendChild(facts);
      // what they looked at, in order, each once
      var seen = dict(), pages = [];
      p.rows.forEach(function (r) {
        if (r.e !== 'view' && r.e !== 'open') return;
        var w = where(r);
        if (seen[w]) { seen[w].n++; return; }
        seen[w] = { w: w, n: 1, t: r.t };
        pages.push(seen[w]);
      });
      if (pages.length) {
        var ul = el('ul', 'v-pages');
        pages.forEach(function (x) {
          var item = el('li', null, x.w + (x.n > 1 ? '  ×' + x.n : ''));
          item.title = when(x.t);
          ul.appendChild(item);
        });
        li.appendChild(ul);
      }
      ol.appendChild(li);
    });

    // every row, newest first
    var tb = $('vRows');
    tb.textContent = '';
    var newest = list.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 500);
    $('vRowsNote').textContent = list.length > newest.length ? '（最新 ' + newest.length + ' 条 · newest ' + newest.length + '）' : '';
    newest.forEach(function (r) {
      var ev = eventOf(r.e);
      var tr = el('tr', 'is-' + (ev ? r.e : 'other'));
      tr.appendChild(el('td', 'v-nowrap', when(r.t)));
      tr.appendChild(el('td', 'v-mono', r.v.slice(0, 6)));
      tr.appendChild(el('td', null, ev ? both(ev) : r.e));
      tr.appendChild(el('td', null, r.e === 'gate' || r.e === 'fail' || r.e === 'login' ? where({ path: r.path, hash: '' }) : where(r)));
      tr.appendChild(el('td', null, device(r.ua)));
      tb.appendChild(tr);
    });
  }

  // ---------- Talking to the Apps Script ----------
  function ask(action, key) {
    return fetch(LOG, { method: 'POST', body: JSON.stringify({ action: action, key: key }) }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function load(key, note) {
    msg('读取中… · Loading…');
    $('vReload').disabled = true;
    return ask('list', key).then(function (d) {
      if (!d || !d.ok) {
        if (d && d.error === 'key') { setKey(''); keyInTab = ''; showKeyForm('钥匙不对 · Wrong key'); return; }
        throw new Error('no data');
      }
      keyInTab = key;
      rows = (d.rows || []).map(toRow);
      $('vKey').hidden = true;
      $('vBody').hidden = false;
      msg((note ? note + '  ·  ' : '') + '共 ' + rows.length + ' 条记录 · ' + rows.length + ' rows' +
        (rows.length >= MAX_ROWS ? '（只读最新 ' + MAX_ROWS + ' 条 · the newest ' + MAX_ROWS + ' only）' : '') +
        '  ·  ' + when(new Date()) + ' 更新 · updated');
      draw();
    }).catch(function () {
      msg('读不到记录，请稍后再试。 · Could not read the records; try again later.');
    }).then(function () { $('vReload').disabled = false; });
  }
  function showKeyForm(text) {
    $('vBody').hidden = true;
    $('vKey').hidden = false;
    msg(text || '');
    $('vKeyInput').focus();
  }

  if (!/^https:\/\//.test(LOG)) {
    msg('还没有接上记录的地址（_data/taiweian.yml 里的 visit_log）。 · The record address (visit_log) is not set yet.');
    return;
  }
  $('vKey').addEventListener('submit', function (e) {
    e.preventDefault();
    var k = $('vKeyInput').value.trim();
    if (!k) { $('vKeyInput').focus(); return; }
    setKey(k);
    $('vKeyInput').value = '';
    load(k);
  });
  document.querySelectorAll('.v-range button').forEach(function (b) {
    b.addEventListener('click', function () {
      days = +b.dataset.days;
      try { localStorage.setItem('taiweian-visits-days', String(days)); } catch (e) { /* this tab only */ }
      draw();
    });
  });
  $('vTests').addEventListener('change', draw);
  $('vReload').addEventListener('click', function () { load(keyInTab || getKey()); });
  $('vForget').addEventListener('click', function () { setKey(''); keyInTab = ''; rows = []; showKeyForm('这个浏览器已忘记钥匙。 · This browser forgot the key.'); });
  $('vClear').addEventListener('click', function () {
    var btn = this;
    if (!rows.some(function (r) { return r.host !== SITE; })) { msg('没有测试记录。 · There are no test rows.'); return; }
    if (!window.confirm('删除表格里所有不是来自 ' + SITE + ' 的记录（在自己电脑上测试时留下的）？ · ' +
      'Delete every row in the sheet that is not from ' + SITE + ' (left by tests on your computer)?')) return;
    btn.disabled = true;
    ask('clear-test', keyInTab || getKey()).then(function (d) {
      if (d && d.ok) return load(keyInTab || getKey(), '已删除 ' + d.removed + ' 条 · Deleted ' + d.removed + ' rows');
      msg(d && d.error === 'busy' ? '表格正忙，请稍后再试。 · The sheet is busy; try again.' : '没能删除。 · Could not delete.');
    }).catch(function () { msg('没能删除。 · Could not delete.'); })
      .then(function () { btn.disabled = false; });
  });

  var saved = getKey();
  if (saved) load(saved);
  else showKeyForm();
})();
