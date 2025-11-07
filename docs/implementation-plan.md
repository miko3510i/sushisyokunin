# 実装タスク計画

## フェーズ0: 基盤整備
1. **開発環境セットアップ**
   - Vite + TypeScript + ESLint + Prettier + Vitest を導入。
   - `src/` 配下を ES Modules で整理。`tsconfig.json` でパスエイリアスを設定。
2. **ディレクトリ初期化**
   - `src/core`, `src/maze`, `src/entities`, `src/systems`, `src/state`, `src/assets`.
   - `public/` に画像・音源を配置（現状は `pandasann.png` のみ）。

## フェーズ1: 迷路とプレイフィールの基礎
3. **MazeGenerator 実装**
   - 再帰的バックトラック、ループ挿入、距離マップ生成。
   - Vitest で単体テストを書く。
4. **PlayScreen リファクタ**
   - 現行 `main.js` を TypeScript 化し、`PlayScreen` へ分割。
   - `MazeGenerator` の出力を描画に反映、スタート／ゴールの表示を追加。

## フェーズ2: UI と難易度
5. **TitleScreen & ScreenManager**
   - 難易度ボタン（Easy/Normal/Hard）を実装。Canvasサイズのレスポンシブ調整。
6. **HUD & タイマー**
   - スコア・タイマー・ライフを画面上部に描画。フォント読み込み対応。

## フェーズ3: ゲームロジック拡張
7. **敵AI実装**
   - パトロール（事前経路巡回）、追跡（距離マップ利用）。難易度設定に応じた生成。
8. **星アイテム**
   - 3種類の効果実装（スコア、スピードアップ、視界制限）。取得演出とSE。

## フェーズ4: 演出とサウンド
9. **AudioBus と BGM/SE**
   - ループ再生、フェードイン/アウト、効果音多重再生。
10. **演出強化**
    - パーティクル、ゴール演出、画面遷移フェード、被ダメージ点滅。

## フェーズ5: 仕上げ
11. **ResultScreen & ハイスコア保存**
    - リザルト画面、`localStorage` 対応、ランキング表示。
12. **ドキュメント・教材準備**
    - README/AGENTS を更新。教材用アウトラインの草案を追加。
13. **最終レビュー**
    - Lint/Format/テスト実行、不要ファイル削除、TODO整理。

各フェーズは順番に進め、完了ごとに動作確認（ブラウザでのプレイ、Vitest）を実施する。必要に応じてガントチャートやIssuesを切る場合は、このリストを転記して管理する。***
