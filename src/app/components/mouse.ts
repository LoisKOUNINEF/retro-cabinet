import type { MouseButton, MouseWheel } from '../games/game.js';
import { capture } from './touch-controls/stick.js';

// What a board hands the mouse to, in board units (cells or canvas pixels).
export interface MouseHandlers {
  move(x: number, y: number): void;
  down(button: MouseButton, x: number, y: number): void;
  // The pressed button let go; null when the press was cancelled (every button let go).
  up(button: MouseButton | null): void;
  // A wheel step; true when it was used, so the page doesn't scroll.
  wheel(direction: MouseWheel): boolean;
}

// Safari only: true when the system flips the wheel (macOS natural scrolling).
type SafariWheelEvent = WheelEvent & { webkitDirectionInvertedFromDevice?: boolean };

const BUTTONS: Record<number, MouseButton | undefined> = { 0: 'left', 1: 'middle', 2: 'right' };
// Each button's bit in PointerEvent.buttons (the buttons held after the event).
const BUTTON_BITS: Record<MouseButton, number> = { left: 1, right: 2, middle: 4 };

// Mouse controls on a board element: moves and presses, converted from client coordinates
// to board units. A press is captured, so its release counts even off the board (and the
// mouse is followed there, at a position past the edge). Touch and pen are left out, so a tap on the board still does nothing.
// The context menu is suppressed, so right click can play, and a press's default (text
// selection, a middle click's autoscroll or paste) is cancelled. A vertical wheel step goes to
// the board as the physical direction where the browser tells it (Safari un-flips natural
// scrolling; other browsers report the scroll direction); a used one doesn't scroll the page,
// and ctrl+wheel (zoom, a trackpad pinch) is left to the browser. Each listener is added to a
// component's eventListeners, which Nutin unbinds on re-render and destroy.
export function listenMouse(
  listeners: Array<[EventTarget, string, EventListener]>,
  element: HTMLElement,
  { width, height }: { width: number; height: number },
  handlers: MouseHandlers,
): void {
  const toBoard = (event: PointerEvent) => {
    const rect = element.getBoundingClientRect();
    return {
      x: rect.width ? ((event.clientX - rect.left) / rect.width) * width : 0,
      y: rect.height ? ((event.clientY - rect.top) / rect.height) * height : 0,
    };
  };
  const on = (type: string, listener: (event: Event) => void, options?: AddEventListenerOptions) => {
    element.addEventListener(type, listener, options);
    listeners.push([element, type, listener]);
  };

  on('pointermove', (event) => {
    const pointer = event as PointerEvent;
    if (pointer.pointerType !== 'mouse') return;
    const { x, y } = toBoard(pointer);
    handlers.move(x, y);
    // A press or release while another button is held comes as a move (a "chorded" press:
    // pointerdown/pointerup only mark the first press and the last release), with the
    // changed button in `button` and the ones still held in `buttons`.
    const button = BUTTONS[pointer.button];
    if (!button) return;
    if (pointer.buttons & BUTTON_BITS[button]) handlers.down(button, x, y);
    else handlers.up(button);
  });
  on('pointerdown', (event) => {
    const pointer = event as PointerEvent;
    const button = BUTTONS[pointer.button];
    if (pointer.pointerType !== 'mouse' || !button) return;
    // No text selection or focus change from clicking on the board.
    pointer.preventDefault();
    capture(pointer);
    const { x, y } = toBoard(pointer);
    handlers.down(button, x, y);
  });
  on('pointerup', (event) => {
    const pointer = event as PointerEvent;
    const button = BUTTONS[pointer.button];
    if (pointer.pointerType === 'mouse' && button) handlers.up(button);
  });
  on('pointercancel', (event) => {
    if ((event as PointerEvent).pointerType === 'mouse') handlers.up(null);
  });
  // Not passive, so a used step can cancel the page's scroll.
  on('wheel', (event) => {
    const wheel = event as SafariWheelEvent;
    if (wheel.ctrlKey || wheel.deltaY === 0 || Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY)) return;
    const up = (wheel.deltaY < 0) !== Boolean(wheel.webkitDirectionInvertedFromDevice);
    if (handlers.wheel(up ? 'up' : 'down')) wheel.preventDefault();
  }, { passive: false });
  on('contextmenu', (event) => event.preventDefault());
}
