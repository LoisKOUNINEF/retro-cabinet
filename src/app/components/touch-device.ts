const TOUCH_CLASS = 'touch';

// A finger is the main pointer, or a touch happened during this visit.
export function isTouchDevice(): boolean {
  return document.documentElement.classList.contains(TOUCH_CLASS)
    || (window.matchMedia?.('(pointer: coarse)').matches ?? false);
}

// Flags the page as touch on the first touch (e.g. a laptop with a touchscreen),
// which shows the touch controls from then on. Call once at startup.
export function watchForTouch(): void {
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return;
    document.documentElement.classList.add(TOUCH_CLASS);
    window.removeEventListener('pointerdown', onPointerDown);
  };
  window.addEventListener('pointerdown', onPointerDown);
}
