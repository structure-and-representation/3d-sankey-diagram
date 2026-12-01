/*
 * 水路エンジン：管の中を粒が流れる3Dサンキー。
 * データセット（datasets/*.js）が Suiro.define(id, 定義) で登録し、最後に Suiro.start() で起動する。
 * データセットは build(api) の中で、水槽・管・行き先・ラベルを宣言する。数値の単位や色はデータセットごとに決める。
 */
(function () {
'use strict';

var DATASETS = {}, ORDER = [];
var Suiro = window.Suiro = {
  define: function (id, ds) { ds.id = id; DATASETS[id] = ds; ORDER.push(id); },
  start: start,
  fmt: function (n) { return Math.round(n).toLocaleString('ja-JP'); }
};

var css = getComputedStyle(document.documentElement);
function tok(name) { return css.getPropertyValue(name).trim(); }
function $(id) { return document.getElementById(id); }
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

/* ---------- 強調表示（ラベルと凡例で共通） ---------- */
var hlTags = null, hlOwner = null, hoverOwner = null, hlItems = [];
function applyHL() {
  var o = hoverOwner || hlOwner;
  hlTags = o ? o._tags : null;
  hlItems.forEach(function (e) { e.classList.toggle('on', e === hlOwner); e.setAttribute('aria-pressed', e === hlOwner ? 'true' : 'false'); });
}
function wireHL(e, tags) {
  e._tags = tags; hlItems.push(e);
  e.setAttribute('aria-pressed', 'false');
  e.addEventListener('mouseenter', function () { hoverOwner = e; applyHL(); });
  e.addEventListener('mouseleave', function () { hoverOwner = null; applyHL(); });
  e.addEventListener('focus', function () { hoverOwner = e; applyHL(); });
  e.addEventListener('blur', function () { hoverOwner = null; applyHL(); });
  e.addEventListener('click', function () { hlOwner = (hlOwner === e) ? null : e; applyHL(); });
}
function resetHL() { hlTags = null; hlOwner = null; hoverOwner = null; hlItems = []; }

/* ---------- ページの文字まわり（3Dが動かなくても読める） ---------- */
function particlesText(ds, v) { var n = v / ds.unit; return n >= 10 ? Suiro.fmt(n) : n.toFixed(1); }
function renderChrome(ds) {
  document.title = ds.title + '｜3Dサンキー・ダイアグラム水路';
  $('dsTitle').textContent = ds.title;
  $('dsLead').textContent = ds.lead;
  $('gl').setAttribute('aria-label', ds.aria);
  $('legendTitle').textContent = ds.legendTitle;
  $('tableTitle').textContent = ds.tableTitle;
  $('valueHead').textContent = ds.valueHead;
  $('closeBtn').textContent = ds.closeup.label;
  $('labels').classList.toggle('compact', !!ds.compactLabels);

  var th = $('themes'); clear(th);
  ORDER.forEach(function (id) {
    var li = el('li'), a = el('a', null, DATASETS[id].tab);
    a.href = '#' + id; if (id === ds.id) a.setAttribute('aria-current', 'page');
    li.appendChild(a); th.appendChild(li);
  });

  var lg = $('legend'); clear(lg);
  ds.legend.forEach(function (it) {
    var li = el('li'), b = el('button'); b.type = 'button';
    var i = el('i'); i.style.background = ds.colors[it.col];
    var t = el('span', 't', it.title); if (it.sub) t.appendChild(el('small', null, it.sub));
    b.appendChild(i); b.appendChild(t); b.appendChild(el('span', 'n', ds.fmtValue(it.value)));
    li.appendChild(b); lg.appendChild(li); wireHL(b, it.tags);
  });

  var rd = $('read'); clear(rd); ds.read.forEach(function (t) { rd.appendChild(el('li', null, t)); });
  var nt = $('notes'); clear(nt); ds.notes.forEach(function (t) { nt.appendChild(el('li', null, t)); });
  var sr = $('src'); clear(sr);
  ds.sources.forEach(function (s) {
    var li = el('li'), a = el('a', null, s.title); a.href = s.url; li.appendChild(a);
    if (s.by) li.appendChild(document.createTextNode('（' + s.by + '）')); sr.appendChild(li);
  });

  var tb = $('tbody'); clear(tb);
  ds.table.forEach(function (r) {
    var tr = el('tr', r[0] === 'g' ? 'grp' : null);
    tr.appendChild(el('td', null, r[1]));
    tr.appendChild(el('td', 'num', r[2] == null ? '' : ds.fmtTable(r[2])));
    tr.appendChild(el('td', 'num', r[2] == null || r[3] === false ? '' : particlesText(ds, r[2])));
    tb.appendChild(tr);
  });
}

/* ---------- 3Dの共通部品 ---------- */
var THREE, renderer, scene, camera, controls, stage, canvas, mats = {}, glOK = false;
function V(x, y, z) { return new THREE.Vector3(x, y, z); }
var UP;

function initGL() {
  THREE = window.THREE; stage = $('stage'); canvas = $('gl');
  if (!THREE) return false;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(new THREE.Color(tok('--bg')), 1);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1.6, 0.5, 700);
  scene.add(new THREE.AmbientLight(0xffffff, 0.78));
  var sun = new THREE.DirectionalLight(0xffffff, 0.5); sun.position.set(-10, 30, 20); scene.add(sun);
  UP = V(0, 1, 0);
  mats.glass = new THREE.MeshPhongMaterial({ color: new THREE.Color(tok('--glass')), transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, shininess: 90, specular: 0xffffff });
  mats.water = new THREE.MeshBasicMaterial({ color: new THREE.Color(tok('--glass')), transparent: true, opacity: 0.13, depthWrite: false });
  mats.rim = new THREE.MeshBasicMaterial({ color: new THREE.Color(tok('--ink-2')), transparent: true, opacity: 0.55 });
  mats.gate = new THREE.MeshBasicMaterial({ color: new THREE.Color(tok('--ink')) });
  mats.line = new THREE.LineBasicMaterial({ color: new THREE.Color(tok('--ink-2')), transparent: true, opacity: 0.5 });
  mats.floor = new THREE.MeshBasicMaterial({ color: 0xd3e5e8 });
  mats.pool = new THREE.MeshBasicMaterial({ color: 0xa9d3dc, transparent: true, opacity: 0.45, depthWrite: false });
  mats.ball = new THREE.MeshLambertMaterial({ color: 0xffffff });
  controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 8; controls.maxDistance = 260;
  return true;
}

/* 円の左端から x までの面積の割合と、その逆関数（管の断面を行き先ごとの帯に分けるのに使う） */
function discF(x) { return 0.5 + (x * Math.sqrt(1 - x * x) + Math.asin(x)) / Math.PI; }
function discFinv(f) { var lo = -1, hi = 1; for (var i = 0; i < 40; i++) { var m = (lo + hi) / 2; if (discF(m) < f) lo = m; else hi = m; } return (lo + hi) / 2; }
function sampleDisc(x0, x1) {
  for (var k = 0; k < 80; k++) { var x = x0 + Math.random() * (x1 - x0), y = Math.random() * 2 - 1; if (x * x + y * y <= 1) return [x, y]; }
  return [(x0 + x1) / 2, 0];
}

/* ---------- データセット1つぶんの模型 ---------- */
function buildSim(ds) {
  var UNIT = ds.unit, YEAR = ds.year || 60, SPEED = ds.speed || 2.2, PR = ds.pr || 0.1, GRAV = 7.5;
  var POOL_Y = ds.poolY == null ? -2 : ds.poolY, MAXP = ds.maxParticles || 7000;
  var KR = (ds.rMain || 1.5) / Math.sqrt(ds.total / UNIT), RMIN = ds.rMin || 0.135;
  function rOf(v) { return Math.max(RMIN, KR * Math.sqrt(v / UNIT)); }

  var group = new THREE.Group();
  var PIPES = {}, BOXES = {}, FATES = {}, W = {}, RELEASES = [], labels = [], parts = [];
  var bb = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
  function grow(x, y, z) { if (x < bb.x0) bb.x0 = x; if (x > bb.x1) bb.x1 = x; if (y < bb.y0) bb.y0 = y; if (y > bb.y1) bb.y1 = y; if (z < bb.z0) bb.z0 = z; if (z > bb.z1) bb.z1 = z; }

  /* 管：曲線を弧長で等間隔に取り直し、位置と断面の軸（N, B）を表にしておく */
  function Pipe(name, pts, value, opt) {
    opt = opt || {};
    this.name = name; this.value = value;
    this.r = opt.r || rOf(value);
    var curve = opt.curve || new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    var t0 = opt.t0 == null ? 0 : opt.t0, t1 = opt.t1 == null ? 1 : opt.t1;
    var M = 400, raw = [], cum = [0], i;
    for (i = 0; i <= M; i++) raw.push(curve.getPoint(t0 + (t1 - t0) * i / M));
    for (i = 1; i <= M; i++) cum.push(cum[i - 1] + raw[i].distanceTo(raw[i - 1]));
    this.len = cum[M];
    var Kn = this.K = Math.max(12, Math.round(this.len * 5));
    this.P = new Float32Array((Kn + 1) * 3); this.N = new Float32Array((Kn + 1) * 3);
    this.B = new Float32Array((Kn + 1) * 3); this.T = new Float32Array((Kn + 1) * 3);
    var j = 0, p2 = [];
    for (i = 0; i <= Kn; i++) {
      var d = this.len * i / Kn;
      while (j < M - 1 && cum[j + 1] < d) j++;
      var u = (d - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
      p2.push(raw[j].clone().lerp(raw[j + 1], u));
    }
    for (i = 0; i <= Kn; i++) {
      var a = p2[Math.max(0, i - 1)], b = p2[Math.min(Kn, i + 1)];
      var T = b.clone().sub(a).normalize();
      var N = new THREE.Vector3().crossVectors(UP, T);
      if (N.lengthSq() < 1e-4) N.set(0, 0, -1);
      N.normalize();
      var Bv = new THREE.Vector3().crossVectors(T, N).normalize();
      this.P.set([p2[i].x, p2[i].y, p2[i].z], i * 3);
      this.N.set([N.x, N.y, N.z], i * 3); this.B.set([Bv.x, Bv.y, Bv.z], i * 3); this.T.set([T.x, T.y, T.z], i * 3);
      grow(p2[i].x, p2[i].y, p2[i].z);
    }
    this.start = p2[0].clone(); this.end = p2[Kn].clone();
    this.blend = Math.min(3.5, this.len * 0.5);
    this.strip = {}; this.groupMid = [0];
    if (opt.groups) this.setGroups(opt.groups);
    PIPES[name] = this;
  }
  Pipe.prototype.setGroups = function (groups) {
    var tot = 0, self = this;
    groups.forEach(function (g) { g.forEach(function (k) { if (W[k] == null) throw new Error('重みがありません: ' + k); tot += W[k]; }); });
    var acc = 0; this.groupMid = [];
    groups.forEach(function (g) {
      var w = 0; g.forEach(function (k) { w += W[k]; });
      var x0 = discFinv(acc / tot), x1 = discFinv((acc + w) / tot);
      if (acc === 0) x0 = -1; acc += w; if (Math.abs(acc - tot) < tot * 1e-9) x1 = 1;
      g.forEach(function (k) { self.strip[k] = [x0, x1]; });
      self.groupMid.push((x0 + x1) / 2);
    });
  };
  Pipe.prototype.vec = function (arr, i) { return V(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]); };
  /* 出口の断面のうち、gi 番目の帯の中心（枝管の始点に使う） */
  Pipe.prototype.branchStart = function (gi) {
    return this.end.clone().addScaledVector(this.vec(this.N, this.K), this.groupMid[gi] * this.r * 0.9);
  };
  Pipe.prototype.sNear = function (pt) {
    var best = 0, bd = 1e9;
    for (var i = 0; i <= this.K; i++) { var d = this.vec(this.P, i).distanceToSquared(pt); if (d < bd) { bd = d; best = i; } }
    return this.len * best / this.K;
  };
  Pipe.prototype.mid = function (f, dy) { var i = Math.round(this.K * f); return this.vec(this.P, i).add(V(0, this.r + (dy == null ? 0.7 : dy), 0)); };

  function tubeMesh(p) {
    var R = 18, Kn = p.K, pos = new Float32Array((Kn + 1) * (R + 1) * 3), idx = [], i, j, o = 0;
    for (i = 0; i <= Kn; i++) for (j = 0; j <= R; j++) {
      var a = j / R * Math.PI * 2, c = Math.cos(a) * p.r, s = Math.sin(a) * p.r;
      pos[o++] = p.P[i * 3] + p.N[i * 3] * c + p.B[i * 3] * s;
      pos[o++] = p.P[i * 3 + 1] + p.N[i * 3 + 1] * c + p.B[i * 3 + 1] * s;
      pos[o++] = p.P[i * 3 + 2] + p.N[i * 3 + 2] * c + p.B[i * 3 + 2] * s;
    }
    for (i = 0; i < Kn; i++) for (j = 0; j < R; j++) { var q = i * (R + 1) + j; idx.push(q, q + R + 1, q + 1, q + 1, q + R + 1, q + R + 2); }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mats.glass);
  }
  function ringAt(p, s, extra, thick, mat) {
    var i = Math.round(s / p.len * p.K);
    var m = new THREE.Mesh(new THREE.TorusGeometry(p.r + extra, thick, 8, 40), mat || mats.rim);
    m.position.copy(p.vec(p.P, i)); m.quaternion.setFromUnitVectors(V(0, 0, 1), p.vec(p.T, i));
    group.add(m);
  }
  function parseEnd(end) { var a = (end || 'fall').split(':'); return { kind: a[0], box: a[1] ? BOXES[a[1]] : null }; }

  /* ---- データセットから呼ぶAPI ---- */
  var api = {
    V: V, W: W, rOf: rOf, pipes: PIPES, boxes: BOXES,
    weights: function (o) { Object.keys(o).forEach(function (k) { W[k] = o[k]; }); },
    /* 水槽。opt.legs で脚、opt.stock でその時点に貯まっている粒（count 粒、col 色、tag 強調の単位、steady なら量を保つ） */
    box: function (id, b, opt) {
      opt = opt || {}; b.id = id; b.list = []; b.entered = 0; b.released = 0; b.opt = opt; BOXES[id] = b;
      var w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0, g = new THREE.BoxGeometry(w, h, d);
      var m = new THREE.Mesh(g, mats.glass); m.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); group.add(m);
      var e = new THREE.LineSegments(new THREE.EdgesGeometry(g), mats.line); e.position.copy(m.position); group.add(e);
      var hw = b.water - b.y0;
      var wm = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, hw, d - 0.1), mats.water);
      wm.position.set((b.x0 + b.x1) / 2, b.y0 + hw / 2, (b.z0 + b.z1) / 2); group.add(wm);
      grow(b.x0, b.y0, b.z0); grow(b.x1, b.y1, b.z1);
      return b;
    },
    pipe: function (name, pts, value, opt) { return new Pipe(name, pts, value, opt); },
    curve: function (pts) { return new THREE.CatmullRomCurve3(pts, false, 'centripetal'); },
    /* 行き先。n は年あたりの量、route は通る管の名前、end は 'fall'｜'fade'｜'tank:水槽'｜'absorb:水槽' */
    fate: function (key, f) { f.key = f.key || key; f.tag = f.tag || key; FATES[key] = f; if (W[key] == null) W[key] = f.n; },
    /* 水槽からの放出。n は年あたりの量、variants は行き先の割合 p ごとの経路 */
    release: function (boxId, r) { r.box = BOXES[boxId]; r.acc = Math.random(); r.variants.forEach(function (v) { v.acc = Math.random(); }); RELEASES.push(r); },
    rings: function (names) { names.forEach(function (k) { var p = PIPES[k]; ringAt(p, p.len, 0.03, 0.035); }); },
    gate: function (name, s) { var p = PIPES[name]; ringAt(p, s == null ? p.len : s, 0.16, 0.07, mats.gate); },
    chamber: function (pt, r) { var m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mats.glass); m.position.copy(pt); group.add(m); },
    above: function (p, dy) { return p.end.clone().add(V(0, p.r + (dy || 0.7), 0)); },
    /* ラベル。live を渡すと、その関数の返す文字を値の横に出して更新する */
    label: function (o) {
      var b = el('button', 'lab'); b.type = 'button';
      var n = el('span', 'lab-n');
      if (o.col) { var dot = el('i'); dot.style.background = ds.colors[o.col]; n.appendChild(dot); }
      n.appendChild(document.createTextNode(o.name)); b.appendChild(n);
      var liveEl = null;
      if (o.value != null) {
        var v = el('span', 'lab-v', o.value); v.appendChild(el('small', null, o.unit || ''));
        if (o.live) { liveEl = el('span', 'live'); v.appendChild(liveEl); }
        b.appendChild(v);
      }
      if (o.detail) b.appendChild(el('span', 'lab-d', o.detail));
      $('labels').appendChild(b); wireHL(b, o.tags || null);
      labels.push({ el: b, pos: o.pos, pri: o.pri == null ? 5 : o.pri, w: 0, h: 0, below: false, live: o.live || null, liveEl: liveEl, liveText: '' });
    }
  };
  ds.build(api);

  /* 管と足もとのプール */
  Object.keys(PIPES).forEach(function (k) { group.add(tubeMesh(PIPES[k])); });
  Object.keys(FATES).forEach(function (k) {
    var f = FATES[k]; f.endP = parseEnd(f.end);
    if (f.gate) { f.gate.pipeObj = PIPES[f.gate.pipe]; if (f.gate.s == null) f.gate.s = f.gate.pipeObj.sNear(f.gate.at); }
  });
  RELEASES.forEach(function (r) { r.variants.forEach(function (v) { v.endP = parseEnd(v.end); if (v.gate) { v.gate.pipeObj = PIPES[v.gate.pipe]; if (v.gate.s == null) v.gate.s = v.gate.pipeObj.sNear(v.gate.at); } }); });
  (function () {
    var cx = (bb.x0 + bb.x1) / 2, cz = (bb.z0 + bb.z1) / 2, w = (bb.x1 - bb.x0) + 18, d = (bb.z1 - bb.z0) + 11;
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.floor); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, POOL_Y - 0.5, cz); group.add(floor);
    var water = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.pool); water.rotation.x = -Math.PI / 2; water.position.set(cx, POOL_Y, cz); group.add(water);
    var edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.5, d)), mats.line); edge.position.set(cx, POOL_Y - 0.25, cz); group.add(edge);
    Object.keys(BOXES).forEach(function (id) {
      var b = BOXES[id]; if (b.opt.legs === false) return;
      [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]].forEach(function (c) {
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(c[0], b.y0, c[1]), V(c[0], POOL_Y - 0.5, c[1])]), mats.line));
      });
    });
    grow(bb.x0, POOL_Y - 0.5, bb.z0);
  })();

  /* ---- 粒 ---- */
  var balls = new THREE.InstancedMesh(new THREE.SphereGeometry(PR, 10, 8), mats.ball, MAXP);
  balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage); balls.setColorAt(0, new THREE.Color(1, 1, 1)); balls.frustumCulled = false; group.add(balls);
  var RGB = {}; Object.keys(ds.colors).forEach(function (k) { var c = new THREE.Color(ds.colors[k]); RGB[k] = [c.r, c.g, c.b]; });
  var DIM = (function () { var c = new THREE.Color(0xc4d9dd); return [c.r, c.g, c.b]; })();

  function enterPipe(p, pipe, key, cx, cy, cz) {
    p.pipe = pipe; p.s = 0;
    if (p.keys && p.keys[pipe.name]) key = p.keys[pipe.name];      // 管ごとに帯の名前を変える場合
    if (p.recolor && p.recolor[pipe.name]) p.col = p.recolor[pipe.name];
    var st = pipe.strip[key] || [-1, 1], o = sampleDisc(st[0], st[1]), rr = Math.max(0.01, pipe.r - PR * 0.95);
    p.ox = o[0] * rr; p.oy = o[1] * rr; p.cx = cx; p.cy = cy; p.cz = cz;      // c* は、管の始点から見た入ってきた位置
  }
  function inBox(b, m) { return [b.x0 + m + Math.random() * (b.x1 - b.x0 - 2 * m), b.y0 + m + Math.random() * (b.water - b.y0 - 2 * m), b.z0 + m + Math.random() * (b.z1 - b.z0 - 2 * m)]; }
  function blank(col, tag) { return { mode: 'pipe', key: tag, tag: tag, col: col, route: [], ri: 0, endP: { kind: 'fall', box: null }, gate: null, keys: null, recolor: null, tankTag: null, tankCol: null, scale: 1, fading: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ox: 0, oy: 0, cx: 0, cy: 0, cz: 0, s: 0, pipe: null, box: null }; }
  function spawn(fk) {
    if (parts.length >= MAXP) return;
    var f = FATES[fk], p = blank(f.col, f.tag);
    p.key = f.key; p.route = f.route; p.endP = f.endP; p.gate = f.gate || null; p.tankTag = f.tankTag || null; p.tankCol = f.tankCol || null; p.keys = f.keys || null; p.recolor = f.recolor || null;
    var first = PIPES[f.route[0]];
    if (f.from) { var q = inBox(BOXES[f.from], 0.35); enterPipe(p, first, f.key, q[0] - first.start.x, q[1] - first.start.y, q[2] - first.start.z); p.s = -Math.random() * 1.2; }
    else enterPipe(p, first, f.key, 0, 0, 0);
    parts.push(p);
  }
  function place(p) {
    var pipe = p.pipe, s = Math.max(0, p.s);
    var f = Math.min(s / pipe.len, 1) * pipe.K, i = Math.floor(f); if (i >= pipe.K) i = pipe.K - 1;
    var u = f - i, a = i * 3, b = a + 3, P = pipe.P, N = pipe.N, B = pipe.B;
    var w = Math.min(1, s / pipe.blend); w = w * w * (3 - 2 * w);
    var ox = N[a] * p.ox + B[a] * p.oy, oy = N[a + 1] * p.ox + B[a + 1] * p.oy, oz = N[a + 2] * p.ox + B[a + 2] * p.oy;
    p.x = P[a] + (P[b] - P[a]) * u + p.cx + (ox - p.cx) * w;
    p.y = P[a + 1] + (P[b + 1] - P[a + 1]) * u + p.cy + (oy - p.cy) * w;
    p.z = P[a + 2] + (P[b + 2] - P[a + 2]) * u + p.cz + (oz - p.cz) * w;
    if (p.s < 0) { p.x = pipe.start.x + p.cx; p.y = pipe.start.y + p.cy; p.z = pipe.start.z + p.cz; }
  }
  function startFall(p, pipe) { var k = pipe.K * 3; p.mode = 'fall'; p.vx = pipe.T[k] * SPEED; p.vy = pipe.T[k + 1] * SPEED; p.vz = pipe.T[k + 2] * SPEED; }
  function overBox(p, b) { return p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1; }

  function release(r) {
    var b = r.box; if (!b.list.length) return;
    var v = r.variants[0], k;
    for (k = 0; k < r.variants.length; k++) { r.variants[k].acc += r.variants[k].p; if (r.variants[k].acc > v.acc) v = r.variants[k]; }
    v.acc -= 1;
    var pipe = PIPES[v.route[0]], best = -1, bd = 1e9;
    for (var t = 0; t < 8; t++) {
      var i = Math.floor(Math.random() * b.list.length), q = b.list[i];
      var d = (q.x - pipe.start.x) * (q.x - pipe.start.x) + (q.y - pipe.start.y) * (q.y - pipe.start.y) + (q.z - pipe.start.z) * (q.z - pipe.start.z);
      if (d < bd) { bd = d; best = i; }
    }
    var p = b.list[best]; b.list[best] = b.list[b.list.length - 1]; b.list.pop();
    p.mode = 'pipe'; p.ri = 0; p.route = v.route; p.endP = v.endP; p.key = v.key; p.tag = v.tag; p.box = null; p.gate = v.gate || null; p.tankTag = v.tankTag || null; p.tankCol = v.tankCol || null; p.keys = v.keys || null; p.recolor = v.recolor || null; b.released++;
    if (v.col) p.col = v.col;
    enterPipe(p, pipe, v.key, p.x - pipe.start.x, p.y - pipe.start.y, p.z - pipe.start.z);
  }

  function step(dt) {
    var i, p, pipe, b;
    for (i = parts.length - 1; i >= 0; i--) {
      p = parts[i]; var dead = false;
      if (p.mode === 'pipe') {
        pipe = p.pipe; p.s += SPEED * dt;
        if (p.fading) { p.scale -= dt / 0.7; if (p.scale <= 0) dead = true; }
        if (p.gate && !p.fading && pipe === p.gate.pipeObj && p.s >= p.gate.s) p.fading = true;
        if (!dead && p.s >= pipe.len) {
          var over = p.s - pipe.len; p.s = pipe.len; place(p);
          if (p.ri < p.route.length - 1) {
            p.ri++; var nx = PIPES[p.route[p.ri]];
            enterPipe(p, nx, p.key, p.x - nx.start.x, p.y - nx.start.y, p.z - nx.start.z); p.s = over; place(p);
          } else if (p.endP.kind === 'fade') { p.fading = true; startFall(p, pipe); p.mode = 'drift'; }
          else startFall(p, pipe);
        } else if (!dead) place(p);
      } else if (p.mode === 'drift') {          // 継ぎ目で消える粒：そのまま少し進んで消える
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.scale -= dt / 0.7; if (p.scale <= 0) dead = true;
      } else if (p.mode === 'fall') {
        p.vy -= GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        b = p.endP.box;
        if (p.endP.kind === 'tank' && p.y < b.water - 0.15 && overBox(p, b)) {
          p.mode = 'tank'; p.box = b; if (p.tankTag) p.tag = p.tankTag; if (p.tankCol) p.col = p.tankCol; p.vx *= 0.3; p.vy *= 0.25; p.vz *= 0.3; b.list.push(p); b.entered++;
          if (b.opt.cap && b.list.length > b.opt.cap) { var old = b.list.shift(); old.mode = 'sink'; }      // 描ける数を超えたら古い粒から消す
        } else if (p.endP.kind === 'absorb' && p.y < b.water - 0.2) p.mode = 'sink';
        else if (p.y < POOL_Y) { p.y = POOL_Y; p.mode = 'sink'; }
      } else if (p.mode === 'sink') {
        p.scale -= dt / 0.35; if (p.scale <= 0) dead = true;
      } else if (p.mode === 'tank') {
        b = p.box; var cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
        p.vx += ((Math.random() - 0.5) * 1.6 - (p.z - cz) * 0.05) * dt;
        p.vz += ((Math.random() - 0.5) * 1.6 + (p.x - cx) * 0.05) * dt;
        p.vy += (Math.random() - 0.5) * 1.2 * dt;
        var dmp = Math.pow(0.35, dt); p.vx *= dmp; p.vy *= dmp; p.vz *= dmp;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        var m = PR + 0.05;
        if (p.x < b.x0 + m) { p.x = b.x0 + m; p.vx = Math.abs(p.vx); } if (p.x > b.x1 - m) { p.x = b.x1 - m; p.vx = -Math.abs(p.vx); }
        if (p.z < b.z0 + m) { p.z = b.z0 + m; p.vz = Math.abs(p.vz); } if (p.z > b.z1 - m) { p.z = b.z1 - m; p.vz = -Math.abs(p.vz); }
        if (p.y < b.y0 + m) { p.y = b.y0 + m; p.vy = Math.abs(p.vy); } if (p.y > b.water - m) { p.y = b.water - m; p.vy = -Math.abs(p.vy); }
      }
      if (dead) { parts[i] = parts[parts.length - 1]; parts.pop(); }
    }
  }

  /* 年あたりの粒数どおりに、端数を貯めながら出す */
  var acc = {}; Object.keys(FATES).forEach(function (k) { acc[k] = Math.random(); });
  var sim = { simT: 0, labels: labels, bb: bb, group: group, boxes: BOXES, pipes: PIPES, YEAR: YEAR, UNIT: UNIT };
  function emit(dt) {
    var k, i;
    for (k in FATES) { acc[k] += FATES[k].n / UNIT / YEAR * dt; while (acc[k] >= 1) { acc[k] -= 1; spawn(k); } }
    for (i = 0; i < RELEASES.length; i++) { var r = RELEASES[i]; r.acc += r.n / UNIT / YEAR * dt; while (r.acc >= 1) { r.acc -= 1; release(r); } }
  }
  sim.advance = function (dt) { emit(dt); step(dt); sim.simT += dt; };

  /* 水槽に今いる粒 */
  function fillBox(b) {
    var st = b.opt.stock; if (!st) return;
    for (var n = st.count - b.list.length; n > 0; n--) {
      var p = blank(st.col, st.tag), q = inBox(b, 0.2); p.mode = 'tank'; p.box = b; p.x = q[0]; p.y = q[1]; p.z = q[2];
      parts.push(p); b.list.push(p);
    }
  }
  Object.keys(BOXES).forEach(function (id) { fillBox(BOXES[id]); });
  /* 開いた時点で管が満ちているよう、先に40秒ぶん流しておく */
  (function () {
    for (var i = 0; i < 800; i++) sim.advance(0.05);
    Object.keys(BOXES).forEach(function (id) { var b = BOXES[id]; if (b.opt.stock && b.opt.stock.steady) fillBox(b); b.entered = 0; b.released = 0; });
    Object.keys(FATES).forEach(function (k) { var f = FATES[k]; if (f.firstAt != null) acc[k] = 1 - f.n / UNIT / YEAR * f.firstAt; });
    sim.simT = 0;
  })();

  sim.draw = function () {
    var M = balls.instanceMatrix.array, C = balls.instanceColor.array, n = Math.min(parts.length, MAXP), i, p, o, c, s, on;
    for (i = 0; i < n; i++) {
      p = parts[i]; o = i * 16;
      on = !hlTags || hlTags.indexOf(p.tag) >= 0;
      s = p.scale * (on ? 1 : 0.6);
      M[o] = s; M[o + 1] = 0; M[o + 2] = 0; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = 0; M[o + 9] = 0; M[o + 10] = s; M[o + 11] = 0; M[o + 12] = p.x; M[o + 13] = p.y; M[o + 14] = p.z; M[o + 15] = 1;
      c = on ? RGB[p.col] : DIM; C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2];
    }
    balls.count = n; balls.instanceMatrix.needsUpdate = true; balls.instanceColor.needsUpdate = true;
  };
  sim.updateLive = function () {
    for (var i = 0; i < labels.length; i++) { var L = labels[i]; if (!L.live) continue; var t = L.live(sim); if (t !== L.liveText) { L.liveText = t; L.liveEl.textContent = t; L.w = 0; } }
  };
  sim.count = function () { return parts.length; };
  sim.dispose = function () {
    scene.remove(group);
    group.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    clear($('labels'));
  };
  scene.add(group);
  return sim;
}

