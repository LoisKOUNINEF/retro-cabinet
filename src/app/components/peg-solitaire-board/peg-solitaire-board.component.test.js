import { PegSolitaireBoardComponent } from '#root/dist/src/app/components/peg-solitaire-board/peg-solitaire-board.component.js';

// A 7×7 grid: the first row off the board, the rest holes with pegs but the centre.
const config = (overrides = {}) => ({
  holes: Array.from({ length: 49 }, (_, i) => ({
    state: i < 7 ? 'off' : i === 24 ? 'empty' : 'peg',
    selected: false,
    target: false,
    disabled: i < 7,
  })),
  cursor: 24,
  centre: null,
  canUndo: null,
  ...overrides,
});
const hole = (index) => $(`.peg-solitaire__hole[data-index="${index}"]`);
const undo = () => $('.peg-solitaire__undo');

describe('PegSolitaireBoardComponent', () => {
  let host;
  let board;
  let picks;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    picks = [];
    board = new PegSolitaireBoardComponent(host, config(), (index, action) => picks.push([index, action]));
    board.render();
  });

  afterEach(() => board.destroy());

  it('renders the holes, the gaps off the board and the cursor, naming each hole', () => {
    expect($$('.peg-solitaire__hole').length).toBe(42);
    expect($$('.peg-solitaire__gap').length).toBe(7);
    expect(hole(8).getAttribute('aria-label')).toBe('B2: peg');
    expect(hole(24).getAttribute('aria-label')).toBe('D4: empty');
    expect(hole(24).classList.contains('peg-solitaire__hole--cursor')).toBeTruthy();
    expect(undo()).toBeFalsy();
  });

  it('picks a hole on a click', () => {
    hole(10).click();
    hole(24).click();
    expect(picks).toEqual([[10, 'hole'], [24, 'hole']]);
  });

  it('marks the picked peg, its targets and the centre, only rebuilding the holes that changed', () => {
    const untouched = hole(40);
    const holes = config().holes.map((h) => ({ ...h }));
    holes[10] = { ...holes[10], selected: true };
    holes[24] = { ...holes[24], target: true };
    board.update(config({ holes, centre: 24 }));
    expect(hole(40)).toBe(untouched);
    expect(hole(10).classList.contains('peg-solitaire__hole--selected')).toBeTruthy();
    expect(hole(10).getAttribute('aria-pressed')).toBe('true');
    expect(hole(10).getAttribute('aria-label')).toBe('B4: peg, picked');
    expect(hole(24).classList.contains('peg-solitaire__hole--target')).toBeTruthy();
    expect(hole(24).getAttribute('aria-label')).toBe('D4: empty, jump here, centre');
  });

  it('shows Undo with its option, disabled with nothing to take back', () => {
    board.update(config({ canUndo: false }));
    expect(undo().disabled).toBe(true);
    board.update(config({ canUndo: true }));
    undo().click();
    expect(picks).toEqual([[0, 'undo']]);
  });

  it('moves the focus on to a peg that can jump when the focused one is disabled', () => {
    hole(10).focus();
    const holes = config().holes.map((h) => ({ ...h }));
    holes[10] = { ...holes[10], state: 'empty', disabled: true };
    board.update(config({ holes }));
    expect(document.activeElement).toBe(hole(7));
  });
});
