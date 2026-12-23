import { html, nutinIf } from '../../../core/index.js';
import { UpdatableComponent } from '../updatable-component.js';

export interface StatusStripConfig {
  status: string;
  over: boolean;
  // Null for a game without a score.
  score: number | null;
}

const scoreText = (score: number | null) => `Score ${score}`;

const templateFn = (strip: StatusStripConfig) => html`__TEMPLATE_PLACEHOLDER__`;

// Phones: the game's status and score under the header, as the panel that has them is in the
// closed HUD drawer. Patched in place, so the status is announced; the score isn't.
export class StatusStripComponent extends UpdatableComponent<StatusStripConfig> {
  constructor(mountTarget: HTMLElement, config: StatusStripConfig) {
    super({ templateFn, mountTarget, config });
  }

  protected override applyConfig(): void {
    const { status, over, score } = this.config;
    this.patchText('.status-strip__status', status);
    this.element.querySelector('.status-strip__status')?.classList.toggle('status-strip__status--over', over);
    this.patchText('.status-strip__score', scoreText(score));
  }
}
