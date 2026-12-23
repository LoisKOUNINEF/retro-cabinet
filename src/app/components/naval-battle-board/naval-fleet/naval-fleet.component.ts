import { Component, html, nutinFor } from '../../../../core/index.js';
import { FLEET, type ShipType } from '../../../games/bonus/naval-battle/fleet.js';

// A side's ships, by id.
export interface NavalFleet {
  // While placing: the ships already on the grid, and the next one to place.
  placing: { placed: readonly string[]; next: string | null } | null;
  sunk: readonly string[];
}

type ShipState = 'placed' | 'next' | 'waiting' | 'sunk' | 'afloat';

function stateOf({ id }: ShipType, { placing, sunk }: NavalFleet): ShipState {
  if (!placing) return sunk.includes(id) ? 'sunk' : 'afloat';
  if (placing.placed.includes(id)) return 'placed';
  return id === placing.next ? 'next' : 'waiting';
}

// The usual states go without saying.
const note = (state: ShipState) => (state === 'waiting' || state === 'afloat' ? '' : ` (${state})`);

const templateFn = (fleet: NavalFleet) => html`__TEMPLATE_PLACEHOLDER__`;

// The list of ships under a grid: placed or to come, then afloat or sunk.
export class NavalFleetComponent extends Component<HTMLElement, NavalFleet> {
  constructor(mountTarget: HTMLElement, fleet: NavalFleet) {
    super({ templateFn, mountTarget, config: fleet, tagName: 'ul' });
  }
}
