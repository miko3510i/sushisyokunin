import pandaSpriteUrl from "../assets/pandasann.png";
import { GameLoop } from "../core/game-loop";
import { KeyboardController } from "../core/keyboard";
import type { DirectionVector } from "../core/keyboard";
import { lerp } from "../core/math";
import type { Screen } from "../core/screen-manager";
import { Enemy } from "../entities/enemy";
import { Star } from "../entities/star";
import { MazeGenerator } from "../maze/maze-generator";
import type { MazeData, MazePosition } from "../maze/types";
import type { DifficultyPreset } from "../state/difficulty-presets";
import type { AudioBus } from "../systems/audio-bus";

const TILE_SIZE = 32;

type HudElements = {
  fps: HTMLElement;
  position: HTMLElement;
  mazeSize: HTMLElement;
  lives: HTMLElement;
  score: HTMLElement;
  timer: HTMLElement;
};

type PlayerState = {
  x: number;
  y: number;
  drawRadius: number;
  hitRadius: number;
  speed: number;
};

type PlayScreenPayload = {
  difficulty: DifficultyPreset;
};

type GameEndReason = "lives" | "timeout" | "goal";

type PlayEndSummary = {
  difficulty: DifficultyPreset;
  score: number;
  survivedTime: number;
};

type PlayScreenCallbacks = {
  onRunComplete: (reason: GameEndReason, summary: PlayEndSummary) => void;
};

