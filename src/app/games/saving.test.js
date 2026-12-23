import { applyFields, pickFields } from '#root/dist/src/app/games/saving.js';

describe('Saving fields', () => {
  it('deep-copies the listed fields and puts them back', () => {
    const game = { score: 10, board: [[1]] };
    const snapshot = pickFields(game, ['score', 'board']);
    game.board[0][0] = 2;
    expect(snapshot).toEqual({ score: 10, board: [[1]] });

    applyFields(game, snapshot, ['score', 'board']);
    expect(game.board).toEqual([[1]]);
  });

  it('throws on a field the game does not have, or a save that lacks one', () => {
    expect(() => pickFields({ score: 10 }, ['scroe'])).toThrow();
    expect(() => applyFields({ score: 10 }, {}, ['score'])).toThrow();
  });
});
