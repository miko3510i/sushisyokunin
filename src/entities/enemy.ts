import type { MazeData, MazePosition } from "../maze/types";

type EnemyKind = "patrol" | "chaser";

type EnemyInit = {
  tile: MazePosition;
  kind: EnemyKind;
  speed: number;
};

type EnemyContext = {
  maze: MazeData;
  playerTile: MazePosition;
  playerPosition: { x: number; y: number };
  delta: number;
};

const directions: MazePosition[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

const TILE_SIZE = 32;

export class Enemy {
  readonly kind: EnemyKind;
  speed: number;
  private tile: MazePosition;
  private position: { x: number; y: number };
  private targetTile: MazePosition | null = null;
  private currentDir: MazePosition = { x: 0, y: 0 };
  private pathCooldown = 0;
  private readonly pathInterval = 0.35;

  constructor(init: EnemyInit) {
    this.kind = init.kind;
    this.speed = init.speed;
    this.tile = { ...init.tile };
    this.position = tileCenter(init.tile.x, init.tile.y);
  }

  update(context: EnemyContext): void {
    this.pathCooldown = Math.max(0, this.pathCooldown - context.delta);

    if (!this.targetTile) {
      this.targetTile = this.chooseNextTile(context);
    }

    if (this.targetTile) {
      const targetPos = tileCenter(this.targetTile.x, this.targetTile.y);
      const dx = targetPos.x - this.position.x;
      const dy = targetPos.y - this.position.y;
      const distance = Math.hypot(dx, dy);
      const step = this.speed * context.delta;

      if (distance <= step) {
        this.position = targetPos;
        const previousTile = this.tile;
        this.tile = { ...this.targetTile };
        this.currentDir = {
          x: this.tile.x - previousTile.x,
          y: this.tile.y - previousTile.y,
        };
        this.targetTile = null;
      } else if (distance > 0) {
        this.position.x += (dx / distance) * step;
        this.position.y += (dy / distance) * step;
      }
    }
  }

  getPosition(): { x: number; y: number } {
    return this.position;
  }

  getTile(): MazePosition {
    return { ...this.tile };
  }

  get radius(): number {
    return TILE_SIZE * 0.28;
  }

  private chooseNextTile(context: EnemyContext): MazePosition | null {
    if (this.kind === "chaser") {
      return this.chooseChaseTile(context);
    }
    return this.choosePatrolTile(context);
  }

  private choosePatrolTile(context: EnemyContext): MazePosition | null {
    const neighbors = walkableNeighbors(context.maze.grid, this.tile);
    if (neighbors.length === 0) return null;

    // prefer to keep direction if possible
    const forward = neighbors.find(
      (n) => n.x === this.tile.x + this.currentDir.x && n.y === this.tile.y + this.currentDir.y,
    );
    if (forward) {
      return forward;
    }

    // otherwise pick random excluding immediate backtracking
    const options = neighbors.filter(
      (n) => !(n.x === this.tile.x - this.currentDir.x && n.y === this.tile.y - this.currentDir.y),
    );
    const candidates = options.length > 0 ? options : neighbors;
    return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
  }

  private chooseChaseTile(context: EnemyContext): MazePosition | null {
    if (this.pathCooldown > 0) {
      return this.choosePatrolTile(context);
    }

    this.pathCooldown = this.pathInterval;
    const next = bfsNextStep(context.maze.grid, this.tile, context.playerTile);
    if (next) {
      return next;
    }

    return this.choosePatrolTile(context);
  }
}

const tileCenter = (tx: number, ty: number): { x: number; y: number } => ({
  x: tx * TILE_SIZE + TILE_SIZE / 2,
  y: ty * TILE_SIZE + TILE_SIZE / 2,
});

const walkableNeighbors = (grid: boolean[][], tile: MazePosition): MazePosition[] =>
  directions
    .map((dir) => ({ x: tile.x + dir.x, y: tile.y + dir.y }))
    .filter((pos) => isInside(grid, pos.x, pos.y) && !grid[pos.y][pos.x]);

const bfsNextStep = (
  grid: boolean[][],
  start: MazePosition,
  goal: MazePosition,
): MazePosition | null => {
  const width = grid[0].length;
  const height = grid.length;
  const visited: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false),
  );
  const queue: MazePosition[] = [];
  const parent = new Map<string, MazePosition>();

  const key = (pos: MazePosition): string => `${pos.x},${pos.y}`;

  queue.push(start);
  visited[start.y][start.x] = true;

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.x === goal.x && current.y === goal.y) {
      break;
    }

    for (const neighbor of walkableNeighbors(grid, current)) {
      if (visited[neighbor.y][neighbor.x]) continue;
      visited[neighbor.y][neighbor.x] = true;
      parent.set(key(neighbor), current);
      queue.push(neighbor);
    }
  }

  let step: MazePosition | null = goal;
  if (!visited[goal.y]?.[goal.x]) {
    return null;
  }

  while (step && parent.get(key(step))) {
    const previous = parent.get(key(step));
    if (previous && previous.x === start.x && previous.y === start.y) {
      return step;
    }
    step = previous ?? null;
  }

  return null;
};

const isInside = (grid: boolean[][], x: number, y: number): boolean =>
  y >= 0 && y < grid.length && x >= 0 && x < grid[0].length;
