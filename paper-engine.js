/*
 * 紙の水路エンジン（paper.html 用）
 * structure-and-representation/3d-sankey-diagram の engine.js をもとに、描画だけを papercraft スキル
 * （xikhar/papercraft, MIT）の部品で置き換えたもの。データセット（datasets/*.js）とシミュレーションの仕組みは元のまま。
 *   管 → 紙の樋（U字に折った紙。底は淡い水色の刷り）／水槽 → 窓を切り抜いた紙の箱／粒 → 色紙の円盤
 *   足もと → 紙のページ。各部品はページから順に起き上がる（FlapSpring）。
 *   「映像で見る」は glideSchedule と polarCameraPos で書いたカメラ台本。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { paperTextures, paperMaterial, makeCard, paperLights, enableSoftShadows, PaperPost, PAPER_LIGHT, fitShadow, FlapSpring } from './lib/papercraft/paperkit-3d.js';
import { glideSchedule, polarCameraPos, checkContinuity } from './lib/papercraft/paper-motion.js';
import { PaperSound } from './lib/papercraft/paper-sound.js';

const Suiro = window.Suiro, DATASETS = Suiro.DATASETS, ORDER = Suiro.ORDER;

/* 紙の色 */
const PAGE = '#ece4d4', CARD = '#f7f2e8', BED = '#d7e4e3', KRAFT = '#c7ab84', BOXC = '#efe5d3', GATE = '#3d3a44', EDGE = '#8a7356';
const DIMC = '#d6ccba';

function $(id) { return document.getElementById(id); }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

/* ---------- 強調表示（ラベルと凡例で共通） ---------- */
let hlTags = null, hlOwner = null, hoverOwner = null, hlItems = [];
function applyHL() {
  const o = hoverOwner || hlOwner;
  hlTags = o ? o._tags : null;
  hlItems.forEach((e) => { e.classList.toggle('on', e === hlOwner); e.setAttribute('aria-pressed', e === hlOwner ? 'true' : 'false'); });
}
function wireHL(e, tags) {
  e._tags = tags; hlItems.push(e);
  e.setAttribute('aria-pressed', 'false');
  e.addEventListener('mouseenter', () => { hoverOwner = e; applyHL(); });
  e.addEventListener('mouseleave', () => { hoverOwner = null; applyHL(); });
  e.addEventListener('focus', () => { hoverOwner = e; applyHL(); });
  e.addEventListener('blur', () => { hoverOwner = null; applyHL(); });
  e.addEventListener('click', () => { hlOwner = (hlOwner === e) ? null : e; applyHL(); });
}
function resetHL() { hlTags = null; hlOwner = null; hoverOwner = null; hlItems = []; }

/* ---------- ページの文字まわり ---------- */
function particlesText(ds, v) { const n = v / ds.unit; return n >= 10 ? Suiro.fmt(n) : n.toFixed(1); }
function renderChrome(ds) {
  document.title = ds.title.replace('水路', '紙の水路') + '｜3Dサンキーの水路（紙の版）';
  $('dsTitle').textContent = ds.title.replace('水路', '紙の水路');
  $('dsLead').textContent = ds.lead;
  $('gl').setAttribute('aria-label', ds.aria.replace('3Dの模型', '紙の3D模型'));
  $('legendTitle').textContent = ds.legendTitle.replace('粒の色', '紙の円盤の色');
  $('tableTitle').textContent = ds.tableTitle;
  $('valueHead').textContent = ds.valueHead;
  $('closeBtn').textContent = ds.closeup.label;
  $('labels').classList.toggle('compact', !!ds.compactLabels);
  const th = $('themes'); clear(th);
  ORDER.forEach((id) => {
    const li = el('li'), a = el('a', null, DATASETS[id].tab);
    a.href = '#' + id; if (id === ds.id) a.setAttribute('aria-current', 'page');
    li.appendChild(a); th.appendChild(li);
  });
  const lg = $('legend'); clear(lg);
  ds.legend.forEach((it) => {
    const li = el('li'), b = el('button'); b.type = 'button';
    const i = el('i'); i.style.background = ds.colors[it.col];
    const t = el('span', 't', it.title); if (it.sub) t.appendChild(el('small', null, it.sub));
    b.appendChild(i); b.appendChild(t); b.appendChild(el('span', 'n', ds.fmtValue(it.value)));
    li.appendChild(b); lg.appendChild(li); wireHL(b, it.tags);
  });
  const rd = $('read'); clear(rd); ds.read.forEach((t) => rd.appendChild(el('li', null, t.replace(/粒/g, '枚'))));
  const nt = $('notes'); clear(nt); ds.notes.forEach((t) => nt.appendChild(el('li', null, t)));
  const sr = $('src'); clear(sr);
  ds.sources.forEach((s) => {
    const li = el('li'), a = el('a', null, s.title); a.href = s.url; li.appendChild(a);
    if (s.by) li.appendChild(document.createTextNode('（' + s.by + '）')); sr.appendChild(li);
  });
  const tb = $('tbody'); clear(tb);
  ds.table.forEach((r) => {
    const tr = el('tr', r[0] === 'g' ? 'grp' : null);
    tr.appendChild(el('td', null, r[1]));
    tr.appendChild(el('td', 'num', r[2] == null ? '' : ds.fmtTable(r[2])));
    tr.appendChild(el('td', 'num', r[2] == null || r[3] === false ? '' : particlesText(ds, r[2])));
    tb.appendChild(tr);
  });
}

/* ---------- 3Dの共通部品 ---------- */
let renderer, scene, camera, controls, stage, canvas, post, lights, paper, pagePaper, glOK = false;
const mats = {};
const UP = new THREE.Vector3(0, 1, 0);
function V(x, y, z) { return new THREE.Vector3(x, y, z); }
const SHADOW_EXT = 42;
let look = 'photo';           // 'photo'：papercraft のレンズ（ぼかし・色補正）／'plate'：そのまま描く
const sfx = new PaperSound({ spacing: 0.12, spacingJitter: 0.1, maxVoices: 6, volume: 0.8 });
let soundOn = true;