/* ---------- ラベルの配置（重なるものは優先度の低い方を隠す） ---------- */
var pv, order = null;
function hit(a, b) { return a[0] < b[2] + 3 && a[2] > b[0] - 3 && a[1] < b[3] + 3 && a[3] > b[1] - 3; }
function placeLabels(sim) {
  var w = stage.clientWidth, h = stage.clientHeight, i, L, placed = [];
  if (!order) order = sim.labels.slice().sort(function (a, b) { return a.pri - b.pri; });
  for (i = 0; i < order.length; i++) {
    L = order[i]; pv.copy(L.pos).project(camera);
    if (pv.z > 1 || pv.z < -1) { L.el.style.visibility = 'hidden'; continue; }
    if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
    var x = (pv.x * 0.5 + 0.5) * w, y = (-pv.y * 0.5 + 0.5) * h;
    var keep = (L.el === hlOwner || L.el === hoverOwner);
    /* まず目印の上に置き、ほかのラベルと重なるなら下を試す。どちらも重なるなら隠す */
    var cand = [[x - L.w / 2, y - 7 - L.h, x + L.w / 2, y - 7], [x - L.w / 2, y + 7, x + L.w / 2, y + 7 + L.h]], pick = -1;
    for (var c = 0; c < 2 && pick < 0; c++) {
      var box = cand[c], ok = !(box[2] < 0 || box[0] > w || box[3] < 0 || box[1] > h);
      if (ok && !keep) for (var j = 0; j < placed.length; j++) if (hit(box, placed[j])) { ok = false; break; }
      if (ok) pick = c;
    }
    if (pick < 0) { L.el.style.visibility = 'hidden'; continue; }
    placed.push(cand[pick]);
    L.el.style.visibility = 'visible';
    if (L.below !== (pick === 1)) { L.below = (pick === 1); L.el.classList.toggle('below', L.below); }
    L.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) ' + (pick === 1 ? 'translate(-50%,0) translateY(7px)' : 'translate(-50%,-100%) translateY(-7px)');
  }
}

