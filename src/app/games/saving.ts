// A game's saved state; versioned per game (GameDefinition.saveVersion).
export type Snapshot = Record<string, unknown>;
// The version every game's saves started at. Bump a game's own saveVersion, not this.
export const SAVE_VERSION = 7;

// Saving, shared by the cabinet's games (Game) and the bonus games (BonusGame):
// a JSON-safe copy of the game's state, and putting it back.
export interface SavableGame {
  snapshot?(): Snapshot;
  restore?(snapshot: Snapshot): void;
}

// Shared by GameDefinition and BonusGameDefinition.
export interface SavableDefinition {
  // Bump whenever this game's saved fields change: its older saves are then dropped
  // instead of restored into the wrong shape. Defaults to SAVE_VERSION.
  saveVersion?: number;
}

// Deep copies of the listed fields (private ones included: they are plain properties at runtime).
// A field the game doesn't have is a typo or a rename: it throws rather than save nothing.
export function pickFields(game: object, fields: readonly string[]): Snapshot {
  const source = game as Record<string, unknown>;
  return Object.fromEntries(fields.map((field) => {
    if (!(field in source)) throw new Error(`Can't save "${field}": the game has no such field.`);
    return [field, structuredClone(source[field])];
  }));
}

export function applyFields(game: object, snapshot: Snapshot, fields: readonly string[]): void {
  const target = game as Record<string, unknown>;
  fields.forEach((field) => {
    if (!(field in snapshot)) throw new Error(`Saved game is missing "${field}".`);
    target[field] = structuredClone(snapshot[field]);
  });
}
