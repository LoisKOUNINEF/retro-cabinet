import { Component, html } from '../../../../core/index.js';
import { DIRECTION_CODES, type StickDirection } from '../../../games/controls.js';
import { capture, listenPointer } from '../../pointer.js';
import { stickDirection } from './stick-direction.js';

export interface Stick {
  directions: StickDirection[];
  // Re-sends the held direction this often.
  repeatMs?: number;
  press: (code: string) => void;
  release: (code: string) => void;
}

const templateFn = () => html`__TEMPLATE_PLACEHOLDER__`;

// A virtual stick: it follows one finger, and holds down the arrow key of the direction it points to.
export class StickComponent extends Component<HTMLElement, Stick> {
  private _pointer: number | null = null;
  private _direction: StickDirection | null = null;
  private _repeat: ReturnType<typeof setInterval> | null = null;

  constructor(mountTarget: HTMLElement, stick: Stick) {
    super({ templateFn, mountTarget, config: stick });
  }

  // Back to the centre, its key let go.
  reset(): void {
    this._pointer = null;
    this.setDirection(null);
    this.moveKnob(0, 0, 0);
  }

  protected override onAfterRender(): void {
    super.onAfterRender();
    listenPointer(this.eventListeners, this.element, 'pointerdown', (event) => this.down(event));
    listenPointer(this.eventListeners, this.element, 'pointermove', (event) => this.move(event));
    listenPointer(this.eventListeners, this.element, 'pointerup', (event) => this.up(event));
    listenPointer(this.eventListeners, this.element, 'pointercancel', (event) => this.up(event));
  }

  protected override onBeforeDestroy(): void {
    this.stopRepeat();
  }

  private down(event: PointerEvent): void {
    if (this._pointer !== null) return;
    event.preventDefault();
    this._pointer = event.pointerId;
    capture(event);
    this.followFinger(event);
  }

  private move(event: PointerEvent): void {
    if (event.pointerId === this._pointer) this.followFinger(event);
  }

  private up(event: PointerEvent): void {
    if (event.pointerId === this._pointer) this.reset();
  }

  private followFinger(event: PointerEvent): void {
    const rect = this.element.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const radius = rect.width / 2;
    this.moveKnob(dx, dy, radius);
    this.setDirection(stickDirection(dx, dy, this.config.directions, radius));
  }

  // The knob follows the finger, held inside the base.
  private moveKnob(dx: number, dy: number, radius: number): void {
    const knob = this.element.querySelector<HTMLElement>('.touch-controls__knob');
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    const [x, y] = [Math.round(dx * scale), Math.round(dy * scale)];
    knob?.style.setProperty('transform', distance ? `translate(${x}px, ${y}px)` : '');
    this.element.classList.toggle('touch-controls__stick--active', distance > 0);
  }

  // Key down on entering a direction, key up on leaving it; repeated while held if the game asks.
  private setDirection(direction: StickDirection | null): void {
    if (direction === this._direction) return;
    this.stopRepeat();
    if (this._direction) this.config.release(DIRECTION_CODES[this._direction]);
    this._direction = direction;
    if (!direction) return;

    const code = DIRECTION_CODES[direction];
    this.config.press(code);
    if (this.config.repeatMs) this._repeat = setInterval(() => this.config.press(code), this.config.repeatMs);
  }

  private stopRepeat(): void {
    if (this._repeat !== null) clearInterval(this._repeat);
    this._repeat = null;
  }
}
