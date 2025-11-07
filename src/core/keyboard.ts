export type DirectionVector = { x: number; y: number };

export class KeyboardController {
  private readonly keys = new Set<string>();

  constructor(private readonly preventDefaultKeys = ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]) {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
  }

  destroy(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    this.keys.clear();
  }

  direction(): DirectionVector {
    const dir: DirectionVector = { x: 0, y: 0 };
    if (this.keys.has("arrowup") || this.keys.has("w")) dir.y -= 1;
    if (this.keys.has("arrowdown") || this.keys.has("s")) dir.y += 1;
    if (this.keys.has("arrowleft") || this.keys.has("a")) dir.x -= 1;
    if (this.keys.has("arrowright") || this.keys.has("d")) dir.x += 1;
    return dir;
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (this.preventDefaultKeys.includes(event.key.toLowerCase())) {
      event.preventDefault();
    }
    this.keys.add(event.key.toLowerCase());
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.key.toLowerCase());
  };
}
