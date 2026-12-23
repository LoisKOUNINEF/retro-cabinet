import { choiceOf, defaultSettings, isOn, livesFrom, livesOption, onOff, validSettings } from '#root/dist/src/app/games/options.js';

describe('Game options', () => {
  it('offers the original lives (shown) or 3, 6, 9, 99, defaulting to the original', () => {
    const option = livesOption(5);
    expect(option.choices.map((c) => c.value)).toEqual(['original', '3', '6', '9', '99']);
    expect(option.choices[0].label).toBe('Original (5)');
    expect(defaultSettings([option])).toEqual({ lives: 'original' });
  });

  it('leaves out the fixed choice equal to the original count', () => {
    expect(livesOption(3).choices.map((c) => c.value)).toEqual(['original', '6', '9', '99']);
  });

  it('reads the lives from settings, falling back to the original count', () => {
    expect(livesFrom({ lives: '9' }, 5)).toBe(9);
    expect(livesFrom({ lives: 'original' }, 5)).toBe(5);
    expect(livesFrom({ lives: '42' }, 5)).toBe(5);
    expect(livesFrom({}, 5)).toBe(5);
  });

  it('builds on/off toggles that default to off', () => {
    const option = onOff('time', 'Time limit');
    expect(option.label).toBe('Time limit');
    expect(defaultSettings([option])).toEqual({ time: 'off' });
    expect(option.choices.map((c) => c.value)).toEqual(['off', 'on']);
  });

  it('builds toggles that default to on when asked', () => {
    expect(defaultSettings([onOff('shields', 'Shields', true)])).toEqual({ shields: 'on' });
  });

  it('reads a toggle, falling back to its default when missing or invalid', () => {
    const shields = onOff('shields', 'Shields', true);
    expect(isOn({ shields: 'off' }, shields)).toBe(false);
    expect(isOn({}, shields)).toBe(true);
    expect(isOn({ shields: 'maybe' }, shields)).toBe(true);
    expect(isOn({}, onOff('time', 'Time limit'))).toBe(false);
  });

  it('reads a choice, falling back to the declared default, else the first choice', () => {
    const choices = [{ value: 'easy', label: 'Easy' }, { value: 'hard', label: 'Hard' }];
    expect(choiceOf({ difficulty: 'hard' }, { key: 'difficulty', label: '', choices })).toBe('hard');
    expect(choiceOf({ difficulty: 'nope' }, { key: 'difficulty', label: '', choices })).toBe('easy');
    expect(choiceOf({}, { key: 'difficulty', label: '', choices, defaultValue: 'hard' })).toBe('hard');
  });

  it('takes stored options only when they are still valid, whatever was stored', () => {
    const option = { key: 'speed', label: 'Speed', choices: [{ value: 'slow', label: 'Slow' }, { value: 'fast', label: 'Fast' }] };
    const speeds = [{ speed: 'fast' }, { speed: 'gone' }, { speed: 1 }, {}, null, 'text', [1]].map((stored) => validSettings(stored, [option]).speed);
    expect(speeds).toEqual(['fast', 'slow', 'slow', 'slow', 'slow', 'slow', 'slow']);
  });
});
