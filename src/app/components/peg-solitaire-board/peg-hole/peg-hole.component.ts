import { Component, html, nutinIf } from '../../../../core/index.js';
import { SIZE } from '../../../games/bonus/peg-solitaire/boards.js';

export type HoleState = 'off' | 'peg' | 'empty';

export interface PegHole {
  state: HoleState;
  // The peg picked to jump.
  selected: boolean;
  // A hole the picked peg can jump to.
  target: boolean;
  // The hole the last peg has to end in.
  centre: boolean;
  // Under the keyboard cursor.
  cursor: boolean;
  disabled: boolean;
  onSelect: (index: number, action?: string) => void;
}

// The catalog adds each item's index.
type IndexedHole = PegHole & { index: number };

// "D4: peg, picked": rows A to G from the top, columns from 1.
function holeLabel({ index, state, selected, target, centre }: IndexedHole): string {
  const name = `${String.fromCharCode(65 + Math.floor(index / SIZE))}${(index % SIZE) + 1}`;
  const details = [state === 'peg' ? 'peg' : 'empty', selected && 'picked', target && 'jump here', centre && 'centre'];
  return `${name}: ${details.filter(Boolean).join(', ')}`;
}

const modifiers = ({ state, selected, target, centre, cursor }: IndexedHole) => [
  `peg-solitaire__hole--${state}`,
  selected && 'peg-solitaire__hole--selected',
  target && 'peg-solitaire__hole--target',
  centre && 'peg-solitaire__hole--centre',
  cursor && 'peg-solitaire__hole--cursor',
].filter(Boolean).join(' ');

const templateFn = (hole: IndexedHole) => html`__TEMPLATE_PLACEHOLDER__`;

// One cell of PegSolitaireBoardComponent: a hole (a button picking it), or a gap off the board.
export class PegHoleComponent extends Component<HTMLElement, IndexedHole> {
  constructor(mountTarget: HTMLElement, hole: IndexedHole) {
    super({ templateFn, mountTarget, config: hole, props: { className: 'peg-solitaire__slot' } });
  }

  protected _pick(): void {
    this.config.onSelect(this.config.index, 'hole');
  }
}
