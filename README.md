# 3D Sankey Diagram

サンキーダイアグラムを3Dの水路として描き直す習作です。透明な管の中を粒が流れ、量を「太さ」と「粒の数」の両方で見せます。貯まっている量は水槽で、戻ってくる流れは奥の管で描きます。

公開ページ: https://3d-sankey-diagram.structure-and-representation.com/

## テーマ

ページ上部のボタンで切り替えます。URLの末尾（`#keiji` など）でも指定できます。

| テーマ | 内容 | 1粒 | 数字の年 |
|---|---|---|---|
| 刑事司法（`#keiji`） | 検察が1年間に処理した約78万人（延べ）が、どこで流れを離れるか | 100人 | 令和6年 |
| 炭素収支（`#carbon`） | 人間の活動で出たCO2が、大気・海・陸のどこへ行くか | 2,000万トン | 2025年 |
| プラスチック（`#plastic`） | 日本のプラスチックの生産から、使用、排出、処理処分まで | 2,000トン | 2024年 |

## 見かた

- 管の断面積は、年あたりの量に比例します。1年分が60秒で流れます。
- 粒の色は、テーマごとに凡例で示しています。色相は3〜4つに絞り、明るさをそろえています。
- 視点は「斜め・横・真上・入口から・寄り」のプリセットで切り替えられます。縦長の画面の「真上」は、入口を上にして流れを縦に見せます。
- ラベルや凡例を押すと、その行き先の粒だけが残ります。

## ファイル

ビルドは不要です。`index.html` をサーバーに置けば動きます。three.js（r128）とOrbitControls、Webフォントは外部から読み込みます。

- `index.html`：ページの枠とスタイル
- `engine.js`：管・水槽・粒・ラベル・視点を受け持つ共通の仕組み
- `datasets/*.js`：テーマごとの定義。数値、出典、注意書き、配管の形、ラベルを1ファイルにまとめています

### 紙の版（`paper.html`）

同じデータと配置を、紙を切って折った模型として描き直した版です。公開ページ: https://3d-sankey-diagram.structure-and-representation.com/paper.html

- 管は紙を U 字に折った樋、水槽は窓を切り抜いた紙の箱、粒は色紙の円盤です。樋は平らなので、帯の幅が量に比例します。
- 部品はページから順に起き上がり、そのときに紙の音が鳴ります（ボタンを押したあと）。「映像で見る」は4ショット・24秒のカメラ台本です。
- 「図版（色そのまま）」に切り替えると、ぼかしと色補正を外して描きます。
- `paper.html`：ページの枠とスタイル（データセットは `datasets/*.js` を共用）
- `paper-engine.js`：`engine.js` のシミュレーションをそのまま使い、描画だけを紙の部品に置き換えた仕組み。three.js（r187）を ES modules で読み込みます
- `lib/papercraft/`：[xikhar/papercraft](https://github.com/xikhar/papercraft)（MIT）の紙の材質・影・レンズ・動き・音の部品。ライセンスは同じフォルダの `LICENSE`

テーマを足すときは、`datasets/` にファイルを追加して `Suiro.define('名前', { ... })` で登録し、`index.html` と `paper.html` の末尾で読み込みます。`build(api)` の中で、水槽（`api.box`）、管（`api.pipe`）、行き先（`api.fate`）、水槽からの放出（`api.release`）、ラベル（`api.label`）を宣言します。

## データ

出典と読むときの注意は、各テーマのページ右側と `datasets/*.js` にあります。

- 刑事司法：[令和7年版犯罪白書 2-1-1図](https://www.moj.go.jp/content/001455850.pdf)、[令和7年版再犯防止推進白書](https://www.moj.go.jp/hisho/saihanboushi/r07/html/ns124000.html)、[矯正統計 令和7年](https://www.moj.go.jp/content/001472580.pdf)（法務省）
- 炭素収支：[Global Carbon Budget 2026（プレプリント）](https://essd.copernicus.org/preprints/essd-2026-895)（Global Carbon Project）
- プラスチック：[マテリアルフロー図（2024年、2025年12月発行）](https://pwmi.or.jp/pdf/panf2.pdf)（プラスチック循環利用協会）
