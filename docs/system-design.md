# システムデザイン概要

## 全体構成
- ブラウザ上で動作する単一ページアプリケーション。ビルドツールは後述のタスクで決定する（想定: Vite + ES Modules）。
- 描画と入力は Canvas API + `requestAnimationFrame` を用いた独自ループで制御。
- アプリケーションは `AppShell` → `ScreenManager` → 各 `Screen`（Title, Play, Result, Settings を想定）という階層に分割。

```
index.html
 └─ AppShell
     ├─ ScreenManager
     │   ├─ TitleScreen
     │   ├─ PlayScreen
     │   └─ ResultScreen
     └─ ServiceRegistry
         ├─ AssetLoader
         ├─ AudioBus
         ├─ InputController
         └─ SaveManager
```

## モジュール構成
- `core/`
  - `game-loop.ts`: 固定タイムステップループ処理。
  - `screen-manager.ts`: 画面遷移とライフサイクル管理（`onEnter`, `update`, `render`, `onExit`）。
  - `input.ts`: キーボード状態管理（観測者パターンでイベント発火）。
  - `random.ts`: シード付き乱数生成器（将来のリプレイ・教材化に備えて導入）。
- `maze/`
  - `maze-generator.ts`: 再帰的バックトラック + ループ挿入ロジック。`generate(options)` で `MazeData` を返却。
  - `maze-utils.ts`: BFSによる距離マップ、ゴール決定、敵初期位置候補計算。
- `entities/`
  - `player.ts`: 位置・速度・ステータス効果を管理。入力ストリームを受けて移動ベクトルを生成。
  - `enemy.ts`: ベースクラスと `PatrolEnemy`, `ChaserEnemy` のサブクラス。迷路のナビゲーションを参照。
  - `star.ts`: 星アイテムの種類（スコア、スピード、視界制限）と取得処理。
- `systems/`
  - `collision.ts`: タイルベース衝突判定ヘルパー。
  - `audio-bus.ts`: BGM・SEをタグ単位で再生、フェード制御。
  - `ui-overlay.ts`: HUD描画、タイマー、エフェクト。
  - `particle-system.ts`: 星取得時のキラキラ演出等。
- `state/`
  - `game-state.ts`: 難易度、スコア、ライフ、残り時間、星の状態を持つ。
  - `difficulty-presets.ts`: 難易度設定を表形式で提供。
  - `save-manager.ts`: `localStorage` を用いたハイスコア保持。

## データフロー
1. `AppShell` 起動時に `AssetLoader` が画像・音源をプリロード。ロード完了後 `ScreenManager` へ通知。
2. `TitleScreen` で難易度選択 → `PlayScreen` に遷移。
3. `PlayScreen` は `MazeGenerator` で迷路生成し、`GameState` をリセット。`GameLoop` が `update` と `render` を定期呼び出し。
4. `update` フェーズでは `Player`, `Enemies`, `Stars`, `TimerSystem` が `GameState` を更新。終了条件に応じて `ResultScreen` へ遷移。
5. `ResultScreen` はハイスコア保存を行い、リプレイまたはタイトルへの戻りを提供。

## 画面遷移ステートマシン
- `Title` → `Play` → `Result`
- `Result` から `Title` へ戻るか、そのまま `Play` で次の難易度に挑戦。
- `Settings`（オプション）で音量や操作案内を表示し `Title` に戻る。

```
Title --start--> Play --win/lose--> Result --retry--> Play
                                      └--menu--> Title
```

## アセット・リソース
- 画像: `pandasann.png`, `tileset.png`（壁・床テクスチャ）, `stars.png`（星アイコン）。
- 音源: BGM 2曲（タイトル／プレイ）、SE 4種（星取得、ダメージ、ゴール、ボタン）。
- フォント: Webフォント（例：Zen Maru Gothic）。ロードは CSS で行い、Canvas には fallback として system-ui を指定。

## パフォーマンスと拡張性
- Canvas サイズは 960×704（30×22タイル想定）を基準にし、CSS でスケーリング。Retina 対応のため `devicePixelRatio` を考慮した描画を行う。
- エンティティは最大でプレイヤー1 + 敵5 + 星20 + パーティクル。各フレームの処理は O(N) で問題なし。
- 教材化に備え、主要クラスは独立したファイルに分割し、TODOコメントやリンクを付与。

## エラーハンドリングとデバッグ
- `GameLoop` 内で `try/catch` を挟み、例外発生時に開発用オーバーレイへ表示。
- `DebugOverlay`（開発フラグで有効化）に FPS、シード値、プレイヤー座標、敵の状態を出力。
- `console.assert` を要所に挿入し、想定外の状態を検知したらログに出す。

## テスト戦略
- ユニットテスト: `MazeGenerator` の出力検証（外周が壁、通路連結性、距離マップ整合性）。
- スナップショット: 難易度プリセット JSON、設定 UI の DOM スナップショット。
- 結合テスト（将来拡張）: Playwright でキーボード入力 → 迷路クリアのフローを自動化。

この内容を基盤に、以降のタスクで具体的なモジュールと機能を実装していく。***
