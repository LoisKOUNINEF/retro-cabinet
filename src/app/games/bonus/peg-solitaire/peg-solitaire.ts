import type { Stat, TallyResult } from '../../results.js';
import { ARROW_DIRECTIONS, ARROW_CODES, PICK_CODES, type KeyHint } from '../../controls.js';
import { applyFields, pickFields, type Snapshot } from '../../saving.js';
import { clickHint, type BonusGame } from '../bonus-game.js';
import { CENTRE, LAYOUTS, SIZE, hasMoves, jumps, onBoard, startPegs, type BoardName, type Jump, type Layout } from './boards.js';

export interface PegSolitaireOptions {
  board: BoardName;
  undo: boolean;
  centre: boolean;
}

// Saved after each move: the pegs, the peg picked to jump, the cursor and the moves played (for undo).
const SAVED_FIELDS = ['pegs', 'selected', 'cursor', 'history'];

// A round of Peg Solitaire: jump a peg over a neighbour into an empty hole, removing the peg
// jumped, until no jump is left. One peg left wins (in the centre, with that option).
export class PegSolitaire implements BonusGame {
  readonly clickHints = clickHint('a peg, then the hole to jump to.');

  get rules(): string[] {
    return [
      `Goal: leave a single peg${this.centreFinish ? ', in the centre' : ''}.`,
      'Jump a peg over a neighbour into an empty hole: the jumped peg is removed.',
      'Jumps go up, down, left or right, never on the diagonal.',
      'The round ends when no jump is left.',
      ...(this.undo ? ['Moves can be undone until the round ends.'] : []),
    ];
  }

  // Undo only with its option.
  get keyHints(): KeyHint[] {
    return [
      { action: 'Move', codes: ARROW_CODES },
      { action: 'Pick or jump', codes: PICK_CODES },
      { action: 'Cancel', codes: ['Escape'] },
      ...(this.undo ? [{ action: 'Undo', codes: ['KeyU'] }] : []),
    ];
  }

  readonly board: BoardName;
  readonly layout: Layout;
  readonly undo: boolean;
  // The centre rule applies: its option is on, on the English board.
  readonly centreFinish: boolean;
  // A peg or not, for each cell of the 7×7 grid (always false off the board).
  readonly pegs: boolean[];
  // The peg picked to jump.
  selected: number | null = null;
  // The keyboard cursor's hole.
  cursor = CENTRE;
  // The moves played, the last one last.
  readonly history: Jump[] = [];

  constructor({ board, undo, centre }: PegSolitaireOptions) {
    this.board = board;
    this.layout = LAYOUTS[board];
    this.undo = undo;
    this.centreFinish = centre && board === 'english';
    this.pegs = startPegs(this.layout);
  }

  get pegsLeft(): number {
    return this.pegs.filter(Boolean).length;
  }

  get isOver(): boolean {
    return !hasMoves(this.layout, this.pegs);
  }

  get outcome(): TallyResult | null {
    if (!this.isOver) return null;
    return this.won ? 'wins' : 'losses';
  }

  private get won(): boolean {
    return this.pegsLeft === 1 && (!this.centreFinish || this.pegs[CENTRE] === true);
  }

  get status(): string {
    if (this.isOver) return this.result();
    return this.selected === null ? 'Pick a peg to jump.' : 'Jump to a highlighted hole.';
  }

  private result(): string {
    if (this.won) return this.centreFinish ? 'One peg left, in the centre: you win!' : 'One peg left: you win!';
    if (this.pegsLeft === 1) return 'One peg left, but not in the centre.';
    return `No jump left: ${this.pegsLeft} pegs remain.`;
  }

  // The jumps the selected peg can make.
  get targets(): Jump[] {
    return this.selected === null ? [] : jumps(this.layout, this.pegs, this.selected);
  }

  // A move can be taken back now.
  get canUndo(): boolean {
    return this.undo && this.history.length > 0 && !this.isOver;
  }

  // Whether picking `index` does something: a peg that can jump, the selected one, or a hole it can jump to.
  canPick(index: number): boolean {
    if (this.isOver) return false;
    return index === this.selected
      || this.targets.some((jump) => jump.to === index)
      || jumps(this.layout, this.pegs, index).length > 0;
  }

  snapshot(): Snapshot {
    return pickFields(this, SAVED_FIELDS);
  }

  restore(snapshot: Snapshot): void {
    applyFields(this, snapshot, SAVED_FIELDS);
    if (this.pegs.length !== SIZE * SIZE || this.pegs.some((peg, i) => peg && !onBoard(this.layout, i))) {
      throw new Error("Saved pegs don't fit the board.");
    }
  }

  nextTickIn(): number | null {
    return null;
  }

  tick(_dt: number): void {}

  // hole: pick a peg, or the hole the picked peg jumps to; undo: take back the last move.
  select(index: number, action = 'hole'): void {
    if (action === 'undo') return this.takeBack();
    if (this.isOver || !onBoard(this.layout, index)) return;
    this.cursor = index;
    const jump = this.targets.find((target) => target.to === index);
    if (jump) return this.play(jump);
    if (index === this.selected) {
      this.selected = null;
      return;
    }
    if (jumps(this.layout, this.pegs, index).length) this.selected = index;
  }

  // Arrows move, Enter or Space pick, Escape lets go of the peg, U undoes.
  handleKey(code: string): boolean {
    switch (code) {
      case 'Enter':
      case 'Space':
        this.select(this.cursor);
        return true;
      case 'Escape':
        if (this.selected === null) return false;
        this.selected = null;
        return true;
      case 'KeyU':
        if (!this.undo) return false;
        this.takeBack();
        return true;
      default:
        return this.moveCursor(code);
    }
  }

  stats(): Stat[] {
    return [
      { key: 'pegs', label: 'Pegs left', value: this.pegsLeft },
      { key: 'moves', label: 'Moves', value: this.history.length },
    ];
  }

  private play(jump: Jump): void {
    this.pegs[jump.from] = false;
    this.pegs[jump.over] = false;
    this.pegs[jump.to] = true;
    this.history.push(jump);
    this.selected = null;
  }

  private takeBack(): void {
    if (!this.canUndo) return;
    const jump = this.history.pop()!;
    this.pegs[jump.from] = true;
    this.pegs[jump.over] = true;
    this.pegs[jump.to] = false;
    this.selected = null;
    this.cursor = jump.from;
  }

  // The next hole in that direction; the cursor stays at the board's edge (each row and column
  // of both boards is one unbroken line of holes).
  private moveCursor(code: string): boolean {
    const direction = ARROW_DIRECTIONS[code];
    if (!direction) return false;
    const row = Math.floor(this.cursor / SIZE) + direction.y;
    const column = (this.cursor % SIZE) + direction.x;
    const next = row * SIZE + column;
    if (row >= 0 && row < SIZE && column >= 0 && column < SIZE && onBoard(this.layout, next)) this.cursor = next;
    return true;
  }
}
