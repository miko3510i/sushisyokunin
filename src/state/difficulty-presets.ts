export type DifficultyId = "easy" | "normal" | "hard";

export type DifficultyPreset = {
  id: DifficultyId;
  label: string;
  description: string;
  gridSize: number;
  loopFactor: number;
  enemyCount: number;
  enemySpeed: number;
  timerSeconds: number;
  starCount: number;
  playerSpeed: number;
  lives: number;
};

export const DIFFICULTY_PRESETS: DifficultyPreset[] = [
  {
    id: "easy",
    label: "やさしい星明かり",
    description: "迷路サイズが小さく、敵もゆっくり巡回。初めての冒険向け。",
    gridSize: 15,
    loopFactor: 0.03,
    enemyCount: 1,
    enemySpeed: 70,
    timerSeconds: 120,
    starCount: 6,
    playerSpeed: 170,
    lives: 4,
  },
  {
    id: "normal",
    label: "ふつうの星霧",
    description: "迷路が広がり、追跡する敵も登場。バランスの取れた難易度。",
    gridSize: 21,
    loopFactor: 0.05,
    enemyCount: 2,
    enemySpeed: 90,
    timerSeconds: 100,
    starCount: 8,
    playerSpeed: 170,
    lives: 3,
  },
  {
    id: "hard",
    label: "きらめく迷宮",
    description: "巨大迷路で高速な敵が迫る。テクニックを磨いた人向け。",
    gridSize: 27,
    loopFactor: 0.08,
    enemyCount: 3,
    enemySpeed: 120,
    timerSeconds: 80,
    starCount: 10,
    playerSpeed: 175,
    lives: 3,
  },
];

const presetMap = new Map<DifficultyId, DifficultyPreset>(DIFFICULTY_PRESETS.map((preset) => [preset.id, preset]));

export const getDifficultyPreset = (id: DifficultyId): DifficultyPreset => {
  const preset = presetMap.get(id);
  if (!preset) {
    throw new Error(`Unknown difficulty: ${id}`);
  }
  return preset;
};
