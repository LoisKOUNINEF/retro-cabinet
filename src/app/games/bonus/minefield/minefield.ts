import type { Stat, TallyResult } from '../../results.js';
import { ARROW_CODES, PICK_CODES, type KeyHint } from '../../controls.js';
import type { Random } from '../../random.js';
import { applyFields, pickFields, type Snapshot } from '../../saving.js';
import type { BonusGame, ClickHints } from '../bonus-game.js';
import { arrowTarget, type GridLayout } from '../grid.js';
import { hiddenCells, nextMark, cellsAroundNumber, layMines, openCells, isCleared, type Field, type MineCell } from './rules.js';

const SECOND = 1000;

// Saved after each move: the field (mines included), the clock and the round's end.
const SAVED_FIELDS = ['cells', 'cursor', 'elapsed', 'exploded', '_laid', '_won'];

export interface MinefieldOptions extends Field {
  random: Random;
}

// A round of Minefield: dig every cell without a mine. A number tells how many of the 8 cells
// around hide one; flags mark the mines found. The first dig is always safe, and opens an area.
export class Minefield implements BonusGame {
  readonly clickHints: ClickHints = {
    mouse: ['Or click a cell to dig it, right-click to flag it.', 'Dig and Flag above the field change what a click does.'],
    touch: ['Or tap a cell to dig it, long-press to flag it.', 'Dig and Flag above the field change what a tap does.'],
  };
  get rules(): string[] {
    return [
      `Goal: open every cell without a mine (${this.mines} mines).`,
      'A number tells how many mines touch the cell.',
      'Flag the cells you think are mined.',
      'The first dig is always safe.',
    ];
  }

  readonly keyHints: KeyHint[] = [{ action: 'Move', codes: ARROW_CODES }, { action: 'Dig', codes: PICK_CODES }, { action: 'Flag', codes: ['KeyF'] }];
  readonly rows: number;
  readonly columns: number;
  readonly mines: number;
  readonly cells: MineCell[];
  cursor: number;
  // ms since the first dig, until the round ends.
  elapsed = 0;
  // The mine dug, which lost the round.
  exploded: number | null = null;
  private _laid = false;
  private _won = false;

  constructor(private readonly options: MinefieldOptions) {
    const { rows, columns, mines } = options;
    this.rows = rows;
    this.columns = columns;
    this.mines = mines;
    this.cells = hiddenCells(options);
    this.cursor = Math.floor(rows / 2) * columns + Math.floor(columns / 2);
  }

  get isOver(): boolean {
    return this.exploded !== null || this._won;
  }

  get outcome(): TallyResult | null {
    if (this._won) return 'wins';
    return this.exploded === null ? null : 'losses';
  }

  get flags(): number {
    return this.cells.filter((cell) => cell.state === 'flag').length;
  }

  // Whole seconds passed, and once cleared, the time taken (rounded up).
  get seconds(): number {
    return Math.floor(this.elapsed / SECOND);
  }

  get timeTaken(): number {
    return Math.ceil(this.elapsed / SECOND);
  }

  get status(): string {
    if (this._won) return `Cleared in ${this.timeTaken} s!`;
    if (this.exploded !== null) return 'Boom! You hit a mine.';
    return this._laid ? 'Careful…' : 'Dig anywhere: the first cell is always safe.';
  }

  snapshot(): Snapshot {
    return pickFields(this, SAVED_FIELDS);
  }

  restore(snapshot: Snapshot): void {
    const cells = this.cells.length;
    applyFields(this, snapshot, SAVED_FIELDS);
    if (this.cells.length !== cells) throw new Error("Saved field doesn't fit the size.");
  }

  // The clock runs from the first dig to the end: a tick on each whole second.
  nextTickIn(): number | null {
    if (!this._laid || this.isOver) return null;
    return SECOND - (this.elapsed % SECOND);
  }

  tick(dt: number): void {
    if (this._laid && !this.isOver) this.elapsed += dt;
  }

  // dig: open the cell (or, on a number with all its flags placed, the cells around it);
  // flag: hidden → flag → question → hidden.
  select(index: number, action = 'dig'): void {
    if (this.isOver || !this.cells[index]) return;
    this.cursor = index;
    if (action === 'flag') this.flag(index);
    else this.dig(index);
  }

  // Arrows move, Enter or Space digs, F flags.
  handleKey(code: string, layout: GridLayout = { columns: this.columns }): boolean {
    if (code === 'Enter' || code === 'Space') {
      this.select(this.cursor, 'dig');
      return true;
    }
    if (code === 'KeyF') {
      this.select(this.cursor, 'flag');
      return true;
    }
    const target = arrowTarget(code, this.cursor, this.cells.length, layout);
    if (target === null) return false;
    this.cursor = target;
    return true;
  }

  stats(): Stat[] {
    return [
      { key: 'mines', label: 'Mines left', value: this.mines - this.flags },
      { key: 'time', label: 'Time', value: this.seconds },
    ];
  }

  private flag(index: number): void {
    const cell = this.cells[index]!;
    cell.state = nextMark(cell.state);
  }

  private dig(index: number): void {
    const { state } = this.cells[index]!;
    if (state === 'flag') return;
    if (state === 'open') return this.open(cellsAroundNumber(this.cells, this.options, index));
    if (!this._laid) {
      layMines(this.cells, this.options, index, this.options.random);
      this._laid = true;
    }
    this.open([index]);
  }

  private open(start: number[]): void {
    this.exploded = openCells(this.cells, this.options, start);
    if (this.exploded !== null || !isCleared(this.cells)) return;
    this._won = true;
    this.cells.forEach((cell) => cell.mine && (cell.state = 'flag'));
  }
}
