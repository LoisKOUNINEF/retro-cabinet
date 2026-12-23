import type { Stat, TallyResult } from '../../results.js';
import { ARROW_CODES, PICK_CODES, type KeyHint } from '../../controls.js';
import { shuffle, type Random } from '../../random.js';
import { applyFields, pickFields, type Snapshot } from '../../saving.js';
import { clickHint, type BonusGame } from '../bonus-game.js';
import { arrowTarget, type GridLayout } from '../grid.js';
import { FACES } from './faces.js';

// Cards per row, per deck size: 4×3, 4×4, 5×4, 6×4.
export const GRID_COLUMNS: Record<number, number> = { 12: 4, 16: 4, 20: 5, 24: 6 };

// 'revealed': face up once the round is lost, to show where the pairs were.
export type CardState = 'hidden' | 'shown' | 'found' | 'revealed';

export interface MatchingPairsCard {
  // Index in FACES.
  face: number;
  state: CardState;
}

export interface MatchingPairsOptions {
  cards: number;
  // Misses allowed; null for unlimited.
  tries: number | null;
  // How long a mismatched pair stays face up, in ms; null until a card is picked.
  revealMs: number | null;
  random: Random;
}

const SAVED_FIELDS = ['cards', 'cursor', 'misses', 'pairsFound', '_turned'];

// A round of Matching Pairs: turn two cards, keep them if they match, find every pair before
// running out of tries.
export class MatchingPairs implements BonusGame {
  readonly clickHints = clickHint('a card.');
  get rules(): string[] {
    return [
      `Goal: find all ${this.pairs} pairs.`,
      'Turn over two cards: a pair stays face up.',
      ...(this.tries === null ? [] : [`${this.tries} misses allowed.`]),
    ];
  }

  readonly keyHints: KeyHint[] = [{ action: 'Move', codes: ARROW_CODES }, { action: 'Turn over', codes: PICK_CODES }];
  readonly cards: MatchingPairsCard[];
  readonly columns: number;
  readonly tries: number | null;
  readonly revealMs: number | null;
  cursor = 0;
  misses = 0;
  pairsFound = 0;
  // The face-up cards of the turn, at most two.
  private _turned: number[] = [];
  // Time left before a mismatched pair turns back.
  private _hideIn: number | null = null;

  constructor({ cards, tries, revealMs, random }: MatchingPairsOptions) {
    const pairs = shuffle(FACES.map((_, face) => face), random).slice(0, cards / 2);
    this.cards = shuffle([...pairs, ...pairs], random).map((face) => ({ face, state: 'hidden' as CardState }));
    this.columns = GRID_COLUMNS[cards] ?? 4;
    this.tries = tries;
    this.revealMs = revealMs;
  }

  get pairs(): number {
    return this.cards.length / 2;
  }

  get triesLeft(): number | null {
    return this.tries === null ? null : Math.max(this.tries - this.misses, 0);
  }

  // A mismatched pair is face up: the next pick only turns it back.
  get turningBack(): boolean {
    return this._turned.length === 2;
  }

  get isOver(): boolean {
    return this.outcome !== null;
  }

  get outcome(): TallyResult | null {
    if (this.pairsFound === this.pairs) return 'wins';
    return this.triesLeft === 0 ? 'losses' : null;
  }

  get status(): string {
    const outcome = this.outcome;
    if (outcome === 'wins') return `You found every pair, with ${this.misses} ${this.misses === 1 ? 'miss' : 'misses'}!`;
    if (outcome === 'losses') return 'Out of tries.';
    if (this.turningBack) return this.revealMs === null ? 'No match. Pick any card to turn them back.' : 'No match.';
    return this._turned.length === 1 ? 'Find its pair.' : 'Find the pairs.';
  }

  snapshot(): Snapshot {
    return pickFields(this, SAVED_FIELDS);
  }

  restore(snapshot: Snapshot): void {
    const cards = this.cards.length;
    applyFields(this, snapshot, SAVED_FIELDS);
    if (this.cards.length !== cards) throw new Error("Saved cards don't fit the deck.");
    this._hideIn = this.turningBack ? this.revealMs : null;
  }

  nextTickIn(): number | null {
    return this._hideIn;
  }

  tick(dt: number): void {
    if (this._hideIn === null) return;
    this._hideIn -= dt;
    if (this._hideIn <= 0) this.turnBack();
  }

  select(index: number): void {
    if (this.outcome) return;
    // A mismatched pair still showing: any pick only turns it back.
    if (this.turningBack) {
      this.turnBack();
      return;
    }
    const card = this.cards[index];
    if (!card || card.state !== 'hidden') return;
    card.state = 'shown';
    this.cursor = index;
    this._turned.push(index);
    if (this._turned.length === 2) this.compare();
  }

  // Arrows move the cursor across the grid, Enter or Space turns its card.
  handleKey(code: string, layout: GridLayout = { columns: this.columns }): boolean {
    if (code === 'Enter' || code === 'Space') {
      this.select(this.cursor);
      return true;
    }
    const target = arrowTarget(code, this.cursor, this.cards.length, layout);
    if (target === null) return false;
    this.cursor = target;
    return true;
  }

  stats(): Stat[] {
    return [
      { key: 'pairs', label: 'Pairs', value: `${this.pairsFound}/${this.pairs}` },
      { key: 'misses', label: 'Misses', value: this.misses },
      ...(this.triesLeft === null ? [] : [{ key: 'tries', label: 'Tries left', value: this.triesLeft }]),
    ];
  }

  private compare(): void {
    const [a, b] = this._turned.map((index) => this.cards[index]!);
    if (a!.face === b!.face) {
      a!.state = 'found';
      b!.state = 'found';
      this.pairsFound++;
      this._turned = [];
      return;
    }
    this.misses++;
    if (this.outcome === 'losses') {
      // The last try: the pair stays up, and every other card shows where it was.
      this.cards.forEach((card) => card.state === 'hidden' && (card.state = 'revealed'));
      this._turned = [];
      return;
    }
    this._hideIn = this.revealMs;
  }

  private turnBack(): void {
    this._turned.forEach((index) => (this.cards[index]!.state = 'hidden'));
    this._turned = [];
    this._hideIn = null;
  }
}
