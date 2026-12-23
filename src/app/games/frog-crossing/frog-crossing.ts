import type { CanvasGame, GameDefinition } from '../game.js';
import { ARROW_DIRECTIONS, ARROW_CODES, type KeyHint, type MouseButton, type MouseWheel } from '../controls.js';
import { clamp, directionName, overlaps, UP, type Point, type Rect } from '../geometry.js';
import { levelFrom, levelOption } from '../levels.js';
import { isOn, livesFrom, livesOption, onOff } from '../options.js';
import { cryptoRandom, type Random } from '../random.js';
import { applyFields, pickFields, type Snapshot } from '../saving.js';
import { drawFrogCrossing } from './frog-crossing.draw.js';
import {
  BAYS, DIVE_CYCLE_MS, DIVE_UNDER_MS, HEIGHT, HOME_ROW, LANES, START_ROW, TILE, TIME_LIMIT, WIDTH, isRiver,
  laneObjects, objectRects, LOG_LANE, type LaneObject, type LaneRect,
} from './field.js';
import { FLY_EVERY_MS, newFly, ageFly, type Fly } from './fly.js';
import { BAY_CROCODILE_EVERY_MS, newBayCrocodile, ageBayCrocodile, isDeadly, type BayCrocodile } from './bay-crocodile.js';
import { LADY_EVERY_MS, newLadyFrog, hasLeft, ladyFrogRect, type LadyFrog } from './lady-frog.js';
import {
  newMedianSnake, newLogSnake, moveMedianSnake, moveLogSnake, medianSnakeRects, logSnakeRects, type MedianSnake,
  type LogSnake, type SnakeRects,
} from './snakes.js';
import { OTTER_EVERY_MS, newOtter, moveOtter, otterRect, type Otter } from './otter.js';

const LIVES = 3;
const STEP_POINTS = 10;
const HOME_POINTS = 50;
const LEVEL_POINTS = 1000;
const BONUS_POINTS = 200;
// With the time limit on: points per second left when a frog gets home.
const TIME_POINTS = 10;
const EXTRA_LIFE_AT = 20_000;
// A hop: 8 frames of 2px, as in the arcade.
export const HOP_MS = 133;
// The splat shown before the next frog.
export const DYING_MS = 1000;
// A car hits the frog when it overlaps the frog's body (not its outer pixels).
const FROG_INSET = 2;

// Hazards come with the levels, as in the arcade (its exact timings aren't published:
// these are estimates).
export const HAZARDS_FROM = { crocodile: 2, bayCrocodile: 2, snake: 2, logSnake: 3, otters: 3 };
export type Hazard = keyof typeof HAZARDS_FROM;
// The river crocodile's jaws open for the end of each cycle: its head then bites.
export const JAWS_CYCLE_MS = 2000;
const JAWS_OPEN_MS = 800;

const LANE_OBJECTS: LaneObject[][] = LANES.map(laneObjects);

export interface FrogCrossingOptions {
  firstLevel?: number;
  lives?: number;
  // Each frog has TIME_LIMIT ms to reach a bay.
  timeLimit?: boolean;
  // '~' turtles dive on a cycle, drowning a frog riding them.
  divingTurtles?: boolean;
  random?: Random;
}

export interface Frog {
  // Left edge, in px.
  x: number;
  row: number;
  facing: string;
}

// A hop in progress, from where the frog took off.
export interface Hop {
  fromX: number;
  fromRow: number;
  ms: number;
}

// What a save keeps (the random source never is).
const SAVED_FIELDS = [
  'frog', 'hop', 'homes', 'offsets', 'timeLeft', 'dyingMs', 'fly', 'lady', 'ladyOnBack',
  'bayCrocodile', 'snake', 'logSnake', 'otter', 'score', 'level', 'lives', 'isOver',
  '_clockMs', '_bestRow', '_flyInMs', '_ladyInMs', '_bayCrocodileInMs', '_otterInMs', '_extraLife',
];

