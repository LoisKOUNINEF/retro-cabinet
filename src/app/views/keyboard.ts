// Keys that aren't for the game: browser shortcuts (Shift alone isn't one), and those of a focused
// menu, list or button.
export function isPageKey(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return true;
  if (event.target instanceof Element && event.target.closest('[role="menu"]')) return true;
  if (event.target instanceof HTMLSelectElement) return true;
  const activates = event.code === 'Space' || event.code === 'Enter';
  return activates && event.target instanceof HTMLButtonElement;
}

// What the mouse plays with: the board, New round and Start/Pause.
const PLAY_AREAS = '.game__stage, .game__toggle, .game__header-new';

// A mouse click there leaves the focus on the button, which would then take Enter and Space from
// the game's cursor: the focus is dropped. Keys, touch and screen readers keep it (their
// clicks aren't of the 'mouse' type). Listened to on the view: the game has played by then, and
// may have rebuilt the button, hence the event's path rather than its target.
export function releaseMouseFocus(event: MouseEvent): void {
  if (!(event instanceof PointerEvent) || event.pointerType !== 'mouse') return;
  const isPlay = event.composedPath().some((node) => node instanceof Element && node.matches(PLAY_AREAS));
  if (isPlay && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
}
