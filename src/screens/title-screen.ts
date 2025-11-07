import type { Screen } from "../core/screen-manager";
import type { AudioBus } from "../systems/audio-bus";
import { DIFFICULTY_PRESETS, type DifficultyPreset } from "../state/difficulty-presets";

type TitleScreenOptions = {
  root: HTMLElement;
  onStart: (preset: DifficultyPreset) => void;
  audioBus: AudioBus;
};

export class TitleScreen implements Screen {
  private currentElement: HTMLElement | null = null;

  constructor(private readonly options: TitleScreenOptions) {}

  enter(): void {
    void (async () => {
      try {
        await this.options.audioBus.resume();
      } catch {
        // ignore autoplay errors until user interaction
      } finally {
        this.options.audioBus.playBgm("bgm-title");
      }
    })();
    const container = document.createElement("div");
    container.className = "title-screen";
    container.innerHTML = `
      <div class="title-card">
        <h1>ほしの迷宮 - Star Maze Escape!</h1>
        <p class="subtitle">難易度を選んでランダム迷路に挑戦しよう。</p>
        <div class="buttons">
          ${DIFFICULTY_PRESETS.map(
            (preset) => `
              <button class="difficulty-button" data-id="${preset.id}">
                <span class="label">${preset.label}</span>
                <span class="description">${preset.description}</span>
              </button>
            `,
          ).join("")}
        </div>
        <p class="hint">WASD / 矢印キーで移動・ESCでタイトルに戻れます。</p>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>(".difficulty-button").forEach((button) => {
      button.addEventListener("click", () => {
        const preset = DIFFICULTY_PRESETS.find((p) => p.id === button.dataset.id);
        if (!preset) return;
        void (async () => {
          await this.options.audioBus.resume();
          this.options.audioBus.playSfx("ui-confirm");
          this.options.onStart(preset);
        })();
      });
    });

    this.options.root.replaceChildren(container);
    this.currentElement = container;
    this.options.root.classList.add("is-active");
  }

  exit(): void {
    if (this.currentElement) {
      this.currentElement.remove();
      this.currentElement = null;
    }
    this.options.root.classList.remove("is-active");
  }
}
