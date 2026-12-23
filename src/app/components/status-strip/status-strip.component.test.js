import { StatusStripComponent } from '#root/dist/src/app/components/status-strip/status-strip.component.js';

describe('StatusStripComponent', () => {
  let host;
  let strip;

  const show = (config) => {
    strip = new StatusStripComponent(host, config);
    strip.render();
  };

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
  });

  afterEach(() => {
    strip.destroy();
    host.remove();
  });

  it('shows the status and the score, in elements it keeps', () => {
    show({ status: 'Playing', over: false, score: 10 });
    const status = $('.status-strip__status');
    const score = $('.status-strip__score');
    expect(status.getAttribute('role')).toBe('status');
    expect(score.textContent).toBe('Score 10');

    strip.update({ status: 'Game over', over: true, score: 20 });
    expect($('.status-strip__status')).toBe(status);
    expect(status.textContent).toBe('Game over');
    expect(status.classList.contains('status-strip__status--over')).toBe(true);
    expect($('.status-strip__score')).toBe(score);
    expect(score.textContent).toBe('Score 20');
  });

  it('keeps the score out of the announced status', () => {
    show({ status: 'Playing', over: false, score: 10 });
    expect($('[role="status"]').textContent).toBe('Playing');
    expect($('.status-strip__score').closest('[role="status"], [aria-live]')).toBe(null);
  });

  it('shows no score for a game without one', () => {
    show({ status: 'Your turn', over: false, score: null });
    expect($('.status-strip__score')).toBe(null);
  });
});
