import { html, nutinIf } from '../../../core/index.js';
import { UpdatableComponent } from '../updatable-component.js';
import { PegHoleComponent, type HoleState, type PegHole } from './peg-hole/peg-hole.component.js';

export interface PegSolitaireBoardConfig {
  // The 7×7 grid's cells, in reading order: 'off' outside the board.
  holes: { state: HoleState; selected: boolean; target: boolean; disabled: boolean }[];
  // The keyboard cursor's hole.
  cursor: number;
  // The hole the last peg has to end in, marked; null without the centre rule.
  centre: number | null;
  // null: the undo option is off, no Undo button.
  canUndo: boolean | null;
}

const templateFn = (config: PegSolitaireBoardConfig) => html`__TEMPLATE_PLACEHOLDER__`;

// The board's holes, kept by index: a jump only rebuilds the holes it changed, and the Undo button.
export class PegSolitaireBoardComponent extends UpdatableComponent<PegSolitaireBoardConfig> {
  constructor(
    mountTarget: HTMLElement,
    config: PegSolitaireBoardConfig,
    // Passed to every hole as is, so unchanged holes stay equal and are kept.
    private readonly onSelect: (index: number, action?: string) => void,
  ) {
    super({ templateFn, mountTarget, config });
  }

  override registerChildren(): Nutin.ComponentConfig[] {
    const { holes, cursor, centre } = this.config;
    return this.createCatalogComponents({
      items: holes.map(({ state, selected, target, disabled }, i): PegHole => ({
        state,
        selected,
        target,
        centre: i === centre,
        cursor: i === cursor,
        disabled,
        onSelect: this.onSelect,
      })),
      selector: 'holes',
      elementName: 'peg-hole',
      component: PegHoleComponent,
      keepBy: (_hole: PegHole, index: number) => index,
    });
  }

  // The focused peg jumped away (its button is now disabled), or Undo has nothing left to take
  // back: the focus goes on to the selected peg, else the first one that can jump.
  protected override fallbackFocus(): HTMLElement | null {
    return this.element.querySelector<HTMLElement>('.peg-solitaire__hole--selected')
      ?? this.element.querySelector<HTMLElement>('.peg-solitaire__hole:not(:disabled)');
  }

  protected _undo(): void {
    this.onSelect(0, 'undo');
  }
}
