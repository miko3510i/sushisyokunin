type AudioClipConfig = {
  url: string;
  loop?: boolean;
  volume?: number;
};

export type AudioManifest = Record<string, AudioClipConfig>;

export class AudioBus {
  private readonly clips = new Map<string, HTMLAudioElement>();
  private currentBgm: HTMLAudioElement | null = null;
  private unlocked = false;

  constructor(manifest: AudioManifest) {
    Object.entries(manifest).forEach(([id, config]) => {
      const audio = new Audio(config.url);
      audio.loop = Boolean(config.loop);
      audio.preload = "auto";
      if (typeof config.volume === "number") {
        audio.volume = config.volume;
      }
      this.clips.set(id, audio);
    });
  }

  async resume(): Promise<void> {
    if (this.unlocked) return;
    this.unlocked = true;
    await Promise.all(
      [...this.clips.values()].map(async (clip) => {
        clip.muted = true;
        try {
          await clip.play();
        } catch {
          // ignore autoplay restrictions; clip remains locked until explicit play
        }
        clip.pause();
        clip.currentTime = 0;
        clip.muted = false;
      }),
    );
  }

  playBgm(id: string): void {
    const clip = this.clips.get(id);
    if (!clip) return;

    if (this.currentBgm === clip) {
      return;
    }

    this.stopBgm();

    clip.currentTime = 0;
    clip.loop = true;
    this.currentBgm = clip;
    void clip.play().catch(() => {
      // ignore autoplay rejection
    });
  }

  stopBgm(): void {
    if (!this.currentBgm) return;
    this.currentBgm.pause();
    this.currentBgm.currentTime = 0;
    this.currentBgm = null;
  }

  playSfx(id: string): void {
    const clip = this.clips.get(id);
    if (!clip) return;
    const instance = clip.cloneNode(true) as HTMLAudioElement;
    instance.loop = false;
    void instance.play().catch(() => {
      // ignore
    });
    instance.addEventListener("ended", () => {
      instance.remove();
    });
  }
}
