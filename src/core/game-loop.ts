import { clamp } from "./math";

export type GameLoopCallbacks = {
  update: (delta: number) => void;
  render: () => void;
};

export class GameLoop {
  private lastTimestamp = performance.now();
  private rafId: number | null = null;
  private accumulator = 0;

  constructor(
    private readonly callbacks: GameLoopCallbacks,
    private readonly fixedTimeStep = 1 / 60,
    private readonly maxFrameTime = 0.25,
  ) {}

  start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (timestamp: number) => {
      const deltaSeconds = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;

      const clampedDelta = clamp(deltaSeconds, 0, this.maxFrameTime);
      this.accumulator += clampedDelta;

      while (this.accumulator >= this.fixedTimeStep) {
        this.callbacks.update(this.fixedTimeStep);
        this.accumulator -= this.fixedTimeStep;
      }

      this.callbacks.render();
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
