/* Chapter flowchart for www.antece.com/taiweian/
   The chapters and nodes come from _data/taiweian_flow.yml (inlined into the page as JSON). */
(function () {
  'use strict';

  var data = JSON.parse(document.getElementById('flow-data').textContent);
  var chapters = data.chapters || [];
  var IMG = '/taiweian/img/pf/';
  var FULL = IMG + 'full/';  // original photos (<name>.jpg); IMG has lighter .webp copies
  var STORE = 'taiweian-flow-visited';

  // Node sizes. h and a (the height where lines attach) are derived below.
  var SIZES = {
    start: { w: 220, thumb: 110, label: 30, sub: 18, chev: 24 },
    scene: { w: 196, thumb: 98, label: 25, sub: 17, chev: 0 },
    end: { w: 192, thumb: 96, label: 25, sub: 17, chev: 0 },
    step: { w: 164, thumb: 0, label: 25, sub: 17, chev: 0 },
    link: { w: 164, thumb: 0, label: 25, sub: 17, chev: 0 }
  };
  Object.keys(SIZES).forEach(function (k) {
    var s = SIZES[k];
    s.h = s.chev * 2 + s.thumb + s.label + s.sub;
    s.a = s.chev + s.thumb + s.label / 2;
  });
  var GAP_X = 96, GAP_Y = 22;
  var PAD = { l: 70, t: 200, r: 340, b: 150 };

  var $ = function (id) { return document.getElementById(id); };
  var viewport = $('viewport'), sizer = $('sizer'), canvas = $('canvas');
  var shapesSvg = $('shapes'), edgesSvg = $('edges'), groupsLayer = $('groups'), nodesLayer = $('nodes');
  var panel = $('panel');

  // ---------- Visited state ----------
  var visited;
  try { visited = new Set(JSON.parse(localStorage.getItem(STORE) || '[]')); } catch (e) { visited = new Set(); }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(Array.from(visited))); } catch (e) { /* private mode */ } }
  function key(ch, n) { return ch.id + '/' + n.id; }
  function isVisited(ch, n) { return visited.has(key(ch, n)); }

  var current = null;      // current chapter
  var currentNode = null;  // node open in the panel
  var zoom = 1;
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var layouts = {};

  // ---------- Layout: a left-to-right tree ----------
  function layout(ch) {
    if (layouts[ch.id]) return layouts[ch.id];
    var nodes = ch.nodes.map(function (raw) {
      var n = Object.assign({}, raw);
      n.from = [].concat(raw.from || []);
      n.kids = [];
      n.S = SIZES[raw.kind] || SIZES.step;
      return n;
    });
    var byId = {};
    nodes.forEach(function (n) { byId[n.id] = n; n.hangs = []; });
    nodes.forEach(function (n) { var p = byId[n.from[0]]; if (p) { n.parent = p; } });
    // A node where branches meet hangs from the node where those branches split,
    // so it sits centred on the fan instead of inside one branch.
    function ancestors(n) { var out = []; while (n) { out.push(n); n = n.hang || n.parent; } return out; }
    nodes.forEach(function (n) {
      var ps = n.from.map(function (id) { return byId[id]; }).filter(Boolean);
      if (ps.length > 1) {
        var others = ps.slice(1).map(ancestors);
        var lca = ancestors(ps[0]).filter(function (a) {
          return others.every(function (list) { return list.indexOf(a) >= 0; });
        })[0];
        if (lca && lca !== ps[0]) { n.hang = lca; n.parent = null; lca.hangs.push(n); return; }
      }
      if (n.parent) n.parent.kids.push(n);
    });

    function depthOf(n, guard) {
      if (n.depth != null) return n.depth;
      if (guard > 50) return 0;
      var ds = n.from.map(function (id) { return byId[id]; }).filter(Boolean).map(function (p) { return depthOf(p, guard + 1); });
      n.depth = ds.length ? Math.max.apply(null, ds) + 1 : 0;
      return n.depth;
    }
    nodes.forEach(function (n) { depthOf(n, 0); });

    var colW = [];
    nodes.forEach(function (n) { colW[n.depth] = Math.max(colW[n.depth] || 0, n.S.w); });
    var colX = [], x = PAD.l;
    for (var d = 0; d < colW.length; d++) { colX[d] = x; x += (colW[d] || 0) + GAP_X; }

    // Stack a list of subtrees around a centre line; returns offsets and extents.
    function stack(list) {
      if (!list.length) return { rel: [], up: 0, dn: 0 };
      list.forEach(measure);
      if (list.length === 1) return { rel: [0], up: list[0].up, dn: list[0].dn };
      var cur = 0, rel = [];
      list.forEach(function (k, i) { if (i) cur += GAP_Y; cur += k.up; rel.push(cur); cur += k.dn; });
      var mid = (rel[0] + rel[rel.length - 1]) / 2;
      return { rel: rel.map(function (r) { return r - mid; }), up: mid, dn: cur - mid };
    }
    // extents above (up) and below (dn) each node's line height
    function measure(n) {
      var kids = stack(n.kids), hangs = stack(n.hangs);
      n.rel = kids.rel;
      n.hangRel = hangs.rel;
      n.up = Math.max(n.S.a, kids.up, hangs.up);
      n.dn = Math.max(n.S.h - n.S.a, kids.dn, hangs.dn);
    }
    function place(n, ay) {
      n.ay = ay;
      n.kids.forEach(function (k, i) { place(k, ay + n.rel[i]); });
      n.hangs.forEach(function (k, i) { place(k, ay + n.hangRel[i]); });
    }
    var roots = nodes.filter(function (n) { return !n.parent && !n.hang; });
    var y = PAD.t;
    roots.forEach(function (r) { measure(r); place(r, y + r.up); y += r.up + r.dn + GAP_Y * 3; });

    var maxX = 0, maxY = 0, minY = 1e9;
    nodes.forEach(function (n) {
      n.x = colX[n.depth] + (colW[n.depth] - n.S.w) / 2;
      n.y = n.ay - n.S.a;
      maxX = Math.max(maxX, n.x + n.S.w);
      maxY = Math.max(maxY, n.y + n.S.h);
      minY = Math.min(minY, n.y);
    });

    var edges = [];
    nodes.forEach(function (c) {
      c.from.forEach(function (pid) {
        var p = byId[pid];
        if (p) edges.push({ p: p, c: c, trunk: colX[c.depth] - GAP_X / 2 });
      });
    });

    var groups = {};
    nodes.forEach(function (n) {
      if (!n.group) return;
      var g = groups[n.group] || (groups[n.group] = { label: n.group, x1: 1e9, y1: 1e9, x2: -1e9, y2: -1e9 });
      g.x1 = Math.min(g.x1, n.x); g.y1 = Math.min(g.y1, n.y);
      g.x2 = Math.max(g.x2, n.x + n.S.w); g.y2 = Math.max(g.y2, n.y + n.S.h);
    });
    var groupList = Object.keys(groups).map(function (k) {
      var g = groups[k];
      g.x1 -= 22; g.y1 -= 20; g.x2 += 22; g.y2 += 42;
      maxY = Math.max(maxY, g.y2);
      return g;
    });

    var L = {
      nodes: nodes, byId: byId, edges: edges, groups: groupList,
      W: maxX + PAD.r, H: maxY + PAD.b, top: minY - 20, bottom: maxY
    };
    layouts[ch.id] = L;
    return L;
  }

  // ---------- Background: big translucent triangles ----------
  function rng(seed) {
    return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  }
  function shapes(W, H, seed) {
    var r = rng(seed), out = '', step = 700;
    for (var x0 = -400; x0 < W + 400; x0 += step) {
      for (var k = 0; k < 3; k++) {
        var x = x0 + r() * step, y = r() * H, s = 560 + r() * 820;
        var dir = r() < 0.65 ? 1 : -1;
        var pts = [[x, y - s / 2], [x, y + s / 2], [x + dir * s * 0.6, y]];
        var light = r() < 0.78;
        var op = light ? 0.12 + r() * 0.26 : 0.04 + r() * 0.06;
        out += '<polygon points="' + pts.map(function (p) { return Math.round(p[0]) + ',' + Math.round(p[1]); }).join(' ') +
          '" fill="' + (light ? '#ffffff' : '#56606b') + '" fill-opacity="' + op.toFixed(2) + '"/>';
      }
    }
    return out;
  }

  // ---------- Rendering ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function isExternal(url) { return /^https?:\/\//.test(url || ''); }
  function initials(title) {
    var words = String(title).replace(/[^\w\s一-鿿]/g, ' ').trim().split(/\s+/);
    if (/[一-鿿]/.test(words[0] || '')) return words[0].slice(0, 2);
    var acronym = words.filter(function (w) { return /^[A-Z0-9]{2,4}$/.test(w); })[0];
    if (acronym) return acronym;
    return words.slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }

  function nodeEl(n) {
    var isLink = n.kind === 'link' && n.url;
    var e = el(isLink ? 'a' : 'button', 'node node--' + n.kind);
    if (isLink) {
      e.href = n.url;
      if (isExternal(n.url)) { e.target = '_blank'; e.rel = 'noopener'; }
    } else {
      e.type = 'button';
    }
    e.draggable = false;
    e.dataset.id = n.id;
    e.style.left = n.x + 'px';
    e.style.top = n.y + 'px';
    e.style.width = n.S.w + 'px';
    e.style.setProperty('--d', n.depth);
    e.setAttribute('aria-label', n.title + (n.sub ? ', ' + n.sub : '') + (isLink && isExternal(n.url) ? ' (opens in a new tab)' : ''));

    if (n.S.chev) {
      e.style.padding = n.S.chev + 'px 0';
      var top = el('span', 'chev chev--top');
      top.style.height = n.S.chev + 'px';
      e.appendChild(top);
    }
    if (n.S.thumb) {
      var t = el('span', 'node-thumb');
      t.style.height = n.S.thumb + 'px';
      if (n.thumb) {
        var img = new Image();
        img.src = IMG + n.thumb + '-t.webp';
        img.alt = '';
        img.decoding = 'async';
        img.draggable = false;
        t.appendChild(img);
      } else {
        t.classList.add('node-thumb--empty');
        t.appendChild(el('span', 'node-mark', initials(n.title)));
      }
      e.appendChild(t);
    }
    var label = el('span', 'node-label');
    label.style.height = n.S.label + 'px';
    if (n.kind === 'end') label.appendChild(el('span', n.goto ? 'node-ico node-ico--goto' : 'node-ico'));
    label.appendChild(el('span', 'node-title', n.title));
    if (isLink) label.appendChild(el('span', 'node-ext', isExternal(n.url) ? '↗' : '→'));
    e.appendChild(label);
    var sub = el('span', 'node-sub', n.sub || '');
    sub.style.height = n.S.sub + 'px';
    e.appendChild(sub);
    if (n.S.chev) { var bottom = el('span', 'chev chev--bottom'); bottom.style.height = n.S.chev + 'px'; e.appendChild(bottom); }
    return e;
  }

  function render(ch, index) {
    var L = layout(ch);
    canvas.style.width = L.W + 'px';
    canvas.style.height = L.H + 'px';

    shapesSvg.setAttribute('width', L.W);
    shapesSvg.setAttribute('height', L.H);
    shapesSvg.innerHTML = shapes(L.W, L.H, 7919 * (index + 3));

    edgesSvg.setAttribute('width', L.W);
    edgesSvg.setAttribute('height', L.H);
    var svg = '';
    L.edges.forEach(function (e, i) {
      var x1 = e.p.x + e.p.S.w, y1 = e.p.ay, x2 = e.c.x, y2 = e.c.ay;
      var d = y1 === y2 ? 'M' + x1 + ' ' + y1 + 'H' + x2 : 'M' + x1 + ' ' + y1 + 'H' + e.trunk + 'V' + y2 + 'H' + x2;
      svg += '<path data-e="' + i + '" d="' + d + '"/>';
      svg += '<circle data-e="' + i + '" cx="' + x2 + '" cy="' + y2 + '" r="3"/>';
    });
    edgesSvg.innerHTML = svg;

    groupsLayer.textContent = '';
    L.groups.forEach(function (g) {
      var box = el('div', 'group');
      box.style.left = g.x1 + 'px';
      box.style.top = g.y1 + 'px';
      box.style.width = (g.x2 - g.x1) + 'px';
      box.style.height = (g.y2 - g.y1) + 'px';
      box.appendChild(el('span', null, g.label));
      groupsLayer.appendChild(box);
    });

    nodesLayer.textContent = '';
    L.nodes.forEach(function (n) { nodesLayer.appendChild(nodeEl(n)); });

    canvas.classList.remove('is-in');
    void canvas.offsetWidth;
    canvas.classList.add('is-in');
  }

  function refresh() {
    if (!current) return;
    var L = layout(current);
    nodesLayer.querySelectorAll('.node').forEach(function (e) {
      var n = L.byId[e.dataset.id];
      e.classList.toggle('is-visited', isVisited(current, n));
      e.classList.toggle('is-current', !!currentNode && currentNode.id === n.id && !panel.hidden);
    });
    edgesSvg.querySelectorAll('[data-e]').forEach(function (e) {
      var edge = L.edges[+e.getAttribute('data-e')];
      e.classList.toggle('on', isVisited(current, edge.p) && isVisited(current, edge.c));
    });
    $('pct').textContent = pct(current) + '%';
    document.querySelectorAll('.ch-btn').forEach(function (b) {
      var ch = chapters[+b.dataset.i];
      b.classList.toggle('is-active', ch === current);
      b.setAttribute('aria-current', ch === current ? 'true' : 'false');
      b.querySelector('i span').style.width = pct(ch) + '%';
    });
  }

  function pct(ch) {
    var count = ch.nodes.filter(function (n) { return isVisited(ch, n); }).length;
    return Math.round((count / Math.max(ch.nodes.length, 1)) * 100);
  }

  function visit(n) {
    visited.add(key(current, n));
    save();
    refresh();
  }

  // ---------- Zoom and scrolling ----------
  // A chapter smaller than the screen is centred (offX / offY); bigger ones scroll.
  var offX = 0, offY = 0;
  function applyZoom(z) {
    var L = layout(current), vw = viewport.clientWidth, vh = viewport.clientHeight;
    zoom = z;
    offX = Math.max(0, (vw - L.W * z) / 2);
    offY = Math.max(0, (vh - L.H * z) / 2);
    canvas.style.transform = 'translate(' + offX + 'px,' + offY + 'px) scale(' + z + ')';
    sizer.style.width = (Math.max(L.W * z, vw) + panelW()) + 'px';
    sizer.style.height = Math.max(L.H * z, vh) + 'px';
  }
  function setZoom(z, cx, cy) {
    z = Math.min(1.4, Math.max(0.35, z));
    if (cx == null) { cx = viewport.clientWidth / 2; cy = viewport.clientHeight / 2; }
    var wx = (viewport.scrollLeft + cx - offX) / zoom, wy = (viewport.scrollTop + cy - offY) / zoom;
    applyZoom(z);
    viewport.scrollLeft = offX + wx * z - cx;
    viewport.scrollTop = offY + wy * z - cy;
  }
  function fitZoom() {
    var L = layout(current);
    return Math.min(viewport.clientWidth / L.W, viewport.clientHeight / L.H);
  }
  // the free band between the title (top) and the chapter tabs (bottom)
  function band() {
    var vh = viewport.clientHeight;
    return viewport.clientWidth < 760 ? { top: 110, bottom: vh - 90 } : { top: 140, bottom: vh - 90 };
  }
  function defaultZoom() {
    var L = layout(current), b = band();
    if (viewport.clientWidth < 760) return 0.78;
    return Math.min(1, Math.max(0.75, (b.bottom - b.top) / (L.bottom - L.top)));
  }
  // the part of the screen the open panel covers
  function panelW() {
    return panel.hidden ? 0 : Math.min(panel.offsetWidth, viewport.clientWidth * 0.6);
  }
  function scrollToNode(n, smooth) {
    var targetX = (viewport.clientWidth - panelW()) / 2;
    var left = offX + (n.x + n.S.w / 2) * zoom - targetX;
    var top = offY + n.ay * zoom - viewport.clientHeight / 2;
    viewport.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  }

  // ---------- Chapters ----------
  function buildChapterNav() {
    var nav = $('chapters');
    chapters.forEach(function (ch, i) {
      var b = el('button', 'ch-btn');
      b.type = 'button';
      b.dataset.i = i;
      b.appendChild(el('small', null, pad2(i) + ' · ' + (ch.zh || '')));
      b.appendChild(el('b', null, ch.title));
      var bar = el('i');
      bar.appendChild(el('span'));
      b.appendChild(bar);
      b.addEventListener('click', function () { openChapter(ch.id); });
      nav.appendChild(b);
    });
  }
  function pad2(i) { return (i < 10 ? '0' : '') + i; }

  function openChapter(id, nodeId) {
    var index = chapters.findIndex(function (c) { return c.id === id; });
    if (index < 0) index = 0;
    var ch = chapters[index];
    var L = layout(ch);
    closePanel(true);
    current = ch;
    var start = L.nodes.filter(function (n) { return n.kind === 'start'; })[0] || L.nodes[0];
    visited.add(key(ch, start));
    save();
    render(ch, index);
    applyZoom(defaultZoom());
    var b = band();
    viewport.scrollLeft = 0;
    viewport.scrollTop = Math.max(0, offY + ((L.top + L.bottom) / 2) * zoom - (b.top + b.bottom) / 2);
    $('chapterTitle').textContent = ch.title;
    $('chapterNo').textContent = 'CHAPTER ' + pad2(index) + ' · ' + (ch.zh || '');
    document.title = ch.title + ' · ' + document.querySelector('.hud-name').textContent;
    refresh();
    var target = nodeId && L.byId[nodeId];
    if (target && target.kind !== 'link') openNode(target);
    else setHash(ch.id);
  }

  // ---------- Nodes: open, panel ----------
  function kidsOf(n) {
    return layout(current).nodes.filter(function (c) { return c.from.indexOf(n.id) >= 0; });
  }
  function parentsOf(n) {
    var L = layout(current);
    return n.from.map(function (id) { return L.byId[id]; }).filter(Boolean);
  }

  function activate(n) {
    visit(n);
    if (n.goto) {
      var hadFocus = panel.contains(document.activeElement);
      openChapter(n.goto);
      var start = nodesLayer.querySelector('.node--start');
      if (start && (hadFocus || document.activeElement === document.body)) start.focus({ preventScroll: true });
      return;
    }
    openNode(n);
  }

  function openNode(n) {
    var hadFocus = !panel.hidden && panel.contains(document.activeElement);
    currentNode = n;
    visited.add(key(current, n));
    save();
    $('panelKicker').textContent = current.title + (n.group ? ' · ' + n.group : '');
    $('panelTitle').textContent = n.title;
    $('panelSub').textContent = n.sub || '';
    $('panelText').textContent = n.text || '';

    var photos = (n.photos || []).slice();
    var hero = $('panelHero'), heroImg = hero.querySelector('img');
    hero.hidden = !(photos.length || n.thumb);
    heroImg.alt = n.title;
    if (photos.length) showPhoto(heroImg, photos[0]);
    else if (n.thumb) { heroImg.dataset.want = ''; heroImg.src = IMG + n.thumb + '-t.webp'; }
    else { heroImg.dataset.want = ''; heroImg.removeAttribute('src'); }
    $('panelHeroBtn').disabled = !photos.length;
    $('panelZoom').hidden = !photos.length;
    $('panelHeroBtn').onclick = $('panelZoom').onclick = function () { if (photos.length) openLightbox(photos, 0, n.title); };

    var points = $('panelPoints');
    points.textContent = '';
    (n.points || []).forEach(function (p) { points.appendChild(el('li', null, p)); });

    var grid = $('panelPhotos');
    grid.textContent = '';
    if (photos.length > 1) {
      photos.forEach(function (p, i) {
        var b = el('button');
        b.type = 'button';
        b.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + photos.length);
        var img = new Image();
        img.src = IMG + p + '.webp';
        img.alt = '';
        img.loading = 'lazy';
        b.appendChild(img);
        b.addEventListener('click', function () { openLightbox(photos, i, n.title); });
        grid.appendChild(b);
      });
    }

    var links = $('panelLinks');
    links.textContent = '';
    (n.links || []).forEach(function (l) {
      var a = el('a', null, l.label + (isExternal(l.url) ? ' ↗' : ''));
      a.href = l.url;
      if (isExternal(l.url)) { a.target = '_blank'; a.rel = 'noopener'; }
      links.appendChild(a);
    });

    var nav = $('panelNav');
    nav.textContent = '';
    var next = kidsOf(n);
    if (next.length) {
      nav.appendChild(el('h3', null, '下一步 · Next'));
      next.forEach(function (k) { nav.appendChild(navButton(k, false)); });
    }
    var back = parentsOf(n);
    if (back.length) {
      nav.appendChild(el('h3', null, '上一步 · Back'));
      back.forEach(function (p) { nav.appendChild(navButton(p, true)); });
    }

    clearTimeout(closeTimer);
    var wasHidden = panel.hidden;
    panel.hidden = false;
    requestAnimationFrame(function () { panel.classList.add('is-open'); });
    panel.querySelector('.panel-scroll').scrollTop = 0;
    if (wasHidden || (hadFocus && !panel.contains(document.activeElement))) $('panelClose').focus({ preventScroll: true });
    if (wasHidden) applyZoom(zoom);
    refresh();
    scrollToNode(n, !(reduceMotion && reduceMotion.matches));
    setHash(current.id + '/' + n.id);
  }

  function navButton(n, isBack) {
    var b = el('button', isBack ? 'is-back' : '', n.title + (n.kind === 'link' && isExternal(n.url) ? ' ↗' : ''));
    b.type = 'button';
    b.classList.toggle('is-visited', isVisited(current, n));
    b.addEventListener('click', function () {
      if (n.kind === 'link') {
        visit(n);
        if (isExternal(n.url)) window.open(n.url, '_blank', 'noopener');
        else location.href = n.url;
        return;
      }
      activate(n);
    });
    return b;
  }

  var closeTimer;
  function closePanel(quick) {
    if (panel.hidden) return;
    var returnTo = currentNode && nodesLayer.querySelector('[data-id="' + currentNode.id + '"]');
    panel.classList.remove('is-open');
    var done = function () { panel.hidden = true; if (current) applyZoom(zoom); refresh(); };
    clearTimeout(closeTimer);
    if (quick) done(); else closeTimer = setTimeout(done, 380);
    currentNode = null;
    if (!quick) {
      setHash(current.id);
      if (returnTo) returnTo.focus({ preventScroll: true });
    }
  }

  // ---------- Photos ----------
  // Show the light .webp at once, then swap in the original .jpg when it has loaded.
  function showPhoto(img, name, onFull) {
    img.dataset.want = name;
    img.classList.remove('is-full');
    img.src = IMG + name + '.webp';
    var full = new Image();
    full.onload = function () {
      if (img.dataset.want !== name) return;  // another photo was asked for meanwhile
      img.src = full.src;
      img.classList.add('is-full');
      if (onFull) onFull();
    };
    full.src = FULL + name + '.jpg';
  }

  // ---------- Lightbox: fit to screen, or the original's actual pixels ----------
  var box = { list: [], i: 0, title: '', actual: false };
  var stage = $('lightboxStage'), boxImg = $('lightboxImg');
  function openLightbox(list, i, title) {
    box = { list: list, i: i, title: title, actual: false, opener: document.activeElement };
    $('lightbox').hidden = false;
    showLightbox();
    $('lightboxClose').focus({ preventScroll: true });
  }
  function showLightbox() {
    var name = box.list[box.i];
    box.actual = false;
    boxImg.alt = box.title;
    boxImg.style.width = boxImg.style.height = '';
    showPhoto(boxImg, name, sizeLightbox);
    $('lightboxOpen').href = FULL + name + '.jpg';
    $('lightboxCap').textContent = box.title + (box.list.length > 1 ? '  ·  ' + (box.i + 1) + ' / ' + box.list.length : '');
    $('lightboxPrev').hidden = $('lightboxNext').hidden = box.list.length < 2;
    sizeLightbox();
  }
  // the size that fits the screen (small originals are enlarged up to 2x)
  function fitSize(nw, nh) {
    var narrow = window.innerWidth < 760;
    var w = window.innerWidth - (narrow ? 16 : 150), h = window.innerHeight - (narrow ? 190 : 140);
    var s = Math.min(w / nw, h / nh, 2);
    return { w: Math.round(nw * s), h: Math.round(nh * s), s: s };
  }
  // pt: the screen point to keep under the cursor when switching to actual size
  function sizeLightbox(pt) {
    var nw = boxImg.naturalWidth, nh = boxImg.naturalHeight;
    var isFull = boxImg.classList.contains('is-full');
    var btn = $('lightboxActual');
    if (!nw) { btn.hidden = true; return; }
    var fit = fitSize(nw, nh);
    // 1:1 is only worth offering when the original is bigger than the fitted view
    btn.hidden = !isFull || fit.s >= 1;
    if (btn.hidden) box.actual = false;
    btn.textContent = box.actual ? '适应屏幕 · Fit to screen' : '1:1 原始像素 · Actual size';
    stage.classList.toggle('is-actual', box.actual);
    stage.classList.toggle('can-zoom', !btn.hidden && !box.actual);
    var r = boxImg.getBoundingClientRect();
    var fx = pt && r.width ? (pt.x - r.left) / r.width : 0.5, fy = pt && r.height ? (pt.y - r.top) / r.height : 0.5;
    var w = box.actual ? nw : fit.w, h = box.actual ? nh : fit.h;
    boxImg.style.width = w + 'px';
    boxImg.style.height = h + 'px';
    if (box.actual) {
      var sx = pt ? pt.x : window.innerWidth / 2, sy = pt ? pt.y : window.innerHeight / 2;
      stage.scrollLeft = fx * w - sx;
      stage.scrollTop = fy * h - sy;
    }
  }
  function toggleActual(pt) {
    if ($('lightboxActual').hidden) return;
    box.actual = !box.actual;
    sizeLightbox(pt);
  }
  function stepLightbox(d) { box.i = (box.i + d + box.list.length) % box.list.length; showLightbox(); }
  function closeLightbox() {
    $('lightbox').hidden = true;
    if (box.opener && document.contains(box.opener)) box.opener.focus({ preventScroll: true });
  }

  // ---------- Address (#chapter/node) ----------
  var settingHash = false;
  function setHash(h) {
    if (location.hash.slice(1) === h) return;
    settingHash = true;
    history.replaceState(null, '', '#' + h);
    settingHash = false;
  }
  function fromHash() {
    var raw = location.hash.slice(1);
    try { raw = decodeURIComponent(raw); } catch (e) { raw = ''; }
    var parts = raw.split('/');
    return { ch: parts[0] || (chapters[0] && chapters[0].id), node: parts[1] };
  }

  // ---------- Events ----------
  nodesLayer.addEventListener('click', function (e) {
    var t = e.target.closest('.node');
    if (!t) return;
    var n = layout(current).byId[t.dataset.id];
    if (n.kind === 'link') { visit(n); return; }  // the link opens normally
    e.preventDefault();
    activate(n);
  });

  // drag to pan (mouse); touch screens scroll natively
  var drag = null, suppressClick = false;
  viewport.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sl: viewport.scrollLeft, st: viewport.scrollTop, moved: false };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; viewport.classList.add('is-dragging'); }
    if (drag.moved) { viewport.scrollLeft = drag.sl - dx; viewport.scrollTop = drag.st - dy; }
  });
  window.addEventListener('pointerup', function () {
    if (drag && drag.moved) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 0); }
    drag = null;
    viewport.classList.remove('is-dragging');
  });
  viewport.addEventListener('click', function (e) {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  viewport.addEventListener('wheel', function (e) {
    if (e.ctrlKey) {
      e.preventDefault();
      var r = viewport.getBoundingClientRect();
      setZoom(zoom * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      return;
    }
    var canX = viewport.scrollWidth > viewport.clientWidth + 2;
    var canY = viewport.scrollHeight > viewport.clientHeight + 2;
    if (!e.shiftKey && canX && !canY && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      viewport.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  $('zoomIn').addEventListener('click', function () { setZoom(zoom * 1.2); });
  $('zoomOut').addEventListener('click', function () { setZoom(zoom / 1.2); });
  $('zoomFit').addEventListener('click', function () { applyZoom(Math.max(0.35, fitZoom())); viewport.scrollTo({ left: 0, top: 0 }); });
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (current) setZoom(zoom);
      if (!$('lightbox').hidden) sizeLightbox();
    }, 120);
  });
  $('reset').addEventListener('click', function () {
    if (!window.confirm('Reset your progress? · 重置进度？')) return;
    visited = new Set();
    save();
    openChapter(current.id);
  });

  $('panelClose').addEventListener('click', function () { closePanel(false); });
  $('lightboxClose').addEventListener('click', closeLightbox);
  $('lightboxPrev').addEventListener('click', function () { stepLightbox(-1); });
  $('lightboxNext').addEventListener('click', function () { stepLightbox(1); });
  $('lightboxActual').addEventListener('click', function () { toggleActual(null); });
  // drag to pan the original (mouse); a click without dragging toggles fit / actual size
  var boxDrag = null, boxDragged = false;
  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !box.actual) return;
    boxDrag = { x: e.clientX, y: e.clientY, sl: stage.scrollLeft, st: stage.scrollTop };
    boxDragged = false;
    e.preventDefault();
  });
  window.addEventListener('pointermove', function (e) {
    if (!boxDrag) return;
    var dx = e.clientX - boxDrag.x, dy = e.clientY - boxDrag.y;
    if (!boxDragged && Math.abs(dx) + Math.abs(dy) > 5) { boxDragged = true; stage.classList.add('is-dragging'); }
    if (boxDragged) { stage.scrollLeft = boxDrag.sl - dx; stage.scrollTop = boxDrag.st - dy; }
  });
  window.addEventListener('pointerup', function () {
    if (!boxDrag) return;
    boxDrag = null;
    stage.classList.remove('is-dragging');
    setTimeout(function () { boxDragged = false; }, 0);
  });
  stage.addEventListener('click', function (e) {
    if (boxDragged) return;
    if (e.target === boxImg) toggleActual({ x: e.clientX, y: e.clientY });
    else if (!box.actual) closeLightbox();  // a click on the dark background
  });
  boxImg.addEventListener('load', function () { if (!$('lightbox').hidden) sizeLightbox(); });

  document.addEventListener('keydown', function (e) {
    if (!$('lightbox').hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
      return;
    }
    if (e.key === 'Escape') closePanel(false);
  });

  window.addEventListener('hashchange', function () {
    if (settingHash) return;
    var h = fromHash();
    if (!current || h.ch !== current.id) openChapter(h.ch, h.node);
    else if (h.node && layout(current).byId[h.node]) openNode(layout(current).byId[h.node]);
    else closePanel(false);
  });

  // ---------- Start ----------
  buildChapterNav();
  var h = fromHash();
  openChapter(h.ch, h.node);
})();
