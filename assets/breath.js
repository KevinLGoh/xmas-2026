/** The robin breathes with its chest and belly. Whatever moves the rest of the body, the breath fades out first and comes back afterwards. */
(() => {
  'use strict';

  const SECONDS = 3.6;
  const INHALE = 0.4; // The share of a breath spent breathing in.
  const FADE_IN = 1.5;
  const FADE_OUT = 0.4;

  const robin = window.robinRig;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /** How full the chest is, from 0 to 1. Breathing in is quicker than breathing out. */
  function breathAt(seconds) {
    const t = seconds / SECONDS - Math.floor(seconds / SECONDS);
    return (1 - Math.cos(Math.PI * (t < INHALE ? t / INHALE : 1 + (t - INHALE) / (1 - INHALE)))) / 2;
  }

  let time = 0;
  let strength = 0;
  let last = performance.now();

  function step(now) {
    const dt = robin.clamp((now - last) / 1000, 0, 1 / 20);
    last = now;
    const idle = !robin.owner && !calm.matches;
    // Each spell of breathing starts from an empty chest.
    time = idle || strength ? time + dt : 0;
    strength = robin.clamp(strength + (idle ? dt / FADE_IN : -dt / FADE_OUT), 0, 1);
    robin.breathe(robin.smooth(strength) * breathAt(time));
    requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
  window.robinBreath = { SECONDS, breathAt };
})();