export class PlayScreen implements Screen<PlayScreenPayload> {
  private readonly context: CanvasRenderingContext2D;
  private readonly keyboard = new KeyboardController();
  private readonly loop: GameLoop;
  private readonly pandaSprite = new Image();
  private pandaReady = false;
  private readonly mazeGenerator = new MazeGenerator();
  private maze: MazeData | null = null;
  private difficulty: DifficultyPreset | null = null;
  private enemies: Enemy[] = [];
  private stars: Star[] = [];
  private lives = 3;
  private invincibleTimer = 0;
  private isGameOver = false;
  private remainingTime = 0;
  private score = 0;
  private speedBoostTimer = 0;
  private shadowTimer = 0;
  private basePlayerSpeed = 170;
  private totalTimeLimit = 0;
  private player: PlayerState = {
    x: TILE_SIZE * 1.5,
    y: TILE_SIZE * 1.5,
    drawRadius: TILE_SIZE * 0.38,
    hitRadius: TILE_SIZE * 0.3,
    speed: 170,
  };
  private fps = 0;
  private lastRenderTimestamp = performance.now();
  private animationTime = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly hud: HudElements,
    private readonly audioBus: AudioBus,
    private readonly callbacks: PlayScreenCallbacks,
  ) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D context is unavailable");
    this.context = context;

    this.pandaSprite.onload = () => {
      this.pandaReady = true;
    };
    this.pandaSprite.src = pandaSpriteUrl;

    this.loop = new GameLoop({
      update: (delta) => this.update(delta),
      render: () => this.render(),
    });
  }

  enter(payload?: PlayScreenPayload): void {
    if (!payload) {
      throw new Error("PlayScreen requires difficulty payload");
    }

    this.difficulty = payload.difficulty;
    this.generateMaze();
    this.lives = this.difficulty.lives;
    this.invincibleTimer = 0;
    this.isGameOver = false;
    this.hud.lives.textContent = this.lives.toString();
    this.totalTimeLimit = this.difficulty.timerSeconds;
    this.remainingTime = this.totalTimeLimit;
    this.score = 0;
    this.speedBoostTimer = 0;
    this.shadowTimer = 0;
    this.updateScoreHud();
    this.updateTimerHud();
    this.audioBus.playBgm("bgm-play");
    this.loop.start();
  }

  exit(): void {
    this.loop.stop();
    this.audioBus.stopBgm();
  }

  dispose(): void {
    this.loop.stop();
    this.keyboard.destroy();
    this.audioBus.stopBgm();
  }

  private update(delta: number): void {
    if (!this.maze) return;
    if (this.isGameOver) return;

    this.invincibleTimer = Math.max(0, this.invincibleTimer - delta);
    this.speedBoostTimer = Math.max(0, this.speedBoostTimer - delta);
    this.shadowTimer = Math.max(0, this.shadowTimer - delta);

    this.remainingTime = Math.max(0, this.remainingTime - delta);
    this.updateTimerHud();
    if (this.remainingTime === 0) {
      this.triggerGameOver("timeout");
      return;
    }

    this.player.speed = this.speedBoostTimer > 0 ? this.basePlayerSpeed + 50 : this.basePlayerSpeed;

    const input = this.keyboard.direction();
    if (input.x === 0 && input.y === 0) return;

    const normalized = this.normalizeVector(input);
    if (!normalized) return;

    const stepX = normalized.x * this.player.speed * delta;
    const stepY = normalized.y * this.player.speed * delta;

    if (!this.collides(this.player.x + stepX, this.player.y, this.player.hitRadius, this.maze.grid)) {
      this.player.x += stepX;
    }

    if (!this.collides(this.player.x, this.player.y + stepY, this.player.hitRadius, this.maze.grid)) {
      this.player.y += stepY;
    }

    this.updateEnemies(delta);
    this.checkEnemyCollisions();
    this.checkGoalReached();
    this.checkStarCollection();
  }

  private render(): void {
    if (!this.maze) return;

    const now = performance.now();
    const deltaSeconds = (now - this.lastRenderTimestamp) / 1000;
    this.lastRenderTimestamp = now;
    this.animationTime = now / 1000;

    this.fps = lerp(this.fps, 1 / (deltaSeconds || 0.0001), 0.1);
    this.hud.fps.textContent = this.fps.toFixed(0);
    this.hud.position.textContent = `${(this.player.x / TILE_SIZE).toFixed(2)}, ${(this.player.y / TILE_SIZE).toFixed(
      2,
    )}`;

    const ctx = this.context;
    ctx.save();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.drawBackground(ctx);
    this.drawMaze(ctx, this.maze.grid);
    this.drawStartMarker(ctx, this.maze.start, this.animationTime);
    this.drawGoalMarker(ctx, this.maze.goal, this.animationTime);
    this.drawStars(ctx);
    this.drawEnemies(ctx);
    this.drawPandasan(ctx, this.player.x, this.player.y, this.player.drawRadius);
    if (this.shadowTimer > 0) {
      this.drawShadowOverlay(ctx);
    }

    ctx.restore();
  }

  private normalizeVector(vec: DirectionVector): DirectionVector | null {
    const magnitude = Math.hypot(vec.x, vec.y);
    if (magnitude === 0) return null;
    return { x: vec.x / magnitude, y: vec.y / magnitude };
  }

  private drawBackground(context: CanvasRenderingContext2D): void {
    const gradient = context.createLinearGradient(0, 0, 0, this.canvas.height);
    gradient.addColorStop(0, "#131a30");
    gradient.addColorStop(1, "#0c1424");
    context.fillStyle = gradient;
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private drawMaze(context: CanvasRenderingContext2D, grid: boolean[][]): void {
    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < grid[row].length; col += 1) {
        if (!grid[row][col]) continue;

        const x = col * TILE_SIZE;
        const y = row * TILE_SIZE;

        context.fillStyle = "#2a3251";
        context.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        context.strokeStyle = "rgba(255, 255, 255, 0.08)";
        context.lineWidth = 2;
        context.strokeRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      }
    }
  }

  private drawStartMarker(context: CanvasRenderingContext2D, start: MazeData["start"], phase: number): void {
    const x = start.x * TILE_SIZE + TILE_SIZE / 2;
    const y = start.y * TILE_SIZE + TILE_SIZE / 2;
    const coreRadius = TILE_SIZE * 0.28;
    const glowRadius = coreRadius * (1.6 + 0.1 * Math.sin(phase * 2));

    context.save();
    const glow = context.createRadialGradient(x, y, coreRadius * 0.2, x, y, glowRadius);
    glow.addColorStop(0, "rgba(125, 214, 255, 0.9)");
    glow.addColorStop(1, "rgba(125, 214, 255, 0.05)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, glowRadius, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "rgba(111, 204, 255, 0.95)";
    context.beginPath();
    context.arc(x, y, coreRadius, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "rgba(111, 204, 255, 0.95)";
    context.setLineDash([4, 4]);
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, coreRadius * 1.35, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);

    const labelY = Math.max(20, y - coreRadius - 8);
    context.fillStyle = "#7ed8ff";
    context.font = `${TILE_SIZE * 0.32}px "Zen Maru Gothic", system-ui`;
    context.textAlign = "center";
    context.textBaseline = "bottom";
    context.fillText("START", x, labelY);
    context.restore();
  }

  private drawGoalMarker(context: CanvasRenderingContext2D, goal: MazeData["goal"], phase: number): void {
    const x = goal.x * TILE_SIZE + TILE_SIZE / 2;
    const y = goal.y * TILE_SIZE + TILE_SIZE / 2;
    const ringRadius = TILE_SIZE * 0.3;
    const glowRadius = ringRadius * (1.7 + 0.15 * Math.sin(phase * 3));

    context.save();
    const gradient = context.createRadialGradient(x, y, ringRadius * 0.2, x, y, glowRadius);
    gradient.addColorStop(0, "rgba(255, 230, 160, 0.95)");
    gradient.addColorStop(1, "rgba(255, 191, 117, 0.05)");
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, glowRadius, 0, Math.PI * 2);
    context.fill();

    context.lineWidth = 4;
    context.strokeStyle = "rgba(255, 203, 107, 0.95)";
    context.beginPath();
    context.arc(x, y, ringRadius, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = "#ffefc0";
    context.font = `${TILE_SIZE * 0.32}px "Zen Maru Gothic", system-ui`;
    context.textAlign = "center";
    context.textBaseline = "top";
    context.fillText("GOAL", x, y + ringRadius + 6);
    context.restore();
  }

  private drawPandasan(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
    const aspect = this.pandaSprite.width && this.pandaSprite.height
      ? this.pandaSprite.height / this.pandaSprite.width
      : 1.5;
    const displayWidth = radius * 2;
    const displayHeight = displayWidth * aspect;
    const offsetY = displayHeight * 0.28;

    if (this.invincibleTimer > 0) {
      context.save();
      const blink = Math.sin(performance.now() / 80) > 0 ? 0.4 : 0.7;
      context.globalAlpha = blink;
      this.drawPandasanSprite(context, x, y, displayWidth, displayHeight, offsetY, radius);
      context.restore();
      return;
    }

    this.drawPandasanSprite(context, x, y, displayWidth, displayHeight, offsetY, radius);
  }

  private drawPandasanSprite(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    displayWidth: number,
    displayHeight: number,
    offsetY: number,
    baseRadius: number,
  ): void {
    if (this.pandaReady) {
      context.drawImage(
        this.pandaSprite,
        x - displayWidth / 2,
        y - displayHeight / 2 - offsetY,
        displayWidth,
        displayHeight,
      );
    } else {
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.arc(x, y, baseRadius, 0, Math.PI * 2);
      context.fill();
    }
  }

  private collides(nextX: number, nextY: number, radius: number, grid: boolean[][]): boolean {
    const left = nextX - radius;
    const right = nextX + radius;
    const top = nextY - radius;
    const bottom = nextY + radius;

    const minCol = Math.floor(left / TILE_SIZE);
    const maxCol = Math.floor(right / TILE_SIZE);
    const minRow = Math.floor(top / TILE_SIZE);
    const maxRow = Math.floor(bottom / TILE_SIZE);

    if (
      minCol < 0 ||
      minRow < 0 ||
      !this.maze ||
      maxCol >= this.maze.width ||
      maxRow >= this.maze.height
    ) {
      return true;
    }

    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        if (grid[row][col]) {
          return true;
        }
      }
    }

    return false;
  }

  private resetPlayerToStart(): void {
    if (!this.maze) return;
    this.player.x = this.maze.start.x * TILE_SIZE + TILE_SIZE / 2;
    this.player.y = this.maze.start.y * TILE_SIZE + TILE_SIZE / 2;
  }

  private resizeCanvasToMaze(): void {
    if (!this.maze) return;
    this.canvas.width = this.maze.width * TILE_SIZE;
    this.canvas.height = this.maze.height * TILE_SIZE;
  }

  private generateMaze(): void {
    if (!this.difficulty) return;

    this.maze = this.mazeGenerator.generate({
      width: this.difficulty.gridSize,
      height: this.difficulty.gridSize,
      loopFactor: this.difficulty.loopFactor,
    });
    this.resetPlayerToStart();
    this.resizeCanvasToMaze();

    this.hud.mazeSize.textContent = `${this.maze.width} × ${this.maze.height}`;
    this.player.speed = this.difficulty.playerSpeed;
    this.basePlayerSpeed = this.difficulty.playerSpeed;
    this.enemies = [];
    this.stars = [];
    this.spawnEnemies();
    this.spawnStars();
  }

  private spawnEnemies(): void {
    if (!this.maze || !this.difficulty) return;

    const configs = this.buildEnemyConfigs();
    const candidates = this.collectEnemySpawnTiles();

    this.enemies = configs.map((config) => {
      const tile = candidates.pop() ?? this.maze!.goal;
      return new Enemy({
        tile,
        kind: config.kind,
        speed: config.speed,
      });
    });
  }

  private buildEnemyConfigs(): Array<{ kind: "patrol" | "chaser"; speed: number }> {
    if (!this.difficulty) return [];
    const configs: Array<{ kind: "patrol" | "chaser"; speed: number }> = [];
    const baseSpeed = this.difficulty.enemySpeed;

    for (let i = 0; i < this.difficulty.enemyCount; i += 1) {
      if (this.difficulty.id === "easy" || i === 0) {
        configs.push({ kind: "patrol", speed: baseSpeed });
      } else {
        configs.push({ kind: "chaser", speed: baseSpeed + i * 5 });
      }
    }
    return configs;
  }

  private collectEnemySpawnTiles(): MazePosition[] {
    if (!this.maze) return [];
    const tiles: MazePosition[] = [];
    const threshold = Math.max(6, Math.floor(this.maze.width / 2));

    for (let y = 1; y < this.maze.height - 1; y += 1) {
      for (let x = 1; x < this.maze.width - 1; x += 1) {
        if (this.maze.grid[y][x]) continue;
        const distance = this.maze.distanceMap[y]?.[x] ?? Number.POSITIVE_INFINITY;
        if (!Number.isFinite(distance)) continue;
        if (distance < threshold) continue;
        if (x === this.maze.start.x && y === this.maze.start.y) continue;
        tiles.push({ x, y });
      }
    }

    shuffleInPlace(tiles);
    return tiles;
  }

  private spawnStars(): void {
    if (!this.maze || !this.difficulty) return;
    const availableTiles = this.collectStarTiles();
    const configs = this.buildStarConfigs(this.difficulty.starCount);

    this.stars = configs.map((kind) => {
      const tile = availableTiles.pop() ?? this.maze!.goal;
      return new Star({ kind, tile });
    });
  }

  private collectStarTiles(): MazePosition[] {
    if (!this.maze) return [];
    const tiles: MazePosition[] = [];

    for (let y = 1; y < this.maze.height - 1; y += 1) {
      for (let x = 1; x < this.maze.width - 1; x += 1) {
        if (this.maze.grid[y][x]) continue;
        const distance = this.maze.distanceMap[y]?.[x] ?? Number.POSITIVE_INFINITY;
        if (!Number.isFinite(distance) || distance < 3) continue;
        if (x === this.maze.start.x && y === this.maze.start.y) continue;
        tiles.push({ x, y });
      }
    }

    shuffleInPlace(tiles);
    return tiles;
  }

  private buildStarConfigs(count: number): Array<Star["kind"]> {
    const pattern: Array<Star["kind"]> = ["score", "score", "speed", "score", "shadow"];
    const configs: Array<Star["kind"]> = [];
    for (let i = 0; i < count; i += 1) {
      configs.push(pattern[i % pattern.length]);
    }
    return configs;
  }

  private drawStars(context: CanvasRenderingContext2D): void {
    for (const star of this.stars) {
      if (!star.isActive()) continue;
      const pos = star.getPosition();
      context.save();
      context.translate(pos.x, pos.y);
      drawStarShape(context, star.radius, star.kind);
      context.restore();
    }
  }

  private checkStarCollection(): void {
    for (const star of this.stars) {
      if (!star.isActive()) continue;
      const pos = star.getPosition();
      const distance = Math.hypot(pos.x - this.player.x, pos.y - this.player.y);
      if (distance <= star.radius + this.player.hitRadius * 0.85) {
        this.applyStarEffect(star);
        star.consume();
      }
    }
  }

  private applyStarEffect(star: Star): void {
    switch (star.kind) {
      case "score":
        this.score += 100;
        this.audioBus.playSfx("se-star");
        break;
      case "speed":
        this.score += 75;
        this.speedBoostTimer = 4;
        this.audioBus.playSfx("se-speed");
        break;
      case "shadow":
        this.score += 50;
        this.shadowTimer = 5;
        this.audioBus.playSfx("se-shadow");
        break;
    }
    this.updateScoreHud();
  }

  private checkGoalReached(): void {
    if (!this.maze || !this.difficulty) return;
    const goalCenter = {
      x: this.maze.goal.x * TILE_SIZE + TILE_SIZE / 2,
      y: this.maze.goal.y * TILE_SIZE + TILE_SIZE / 2,
    };
    const distance = Math.hypot(goalCenter.x - this.player.x, goalCenter.y - this.player.y);
    if (distance <= this.player.hitRadius) {
      this.score += Math.floor(this.remainingTime) * 10;
      this.updateScoreHud();
      this.triggerGameOver("goal");
    }
  }

  private updateScoreHud(): void {
    this.hud.score.textContent = this.score.toString().padStart(4, "0");
  }

  private updateTimerHud(): void {
    this.hud.timer.textContent = this.remainingTime.toFixed(1).padStart(5, "0");
  }

  private updateEnemies(delta: number): void {
    if (!this.maze) return;

    const playerTile = this.toTile(this.player.x, this.player.y);
    for (const enemy of this.enemies) {
      enemy.update({
        maze: this.maze,
        playerTile,
        playerPosition: { x: this.player.x, y: this.player.y },
        delta,
      });
    }
  }

  private checkEnemyCollisions(): void {
    if (this.invincibleTimer > 0 || this.enemies.length === 0) return;

    for (const enemy of this.enemies) {
      const pos = enemy.getPosition();
      const distance = Math.hypot(pos.x - this.player.x, pos.y - this.player.y);
      if (distance <= enemy.radius + this.player.hitRadius * 0.8) {
        this.handlePlayerHit();
        break;
      }
    }
  }

  private handlePlayerHit(): void {
    if (this.invincibleTimer > 0) return;
    this.lives -= 1;
    this.hud.lives.textContent = this.lives.toString();
    this.invincibleTimer = 1.5;

    if (this.lives <= 0) {
      this.triggerGameOver("lives");
    } else {
      this.resetPlayerToStart();
    }
    this.audioBus.playSfx("se-hit");
  }

  private triggerGameOver(reason: GameEndReason): void {
    if (reason === "goal") {
      this.audioBus.playSfx("se-goal");
    } else {
      this.audioBus.playSfx(reason === "timeout" ? "se-timeout" : "se-gameover");
    }
    this.finishRun(reason);
  }

  private finishRun(reason: GameEndReason): void {
    if (this.isGameOver || !this.difficulty) return;
    this.isGameOver = true;
    this.loop.stop();
    this.audioBus.stopBgm();
    const summary: PlayEndSummary = {
      difficulty: this.difficulty,
      score: this.score,
      survivedTime: Math.max(0, this.totalTimeLimit - this.remainingTime),
    };
    this.callbacks.onRunComplete(reason, summary);
  }

  private drawEnemies(context: CanvasRenderingContext2D): void {
    this.enemies.forEach((enemy, index) => {
      const pos = enemy.getPosition();
      const radius = enemy.radius;
      const isChaser = enemy.kind === "chaser";
      const baseColor = isChaser ? "#ff7394" : "#7fc4ff";
      const haloColor = isChaser ? "rgba(255, 136, 159, 0.35)" : "rgba(111, 192, 255, 0.28)";
      const detectionRadius = TILE_SIZE * (isChaser ? 2.4 : 1.8);
      const phase = this.animationTime * (isChaser ? 3 : 2) + index;
      const pulse = (Math.sin(phase) + 1) / 2;

      context.save();
      context.translate(pos.x, pos.y);

      // Detection halo
      context.strokeStyle = isChaser ? "rgba(255, 136, 159, 0.55)" : "rgba(111, 192, 255, 0.45)";
      context.setLineDash([6, 6]);
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(0, 0, detectionRadius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);

      // Pulsing aura
      context.fillStyle = haloColor;
      context.beginPath();
      context.arc(0, 0, radius * (1.5 + pulse * 0.3), 0, Math.PI * 2);
      context.fill();

      // Body
      const gradient = context.createRadialGradient(0, -radius * 0.2, radius * 0.3, 0, 0, radius);
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(1, baseColor);
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(20, 26, 44, 0.2)";
      context.lineWidth = 2;
      context.stroke();

      // Direction arrow (only for chaser)
      if (isChaser) {
        context.save();
        context.rotate(phase * 0.3);
        context.fillStyle = "rgba(35, 19, 48, 0.65)";
        context.beginPath();
        context.moveTo(0, -radius * 0.6);
        context.lineTo(radius * 0.35, radius * 0.3);
        context.lineTo(-radius * 0.35, radius * 0.3);
        context.closePath();
        context.fill();
        context.restore();
      }

      // Eyes
      context.fillStyle = "#2b1d30";
      const eyeOffsetX = radius * 0.35;
      const eyeOffsetY = -radius * 0.1;
      context.beginPath();
      context.arc(-eyeOffsetX, eyeOffsetY, radius * 0.15, 0, Math.PI * 2);
      context.arc(eyeOffsetX, eyeOffsetY, radius * 0.15, 0, Math.PI * 2);
      context.fill();

      // Label
      context.font = `${TILE_SIZE * 0.3}px "Zen Maru Gothic", system-ui`;
      context.textAlign = "center";
      context.textBaseline = "top";
      context.fillStyle = baseColor;
      context.fillText(isChaser ? "CHASE" : "PATROL", 0, radius * 1.1);

      context.restore();
    });
  }

  private drawShadowOverlay(context: CanvasRenderingContext2D): void {
    const strength = Math.min(0.85, 0.5 + (this.shadowTimer / 5) * 0.35);
    const gradient = context.createRadialGradient(
      this.player.x,
      this.player.y,
      TILE_SIZE * 1.2,
      this.player.x,
      this.player.y,
      Math.max(this.canvas.width, this.canvas.height),
    );
    gradient.addColorStop(0, "rgba(8, 10, 24, 0)");
    gradient.addColorStop(1, `rgba(8, 10, 24, ${strength})`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private toTile(x: number, y: number): MazePosition {
    return {
      x: Math.max(0, Math.floor(x / TILE_SIZE)),
      y: Math.max(0, Math.floor(y / TILE_SIZE)),
    };
  }
}

const shuffleInPlace = <T>(arr: T[]): void => {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
};

const drawStarShape = (context: CanvasRenderingContext2D, radius: number, kind: Star["kind"]): void => {
  context.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const outerX = Math.cos(angle) * radius;
    const outerY = Math.sin(angle) * radius;
    if (i === 0) {
      context.moveTo(outerX, outerY);
    } else {
      context.lineTo(outerX, outerY);
    }
    const innerAngle = angle + Math.PI / 5;
    context.lineTo(Math.cos(innerAngle) * radius * 0.45, Math.sin(innerAngle) * radius * 0.45);
  }
  context.closePath();

  const fillColor =
    kind === "score" ? "#ffd86b" : kind === "speed" ? "#7be4ff" : "#b98cff";
  const strokeColor =
    kind === "score" ? "#fff2b5" : kind === "speed" ? "#d9f7ff" : "#ece1ff";

  context.fillStyle = fillColor;
  context.fill();
  context.lineWidth = 3;
  context.strokeStyle = strokeColor;
  context.stroke();
};
