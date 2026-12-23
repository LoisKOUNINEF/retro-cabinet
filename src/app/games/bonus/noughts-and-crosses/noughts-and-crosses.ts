import { TicTacToeBoardComponent, type TicTacToeBoardConfig } from '../../../components/tictactoe-board/tictactoe-board.component.js';
import type { TallyResult } from '../../../services/persistence/persistence.service.js';
import { applyFields, choiceOf, pickFields, type Random, type Settings, type Snapshot, ARROW_CODES, PICK_CODES, type KeyHint } from '../../game.js';
import { clickHint, type BonusGame, type BonusGameDefinition } from '../bonus-game.js';
import { arrowTarget } from '../grid.js';
import { OpponentTurn } from '../opponent-turn.js';
import { DIFFICULTY_OPTION, FIRST_OPTION, MARK_OPTION, TICTACTOE_OPTIONS, chooseMove, type Difficulty } from './ai.js';
import { TicTacToe, other, type Mark } from './tictactoe.js';

const CENTRE = 4;

export interface NoughtsCrossesOptions {
  playerMark: Mark;
  difficulty: Difficulty;
  aiFirst: boolean;
  random: Random;
}

// Saved: the TicTacToe's fields, and the round's own.
const GAME_FIELDS = ['board', 'turn', 'result', 'winLine'];
const SAVED_FIELDS = ['cursor'];

// One round against the AI: the player's moves, the AI's (after AI_DELAY_MS), the keyboard cursor.
export class NoughtsCrosses implements BonusGame {
  readonly clickHints = clickHint('a square.');
  readonly rules = [
    'Goal: 3 in a row, across, down or diagonally.',
    'A full board without a line is a draw.',
  ];
  readonly keyHints: KeyHint[] = [{ action: 'Move', codes: ARROW_CODES }, { action: 'Play', codes: PICK_CODES }];
  readonly game: TicTacToe;
  // Keyboard cursor, as a cell index.
  cursor = CENTRE;
  private readonly _opponent = new OpponentTurn(() => this.aiPlays());

  constructor(private readonly options: NoughtsCrossesOptions) {
    const { playerMark, aiFirst } = options;
    this.game = new TicTacToe(aiFirst ? other(playerMark) : playerMark);
    if (aiFirst) this._opponent.start();
  }

  get playerMark(): Mark {
    return this.options.playerMark;
  }

  // Only the player's turn, in a round still going, accepts moves.
  get locked(): boolean {
    return this.game.result !== null || this.game.turn !== this.playerMark;
  }

  get isOver(): boolean {
    return this.game.result !== null;
  }

  get outcome(): TallyResult | null {
    const { result } = this.game;
    if (!result) return null;
    return result === 'draw' ? 'draws' : result === this.playerMark ? 'wins' : 'losses';
  }

  get status(): string {
    const { result } = this.game;
    if (result === 'draw') return 'Draw.';
    if (result === this.playerMark) return 'I win!';
    if (result) return 'Evil Me wins.';
    return this.locked ? 'Evil Me is thinking…' : `My turn (${this.playerMark}).`;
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

  select(index: number): void {
    if (this.locked || !this.game.play(index)) return;
    this.cursor = index;
    if (!this.game.result) this._opponent.start();
  }

  private aiPlays(): void {
    const { board, turn } = this.game;
    this.game.play(chooseMove(board, turn, this.options.difficulty, this.options.random));
  }

  handleKey(code: string): boolean {
    if (code === 'Enter' || code === 'Space') {
      this.select(this.cursor);
      return true;
    }
    const target = arrowTarget(code, this.cursor, this.game.board.length, { columns: 3 });
    if (target === null) return false;
    this.cursor = target;
    return true;
  }
}

export const noughtsCrossesGame: BonusGameDefinition<NoughtsCrosses, TicTacToeBoardConfig> = {
  id: 'noughts-and-crosses',
  // Its id when it was the only bonus game: tallies and options carry over.
  storageId: 'secret',
  options: TICTACTOE_OPTIONS,
  create: (settings: Settings, random: Random) => new NoughtsCrosses({
    playerMark: choiceOf(settings, MARK_OPTION),
    difficulty: choiceOf(settings, DIFFICULTY_OPTION),
    aiFirst: choiceOf(settings, FIRST_OPTION) === 'ai',
    random,
  }),
  board: {
    create: (el, config, onSelect) => new TicTacToeBoardComponent(el, config, onSelect),
    config: ({ game, cursor, locked }) => ({ board: [...game.board], winLine: game.winLine, cursor, locked }),
  },
  // Results are kept per difficulty, tallied as the two sides: me against Evil Me.
  results: { kind: 'tally', key: (settings) => choiceOf(settings, DIFFICULTY_OPTION), labels: { wins: 'Me', losses: 'Evil Me' } },
};
