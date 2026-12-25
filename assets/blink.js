(() => {
  'use strict';

  // People blink about 15 times a minute, at uneven intervals.
  const BLINK_MS = [250, 400];
  const PAUSE_MS = [2000, 6000];

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lid = document.querySelector('.lid');
  const between = ([min, max]) => min + Math.random() * (max - min);

  /** The lower eyelid stops just short of the top, which leaves a soft, contented curve. */
  function blink() {
    if (calm.matches || document.hidden) return;
    lid.animate([
      { transform: 'none', easing: 'ease-in-out' },
      { transform: 'translate(0, -47px)', offset: 0.42 },
      { transform: 'translate(0, -47px)', offset: 0.55, easing: 'ease-in-out' },
      { transform: 'none' },
    ], { duration: between(BLINK_MS) });
  }

  function keepBlinking() {
    setTimeout(() => {
      blink();
      keepBlinking();
    }, between(PAUSE_MS));
  }

  keepBlinking();
})();
