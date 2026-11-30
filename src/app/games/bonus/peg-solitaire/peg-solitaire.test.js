import { defaultSettings } from '#root/dist/src/app/games/game.js';
import { CENTRE } from '#root/dist/src/app/games/bonus/peg-solitaire/boards.js';
import { PegSolitaire, pegSolitaireGame } from '#root/dist/src/app/games/bonus/peg-solitaire/peg-solitaire.js';

const create = (options = {}) => new PegSolitaire({ board: 'english', undo: false, centre: false, ...options });

// Leaves only the given pegs on the board.
const only = (game, holes) => {
  game.pegs.fill(false);
  holes.forEach((i) => (game.pegs[i] = true));
};

// Picks the peg, then the hole it jumps to.
const jump = (game, from, to) => {
  game.select(from);
  game.select(to);
};

describe('PegSolitaire', () => {
  it('start: 32 pegs around the empty centre, waiting for the player', () => {
    const game = create();
    expect(game.pegsLeft).toBe(32);
    expect(game.pegs[CENTRE]).toBe(false);
    expect(game.cursor).toBe(CENTRE);
    expect(game.isOver).toBe(false);
    expect(game.outcome).toBe(null);
    expect(game.awaitsPlayer).toBe(true);
    expect(game.nextTickIn()).toBe(null);
    expect(game.status).toBe('Pick a peg to jump.');
  });

  it('select: picks a peg that can jump, then jumps into a highlighted hole', () => {
    const game = create();
    game.select(10);
    expect(game.selected).toBe(10);
    expect(game.targets).toEqual([{ from: 10, over: 17, to: 24 }]);
    expect(game.status).toBe('Jump to a highlighted hole.');
    game.select(CENTRE);
    expect(game.pegs[10]).toBe(false);
    expect(game.pegs[17]).toBe(false);
    expect(game.pegs[CENTRE]).toBe(true);
    expect(game.selected).toBe(null);
    expect(game.cursor).toBe(CENTRE);
    expect(game.history).toEqual([{ from: 10, over: 17, to: 24 }]);
    expect(game.stats()).toEqual([{ key: 'pegs', label: 'Pegs left', value: 31 }, { key: 'moves', label: 'Moves', value: 1 }]);
  });

  it('select: the picked peg again lets go of it, another one takes its place', () => {
    const game = create();
    game.select(10);
    game.select(10);
    expect(game.selected).toBe(null);
    game.select(10);
    game.select(22);
    expect(game.selected).toBe(22);
  });

  it('select: pegs that cannot jump, holes out of reach and gaps off the board do nothing', () => {
    const game = create();
    game.select(16);
    expect(game.selected).toBe(null);
    game.select(10);
    game.select(0);
    expect(game.selected).toBe(10);
    expect(game.cursor).toBe(10);
    // A peg that can't jump: the picked one stays picked.
    game.select(16);
    expect(game.selected).toBe(10);
    expect(game.pegsLeft).toBe(32);
    expect(game.canPick(16)).toBe(false);
    expect(game.canPick(22)).toBe(true);
    expect(game.canPick(CENTRE)).toBe(true);
  });

  it('undo: takes back the moves one at a time, only with its option', () => {
    const off = create();
    jump(off, 10, CENTRE);
    off.select(0, 'undo');
    expect(off.pegsLeft).toBe(31);
    expect(off.handleKey('KeyU')).toBe(false);

    const game = create({ undo: true });
    expect(game.canUndo).toBe(false);
    jump(game, 10, CENTRE);
    jump(game, 15, 17);
    expect(game.canUndo).toBe(true);
    game.select(0, 'undo');
    expect(game.pegs[15]).toBe(true);
    expect(game.pegs[16]).toBe(true);
    expect(game.pegs[17]).toBe(false);
    expect(game.cursor).toBe(15);
    expect(game.handleKey('KeyU')).toBe(true);
    expect(game.pegsLeft).toBe(32);
    expect(game.history).toEqual([]);
    expect(game.canUndo).toBe(false);
  });

  it('undo: refused once the round is over (it was tallied)', () => {
    const game = create({ undo: true });
    only(game, [22, 23]);
    jump(game, 22, CENTRE);
    expect(game.isOver).toBe(true);
    expect(game.canUndo).toBe(false);
    game.select(0, 'undo');
    expect(game.pegsLeft).toBe(1);
  });

  it('outcome: one peg left wins, anywhere without the centre rule', () => {
    const game = create();
    only(game, [2, 3]);
    jump(game, 2, 4);
    expect(game.isOver).toBe(true);
    expect(game.outcome).toBe('wins');
    expect(game.status).toBe('One peg left: you win! Press Enter or New round to play again.');
  });

  it('outcome: with the centre rule, one peg wins only in the centre', () => {
    const game = create({ centre: true });
    expect(game.rules[0]).toBe('Goal: leave a single peg, in the centre.');
    only(game, [2, 3]);
    jump(game, 2, 4);
    expect(game.outcome).toBe('losses');
    expect(game.status).toBe('One peg left, but not in the centre. Press Enter or New round to play again.');

    const centred = create({ centre: true });
    only(centred, [22, 23]);
    jump(centred, 22, CENTRE);
    expect(centred.outcome).toBe('wins');
    expect(centred.status).toContain('One peg left, in the centre: you win!');
  });

  it('outcome: no jump left with several pegs loses', () => {
    const game = create();
    only(game, [2, 4, 22, 23]);
    jump(game, 22, CENTRE);
    expect(game.outcome).toBe('losses');
    expect(game.status).toBe('No jump left: 3 pegs remain. Press Enter or New round to play again.');
    // Nothing more to pick.
    game.select(2);
    expect(game.selected).toBe(null);
  });

  it('options: the centre rule only applies to the English board', () => {
    const game = create({ board: 'european', centre: true });
    expect(game.centreFinish).toBe(false);
    expect(game.pegsLeft).toBe(36);
    expect(game.rules[0]).toBe('Goal: leave a single peg.');
  });

  it('keys: arrows move, stopping at the edge, Enter and Space pick, Escape lets go', () => {
    const game = create();
    expect(game.handleKey('ArrowUp')).toBe(true);
    expect(game.cursor).toBe(17);
    expect(game.handleKey('Enter')).toBe(true);
    expect(game.selected).toBe(null);
    game.handleKey('ArrowUp');
    expect(game.cursor).toBe(10);
    game.handleKey('Space');
    expect(game.selected).toBe(10);
    expect(game.handleKey('Escape')).toBe(true);
    expect(game.selected).toBe(null);
    // Nothing picked: Escape is left to the page.
    expect(game.handleKey('Escape')).toBe(false);
    // The top of the cross: no hole further up, nor to the left of the arm's end.
    game.handleKey('ArrowUp');
    game.handleKey('ArrowUp');
    expect(game.cursor).toBe(3);
    game.handleKey('ArrowLeft');
    game.handleKey('ArrowLeft');
    expect(game.cursor).toBe(2);
    // The left arm's top row: nothing above it.
    game.cursor = 14;
    game.handleKey('ArrowUp');
    expect(game.cursor).toBe(14);
    game.cursor = 15;
    game.handleKey('ArrowLeft');
    expect(game.cursor).toBe(14);
    expect(game.handleKey('KeyQ')).toBe(false);
  });

  it('hints: Undo listed only with its option', () => {
    expect(create().keyHints.map((hint) => hint.action)).toEqual(['Move', 'Pick or jump', 'Cancel']);
    expect(create({ undo: true }).keyHints.map((hint) => hint.action)).toEqual(['Move', 'Pick or jump', 'Cancel', 'Undo']);
    expect(create({ undo: true }).rules).toContain('Moves can be undone until the round ends.');
  });

  it('saves: a round restores to the same pegs, picked peg and moves', () => {
    const game = create({ undo: true });
    jump(game, 10, CENTRE);
    game.select(31);
    const snapshot = JSON.parse(JSON.stringify(game.snapshot()));
    const copy = create({ undo: true });
    copy.restore(snapshot);
    expect(copy.snapshot()).toEqual(game.snapshot());
    expect(copy.selected).toBe(31);
    copy.select(0, 'undo');
    expect(copy.pegsLeft).toBe(32);
  });

  it('saves: pegs that do not fit the board are refused', () => {
    const european = create({ board: 'european' });
    expect(() => create().restore(european.snapshot())).toThrow();
    expect(() => create().restore({ ...create().snapshot(), pegs: [true] })).toThrow();
  });

  it('definition: results kept per board, and the centre rule on the English one', () => {
    const { key } = pegSolitaireGame.results;
    expect(key(defaultSettings(pegSolitaireGame.options))).toBe('english-off');
    expect(key({ board: 'english', centre: 'on' })).toBe('english-on');
    expect(key({ board: 'european', centre: 'on' })).toBe('european');
    const game = pegSolitaireGame.create({ board: 'european' }, Math.random);
    expect(game.board).toBe('european');
  });

  it('definition: the board shows the gaps, pegs, picked peg and its targets', () => {
    const game = create({ undo: true, centre: true });
    game.select(10);
    const config = pegSolitaireGame.board.config(game, true);
    expect(config.holes.length).toBe(49);
    expect(config.holes[0]).toEqual({ state: 'off', selected: false, target: false, disabled: true });
    expect(config.holes[10]).toEqual({ state: 'peg', selected: true, target: false, disabled: false });
    expect(config.holes[CENTRE]).toEqual({ state: 'empty', selected: false, target: true, disabled: false });
    expect(config.holes[16].disabled).toBe(true);
    expect(config.centre).toBe(CENTRE);
    expect(config.canUndo).toBe(false);
    expect(pegSolitaireGame.board.config(create(), true).canUndo).toBe(null);
    expect(pegSolitaireGame.board.config(create(), true).centre).toBe(null);
  });
});
