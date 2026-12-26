(() => {
  'use strict';

  // People blink about 15 times a minute, at uneven intervals.
  const BLINK_MS = [150, 250];
  const PAUSE_MS = [2000, 6000];

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const { close, blinkAt } = window.robinEyelids;
  const between = ([min, max]) => min + Math.random() * (max - min);

  /** The sleeping robin moves its own eyelids. */
  const asleep = () => window.robinRig.owner === 'sleep';

  function blink() {
    if (calm.matches || document.hidden || asleep()) return;
    const start = performance.now();
    const length = between(BLINK_MS);
    requestAnimationFrame(function step(now) {
      if (asleep()) return;
      const t = Math.max(0, now - start) / length;
      close(t < 1 ? blinkAt(t) : 0);
      if (t < 1) requestAnimationFrame(step);
    });
  }

  function keepBlinking() {
    setTimeout(() => {
      blink();
      keepBlinking();
    }, between(PAUSE_MS));
  }

  keepBlinking();
})();