function initGL() {
  stage = $('stage'); canvas = $('gl');
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
  if (!renderer.getContext()) return false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;      // enableSoftShadows が BASIC の経路を PCSS に置き換える
  scene = new THREE.Scene();
  scene.background = new THREE.Color(PAGE);
  camera = new THREE.PerspectiveCamera(30, 1.6, 1, 1200); // papercraft の長めのレンズ（24〜32度）
  paper = paperTextures(renderer, { color: '#f6efe2', seed: 7, unitsPerTile: 5 });
  pagePaper = paperTextures(renderer, { color: PAGE, seed: 3, unitsPerTile: 9, mottle: 0.07 });
  lights = paperLights(scene, { key: '#fff3e4', keyIntensity: 3.0, fill: '#eef0f4', fillIntensity: 1.0, sky: '#fbf6ee', ground: '#c9bba3', skyIntensity: 0.5, shadowExtent: SHADOW_EXT, distance: 90, mapSize: 2048 });
  PAPER_LIGHT.leak.value.set('#a99c93'); PAPER_LIGHT.transTint.value.set('#ffe2c4');
  enableSoftShadows(lights.key, { softness: 0.22, maxPenumbra: 1.0 });
  const pm = (color, o = {}) => paperMaterial({ color, map: paper.map, normalMap: paper.normalMap, normalScale: 0.35, side: THREE.DoubleSide, ...o });
  mats.card = pm(CARD); mats.edge = pm(EDGE); mats.bed = pm(BED); mats.kraft = pm(KRAFT); mats.plate = pm(BED);
  mats.disc = paperMaterial({ color: '#ffffff', map: paper.map, normalMap: paper.normalMap, normalScale: 0.25 });
  mats.page = paperMaterial({ color: '#ffffff', map: pagePaper.map, normalMap: pagePaper.normalMap, normalScale: 0.5 });
  post = new PaperPost(renderer, scene, camera, {
    maxBlur: 10, focusBand: 0.36, ramp: 0.42, haze: '#ece6dc', hazeStart: 45, hazeEnd: 140, hazeAmount: 0.15,
    exposure: 0.98, tint: [1.0, 0.995, 0.985], saturation: 1.0, contrast: 1.06, greenDesat: 0, shadowTint: '#3a3036', shadowLift: 0.02,
    aoTint: '#5a4a48', ao: 0.9, aoRadius: 1.2, vignette: 0.035, vignetteColor: '#3a3028', grain: 0.01, falloff: 0.06, falloffTint: 0.02, edgeLineColor: '#b3a28e',
  });
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 10; controls.maxDistance = 360;
  return true;
}

