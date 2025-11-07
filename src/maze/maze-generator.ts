import { clamp } from "../core/math";

import type { MazeData, MazeGenerationOptions, MazeGrid, MazePosition } from "./types";

const DIRECTIONS: MazePosition[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

const ensureOdd = (value: number): number => {
  const rounded = Math.max(5, Math.floor(value));
  return rounded % 2 === 0 ? rounded + 1 : rounded;
};

const defaultOptions: Required<Pick<MazeGenerationOptions, "loopFactor">> = {
  loopFactor: 0.05,
};

export class MazeGenerator {
  generate(options: MazeGenerationOptions): MazeData {
    const width = ensureOdd(options.width);
    const height = ensureOdd(options.height);
    const loopFactor = options.loopFactor ?? defaultOptions.loopFactor;
    const rng = options.rng ?? Math.random;

    const grid = this.initializeGrid(width, height);
    this.carveMaze(grid, { x: 1, y: 1 }, rng);
    this.insertLoops(grid, loopFactor, rng);

    const start: MazePosition = { x: 1, y: 1 };
    const distanceMap = this.buildDistanceMap(grid, start);
    const goal = this.findFarthestPoint(distanceMap, start);

    return { width, height, grid, start, goal, distanceMap };
  }

  private initializeGrid(width: number, height: number): MazeGrid {
    return Array.from({ length: height }, () =>
      Array.from({ length: width }, () => true),
    );
  }

  private carveMaze(grid: MazeGrid, start: MazePosition, rng: () => number): void {
    type StackEntry = { x: number; y: number };
    const stack: StackEntry[] = [start];
    grid[start.y][start.x] = false;

    const randomizeDirections = (): MazePosition[] => {
      const dirs = [...DIRECTIONS];
      for (let i = dirs.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
      }
      return dirs;
    };

    while (stack.length > 0) {
      const current = stack[stack.length - 1];
      const directions = randomizeDirections();
      let carved = false;

      for (const dir of directions) {
        const nextX = current.x + dir.x * 2;
        const nextY = current.y + dir.y * 2;

        if (this.isInside(grid, nextX, nextY) && grid[nextY][nextX]) {
          grid[current.y + dir.y][current.x + dir.x] = false;
          grid[nextY][nextX] = false;
          stack.push({ x: nextX, y: nextY });
          carved = true;
          break;
        }
      }

      if (!carved) {
        stack.pop();
      }
    }
  }

  private insertLoops(grid: MazeGrid, loopFactor: number, rng: () => number): void {
    const totalCells = grid.length * grid[0].length;
    const openings = clamp(Math.floor(totalCells * clamp(loopFactor, 0, 0.2)), 0, totalCells);

    let created = 0;
    const height = grid.length;
    const width = grid[0].length;

    while (created < openings) {
      const x = 1 + Math.floor(rng() * (width - 2));
      const y = 1 + Math.floor(rng() * (height - 2));

      if (!grid[y][x]) continue; // already passage

      let adjacentPassages = 0;
      for (const dir of DIRECTIONS) {
        const nx = x + dir.x;
        const ny = y + dir.y;
        if (this.isInside(grid, nx, ny) && !grid[ny][nx]) {
          adjacentPassages += 1;
        }
      }

      if (adjacentPassages >= 2) {
        grid[y][x] = false;
        created += 1;
      }
    }
  }

  private buildDistanceMap(grid: MazeGrid, start: MazePosition): number[][] {
    const height = grid.length;
    const width = grid[0].length;
    const distanceMap = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => Number.POSITIVE_INFINITY),
    );
    const queue: MazePosition[] = [];

    distanceMap[start.y][start.x] = 0;
    queue.push(start);

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) continue;
      const currentDistance = distanceMap[current.y][current.x];

      for (const dir of DIRECTIONS) {
        const nx = current.x + dir.x;
        const ny = current.y + dir.y;
        if (!this.isInside(grid, nx, ny) || grid[ny][nx]) continue;

        if (distanceMap[ny][nx] === Number.POSITIVE_INFINITY) {
          distanceMap[ny][nx] = currentDistance + 1;
          queue.push({ x: nx, y: ny });
        }
      }
    }

    return distanceMap;
  }

  private findFarthestPoint(distanceMap: number[][], start: MazePosition): MazePosition {
    let farthest = start;
    let maxDistance = -Infinity;

    for (let y = 0; y < distanceMap.length; y += 1) {
      for (let x = 0; x < distanceMap[0].length; x += 1) {
        const distance = distanceMap[y][x];
        if (Number.isFinite(distance) && distance > maxDistance) {
          maxDistance = distance;
          farthest = { x, y };
        }
      }
    }

    return farthest;
  }

  private isInside(grid: MazeGrid, x: number, y: number): boolean {
    return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length;
  }
}