/* ---------- 視点のプリセット ---------- */
var sim = null, curDS = null, activeView = 'naname', tween = null, reduced = false, viewBtns = [];
/* half は画面の横に収めたい幅の半分、vhalf は縦に収めたい高さの半分。模型の外形から決める */
function viewSpec(name, tall) {
  var b = sim.bb, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2;
  var hx = (b.x1 - b.x0) / 2, hy = (b.y1 - b.y0) / 2, hz = (b.z1 - b.z0) / 2;
  var t = V(cx, cy - hy * 0.18, cz), c = curDS.closeup;
  if (name === 'yoko') return { t: V(cx, cy, cz), dir: V(0, 0.03, 1), half: hx * 1.2 + 1, vhalf: hy + 2 };
  /* 真上：横長の画面では流れを左から右へ。縦長の画面では入口を上にして、流れを上から下へ */
  if (name === 'ue') return tall ? { t: V(cx, cy, cz), dir: V(0.002, 1, 0), half: hz * 1.15 + 3, vhalf: hx * 1.24 + 4 }
                                 : { t: V(cx, cy, cz), dir: V(0, 1, 0.002), half: hx * 1.3 + 1, vhalf: hz * 1.3 + 3 };
  if (name === 'iriguchi') return { t: t, dir: V(-1, 0.6, 0.25), half: hz * 1.4 + 4, vhalf: hy + 5 };
  if (name === 'close') return { t: V(c.t[0], c.t[1], c.t[2]), dir: V(c.dir[0], c.dir[1], c.dir[2]), dist: c.dist };
  return tall ? { t: t, dir: V(-1, 0.5, 0.3), half: hz * 1.4 + 5, vhalf: hy + 4 } : { t: t, dir: V(0.02, 0.36, 1), half: hx * 1.2 + 2, vhalf: hy + 4 };
}
function viewPose(name) {
  var aspect = camera.aspect, v = viewSpec(name, aspect < 1), tan = Math.tan(camera.fov * Math.PI / 360);
  var dist = v.dist || Math.max(v.half / (tan * aspect), v.vhalf / tan);
  dist = Math.max(controls.minDistance, Math.min(controls.maxDistance - 10, dist));
  return { t: v.t, dir: v.dir.normalize(), dist: dist };
}
function markView(name) { activeView = name; viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === name ? 'true' : 'false'); }); }
function setPose(t, dir, dist) { controls.target.copy(t); camera.position.copy(t).addScaledVector(dir, dist); camera.lookAt(t); }
function goView(name, instant) {
  var p = viewPose(name); markView(name);
  if (instant || reduced) { tween = null; setPose(p.t, p.dir, p.dist); controls.update(); return; }
  var off = camera.position.clone().sub(controls.target);
  tween = { t0: performance.now(), dur: 900, tA: controls.target.clone(), dA: off.clone().normalize(), rA: off.length(), tB: p.t, dB: p.dir, rB: p.dist };
}
var twT, twD;
function runTween(now) {
  var k = Math.min(1, (now - tween.t0) / tween.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  twT.lerpVectors(tween.tA, tween.tB, e); twD.lerpVectors(tween.dA, tween.dB, e);
  if (twD.lengthSq() < 1e-6) twD.copy(tween.dB); twD.normalize();
  setPose(twT, twD, tween.rA + (tween.rB - tween.rA) * e);
  if (k >= 1) tween = null;
}
function resize() {
  var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}

/* ---------- テーマの切り替えと起動 ---------- */
function currentId() { var h = (location.hash || '').replace('#', ''); return DATASETS[h] ? h : ORDER[0]; }
function show(id) {
  var ds = DATASETS[id]; if (curDS === ds) return;
  if (sim) { sim.dispose(); sim = null; }
  resetHL(); curDS = ds; order = null;
  renderChrome(ds);
  if (!glOK) return;
  sim = buildSim(ds);
  resize(); goView('naname', true);
}
var playing = true, speed = 1, lastClock = '';
function start() {
  reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  playing = !reduced;
  glOK = initGL();
  if (!glOK) $('nogl').style.display = 'flex';
  else { pv = new THREE.Vector3(); twT = new THREE.Vector3(); twD = new THREE.Vector3(); }
  show(currentId());
  window.addEventListener('hashchange', function () { show(currentId()); });
  if (!glOK) return;

  viewBtns = Array.prototype.slice.call(document.querySelectorAll('#viewSeg button'));
  viewBtns.forEach(function (b) { b.addEventListener('click', function () { goView(b.getAttribute('data-view')); }); });
  controls.addEventListener('start', function () { tween = null; markView(null); });
  window.addEventListener('resize', function () { resize(); if (activeView) goView(activeView, true); });

  var playBtn = $('play');
  function syncPlay() { playBtn.textContent = playing ? '一時停止' : '再生'; playBtn.setAttribute('aria-pressed', playing ? 'false' : 'true'); }
  playBtn.addEventListener('click', function () { playing = !playing; syncPlay(); }); syncPlay();
  var sp = Array.prototype.slice.call(document.querySelectorAll('#speedSeg button'));
  sp.forEach(function (b) { b.addEventListener('click', function () { speed = +b.getAttribute('data-speed'); sp.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); }); });

  var last = performance.now(), frameNo = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (playing) { var sub = speed; while (sub-- > 0) sim.advance(dt); }
    sim.draw(); if (tween) runTween(now); else controls.update();
    renderer.render(scene, camera);
    if (frameNo++ % 20 === 0) sim.updateLive();
    placeLabels(sim);
    var t = '1年＝' + sim.YEAR + '秒・経過 ' + (sim.simT / sim.YEAR).toFixed(1) + '年';
    if (t !== lastClock) { $('clock').textContent = t; lastClock = t; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
})();
