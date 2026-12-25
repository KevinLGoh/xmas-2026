(() => {
  'use strict';

  const IDLE_MS = 3000;
  const AFTER_TAP_MS = 1500; // Leaves room for the chirp, and for a second tap that starts the dance.
  const FADE_MS = 250; // Matches the fade out in styles.css.

  const button = document.querySelector('.robin');
  const bubble = button.querySelector('.hint-bubble');
  const words = bubble.querySelector('.hint-text');
  const popup = document.querySelector('.settings');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let lastInput = performance.now();
  let tappedAt = null;
  let lifted = false;
  let shown = null;
  let fadedAt = 0;

  const text = (hint) => (hint === 'lift' ? 'Lift me' : mouse ? 'Click me' : 'Tap me');

  function wanted(now) {
    if (window.robinRig.owner || popup.open) return null;
    if (tappedAt === null) return shown === 'tap' || now - lastInput >= IDLE_MS ? 'tap' : null;
    // The robin cannot be lifted when reduced motion is on.
    return !lifted && !calm.matches && now - tappedAt >= AFTER_TAP_MS ? 'lift' : null;
  }

  function update() {
    const now = performance.now();
    const hint = wanted(now);
    if (hint === shown) return;
    if (shown) {
      shown = null;
      fadedAt = now + FADE_MS;
      bubble.classList.remove('shown');
    } else if (now >= fadedAt) {
      shown = hint;
      words.textContent = text(hint);
      bubble.classList.add('shown');
    }
  }

  function noticeInput(event) {
    // A mouse drifting across the card is not using it.
    if (event.type !== 'pointermove' || event.buttons) lastInput = performance.now();
    if (!event.pointerType || mouse === (event.pointerType === 'mouse')) return;
    mouse = !mouse;
    if (shown) words.textContent = text(shown);
  }

  for (const type of ['pointerdown', 'pointermove', 'keydown']) addEventListener(type, noticeInput, { passive: true });

  button.addEventListener('tap', () => {
    tappedAt ??= performance.now();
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
