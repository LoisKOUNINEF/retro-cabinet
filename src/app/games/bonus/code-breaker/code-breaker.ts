import type { Stat, TallyResult } from '../../results.js';
import type { KeyHint } from '../../controls.js';
import type { Random } from '../../random.js';
import { applyFields, pickFields, type Snapshot } from '../../saving.js';
import { clickHint, type BonusGame } from '../bonus-game.js';
import { digitFrom } from '../digit-key.js';
import { PEGS } from './pegs.js';
import { palette, score, describeRules, randomCode, type Rules, type Guess } from './rules.js';

const pegNames = (pegs: readonly number[]) => pegs.map((peg) => PEGS[peg]?.name ?? '').join(', ');

export interface CodeBreakerOptions {
  rules: Rules;
  tries: number;
  random: Random;
}

// Saved after each move: the secret code too, or the guesses' feedback would no longer fit it.
const SAVED_FIELDS = ['code', 'guesses', 'current', 'cursor', '_incomplete'];

// A round of Code Breaker: crack the AI's secret code within the tries, each guess being told how
// many of its pegs are the right colour in the right place, and how many the right colour elsewhere.
export class CodeBreaker implements BonusGame {
  readonly clickHints = clickHint('a colour to place it, a hole to aim at it (again to empty it), then Check.');
  get rules(): string[] {
    return [
      `Goal: find the secret code of ${this.ruleSet.pegs} pegs in ${this.tries} tries.`,
      `${describeRules(this.ruleSet)}.`,
      'After each guess, filled pegs: right colour, right place; hollow pegs: right colour, wrong place.',
    ];
  }

  // The digits pick from the palette, which grows with the difficulty.
  get keyHints(): KeyHint[] {
    return [
      { action: 'Peg', keys: `1 to ${this.palette.length}` },
      { action: 'Move', codes: ['ArrowLeft', 'ArrowRight'] },
      { action: 'Check', codes: ['Enter'] },
      { action: 'Empty a hole', codes: ['Backspace', 'Delete'] },
    ];
  }

  readonly ruleSet: Rules;
  readonly tries: number;
  readonly code: readonly number[];
  readonly guesses: Guess[] = [];
  // The row being played, a new array on each change; null for a hole not filled yet.
  current: (number | null)[];
  // The hole the next colour goes in.
  cursor = 0;
  // Check was pressed on a row with holes left.
  private _incomplete = false;

  constructor({ rules, tries, random }: CodeBreakerOptions) {
    this.ruleSet = rules;
    this.tries = tries;
    this.code = randomCode(rules, random);
    this.current = Array<number | null>(rules.pegs).fill(null);
  }

  get palette(): number[] {
    return palette(this.ruleSet);
  }

  get outcome(): TallyResult | null {
    if (this.guesses.at(-1)?.exact === this.ruleSet.pegs) return 'wins';
    return this.guesses.length >= this.tries ? 'losses' : null;
  }

  get isOver(): boolean {
    return this.outcome !== null;
  }

  get isFull(): boolean {
    return this.current.every((peg) => peg !== null);
  }

  get status(): string {
    const count = this.guesses.length;
    switch (this.outcome) {
      case 'wins': return `Cracked in ${count} ${count === 1 ? 'guess' : 'guesses'}!`;
      case 'losses': return `Out of tries: the code was ${pegNames(this.code)}.`;
      default: {
        const last = this.guesses.at(-1);
        const told = last ? `${last.exact} in place, ${last.misplaced} misplaced. ` : '';
        if (this._incomplete) return `${told}Fill every hole, then Check.`;
        return `${told}Guess ${count + 1} of ${this.tries}: ${this.ruleSet.repeats ? 'colours may repeat' : 'no colour repeats'}.`;
      }
    }
  }

  // Whether the peg can go under the cursor: on Easy, a colour already elsewhere in the row can't.
  canPlace(peg: number): boolean {
    if (this.isOver || !this.palette.includes(peg)) return false;
    return this.ruleSet.repeats || this.current.every((placed, i) => placed !== peg || i === this.cursor);
  }

  snapshot(): Snapshot {
    return pickFields(this, SAVED_FIELDS);
  }

  restore(snapshot: Snapshot): void {
    const { pegs } = this.ruleSet;
    applyFields(this, snapshot, SAVED_FIELDS);
    if (this.code.length !== pegs || this.current.length !== pegs) throw new Error("Saved code doesn't fit the rules.");
  }

  nextTickIn(): number | null {
    return null;
  }

  tick(): void {}

  // colour: put that peg in the cursor's hole; slot: aim at that hole, or empty it if already aimed at;
  // check: score the row, once it's full.
  select(index: number, action = 'colour'): void {
    if (this.isOver) return;
    if (action === 'check') return this.check();
    if (action === 'slot') return this.selectSlot(index);
    this.place(index);
  }

  // 1–9 put the palette's pegs, ←/→ aim, Backspace and Delete empty a hole, Enter checks.
  handleKey(code: string): boolean {
    const digit = digitFrom(code);
    if (digit) {
      const peg = this.palette[digit - 1];
      if (peg !== undefined) this.select(peg);
      return true;
    }
    switch (code) {
      case 'ArrowLeft': this.cursor = Math.max(this.cursor - 1, 0); return true;
      case 'ArrowRight': this.cursor = Math.min(this.cursor + 1, this.ruleSet.pegs - 1); return true;
      case 'Enter': this.check(); return true;
      case 'Delete': this.clear(this.cursor); return true;
      case 'Backspace':
        // An empty hole: the one before it, as when typing.
        if (this.current[this.cursor] === null && this.cursor > 0) this.cursor--;
        this.clear(this.cursor);
        return true;
      default: return false;
    }
  }

  stats(): Stat[] {
    return [{ key: 'guesses', label: 'Guesses', value: `${this.guesses.length}/${this.tries}` }];
  }

  private place(peg: number): void {
    if (!this.canPlace(peg)) return;
    this.current = this.current.map((placed, i) => (i === this.cursor ? peg : placed));
    this._incomplete = false;
    // On to the next hole left, after the cursor first.
    const { pegs } = this.ruleSet;
    const next = Array.from({ length: pegs - 1 }, (_, step) => (this.cursor + step + 1) % pegs).find((i) => this.current[i] === null);
    if (next !== undefined) this.cursor = next;
  }

  private selectSlot(index: number): void {
    if (index < 0 || index >= this.ruleSet.pegs) return;
    if (index === this.cursor) this.clear(index);
    this.cursor = index;
  }

  private clear(index: number): void {
    if (this.current[index] === null) return;
    this.current = this.current.map((placed, i) => (i === index ? null : placed));
  }

  private check(): void {
    if (this.isOver) return;
    if (!this.isFull) {
      this._incomplete = true;
      return;
    }
    const pegs = this.current as number[];
    this.guesses.push({ pegs, ...score(this.code, pegs) });
    this.current = Array<number | null>(this.ruleSet.pegs).fill(null);
    this.cursor = 0;
    this._incomplete = false;
  }
}
