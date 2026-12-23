import { approach, clamp } from './geometry.js';

// Steepest bounce, off a paddle's ends, from straight ahead.
const MAX_BOUNCE_ANGLE = Math.PI / 3;

// The angle a ball leaves a paddle at, from straight ahead: the further from the centre it lands
// (`offset`: -1 and 1 are the ends), the wider.
export const bounceAngle = (offset: number) => clamp(offset, -1, 1) * MAX_BOUNCE_ANGLE;

// What moves a paddle (or a cannon) along its line: two held keys, or the mouse. It heads for the
// mouse at its keyboard speed, so the mouse aims better but reaches no faster.
export class PaddleInput {
  private readonly _held = new Set<string>();
  // Where the mouse wants the centre, until a key takes over or the game pauses.
  private _aim: number | null = null;

  constructor(private readonly backKey: string, private readonly forwardKey: string) {}

  press(code: string): void {
    this._held.add(code);
  }

  release(code: string): void {
    this._held.delete(code);
  }

  aimAt(centre: number): void {
    this._aim = centre;
  }

  releaseAll(): void {
    this._held.clear();
    this._aim = null;
  }

  // The position after a move of at most `maxStep`; `centre` is the paddle's, from its position.
  // A held key wins over the mouse, and drops its aim: letting go doesn't swing the paddle back.
  move(position: number, maxStep: number, centre = 0): number {
    const direction = Number(this._held.has(this.forwardKey)) - Number(this._held.has(this.backKey));
    if (direction !== 0) this._aim = null;
    return this._aim === null ? position + direction * maxStep : approach(position, this._aim - centre, maxStep);
  }
}
