import type { MouseHandlers } from '../../components/mouse.js';
import { ARROW_CODES, isFireKey, type MouseButton, type MouseWheel } from '../../games/controls.js';
import type { Game } from '../../games/game.js';

// The left mouse button among the fire keys held to cease auto-fire (GameInput._fireHeld).
const MOUSE_FIRE = 'Mouse';
// At most one wheel step this often in one direction: a trackpad or a free-spinning
// wheel sends dozens of events per gesture.
const WHEEL_STEP_MS = 60;

// What the input needs from the view. The game changes with the options: it's read each time.
export interface GameInputHost {
  game(): Game;
  isRunning(): boolean;
  // The game took an input: its speed may have changed, and what it shows.
  onInput(): void;
}

// Hands the keyboard, the mouse and the touch controls to the running game.
export class GameInput {
  // Handed to the board for games with mouse controls: the same object on every render.
  readonly mouse: MouseHandlers = {
    move: (x, y) => this.mouseMove(x, y),
    down: (button, x, y) => this.mouseDown(button, x, y),
    up: (button) => this.mouseUp(button),
    wheel: (direction) => this.wheel(direction),
  };
  // The last wheel step taken, for WHEEL_STEP_MS.
  private _lastWheel: { direction: MouseWheel; at: number } | null = null;
  // The mouse's last position on the board, and the timer repeating a held button.
  private _mouseAt = { x: 0, y: 0 };
  private _mouseRepeat: ReturnType<typeof setInterval> | null = null;
  // Auto-fire on the keyboard (and mouse): the fire keys held down to cease fire.
  private readonly _fireHeld = new Set<string>();
  // The arrows last pressed while the game ran: held on after it stops, they don't scroll the page.
  private readonly _playedArrows = new Set<string>();

  constructor(private readonly host: GameInputHost) {}

  // Keyboard and touch controls both end up here.
  press(code: string): void {
    if (!this.host.isRunning()) return;
    this.host.game().handleKey?.(code);
    this.host.onInput();
  }

  release(code: string): void {
    this.host.game().handleKeyUp?.(code);
  }

  keyDown(event: KeyboardEvent): void {
    if (ARROW_CODES.includes(event.code) && this.claimArrow(event)) event.preventDefault();
    const fire = this.autoFireCode;
    if (fire && this.isHoldFireKey(event.code)) {
      // With auto-fire, holding a fire key holds fire (as the touch button does).
      this._fireHeld.add(event.code);
      return this.release(fire);
    }
    this.press(event.code);
  }

  keyUp({ code }: KeyboardEvent): void {
    if (this.autoFireCode && this.isHoldFireKey(code)) {
      this._fireHeld.delete(code);
      return this.resumeFire();
    }
    this.release(code);
  }

  // Keyboard auto-fire starts firing again, unless a fire key is held.
  resumeFire(): void {
    const fire = this.autoFireCode;
    if (fire && this._fireHeld.size === 0) this.press(fire);
  }

  // Lets go of everything, when the game pauses or is replaced.
  stop(): void {
    this.host.game().releaseKeys?.();
    this.stopMouseRepeat();
    // A key let go while the page was blurred never sends its keyup.
    this._fireHeld.clear();
  }

  // The game's while it runs, else the page's: a paused game can be scrolled.
  private claimArrow({ code, repeat }: KeyboardEvent): boolean {
    if (this.host.isRunning()) this._playedArrows.add(code);
    else if (!repeat) this._playedArrows.delete(code);
    return this._playedArrows.has(code);
  }

  // The key auto-fire keeps pressed, if the game has it on.
  private get autoFireCode(): string | undefined {
    const { touch } = this.host.game();
    return touch?.autoFire ? touch.action?.code : undefined;
  }

  // The action key and the shared fire keys, but not e.g. Space Rocks' thrust.
  private isHoldFireKey(code: string): boolean {
    return code === this.autoFireCode || isFireKey(code);
  }

  private mouseMove(x: number, y: number): void {
    this._mouseAt = { x, y };
    const game = this.host.game();
    if (!this.host.isRunning() || !game.handleMouseMove) return;
    game.handleMouseMove(x, y);
    this.host.onInput();
  }

  private mouseDown(button: MouseButton, x: number, y: number): void {
    this._mouseAt = { x, y };
    const game = this.host.game();
    if (!this.host.isRunning() || !game.handleMouseDown) return;
    this.stopMouseRepeat();
    // With auto-fire, the left button is one more fire key: held, it holds fire.
    const fire = this.autoFireCode;
    if (fire && button === 'left') {
      this._fireHeld.add(MOUSE_FIRE);
      return this.release(fire);
    }
    game.handleMouseDown(button, x, y);
    this.host.onInput();
    // A held button repeats if the game asks, as a held key does.
    const repeat = game.mouseRepeat;
    if (repeat?.button === button) this._mouseRepeat = setInterval(() => this.repeatMouse(button), repeat.ms);
  }

  private mouseUp(button: MouseButton | null): void {
    this.stopMouseRepeat();
    if (this._fireHeld.delete(MOUSE_FIRE)) return this.resumeFire();
    if (!this.host.isRunning()) return;
    const released: MouseButton[] = button ? [button] : ['left', 'middle', 'right'];
    released.forEach((b) => this.host.game().handleMouseUp?.(b));
  }

  // True when the game uses the wheel, so the page doesn't scroll.
  private wheel(direction: MouseWheel): boolean {
    const game = this.host.game();
    if (!this.host.isRunning() || !game.handleMouseWheel) return false;
    // Still used inside the cooldown, so the page doesn't scroll mid-gesture.
    const now = Date.now();
    const last = this._lastWheel;
    if (last?.direction === direction && now - last.at < WHEEL_STEP_MS) return true;
    this._lastWheel = { direction, at: now };
    game.handleMouseWheel(direction);
    this.host.onInput();
    return true;
  }

  private repeatMouse(button: MouseButton): void {
    if (!this.host.isRunning()) return this.stopMouseRepeat();
    this.host.game().handleMouseDown?.(button, this._mouseAt.x, this._mouseAt.y);
    this.host.onInput();
  }

  private stopMouseRepeat(): void {
    if (this._mouseRepeat !== null) clearInterval(this._mouseRepeat);
    this._mouseRepeat = null;
  }
}
