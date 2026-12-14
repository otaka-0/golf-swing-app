# ゴルフスイング解析アプリ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** iPhoneのSafariで、自分とお手本のスロー動画を骨格線つきで並べ、4つの指標を比較できるWebアプリを作る。

**Architecture:** ビルド不要の静的サイト（HTML＋ESモジュール）。計算部分（局面検出・指標・時間合わせ）は純粋関数に分けてNodeでテストし、MediaPipe・Canvas・IndexedDBに触る部分は薄いラッパーに閉じ込める。

**Tech Stack:** HTML/CSS/JavaScript（ESモジュール）、MediaPipe Tasks Vision `PoseLandmarker`（CDN: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision`）、IndexedDB、テストは `node --test`（Node 22、追加パッケージなし）。

**Spec:** `docs/2026-12-14-golf-swing-app-design.md`

## Global Constraints

- 動画・結果はすべて端末内で処理・保存。外部へ送信しない（MediaPipeのモデル取得のみCDNから）
- 対象ブラウザ：iPhone Safari（縦画面、幅375px基準）
- 画面の文言は日本語
- 数値の近くに「2D映像からの目安です」と常に表示する
- npmパッケージは使わない（ネットワーク制限のため）。テストは `node --test tests/`

## 共通データ型（全タスク共通）

- `Point = {x: number, y: number}` 正規化座標（0〜1、yは下向き）
- `Frame = {t: number, lm: Point[] | null}` `t`は秒、`lm`はMediaPipe 33点（人物未検出は`null`）
- 使うランドマーク番号：鼻0、左肩11、右肩12、左手首15、右手首16、左腰23、右腰24
- `Phases = {address: number, top: number, impact: number, finish: number}` 各値はframes配列の添字
- `Metrics = {tempoRatio: number, headSway: number, spineChange: number, xFactor: number}`

## Review Focus

1. 途中のフレームで人物が検出されない（`lm: null`）→ 前後から補間して解析を続ける（Task 1）
2. スイングが写っていない動画（トップが見つからない）→ 例外を投げず「スイングを検出できませんでした」と表示（Task 1・Task 5）
3. お手本が未登録 → 自分の動画と数値だけ表示し、比較欄は「お手本を登録してください」（Task 5）
4. 長い240fps動画で処理が重い → 解析は1/60秒間隔に間引き、進捗%を表示（Task 4）
5. 端末の保存容量不足でお手本を保存できない → エラーを捕まえて「保存できませんでした」と表示し、アプリは続行（Task 3）

---

### Task 1: 局面検出（phases.js）

**Files:**
- Create: `src/phases.js`
- Test: `tests/phases.test.js`, `tests/fixtures.js`（合成スイングを作るヘルパー）

**Interfaces:**
- Produces: `fillGaps(frames: Frame[]): Frame[]` / `detectPhases(frames: Frame[]): Phases | null`
- `tests/fixtures.js` は `makeSwing({fps, addressSec, backSec, downSec, followSec}): Frame[]` を提供（手首の高さが 静止→上昇→下降→再上昇 する合成データ。肩・腰・鼻も含む）

**アルゴリズム（両手首yの平均 = `hy` を使う。左右打ちどちらでも動く）:**
- top：`hy` が最小のフレーム（動画全体の前半2/3の中で）
- address：topより前で、`|hy - hy[0]| < 0.02` を満たす最後のフレーム
- impact：topより後で、初めて `hy >= hy[address] - 0.02` になるフレーム
- finish：impactより後で `hy` が最小のフレーム
- top・impactが見つからない、または top − address の動きが 0.1 未満なら `null`

- [ ] **Step 1: テストを書く**
  - `detectPhases` on `makeSwing({fps:60, addressSec:1, backSec:0.9, downSec:0.3, followSec:1})` → address≈60、top≈114、impact≈132（各±2フレーム）
  - 静止だけの動画（手首が動かない） → `null`
  - 途中10フレームを `lm:null` にした動画で `fillGaps` → 全フレームに `lm` があり、その後 `detectPhases` が同じ結果
- [ ] **Step 2: `node --test tests/phases.test.js` → FAIL（モジュールなし）**
- [ ] **Step 3: `src/phases.js` を実装**（fillGapsは前後の有効フレームの線形補間、先頭・末尾は最寄りの値をコピー）
- [ ] **Step 4: `node --test tests/phases.test.js` → PASS**
- [ ] **Step 5: Commit** `git add src/phases.js tests/ && git commit -m "スイング局面の検出"`

### Task 2: 指標計算と比較（metrics.js）

**Files:**
- Create: `src/metrics.js`
- Test: `tests/metrics.test.js`

**Interfaces:**
- Consumes: `Frame`, `Phases`, `makeSwing`
- Produces: `computeMetrics(frames: Frame[], p: Phases): Metrics` / `compareMetrics(mine: Metrics, model: Metrics): {key: string, mine: number, model: number, level: "good"|"warn"|"bad"}[]` / `alignTime(mine: Phases, model: Phases, framesMine: Frame[], framesModel: Frame[], u: number): {tMine: number, tModel: number}`

**計算式:**
- `tempoRatio` = (t[top] − t[address]) ÷ (t[impact] − t[top])
- `headSway` = address〜impactの間の鼻xの最大移動量 ÷ addressでの肩幅（左右肩のx距離）。単位は「肩幅の何倍」
- `spineChange` = impactの前傾角 − addressの前傾角（度）。前傾角 = 腰中点→肩中点ベクトルと鉛直のなす角
- `xFactor` = 肩回転 − 腰回転（度）。各回転 = `acos(clamp(topでの幅 ÷ addressでの幅, 0, 1))`
- `compareMetrics` の判定：差の絶対値 ÷ |お手本の値| が 10%以内 good、25%以内 warn、それ超 bad（お手本値が0付近 <1e-6 のときは差の絶対値 0.05 以内を good）
- `alignTime`：`u`（0〜4）の整数部で区間（0:開始→address、1:address→top、2:top→impact、3:impact→finish）、小数部で区間内の割合を決め、両動画で同じ割合の時刻を返す

- [ ] **Step 1: テストを書く**
  - `makeSwing` の backSec:0.9/downSec:0.3 → `tempoRatio` が 3.0±0.1
  - 鼻を肩幅の0.2倍だけ横に動かした合成データ → `headSway` 0.2±0.02
  - `compareMetrics({tempoRatio:3.3,…},{tempoRatio:3.0,…})` の tempoRatio → `"good"`、3.9 → `"bad"`
  - `alignTime(..., u=2.5)` → 両方ともtopとimpactのちょうど中間の時刻
- [ ] **Step 2: `node --test tests/metrics.test.js` → FAIL**
- [ ] **Step 3: `src/metrics.js` を実装**
- [ ] **Step 4: `node --test tests/` → 全PASS**
- [ ] **Step 5: Commit** `git commit -m "指標計算とお手本比較"`

### Task 3: 端末内保存（storage.js）

**Files:**
- Create: `src/storage.js`

**Interfaces:**
- Produces: `saveModel({video: Blob, frames: Frame[], phases: Phases, metrics: Metrics}): Promise<boolean>` / `loadModel(): Promise<object|null>` / `addHistory({date: string, metrics: Metrics}): Promise<boolean>` / `listHistory(): Promise<{date, metrics}[]>`（新しい順）
- IndexedDB名 `golf-swing`、ストア `model`（キー固定 `"current"`）と `history`（自動採番）
- 保存失敗時は例外を投げず `false` を返す（Review Focus 5）

- [ ] **Step 1: 実装**（IndexedDBはNodeにないため単体テストなし。Task 6のブラウザ確認で検証）
- [ ] **Step 2: Commit** `git commit -m "お手本と履歴の端末内保存"`

### Task 4: 骨格推定と描画（pose.js, draw.js）

**Files:**
- Create: `src/pose.js`, `src/draw.js`

**Interfaces:**
- Produces: `extractFrames(video: HTMLVideoElement, onProgress: (pct: number) => void): Promise<Frame[]>` / `drawSkeleton(ctx: CanvasRenderingContext2D, lm: Point[], w: number, h: number, color: string): void`
- `extractFrames`：`PoseLandmarker`（`pose_landmarker_lite`、`runningMode: "VIDEO"`、GPU不可ならCPU）で、動画を1/60秒刻みでシークして推定（Review Focus 4）
- `drawSkeleton`：肩・肘・手首・腰・膝・足首を線で結び、鼻に点。線幅3px

- [ ] **Step 1: 実装**
- [ ] **Step 2: Commit** `git commit -m "骨格推定と描画"`

### Task 5: 画面（index.html, app.js, style.css）

**Files:**
- Create: `index.html`, `src/app.js`, `style.css`, `manifest.json`

**画面構成（上から）:**
1. ボタン2つ「自分の動画を選ぶ」「お手本を登録」（`<input type="file" accept="video/*">`）
2. 左右2分割の動画＋骨格Canvas（お手本未登録なら自分だけ全幅、右側に「お手本を登録してください」）
3. スライダー（0〜4、刻み0.01）と、局面ボタン「アドレス／トップ／インパクト／フィニッシュ」
4. 数値カード4枚（項目名・自分・お手本・色：good緑 warn黄 bad赤）と「2D映像からの目安です」
5. 「履歴」：日付と4指標の一覧
- 解析中は「解析中… 45%」を表示。`detectPhases` が `null` なら「スイングを検出できませんでした。撮り方を確認してください」（Review Focus 2）

**Interfaces:**
- Consumes: Task 1〜4 の全関数

- [ ] **Step 1: 実装**
- [ ] **Step 2: Commit** `git commit -m "画面を組み立て"`

### Task 6: 動作確認と公開

- [ ] **Step 1:** `node --test tests/` → 全PASS
- [ ] **Step 2:** PCのブラウザで、手持ちのスイング動画（またはサンプル動画）を読み込み、骨格線・数値・スライダー同期・お手本保存・再読み込み後の復元を確認
- [ ] **Step 3:** Claudeの公開ページとして出し、iPhone Safariで開いて同じ確認をしてもらう
- [ ] **Step 4:** 問題なければGitHubにリポジトリを作り、GitHub Pagesで公開（takaoさんと一緒に手順を進める）
