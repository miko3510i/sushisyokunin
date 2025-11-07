import "./styles.css";
import { ScreenManager } from "./core/screen-manager";
import { PlayScreen } from "./screens/play-screen";
import { TitleScreen } from "./screens/title-screen";
import { ResultScreen } from "./screens/result-screen";
import { HighScoreStore } from "./state/high-score";
import { AudioBus } from "./systems/audio-bus";
import { DIFFICULTY_PRESETS, type DifficultyPreset } from "./state/difficulty-presets";

const audioBus = new AudioBus({
  "bgm-title": { url: "/audio/bgm-title.mp3", loop: true, volume: 0.5 },
  "bgm-play": { url: "/audio/bgm-play.mp3", loop: true, volume: 0.45 },
  "se-star": { url: "/audio/se-star.mp3", volume: 0.8 },
  "se-speed": { url: "/audio/se-speed.mp3", volume: 0.8 },
  "se-shadow": { url: "/audio/se-shadow.mp3", volume: 0.8 },
  "se-hit": { url: "/audio/se-hit.mp3", volume: 0.9 },
  "se-gameover": { url: "/audio/se-gameover.mp3", volume: 0.9 },
  "se-timeout": { url: "/audio/se-timeout.mp3", volume: 0.9 },
  "se-goal": { url: "/audio/se-goal.mp3", volume: 0.9 },
  "ui-confirm": { url: "/audio/ui-confirm.mp3", volume: 0.7 },
});

const canvas = document.getElementById("gameCanvas") as HTMLCanvasElement | null;
const fpsEl = document.getElementById("fpsCounter");
const posEl = document.getElementById("position");
const mazeSizeEl = document.getElementById("mazeSize");
const livesEl = document.getElementById("lives");
const scoreEl = document.getElementById("score");
const timerEl = document.getElementById("timer");
const overlayRoot = document.getElementById("screenOverlay");

if (!canvas || !fpsEl || !posEl || !mazeSizeEl || !livesEl || !scoreEl || !timerEl || !overlayRoot) {
  throw new Error("初期化に必要なDOM要素が見つかりません");
}

const screenManager = new ScreenManager();
const highScores = new HighScoreStore();
let lastDifficulty: DifficultyPreset = DIFFICULTY_PRESETS[0];
let playScreen: PlayScreen | null = null;

const titleScreen = new TitleScreen({
  root: overlayRoot,
  audioBus,
  onStart: (preset) => {
    isPlaying = true;
    lastDifficulty = preset;
    screenManager.show(playScreen!, { difficulty: preset });
  },
});

const resultScreen = new ResultScreen({
  root: overlayRoot,
  onRetry: () => {
    isPlaying = true;
    screenManager.show(playScreen!, { difficulty: lastDifficulty });
  },
  onTitle: () => {
    isPlaying = false;
    screenManager.show(titleScreen);
  },
});

let isPlaying = false;

playScreen = new PlayScreen(
  canvas,
  {
    fps: fpsEl,
    position: posEl,
    mazeSize: mazeSizeEl,
    lives: livesEl,
    score: scoreEl,
    timer: timerEl,
  },
  audioBus,
  {
    onRunComplete: (reason, summary) => {
      isPlaying = false;
      lastDifficulty = summary.difficulty;
      const isHighScore = highScores.maybeUpdate({
        difficultyId: summary.difficulty.id,
        score: summary.score,
        timestamp: Date.now(),
      });
      const best = highScores.get(summary.difficulty.id);
      screenManager.show(resultScreen, {
        difficulty: summary.difficulty,
        score: summary.score,
        survivedTime: summary.survivedTime,
        reason,
        isHighScore,
        bestScore: best,
      });
    },
  },
);

screenManager.show(titleScreen);

const handleEscape = (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    if (isPlaying) {
      isPlaying = false;
    }
    screenManager.show(titleScreen);
  }
};

window.addEventListener("keydown", handleEscape);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.removeEventListener("keydown", handleEscape);
    playScreen?.dispose();
  });
}
