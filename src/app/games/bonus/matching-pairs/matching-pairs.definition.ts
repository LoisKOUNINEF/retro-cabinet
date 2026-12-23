import {
  MatchingPairsBoardComponent, type MatchingPairsBoardConfig,
} from '../../../components/matching-pairs-board/matching-pairs-board.component.js';
import { choiceOf, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { MatchingPairs } from './matching-pairs.js';

export const CARDS_OPTION: GameOption<'12' | '16' | '20' | '24'> = {
  key: 'cards',
  label: 'Cards',
  choices: [{ value: '12', label: '12' }, { value: '16', label: '16' }, { value: '20', label: '20' }, { value: '24', label: '24' }],
  defaultValue: '16',
};

// Misses allowed before the round is lost.
export const TRIES_OPTION: GameOption<'unlimited' | '5' | '10' | '15' | '20'> = {
  key: 'tries',
  label: 'Tries',
  choices: [
    { value: 'unlimited', label: 'Unlimited' },
    { value: '5', label: '5' },
    { value: '10', label: '10' },
    { value: '15', label: '15' },
    { value: '20', label: '20' },
  ],
};

// How long two different cards stay face up before turning back, in ms; 'click': until a card is picked.
export const REVEAL_OPTION: GameOption<'500' | '1000' | '2000' | '3000' | 'click'> = {
  key: 'reveal',
  label: 'Reveal time',
  choices: [
    { value: '500', label: '0.5 s' },
    { value: '1000', label: '1 s' },
    { value: '2000', label: '2 s' },
    { value: '3000', label: '3 s' },
    { value: 'click', label: 'Until click' },
  ],
  defaultValue: '1000',
};

export const MATCHING_PAIRS_OPTIONS: GameOption[] = [CARDS_OPTION, TRIES_OPTION, REVEAL_OPTION];

// The results' key: one tally (and best) per deck size and tries.
const resultKey = (settings: Settings) => `${choiceOf(settings, CARDS_OPTION)}-${choiceOf(settings, TRIES_OPTION)}`;

export const matchingPairsGame: BonusGameDefinition<MatchingPairs, MatchingPairsBoardConfig> = {
  id: 'matching-pairs',
  options: MATCHING_PAIRS_OPTIONS,
  create: (settings: Settings, random: Random) => {
    const tries = choiceOf(settings, TRIES_OPTION);
    const reveal = choiceOf(settings, REVEAL_OPTION);
    return new MatchingPairs({
      cards: Number(choiceOf(settings, CARDS_OPTION)),
      tries: tries === 'unlimited' ? null : Number(tries),
      revealMs: reveal === 'click' ? null : Number(reveal),
      random,
    });
  },
  board: {
    create: (el, config, onSelect) => new MatchingPairsBoardComponent(el, config, onSelect),
    config: (game) => ({
      cards: game.cards.map(({ face, state }) => ({ face, state })),
      columns: game.columns,
      cursor: game.cursor,
      turningBack: game.turningBack,
      locked: game.outcome !== null,
    }),
  },
  results: { kind: 'tally', key: resultKey, draws: false, best: { label: 'Fewest misses', score: (game) => game.misses } },
};
