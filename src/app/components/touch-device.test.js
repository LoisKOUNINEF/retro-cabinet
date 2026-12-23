import { isTouchDevice, watchForTouch } from '#root/dist/src/app/components/touch-device.js';

describe('Touch detection', () => {
  afterEach(() => {
    document.documentElement.classList.remove('touch');
    delete window.matchMedia;
  });

  it('detects a finger as the main pointer', () => {
    expect(isTouchDevice()).toBeFalsy();
    window.matchMedia = (query) => ({ matches: query === '(pointer: coarse)' });
    expect(isTouchDevice()).toBeTruthy();
  });

  it('switches to touch on the first touch only', () => {
    watchForTouch();

    window.dispatchEvent(new window.PointerEvent('pointerdown', { pointerType: 'mouse' }));
    expect(isTouchDevice()).toBeFalsy();

    window.dispatchEvent(new window.PointerEvent('pointerdown', { pointerType: 'touch' }));
    expect(isTouchDevice()).toBeTruthy();
  });
});
