(() => {
  'use strict';

  const IDLE_MS = 3000;
  const FADE_MS = 250; // Matches the fade out in styles.css.

  const button = document.querySelector('.robin');
  const bubble = button.querySelector('.hint-bubble');
  const words = bubble.querySelector('.hint-text');
  const popup = document.querySelector('.settings');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let lastInput = performance.now();
  let tapped = false;
  let lifted = false;
  let shown = false;
  let fadedAt = 0;

  // The robin cannot be lifted when reduced motion is on.
  const text = () => `${mouse ? 'Click' : 'Tap'}${calm.matches ? '' : '/Lift'} me`;
  const discovered = () => tapped && (lifted || calm.matches);

  function wanted(now) {
    if (discovered() || window.robinRig.owner || popup.open) return false;
    return shown || now - lastInput >= IDLE_MS;
  }

  function update() {
    const now = performance.now();
    const show = wanted(now);
    if (show === shown || (show && now < fadedAt)) return;
    shown = show;
    if (show) words.textContent = text();
    else fadedAt = now + FADE_MS;
    bubble.classList.toggle('shown', show);
  }

  function noticeInput(event) {
    // A mouse drifting across the card is not using it.
    if (event.type !== 'pointermove' || event.buttons) lastInput = performance.now();
    if (!event.pointerType || mouse === (event.pointerType === 'mouse')) return;
    mouse = !mouse;
    if (shown) words.textContent = text();
  }

  for (const type of ['pointerdown', 'pointermove', 'keydown']) addEventListener(type, noticeInput, { passive: true });

  button.addEventListener('tap', () => {
    tapped = true;
    update();
  });
  button.addEventListener('lift', () => {
    lifted = true;
    update();
  });
  // The dance has already begun by now, because its script listens first.
  button.addEventListener('dance', update);

  setInterval(update, 200);
})();
