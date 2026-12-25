(() => {
  'use strict';

  const gear = document.querySelector('.gear');
  const popup = document.querySelector('.settings');
  const all = document.querySelector('#mute-all');
  const sounds = [document.querySelector('#mute-music'), document.querySelector('#mute-chirp')];
  const keyFor = (sound) => `xmas-2026:${sound.id}`;

  // Reading or writing storage throws when the browser blocks it. The card then works without remembering.
  function recall(sound) {
    try {
      const saved = localStorage.getItem(keyFor(sound));
      if (saved && !sound.disabled) sound.checked = saved === 'on';
    } catch {}
  }

  function remember(sound) {
    try {
      localStorage.setItem(keyFor(sound), sound.checked ? 'on' : 'off');
    } catch {}
  }

  sounds.forEach(recall);
  if (!popup.showModal) return;

  function syncAll() {
    all.checked = sounds.every((sound) => sound.checked);
  }

  gear.addEventListener('click', () => popup.showModal());
  popup.querySelector('.close').addEventListener('click', () => popup.close());

  for (const sound of sounds) {
    sound.addEventListener('change', () => {
      remember(sound);
      syncAll();
    });
  }

  all.addEventListener('change', () => {
    const muted = all.checked;
    for (const sound of sounds) {
      if (sound.checked === muted) continue;
      sound.checked = muted;
      sound.dispatchEvent(new Event('change'));
    }
  });

  syncAll();
  gear.hidden = false;
})();
