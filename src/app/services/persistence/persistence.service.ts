import { Service } from '../../../core/index.js';
import { SAVE_VERSION, type GameOption, type Settings, type Snapshot, validSettings } from '../../games/game.js';

const PREFIX = 'retro-cabinet';
const MAX_SCORES = 5;

export interface ScoreEntry {
  score: number;
  level: number;
  // ISO date string.
  date: string;
}

export interface SavedGame {
  version: number;
  settings: Settings;
  state: Snapshot;
  savedAt: string;
}

// Results of a turn-based game, e.g. per difficulty for a bonus game.
export interface Tally {
  wins: number;
  draws: number;
  losses: number;
}

export type TallyResult = keyof Tally;

// How the bonus games were earned: by scores (dedicated, enthusiast) or found by the player (explorer).
export const ACHIEVEMENTS = ['dedicated', 'enthusiast', 'explorer'] as const;
export type Achievement = typeof ACHIEVEMENTS[number];

// The one-time reward: the bonus games, kept once obtained.
export interface Reward {
  obtained: true;
  achievement: Achievement;
  // ISO date string.
  date: string;
}

type Kind = 'settings' | 'scores' | 'save' | 'tally' | 'best' | 'reward';

// The reward isn't per game: it's kept under this one id.
const REWARD_ID = 'bonus';

// Stored JSON is untrusted (older versions, hand edits, other code on the origin): every
// reader checks the shape it gets and treats anything else as nothing stored.
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isScoreEntry = (value: unknown): value is ScoreEntry =>
  isRecord(value) && typeof value.score === 'number' && typeof value.level === 'number' && typeof value.date === 'string';

const isSavedGame = (value: unknown): value is SavedGame =>
  isRecord(value) && typeof value.version === 'number' && isRecord(value.settings) && isRecord(value.state);

const isReward = (value: unknown): value is Reward =>
  isRecord(value) && value.obtained === true && typeof value.date === 'string'
  && ACHIEVEMENTS.some((achievement) => achievement === value.achievement);

const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

// Everything the app keeps between visits, per game: chosen options, the top-5 table
// and one saved game; and once, the reward. Plain JSON in localStorage; when storage is unavailable
// (private mode, full quota), reads fall back to defaults and writes are skipped.
export class PersistenceService extends Service<PersistenceService> {
  // A reward that couldn't be stored: kept until the page is reloaded.
  private _unstoredReward: Reward | null = null;

  // The stored options, falling back to each option's default when missing or no longer valid.
  settings(gameId: string, options: GameOption[] = []): Settings {
    return validSettings(this.read('settings', gameId), options);
  }

  saveSettings(gameId: string, settings: Settings): void {
    this.write('settings', gameId, settings);
  }

  scores(gameId: string): ScoreEntry[] {
    const scores = this.read('scores', gameId);
    return Array.isArray(scores) ? scores.filter(isScoreEntry) : [];
  }

  // Adds a result to the table: its rank (0 = best) if it made the top 5 and could be stored, else null.
  addScore(gameId: string, entry: ScoreEntry): number | null {
    if (entry.score <= 0) return null;
    // A tie ranks below the existing score (the sort is stable).
    const table = [...this.scores(gameId), entry].sort((a, b) => b.score - a.score).slice(0, MAX_SCORES);
    const rank = table.indexOf(entry);
    if (rank === -1) return null;
    return this.write('scores', gameId, table) ? rank : null;
  }

  // A save from another version of the game can't be trusted: it is dropped.
  savedGame(gameId: string, version = SAVE_VERSION): SavedGame | null {
    const save = this.read('save', gameId);
    if (save === null) return null;
    if (!isSavedGame(save) || save.version !== version) {
      this.deleteSave(gameId);
      return null;
    }
    return save;
  }

  saveGame(gameId: string, save: SavedGame): void {
    this.write('save', gameId, save);
  }

  deleteSave(gameId: string): void {
    try {
      localStorage.removeItem(this.key('save', gameId));
    } catch {
      // Storage unavailable: nothing to delete.
    }
  }

  // The tally kept under `key` (e.g. a difficulty), zeros if none yet.
  tally(gameId: string, key: string): Tally {
    const stored = this.entries('tally', gameId)[key];
    if (!isRecord(stored)) return { wins: 0, draws: 0, losses: 0 };
    return { wins: count(stored.wins), draws: count(stored.draws), losses: count(stored.losses) };
  }

  recordResult(gameId: string, key: string, result: TallyResult): Tally {
    const tally = this.tally(gameId, key);
    tally[result] += 1;
    this.writeEntry('tally', gameId, key, tally);
    return tally;
  }

  // The best (lowest) value kept under `key`, e.g. fewest misses; null if none yet.
  best(gameId: string, key: string): number | null {
    const stored = this.entries('best', gameId)[key];
    return typeof stored === 'number' && Number.isFinite(stored) ? stored : null;
  }

  // Keeps `value` under `key` if it beats (is lower than) the best so far: the best after it.
  recordBest(gameId: string, key: string, value: number): number {
    const current = this.best(gameId, key);
    if (current !== null && current <= value) return current;
    this.writeEntry('best', gameId, key, value);
    return value;
  }

  // The reward, if obtained.
  reward(): Reward | null {
    const reward = this.read('reward', REWARD_ID);
    return isReward(reward) ? reward : this._unstoredReward;
  }

  saveReward(achievement: Achievement): void {
    const reward: Reward = { obtained: true, achievement, date: new Date().toISOString() };
    if (!this.write('reward', REWARD_ID, reward)) this._unstoredReward = reward;
  }

  private key(kind: Kind, gameId: string): string {
    return `${PREFIX}:${kind}:${gameId}`;
  }

  // What's kept per key under one name (e.g. a tally per difficulty), nothing if none yet.
  private entries(kind: Kind, gameId: string): Record<string, unknown> {
    const stored = this.read(kind, gameId);
    return isRecord(stored) ? stored : {};
  }

  private writeEntry(kind: Kind, gameId: string, key: string, value: unknown): void {
    this.write(kind, gameId, { ...this.entries(kind, gameId), [key]: value });
  }

  // The parsed value, or null when missing, unreadable or not JSON.
  private read(kind: Kind, gameId: string): unknown {
    try {
      const raw = localStorage.getItem(this.key(kind, gameId));
      return raw === null ? null : (JSON.parse(raw) as unknown);
    } catch {
      return null;
    }
  }

  // False when it couldn't be stored.
  private write(kind: Kind, gameId: string, value: unknown): boolean {
    try {
      localStorage.setItem(this.key(kind, gameId), JSON.stringify(value));
      return true;
    } catch {
      // Storage unavailable or full: the game goes on, unsaved.
      return false;
    }
  }
}
