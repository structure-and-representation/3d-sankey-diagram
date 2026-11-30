/* 日本のプラスチックのマテリアルフロー（2024年）。数値の単位は「万t」。
   出典はプラスチック循環利用協会「プラスチック製品の生産・廃棄・再資源化・処理処分の状況 マテリアルフロー図」（2025年12月発行） */
(function () {
'use strict';
var fmt = Suiro.fmt;
var D = {
  prod: 853,        // 樹脂生産量
  recy: 43,         // 再生樹脂投入量（前年の再生利用量をもとにした値）
  impResin: 296, impProd: 208,
  expResin: 317, expProd: 80,
  liquid: 81,       // 液状樹脂等量（協会の「プラスチック」の定義外）
  kako: 55,         // 加工ロス量
  ploss: 5,         // 生産ロス量（樹脂生産量の外数）
  cons: 867,        // 国内樹脂製品消費量
  used: 851,        // 使用済製品排出量（排出モデルによる推算）
  waste: 911,       // 廃プラ総排出量
  /* 処理処分（廃棄物計）。合計は912で、四捨五入のため総排出量と1合わない */
  mat: 180, chem: 23, gasf: 13, solid: 196, power: 264, heat: 135, simple: 69, landfill: 32
};
D.imp = D.impResin + D.impProd;          // 504
D.exp = D.expResin + D.expProd;          // 397
D.box = D.prod + D.recy;                 // 896：生産の水槽から流す量
D.supply = D.box + D.imp;                // 1,400
D.loss = D.kako + D.ploss;               // 60
D.matOut = D.mat - D.recy;               // 137
D.thermal = D.gasf + D.solid + D.power + D.heat;   // 608
var TSUM = D.mat + D.chem + D.thermal + D.simple + D.landfill;   // 912
var UNIT = 0.2, STOCK = 1500;
function man(n) { return fmt(n) + '万t'; }

/* 処理処分の行き先。w は量、col は色、route は総排出の管から先の経路 */
var T = {
  landfill: { w: D.landfill, col: 'unused', route: ['waste', 'landfill'], end: 'fall' },
  simple:   { w: D.simple,   col: 'unused', route: ['waste', 'simple'], end: 'fall' },
  solid:    { w: D.solid,    col: 'heat',   route: ['waste', 'thermal', 'solid'], end: 'fall' },
  power:    { w: D.power,    col: 'heat',   route: ['waste', 'thermal', 'power'], end: 'fall' },
  heat:     { w: D.heat,     col: 'heat',   route: ['waste', 'thermal', 'heat'], end: 'fall' },
  gasf:     { w: D.gasf,     col: 'heat',   route: ['waste', 'thermal', 'gasf'], end: 'fall' },
  chem:     { w: D.chem,     col: 'recycle', route: ['waste', 'chem'], end: 'fall' },
  matOut:   { w: D.matOut,   col: 'recycle', route: ['waste', 'mat', 'matOut'], end: 'fall' },
  matLoop:  { w: D.recy,     col: 'recycle', route: ['waste', 'mat', 'matLoop'], end: 'absorb:prod' }
};
var TK = Object.keys(T);

Suiro.define('plastic', {
  tab: 'プラスチック',
  title: 'プラスチックの水路',
  lead: '日本で2024年に出た廃プラスチックは' + fmt(D.waste) + '万トン。その3分の2にあたる' + fmt(D.thermal) + '万トンは、燃やして熱や電気を回収しています。1粒は2,000トン、管の断面積は年あたりの量に比例します。',
  aria: '日本のプラスチックの生産から処理処分までを、管の中を流れる粒で表した3Dの模型。数値は右の表にあります。',
  unit: UNIT, total: D.supply, year: 60, maxParticles: 9000,
  compactLabels: true,
  colors: { use: '#0278e7', recycle: '#00786a', heat: '#e16c10', unused: '#d4059a', etc: '#8a9aa0' },
  legendTitle: '粒の色：どう扱われるか',
  legend: [
    { col: 'use', title: '国内で使われる', sub: '製品になり、使われている間', value: D.cons, tags: ['cons', 'use'] },
    { col: 'recycle', title: 'リサイクル', sub: 'マテリアル・ケミカル', value: D.mat + D.chem, tags: ['matOut', 'matLoop', 'chem'] },
    { col: 'heat', title: 'エネルギー回収', sub: '燃料にする、燃やして発電・熱利用', value: D.thermal, tags: ['solid', 'power', 'heat', 'gasf'] },
    { col: 'unused', title: '未利用', sub: '単純焼却・埋立', value: D.simple + D.landfill, tags: ['simple', 'landfill'] },
    { col: 'etc', title: '流れの外へ', sub: '輸出、液状樹脂など', value: D.exp + D.liquid, tags: ['export', 'liquid'] }
  ],
  fmtValue: man,
  fmtTable: fmt,
  valueHead: '万t',
  tableTitle: '数値（2024年）',
  table: [
    ['g', '供給（合計）', D.supply],
    ['r', '樹脂生産量', D.prod], ['r', '再生樹脂投入量', D.recy],
    ['r', '樹脂輸入量', D.impResin], ['r', '製品輸入量', D.impProd],
    ['g', '供給の行き先', null],
    ['r', '樹脂輸出量', D.expResin], ['r', '製品輸出量', D.expProd],
    ['r', '液状樹脂等量', D.liquid], ['r', '加工ロス量', D.kako],
    ['r', '国内樹脂製品消費量', D.cons],
    ['g', '廃プラ総排出量', D.waste],
    ['r', '使用済製品排出量', D.used], ['r', '生産・加工ロス排出量', D.loss],
    ['g', '処理処分', null],
    ['r', 'マテリアルリサイクル', D.mat], ['r', 'ケミカルリサイクル', D.chem],
    ['r', 'ガス化（燃料利用）', D.gasf], ['r', '固形燃料・セメント原燃料', D.solid],
    ['r', '発電焼却', D.power], ['r', '熱利用焼却', D.heat],
    ['r', '単純焼却', D.simple], ['r', '埋立', D.landfill]
  ],
  read: [
    '1粒＝2,000トン。1年分が60秒で流れます。',
    '管の断面積は、年あたりの量に比例します。',
    '中央の水槽は、製品として使われている間のプラスチックです。',
    '前年のリサイクル分のうち、国内で樹脂に戻った43万トンが、奥の管で生産の水槽へ戻ります。'
  ],
  notes: [
    '水槽の粒の数は実数ではありません。使用中の量は資料に示されていないためです。',
    '使用済製品排出量は、過去に投入された製品が寿命に応じて出てくる量の推算で、同じ年の消費量とは一致しません。',
    '処理処分の内訳は足すと912万トンで、総排出量の911万トンと1万トン合いません。資料が四捨五入の不一致と明記している分で、ここでは割合で配分しています。',
    '再生樹脂投入量の43万トンは、前年の再生利用量をもとにした値です。この分は生産の水槽から流しています。',
    '供給（合計）の1,400万トンは、生産・再生樹脂・輸入を足した、この図での合計です。資料にはない値です。',
    '2024年は、能登半島地震による災害廃プラスチックの推定量の一部が、特別に計上されています。',
    '輸入と輸出は、樹脂と製品をまとめて1本の管にしています。',
    '協会の「プラスチック」には、合成ゴム、合成繊維、塗料・接着剤などの液状樹脂は含まれません。',
    '年間10万トン台以下の細い管は、粒が通れる太さまで広げています。'
  ],
  sources: [
    { title: 'プラスチック製品の生産・廃棄・再資源化・処理処分の状況 マテリアルフロー図（2024年、2025年12月発行）', url: 'https://pwmi.or.jp/pdf/panf2.pdf', by: 'プラスチック循環利用協会' }
  ],
  closeup: { label: '使用中', t: [0, 6, 0], dir: [0.4, 0.35, 1], dist: 21 },

  build: function (api) {
    var V = api.V, W = {};
    W.export = D.exp; W.liquid = D.liquid; W.cons = D.cons; W.kako = D.kako;
    TK.forEach(function (k) { W[k] = T[k].w; });
    api.weights(W);

    /* 供給の段階：生産の水槽と輸入の水槽から、同じ割合で行き先に分かれる */
    var SRC = [{ box: 'prod', pipe: 'prodP', share: D.box / D.supply }, { box: 'imp', pipe: 'impP', share: D.imp / D.supply }];
    SRC.forEach(function (s) {
      api.fate('export_' + s.box, { key: 'export', tag: 'export', n: D.exp * s.share, col: 'etc', from: s.box, route: [s.pipe, 'supply', 'export'], end: 'fall' });
      api.fate('liquid_' + s.box, { key: 'liquid', tag: 'liquid', n: D.liquid * s.share, col: 'etc', from: s.box, route: [s.pipe, 'supply', 'liquid'], end: 'fall' });
      api.fate('cons_' + s.box, { key: 'cons', tag: 'cons', n: D.cons * s.share, col: 'use', from: s.box, route: [s.pipe, 'supply', 'cons'], end: 'tank:use', tankTag: 'use' });
      /* 加工ロス：使われないまま、処理処分へ向かう */
      TK.forEach(function (k) {
        var keys = {}; keys[s.pipe] = 'kako'; keys.supply = 'kako';
        api.fate('kako_' + k + '_' + s.box, { key: k, tag: k, keys: keys, n: D.kako * s.share * T[k].w / TSUM, col: T[k].col, from: s.box,
          route: [s.pipe, 'supply', 'kakoA', 'lossB'].concat(T[k].route), end: T[k].end });
      });
    });
    /* 生産ロス（樹脂生産量の外数） */
    TK.forEach(function (k) {
      api.fate('ploss_' + k, { key: k, tag: k, n: D.ploss * T[k].w / TSUM, col: T[k].col, from: 'prod', route: ['prodLoss', 'lossB'].concat(T[k].route), end: T[k].end });
    });

    api.box('prod', { x0: -31, x1: -26, y0: 9, y1: 13.6, z0: -2.6, z1: 2.6, water: 13 });
    api.box('imp', { x0: -31, x1: -27, y0: 8.6, y1: 12, z0: 5, z1: 9, water: 11.5 });
    var USE = api.box('use', { x0: -4, x1: 4, y0: 3.5, y1: 8.8, z0: -4, z1: 4, water: 8.2 },
      { stock: { count: STOCK, col: 'use', tag: 'use', steady: true } });

    var G1 = [['export'], ['liquid'], ['cons'], ['kako']];
    var M1 = V(-20.5, 10.7, 0.9);
    api.pipe('prodP', [V(-26, 11, 0.2), V(-23, 10.9, 0.5), M1], D.box, { groups: G1 });
    api.pipe('impP', [V(-27, 10.2, 7), V(-24, 10.5, 5), V(-22, 10.7, 2.6), M1], D.imp, { groups: G1 });
    var supply = api.pipe('supply', [M1, V(-17.5, 10.6, 1), V(-14.5, 10.5, 1)], D.supply, { groups: G1 });
    api.pipe('export', [supply.branchStart(0), V(-12, 9.9, 3.4), V(-10, 8.2, 6.2), V(-9, 6.2, 8.2)], D.exp);
    api.pipe('liquid', [supply.branchStart(1), V(-11, 10.3, 2.4), V(-8, 9.6, 4.6), V(-6, 8.6, 6.6)], D.liquid);
    api.pipe('cons', [supply.branchStart(2), V(-10.5, 10.4, 0.4), V(-6.5, 10.2, 0), V(-3.6, 9.8, 0), V(-2.4, 9.3, 0)], D.cons);
    var K1 = V(-6, 10.6, -6.4);
    api.pipe('kakoA', [supply.branchStart(3), V(-11.5, 10.7, -2), V(-9, 10.7, -4.6), K1], D.kako);
    api.pipe('prodLoss', [V(-26, 12.2, -2), V(-21, 12.6, -5.5), V(-13, 11.6, -7.6), K1], D.ploss);
    var W0 = V(9, 5.4, -1.6);
    api.pipe('lossB', [K1, V(0, 9.6, -7.6), V(6, 7.2, -5.6), W0], D.loss);
    api.pipe('used', [V(USE.x1, 5.4, 0), V(6.5, 5.4, -0.6), W0], D.used);

    var waste = api.pipe('waste', [W0, V(11.5, 5.3, -1.6), V(14, 5.2, -1.6)], D.waste,
      { groups: [['landfill'], ['simple'], ['solid', 'power', 'heat', 'gasf'], ['chem'], ['matOut', 'matLoop']] });
    api.pipe('landfill', [waste.branchStart(0), V(15.6, 4.9, 1.4), V(16.6, 3.8, 5.2), V(17, 2.6, 8.5)], D.landfill);
    api.pipe('simple', [waste.branchStart(1), V(16.8, 5, 1), V(19.6, 4.2, 4.4), V(21.5, 3, 7.5)], D.simple);
    var thermal = api.pipe('thermal', [waste.branchStart(2), V(17, 5.1, -1.4), V(20, 4.9, -1.2), V(22.5, 4.7, -1.2)], D.thermal,
      { groups: [['solid'], ['power'], ['heat'], ['gasf']] });
    api.pipe('solid', [thermal.branchStart(0), V(24.4, 4.3, 1.4), V(26, 3.5, 4.8), V(27, 2.6, 7.5)], D.solid);
    api.pipe('power', [thermal.branchStart(1), V(25.6, 4.5, -0.4), V(29.5, 3.8, 1), V(32.5, 2.8, 2.5)], D.power);
    api.pipe('heat', [thermal.branchStart(2), V(25.4, 4.6, -2.6), V(29.4, 4, -3.8), V(32.5, 3.2, -4.5)], D.heat);
    api.pipe('gasf', [thermal.branchStart(3), V(24, 4.9, -3.6), V(26.2, 4.6, -6.8), V(28, 4, -9.5)], D.gasf);
    api.pipe('chem', [waste.branchStart(3), V(16.6, 5.4, -3.6), V(19.8, 5, -7.4), V(22.5, 4.4, -10.5)], D.chem);
    var mat = api.pipe('mat', [waste.branchStart(4), V(15.2, 5.5, -4.4), V(15.4, 5.7, -8), V(15.5, 5.8, -11)], D.mat,
      { groups: [['matOut'], ['matLoop']] });
    api.pipe('matOut', [mat.branchStart(0), V(17, 5.5, -12.8), V(19, 4.8, -14.5)], D.matOut);
    api.pipe('matLoop', [mat.branchStart(1), V(12.5, 6.3, -13), V(2, 8.6, -14.2), V(-14, 11.4, -12), V(-24, 14.4, -6.5), V(-28.6, 15.4, -1.6), V(-28.6, 14.6, 0)], D.recy);

    /* 使用済みになって水槽から出る分。出るところで処理処分の色に変わる */
    api.release('use', { n: D.used, variants: TK.map(function (k) {
      return { p: T[k].w / TSUM, route: ['used'].concat(T[k].route), end: T[k].end, key: k, tag: k, col: T[k].col };
    }) });

    api.rings(['export', 'liquid', 'cons', 'landfill', 'simple', 'solid', 'power', 'heat', 'gasf', 'chem', 'matOut', 'matLoop']);
    api.chamber(supply.end, supply.r * 1.12); api.chamber(waste.end, waste.r * 1.12); api.chamber(thermal.end, thermal.r * 1.12);
    api.chamber(mat.end, mat.r * 1.4); api.chamber(M1, supply.r * 1.05); api.chamber(W0, waste.r * 1.05); api.chamber(K1, 0.3);

    var P = api.pipes, above = api.above;
    api.label({ pos: V(-30, 14.3, 2.3), name: '樹脂の生産', value: fmt(D.prod), unit: '万t', detail: '再生樹脂の投入' + fmt(D.recy) + '万tも、この水槽から流しています。', tags: null, pri: 2 });
    api.label({ pos: V(-29, 12.7, 8.6), name: '輸入', value: fmt(D.imp), unit: '万t', detail: '樹脂' + fmt(D.impResin) + '万t＋製品' + fmt(D.impProd) + '万t。', tags: null, pri: 9 });
    api.label({ pos: above(P.export), name: '輸出', value: fmt(D.exp), unit: '万t', detail: '樹脂' + fmt(D.expResin) + '万t＋製品' + fmt(D.expProd) + '万t。', col: 'etc', tags: ['export'], pri: 6 });
    api.label({ pos: above(P.liquid), name: '液状樹脂など', value: fmt(D.liquid), unit: '万t', detail: '塗料や接着剤などに使う分。協会の「プラスチック」の定義に入らないので、ここで流れを離れます。', col: 'etc', tags: ['liquid'], pri: 13 });
    api.label({ pos: V(-3.4, 9.3, 4), name: '国内で製品として使う', value: fmt(D.cons), unit: '万t', detail: '国内樹脂製品消費量。水槽は使われている間のプラスチックで、粒の数は実数ではありません。', col: 'use', tags: ['cons', 'use'], pri: 1 });
    api.label({ pos: P.lossB.mid(0.3), name: '生産・加工のロス', value: fmt(D.loss), unit: '万t', detail: '加工ロス' + fmt(D.kako) + '万t＋生産ロス' + fmt(D.ploss) + '万t。使われないまま廃プラスチックになります。', tags: null, pri: 12 });
    api.label({ pos: P.waste.mid(0.45, 0.9), name: '廃プラスチックの総排出', value: fmt(D.waste), unit: '万t', detail: '使用済みの製品' + fmt(D.used) + '万t＋生産・加工のロス' + fmt(D.loss) + '万t。', tags: null, pri: 0 });
    api.label({ pos: above(P.landfill), name: '埋立', value: fmt(D.landfill), unit: '万t', col: 'unused', tags: ['landfill'], pri: 10 });
    api.label({ pos: above(P.simple), name: '単純焼却', value: fmt(D.simple), unit: '万t', detail: '熱を回収せずに燃やす分。', col: 'unused', tags: ['simple'], pri: 7 });
    api.label({ pos: P.thermal.mid(0.5, 0.9), name: 'エネルギー回収', value: fmt(D.thermal), unit: '万t', detail: '総排出量の' + Math.round(D.thermal / D.waste * 100) + '%。資料ではサーマルリサイクルと呼んでいます。', col: 'heat', tags: ['solid', 'power', 'heat', 'gasf'], pri: 3 });
    api.label({ pos: above(P.solid), name: '固形燃料・セメント原燃料', value: fmt(D.solid), unit: '万t', col: 'heat', tags: ['solid'], pri: 8 });
    api.label({ pos: above(P.power), name: '発電焼却', value: fmt(D.power), unit: '万t', col: 'heat', tags: ['power'], pri: 4 });
    api.label({ pos: above(P.heat), name: '熱利用焼却', value: fmt(D.heat), unit: '万t', col: 'heat', tags: ['heat'], pri: 11 });
    api.label({ pos: above(P.gasf), name: 'ガス化（燃料利用）', value: fmt(D.gasf), unit: '万t', col: 'heat', tags: ['gasf'], pri: 16 });
    api.label({ pos: above(P.chem), name: 'ケミカルリサイクル', value: fmt(D.chem), unit: '万t', detail: '高炉・コークス炉の原料、ガス化（化学原料利用）、油化。', col: 'recycle', tags: ['chem'], pri: 14 });
    api.label({ pos: P.mat.mid(0.6, 0.8), name: 'マテリアルリサイクル', value: fmt(D.mat), unit: '万t', detail: '総排出量の' + Math.round(D.mat / D.waste * 100) + '%。素材のまま再び利用する分です。', col: 'recycle', tags: ['matOut', 'matLoop'], pri: 5 });
    api.label({ pos: above(P.matOut), name: '輸出・翌年以降の国内利用', value: fmt(D.matOut), unit: '万t', detail: 'マテリアルリサイクル' + fmt(D.mat) + '万tから、再生樹脂投入量' + fmt(D.recy) + '万tを引いた差です。資料の内訳（暫定値）は、輸出が約110万t、国内での循環が約69万t。', col: 'recycle', tags: ['matOut'], pri: 15 });
    api.label({ pos: P.matLoop.mid(0.45), name: '国内で再び樹脂に', value: fmt(D.recy), unit: '万t', detail: '再生樹脂投入量。前年の再生利用量をもとにした値で、生産の水槽へ戻します。', col: 'recycle', tags: ['matLoop'], pri: 17 });
  }
});
})();