/* ---------- データセット1つぶんの紙の模型 ---------- */
function buildSim(ds) {
  const UNIT = ds.unit, YEAR = ds.year || 60, SPEED = ds.speed || 2.2, PR = ds.pr || 0.1, GRAV = 7.5;
  const POOL_Y = ds.poolY == null ? -2 : ds.poolY, MAXP = ds.maxParticles || 7000;
  const KR = (ds.rMain || 1.5) / Math.sqrt(ds.total / UNIT), RMIN = ds.rMin || 0.135;
  const DR = PR * 1.15, DT = 0.035;                         // 円盤の半径と厚み
  const FLOOR_K = 0.45, WALL_K = 0.3;                       // 樋の底（中心線から下へ r×0.45）と壁の上端（上へ r×0.3）
  function rOf(v) { return Math.max(RMIN, KR * Math.sqrt(v / UNIT)); }

  const group = new THREE.Group();
  const PIPES = {}, BOXES = {}, FATES = {}, W = {}, RELEASES = [], labels = [], parts = [];
  const pieces = [];                                        // 起き上がる部品（作った順）
  const bb = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
  function grow(x, y, z) { if (x < bb.x0) bb.x0 = x; if (x > bb.x1) bb.x1 = x; if (y < bb.y0) bb.y0 = y; if (y > bb.y1) bb.y1 = y; if (z < bb.z0) bb.z0 = z; if (z > bb.z1) bb.z1 = z; }
  function piece(name, size) { const g = new THREE.Group(); g.name = name; group.add(g); const pc = { g, size, spring: new FlapSpring({ p: 1, size }), name }; pieces.push(pc); return pc; }

  /* 管：曲線を弧長で等間隔に取り直し、位置と断面の軸（N：横, B：上）を表にしておく */
  function Pipe(name, pts, value, opt) {
    opt = opt || {};
    this.name = name; this.value = value;
    this.r = opt.r || rOf(value);
    const curve = opt.curve || new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const t0 = opt.t0 == null ? 0 : opt.t0, t1 = opt.t1 == null ? 1 : opt.t1;
    const M = 400, raw = [], cum = [0];
    for (let i = 0; i <= M; i++) raw.push(curve.getPoint(t0 + (t1 - t0) * i / M));
    for (let i = 1; i <= M; i++) cum.push(cum[i - 1] + raw[i].distanceTo(raw[i - 1]));
    this.len = cum[M];
    const Kn = this.K = Math.max(12, Math.round(this.len * 5));
    this.P = new Float32Array((Kn + 1) * 3); this.N = new Float32Array((Kn + 1) * 3);
    this.B = new Float32Array((Kn + 1) * 3); this.T = new Float32Array((Kn + 1) * 3);
    let j = 0; const p2 = [];
    for (let i = 0; i <= Kn; i++) {
      const d = this.len * i / Kn;
      while (j < M - 1 && cum[j + 1] < d) j++;
      const u = (d - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
      p2.push(raw[j].clone().lerp(raw[j + 1], u));
    }
    for (let i = 0; i <= Kn; i++) {
      const a = p2[Math.max(0, i - 1)], b = p2[Math.min(Kn, i + 1)];
      const T = b.clone().sub(a).normalize();
      const N = new THREE.Vector3().crossVectors(UP, T);
      if (N.lengthSq() < 1e-4) N.set(0, 0, -1);
      N.normalize();
      const Bv = new THREE.Vector3().crossVectors(T, N).normalize();
      this.P.set([p2[i].x, p2[i].y, p2[i].z], i * 3);
      this.N.set([N.x, N.y, N.z], i * 3); this.B.set([Bv.x, Bv.y, Bv.z], i * 3); this.T.set([T.x, T.y, T.z], i * 3);
      grow(p2[i].x, p2[i].y, p2[i].z);
    }
    this.start = p2[0].clone(); this.end = p2[Kn].clone();
    this.blend = Math.min(3.5, this.len * 0.5);
    this.strip = {}; this.groupMid = [0];
    if (opt.groups) this.setGroups(opt.groups);
    PIPES[name] = this;
    this.piece = piece('pipe:' + name, Math.min(0.7, 0.2 + this.r * 0.35));
  }
  /* 平らな樋なので、帯の幅は量にそのまま比例させる（元の円管は面積の割合で分けていた） */
  Pipe.prototype.setGroups = function (groups) {
    let tot = 0; const self = this;
    groups.forEach((g) => g.forEach((k) => { if (W[k] == null) throw new Error('重みがありません: ' + k); tot += W[k]; }));
    let acc = 0; this.groupMid = [];
    groups.forEach((g) => {
      let w = 0; g.forEach((k) => { w += W[k]; });
      const x0 = -1 + 2 * acc / tot; acc += w; const x1 = -1 + 2 * acc / tot;
      g.forEach((k) => { self.strip[k] = [x0, x1]; });
      self.groupMid.push((x0 + x1) / 2);
    });
  };
  Pipe.prototype.vec = function (arr, i) { return V(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]); };
  Pipe.prototype.branchStart = function (gi) { return this.end.clone().addScaledVector(this.vec(this.N, this.K), this.groupMid[gi] * this.r * 0.9); };
  Pipe.prototype.sNear = function (pt) {
    let best = 0, bd = 1e9;
    for (let i = 0; i <= this.K; i++) { const d = this.vec(this.P, i).distanceToSquared(pt); if (d < bd) { bd = d; best = i; } }
    return this.len * best / this.K;
  };
  Pipe.prototype.mid = function (f, dy) { const i = Math.round(this.K * f); return this.vec(this.P, i).add(V(0, this.r + (dy == null ? 0.7 : dy), 0)); };

  /* 樋：U字の断面（外側→底の裏→外側→壁の上端→内側→底→内側→壁の上端）を管に沿って掃引する。辺ごとに頂点を分けて折り目を立てる */
  function gutterMesh(p) {
    const r = p.r, t = Math.min(0.06, 0.025 + r * 0.02), fl = -FLOOR_K * r, top = WALL_K * r;
    const prof = [[-r, top], [-r, fl - t], [r, fl - t], [r, top], [r - t, top], [r - t, fl], [-r + t, fl], [-r + t, top]];
    const matOf = [0, 0, 0, 1, 0, 2, 0, 1];                // 0：紙、1：切り口、2：底の刷り
    const Kn = p.K, pos = [], uv = [], idx = [], groups = [];
    let vOff = 0, plen = 0;
    for (let e = 0; e < prof.length; e++) {
      const a = prof[e], b = prof[(e + 1) % prof.length], seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const start = idx.length;
      for (let i = 0; i <= Kn; i++) {
        const s = p.len * i / Kn;
        for (const [c, vv] of [[a, plen], [b, plen + seg]]) {
          pos.push(p.P[i * 3] + p.N[i * 3] * c[0] + p.B[i * 3] * c[1], p.P[i * 3 + 1] + p.N[i * 3 + 1] * c[0] + p.B[i * 3 + 1] * c[1], p.P[i * 3 + 2] + p.N[i * 3 + 2] * c[0] + p.B[i * 3 + 2] * c[1]);
          uv.push(s, vv);
        }
      }
      for (let i = 0; i < Kn; i++) { const q = vOff + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      groups.push([start, idx.length - start, matOf[e]]);
      vOff += (Kn + 1) * 2; plen += seg;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    groups.forEach(([s, c, m]) => g.addGroup(s, c, m));
    const m = new THREE.Mesh(g, [mats.card, mats.edge, mats.bed]);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  /* 樋を支える紙の柱（四角く折った紙の筒）。ページまで下ろす */
  function postsFor(p) {
    const pts = [], step = 5.2, fl = -FLOOR_K * p.r - 0.06;
    for (let s = Math.min(1.2, p.len * 0.3); s < p.len - 0.4; s += step) {
      const i = Math.round(s / p.len * p.K), y = p.P[i * 3 + 1] + fl;
      if (y - POOL_Y > 0.9) pts.push([p.P[i * 3], y, p.P[i * 3 + 2]]);
    }
    return pts;
  }
  function addPosts(pc, pts, w) {
    if (!pts.length) return;
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(geo, mats.kraft, pts.length), o = new THREE.Object3D();
    pts.forEach(([x, y, z], k) => { o.position.set(x, POOL_Y, z); o.scale.set(w, y - POOL_Y, w); o.rotation.y = (k * 0.7) % 1.2; o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
    im.castShadow = im.receiveShadow = true; pc.g.add(im);
  }
  function ringAt() { /* 紙の樋では出口の輪は描かない */ }
  function parseEnd(end) { const a = (end || 'fall').split(':'); return { kind: a[0], box: a[1] ? BOXES[a[1]] : null }; }
  function frameAt(p, s) {
    const i = Math.round(Math.max(0, Math.min(p.len, s)) / p.len * p.K);
    const m = new THREE.Matrix4().makeBasis(p.vec(p.N, i), p.vec(p.B, i), p.vec(p.T, i));
    const g = new THREE.Group(); g.quaternion.setFromRotationMatrix(m); g.position.copy(p.vec(p.P, i)); return g;
  }

  /* ---- データセットから呼ぶAPI（元の engine.js と同じ） ---- */
  const api = {
    V, W, rOf, pipes: PIPES, boxes: BOXES,
    weights(o) { Object.keys(o).forEach((k) => { W[k] = o[k]; }); },
    /* 水槽 → 窓を切り抜いた紙の箱。脚は四角い紙の柱 */
    box(id, b, opt) {
      opt = opt || {}; b.id = id; b.list = []; b.entered = 0; b.released = 0; b.opt = opt; BOXES[id] = b;
      const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      const pc = piece('box:' + id, 0.7);
      const wall = (len, seed) => {
        const m = Math.min(0.9, len * 0.2), mb = Math.min(0.9, h * 0.24);
        return makeCard([[-len / 2, 0], [len / 2, 0], [len / 2, h], [-len / 2, h]], {
          paper, seed, thickness: 0.07, edgeWidth: 0.05, pxPerUnit: 40,
          holes: [[[-len / 2 + m, mb], [len / 2 - m, mb], [len / 2 - m, h - m * 0.8], [-len / 2 + m, h - m * 0.8]]],
          paint: (P) => { P.fill(BOXC); P.draw((g) => { g.strokeStyle = 'rgba(120,96,64,.25)'; g.lineWidth = 0.05; g.strokeRect(-len / 2 + m * 0.5, mb * 0.5, len - m, h - mb * 0.5 - m * 0.4); }); },
        });
      };
      const add = (mesh, x, y, z, ry) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; pc.g.add(mesh); };
      add(wall(w, 11), cx, b.y0, b.z1, 0);
      add(wall(w, 12), cx, b.y0, b.z0, Math.PI);
      add(wall(d, 13), b.x0, b.y0, cz, -Math.PI / 2);
      add(wall(d, 14), b.x1, b.y0, cz, Math.PI / 2);
      const floor = makeCard([[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]], { paper, seed: 15, thickness: 0.07, edgeWidth: 0.04, pxPerUnit: 24, folds: [], paint: (P) => P.fill(BED) });
      floor.rotation.x = -Math.PI / 2; floor.position.set(cx, b.y0, b.z1); pc.g.add(floor);
      if (opt.legs !== false && b.y0 - POOL_Y > 0.6) addPosts(pc, [[b.x0 + 0.25, b.y0, b.z0 + 0.25], [b.x1 - 0.25, b.y0, b.z0 + 0.25], [b.x0 + 0.25, b.y0, b.z1 - 0.25], [b.x1 - 0.25, b.y0, b.z1 - 0.25]], 0.22);
      grow(b.x0, b.y0, b.z0); grow(b.x1, b.y1, b.z1);
      return b;
    },
    pipe(name, pts, value, opt) { return new Pipe(name, pts, value, opt); },
    curve(pts) { return new THREE.CatmullRomCurve3(pts, false, 'centripetal'); },
    fate(key, f) { f.key = f.key || key; f.tag = f.tag || key; FATES[key] = f; if (W[key] == null) W[key] = f.n; },
    release(boxId, r) { r.box = BOXES[boxId]; r.acc = Math.random(); r.variants.forEach((v) => { v.acc = Math.random(); }); RELEASES.push(r); },
    rings(names) { names.forEach((k) => ringAt(PIPES[k])); },
    /* 継ぎ目 → 樋をまたぐ濃い色の紙の門 */
    gate(name, s) {
      const p = PIPES[name], f = frameAt(p, s == null ? p.len : s), r = p.r;
      const base = -FLOOR_K * r - 0.12, Wd = 2 * r + 0.5, Ht = (WALL_K + FLOOR_K) * r + 0.75, inner = r + 0.06;
      const card = makeCard([[-Wd / 2, 0], [Wd / 2, 0], [Wd / 2, Ht], [-Wd / 2, Ht]], {
        paper, seed: 21, thickness: 0.07, edgeWidth: 0.04, pxPerUnit: 48, folds: [],
        holes: [[[-inner, 0.1], [inner, 0.1], [inner, Ht - 0.28], [-inner, Ht - 0.28]]], paint: (P) => P.fill(GATE),
      });
      card.position.y = base; f.add(card); p.piece.g.add(f);
    },
    /* 合流点 → 底と同じ刷りの丸い紙の台 */
    chamber(pt, r) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.05, 40), [mats.edge, mats.plate, mats.plate]);
      m.position.set(pt.x, pt.y - FLOOR_K * r / 1.2 - 0.03, pt.z); m.castShadow = m.receiveShadow = true;
      let near = null, nd = 1e9;                              // いちばん近い管の端と一緒に起き上がる
      Object.keys(PIPES).forEach((k) => { const q = PIPES[k], d = Math.min(q.end.distanceToSquared(pt), q.start.distanceToSquared(pt)); if (d < nd) { nd = d; near = q; } });
      (near ? near.piece.g : group).add(m);
    },
    above(p, dy) { return p.end.clone().add(V(0, p.r + (dy || 0.7), 0)); },
    label(o) {
      const b = el('button', 'lab'); b.type = 'button';
      const n = el('span', 'lab-n');
      if (o.col) { const dot = el('i'); dot.style.background = ds.colors[o.col]; n.appendChild(dot); }
      n.appendChild(document.createTextNode(o.name)); b.appendChild(n);
      let liveEl = null;
      if (o.value != null) {
        const v = el('span', 'lab-v', o.value); v.appendChild(el('small', null, o.unit || ''));
        if (o.live) { liveEl = el('span', 'live'); v.appendChild(liveEl); }
        b.appendChild(v);
      }
      if (o.detail) b.appendChild(el('span', 'lab-d', o.detail));
      $('labels').appendChild(b); wireHL(b, o.tags || null);
      labels.push({ el: b, pos: o.pos, pri: o.pri == null ? 5 : o.pri, w: 0, h: 0, below: false, live: o.live || null, liveEl, liveText: '' });
    },
  };
  ds.build(api);

  /* 樋と柱 */
  Object.keys(PIPES).forEach((k) => { const p = PIPES[k]; p.piece.g.add(gutterMesh(p)); addPosts(p.piece, postsFor(p), Math.min(0.24, 0.13 + p.r * 0.06)); });
  Object.keys(FATES).forEach((k) => {
    const f = FATES[k]; f.endP = parseEnd(f.end);
    if (f.gate) { f.gate.pipeObj = PIPES[f.gate.pipe]; if (f.gate.s == null) f.gate.s = f.gate.pipeObj.sNear(f.gate.at); }
  });
  RELEASES.forEach((r) => r.variants.forEach((v) => { v.endP = parseEnd(v.end); if (v.gate) { v.gate.pipeObj = PIPES[v.gate.pipe]; if (v.gate.s == null) v.gate.s = v.gate.pipeObj.sNear(v.gate.at); } }));
  /* 紙のページ：模型の外までずっと続く */
  (function () {
    const cx = (bb.x0 + bb.x1) / 2, cz = (bb.z0 + bb.z1) / 2, w = (bb.x1 - bb.x0) + 260, d = (bb.z1 - bb.z0) + 220;
    const page = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.page);
    page.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? d : w); });
    page.rotation.x = -Math.PI / 2; page.position.set(cx, POOL_Y - 0.02, cz); page.receiveShadow = true; group.add(page);
    grow(bb.x0, POOL_Y, bb.z0);
  })();

  /* ---- 粒 → 色紙の円盤 ---- */
  const discGeo = new THREE.CylinderGeometry(DR, DR, DT, 18);
  const discs = new THREE.InstancedMesh(discGeo, mats.disc, MAXP);
  discs.instanceMatrix.setUsage(THREE.DynamicDrawUsage); discs.setColorAt(0, new THREE.Color(1, 1, 1)); discs.frustumCulled = false;
  discs.castShadow = true; discs.receiveShadow = true; group.add(discs);
  const RGB = {}; Object.keys(ds.colors).forEach((k) => { RGB[k] = new THREE.Color(ds.colors[k]); });
  const DIM = new THREE.Color(DIMC);

  function enterPipe(p, pipe, key, cx, cy, cz) {
    p.pipe = pipe; p.s = 0;
    if (p.keys && p.keys[pipe.name]) key = p.keys[pipe.name];
    if (p.recolor && p.recolor[pipe.name]) p.col = p.recolor[pipe.name];
    const st = pipe.strip[key] || [-1, 1], rr = Math.max(0.005, pipe.r - DR - 0.03);
    p.ox = (st[0] + Math.random() * (st[1] - st[0])) * rr;
    p.oy = -FLOOR_K * pipe.r + DT / 2 + 0.004 + Math.random() * 0.03;     // 樋の底に寝かせる（少し重なる）
    p.cx = cx; p.cy = cy; p.cz = cz;
  }
  function inBox(b, m) { return [b.x0 + m + Math.random() * (b.x1 - b.x0 - 2 * m), b.y0 + m + Math.random() * (b.water - b.y0 - 2 * m), b.z0 + m + Math.random() * (b.z1 - b.z0 - 2 * m)]; }
  function blank(col, tag) { return { mode: 'pipe', key: tag, tag, col, route: [], ri: 0, endP: { kind: 'fall', box: null }, gate: null, keys: null, recolor: null, tankTag: null, tankCol: null, scale: 1, fading: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ox: 0, oy: 0, cx: 0, cy: 0, cz: 0, s: 0, pipe: null, box: null, bx: 0, by: 1, bz: 0, rx: Math.random() * 6.28, rz: Math.random() * 6.28, wx: (Math.random() - 0.5) * 9, wz: (Math.random() - 0.5) * 9 }; }
  function spawn(fk) {
    if (parts.length >= MAXP) return;
    const f = FATES[fk], p = blank(f.col, f.tag);
    p.key = f.key; p.route = f.route; p.endP = f.endP; p.gate = f.gate || null; p.tankTag = f.tankTag || null; p.tankCol = f.tankCol || null; p.keys = f.keys || null; p.recolor = f.recolor || null;
    const first = PIPES[f.route[0]];
    if (f.from) { const q = inBox(BOXES[f.from], 0.35); enterPipe(p, first, f.key, q[0] - first.start.x, q[1] - first.start.y, q[2] - first.start.z); p.s = -Math.random() * 1.2; }
    else enterPipe(p, first, f.key, 0, 0, 0);
    parts.push(p);
  }
  function place(p) {
    const pipe = p.pipe, s = Math.max(0, p.s);
    const f = Math.min(s / pipe.len, 1) * pipe.K; let i = Math.floor(f); if (i >= pipe.K) i = pipe.K - 1;
    const u = f - i, a = i * 3, b = a + 3, P = pipe.P, N = pipe.N, B = pipe.B;
    let w = Math.min(1, s / pipe.blend); w = w * w * (3 - 2 * w);
    const ox = N[a] * p.ox + B[a] * p.oy, oy = N[a + 1] * p.ox + B[a + 1] * p.oy, oz = N[a + 2] * p.ox + B[a + 2] * p.oy;
    p.x = P[a] + (P[b] - P[a]) * u + p.cx + (ox - p.cx) * w;
    p.y = P[a + 1] + (P[b + 1] - P[a + 1]) * u + p.cy + (oy - p.cy) * w;
    p.z = P[a + 2] + (P[b + 2] - P[a + 2]) * u + p.cz + (oz - p.cz) * w;
    p.bx = B[a]; p.by = B[a + 1]; p.bz = B[a + 2];
    if (p.s < 0) { p.x = pipe.start.x + p.cx; p.y = pipe.start.y + p.cy; p.z = pipe.start.z + p.cz; }
  }
  function startFall(p, pipe) { const k = pipe.K * 3; p.mode = 'fall'; p.vx = pipe.T[k] * SPEED; p.vy = pipe.T[k + 1] * SPEED; p.vz = pipe.T[k + 2] * SPEED; }
  function overBox(p, b) { return p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1; }

  function release(r) {
    const b = r.box; if (!b.list.length) return;
    let v = r.variants[0];
    for (let k = 0; k < r.variants.length; k++) { r.variants[k].acc += r.variants[k].p; if (r.variants[k].acc > v.acc) v = r.variants[k]; }
    v.acc -= 1;
    const pipe = PIPES[v.route[0]]; let best = -1, bd = 1e9;
    for (let t = 0; t < 8; t++) {
      const i = Math.floor(Math.random() * b.list.length), q = b.list[i];
      const d = (q.x - pipe.start.x) ** 2 + (q.y - pipe.start.y) ** 2 + (q.z - pipe.start.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    const p = b.list[best]; b.list[best] = b.list[b.list.length - 1]; b.list.pop();
    p.mode = 'pipe'; p.ri = 0; p.route = v.route; p.endP = v.endP; p.key = v.key; p.tag = v.tag; p.box = null; p.gate = v.gate || null; p.tankTag = v.tankTag || null; p.tankCol = v.tankCol || null; p.keys = v.keys || null; p.recolor = v.recolor || null; b.released++;
    if (v.col) p.col = v.col;
    enterPipe(p, pipe, v.key, p.x - pipe.start.x, p.y - pipe.start.y, p.z - pipe.start.z);
  }

  function step(dt) {
    let p, pipe, b;
    for (let i = parts.length - 1; i >= 0; i--) {
      p = parts[i]; let dead = false;
      if (p.mode === 'pipe') {
        pipe = p.pipe; p.s += SPEED * dt;
        if (p.fading) { p.scale -= dt / 0.7; if (p.scale <= 0) dead = true; }
        if (p.gate && !p.fading && pipe === p.gate.pipeObj && p.s >= p.gate.s) p.fading = true;
        if (!dead && p.s >= pipe.len) {
          const over = p.s - pipe.len; p.s = pipe.len; place(p);
          if (p.ri < p.route.length - 1) {
            p.ri++; const nx = PIPES[p.route[p.ri]];
            enterPipe(p, nx, p.key, p.x - nx.start.x, p.y - nx.start.y, p.z - nx.start.z); p.s = over; place(p);
          } else if (p.endP.kind === 'fade') { p.fading = true; startFall(p, pipe); p.mode = 'drift'; }
          else startFall(p, pipe);
        } else if (!dead) place(p);
      } else if (p.mode === 'drift') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.scale -= dt / 0.7; if (p.scale <= 0) dead = true;
      } else if (p.mode === 'fall') {
        p.vy -= GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rx += p.wx * dt; p.rz += p.wz * dt;                 // 紙の円盤は回りながら落ちる
        b = p.endP.box;
        if (p.endP.kind === 'tank' && p.y < b.water - 0.15 && overBox(p, b)) {
          p.mode = 'tank'; p.box = b; if (p.tankTag) p.tag = p.tankTag; if (p.tankCol) p.col = p.tankCol; p.vx *= 0.3; p.vy *= 0.25; p.vz *= 0.3; b.list.push(p); b.entered++;
          if (b.opt.cap && b.list.length > b.opt.cap) { const old = b.list.shift(); old.mode = 'sink'; }
        } else if (p.endP.kind === 'absorb' && p.y < b.water - 0.2) p.mode = 'sink';
        else if (p.y < POOL_Y + DT / 2) { p.y = POOL_Y + DT / 2 + Math.random() * 0.01; p.mode = 'land'; p.life = 1.6; p.rx = 0; p.rz = 0; }
      } else if (p.mode === 'land') {                         // ページに落ちた円盤はしばらく寝てから消える
        p.life -= dt; if (p.life < 0.4) p.scale = Math.max(0, p.life / 0.4); if (p.life <= 0) dead = true;
      } else if (p.mode === 'sink') {
        p.scale -= dt / 0.35; if (p.scale <= 0) dead = true;
      } else if (p.mode === 'tank') {
        b = p.box; const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
        p.vx += ((Math.random() - 0.5) * 1.6 - (p.z - cz) * 0.05) * dt;
        p.vz += ((Math.random() - 0.5) * 1.6 + (p.x - cx) * 0.05) * dt;
        p.vy += (Math.random() - 0.5) * 1.2 * dt;
        const dmp = Math.pow(0.35, dt); p.vx *= dmp; p.vy *= dmp; p.vz *= dmp;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rx += p.wx * 0.08 * dt; p.rz += p.wz * 0.08 * dt;
        const m = DR + 0.08;
        if (p.x < b.x0 + m) { p.x = b.x0 + m; p.vx = Math.abs(p.vx); } if (p.x > b.x1 - m) { p.x = b.x1 - m; p.vx = -Math.abs(p.vx); }
        if (p.z < b.z0 + m) { p.z = b.z0 + m; p.vz = Math.abs(p.vz); } if (p.z > b.z1 - m) { p.z = b.z1 - m; p.vz = -Math.abs(p.vz); }
        if (p.y < b.y0 + m) { p.y = b.y0 + m; p.vy = Math.abs(p.vy); } if (p.y > b.water - m) { p.y = b.water - m; p.vy = -Math.abs(p.vy); }
      }
      if (dead) { parts[i] = parts[parts.length - 1]; parts.pop(); }
    }
  }

  const acc = {}; Object.keys(FATES).forEach((k) => { acc[k] = Math.random(); });
  const sim = { simT: 0, labels, bb, group, boxes: BOXES, pipes: PIPES, YEAR, UNIT, pieces, discs };
  function emit(dt) {
    for (const k in FATES) { acc[k] += FATES[k].n / UNIT / YEAR * dt; while (acc[k] >= 1) { acc[k] -= 1; spawn(k); } }
    for (let i = 0; i < RELEASES.length; i++) { const r = RELEASES[i]; r.acc += r.n / UNIT / YEAR * dt; while (r.acc >= 1) { r.acc -= 1; release(r); } }
  }
  sim.advance = (dt) => { emit(dt); step(dt); sim.simT += dt; };
  function fillBox(b) {
    const st = b.opt.stock; if (!st) return;
    for (let n = st.count - b.list.length; n > 0; n--) {
      const p = blank(st.col, st.tag), q = inBox(b, 0.2); p.mode = 'tank'; p.box = b; p.x = q[0]; p.y = q[1]; p.z = q[2];
      parts.push(p); b.list.push(p);
    }
  }
  Object.keys(BOXES).forEach((id) => fillBox(BOXES[id]));
  (function () {
    for (let i = 0; i < 800; i++) sim.advance(0.05);
    Object.keys(BOXES).forEach((id) => { const b = BOXES[id]; if (b.opt.stock && b.opt.stock.steady) fillBox(b); b.entered = 0; b.released = 0; });
    Object.keys(FATES).forEach((k) => { const f = FATES[k]; if (f.firstAt != null) acc[k] = 1 - f.n / UNIT / YEAR * f.firstAt; });
    sim.simT = 0;
  })();

  const o3 = new THREE.Object3D(), qB = new THREE.Quaternion(), vB = new THREE.Vector3(), eul = new THREE.Euler();
  sim.draw = () => {
    const n = Math.min(parts.length, MAXP);
    for (let i = 0; i < n; i++) {
      const p = parts[i], on = !hlTags || hlTags.indexOf(p.tag) >= 0, s = p.scale * (on ? 1 : 0.75);
      o3.position.set(p.x, p.y, p.z);
      if (p.mode === 'pipe') { vB.set(p.bx, p.by, p.bz); o3.quaternion.setFromUnitVectors(UP, vB); }
      else if (p.mode === 'land') o3.quaternion.identity();
      else { eul.set(p.rx, 0, p.rz); o3.quaternion.setFromEuler(eul); }
      o3.scale.set(s, s, s); o3.updateMatrix();
      discs.setMatrixAt(i, o3.matrix); discs.setColorAt(i, on ? RGB[p.col] : DIM);
    }
    discs.count = n; discs.instanceMatrix.needsUpdate = true; discs.instanceColor.needsUpdate = true;
  };
  sim.updateLive = () => {
    for (let i = 0; i < labels.length; i++) { const L = labels[i]; if (!L.live) continue; const t = L.live(sim); if (t !== L.liveText) { L.liveText = t; L.liveEl.textContent = t; L.w = 0; } }
  };
  /* 組み立て：ページに寝かせた部品を、作った順に起こす */
  let riseT = -1;
  sim.fold = () => { pieces.forEach((pc) => { pc.spring.reset(0); pc.pending = false; }); riseT = -1; sim.applyPieces(); };
  sim.rise = (gap = 0.14) => { pieces.forEach((pc, k) => { pc.spring.reset(0); pc.at = 0.15 + k * gap; pc.pending = true; }); riseT = 0; };
  sim.riseDone = () => riseT < 0 || pieces.every((pc) => !pc.pending && pc.spring.atRest !== false && (pc.spring.p ?? pc.spring.x) > 0.98);
  sim.updatePieces = (dt) => {
    if (riseT >= 0) {
      riseT += dt;
      pieces.forEach((pc) => {
        if (pc.pending && riseT >= pc.at) {
          pc.pending = false; pc.spring.set(1);
          if (soundOn) { const c = new THREE.Vector3(); new THREE.Box3().setFromObject(pc.g).getCenter(c); c.project(camera); sfx.flap({ size: pc.size, up: true, pan: c.x, key: pc.name }); }
        }
      });
      if (pieces.every((pc) => !pc.pending) && riseT > pieces[pieces.length - 1].at + 1.6) riseT = -1;
    }
    pieces.forEach((pc) => pc.spring.step(dt));
    sim.applyPieces();
  };
  sim.applyPieces = () => {
    pieces.forEach((pc) => { const p = Math.max(0.015, pc.spring.p ?? pc.spring.x); pc.g.scale.y = p; pc.g.position.y = POOL_Y * (1 - p); });
  };
  sim.count = () => parts.length;
  sim.dispose = () => { scene.remove(group); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); clear($('labels')); };
  scene.add(group);
  return sim;
}

