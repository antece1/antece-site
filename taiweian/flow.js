/* The portfolio flowchart on www.antece.com/taiweian/: one tree, read from left to right,
   shown as one big map or as chapters (the visitor switches between the two). The big map
   has two styles: the branches, or a timeline.
   The nodes come from _data/taiweian_flow.yml (inlined into the page as JSON). */
(function () {
  'use strict';
  if (document.documentElement.classList.contains('gate')) return;  // the login page is showing (gate.js)

  var data = JSON.parse(document.getElementById('flow-data').textContent);
  var allNodes = (data.nodes || []).filter(function (n) { return n && n.id; });
  var rawById = Object.create(null), chapterById = Object.create(null), chapterByHead = Object.create(null);
  allNodes.forEach(function (n) { rawById[n.id] = n; });
  var chapters = (data.chapters || []).filter(function (c) { return c && c.id && rawById[c.head]; });
  chapters.forEach(function (c) { chapterById[c.id] = c; chapterByHead[c.head] = c; });
  // the chapter a node belongs to: the one that starts at the nearest chapter head above it
  function chapterOf(raw) {
    for (var i = 0; raw && i < 60; i++) {
      if (chapterByHead[raw.id]) return chapterByHead[raw.id];
      raw = rawById[[].concat(raw.from || [])[0]];
    }
    return null;
  }
  // A chart is what is drawn at one time: the whole map (as branches, or as a timeline), or one chapter.
  var map = { id: '(map)', nodes: allNodes.filter(function (n) { return n.only !== 'chapters'; }) };
  // the timeline has the same nodes as the branches, put in the order of their dates
  var timeline = { id: 'timeline', nodes: map.nodes };
  var hasTimeline = map.nodes.some(function (n) { return n.when; });
  function onTimeline(id) { return timeline.nodes.some(function (n) { return n.id === id; }); }
  // the node itself, or the nearest one above it that is on the timeline
  function nearestOnTimeline(id) {
    for (var n = rawById[id], i = 0; n && i < 60; i++) {
      if (onTimeline(n.id) && n.kind !== 'start') return n.id;
      n = rawById[[].concat(n.from || [])[0]];
    }
    return rawById[id] && rawById[id].kind === 'start' ? id : '';
  }
  function isBig(ch) { return ch === map || ch === timeline; }
  chapters.forEach(function (c) {
    c.nodes = allNodes.filter(function (n) { return chapterOf(n) === c; }).map(function (n) {
      return n.id === c.head ? Object.assign({}, n, { kind: 'start', from: [] }) : n;
    });
  });
  var IMG = '/taiweian/img/pf/';
  var FULL = IMG + 'full/';  // original photos (<name>.jpg); IMG has lighter .webp copies
  var STORE = 'taiweian-flow-visited', VIEW_STORE = 'taiweian-flow-view', KIND_STORE = 'taiweian-flow-style';

  // Node sizes. h and a (the height where lines attach) are derived below.
  var SIZES = {
    start: { w: 220, thumb: 110, label: 30, sub: 18, chev: 24 },
    scene: { w: 196, thumb: 98, label: 25, sub: 17, chev: 0 },
    end: { w: 192, thumb: 96, label: 25, sub: 17, chev: 0 },
    step: { w: 164, thumb: 0, label: 25, sub: 17, chev: 0 },
    link: { w: 164, thumb: 0, label: 25, sub: 17, chev: 0 },
    lock: { w: 164, thumb: 0, label: 25, sub: 17, chev: 0 },
    pic: { w: 192, thumb: 96, label: 25, sub: 17, chev: 0 }  // a link with a picture
  };
  Object.keys(SIZES).forEach(function (k) {
    var s = SIZES[k];
    s.h = s.chev * 2 + s.thumb + s.label + s.sub;
    s.a = s.chev + s.thumb + s.label / 2;
  });
  var GAP_X = 96, GAP_Y = 22;
  // A faceted double chevron pointing down at a node: a pale layer over a solid two-tone one.
  // The one under a node is the same drawing turned upside down (CSS).
  var CHEV = '<svg class="chev chev--top" viewBox="0 0 64 30" focusable="false">' +
    '<path class="chev-ghost" d="M0 0 32 13 64 0 64 7 32 20 0 7Z"/>' +
    '<path class="chev-l" d="M0 10 32 23 32 30 0 17Z"/>' +
    '<path class="chev-r" d="M64 10 32 23 32 30 64 17Z"/>' +
    '<path class="chev-shine" d="M64 10 46 17.3 64 13.6Z"/>' +
    '</svg>';
  var DECO = CHEV + CHEV.replace('chev--top', 'chev--bottom') +
    '<i class="deco-bar deco-bar--top"></i><i class="deco-bar deco-bar--bottom"></i>';
  var PAD = { l: 70, t: 200, r: 340, b: 150 };
  var TAG_H = 46;  // map only: room above a branch's first node for its name

  var $ = function (id) { return document.getElementById(id); };
  var viewport = $('viewport'), sizer = $('sizer'), canvas = $('canvas');
  var shapesSvg = $('shapes'), edgesSvg = $('edges'), groupsLayer = $('groups'), nodesLayer = $('nodes');
  var panel = $('panel');

  // ---------- Visited state ----------
  var visited;
  try {
    // older visits were saved as "chapter/node"; now only the node id is kept
    visited = new Set(JSON.parse(localStorage.getItem(STORE) || '[]').map(function (k) {
      return k === 'prologue/antece' ? 'antece-site' : String(k).split('/').pop();
    }));
  } catch (e) { visited = new Set(); }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(Array.from(visited))); } catch (e) { /* private mode */ } }
  function isVisited(n) { return visited.has(n.id); }
  // a lock node shows [...] until it is unlocked
  function titleOf(n) { return n.kind === 'lock' && !n.open ? '[...]' : (n.title || ''); }

  // ---------- View: 'map' or 'chapters'; the map is a 'tree' (branches) or 'time' (timeline) ----------
  var view = 'map', mapKind = hasTimeline ? 'time' : 'tree';
  try { if (localStorage.getItem(VIEW_STORE) === 'chapters' && chapters.length) view = 'chapters'; } catch (e) { /* private mode */ }
  try { if (localStorage.getItem(KIND_STORE) === 'tree') mapKind = 'tree'; } catch (e) { /* private mode */ }
  function big() { return mapKind === 'time' ? timeline : map; }

  var current = null;      // the chart on screen
  var lastChapter = chapters[0] || null;  // where the chapter view was left
  var currentNode = null;  // node open in the panel
  var zoom = 1;
  var hud = document.querySelector('.hud-title');
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var layouts = {};
  // what the password opened, by node id; a chart's copy of the node takes it over
  var opened = {};
  function unlock(n) {
    var p = opened[n.id];
    if (!p) return;
    ['title', 'sub', 'text', 'what', 'skills', 'skills_label', 'did', 'did_label', 'points', 'links'].forEach(function (k) { if (p[k] != null) n[k] = p[k]; });
    n.open = true;
  }

  // ---------- Layout: a left-to-right tree ----------
  function layout(ch) {
    if (layouts[ch.id]) return layouts[ch.id];
    if (ch === timeline) return (layouts[ch.id] = timeLayout(ch));
    var nodes = ch.nodes.map(function (raw) {
      var n = Object.assign({}, raw);
      n.from = [].concat(raw.from || []);
      n.kids = [];
      n.S = (raw.kind === 'link' && raw.thumb && SIZES.pic) || SIZES[raw.kind] || SIZES.step;
      // what the panel and the top-left corner call the part this node is in
      n.home = ch === map ? chapterOf(raw) : ch;
      n.tag = null;
      if (ch === map) {
        if (n.home && !rawById[n.home.head].from) n.home = null;  // the first node stands for the whole map
        n.tag = chapterByHead[n.id] && n.home;  // the branch name drawn above the node
      }
      unlock(n);
      return n;
    });
    var byId = Object.create(null);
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
      n.up = Math.max(n.S.a + (n.tag ? TAG_H : 0), kids.up, hangs.up);
      n.dn = Math.max(n.S.h - n.S.a, kids.dn, hangs.dn) + (n.tag ? 34 : 0);  // clear of the group boxes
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
      W: maxX + PAD.r, H: maxY + PAD.b, top: minY - 20, bottom: maxY,
      head: ch === map ? 2 * TAG_H : 0  // branch names can grow up to twice their height
    };
    layouts[ch.id] = L;
    return L;
  }

  // ---------- Layout: the timeline ----------
  // One main line runs from left to right through everything. Each year is a heading on it,
  // [ 2022 ], and the year's nodes follow in the order of their dates (`when:`), each on its own
  // branch above or below the line. A node without a date comes right after the node it comes
  // after on the branches (or its `along:` node), so the nodes after a dated one make a small tree.
  // A branch's first node without a date (Work, Projects, Markets, ...) goes in front of the
  // earliest dated node in it. Time is not drawn to scale.
  var TL = {
    gap: 64,    // between two nodes next to each other
    port: 34,   // from the main line's port to the node
    kid: 52,    // from a node to the ones along it
    rail: 24,   // above and below the line that joins them
    clear: 88,  // between the main line and the nodes
    date: 38,   // room above a node for its date
    cut: 12,    // the slanted corners of the lines
    first: 22,  // from a heading's port to its first node above or below
    hub: { w: 340, h: 92, panel: 240 }, small: { w: 250, h: 62, panel: 0 }  // panel: half its width
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var today = new Date();
  var NOW = today.getFullYear() * 12 + today.getMonth() + (today.getDate() - 1) / 31;
  // "2024", "2024-06" or "2024-06-12" as a number of months
  function readDate(s) {
    if (s === 'now') return { t: NOW, text: 'Present' };
    var m = /^((?:19|20)\d\d)(?:-(\d{1,2}))?(?:-(0?[1-9]|[12]\d|3[01]))?$/.exec(String(s == null ? '' : s));
    if (!m || (m[2] && !MONTHS[m[2] - 1])) return null;
    if (!m[2]) return { t: m[1] * 12 + 6, text: m[1] };  // only a year: the middle of it
    var month = m[1] * 12 + (m[2] - 1);
    return { t: month + (m[3] ? (m[3] - 1) / 31 : 0), text: MONTHS[m[2] - 1] + ' ' + m[1] };
  }
  function timeLayout(ch) {
    var byId = Object.create(null);
    var nodes = ch.nodes.map(function (raw) {
      var n = Object.assign({}, raw);
      n.S = (raw.kind === 'link' && raw.thumb && SIZES.pic) || SIZES[raw.kind] || SIZES.step;
      n.home = raw.kind === 'start' ? null : chapterOf(raw);
      n.follow = [];
      n.joins = [].concat(raw.from || []).length > 1;  // where branches meet
      if (raw.role) n.sub = raw.role;  // what the resume calls it
      unlock(n);
      byId[n.id] = n;
      return n;
    });
    var start = nodes.filter(function (n) { return n.kind === 'start'; })[0];
    var rest = nodes.filter(function (n) { return n !== start; });
    var dated = [], undated = [];
    rest.forEach(function (n) {
      var a = readDate(n.when), b = a && n.until != null ? readDate(n.until) : null;
      if (!a) { n.noDate = !!n.when; return; }  // when: "?" (no date yet): under Undated
      n.t = a.t;
      n.dateText = a.text + (b && b.text !== a.text ? ' – ' + b.text : '');
      dated.push(n);
    });
    dated.sort(function (a, b) { return a.t - b.t; });
    // where each node is on the branches: the node it comes after (where branches meet: where they split)
    var tree = layout(map).byId;
    function treeParent(n) {
      var t = tree[n.id], p = t && (t.hang || t.parent);
      return p ? byId[p.id] || null : null;
    }
    function alongOf(n) {
      var a = n.along && byId[n.along];
      return a && a !== n && a !== start ? a : null;
    }
    // the earliest dated node on the branches after this one
    function earliest(n) {
      var best = null, seen = Object.create(null);
      (function walk(t) {
        if (!t || seen[t.id]) return;
        seen[t.id] = true;
        t.kids.concat(t.hangs).forEach(function (k) {
          var d = byId[k.id];
          if (!d || d.noDate || alongOf(d)) return;
          if (d.t != null) { if (!best || d.t < best.t) best = d; return; }
          walk(k);
        });
      })(tree[n.id]);
      return best;
    }
    // a branch's first node without a date: the dated node it goes in front of
    var leads = Object.create(null);
    function leadOf(n) {
      if (n.id in leads) return leads[n.id];
      leads[n.id] = null;
      var p = treeParent(n);
      if (n.t == null && !n.noDate && !alongOf(n) && (!p || p === start || leadOf(p))) leads[n.id] = earliest(n);
      return leads[n.id];
    }
    // ... and joined to it: Projects → Markets → Market Data System, at the date of the last one
    dated.forEach(function (d) {
      var top = d, p = treeParent(d);
      while (p && p !== start && leadOf(p) === d) { p.follow.push(top); top = p; p = treeParent(p); }
      d.top = top;
    });
    // the others come after their node; one with nothing to come after goes under Undated
    rest.forEach(function (n) {
      if (n.t != null || leadOf(n)) return;
      var to = n.noDate ? null : alongOf(n) || treeParent(n);
      if (to && to !== start) to.follow.push(n);
      else undated.push(n);
    });
    // each with the nodes after it, as a small tree; where branches meet comes after the rest
    var taken = Object.create(null);
    function take(n) {
      taken[n.id] = true;
      n.kids = n.follow.filter(function (k) { return !taken[k.id]; });
      n.kids = n.kids.filter(function (k) { return !k.joins; }).concat(n.kids.filter(function (k) { return k.joins; }));
      n.kids.forEach(take);
    }
    dated.forEach(function (n) { if (!taken[n.top.id]) take(n.top); });
    undated.forEach(take);
    rest.forEach(function (n) { if (!taken[n.id]) { undated.push(n); take(n); } });

    // the size of a tree: up and dn from the height of its line, and where the nodes after it go
    // (one: straight on; more: in pairs above and below the line that joins them, and a node where
    // branches meet straight on after them). head and foot: the part on the line itself
    function measure(n) {
      n.up = n.head = n.S.a + (n.dateText ? TL.date : 0);
      n.dn = n.foot = n.S.h - n.S.a;
      n.w = n.dateText ? Math.max(n.S.w, 180, n.dateText.length * 11 - 14) : n.S.w;  // room for the date
      n.kids.forEach(measure);
      var on = n.kids.length === 1 ? n.kids : n.kids.filter(function (k) { return k.joins; });
      var side = n.kids.filter(function (k) { return on.indexOf(k) < 0; });
      for (var i = 0; i < side.length; i += 2) {
        var x = n.w + TL.kid, w = 0;
        side.slice(i, i + 2).forEach(function (k, j) {
          k.dx = x;
          k.dy = j ? TL.rail + k.up : -TL.rail - k.dn;
          n.up = Math.max(n.up, k.up - k.dy);
          n.dn = Math.max(n.dn, k.dn + k.dy);
          w = Math.max(w, k.w);
        });
        n.w = x + w;
      }
      on.forEach(function (k) {
        k.dx = n.w + TL.kid;
        k.dy = 0;
        n.up = Math.max(n.up, k.up);
        n.dn = Math.max(n.dn, k.dn);
        n.head = Math.max(n.head, k.head);
        n.foot = Math.max(n.foot, k.foot);
        n.w = k.dx + k.w;
      });
    }

    // along the main line: side -1 is above it, 1 below
    var x0 = PAD.l + start.S.w, right = { '-1': x0, '1': x0 }, port = x0, lineEnd = x0, dashed = false;
    var hubs = [], spine = [], blocks = [], hub = null, side = 1, fresh = { '-1': false, '1': false };
    var up = start.S.a, dn = start.S.h - start.S.a;
    function addHub(text, kind) {
      var size = kind === 'none' ? TL.small : TL.hub;
      var left = Math.max(right['-1'], right['1'], lineEnd) + (hub ? TL.gap : 0) + Math.max(90, size.panel - size.w / 2 + 30);
      hub = { text: text, kind: kind, x: left, w: size.w, h: size.h, cx: left + size.w / 2, panel: size.panel, '-1': 120, '1': 120 };
      hubs.push(hub);
      spine.push({ x1: lineEnd, x2: left, dashed: dashed });
      lineEnd = left + size.w;
      port = right['-1'] = right['1'] = hub.cx;
      fresh = { '-1': true, '1': true };
      up = Math.max(up, 120);
      dn = Math.max(dn, 120);
    }
    function addBlock(n) {
      measure(n);
      // the first one above and the first one below a heading start from the heading itself
      function leftOn(sd) {
        return fresh[sd] ? hub.cx + TL.first : Math.max(right[sd] + TL.gap, port + 26 + TL.port, lineEnd + 26 + TL.port, hub.cx + hub.panel + 16 + TL.port);
      }
      var above = leftOn(-1), below = leftOn(1);
      side = above === below ? -side : above < below ? -1 : 1;
      var left = side < 0 ? above : below;
      var at = fresh[side] ? hub.cx : left - TL.port;
      blocks.push({ n: n, side: side, x: left, port: at, hub: fresh[side] ? hub : null });
      port = Math.max(port, at);
      // the heading's panel reaches around its first nodes
      if (fresh[side]) hub[side] = TL.clear + (side < 0 ? n.dn + n.head : n.up + n.foot) + 18;
      fresh[side] = false;
      right[side] = left + n.w;
      var tall = Math.max(TL.clear + n.up + n.dn, at === hub.cx ? hub[side] : 0);  // the panel too
      if (side < 0) up = Math.max(up, tall); else dn = Math.max(dn, tall);
    }
    var year = null, past = true;
    function passNow() { past = false; addHub('今天 · Today', 'now'); dashed = true; }
    dated.forEach(function (n) {
      var now = n.when === 'now';  // on the Today heading
      if (past && (now || n.t > NOW)) passNow();
      var y = Math.floor(n.t / 12);
      if (!now && y !== year) { year = y; addHub(String(y), 'year'); }
      addBlock(n.top);
    });
    if (past) passNow();
    if (undated.length) {
      addHub('未注明 · Undated', 'none');
      undated.forEach(addBlock);
    }
    var last = Math.max(right['-1'], right['1'], lineEnd);
    spine.push({ x1: lineEnd, x2: last + 60, dashed: dashed, end: true });

    // everything in its place, around the main line
    var lineY = PAD.t + up, edges = [], dates = [], seq = [start];
    function place(n, x, ay) {
      n.x = x;
      n.ay = ay;
      n.y = ay - n.S.a;
      n.depth = Math.min(8, Math.round((x - x0) / 500));
      seq.push(n);
      if (n.dateText) dates.push({ text: n.dateText, x: x, y: n.y - 14 });
      n.kids.forEach(function (k) {
        var x1 = x + n.S.w, x2 = x + k.dx, y2 = ay + k.dy, tx = x2 - TL.kid / 2, c = k.dy < 0 ? -TL.cut : TL.cut;
        place(k, x2, y2);
        edges.push({
          p: n, c: k, ports: [[x1 + 8, ay], [x2 - 8, y2]],
          d: 'M' + x1 + ' ' + ay + (k.dy ? 'H' + (tx - TL.cut) + 'L' + tx + ' ' + (ay + c) + 'V' + (y2 - c) + 'L' + (tx + TL.cut) + ' ' + y2 : '') + 'H' + x2
        });
      });
    }
    start.x = PAD.l;
    start.ay = lineY;
    start.y = lineY - start.S.a;
    start.depth = 0;
    blocks.forEach(function (b) {
      var n = b.n, ay = b.side < 0 ? lineY - TL.clear - n.dn : lineY + TL.clear + n.up;
      var from = lineY + (b.hub ? b.side * b.hub.h / 2 : 0);
      place(n, b.x, ay);
      edges.push({
        p: n, c: n, ports: [[b.port, from], [n.x - 8, ay]],
        d: 'M' + b.port + ' ' + from + 'V' + (ay - b.side * TL.cut) + 'L' + (b.port + TL.cut) + ' ' + ay + 'H' + n.x
      });
    });
    return {
      // in the order of time (the nodes after a dated one come right after it)
      nodes: seq, byId: byId, edges: edges, groups: [],
      time: { y: lineY, hubs: hubs, spine: spine, dates: dates },
      W: last + PAD.r, H: lineY + dn + 24, top: lineY - up, bottom: lineY + dn, head: 0
    };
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

  // ... and, on the timeline, small plus marks
  function crosses(W, H) {
    var d = '';
    for (var x = 160, i = 0; x < W; x += 340, i++) {
      for (var y = 90 + (i % 2) * 150; y < H; y += 300) d += 'M' + (x - 9) + ' ' + y + 'h18M' + x + ' ' + (y - 9) + 'v18';
    }
    return '<path d="' + d + '" fill="none" stroke="#56606b" stroke-opacity=".35"/>';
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
    var e = el(isLink ? 'a' : 'button', 'node node--' + n.kind + (n.S === SIZES.pic ? ' node--pic' : ''));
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
    var locked = n.kind === 'lock' && !n.open;
    e.setAttribute('aria-label', locked ? 'Locked, password required' + (n.dateText ? ', ' + n.dateText : '') :
      titleOf(n) + (n.sub ? ', ' + n.sub : '') + (n.dateText ? ', ' + n.dateText : '') + (isLink && isExternal(n.url) ? ' (opens in a new tab)' : ''));
    if (n.kind === 'lock') e.classList.toggle('is-locked', locked);

    if (n.tag || n.dateText) e.classList.add('has-tag');  // a branch name or a date is above it
    if (n.S.chev) e.style.padding = n.S.chev + 'px 0';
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
    if (n.kind === 'lock') label.appendChild(el('span', 'node-lock'));
    label.appendChild(el('span', 'node-title', titleOf(n)));
    if (isLink) label.appendChild(el('span', 'node-ext', isExternal(n.url) ? '↗' : '→'));
    e.appendChild(label);
    var sub = el('span', 'node-sub', locked ? '需要密码 · Password' : (n.sub || ''));
    sub.style.height = n.S.sub + 'px';
    e.appendChild(sub);
    // chevrons and bracket bars, shown on hover / focus / when open (always on the first node)
    var deco = el('span', 'node-deco');
    deco.setAttribute('aria-hidden', 'true');
    if (n.S.chev) { deco.style.top = n.S.chev + 'px'; deco.style.bottom = n.S.chev + 'px'; }
    deco.innerHTML = DECO;
    e.appendChild(deco);
    return e;
  }

  function render(ch) {
    var L = layout(ch);
    canvas.style.width = L.W + 'px';
    canvas.style.height = L.H + 'px';

    shapesSvg.setAttribute('width', L.W);
    shapesSvg.setAttribute('height', L.H);
    shapesSvg.innerHTML = shapes(L.W, L.H, 7919 * (Math.max(0, chapters.indexOf(ch)) + 3)) + (L.time ? crosses(L.W, L.H) : '');

    edgesSvg.setAttribute('width', L.W);
    edgesSvg.setAttribute('height', L.H);
    var svg = '';
    L.edges.forEach(function (e, i) {
      var x1 = e.p.x + e.p.S.w, y1 = e.p.ay, x2 = e.c.x, y2 = e.c.ay;
      var d = e.d || (y1 === y2 ? 'M' + x1 + ' ' + y1 + 'H' + x2 : 'M' + x1 + ' ' + y1 + 'H' + e.trunk + 'V' + y2 + 'H' + x2);
      svg += '<path data-e="' + i + '" d="' + d + '"/>';
      if (e.ports) e.ports.forEach(function (q) { svg += '<rect data-e="' + i + '" x="' + (q[0] - 4) + '" y="' + (q[1] - 4) + '" width="8" height="8"/>'; });
      else svg += '<circle data-e="' + i + '" cx="' + x2 + '" cy="' + y2 + '" r="3"/>';
    });
    edgesSvg.innerHTML = (L.time ? spineSvg(L.time) : '') + svg;
    document.body.classList.toggle('is-time', !!L.time);

    groupsLayer.textContent = '';
    if (L.time) renderTime(L.time);
    L.groups.forEach(function (g) {
      var box = el('div', 'group');
      box.style.left = g.x1 + 'px';
      box.style.top = g.y1 + 'px';
      box.style.width = (g.x2 - g.x1) + 'px';
      box.style.height = (g.y2 - g.y1) + 'px';
      box.appendChild(el('span', null, g.label));
      groupsLayer.appendChild(box);
    });
    // on the map: the branch names, above each branch's first node
    L.nodes.forEach(function (n) {
      if (!n.tag) return;
      var tag = el('div', 'section-tag');
      tag.style.left = n.x + 'px';
      tag.style.top = (n.y - TAG_H) + 'px';
      tag.appendChild(el('b', null, n.tag.title));
      if (n.tag.zh) tag.appendChild(el('span', null, n.tag.zh));
      groupsLayer.appendChild(tag);
    });

    nodesLayer.textContent = '';
    L.nodes.forEach(function (n) { nodesLayer.appendChild(nodeEl(n)); });

    canvas.classList.remove('is-in');
    void canvas.offsetWidth;
    canvas.classList.add('is-in');
  }

  // the timeline's own drawing: the main line, its headings and the dates
  function spineSvg(T) {
    var out = '';
    T.spine.forEach(function (g) {
      var x2 = g.end ? g.x2 - 10 : g.x2;
      out += '<path class="spine' + (g.dashed ? ' spine--after' : '') + '" d="M' + g.x1 + ' ' + T.y + 'H' + x2 + '"/>';
      if (g.end) out += '<path class="spine-end" d="M' + x2 + ' ' + (T.y - 9) + 'L' + (x2 + 16) + ' ' + T.y + 'L' + x2 + ' ' + (T.y + 9) + 'Z"/>';
    });
    T.hubs.forEach(function (h) {
      [h.x, h.x + h.w].forEach(function (x) { out += '<rect class="spine-port" x="' + (x - 5) + '" y="' + (T.y - 5) + '" width="10" height="10"/>'; });
    });
    return out;
  }
  function renderTime(T) {
    function add(cls, left, top, width, height, text) {
      var e = el('div', cls);
      e.style.left = left + 'px';
      e.style.top = top + 'px';
      if (width != null) { e.style.width = width + 'px'; e.style.height = height + 'px'; }
      if (text) e.appendChild(el('span', null, text));
      groupsLayer.appendChild(e);
    }
    T.hubs.forEach(function (h) {
      if (h.panel) add('tl-panel', h.cx - h.panel, T.y - h[-1], 2 * h.panel, h[-1] + h[1]);
    });
    T.hubs.forEach(function (h) { add('tl-hub tl-hub--' + h.kind, h.x, T.y - h.h / 2, h.w, h.h, h.text); });
    T.dates.forEach(function (d) { add('tl-date', d.x, d.y, null, null, d.text); });
  }

  function refresh() {
    if (!current) return;
    var L = layout(current);
    nodesLayer.querySelectorAll('.node').forEach(function (e) {
      var n = L.byId[e.dataset.id];
      e.classList.toggle('is-visited', isVisited(n));
      e.classList.toggle('is-current', !!currentNode && currentNode.id === n.id && !panel.hidden);
    });
    edgesSvg.querySelectorAll('[data-e]').forEach(function (e) {
      var edge = L.edges[+e.getAttribute('data-e')];
      var on = isVisited(edge.p) && isVisited(edge.c);
      e.classList.toggle('on', on);
      if (on && L.time) edgesSvg.appendChild(e);  // over the others: some lines share a part
    });
    $('pct').textContent = pct(current) + '%';
    $('chapters').querySelectorAll('.ch-btn').forEach(function (b, i) {
      var active = chapters[i] === current;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-current', active ? 'true' : 'false');
      b.querySelector('i span').style.width = pct(chapters[i]) + '%';
    });
  }

  function pct(ch) {
    var count = ch.nodes.filter(isVisited).length;
    return Math.round((count / Math.max(ch.nodes.length, 1)) * 100);
  }

  function visit(n) {
    visited.add(n.id);
    save();
    refresh();
  }

  // ---------- Zoom and scrolling ----------
  // A chart smaller than the screen is centred (offX / offY); a bigger one scrolls.
  var offX = 0, offY = 0;
  var MIN_ZOOM = 0.2;  // smaller only when "fit" needs it
  function applyZoom(z) {
    var L = layout(current), vw = viewport.clientWidth, vh = viewport.clientHeight, b = band();
    zoom = z;
    offX = Math.max(0, (vw - L.W * z) / 2);
    // the branches start just under the title in the top-left corner; a chapter or the timeline sits in the middle
    if (current === map) offY = Math.max(0, b.top - (L.top - L.head) * z);
    else if (current === timeline) offY = Math.max(b.top - L.top * z, (b.top + b.bottom - (L.top + L.bottom) * z) / 2);
    else offY = Math.max(0, (b.top + b.bottom - (L.top + L.bottom) * z) / 2);
    // a chapter that fits has nothing to scroll
    if (!isBig(current) && L.H * z < vh + 1 && (L.bottom - L.top) * z < b.bottom - b.top + 1) offY = Math.max(0, Math.min(offY, vh - L.H * z));
    canvas.style.transform = 'translate(' + offX + 'px,' + offY + 'px) scale(' + z + ')';
    canvas.style.setProperty('--z', z);
    sizer.style.width = (Math.max(L.W * z, vw) + panelW()) + 'px';
    sizer.style.height = Math.max(offY + L.H * z, current === map ? 0 : offY + L.bottom * z + vh - b.bottom, vh) + 'px';
  }
  function setZoom(z, cx, cy) {
    stopFlight();
    z = Math.min(1.4, Math.max(Math.min(MIN_ZOOM, fitZoom()), z));
    if (cx == null) { cx = viewport.clientWidth / 2; cy = viewport.clientHeight / 2; }
    var wx = (viewport.scrollLeft + cx - offX) / zoom, wy = (viewport.scrollTop + cy - offY) / zoom;
    applyZoom(z);
    viewport.scrollLeft = offX + wx * z - cx;
    viewport.scrollTop = offY + wy * z - cy;
  }
  function fitZoom() {
    var L = layout(current), b = band();
    if (!isBig(current)) return Math.min(viewport.clientWidth / L.W, viewport.clientHeight / L.H, (b.bottom - b.top) / (L.bottom - L.top));
    return Math.min(viewport.clientWidth / L.W, (b.bottom - b.top) / (L.bottom - L.top + L.head));
  }
  function narrow() { return viewport.clientWidth < 760; }
  // the free band between the title (top left) and the buttons (bottom)
  function band() {
    return { top: hud.getBoundingClientRect().bottom + 8, bottom: viewport.clientHeight - (isBig(current) ? 70 : 90) };
  }
  // The opening view. Branches: the first node and every branch, with the branch names. Timeline: from its start.
  // Chapter: from its first node, at a readable size.
  var homeAt = null;
  function showHome() {
    stopFlight();
    var L = layout(current), b = band(), whole = isBig(current);
    var top = L.top - L.head, bottom = L.bottom;
    var z = (b.bottom - b.top) / (bottom - top);
    var first = current === timeline && L.time.hubs[0];
    // on a phone: the first node and the whole first heading
    if (first) z = Math.min(narrow() ? Math.min(0.6, (viewport.clientWidth - 16) / (first.x + first.w - PAD.l + 8)) : 1.25, Math.max(0.5, z));
    else if (whole) z = Math.min(0.8, Math.max(MIN_ZOOM, z));
    else z = narrow() ? 0.78 : Math.min(1, Math.max(0.75, z));
    applyZoom(z);
    viewport.scrollLeft = first && narrow() ? (PAD.l - 8) * z - 8 : 0;
    viewport.scrollTop = current === map ? 0 : Math.max(0, offY + ((top + bottom) / 2) * z - (b.top + b.bottom) / 2);
    homeAt = { z: z, x: viewport.scrollLeft, y: viewport.scrollTop };
  }
  // still where showHome() put us? (the window may have grown since, which limits scrolling)
  function atHome() {
    return panel.hidden && homeAt && zoom === homeAt.z &&
      Math.abs(viewport.scrollLeft - Math.min(homeAt.x, viewport.scrollWidth - viewport.clientWidth)) < 3 &&
      Math.abs(viewport.scrollTop - Math.min(homeAt.y, viewport.scrollHeight - viewport.clientHeight)) < 3;
  }
  // Glide to a node and zoom to z at the same time (used when a node is opened from far out).
  var flight = 0;
  function stopFlight() { cancelAnimationFrame(flight); }
  function flyTo(n, z, smooth) {
    stopFlight();
    var vh = viewport.clientHeight, cx = (viewport.clientWidth - panelW()) / 2, cy = vh / 2;
    var from = { z: zoom, x: (viewport.scrollLeft + cx - offX) / zoom, y: (viewport.scrollTop + cy - offY) / zoom };
    var to = { z: z, x: n.x + n.S.w / 2, y: n.ay };
    function at(t) {
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2;
      var zz = from.z + (to.z - from.z) * e;
      applyZoom(zz);
      viewport.scrollLeft = offX + (from.x + (to.x - from.x) * e) * zz - cx;
      viewport.scrollTop = offY + (from.y + (to.y - from.y) * e) * zz - cy;
    }
    if (!smooth) { at(1); return; }
    var t0 = null;
    flight = requestAnimationFrame(function step(ts) {
      if (t0 === null) t0 = ts;
      var t = Math.min(1, (ts - t0) / 560);
      at(t);
      if (t < 1) flight = requestAnimationFrame(step);
    });
  }
  // the part of the screen the open panel covers
  function panelW() {
    return panel.hidden ? 0 : Math.min(panel.offsetWidth, viewport.clientWidth * 0.6);
  }
  function scrollToNode(n, smooth) {
    stopFlight();
    var targetX = (viewport.clientWidth - panelW()) / 2;
    var left = offX + (n.x + n.S.w / 2) * zoom - targetX;
    var top = offY + n.ay * zoom - viewport.clientHeight / 2;
    viewport.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  }

  // ---------- Charts: the map and the chapters ----------
  var NAME = document.querySelector('.hud-name').textContent;
  function pad2(i) { return (i < 10 ? '0' : '') + i; }
  // top-left corner: the chapter on screen, or on the map the branch of the open node
  function showTitle(n) {
    var ch = isBig(current) ? n && n.home : current;
    $('chapterTitle').textContent = ch ? ch.title : 'Portfolio';
    $('chapterNo').textContent = !ch ? (current === timeline ? '时间线 · TIMELINE' : '全图 · THE WHOLE MAP') :
      isBig(current) ? (ch.zh ? ch.zh + ' · ' : '') + ch.title.toUpperCase() :
        'CHAPTER ' + pad2(chapters.indexOf(ch)) + (ch.zh ? ' · ' + ch.zh : '');
    document.title = (ch ? ch.title + ' · ' : '') + NAME;
  }

  // Draw a chart (the map or a chapter) and, if given, open one of its nodes.
  function show(ch, nodeId) {
    var L = layout(ch);
    var target = nodeId && L.byId[nodeId];
    if (target && chapterById[target.goto]) { show(chapterById[target.goto]); return; }
    closePanel(true);
    current = ch;
    if (!isBig(ch)) lastChapter = ch;
    var root = L.nodes.filter(function (n) { return n.kind === 'start'; })[0] || L.nodes[0];
    if (!root) return;
    visited.add(root.id);
    save();
    showTitle(null);
    render(ch);
    showHome();
    refresh();
    // keep the active tab in sight where the row of tabs scrolls (phones)
    var tab = !isBig(ch) && $('chapters').querySelector('.is-active');
    if (tab) $('chapters').scrollLeft = tab.offsetLeft - ($('chapters').clientWidth - tab.offsetWidth) / 2;
    if (target && target.kind !== 'link') openNode(target, true);
    else setHash(homeHash());
  }

  // ---------- The view switch and the chapter tabs ----------
  var viewBtns = document.querySelectorAll('[data-view]'), kindBtns = document.querySelectorAll('[data-kind]');
  function applyView() {
    document.body.classList.toggle('view-chapters', view === 'chapters');
    $('chapters').hidden = view !== 'chapters';
    $('mapKind').hidden = view !== 'map' || !hasTimeline;
    viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.view === view ? 'true' : 'false'); });
    kindBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.kind === mapKind ? 'true' : 'false'); });
  }
  function openId() { return !panel.hidden && currentNode ? currentNode.id : ''; }
  // the big map, with the given node open (on the timeline: the nearest one it has)
  function showBig(id) { show(big(), mapKind === 'time' ? nearestOnTimeline(id) : id); }
  function setKind(k) {
    if (k === mapKind) return;
    mapKind = k;
    try { localStorage.setItem(KIND_STORE, k); } catch (e) { /* private mode */ }
    applyView();
    showBig(openId());
  }
  // an address can ask for either style of the big map
  function showAt(at) {
    if (isBig(at.chart)) { view = 'map'; mapKind = at.chart === timeline ? 'time' : 'tree'; }
    applyView();
    show(at.chart, at.node);
  }
  function setView(v) {
    if (v === view) return;
    view = v;
    try { localStorage.setItem(VIEW_STORE, v); } catch (e) { /* private mode */ }
    applyView();
    // an open node stays open in the other view
    var open = openId();
    if (v === 'map') showBig(open);
    else show((open && chapterOf(rawById[open])) || lastChapter, open);
  }
  chapters.forEach(function (ch, i) {
    var b = el('button', 'ch-btn');
    b.type = 'button';
    b.appendChild(el('small', null, pad2(i) + (ch.zh ? ' · ' + ch.zh : '')));
    b.appendChild(el('b', null, ch.title));
    var bar = el('i');
    bar.appendChild(el('span'));
    b.appendChild(bar);
    b.addEventListener('click', function () { show(ch); });
    $('chapters').appendChild(b);
  });

  // ---------- Nodes: open, panel ----------
  // (on the timeline: the one before and the one after it)
  function kidsOf(n) {
    if (current === timeline) return beside(n, 1);
    return layout(current).nodes.filter(function (c) { return c.from.indexOf(n.id) >= 0; });
  }
  // on the timeline: the node before or after this one; a link is passed over (it only opens a site)
  function beside(n, step) {
    var seq = layout(timeline).nodes;
    for (var i = seq.indexOf(n) + step; i >= 0 && i < seq.length; i += step) {
      if (seq[i].kind !== 'link') return [seq[i]];
    }
    return [];
  }
  function parentsOf(n) {
    if (current === timeline) return beside(n, -1);
    var L = layout(current);
    return n.from.map(function (id) { return L.byId[id]; }).filter(Boolean);
  }

  function activate(n) {
    visit(n);
    if (chapterById[n.goto]) {
      var hadFocus = panel.contains(document.activeElement) || nodesLayer.contains(document.activeElement);
      show(chapterById[n.goto]);
      var first = nodesLayer.querySelector('.node--start');
      if (first && hadFocus) first.focus({ preventScroll: true });
      return;
    }
    openNode(n);
  }

  function openNode(n, instant) {
    var hadFocus = !panel.hidden && panel.contains(document.activeElement);
    if (!currentNode || currentNode.id !== n.id) $('lockInput').value = '';
    currentNode = n;
    visited.add(n.id);
    save();
    var locked = n.kind === 'lock' && !n.open;
    $('panelKicker').textContent = (n.home ? n.home.title : 'Portfolio') +
      (current === timeline ? (n.dateText ? ' · ' + n.dateText + (n.when_note ? ' · ' + n.when_note : '') : '') : n.group ? ' · ' + n.group : '');
    $('panelTitle').textContent = titleOf(n);
    $('panelSub').textContent = locked ? '需要密码 · Password required' : (n.sub || '');
    $('panelText').textContent = locked ? '' : (n.text || '');
    showTitle(n);

    // the password form, for a locked node
    var lockForm = $('panelLock');
    lockForm.hidden = !locked;
    lockForm.querySelector('button').disabled = false;
    $('lockMsg').textContent = '';
    lockForm.classList.remove('is-wrong');

    // what it is, the skills learned (and, in older content, what we did)
    var about = $('panelAbout');
    about.textContent = '';
    function aboutBlock(head, body) {
      var block = el('section');
      block.appendChild(el('h3', null, head));
      block.appendChild(body);
      about.appendChild(block);
    }
    if (n.what) aboutBlock('是什么 · What it is', el('p', null, n.what));
    var skills = [].concat(n.skills || []).filter(Boolean);
    if (skills.length) {
      var list = el('ul', 'panel-skills');
      skills.forEach(function (k) { list.appendChild(el('li', null, k)); });
      aboutBlock(n.skills_label || '学到的技能 · Skills I learned', list);
    }
    if (n.did) aboutBlock(n.did_label || '做了什么 · What we did', el('p', null, n.did));

    var photos = (n.photos || []).slice();
    var hero = $('panelHero'), heroImg = hero.querySelector('img');
    hero.hidden = !(photos.length || n.thumb);
    heroImg.alt = titleOf(n);
    if (photos.length) showPhoto(heroImg, photos[0]);
    else if (n.thumb) setPhoto(heroImg, n.thumb + '-t', IMG + n.thumb + '-t.webp');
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
    var next = kidsOf(n), time = current === timeline;
    if (next.length) {
      nav.appendChild(el('h3', null, time ? '下一个 · Next' : '下一步 · Next'));
      next.forEach(function (k) { nav.appendChild(navButton(k, false)); });
    }
    var back = parentsOf(n);
    if (back.length) {
      nav.appendChild(el('h3', null, time ? '上一个 · Previous' : '上一步 · Back'));
      back.forEach(function (p) { nav.appendChild(navButton(p, true)); });
    }
    if (time && n.kind !== 'start' && layout(map).byId[n.id]) {
      nav.appendChild(el('h3', null, '分支图 · Branches'));
      var there = el('button', '', '在分支图里看 · See it in Branches');
      there.type = 'button';
      there.addEventListener('click', function () { setKind('tree'); });
      nav.appendChild(there);
    }

    clearTimeout(closeTimer);
    var wasHidden = panel.hidden;
    panel.hidden = false;
    requestAnimationFrame(function () { panel.classList.add('is-open'); });
    panel.querySelector('.panel-scroll').scrollTop = 0;
    if (locked) $('lockInput').focus({ preventScroll: true });
    else if (wasHidden || (hadFocus && !panel.contains(document.activeElement))) $('panelClose').focus({ preventScroll: true });
    if (wasHidden) applyZoom(zoom);
    refresh();
    var smooth = !instant && !(reduceMotion && reduceMotion.matches);
    // from far out, zoom in to a readable size on the way
    if (zoom < 0.7) flyTo(n, narrow() ? 0.75 : 0.85, smooth);
    else scrollToNode(n, smooth);
    setHash(current === map ? n.id : current.id + '/' + n.id);
    tellNode(n.id);
  }
  // for the visit records (gate.js): which node is open now, '' for none
  function tellNode(id) { document.dispatchEvent(new CustomEvent('taiweian:node', { detail: { id: id } })); }

  function navButton(n, isBack) {
    var b = el('button', isBack ? 'is-back' : '', titleOf(n) + (n.kind === 'link' && isExternal(n.url) ? ' ↗' : ''));
    b.type = 'button';
    b.classList.toggle('is-visited', isVisited(n));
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
    tellNode('');
    if (!quick) {
      setHash(homeHash());
      showTitle(null);
      if (returnTo) returnTo.focus({ preventScroll: true });
    }
  }

  // ---------- Photos ----------
  // Show the light .webp at once, then swap in the original .jpg when it has loaded.
  function setPhoto(img, key, src) {
    if (img.dataset.want !== key) img.removeAttribute('src');  // not the last photo while this one loads
    img.dataset.want = key;
    img.classList.remove('is-full');
    img.src = src;
  }
  function showPhoto(img, name, onFull) {
    setPhoto(img, name, IMG + name + '.webp');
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
  // the page behind the lightbox: out of reach of the Tab key while it is open
  function behind(off) {
    [].forEach.call(document.body.children, function (c) { if (c.id !== 'lightbox') c.inert = off; });
  }
  function openLightbox(list, i, title) {
    box = { list: list, i: i, title: title, actual: false, opener: document.activeElement };
    $('lightbox').hidden = false;
    behind(true);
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
    if (!nw) {  // still loading: flow.css keeps it inside the screen
      if (document.activeElement === btn) $('lightboxClose').focus({ preventScroll: true });
      btn.hidden = true;
      stage.classList.remove('is-actual');
      return;
    }
    var fit = fitSize(nw, nh);
    // 1:1 is only worth offering when the original is bigger than the fitted view
    var hide = !isFull || fit.s >= 1;
    if (hide && document.activeElement === btn) $('lightboxClose').focus({ preventScroll: true });
    btn.hidden = hide;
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
    behind(false);
    if (box.opener && document.contains(box.opener)) box.opener.focus({ preventScroll: true });
  }

  // ---------- Address: #node on the map, #timeline or #timeline/node on the timeline,
  // #chapter or #chapter/node in the chapter view ----------
  var settingHash = false;
  function setHash(h) {
    if (location.hash.slice(1) === h) return;
    settingHash = true;
    history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
    settingHash = false;
  }
  function homeHash() { return current === map ? '' : current.id; }
  // Which chart and node the address means. Either view understands both kinds of address.
  function fromHash() {
    var raw = location.hash.slice(1);
    try { raw = decodeURIComponent(raw); } catch (e) { raw = ''; }
    var parts = raw.split('/');
    if (hasTimeline && parts[0] === timeline.id) return { chart: timeline, node: onTimeline(parts[1]) ? parts[1] : '' };
    var ch = chapterById[parts[0]];
    var id = parts[1] || (ch ? '' : parts[0]);
    var node = rawById[id];
    if (view === 'chapters') return { chart: (node && chapterOf(node)) || ch || chapters[0], node: node ? id : '' };
    if (!node && ch && rawById[ch.head].from) id = ch.head;  // a chapter's address opens its first node
    if (mapKind === 'time' && (!rawById[id] || onTimeline(id))) return { chart: timeline, node: id };
    return { chart: map, node: id };
  }

  // ---------- Events ----------
  nodesLayer.addEventListener('click', function (e) {
    var t = e.target.closest('.node');
    if (!t) return;
    if (e.detail > 1) { e.preventDefault(); return; }  // second click of a double-click
    var n = layout(current).byId[t.dataset.id];
    if (!n) return;
    if (n.kind === 'link') { visit(n); return; }  // the link opens normally
    e.preventDefault();
    activate(n);
  });

  // Tab on the timeline: keep the focused node in sight
  nodesLayer.addEventListener('focusin', function (e) {
    if (current === timeline && e.target.matches(':focus-visible')) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  // drag to pan (mouse); touch screens scroll natively
  var drag = null, suppressClick = false;
  // a press on another node holds the glide still, so that its click lands; the second press of a double-click does not
  viewport.addEventListener('mousedown', function (e) { if (e.detail < 2 && e.target.closest('.node')) stopFlight(); });
  viewport.addEventListener('pointercancel', stopFlight);  // a finger starts to scroll
  viewport.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sl: viewport.scrollLeft, st: viewport.scrollTop, moved: false };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6) {
      stopFlight();  // drag from where the glide is now
      drag = { x: e.clientX, y: e.clientY, sl: viewport.scrollLeft, st: viewport.scrollTop, moved: true };
      dx = dy = 0;
      viewport.classList.add('is-dragging');
    }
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
    stopFlight();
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
  $('zoomFit').addEventListener('click', function () { stopFlight(); applyZoom(Math.min(1.4, fitZoom())); viewport.scrollTo({ left: 0, top: 0 }); });
  viewBtns.forEach(function (b) {
    b.addEventListener('click', function () { setView(b.dataset.view); b.focus({ preventScroll: true }); });
  });
  kindBtns.forEach(function (b) {
    b.addEventListener('click', function () { setKind(b.dataset.kind); b.focus({ preventScroll: true }); });
  });
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (atHome()) showHome(); else setZoom(zoom);
      if (!panel.hidden && currentNode) scrollToNode(currentNode, false);
      if (!$('lightbox').hidden) sizeLightbox();
    }, 120);
  });
  $('reset').addEventListener('click', function () {
    if (!window.confirm('Reset your progress? · 重置进度？')) return;
    visited = new Set();
    save();
    show(current);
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
    if (boxDragged || e.detail > 1) return;  // not the second click of a double-click
    if (e.target === boxImg) toggleActual({ x: e.clientX, y: e.clientY });
    else if (!box.actual) closeLightbox();  // a click on the dark background
  });
  boxImg.addEventListener('load', function () { if (!$('lightbox').hidden) sizeLightbox(); });

  document.addEventListener('keydown', function (e) {
    if (!$('lightbox').hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (box.list.length > 1 && e.key === 'ArrowLeft') stepLightbox(-1);
      else if (box.list.length > 1 && e.key === 'ArrowRight') stepLightbox(1);
      else if (box.actual && /^Arrow/.test(e.key)) {  // one photo at actual size: the arrows pan it
        e.preventDefault();
        if (e.key === 'ArrowLeft') stage.scrollLeft -= 80;
        else if (e.key === 'ArrowRight') stage.scrollLeft += 80;
        else if (e.key === 'ArrowUp') stage.scrollTop -= 80;
        else stage.scrollTop += 80;
      }
      return;
    }
    if (e.key === 'Escape') closePanel(false);
  });

  window.addEventListener('hashchange', function () {
    if (settingHash) return;
    var to = fromHash(), n = to.chart === current ? layout(current).byId[to.node] : null;
    if (to.chart !== current || (n && n.goto)) showAt(to);
    else if (n && n.kind !== 'link') openNode(n);
    else closePanel(false);
  });

  // ---------- Password lock ----------
  // A lock node carries its title, text and links encrypted (AES-GCM; the key comes from the
  // password through PBKDF2). The right password decrypts them here in the browser, and the
  // key is kept until the browser tab is closed. Nothing readable is in the page without it.
  // Nodes sealed with the same password open together.
  var LOCK = data.lock || {}, LOCK_STORE = 'taiweian-lock';
  var subtle = window.crypto && window.crypto.subtle;
  function fromB64(s) {
    var b = atob(s), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  function toB64(buf) {
    var a = new Uint8Array(buf), s = '';
    for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s);
  }
  var lockNodes = allNodes.filter(function (n) { return n.kind === 'lock' && n.sealed; });
  function deriveKey(password) {
    return subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return subtle.deriveKey({ name: 'PBKDF2', salt: fromB64(LOCK.salt), iterations: LOCK.iterations || 600000, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
    });
  }
  function openSealed(key, sealed) {
    var raw = fromB64(sealed);
    return subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12)).then(function (plain) {
      return JSON.parse(new TextDecoder().decode(plain));
    });
  }
  // Decrypt the lock nodes this key opens. It has to open the node the password was typed for
  // (no id: any node); otherwise it rejects and changes nothing.
  function unlockWith(key, id) {
    return Promise.all(lockNodes.map(function (n) {
      return openSealed(key, n.sealed).catch(function () { return null; });
    })).then(function (payloads) {
      if (!lockNodes.some(function (n, i) { return payloads[i] && (!id || n.id === id); })) throw new Error('wrong password');
      var fresh = {};
      lockNodes.forEach(function (n, i) {
        if (!payloads[i] || opened[n.id]) return;
        opened[n.id] = payloads[i];
        fresh[n.id] = true;
      });
      // charts laid out so far; layout() takes care of the others
      Object.keys(layouts).forEach(function (k) { layouts[k].nodes.forEach(unlock); });
      layout(current).nodes.forEach(function (n) {
        var old = fresh[n.id] && nodesLayer.querySelector('[data-id="' + n.id + '"]');
        if (old) old.parentNode.replaceChild(nodeEl(n), old);
      });
      refresh();
      if (currentNode && !panel.hidden && [currentNode].concat(kidsOf(currentNode), parentsOf(currentNode))
        .some(function (n) { return fresh[n.id]; })) openNode(currentNode);
      return key;
    });
  }
  // the keys kept for this browser tab, one for each password typed
  function savedKeys() {
    try { return (sessionStorage.getItem(LOCK_STORE) || '').split(' ').filter(Boolean); } catch (e) { return []; }
  }
  function saveKeys(list) {
    try { sessionStorage.setItem(LOCK_STORE, list.join(' ')); } catch (e) { /* private mode: ask again next time */ }
  }
  function tryPassword(password, id) {
    return deriveKey(password).then(function (key) { return unlockWith(key, id); }).then(function (key) {
      return subtle.exportKey('raw', key).then(function (raw) {
        var k = toB64(raw), list = savedKeys();
        if (list.indexOf(k) < 0) saveKeys(list.concat(k));
      });
    });
  }
  function restoreLock() {
    if (!subtle || !LOCK.salt || !lockNodes.length) return;
    savedKeys().forEach(function (k) {
      Promise.resolve().then(function () { return subtle.importKey('raw', fromB64(k), 'AES-GCM', false, ['decrypt']); })
        .then(function (key) { return unlockWith(key); })
        .catch(function () { saveKeys(savedKeys().filter(function (x) { return x !== k; })); });
    });
  }
  $('panelLock').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = this, input = $('lockInput'), msg = $('lockMsg'), btn = form.querySelector('button');
    form.classList.remove('is-wrong');
    if (!subtle) { msg.textContent = '此浏览器无法解锁 · This browser cannot unlock it (needs HTTPS)'; return; }
    if (!currentNode) return;  // the panel is closing
    if (!input.value) { input.focus(); return; }
    // the answer belongs to this node, also if another one is open by the time it comes
    var id = currentNode.id;
    function here() { return currentNode && currentNode.id === id; }
    msg.textContent = '解锁中… · Unlocking…';
    btn.disabled = true;
    tryPassword(input.value, id).then(function () {
      if (!here()) return;
      input.value = '';
      msg.textContent = '';
      $('panelClose').focus({ preventScroll: true });
    }).catch(function () {
      if (!here()) return;
      msg.textContent = '密码不对 · Wrong password';
      void form.offsetWidth;
      form.classList.add('is-wrong');
      input.select();
    }).then(function () { if (here()) btn.disabled = false; });
  });

  // ---------- Start ----------
  showAt(fromHash());
  restoreLock();
})();
