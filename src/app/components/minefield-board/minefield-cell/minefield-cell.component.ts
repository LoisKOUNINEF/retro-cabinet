import { Component, html } from '../../../../core/index.js';
import { CROSS, FLAG, MINE, QUESTION } from '../../../games/bonus/minefield/sprites.js';
import { pixelArt } from '../../pixel-art.js';
import type { LongPress } from '../long-press.js';
import type { MinefieldView } from '../minefield-board.component.js';

export interface MinefieldCell {
  view: MinefieldView;
  count: number;
  label: string;
  // Under the keyboard cursor.
  cursor: boolean;
  disabled: boolean;
  // Shared by every cell of the board.
  longPress: LongPress;
  onDig: (index: number) => void;
  onFlag: (index: number) => void;
}

// The catalog adds each item's index.
type IndexedCell = MinefieldCell & { index: number };

function content({ view, count }: IndexedCell) {
  switch (view) {
    case 'open': return count ? html`<span class="minefield__count">${count}</span>` : '';
    case 'flag': return pixelArt(FLAG, 'minefield__art minefield__art--flag');
    case 'question': return pixelArt(QUESTION, 'minefield__art');
    case 'mine':
    case 'exploded': return pixelArt(MINE, 'minefield__art minefield__art--mine');
    case 'wrong': return pixelArt(CROSS, 'minefield__art minefield__art--wrong');
    default: return '';
  }
}

const templateFn = (cell: IndexedCell) => html`__TEMPLATE_PLACEHOLDER__`;

// One cell of MinefieldBoardComponent: a click digs it, a right-click or a long press flags it.
export class MinefieldCellComponent extends Component<HTMLElement, IndexedCell> {
  constructor(mountTarget: HTMLElement, cell: IndexedCell) {
    super({ templateFn, mountTarget, config: cell, props: { className: 'minefield__slot' } });
  }

  protected override onAfterRender(): void {
    super.onAfterRender();
    const button = this.element.querySelector('button');
    if (!button) return;
    const cancel = () => this.config.longPress.cancel();
    const listeners: [string, EventListener][] = [
      ['pointerdown', (event) => this.startPress(event as PointerEvent)],
      ['pointerup', cancel],
      ['pointercancel', cancel],
      ['pointerleave', cancel],
      ['contextmenu', (event) => this.onContextMenu(event)],
    ];
    listeners.forEach(([name, listener]) => {
      button.addEventListener(name, listener);
      this.eventListeners.push([button, name, listener]);
    });
  }

  protected override onBeforeDestroy(): void {
    this.config.longPress.cancel();
  }

  protected _dig(): void {
    const { index, longPress, onDig } = this.config;
    if (longPress.isDone) return longPress.finish();
    onDig(index);
  }

  private startPress(event: PointerEvent): void {
    const { disabled, index, longPress, onFlag } = this.config;
    // No click ended the last long press (the finger slid away): this one counts.
    longPress.finish();
    // The mouse has its right button for flags.
    if (event.pointerType === 'mouse' || disabled) return;
    longPress.start(() => onFlag(index));
  }

  private onContextMenu(event: Event): void {
    event.preventDefault();
    const { disabled, index, longPress, onFlag } = this.config;
    longPress.cancel();
    // After a long press (touch screens open the menu too): already flagged.
    if (longPress.isDone || disabled) return;
    onFlag(index);
  }
}