/* ---------- ラベルの配置（重なるものは優先度の低い方を隠す） ---------- */
let order = null; const pv = new THREE.Vector3();
function hit(a, b) { return a[0] < b[2] + 3 && a[2] > b[0] - 3 && a[1] < b[3] + 3 && a[3] > b[1] - 3; }
function placeLabels(sim) {
  const w = stage.clientWidth, h = stage.clientHeight, placed = [];
  if (!order) order = sim.labels.slice().sort((a, b) => a.pri - b.pri);
  for (let i = 0; i < order.length; i++) {
    const L = order[i]; pv.copy(L.pos).project(camera);
    if (pv.z > 1 || pv.z < -1) { L.el.style.visibility = 'hidden'; continue; }
    if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
    const x = (pv.x * 0.5 + 0.5) * w, y = (-pv.y * 0.5 + 0.5) * h;
    const keep = (L.el === hlOwner || L.el === hoverOwner);
    const cand = [[x - L.w / 2, y - 7 - L.h, x + L.w / 2, y - 7], [x - L.w / 2, y + 7, x + L.w / 2, y + 7 + L.h]]; let pick = -1;
    for (let c = 0; c < 2 && pick < 0; c++) {
      const box = cand[c]; let ok = !(box[2] < 0 || box[0] > w || box[3] < 0 || box[1] > h);
      if (ok && !keep) for (let j = 0; j < placed.length; j++) if (hit(box, placed[j])) { ok = false; break; }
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
let sim = null, curDS = null, activeView = 'naname', tween = null, reduced = false, viewBtns = [];
function viewSpec(name, tall) {
  const b = sim.bb, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2;
  const hx = (b.x1 - b.x0) / 2, hy = (b.y1 - b.y0) / 2, hz = (b.z1 - b.z0) / 2;
  const t = V(cx, cy - hy * 0.18, cz), c = curDS.closeup;
  if (name === 'yoko') return { t: V(cx, cy, cz), dir: V(0, 0.03, 1), half: hx * 1.2 + 1, vhalf: hy + 2 };
  if (name === 'ue') return tall ? { t: V(cx, cy, cz), dir: V(0.002, 1, 0), half: hz * 1.15 + 3, vhalf: hx * 1.24 + 4 }
    : { t: V(cx, cy, cz), dir: V(0, 1, 0.002), half: hx * 1.3 + 1, vhalf: hz * 1.3 + 3 };
  if (name === 'iriguchi') return { t, dir: V(-1, 0.6, 0.25), half: hz * 1.4 + 4, vhalf: hy + 5 };
  if (name === 'close') return { t: V(c.t[0], c.t[1], c.t[2]), dir: V(c.dir[0], c.dir[1], c.dir[2]), dist: c.dist * 1.25 };
  /* 斜め：papercraft の構図に寄せて、上から45度ほどのぞき込む */
  return tall ? { t, dir: V(-1, 0.9, 0.35), half: hz * 1.4 + 5, vhalf: hy + 6 } : { t, dir: V(-0.18, 0.8, 1), half: hx * 1.12 + 2, vhalf: hz * 1.1 + 4 };
}
function viewPose(name) {
  const aspect = camera.aspect, v = viewSpec(name, aspect < 1), tan = Math.tan(camera.fov * Math.PI / 360);
  let dist = v.dist || Math.max(v.half / (tan * aspect), v.vhalf / tan);
  dist = Math.max(controls.minDistance, Math.min(controls.maxDistance - 10, dist));
  return { t: v.t, dir: v.dir.normalize(), dist };
}
function markView(name) { activeView = name; viewBtns.forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-view') === name ? 'true' : 'false')); }
function setPose(t, dir, dist) { controls.target.copy(t); camera.position.copy(t).addScaledVector(dir, dist); camera.lookAt(t); }
function goView(name, instant) {
  const p = viewPose(name); markView(name);
  if (instant || reduced) { tween = null; setPose(p.t, p.dir, p.dist); controls.update(); return; }
  const off = camera.position.clone().sub(controls.target);
  tween = { t0: performance.now(), dur: 900, tA: controls.target.clone(), dA: off.clone().normalize(), rA: off.length(), tB: p.t, dB: p.dir, rB: p.dist };
}
const twT = new THREE.Vector3(), twD = new THREE.Vector3();
function runTween(now) {
  const k = Math.min(1, (now - tween.t0) / tween.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  twT.lerpVectors(tween.tA, tween.tB, e); twD.lerpVectors(tween.dA, tween.dB, e);
  if (twD.lengthSq() < 1e-6) twD.copy(tween.dB); twD.normalize();
  setPose(twT, twD, tween.rA + (tween.rB - tween.rA) * e);
  if (k >= 1) tween = null;
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post.setSize(w, h);
}

/* ---------- 映像：カメラの台本（4ショット、24秒） ---------- */
const FILM = 24;
let film = null;
function makeFilm() {
  const b = sim.bb, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2, c = curDS.closeup;
  const wide = viewPose('naname'), top = viewPose('ue');
  const g1 = glideSchedule({ duration: 6, holdStart: 0.4, easeIn: 1.5, easeOut: 1.5, holdEnd: 0.2 });
  const g2 = glideSchedule({ duration: 7, holdStart: 0.3, easeIn: 1.8, easeOut: 1.8, holdEnd: 0.4 });
  const g3 = glideSchedule({ duration: 5, holdStart: 0.2, easeIn: 1.2, easeOut: 1.2, holdEnd: 0.2 });
  const g4 = glideSchedule({ duration: 6, holdStart: 0.3, easeIn: 2.0, easeOut: 2.0, holdEnd: 0.6 });
  const cAz = Math.atan2(c.dir[0], c.dir[2]), cPitch = Math.asin(c.dir[1] / Math.hypot(...c.dir)) * 180 / Math.PI;
  const shot3 = (u, t) => ({ target: [c.t[0], c.t[1], c.t[2]], azim: cAz - 0.35 + 0.6 * u, pitchDeg: cPitch + 6, dist: c.dist * 1.2, t });
  const ev = (t) => {
    if (t < 6) {        // 1：全体。ページから部品が起き上がる間、ゆっくり回り込む
      const u = g1(t); return { target: [cx, cy - 2, cz], azim: -0.42 + 0.3 * u, pitchDeg: 48 - 4 * u, dist: wide.dist * (1.08 - 0.06 * u), t, band: 0.4 };
    }
    if (t < 13) {       // 2：流れに沿って横へ移動する（トラック）
      const u = g2(t - 6); return { target: [b.x0 + 8 + (b.x1 - b.x0 - 16) * u, cy - 1 - 2 * u, cz + 1], azim: 0.3, pitchDeg: 34, dist: 30, t, band: 0.3 };
    }
    if (t < 18) return { ...shot3(g3(t - 13), t), band: 0.28 };   // 3：水槽に寄って回る
    const u = g4(t - 18), a = shot3(1, t);                        // 4：真上まで上がる（ブーム）
    const tp = top.t, tAz = Math.atan2(top.dir.x, top.dir.z), tPitch = 89;
    const lerp = (x, y) => x + (y - x) * u;
    return { target: [lerp(a.target[0], tp.x), lerp(a.target[1], tp.y), lerp(a.target[2], tp.z)], azim: lerp(a.azim, a.azim + Math.atan2(Math.sin(tAz - a.azim), Math.cos(tAz - a.azim))), pitchDeg: lerp(a.pitchDeg, tPitch), dist: lerp(a.dist, top.dist), t, band: 0.3 + 0.2 * u };
  };
  const cam = (t) => { const e = ev(t); return { pos: polarCameraPos({ target: e.target, azim: e.azim, pitchDeg: e.pitchDeg, dist: e.dist, time: t, drift: 0.12 }), azim: e.azim, pitchDeg: e.pitchDeg, dist: e.dist, target: e.target, band: e.band }; };
  const check = checkContinuity((t) => { const e = cam(t); return { pos: e.pos, azim: e.azim, pitchDeg: e.pitchDeg, dist: e.dist }; }, { duration: FILM, fps: 60, cuts: [6, 13], maxPosStep: 2.5, maxDistStep: 2.5 });
  if (!check.ok) console.warn('カメラの台本に意図しない飛びがあります', JSON.stringify(check.issues.slice(0, 4)), check.issues.length); else console.info('カメラの台本：カットは 6秒・13秒の2か所だけ');
  return { cam, t: 0 };
}
function startFilm() {
  if (!sim) return;
  tween = null; markView(null); controls.enabled = false;
  film = makeFilm(); sim.fold(); sim.rise(0.11); $('labels').classList.add('hide'); $('stage').classList.add('filming');
  $('filmBtn').textContent = '映像を止める';
  const cap = $('caption'); cap.textContent = curDS.title.replace('水路', '紙の水路'); cap.classList.add('on');
}
function endFilm(toTop) {
  if (!film) return;
  film = null; controls.enabled = true; $('labels').classList.remove('hide'); $('stage').classList.remove('filming');
  $('filmBtn').textContent = '映像で見る（24秒）'; $('caption').classList.remove('on');
  post.o.focusBand = 0.36; post.o.maxBlur = 10;
  if (toTop) { markView('ue'); const p = viewPose('ue'); controls.target.copy(p.t); } else goView('naname');
  sim.fold(); sim.pieces.forEach((pc) => pc.spring.reset(1)); sim.applyPieces();   // 止めたときは組み上がった状態に戻す
}
const CAPS = [[0, null], [6, '流れに沿って'], [13, null], [18, '真上から']];
function runFilm(dt) {
  film.t += dt; const t = Math.min(FILM, film.t), e = film.cam(t);
  camera.position.set(...e.pos); controls.target.set(...e.target); camera.lookAt(controls.target);
  post.o.focusBand = e.band; post.o.maxBlur = 12;
  const cap = $('caption');
  for (let i = CAPS.length - 1; i >= 0; i--) if (t >= CAPS[i][0]) { const txt = i === 2 ? curDS.closeup.label + 'に寄る' : (CAPS[i][1] || cap.textContent); if (cap.textContent !== txt) cap.textContent = txt; break; }
  if (film.t >= FILM) endFilm(true);
}

/* ---------- テーマの切り替えと起動 ---------- */
function currentId() { const h = (location.hash || '').replace('#', ''); return DATASETS[h] ? h : ORDER[0]; }
function show(id) {
  const ds = DATASETS[id]; if (curDS === ds) return;
  if (film) endFilm(false);
  if (sim) { sim.dispose(); sim = null; }
  resetHL(); curDS = ds; order = null;
  renderChrome(ds);
  if (!glOK) return;
  sim = buildSim(ds);
  const b = sim.bb; fitShadow(lights, V((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2));
  resize(); goView('naname', true);
  if (!reduced) { sim.fold(); sim.rise(); $('labels').classList.add('hide'); }
}
let playing = true, speed = 1, lastClock = '';
function setLook(l) {
  look = l;
  mats.page.map = l === 'plate' ? null : pagePaper.map; mats.page.color.set(l === 'plate' ? '#f4efe6' : '#ffffff'); mats.page.needsUpdate = true;
  document.querySelectorAll('#lookSeg button').forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-look') === l ? 'true' : 'false'));
}
export function start() {
  reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  playing = !reduced;
  glOK = initGL();
  if (!glOK) $('nogl').style.display = 'flex';
  show(currentId());
  window.addEventListener('hashchange', () => show(currentId()));
  if (!glOK) return;
  const unlock = () => { if (soundOn) sfx.unlock(); };
  document.addEventListener('pointerdown', unlock, { capture: true });
  viewBtns = Array.from(document.querySelectorAll('#viewSeg button'));
  viewBtns.forEach((b) => b.addEventListener('click', () => { if (film) endFilm(false); goView(b.getAttribute('data-view')); }));
  controls.addEventListener('start', () => { tween = null; markView(null); });
  window.addEventListener('resize', () => { resize(); if (activeView) goView(activeView, true); });
  const playBtn = $('play');
  const syncPlay = () => { playBtn.textContent = playing ? '一時停止' : '再生'; playBtn.setAttribute('aria-pressed', playing ? 'false' : 'true'); };
  playBtn.addEventListener('click', () => { playing = !playing; syncPlay(); }); syncPlay();
  const sp = Array.from(document.querySelectorAll('#speedSeg button'));
  sp.forEach((b) => b.addEventListener('click', () => { speed = +b.getAttribute('data-speed'); sp.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); }));
  document.querySelectorAll('#lookSeg button').forEach((b) => b.addEventListener('click', () => setLook(b.getAttribute('data-look'))));
  $('filmBtn').addEventListener('click', () => { sfx.unlock(); if (film) endFilm(false); else startFilm(); });
  $('riseBtn').addEventListener('click', () => { sfx.unlock(); if (film) endFilm(false); sim.fold(); sim.rise(); $('labels').classList.add('hide'); });
  const sb = $('soundBtn');
  sb.addEventListener('click', () => { soundOn = !soundOn; sfx.setMuted(!soundOn); if (soundOn) sfx.unlock(); sb.textContent = soundOn ? '音：あり' : '音：なし'; sb.setAttribute('aria-pressed', soundOn ? 'true' : 'false'); });

  /* 検証用：?t=秒 で時間を進めた静止画、?film=秒 で映像のその時刻、?look=plate、?view=名前 */
  const Q = new URLSearchParams(location.search);
  if (Q.get('look')) setLook(Q.get('look'));
  if (Q.get('view')) goView(Q.get('view'), true);
  if (Q.has('t') || Q.has('film')) {
    if (Q.has('film')) { startFilm(); film.t = 0; }
    const T = +(Q.get('film') || Q.get('t') || 0), dt = 1 / 30;
    for (let x = 0; x < T; x += dt) { sim.updatePieces(dt); if (sim.riseDone()) sim.advance(dt); if (film) runFilm(dt); }
    if (!Q.has('film') && Q.has('t')) { sim.fold(); sim.pieces.forEach((pc) => pc.spring.reset(1)); sim.applyPieces(); $('labels').classList.remove('hide'); }
  }
  window.__suiro = { sim: () => sim, camera, controls, post };

  let last = performance.now(), frameNo = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = Math.max(last, now);
    if (!Q.has('freeze')) {
      sim.updatePieces(dt);
      const ready = sim.riseDone();
      if (ready) $('labels').classList.remove('hide');
      if (playing && ready) { let sub = speed; while (sub-- > 0) sim.advance(dt); }
      if (film) runFilm(dt); else if (tween) runTween(now); else controls.update();
    }
    sim.discs.visible = sim.riseDone() || !!film && film.t > 4.2;
    sim.draw();
    if (look === 'photo') { post.focus.copy(controls.target); post.render(now / 1000); }
    else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
    if (frameNo++ % 20 === 0) sim.updateLive();
    placeLabels(sim);
    const t = '1年＝' + sim.YEAR + '秒・経過 ' + (sim.simT / sim.YEAR).toFixed(1) + '年';
    if (t !== lastClock) { $('clock').textContent = t; lastClock = t; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
