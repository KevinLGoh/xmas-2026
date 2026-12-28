(() => {
  'use strict';

  const SHOULDER = [520, 505];
  const BEAK_HINGE = [806, 414]; // The corner of the mouth, on the base both halves share.
  const BEAK_OPEN = 12;
  const FLUTTER_MS = 750;
  const MAX_RUFFLE = 14;
  const REACH = 90;
  const MIN_REACH_PX = 32;
  const DRAG_PX = 14;
  const DOUBLE_MS = 400;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = document.querySelector('.breath > g');
  const jaw = document.querySelector('.jaw');
  const wing = document.querySelector('.wing');
  const wingShadow = document.querySelector('.wing-cast');
  const button = document.querySelector('.robin');
  const mute = document.querySelector('#mute-chirp');

  const fullLabel = button.getAttribute('aria-label');
  const shortcut = button.getAttribute('aria-keyshortcuts');

  /** With reduced motion the robin only chirps, so its label must not offer the dance or the flight. */
  function describe() {
    button.setAttribute('aria-label', calm.matches ? 'Make the robin chirp' : fullLabel);
    if (calm.matches) button.removeAttribute('aria-keyshortcuts');
    else button.setAttribute('aria-keyshortcuts', shortcut);
  }

  describe();
  calm.addEventListener('change', describe);

  const flutter = { until: 0, strength: 0, phase: 0 };
  let mouthOpen = 0;
  let notes = [];
  const limitTo = (value, limit) => Math.max(-limit, Math.min(limit, value));

  function matrixOf(element) {
    // Safari writes the combined matrix back to the element, and other scripts still need its original transform, so a copy is measured.
    const { a, b, c, d, e, f } = element.cloneNode().transform.baseVal.consolidate().matrix;
    return new DOMMatrix([a, b, c, d, e, f]);
  }

  /** Wing and tail feathers turn about their own roots. */
  const feathers = [...wing.querySelectorAll('g[transform*="rotate"] > g[transform]'), ...scene.querySelectorAll('.tail > g')].map((element) => {
    const matrix = element.closest('.wing') ? matrixOf(element.parentNode).multiply(matrixOf(element)) : matrixOf(element);
    const root = matrix.transformPoint(new DOMPoint(0, 0));
    const middle = matrix.transformPoint(new DOMPoint(0, 60));
    return {
      element,
      base: element.getAttribute('transform'),
      x: middle.x,
      y: middle.y,
      ux: (middle.x - root.x) / 60,
      uy: (middle.y - root.y) / 60,
      angle: 0,
      speed: 0,
    };
  });

  let frame = 0;
  let lastTime = 0;

  function wake() {
    if (frame) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(step);
  }

  function step(now) {
    const dt = Math.min(Math.max(now - lastTime, 0) / 1000, 1 / 30);
    lastTime = now;
    const busy = [moveBeak(now, dt), moveWing(now, dt), moveFeathers(dt)];
    frame = busy.includes(true) ? requestAnimationFrame(step) : 0;
  }

  function moveBeak(now, dt) {
    notes = notes.filter((note) => note.end > now);
    const target = notes.some((note) => note.start <= now) ? 1 : 0;
    mouthOpen += (target - mouthOpen) * (1 - Math.exp(-dt * 38));
    if (!notes.length && mouthOpen < 0.005) mouthOpen = 0;
    jaw.setAttribute('transform', `rotate(${(mouthOpen * BEAK_OPEN).toFixed(2)} ${BEAK_HINGE})`);
    return notes.length > 0 || mouthOpen > 0;
  }

  function moveWing(now, dt) {
    const target = now < flutter.until ? 1 : 0;
    flutter.strength += (target - flutter.strength) * (1 - Math.exp(-dt * 13));
    if (!target && flutter.strength < 0.004) flutter.strength = flutter.phase = 0;
    else flutter.phase += dt * Math.PI * 2 * 6.5;
    const lift = flutter.strength * (0.5 - 0.5 * Math.cos(flutter.phase));
    const [x, y] = SHOULDER;
    const raised = lift ? `translate(${x} ${y}) rotate(${(lift * 25).toFixed(2)}) scale(1 ${(1 - lift * 0.16).toFixed(3)}) translate(${-x} ${-y})` : '';
    for (const element of [wing, wingShadow]) element.setAttribute('transform', raised);
    wingShadow.setAttribute('opacity', (1 - lift).toFixed(2));
    return flutter.strength > 0;
  }

  function moveFeathers(dt) {
    let busy = false;
    for (const feather of feathers) {
      if (!feather.angle && !feather.speed) continue;
      feather.speed += (-62 * feather.angle - 7 * feather.speed) * dt;
      feather.angle = limitTo(feather.angle + feather.speed * dt, MAX_RUFFLE);
      if (Math.abs(feather.angle) < 0.03 && Math.abs(feather.speed) < 0.3) feather.angle = feather.speed = 0;
      else busy = true;
      feather.element.setAttribute('transform', `${feather.base} rotate(${feather.angle.toFixed(2)})`);
    }
    return busy;
  }

  /** Strength from 0 to 1 by how close a feather is to the line the pointer just travelled. */
  function closeness(item, from, dx, dy, reach) {
    const along = Math.max(0, Math.min(1, ((item.x - from.x) * dx + (item.y - from.y) * dy) / (dx * dx + dy * dy)));
    const distance = Math.hypot(item.x - from.x - dx * along, item.y - from.y - dy * along);
    return distance < reach ? (1 - distance / reach) ** 1.5 : 0;
  }

  function ruffle(from, to, reach) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (!dx && !dy) return;
    for (const feather of feathers) {
      const strength = closeness(feather, from, dx, dy, reach);
      if (strength) feather.speed = limitTo(feather.speed + (feather.ux * dy - feather.uy * dx) * strength * 5, 150);
    }
  }

  const pointers = new Map();
  const flying = () => window.robinRig?.owner === 'flight';
  /** A press on a sleeping robin only wakes it, so it does not chirp or dance as well. */
  const busy = () => flying() || window.robinRig?.owner === 'sleep';

  /** A mouse or stylus sends moves while it hovers and a finger only while it touches, so one handler suits all three. */
  function stroke(event) {
    if (calm.matches || flying()) return;
    const last = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!last) return;
    const inverse = scene.getScreenCTM().inverse();
    const from = new DOMPoint(last.x, last.y).matrixTransform(inverse);
    const to = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    ruffle(from, to, Math.max(REACH, MIN_REACH_PX * Math.hypot(inverse.a, inverse.b)));
    wake();
  }

  const forget = (event) => pointers.delete(event.pointerId);

  addEventListener('pointerdown', stroke, { passive: true });
  addEventListener('pointermove', stroke, { passive: true });
  addEventListener('pointercancel', forget);
  addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') forget(event); });
  document.documentElement.addEventListener('pointerleave', forget);

  let audio;

  /** Three to five quick whistles. Returns when each one sounds, in milliseconds from now, so the beak can follow. */
  function composeChirp() {
    const song = [];
    let at = 30;
    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const length = 65 + Math.random() * 85;
      song.push({ at, length, from: 3000 + Math.random() * 1500, peak: 4300 + Math.random() * 1500, to: 2700 + Math.random() * 1300 });
      at += length + 40 + Math.random() * 50;
    }
    return song;
  }

  /** Browsers keep audio suspended until a click or tap, so every click calls this, even if the chirp only comes later. */
  function openAudio() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ||= new Audio();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  }

  function play(song, loudness = 0.09) {
    openAudio();
    if (!audio) return;
    for (const { at, length, from, peak, to } of song) {
      const start = audio.currentTime + at / 1000;
      const end = start + length / 1000;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.setValueAtTime(from, start);
      tone.frequency.exponentialRampToValueAtTime(peak, start + (end - start) * 0.4);
      tone.frequency.exponentialRampToValueAtTime(to, end);
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(loudness, start + 0.012);
      volume.gain.setValueAtTime(loudness, end - 0.03);
      volume.gain.linearRampToValueAtTime(0, end);
      tone.connect(volume).connect(audio.destination);
      tone.start(start);
      tone.stop(end + 0.02);
    }
  }

  function flap() {
    if (!calm.matches) flutter.until = performance.now() + FLUTTER_MS;
    wake();
  }

  /** The event can bring its own song, for when the robin has something particular to say. */
  function chirp({ detail } = {}) {
    if (notes.length) return;
    const now = performance.now();
    const song = detail?.song ?? composeChirp();
    notes = song.map(({ at, length }) => ({ start: now + at, end: now + at + length }));
    if (!mute.checked) play(song, detail?.loudness);
    wake();
  }

  let pressedAt = null;
  let lastClick = -Infinity;
  button.addEventListener('pointerdown', (event) => { pressedAt = { x: event.clientX, y: event.clientY }; });

  button.addEventListener('click', (event) => {
    // Safari does not focus a button when it is clicked, and F only works while the robin has focus.
    button.focus({ preventScroll: true });
    if (!mute.checked) openAudio();
    // Stroking the feathers can end in a click too. Keyboard clicks have no press to compare with.
    const dragged = event.detail > 0 && pressedAt && Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) > DRAG_PX;
    pressedAt = null;
    if (dragged || busy()) return;
    button.dispatchEvent(new Event('tap'));
    // The dblclick event is unreliable on touchscreens, so pairs of clicks are timed here for every kind of pointer.
    const twice = event.timeStamp - lastClick < DOUBLE_MS;
    lastClick = twice ? -Infinity : event.timeStamp;
    if (twice && !calm.matches) {
      button.dispatchEvent(new Event('dance'));
      return;
    }
    chirp();
    flap();
  });
  /** A few feathers shift by themselves, as they do on a sleeping bird. */
  function stir({ detail = 5 } = {}) {
    for (let i = 0; i < detail; i++) {
      const feather = feathers[Math.floor(Math.random() * feathers.length)];
      feather.speed += (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 22);
    }
    wake();
  }

  button.addEventListener('stir', stir);
  button.addEventListener('chirp', chirp);
  button.addEventListener('flap', flap);
})();
