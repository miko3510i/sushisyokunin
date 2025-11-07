export interface Screen<Payload = unknown> {
  enter(payload?: Payload): void;
  exit(): void;
}

export class ScreenManager {
  private current: Screen | null = null;

  show<Payload>(screen: Screen<Payload>, payload?: Payload): void {
    if (this.current) {
      this.current.exit();
    }
    this.current = screen;
    this.current.enter(payload);
  }
}
