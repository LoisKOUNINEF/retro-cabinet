// A user-selectable setting shown in the HUD, e.g. Maze Chase's maze. The default is
// `defaultValue`, else the first choice. T narrows the values, read back with choiceOf().
export interface GameOption<T extends string = string> {
  key: string;
  label: string;
  choices: readonly { value: T; label: string }[];
  defaultValue?: T;
}

// The option's value in `settings`, typed; its default when missing or not one of its choices.
export function choiceOf<T extends string>(settings: Settings, option: GameOption<T>): T {
  const chosen = option.choices.find((choice) => choice.value === settings[option.key]);
  return chosen?.value ?? option.defaultValue ?? option.choices[0]!.value;
}

export type Settings = Record<string, string>;

// Each option's value in `stored`, which may be anything (a save, an older version's settings):
// its default when missing or no longer one of its choices.
export function validSettings(stored: unknown, options: readonly GameOption[] = []): Settings {
  const settings = typeof stored === 'object' && stored !== null ? stored as Settings : {};
  return Object.fromEntries(options.map((option) => [option.key, choiceOf(settings, option)]));
}

export const defaultSettings = (options?: readonly GameOption[]) => validSettings({}, options);

export type Difficulty = 'easy' | 'medium' | 'hard';

// How well the computer plays, in the games with an opponent.
export const DIFFICULTY_OPTION: GameOption<Difficulty> = {
  key: 'difficulty',
  label: 'Difficulty',
  choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }],
  defaultValue: 'medium',
};

const LIVES_CHOICES = [3, 6, 9, 99];

// "Lives": the game's original count (its arcade cabinet's default), or a fixed one other than it.
export function livesOption(original: number): GameOption {
  return {
    key: 'lives',
    label: 'Lives',
    choices: [
      { value: 'original', label: `Original (${original})` },
      ...LIVES_CHOICES.filter((n) => n !== original).map((n) => ({ value: String(n), label: String(n) })),
    ],
  };
}

// The chosen lives; `original` when missing, 'original' or not one of the choices.
export function livesFrom(settings: Settings, original: number): number {
  const lives = Number(settings.lives);
  return LIVES_CHOICES.includes(lives) ? lives : original;
}

export type OnOff = GameOption<'on' | 'off'>;

// A boolean setting, off unless defaultOn; read it with isOn().
export function onOff(key: string, label: string, defaultOn = false): OnOff {
  return { key, label, choices: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }], defaultValue: defaultOn ? 'on' : 'off' };
}

export const isOn = (settings: Settings, option: OnOff) => choiceOf(settings, option) === 'on';

// Shooters: fire on their own, the action button or a fire key held to cease fire (TouchLayout.autoFire).
export const autoFireOption = onOff('autoFire', 'Auto-fire');
