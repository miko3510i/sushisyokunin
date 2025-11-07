export type MazeGrid = boolean[][];

export type MazePosition = {
  x: number;
  y: number;
};

export type MazeData = {
  width: number;
  height: number;
  grid: MazeGrid;
  start: MazePosition;
  goal: MazePosition;
  distanceMap: number[][];
};

export type MazeGenerationOptions = {
  width: number;
  height: number;
  loopFactor?: number;
  rng?: () => number;
};