export class FrogCrossing implements CanvasGame {
  get rules(): string[] {
    return [
      `Goal: bring a frog home to each of the ${BAYS.length} bays.`,
      'Dodge the cars, ride logs and turtles across the river: the water drowns.',
      `A fly or the lady frog brought home gives ${BONUS_POINTS} more.`,
      'Full bays raise the level, with new dangers.',
      ...(this.options.timeLimit ? [`Each frog has ${TIME_LIMIT / 1000} seconds; time left scores ${TIME_POINTS} a second.`] : []),
      ...(this.options.divingTurtles ? ['Some turtles dive: get off in time.'] : []),
    ];
  }

  readonly keyHints: KeyHint[] = [{ action: 'Hop', codes: ARROW_CODES }];
  readonly mouseHint = 'Mouse: click left or right to hop sideways, wheel to hop up or down';
  readonly kind = 'canvas';
  readonly id = 'frog-crossing';
  readonly title = 'Frog Crossing';
  readonly width = WIDTH;
  readonly height = HEIGHT;

  score = 0;
  level = 1;
  lives = LIVES;
  isOver = false;
  frog: Frog = { x: 0, row: START_ROW, facing: 'up' };
  hop: Hop | null = null;
  homes: boolean[] = [];
  // How far each lane has moved, in px (same order as LANES).
  offsets: number[] = [];
  // ms left for the current frog (only counts down with the time limit on).
  timeLeft = TIME_LIMIT;
  // While > 0, the frog lies splatted and everything waits.
  dyingMs = 0;
  fly: Fly | null = null;
  // The lady frog, on her log until the frog picks her up.
  lady: LadyFrog | null = null;
  ladyOnBack = false;
  bayCrocodile: BayCrocodile | null = null;
  snake: MedianSnake | null = null;
  logSnake: LogSnake | null = null;
  otter: Otter | null = null;
  // Game time, for the diving turtles' cycle.
  private _clockMs = 0;
  // Furthest row reached by this frog: only new rows score.
  private _bestRow = START_ROW;
  private _flyInMs = 0;
  private _ladyInMs = 0;
  private _bayCrocodileInMs = 0;
  private _otterInMs = 0;
  private _extraLife = false;
  private readonly random: Random;

  constructor(private readonly options: FrogCrossingOptions = {}) {
    this.random = options.random ?? cryptoRandom;
    this.reset();
  }

  reset(): void {
    this.score = 0;
    this.level = this.options.firstLevel ?? 1;
    this.lives = this.options.lives ?? LIVES;
    this.isOver = false;
    this.homes = BAYS.map(() => false);
    this.offsets = LANES.map(() => 0);
    this.dyingMs = 0;
    this.fly = null;
    this.lady = null;
    this.ladyOnBack = false;
    this._clockMs = 0;
    this._extraLife = false;
    this._flyInMs = this.between(FLY_EVERY_MS);
    this._ladyInMs = this.between(LADY_EVERY_MS);
    this._bayCrocodileInMs = this.between(BAY_CROCODILE_EVERY_MS);
    this._otterInMs = this.between(OTTER_EVERY_MS);
    this.bayCrocodile = null;
    this.snake = null;
    this.logSnake = null;
    this.otter = null;
    this.addHazards();
    this.resetFrog();
  }

