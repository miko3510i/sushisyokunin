import type { MazePosition } from "../maze/types";

const TILE_SIZE = 32;

export type StarKind = "score" | "speed" | "shadow";

export type StarConfig = {
  kind: StarKind;
  tile: MazePosition;
};

export class Star {
  readonly kind: StarKind;
  private active = true;
  private readonly position: { x: number; y: number };
  readonly radius = TILE_SIZE * 0.25;

  constructor(config: StarConfig) {
    this.kind = config.kind;
    this.position = {
      x: config.tile.x * TILE_SIZE + TILE_SIZE / 2,
      y: config.tile.y * TILE_SIZE + TILE_SIZE / 2,
    };
  }

  getPosition(): { x: number; y: number } {
    return this.position;
  }

  isActive(): boolean {
    return this.active;
  }

  consume(): void {
    this.active = false;
  }
}
