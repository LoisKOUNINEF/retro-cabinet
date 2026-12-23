import type { DrawerElement } from 'a11y-elements/overlays/drawer/element';

// Phones ($breakpoints.medium in styles/base/_mixins.scss): the HUD panel moves into a drawer.
export const PHONE_QUERY = '(max-width: 768px)';

// The game pages' HUD on phones (GameView, BonusGameView): the panel (.game__panel) goes into
// a drawer opened by the header's ⚙ button, and Next (.game__next) above the board, so the
// board gets the whole screen. Back beside the board when the screen gets wider.
// The view calls it from its hooks: listen/unlisten (onEnter/onExit), beforeRender/afterRender
// (each render builds the panel anew), open (⚙) and destroy (onBeforeDestroy).
export class HudDrawer {
  // Created on first use, in <body>.
  private _drawer: DrawerElement | null = null;
  private _mobileQuery: MediaQueryList | null = null;
  // The current render's view element, panel and Next box, wherever they were moved.
  private _root: HTMLElement | null = null;
  private _panel: HTMLElement | null = null;
  private _next: HTMLElement | null = null;
  // Focused in the drawer before a render (e.g. an option changed): focused again after it.
  private _focus: HTMLElement | null = null;

  listen(): void {
    this._mobileQuery = window.matchMedia?.(PHONE_QUERY) ?? null;
    this._mobileQuery?.addEventListener('change', this._onLayoutChange);
  }

  unlisten(): void {
    this._mobileQuery?.removeEventListener('change', this._onLayoutChange);
    this._mobileQuery = null;
  }

  beforeRender(): void {
    const active = document.activeElement;
    this._focus = active instanceof HTMLElement && this._drawer?.contains(active) ? active : null;
  }

  afterRender(root: HTMLElement): void {
    this._root = root;
    this._panel = root.querySelector<HTMLElement>('.game__panel');
    this._next = root.querySelector<HTMLElement>('.game__next');
    if (this.isMobile) this.undock();
  }

  // It covers the board: the keys are its own.
  get isOpen(): boolean {
    return this._drawer?.open ?? false;
  }

  open(): void {
    this.drawer().open = true;
  }

  // Overlays live in <body>: nothing removes them with the view.
  destroy(): void {
    this._drawer?.remove();
    this._drawer = null;
  }

  private get isMobile(): boolean {
    return window.matchMedia?.(PHONE_QUERY).matches ?? false;
  }

  private readonly _onLayoutChange = (event: MediaQueryListEvent): void => {
    if (event.matches) this.undock();
    else this.dock();
  };

  private undock(): void {
    const panel = this._panel;
    if (!panel) return;
    const drawer = this.drawer();
    // The previous render's panel, emptied of its kept children.
    drawer.querySelectorAll(':scope > .game__panel').forEach((old) => old !== panel && old.remove());
    drawer.append(panel);
    if (this._next) this._root?.querySelector('.game__stage')?.prepend(this._next);
    if (this._focus?.isConnected) this._focus.focus();
    this._focus = null;
  }

  // Back to the side of the board, as on desktop.
  private dock(): void {
    const panel = this._panel;
    if (!panel) return;
    if (this._drawer) this._drawer.open = false;
    this._root?.querySelector('.game__stage')?.after(panel);
    if (this._next) panel.prepend(this._next);
  }

  private drawer(): DrawerElement {
    if (this._drawer) return this._drawer;
    // Loaded on first use. Until it's defined, the element stays hidden (a11y.css) and
    // `open` is applied once it upgrades.
    import('a11y-elements/overlays/drawer').catch(() => {});
    const drawer = document.createElement('a11y-drawer') as DrawerElement;
    drawer.id = 'game-hud';
    drawer.setAttribute('edge', 'right');
    drawer.setAttribute('dialog-label', 'Game info');
    document.body.append(drawer);
    return this._drawer = drawer;
  }
}
