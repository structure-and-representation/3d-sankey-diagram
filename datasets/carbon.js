/* 世界のCO2収支（2025年）。原資料の単位は炭素換算の GtC/年。表示は 億トンCO2（GtC × 36.64）。
   出典は Global Carbon Budget 2026（プレプリント）と、その公開データ（globalcarbonbudget.org で配布されている xlsx） */
(function () {
'use strict';
var fmt = Suiro.fmt;
/* GtC/年（xlsx の4桁値） */
var G = {
  coal: 4.2906, oil: 3.5034, gas: 2.2078,
  cement: 0.4030, flaring: 0.1261, other: 0.1117,   // 化石燃料・セメントの合計は 10.6428（炭酸化を差し引く前）
  luc: 1.1879,                                        // 土地利用の変化
  atm: 4.3754, ocean: 3.1909, land: 3.6358,           // 大気に残る／海／陸
  carb: 0.1630,                                       // セメントの炭酸化による吸収
  bim: 0.4656                                         // 収支の不一致
};
var OKU = 36.64;            // 1 GtC = 3.664 GtCO2 = 36.64 億トンCO2
function v(x) { return x * OKU; }
var D = {};
Object.keys(G).forEach(function (k) { D[k] = v(G[k]); });
D.cemx = D.cement + D.flaring + D.other;
D.fos = D.coal + D.oil + D.gas + D.cemx;
D.src = D.fos + D.luc;                                 // 433.5
D.dst = D.atm + D.ocean + D.land + D.carb + D.bim;     // 433.5（排出源の合計と一致する）
var PPM_2025 = 425.6, STOCK_GTC = 904;                 // 2025年の平均濃度と、大気中の炭素の総量
var UNIT = 0.2, PREFILL = 1500, CAP = 7000;
function oku(n) { return fmt(n) + '億t'; }
function one(n) { return (Math.round(n * 10) / 10).toLocaleString('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }

Suiro.define('carbon', {
  tab: '炭素収支',
  title: 'CO2の水路',
  lead: '2025年に人間の活動で出たCO2は、約' + fmt(D.src) + '億トン（セメントによる吸収を差し引く前の量）。その約' + Math.round(D.atm / D.src * 100) + '%が大気に残り、残りの大半を海と陸が吸収しました。1粒は2,000万トン、管の断面積は年あたりの量に比例します。',
  aria: '世界のCO2の排出源と行き先を、管の中を流れる粒で表した3Dの模型。数値は右の表にあります。',
  unit: UNIT, total: D.src, year: 60, rMain: 1.6, maxParticles: 10500,
  colors: { src: '#d4059a', atm: '#e16c10', ocean: '#0278e7', land: '#00786a', etc: '#8a9aa0' },
  legendTitle: '粒の色：CO2がいまどこにあるか',
  legend: [
    { col: 'src', title: '排出されたCO2', sub: '化石燃料・セメント、土地利用の変化', value: D.src, tags: ['coal', 'oil', 'gas', 'cemx', 'luc'] },
    { col: 'atm', title: '大気に残る', sub: '', value: D.atm, tags: ['atm'] },
    { col: 'ocean', title: '海が吸収', sub: '', value: D.ocean, tags: ['ocean'] },
    { col: 'land', title: '陸が吸収', sub: '', value: D.land, tags: ['land'] },
    { col: 'etc', title: 'その他', sub: 'セメントの炭酸化、収支の不一致', value: D.carb + D.bim, tags: ['carb', 'bim'] }
  ],
  fmtValue: oku,
  fmtTable: one,
  valueHead: '億t-CO2',
  tableTitle: '数値（2025年）',
  table: [
    ['g', '排出源（合計）', D.src],
    ['r', '石炭', D.coal], ['r', '石油', D.oil], ['r', 'ガス', D.gas],
    ['r', 'セメント', D.cement], ['r', 'フレアリング', D.flaring], ['r', 'その他', D.other],
    ['r', '土地利用の変化', D.luc],
    ['g', '行き先（合計）', D.dst],
    ['r', '大気に残る', D.atm], ['r', '海が吸収', D.ocean], ['r', '陸が吸収', D.land],
    ['r', 'セメントの炭酸化', D.carb], ['r', '収支の不一致', D.bim],
    ['g', '大気中のCO2（参考）', null],
    ['r', '2025年の平均濃度（ppm）', PPM_2025, false],
    ['r', '大気中の総量（兆t-CO2）', v(STOCK_GTC) / 10000, false]
  ],
  read: [
    '1粒＝2,000万トンのCO2。1年分が60秒で流れます。',
    '排出されたCO2は、いったん大気の水槽に入って混ざります。',
    '海と陸が吸収する分だけ水槽から出ていき、残りが貯まり続けます。',
    '大気のラベルの右の数字は、ページを開いてから貯まった量です。'
  ],
  notes: [
    '2025年の値です。原資料の単位（炭素換算のGtC）に36.64を掛けて、億トンのCO2に直しています。',
    '排出の合計は、セメントが吸収する分（炭酸化）を差し引く前の値です。差し引いた後の公表値は約428億トンです。',
    '水槽に最初からある粒は、すでに大気にあるCO2（約' + (v(STOCK_GTC) / 10000).toFixed(1) + '兆トン）のうち、' + fmt(PREFILL * UNIT) + '億トン分だけを描いたものです。',
    '水槽に描ける粒には上限があり、約6年分を超えると古い粒から消えます。ラベルの数字は増え続けます。',
    '収支の不一致は、排出と吸収の推計が食い違う分で、実際の流れではありません。輪のところで灰色の粒が消えます。',
    '海の吸収は観測にもとづく推計とモデルの平均、陸の吸収と土地利用の変化はモデルによる推計です。2025年は陸の吸収が大きい年でした。直近10年の平均では、大気に残るのは年' + fmt(v(5.4)) + '億トン、陸の吸収は年' + fmt(v(2.5)) + '億トンです。',
    'プレプリント（査読中）の数値で、今後変わる可能性があります。'
  ],
  sources: [
    { title: 'Global Carbon Budget 2026（プレプリント）', url: 'https://essd.copernicus.org/preprints/essd-2026-895', by: 'Friedlingstein ほか、Global Carbon Project' },
    { title: 'Global Carbon Budget 2026 の公開データ', url: 'https://doi.org/10.18160/GCP-2026', by: 'Global Carbon Project' }
  ],
  closeup: { label: '大気', t: [2, 11, 0], dir: [0.45, 0.3, 1], dist: 25 },

  build: function (api) {
    var V = api.V;
    /* 排出源。どれも大気の水槽に入り、入ったところで「大気中のCO2」の色に変わる */
    ['coal', 'oil', 'gas', 'cemx'].forEach(function (k) {
      api.fate(k, { n: D[k], col: 'src', from: 'fos', route: [k], end: 'tank:atm', tankTag: 'atm', tankCol: 'atm' });
    });
    api.fate('luc', { n: D.luc, col: 'src', from: 'luc', route: ['luc'], end: 'tank:atm', tankTag: 'atm', tankCol: 'atm' });

    api.box('fos', { x0: -25, x1: -19.5, y0: 0.5, y1: 5.5, z0: -4.2, z1: 4.2, water: 5.0 });
    api.box('luc', { x0: -24, x1: -20.5, y0: 0.5, y1: 3.6, z0: 7, z1: 10.5, water: 3.2 });
    var ATM = api.box('atm', { x0: -3, x1: 7, y0: 8, y1: 14.6, z0: -5.5, z1: 5.5, water: 14.0 },
      { stock: { count: PREFILL, col: 'atm', tag: 'atm', steady: false }, cap: CAP });
    api.box('landbox', { x0: 17.5, x1: 25, y0: 0.5, y1: 4, z0: -10, z1: -3, water: 3.5 });
    api.box('cem', { x0: 11, x1: 14.6, y0: 6.6, y1: 9, z0: -10.6, z1: -7.2, water: 8.6 });

    api.pipe('coal', [V(-19.5, 3, 2.6), V(-15, 5, 2.8), V(-9, 11.5, 2.7), V(-4.5, 15.6, 2.6), V(-1.2, 16, 2.6), V(-0.2, 15.2, 2.6)], D.coal);
    api.pipe('oil',  [V(-19.5, 3, 0.6), V(-14.5, 5.2, 0.6), V(-8.5, 11.8, 0.6), V(-4.2, 15.9, 0.6), V(-0.8, 16.3, 0.6), V(0.3, 15.4, 0.6)], D.oil);
    api.pipe('gas',  [V(-19.5, 3, -1.4), V(-14, 5.4, -1.4), V(-8, 12, -1.4), V(-3.9, 16.1, -1.4), V(-0.4, 16.5, -1.4), V(0.7, 15.6, -1.4)], D.gas);
    api.pipe('cemx', [V(-19.5, 3, -3.2), V(-13.5, 5.6, -3.2), V(-7.5, 12.2, -3.2), V(-3.6, 16.2, -3.2), V(0, 16.6, -3.2), V(1.1, 15.7, -3.2)], D.cemx);
    api.pipe('luc',  [V(-20.5, 2.2, 8.6), V(-15, 4.5, 8), V(-8.5, 11, 6.8), V(-4, 15.2, 5.2), V(-1.4, 15.8, 4.7), V(-0.4, 15, 4.6)], D.luc);

    api.pipe('ocean', [V(ATM.x1, 9.2, 2.5), V(10.5, 8.4, 3.6), V(14, 6, 5.6), V(16.5, 3.4, 7.2), V(17.6, 1.6, 8)], D.ocean);
    api.pipe('land',  [V(ATM.x1, 9.6, -2), V(11, 9, -3), V(15, 7.6, -4.6), V(18, 6.2, -5.6), V(19.4, 5.2, -6)], D.land);
    api.pipe('carb',  [V(ATM.x1, 12.6, -4), V(9.5, 12.2, -5.6), V(11.5, 11.4, -7.4), V(12.4, 10.6, -8.2)], D.carb);
    api.pipe('bim',   [V(4.4, 12.8, ATM.z1), V(5.2, 12.9, 7.4), V(5.8, 12.6, 9.2)], D.bim);

    /* 大気の水槽から出ていく分。出ていくところで行き先の色に変わる */
    api.release('atm', { n: D.ocean, variants: [{ p: 1, route: ['ocean'], end: 'fall', key: 'ocean', tag: 'ocean', col: 'ocean' }] });
    api.release('atm', { n: D.land, variants: [{ p: 1, route: ['land'], end: 'absorb:landbox', key: 'land', tag: 'land', col: 'land' }] });
    api.release('atm', { n: D.carb, variants: [{ p: 1, route: ['carb'], end: 'absorb:cem', key: 'carb', tag: 'carb', col: 'etc' }] });
    api.release('atm', { n: D.bim, variants: [{ p: 1, route: ['bim'], end: 'fade', key: 'bim', tag: 'bim', col: 'etc' }] });

    api.rings(['coal', 'oil', 'gas', 'cemx', 'luc', 'ocean', 'land', 'carb']);
    api.gate('bim');

    var P = api.pipes;
    api.label({ pos: V(-22.2, 6.3, 0), name: '化石燃料・セメント', value: fmt(D.fos), unit: '億t', detail: '石炭、石油、ガスを燃やした分と、セメントの製造などで出た分の合計です。', col: 'src', tags: ['coal', 'oil', 'gas', 'cemx'], pri: 1 });
    api.label({ pos: P.coal.mid(0.42), name: '石炭', value: fmt(D.coal), unit: '億t', col: 'src', tags: ['coal'], pri: 6 });
    api.label({ pos: P.oil.mid(0.55), name: '石油', value: fmt(D.oil), unit: '億t', col: 'src', tags: ['oil'], pri: 7 });
    api.label({ pos: P.gas.mid(0.68), name: 'ガス', value: fmt(D.gas), unit: '億t', col: 'src', tags: ['gas'], pri: 8 });
    api.label({ pos: P.cemx.mid(0.86, 0.9), name: 'セメント・フレアリングほか', value: fmt(D.cemx), unit: '億t', detail: 'セメント' + one(D.cement) + '、フレアリング' + one(D.flaring) + '、その他' + one(D.other) + '（億t）。', col: 'src', tags: ['cemx'], pri: 10 });
    api.label({ pos: V(-22.2, 4.4, 8.8), name: '土地利用の変化', value: fmt(D.luc), unit: '億t', detail: '森林の伐採などで出た分。モデルによる推計で、不確かさが大きい項目です。', col: 'src', tags: ['luc'], pri: 4 });
    api.label({ pos: V(4.6, 15.4, -5.2), name: '大気に残る', value: fmt(D.atm), unit: '億t／年',
      live: function (sim) { var b = sim.boxes.atm; return '開いてから ＋' + fmt(Math.max(0, b.entered - b.released) * UNIT) + '億t'; },
      detail: '排出の合計から、海・陸などへ出ていく分を引いた残りです。2025年の平均濃度は' + PPM_2025 + ' ppm。', col: 'atm', tags: ['atm'], pri: 0 });
    api.label({ pos: api.above(P.ocean), name: '海が吸収', value: fmt(D.ocean), unit: '億t', detail: '足もとのプールを海に見立てています。', col: 'ocean', tags: ['ocean'], pri: 2 });
    api.label({ pos: V(21.4, 5.4, -6.4), name: '陸が吸収', value: fmt(D.land), unit: '億t', detail: '森林や土壌が吸収した分。土地利用の変化による排出とは別に数えています。', col: 'land', tags: ['land'], pri: 3 });
    api.label({ pos: V(13.4, 9.7, -9.6), name: 'セメントの炭酸化', value: fmt(D.carb), unit: '億t', detail: 'セメントが、時間をかけて大気中のCO2を吸収する分です。', col: 'etc', tags: ['carb'], pri: 9 });
    api.label({ pos: api.above(P.bim, 0.5), name: '収支の不一致', value: fmt(D.bim), unit: '億t', detail: '排出と吸収の推計が食い違う分です。実際の流れではないので、輪のところで粒が消えます。', col: 'etc', tags: ['bim'], pri: 5 });
  }
});
})();