  tick(dt: number): void {
    if (this.isOver) return;
    if (this.dyingMs > 0) {
      this.dyingMs -= dt;
      if (this.dyingMs <= 0) this.afterDeath();
      return;
    }
    if (this.options.timeLimit) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) return this.die();
    }
    this._clockMs += dt;
    this.moveLanes(dt / 1000);
    this.updateFly(dt);
    this.updateLady(dt);
    this.updateBayCrocodile(dt);
    this.moveSnakes(dt / 1000);
    this.updateOtter(dt);

    if (this.hop) {
      this.hop.ms += dt;
      if (this.hop.ms < HOP_MS) return;
      this.hop = null;
      if (this.frog.row === HOME_ROW) return this.reachHome();
    }
    this.checkFrog();
  }

  snapshot(): Snapshot {
    return pickFields(this, SAVED_FIELDS);
  }

  restore(snapshot: Snapshot): void {
    applyFields(this, snapshot, SAVED_FIELDS);
  }

  // One hop per press; presses during a hop (or a splat) are ignored, as in the arcade.
  handleKey(code: string): void {
    const direction = ARROW_DIRECTIONS[code];
    if (!direction || this.isOver || this.hop || this.dyingMs > 0) return;

    const { x, row } = this.frog;
    this.frog = {
      x: clamp(x + direction.x * TILE, 0, WIDTH - TILE),
      row: clamp(row + direction.y, HOME_ROW, START_ROW),
      facing: directionName(direction),
    };
    this.hop = { fromX: x, fromRow: row, ms: 0 };
    if (this.frog.row < this._bestRow) {
      this._bestRow = this.frog.row;
      this.addScore(STEP_POINTS);
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawFrogCrossing(ctx, this);
  }

  stats(): Record<string, number> {
    if (!this.options.timeLimit) return { lives: this.lives };
    return { lives: this.lives, time: Math.max(0, Math.ceil(this.timeLeft / 1000)) };
  }

  get hasTimeLimit(): boolean {
    return Boolean(this.options.timeLimit);
  }

  // Left click hops left, right click right, as the arrows do (one hop per click).
  handleMouseDown(button: MouseButton): void {
    if (button === 'left') this.handleKey('ArrowLeft');
    if (button === 'right') this.handleKey('ArrowRight');
  }

  // Wheel away hops up, towards you down; a step during a hop is ignored, as a key is.
  handleMouseWheel(direction: MouseWheel): void {
    this.handleKey(direction === 'up' ? 'ArrowUp' : 'ArrowDown');
  }

  // Where the frog is drawn: part-way through its hop, if any.
  get frogPosition(): Point {
    const y = this.frog.row * TILE;
    if (!this.hop) return { x: this.frog.x, y };
    const t = Math.min(this.hop.ms / HOP_MS, 1);
    return {
      x: this.hop.fromX + (this.frog.x - this.hop.fromX) * t,
      y: this.hop.fromRow * TILE + (y - this.hop.fromRow * TILE) * t,
    };
  }

  // Lane i's objects where they are now, with whether each is under water.
  laneRects(i: number): LaneRect[] {
    const lane = LANES[i]!;
    return LANE_OBJECTS[i]!.flatMap((object, index) =>
      objectRects(object, lane.row, this.offsets[i] ?? 0).map((rect) => ({ rect, object, index })));
  }

  // 0 to DIVE_CYCLE_MS; diving turtles warn, then go under, late in the cycle.
  get divePhase(): number {
    return this._clockMs % DIVE_CYCLE_MS;
  }

  isUnderWater(object: LaneObject): boolean {
    return Boolean(this.options.divingTurtles) && object.diving && this.divePhase >= DIVE_UNDER_MS;
  }

  isDiving(object: LaneObject): boolean {
    return Boolean(this.options.divingTurtles) && object.diving;
  }

  hasHazard(hazard: Hazard): boolean {
    return this.level >= HAZARDS_FROM[hazard];
  }

  // A 'C' log, once crocodiles have come.
  isCrocodile(object: LaneObject): boolean {
    return object.crocodile && this.hasHazard('crocodile');
  }

  get jawsOpen(): boolean {
    return this._clockMs % JAWS_CYCLE_MS >= JAWS_CYCLE_MS - JAWS_OPEN_MS;
  }

  get bayCrocodileOut(): boolean {
    return isDeadly(this.bayCrocodile);
  }

  // Each snake's head and tail.
  get snakeRects(): SnakeRects[] {
    return [
      ...(this.snake ? [medianSnakeRects(this.snake)] : []),
      ...(this.logSnake ? logSnakeRects(this.logSnake, this.laneRects(LOG_LANE)) : []),
    ];
  }

  get otterRect(): Rect | null {
    return this.otter && otterRect(this.otter);
  }

  // The lady frog's rect while she waits on her log.
  get ladyRect(): Rect | null {
    return this.lady && ladyFrogRect(this.lady, this.laneRects(LOG_LANE));
  }

  private laneSpeed(i: number): number {
    // Each level is 10% faster.
    return LANES[i]!.speed * (1 + (this.level - 1) / 10);
  }

  // Lanes slide; a log or turtle carries the frog standing on it.
  private moveLanes(seconds: number): void {
    LANES.forEach((lane, i) => {
      const distance = lane.direction * this.laneSpeed(i) * seconds;
      this.offsets[i] = ((this.offsets[i] ?? 0) + distance) % WIDTH;
      if (!this.hop && lane.row === this.frog.row && isRiver(lane.kind)) this.frog.x += distance;
    });
  }

  // Carried off the field, in the water, under a vehicle, or caught by a hazard.
  private checkFrog(): void {
    const centre = this.frog.x + TILE / 2;
    if (centre < 0 || centre > WIDTH) return this.die();

    const body = {
      x: this.frog.x + FROG_INSET,
      y: this.frog.row * TILE + FROG_INSET,
      width: TILE - 2 * FROG_INSET,
      height: TILE - 2 * FROG_INSET,
    };
    const biters = [...this.snakeRects.map(({ head }) => head), this.otterRect];
    if (biters.some((rect) => rect && overlaps(rect, body))) return this.die();

    const i = LANES.findIndex((lane) => lane.row === this.frog.row);
    if (i === -1) return;
    const rects = this.laneRects(i);
    if (isRiver(LANES[i]!.kind)) {
      const under = rects.find(({ rect }) => centre >= rect.x && centre < rect.x + rect.width);
      if (!under || this.isUnderWater(under.object)) return this.die();
      if (this.isCrocodile(under.object) && this.jawsOpen && this.isOnHead(under.rect, i, centre)) return this.die();
      this.pickUpLady();
      return;
    }
    if (rects.some(({ rect }) => overlaps(rect, body))) this.die();
  }

  // The crocodile's head is its front tile, in the direction it swims.
  private isOnHead(rect: Rect, lane: number, centre: number): boolean {
    const head = LANES[lane]!.direction === 1 ? rect.x + rect.width - TILE : rect.x;
    return centre >= head && centre < head + TILE;
  }

  private pickUpLady(): void {
    const lady = this.ladyRect;
    if (!lady || this.frog.row !== LANES[LOG_LANE]!.row) return;
    if (Math.abs(this.frog.x - lady.x) >= TILE) return;
    this.lady = null;
    this.ladyOnBack = true;
  }

  // The frog lands in the hedge row: an empty bay takes it, anything else kills.
  private reachHome(): void {
    const centre = this.frog.x + TILE / 2;
    const bay = BAYS.findIndex((rect) => centre >= rect.x && centre < rect.x + rect.width);
    if (bay === -1 || this.homes[bay]) return this.die();
    if (this.bayCrocodile?.bay === bay) {
      if (this.bayCrocodileOut) return this.die();
      // A frog landing on a peeking crocodile scares it away.
      this.bayCrocodile = null;
    }

    this.homes[bay] = true;
    let points = HOME_POINTS;
    if (this.options.timeLimit) points += TIME_POINTS * Math.floor(this.timeLeft / 1000);
    if (this.fly?.bay === bay) {
      points += BONUS_POINTS;
      this.fly = null;
    }
    if (this.ladyOnBack) points += BONUS_POINTS;
    this.ladyOnBack = false;
    this.addScore(points);

    if (this.homes.every(Boolean)) {
      this.addScore(LEVEL_POINTS);
      this.level += 1;
      this.homes = BAYS.map(() => false);
      this.fly = null;
      this.bayCrocodile = null;
      this.addHazards();
    }
    this.resetFrog();
  }

  // The fly turns up in a random empty bay now and then (never the crocodile's), and stays a few seconds.
  private updateFly(dt: number): void {
    if (this.fly) {
      this.fly = ageFly(this.fly, dt);
      return;
    }
    this._flyInMs -= dt;
    if (this._flyInMs > 0) return;
    this._flyInMs = this.between(FLY_EVERY_MS);
    this.fly = newFly(this.emptyBays().filter((bay) => bay !== this.bayCrocodile?.bay), this.random);
  }

  private emptyBays(): number[] {
    return this.homes.flatMap((filled, bay) => (filled ? [] : [bay]));
  }

  // From its level, a crocodile now and then peeks out of an empty bay (never the fly's).
  private updateBayCrocodile(dt: number): void {
    if (this.bayCrocodile) {
      this.bayCrocodile = ageBayCrocodile(this.bayCrocodile, dt);
      return;
    }
    if (!this.hasHazard('bayCrocodile')) return;
    this._bayCrocodileInMs -= dt;
    if (this._bayCrocodileInMs > 0) return;
    this._bayCrocodileInMs = this.between(BAY_CROCODILE_EVERY_MS);
    this.bayCrocodile = newBayCrocodile(this.emptyBays().filter((bay) => bay !== this.fly?.bay), this.random);
  }

  // The snakes their level brings, if not already out.
  private addHazards(): void {
    if (this.hasHazard('snake') && !this.snake) this.snake = newMedianSnake();
    if (this.hasHazard('logSnake') && !this.logSnake) this.logSnake = newLogSnake();
  }

  private moveSnakes(seconds: number): void {
    if (this.snake) this.snake = moveMedianSnake(this.snake, seconds);
    const log = this.laneRects(LOG_LANE).find(({ index }) => index === this.logSnake?.object);
    if (this.logSnake && log) this.logSnake = moveLogSnake(this.logSnake, log.rect.width, seconds);
  }

  // From its level, an otter now and then swims across a river row, against its flow.
  private updateOtter(dt: number): void {
    if (this.otter) {
      this.otter = moveOtter(this.otter, dt / 1000);
      return;
    }
    if (!this.hasHazard('otters')) return;
    this._otterInMs -= dt;
    if (this._otterInMs > 0) return;
    this._otterInMs = this.between(OTTER_EVERY_MS);
    this.otter = newOtter(this.random);
  }

  // The lady frog boards a log, and leaves with it at the edge.
  private updateLady(dt: number): void {
    if (this.lady) {
      if (hasLeft(this.lady, this.laneRects(LOG_LANE))) this.lady = null;
      return;
    }
    if (this.ladyOnBack) return;
    this._ladyInMs -= dt;
    if (this._ladyInMs > 0) return;
    this._ladyInMs = this.between(LADY_EVERY_MS);
    this.lady = newLadyFrog(this.laneRects(LOG_LANE), this.logSnake?.object, this.random);
  }

  private addScore(points: number): void {
    this.score += points;
    if (!this._extraLife && this.score >= EXTRA_LIFE_AT) {
      this._extraLife = true;
      this.lives += 1;
    }
  }

  private die(): void {
    this.lives -= 1;
    this.hop = null;
    this.ladyOnBack = false;
    this.dyingMs = DYING_MS;
  }

  private afterDeath(): void {
    this.dyingMs = 0;
    if (this.lives === 0) {
      this.isOver = true;
      return;
    }
    this.resetFrog();
  }

  private resetFrog(): void {
    this.frog = { x: Math.floor(WIDTH / 2 / TILE) * TILE, row: START_ROW, facing: directionName(UP) };
    this.hop = null;
    this._bestRow = START_ROW;
    this.timeLeft = TIME_LIMIT;
  }

  // A random duration in [min, max) ms.
  private between([min, max]: [number, number]): number {
    return min + this.random() * (max - min);
  }
}

const TIME_OPTION = onOff('time', 'Time limit');
const TURTLES_OPTION = onOff('turtles', 'Diving turtles');

export const frogCrossingGame: GameDefinition = {
  id: 'frog-crossing',
  options: [levelOption, livesOption(LIVES), TIME_OPTION, TURTLES_OPTION],
  create: (settings) => new FrogCrossing({
    firstLevel: levelFrom(settings),
    lives: livesFrom(settings, LIVES),
    timeLimit: isOn(settings, TIME_OPTION),
    divingTurtles: isOn(settings, TURTLES_OPTION),
  }),
};
