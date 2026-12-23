import { validSettings, type GameOption, type Settings } from '../games/options.js';
import { SAVE_VERSION, type SavableDefinition, type SavableGame } from '../games/saving.js';
import { PersistenceService } from '../services/persistence/persistence.service.js';

export interface OpenedGame<G> {
  game: G;
  settings: Settings;
  // It comes from a save, rather than new.
  isResumed: boolean;
}

// A game's save, for both game views: opening it, writing it, dropping it.
export class SavedGameSlot<G extends SavableGame & { readonly isOver: boolean }> {
  private readonly _storage = PersistenceService.getInstance();

  constructor(
    // Names the stored options and save.
    private readonly id: string,
    private readonly definition: SavableDefinition & { options?: GameOption[] },
    private readonly create: (settings: Settings) => G,
  ) {}

  // The saved game if there is a usable one, else a new game with the remembered options.
  open(): OpenedGame<G> {
    const resumed = this.resume();
    if (resumed) return resumed;
    const settings = this._storage.settings(this.id, this.definition.options);
    return { game: this.create(settings), settings, isResumed: false };
  }

  // A finished game isn't kept, nor one that can't be saved.
  save(game: G, settings: Settings): void {
    if (game.isOver || !game.snapshot) return;
    this._storage.saveGame(this.id, {
      version: this.version,
      settings,
      state: game.snapshot(),
      savedAt: new Date().toISOString(),
    });
  }

  drop(): void {
    this._storage.deleteSave(this.id);
  }

  private get version(): number {
    return this.definition.saveVersion ?? SAVE_VERSION;
  }

  private resume(): OpenedGame<G> | null {
    const { id } = this;
    const { options = [] } = this.definition;
    const save = this._storage.savedGame(id, this.version);
    if (!save) return null;
    try {
      // Settings no longer valid (an option or choice removed): the state may not fit either.
      // An option added since the save takes its default.
      const settings = validSettings(save.settings, options);
      const outdated = options.some(({ key }) => key in save.settings && settings[key] !== save.settings[key]);
      if (outdated) throw new Error(`${id}'s saved options are outdated.`);
      const game = this.create(settings);
      if (!game.restore) throw new Error(`${id} can't restore a save.`);
      game.restore(save.state);
      return { game, settings, isResumed: true };
    } catch {
      // Corrupt or outdated save: start over.
      this.drop();
      return null;
    }
  }
}
