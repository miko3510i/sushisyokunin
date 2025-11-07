import type { Screen } from "../core/screen-manager";
import type { HighScoreRecord } from "../state/high-score";
import type { DifficultyPreset } from "../state/difficulty-presets";

type ResultPayload = {
  difficulty: DifficultyPreset;
  score: number;
  survivedTime: number;
  reason: "lives" | "timeout" | "goal";
  isHighScore: boolean;
  bestScore: HighScoreRecord | null;
};

type ResultOptions = {
  root: HTMLElement;
  onRetry: () => void;
  onTitle: () => void;
};

export class ResultScreen implements Screen<ResultPayload> {
  private element: HTMLElement | null = null;

  constructor(private readonly options: ResultOptions) {}

  enter(payload?: ResultPayload): void {
    if (!payload) {
      throw new Error("ResultScreen requires payload");
    }

    const container = document.createElement("div");
    container.className = "result-screen";
    container.innerHTML = `
      <h1>結果発表</h1>
      <p class="subtitle">${this.summarizeReason(payload.reason)}</p>
      <ul class="result-stats">
        <li><span>スコア</span><span>${payload.score.toLocaleString()}</span></li>
        <li><span>生存時間</span><span>${payload.survivedTime.toFixed(1)} 秒</span></li>
        <li><span>難易度</span><span>${payload.difficulty.label}</span></li>
        <li><span>ハイスコア</span><span>${this.describeHighScore(payload)}</span></li>
      </ul>
      <div class="result-actions">
        <button class="result-button" data-action="retry">もう一度挑戦</button>
        <button class="result-button" data-action="title">タイトルへ戻る</button>
      </div>
      <p class="hint">${payload.isHighScore ? "🎉 新記録を更新しました！" : "星を集めてハイスコア更新を目指そう！"}</p>
    `;

    container.querySelectorAll<HTMLButtonElement>(".result-button").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.dataset.action === "retry") {
          this.options.onRetry();
        } else {
          this.options.onTitle();
        }
      });
    });

    this.options.root.replaceChildren(container);
    this.options.root.classList.add("is-active");
    this.element = container;
  }

  exit(): void {
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
    this.options.root.classList.remove("is-active");
  }

  private summarizeReason(reason: "lives" | "timeout" | "goal"): string {
    if (reason === "goal") {
      return "出口に到達！次の迷宮もチャレンジしよう";
    }
    if (reason === "timeout") {
      return "時間切れ！出口を見逃した…";
    }
    return "ライフが尽きました…次は敵をかわそう！";
  }

  private describeHighScore(payload: ResultPayload): string {
    if (payload.isHighScore) {
      return `New! ${payload.score.toLocaleString()}`;
    }
    if (payload.bestScore) {
      return `${payload.bestScore.score.toLocaleString()}`;
    }
    return "未記録";
  }
}
