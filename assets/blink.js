(() => {
  'use strict';

  const RAPID_MS = [80, 150];
  const SLOW_MS = [400, 800];
  const PAUSE_MS = [2000, 7000];
  const DOUBLE_CHANCE = 0.15;
  const CHIRP_CHANCE = 0.5;
  const IDLE_MS = 12000;
  const SLOW_CHANCE = 0.3;
  const SLOW_GAP_MS = 25000;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const membrane = document.querySelector('.membrane');
  const lid = document.querySelector('.lid');
  const between = ([min, max]) => min + Math.random() * (max - min);

  let current;
  let lastActive = performance.now();
  let lastSlow = -Infinity;

  function blink(part, frames, duration) {
    if (calm.matches || document.hidden || current?.playState === 'running') return;
    current = part.animate(frames, { duration });
  }

  /** The translucent third eyelid sweeps from the beak side to the back of the eye and returns. */
  function rapidBlink() {
    blink(membrane, [
      { transform: 'none', easing: 'ease-out' },
      { transform: 'translate(-78px, 0)', offset: 0.45 },
      { transform: 'translate(-78px, 0)', offset: 0.55, easing: 'ease-in' },
      { transform: 'none' },
    ], between(RAPID_MS));
  }

  /** The lower eyelid stops just short of the top, which leaves a soft, contented curve. */
  function slowBlink() {
    lastSlow = performance.now();
    blink(lid, [
      { transform: 'none', easing: 'ease-in-out' },
      { transform: 'translate(0, -47px)', offset: 0.42 },
      { transform: 'translate(0, -47px)', offset: 0.55, easing: 'ease-in-out' },
      { transform: 'none' },
    ], between(SLOW_MS));
  }

  function idleBlink() {
    const now = performance.now();
    const relaxed = now - lastActive > IDLE_MS && now - lastSlow > SLOW_GAP_MS;
    if (relaxed && Math.random() < SLOW_CHANCE) {
      slowBlink();
    } else {
      rapidBlink();
      if (Math.random() < DOUBLE_CHANCE) setTimeout(rapidBlink, 260);
    }
    setTimeout(idleBlink, between(PAUSE_MS));
  }

  for (const type of ['pointermove', 'pointerdown', 'keydown']) {
    addEventListener(type, () => { lastActive = performance.now(); }, { passive: true });
  }
  document.querySelector('.robin').addEventListener('click', () => {
    if (Math.random() < CHIRP_CHANCE) setTimeout(rapidBlink, 80);
  });

  setTimeout(idleBlink, between(PAUSE_MS));
})();
