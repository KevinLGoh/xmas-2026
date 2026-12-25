(() => {
  'use strict';

  const gear = document.querySelector('.gear');
  const popup = document.querySelector('.settings');
  const all = document.querySelector('#mute-all');
  const sounds = [document.querySelector('#mute-music'), document.querySelector('#mute-chirp')];
  if (!popup.showModal) return;

  function syncAll() {
    all.checked = sounds.every((sound) => sound.checked);
  }

  gear.addEventListener('click', () => popup.showModal());
  popup.querySelector('.close').addEventListener('click', () => popup.close());

  for (const sound of sounds) sound.addEventListener('change', syncAll);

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
