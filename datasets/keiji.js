/* 刑事司法の流れ（令和6年）。数値の単位は「人」。出典は令和7年版犯罪白書 2-1-1図ほか */
(function () {
'use strict';
var fmt = Suiro.fmt;
var D = {
  total: 782735,        // 検察 終局処理
  nonpros: 494018,      // 不起訴
  kisoYuyo: 429432,     //   うち起訴猶予
  family: 49647,        // 家庭裁判所送致
  ryaku: 158783,        // 略式請求
  kohan: 80287,         // 公判請求
  fine: 157785,         // 罰金 156,550 + 科料 1,235
  yuyo: 30354,          // 全部執行猶予
  jikkei: 15234,        // 有期実刑 15,221 + 無期 10 + 死刑 2 + 拘留 1
  muzai: 96,
  other: 332,           // 免訴・公訴棄却など
  nyusho: 14822,        // 入所受刑者
  stock: 34084,         // 受刑者（令和7年 1日平均）
  kari: 9448,           // 仮釈放
  manki: 5480,          // 満期釈放
  ichibu: 112,          // 一部執行猶予の実刑部分の刑期終了
  reKari: 0.096,        // 2年以内再入率（仮釈放）
  reManki: 0.208        // 2年以内再入率（満期釈放）
};
D.ryakuDiff = D.ryaku - D.fine;                                         // 998
D.kohanDiff = D.kohan - (D.yuyo + D.jikkei + D.muzai + D.other);        // 34,271
function pct(n) { return (n / D.total * 100).toFixed(1) + '%'; }

Suiro.define('keiji', {
  tab: '刑事司法',
  title: '刑事司法の水路',
  lead: '検察が1年間に処理した約78万人（延べ）は、どこで流れを離れるのか。1粒は100人、管の断面積は年あたりの人数に比例します。おもに令和6年の数字です。',
  aria: '刑事司法の流れを、管の中を流れる粒で表した3Dの模型。数値は右の表にあります。',
  unit: 100, total: D.total, year: 60,
  /* 色は行き先の種類を3つの色相で分け、明るさはほぼそろえる */
  colors: { g1: '#0278e7', g2: '#e16c10', g3: '#d4059a', acq: '#00786a', etc: '#8a9aa0' },
  legendTitle: '粒の色：検察・裁判での行き先',
  legend: [
    { col: 'g1', title: '刑事裁判に進まない', sub: '不起訴・家裁送致', value: D.nonpros + D.family, tags: ['nonpros', 'family'] },
    { col: 'g2', title: '刑事施設に入らない刑', sub: '罰金・科料、全部執行猶予', value: D.fine + D.yuyo, tags: ['fine', 'yuyo'] },
    { col: 'g3', title: '刑事施設に入る', sub: '実刑など', value: D.jikkei, tags: ['jikkei', 'kari', 'manki', 're'] },
    { col: 'acq', title: '無罪', sub: '', value: D.muzai, tags: ['muzai'] },
    { col: 'etc', title: 'その他・数え方の差', sub: '', value: D.other + D.ryakuDiff + D.kohanDiff, tags: ['other', 'ryakuDiff', 'kohanDiff'] }
  ],
  fmtValue: function (n) { return fmt(n) + '人'; },
  fmtTable: fmt,
  valueHead: '人数',
  tableTitle: '数値（令和6年）',
  table: [
    ['g', '検察の終局処理（延べ）', D.total],
    ['r', '不起訴', D.nonpros], ['r', '　うち起訴猶予', D.kisoYuyo],
    ['r', '家庭裁判所送致', D.family],
    ['r', '略式請求', D.ryaku], ['r', '公判請求', D.kohan],
    ['g', '裁判確定', D.fine + D.yuyo + D.jikkei + D.muzai + D.other],
    ['r', '罰金・科料', D.fine], ['r', '全部執行猶予', D.yuyo],
    ['r', '実刑など（有期15,221、無期10、死刑2、拘留1）', D.jikkei],
    ['r', '無罪', D.muzai], ['r', 'その他（免訴・公訴棄却など）', D.other],
    ['g', '刑事施設', null],
    ['r', '入所', D.nyusho], ['r', '仮釈放', D.kari], ['r', '満期釈放', D.manki],
    ['r', '一部執行猶予の実刑部分の刑期終了', D.ichibu]
  ],
  read: [
    '1粒＝100人。1年分が60秒で流れます。',
    '管の断面積は、年あたりの人数に比例します。',
    '水槽は貯まっている人数、管は流れている人数です。',
    '無罪は年96人なので、約1分に1粒だけ通ります。'
  ],
  notes: [
    '検察の人数は事件単位の延べ人員で、少年を含みます。',
    '同じ年の各段階を並べた断面です。同じ人たちを追跡した数字ではありません。',
    '検察の起訴（239,070人）と裁判確定（203,801人）は数が合いません。検察が事件単位の延べ人員で数えていることなどによるとみられます。',
    '罰金・科料はすべて略式請求の管に、懲役・禁錮などはすべて公判請求の管にまとめています。起訴と確定の差は、この割り振りで公判と略式に分け、「継ぎ目」の輪で灰色の粒を消しています。資料に差の内訳はありません。',
    '色分けは成人の刑事手続での行き先です。家庭裁判所に送られた後の処分や、罰金を納められない場合の労役場留置は描いていません。',
    '年100人台以下の細い管は、粒が通れる太さまで広げています。',
    '家庭裁判所送致の人数は白書の本文から、ほかは2-1-1図から取っています。再入の割合は令和5年に出所した人の2年以内の値、受刑者数は令和7年の1日平均です。'
  ],
  sources: [
    { title: '令和7年版犯罪白書 第2編（2-1-1図「犯罪者処遇の概要」、第2章第4節「被疑事件の処理」）', url: 'https://www.moj.go.jp/content/001455850.pdf', by: '法務省' },
    { title: '令和7年版再犯防止推進白書「出所受刑者の2年以内再入者数及び2年以内再入率」', url: 'https://www.moj.go.jp/hisho/saihanboushi/r07/html/ns124000.html', by: '法務省' },
    { title: '矯正統計 令和7年 結果の概要', url: 'https://www.moj.go.jp/content/001472580.pdf', by: '法務省' }
  ],
  closeup: { label: '水槽', t: [19, 3.4, -4.5], dir: [0.5, 0.32, 1], dist: 17 },

  build: function (api) {
    var V = api.V;
    api.weights({
      kariOut: D.kari * (1 - D.reKari), kariRe: D.kari * D.reKari,
      mankiOut: D.manki * (1 - D.reManki) + D.ichibu, mankiRe: D.manki * D.reManki
    });
    var loopW = api.W.kariRe + api.W.mankiRe;

    /* 行き先（年あたり人数） */
    var GATE_PT = V(0, 8, 2.5);
    api.fate('nonpros',   { n: D.nonpros,   col: 'g1',  from: 'src', route: ['main', 'nonpros'], end: 'fall' });
    api.fate('family',    { n: D.family,    col: 'g1',  from: 'src', route: ['main', 'family'], end: 'fall' });
    api.fate('fine',      { n: D.fine,      col: 'g2',  from: 'src', route: ['main', 'ryaku'], end: 'fall' });
    api.fate('ryakuDiff', { n: D.ryakuDiff, col: 'etc', from: 'src', route: ['main', 'ryaku'], end: 'fall', gate: { pipe: 'ryaku', at: GATE_PT } });
    api.fate('yuyo',      { n: D.yuyo,      col: 'g2',  from: 'src', route: ['main', 'kohanA', 'kohanB', 'yuyo'], end: 'fall' });
    api.fate('jikkei',    { n: D.jikkei,    col: 'g3',  from: 'src', route: ['main', 'kohanA', 'kohanB', 'jikkei'], end: 'tank:tank' });
    api.fate('other',     { n: D.other,     col: 'etc', from: 'src', route: ['main', 'kohanA', 'kohanB', 'other'], end: 'fall' });
    api.fate('muzai',     { n: D.muzai,     col: 'acq', from: 'src', route: ['main', 'kohanA', 'kohanB', 'muzai'], end: 'fall', firstAt: 8.5 });
    api.fate('kohanDiff', { n: D.kohanDiff, col: 'etc', from: 'src', route: ['main', 'kohanA'], end: 'fade' });

    /* 水槽 */
    api.box('src', { x0: -24.6, x1: -20, y0: 8.4, y1: 13, z0: -2.3, z1: 2.3, water: 12.3 });
    var TANK = api.box('tank', { x0: 16.5, x1: 21.5, y0: 1.5, y1: 5.6, z0: -6.5, z1: -2.5, water: 5.0 },
      { stock: { count: Math.round(D.stock / 100), col: 'g3', tag: 'jikkei', steady: true } });

    /* 配管 */
    var main = api.pipe('main', [V(-20, 10.3, 0), V(-16, 10.15, 0), V(-12, 10, 0)], D.total, {
      groups: [['nonpros'], ['fine', 'ryakuDiff'], ['yuyo', 'jikkei', 'other', 'muzai', 'kohanDiff'], ['family']]
    });
    api.pipe('nonpros', [main.branchStart(0), V(-9, 9.6, 1.6), V(-6.5, 7.6, 4.4), V(-5, 5.2, 6.8), V(-4.2, 3.4, 8.2)], D.nonpros);
    var ryaku = api.pipe('ryaku', [main.branchStart(1), V(-8.5, 9.8, -0.4), V(-4, 9, 1.2), GATE_PT, V(3.5, 6.8, 4.6), V(6, 5.6, 6.6), V(7.2, 4.6, 7.8)], D.ryaku);
    var kohanCurve = api.curve([main.branchStart(2), V(-8.5, 10, -1.7), V(-4, 9.8, -2.5), V(0, 9.4, -3), V(4, 8.8, -3.2), V(7, 8.4, -3.2)]);
    api.pipe('kohanA', null, D.kohan, { curve: kohanCurve, t0: 0, t1: 0.6 });
    var kohanB = api.pipe('kohanB', null, D.kohan - D.kohanDiff, { curve: kohanCurve, t0: 0.6, t1: 1, groups: [['yuyo'], ['jikkei'], ['other'], ['muzai']] });
    api.pipe('family', [main.branchStart(3), V(-10.6, 10.3, -2.8), V(-11, 10.2, -5.6), V(-11.8, 9.5, -8.4), V(-12.5, 8.6, -10.4)], D.family);

    api.pipe('yuyo', [kohanB.branchStart(0), V(9.5, 8, -2.5), V(11.5, 6.9, -0.6), V(13, 5.7, 1), V(13.8, 4.8, 2)], D.yuyo);
    api.pipe('jikkei', [kohanB.branchStart(1), V(10, 8.2, -3.6), V(13.5, 7.6, -4.2), V(16, 7.1, -4.5), V(17.6, 6.3, -4.5)], D.jikkei);
    api.pipe('other', [kohanB.branchStart(2), V(9.8, 8.7, -4.6), V(12.2, 8.6, -6.4), V(14.8, 8.1, -8.4)], D.other);
    api.pipe('muzai', [kohanB.branchStart(3), V(8.6, 9.4, -4.4), V(9.1, 10.4, -6.4), V(9.4, 10.9, -8.6)], D.muzai);

    var kari = api.pipe('kari', [V(TANK.x1, 2.7, -3.5), V(24, 2.3, -2.8), V(26.5, 1.7, -1.6), V(28, 1.3, -0.7)], D.kari, { groups: [['kariOut'], ['kariRe']] });
    api.pipe('kariOut', [kari.branchStart(0), V(29.6, 0.8, 0.5), V(30.6, 0.2, 1.5)], api.W.kariOut);
    var manki = api.pipe('manki', [V(TANK.x1, 2.3, -5.4), V(24, 1.9, -6.2), V(26.5, 1.4, -7.2), V(28, 1.0, -7.8)], D.manki + D.ichibu, { groups: [['mankiOut'], ['mankiRe']] });
    api.pipe('mankiOut', [manki.branchStart(0), V(29.7, 0.4, -7.6), V(30.8, -0.2, -7.2)], api.W.mankiOut);
    var MERGE = V(28.6, 2.0, -11.6);
    api.pipe('retA', [kari.branchStart(1), V(29.6, 1.7, -3.2), V(29.8, 1.9, -8), MERGE], api.W.kariRe);
    api.pipe('retB', [manki.branchStart(1), V(28.9, 1.4, -9.6), MERGE], api.W.mankiRe);
    api.pipe('loop', [MERGE, V(25, 2.6, -13.6), V(12, 4.6, -14.6), V(-4, 8, -14.4), V(-16, 11.4, -11.6), V(-21.6, 13.6, -6), V(-22.3, 14.0, -1.5), V(-22.3, 13.4, 0)], loopW);

    /* 水槽からの出所。再入の割合だけ、入口の水槽へ戻す */
    api.release('tank', { n: D.kari, variants: [
      { p: 1 - D.reKari, route: ['kari', 'kariOut'], end: 'fall', key: 'kariOut', tag: 'kari' },
      { p: D.reKari, route: ['kari', 'retA', 'loop'], end: 'absorb:src', key: 'kariRe', tag: 're' }] });
    api.release('tank', { n: D.manki, variants: [
      { p: 1 - D.reManki, route: ['manki', 'mankiOut'], end: 'fall', key: 'mankiOut', tag: 'manki' },
      { p: D.reManki, route: ['manki', 'retB', 'loop'], end: 'absorb:src', key: 'mankiRe', tag: 're' }] });
    api.release('tank', { n: D.ichibu, variants: [{ p: 1, route: ['manki', 'mankiOut'], end: 'fall', key: 'mankiOut', tag: 'manki' }] });

    api.rings(['nonpros', 'family', 'ryaku', 'yuyo', 'other', 'muzai', 'kariOut', 'mankiOut', 'jikkei', 'loop']);
    api.gate('ryaku', ryaku.sNear(GATE_PT)); api.gate('kohanA');
    api.chamber(main.end, main.r * 1.12); api.chamber(kohanB.end, kohanB.r * 1.5);
    api.chamber(kari.end, kari.r * 1.6); api.chamber(manki.end, manki.r * 1.6); api.chamber(MERGE, 0.24);

    /* ラベル */
    var P = api.pipes, above = api.above;
    api.label({ pos: V(-22.3, 14.6, 1.2), name: '検察の終局処理（延べ）', value: fmt(D.total), unit: '人', detail: '1年間に検察が処理した人数。事件単位の延べ人員で、少年を含みます。', tags: ['nonpros', 'family', 'fine', 'ryakuDiff', 'yuyo', 'jikkei', 'other', 'muzai', 'kohanDiff'], pri: 0 });
    api.label({ pos: above(P.nonpros), name: '不起訴', value: fmt(D.nonpros), unit: '人', detail: '全体の' + pct(D.nonpros) + '。うち起訴猶予が' + fmt(D.kisoYuyo) + '人。', col: 'g1', tags: ['nonpros'], pri: 1 });
    api.label({ pos: above(P.family), name: '家庭裁判所送致', value: fmt(D.family), unit: '人', detail: '全体の' + pct(D.family) + '。少年の手続きへ進みます。', col: 'g1', tags: ['family'], pri: 7 });
    api.label({ pos: above(P.ryaku), name: '罰金・科料', value: fmt(D.fine), unit: '人', detail: '略式請求は' + fmt(D.ryaku) + '人（延べ）。確定した罰金は156,550人、科料は1,235人。', col: 'g2', tags: ['fine'], pri: 2 });
    api.label({ pos: V(-3.8, 10.8, -2.5), name: '公判請求', value: fmt(D.kohan), unit: '人', detail: '全体の' + pct(D.kohan) + '。公開の法廷での審理を求める起訴です。', tags: ['yuyo', 'jikkei', 'other', 'muzai', 'kohanDiff'], pri: 6 });
    api.label({ pos: V(2.4, 10.2, -3.1), name: '数え方の継ぎ目', detail: 'ここから先は裁判が確定した人数です。検察の延べ人員とは数が合わず、差は' + fmt(D.kohanDiff + D.ryakuDiff) + '。この図では公判に' + fmt(D.kohanDiff) + '、略式に' + fmt(D.ryakuDiff) + 'を割り振り、灰色の粒をここで消しています。', col: 'etc', tags: ['kohanDiff', 'ryakuDiff'], pri: 11 });
    api.label({ pos: above(P.yuyo), name: '全部執行猶予', value: fmt(D.yuyo), unit: '人', detail: 'うち保護観察付きは1,496人。', col: 'g2', tags: ['yuyo'], pri: 4 });
    api.label({ pos: above(P.muzai, 0.8), name: '無罪', value: fmt(D.muzai), unit: '人', detail: '1粒に満たない人数です。約1分に1粒だけ流れます。', col: 'acq', tags: ['muzai'], pri: 5 });
    api.label({ pos: above(P.other, 0.5), name: 'その他', value: fmt(D.other), unit: '人', detail: '免訴、公訴棄却、管轄違い、刑の免除。', col: 'etc', tags: ['other'], pri: 12 });
    api.label({ pos: V(21.2, 7.2, -4.5), name: '刑事施設に入所', value: fmt(D.nyusho), unit: '人', detail: '実刑などの確定は' + fmt(D.jikkei) + '人（有期15,221、無期10、死刑2、拘留1）。水槽の中は受刑者 約' + (D.stock / 10000).toFixed(1) + '万人（令和7年の1日平均）。', col: 'g3', tags: ['jikkei'], pri: 3 });
    api.label({ pos: above(P.kariOut), name: '仮釈放', value: fmt(D.kari), unit: '人', detail: '2年以内に再入するのは9.6%。', col: 'g3', tags: ['kari'], pri: 8 });
    api.label({ pos: above(P.mankiOut), name: '満期釈放', value: fmt(D.manki), unit: '人', detail: '2年以内に再入するのは20.8%。ほかに一部執行猶予の実刑部分の刑期終了が112人。', col: 'g3', tags: ['manki'], pri: 9 });
    api.label({ pos: V(-16, 12.9, -11.6), name: '2年以内に再入', value: '9.6〜20.8', unit: '%', detail: '仮釈放は9.6%、満期釈放は20.8%（令和5年に出所した人）。入口の水槽へ戻します。', col: 'g3', tags: ['re'], pri: 10 });
  }
});
})();
