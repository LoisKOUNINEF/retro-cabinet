import { pausedText, playAction, readyText, toggleLabel } from '#root/dist/src/app/views/play-texts.js';

describe('Play texts', () => {
  afterEach(() => document.documentElement.classList.remove('touch'));

  it('names the button after what it does next', () => {
    const label = (state) => toggleLabel({ isOver: false, isRunning: false, isStarted: false, ...state });
    expect([{}, { isStarted: true }, { isStarted: true, isRunning: true }, { isStarted: true, isOver: true }].map(label))
      .toEqual(['▶ Start', '▶ Resume', '⏸ Pause', '↻ Play again']);
  });

  it('says Space with a keyboard, ▶ on touch', () => {
    const texts = () => [playAction(), pausedText(), readyText('start'), readyText('resume')];
    expect(texts()).toEqual(['press Space', 'Paused - press Space to resume', 'Press Space to start', 'Press Space to resume']);
    document.documentElement.classList.add('touch');
    expect(texts()).toEqual(['tap ▶', 'Paused - tap ▶ to resume', 'Tap ▶ to start', 'Tap ▶ to resume']);
  });
});
