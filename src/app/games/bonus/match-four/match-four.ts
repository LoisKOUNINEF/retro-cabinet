import { MatchFourBoardComponent, type MatchFourBoardConfig } from '../../../components/match-four-board/match-four-board.component.js';
import type { TallyResult } from '../../../services/persistence/persistence.service.js';
import { applyFields, choiceOf, pickFields, type Random, type Settings, type Snapshot, PICK_CODES, type KeyHint, DIFFICULTY_OPTION, type Difficulty, clamp } from '../../game.js';
import { clickHint, type BonusGame, type BonusGameDefinition } from '../bonus-game.js';
import { digitFrom } from '../digit-key.js';
import { OpponentTurn } from '../opponent-turn.js';
import { FIRST_OPTION } from '../turns.js';
import { COLOUR_OPTION, MATCH_FOUR_OPTIONS, chooseColumn } from './ai.js';
import { COLUMNS, MatchFour, other, type Disc } from './rules.js';

const CENTRE = Math.floor(COLUMNS / 2);
const capitalized = (disc: Disc) => disc[0]!.toUpperCase() + disc.slice(1);

export interface MatchFourOptions {
  playerDisc: Disc;
  difficulty: Difficulty;
  aiFirst: boolean;
  random: Random;
}

// Saved: the MatchFour's fields, and the round's own.
const GAME_FIELDS = ['board', 'turn', 'result', 'winLine', 'lastCell'];
const SAVED_FIELDS = ['cursor'];

// One round against the AI: the player's drops, the AI's (after AI_DELAY_MS), the keyboard cursor.
export class MatchFourRound implements BonusGame {
  readonly clickHints = clickHint('a column.');
  readonly rules = [
    'Goal: line up 4 of your discs across, down or diagonally.',
    'Discs drop to the lowest free spot.',
    'A full board without a line is a draw.',
  ];
  readonly keyHints: KeyHint[] = [{ action: 'Aim', codes: ['ArrowLeft', 'ArrowRight'] }, { action: 'Drop', codes: PICK_CODES }, { action: 'Drop in a column', keys: '1 to 7' }];
  readonly game: MatchFour;
  // Keyboard cursor, as a column.
  cursor = CENTRE;
  private readonly _opponent = new OpponentTurn(() => this.aiPlays());

  constructor(private readonly options: MatchFourOptions) {
    const { playerDisc, aiFirst } = options;
    this.game = new MatchFour(aiFirst ? other(playerDisc) : playerDisc);
    if (aiFirst) this._opponent.start();
  }

  get playerDisc(): Disc {
    return this.options.playerDisc;
  }

  // Only the player's turn, in a round still going, accepts drops.
  get locked(): boolean {
    return this.game.result !== null || this.game.turn !== this.playerDisc;
  }

  get isOver(): boolean {
    return this.game.result !== null;
  }

  get outcome(): TallyResult | null {
    const { result } = this.game;
    if (!result) return null;
    return result === 'draw' ? 'draws' : result === this.playerDisc ? 'wins' : 'losses';
  }

  get status(): string {
    const { result } = this.game;
    if (result === 'draw') return 'Draw.';
    if (result === this.playerDisc) return 'You win!';
    if (result) return 'Your opponent wins.';
    return this.locked ? 'Thinking…' : `Your turn (${capitalized(this.playerDisc)}).`;
  }

  snapshot(): Snapshot {
    return { ...pickFields(this, SAVED_FIELDS), game: pickFields(this.game, GAME_FIELDS) };
  }

  restore(snapshot: Snapshot): void {
    applyFields(this, snapshot, SAVED_FIELDS);
    applyFields(this.game, snapshot['game'] as Snapshot, GAME_FIELDS);
    this._opponent.resume(this.locked && !this.isOver);
  }

  nextTickIn(): number | null {
    return this._opponent.wait;
  }

  tick(dt: number): void {
    this._opponent.tick(dt);
  }

  select(column: number): void {
    if (this.locked || !this.game.drop(column)) return;
    this.cursor = column;
    if (!this.game.result) this._opponent.start();
  }

  private aiPlays(): void {
    const { board, turn } = this.game;
    this.game.drop(chooseColumn(board, turn, this.options.difficulty, this.options.random));
  }

  // ←/→ move the cursor, Enter or Space drops there; 1–7 drop straight in a column.
  handleKey(code: string): boolean {
    if (code === 'Enter' || code === 'Space') {
      this.select(this.cursor);
      return true;
    }
    if (code === 'ArrowLeft' || code === 'ArrowRight') {
      this.cursor = clamp(this.cursor + (code === 'ArrowLeft' ? -1 : 1), 0, COLUMNS - 1);
      return true;
    }
    const digit = digitFrom(code);
    if (!digit || digit > COLUMNS) return false;
    this.cursor = digit - 1;
    this.select(this.cursor);
    return true;
  }
}

export const matchFourGame: BonusGameDefinition<MatchFourRound, MatchFourBoardConfig> = {
  id: 'match-four',
  options: MATCH_FOUR_OPTIONS,
  create: (settings: Settings, random: Random) => new MatchFourRound({
    playerDisc: choiceOf(settings, COLOUR_OPTION),
    difficulty: choiceOf(settings, DIFFICULTY_OPTION),
    aiFirst: choiceOf(settings, FIRST_OPTION) === 'ai',
    random,
  }),
  board: {
    create: (el, config, onSelect) => new MatchFourBoardComponent(el, config, onSelect),
    config: ({ game, cursor, locked }) => ({ board: [...game.board], winLine: game.winLine, lastCell: game.lastCell, cursor, locked }),
  },
  // Results are kept per difficulty.
  results: { kind: 'tally', key: (settings) => choiceOf(settings, DIFFICULTY_OPTION) },
};
