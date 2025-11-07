const STORAGE_KEY = "star-maze-highscores";

export type HighScoreRecord = {
  difficultyId: string;
  score: number;
  timestamp: number;
};

type HighScoreTable = Record<string, HighScoreRecord>;

export class HighScoreStore {
  private table: HighScoreTable;

  constructor() {
    this.table = this.load();
  }

  get(difficultyId: string): HighScoreRecord | null {
    return this.table[difficultyId] ?? null;
  }

  maybeUpdate(record: HighScoreRecord): boolean {
    const existing = this.table[record.difficultyId];
    if (!existing || record.score > existing.score) {
      this.table[record.difficultyId] = record;
      this.save();
      return true;
    }
    return false;
  }

  private load(): HighScoreTable {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as HighScoreTable;
      return parsed ?? {};
    } catch {
      return {};
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.table));
    } catch {
      // ignore storage failure
    }
  }
}
