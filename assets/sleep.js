/** The robin dozes off when nobody has touched the card for a while, and wakes when it is tapped. */
(() => {
  'use strict';

  const IDLE_MS = 60000;
  const ASLEEP = 14.6;
  const STRETCH_SECONDS = 1.9;
  const WAKE_LABEL = 'Wake the robin';

  const robin = window.robinRig;
  const { clamp, smooth } = robin;
  const { close, blinkAt } = window.robinEyelids;
  const { SECONDS, breathAt } = window.robinBreath;
  const button = document.querySelector('.robin');
  const popup = document.querySelector('.settings');
  const tail = document.querySelector('.tail');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const label = button.getAttribute('aria-label');
  const mix = (a, b, t) => a + (b - a) * t;
  const between = (min, max) => min + Math.random() * (max - min);
  /** Rises, holds and falls again between two moments. */
  const swell = (t, from, to, rise, fall = rise) => smooth((t - from) / rise) * smooth((to - t) / fall);

  const SOFT_CHIRP = { song: [{ at: 0, length: 100, from: 3200, peak: 4000, to: 3300 }, { at: 170, length: 150, from: 3500, peak: 4400, to: 3000 }], loudness: 0.035 };

  /**
   * How each part moves as the robin falls asleep, as moments in seconds and values.
   * Bow tips the head towards the chest, and sink draws it down between the shoulders.
   */
  const FALLING = {
    // The last time, the upper lid sinks halfway and the robin fights to hold it there before it gives in.
    // The eye is closed a little before the head has finished settling.
    shut: [[0.4, 0], [1.4, 1], [1.8, 1], [2.9, 0.2], [3.3, 0.2], [4.8, 1], [5.5, 1], [6.8, 0.45], [7.4, 0.5], [8.4, 1], [8.8, 1], [9.8, 0.35], [10.6, 0.3], [11.9, 0.66], [12.7, 0.62], [14.2, 1]],
    bow: [[0.6, 0], [2.2, 4], [3.2, 3], [5.2, 7], [6.8, 4], [8.6, 9], [9.7, 3], [10.6, 4], [ASLEEP, 17]],
    sink: [[0.6, 0], [2.2, 10], [3.2, 8], [5.2, 18], [8.6, 26], [9.7, 21], [10.6, 22], [ASLEEP, 40]],
    crouch: [[5.2, 0], [6.6, 16]],
    puff: [[5.6, 0], [7.2, 1]],
  };

  function follow(track, t) {
    const next = track.findIndex(([at]) => at > t);
    if (next === 0) return track[0][1];
    if (next < 0) return track[track.length - 1][1];
    const [[from, a], [to, b]] = [track[next - 1], track[next]];
    return mix(a, b, smooth((t - from) / (to - from)));
  }

  /** The head droops, comes up with a small start and settles again. */
  const NOD = [[0, 0], [1.7, 5], [2.15, -2], [3.6, 0]];
  const NOD_SECONDS = NOD[NOD.length - 1][0];

  let act = null;

  /** Calls something once, when its moment has come. */
  function cue(at, name, run) {
    if (act.time < at || act.done.has(name)) return;
    act.done.add(name);
    run();
  }

  const stir = (count) => button.dispatchEvent(new CustomEvent('stir', { detail: count }));

  /** Stops the idle tail between two flicks, so it never freezes in the middle of one. */
  function stillTail() {
    const [flick] = tail.getAnimations();
    if (flick?.playState === 'running' && flick.effect.getComputedTiming().progress < 0.86) flick.pause();
  }

  function fallAsleep(t) {
    const now = Object.fromEntries(Object.entries(FALLING).map(([name, track]) => [name, follow(track, t)]));
    // It shuffles from side to side while it settles down.
    now.lean = 1.3 * swell(t, 5.6, 7.6, 0.5) * Math.sin((t - 5.6) * Math.PI * 2);
    cue(5.8, 'fluff', () => stir(16));
    cue(6.7, 'settle', () => stir(10));
    cue(13.6, 'nestle', () => stir(4));

    const asleep = t - ASLEEP;
    const deep = smooth(asleep / 2.5);
    now.breath = deep * breathAt(asleep);
    now.sway = 2 * deep * Math.sin(asleep / SECONDS * 2 * Math.PI - 1);
    if (asleep > 0) stillTail();
    if (t > act.nextNod + NOD_SECONDS) act.nextNod = t + between(6, 12);
    now.bow += follow(NOD, t - act.nextNod);
    if (asleep > 0 && t > act.nextStir) {
      stir(2 + Math.floor(Math.random() * 3));
      act.nextStir = t + between(4, 9);
    }
    return now;
  }

  function wakeUp(t) {
    const { from } = act;
    const blinking = 1.55;
    // A robin that had only begun to nod off has no need to stretch.
    const stretching = from.puff > 0.5;
    const stretch = blinking + 0.8;
    const rested = stretching ? stretch + STRETCH_SECONDS : blinking + 0.7;
    const left = (start, seconds) => 1 - smooth((t - start) / seconds);
    const now = {
      shut: 0,
      bow: from.bow * left(0.15, 0.9),
      sink: from.sink * left(0.15, 1.1),
      crouch: from.crouch * left(0.7, 1.1),
      puff: from.puff * left(1.1, 1.4),
      lean: from.lean * left(0, 0.4),
      breath: from.breath * left(0, 0.6),
    };
    // The eye opens gradually, and then blinks twice in quick succession.
    const blinks = [blinking, blinking + 0.42].map((start) => blinkAt(clamp((t - start) / 0.24, 0, 1)));
    now.shut = Math.max(from.shut * left(0.1, 1.3), ...blinks);
    if (stretching) {
      const reach = swell(t, stretch, rested, 0.75, 0.6);
      now.wing = reach * (46 + 1.4 * Math.sin(t * 34) * smooth((t - stretch - 0.6) / 0.3));
      now.crouch -= 7 * reach;
      now.lean += 2.6 * reach;
      now.bow -= 6 * reach;
      now.tail = 9 * reach;
      now.fan = 13 * reach;
      cue(rested - 0.1, 'shake', () => stir(14));
    }
    cue(rested + 0.15, 'chirp', () => button.dispatchEvent(new CustomEvent('chirp', { detail: SOFT_CHIRP })));
    act.over = t > rested + 0.8;
    return now;
  }

  function show({ shut, bow, sink, crouch, puff, lean, breath, wing = 0, tail: wag = 0, fan = 0 }) {
    robin.pose({ x: 0, y: crouch, lean, head: bow, tail: wag, hat: act.tip.angle, lifts: [0, 0], wing, fan, puff, sink, breath });
    close(shut, sink);
  }

  function step(time) {
    const dt = clamp((time - act.last) / 1000, 0, 1 / 30);
    act.last = time;
    act.time += dt;
    const now = act.from ? wakeUp(act.time) : fallAsleep(act.time);
    // The tip of the hat hangs from a soft spring, so it trails behind the head and sways with each breath.
    const { tip } = act;
    tip.speed += (-70 * (tip.angle + 0.5 * now.bow - (now.sway ?? 0)) - 9 * tip.speed) * dt;
    tip.angle = clamp(tip.angle + tip.speed * dt, -20, 20);
    act.now = now;
    show(now);
    if (act.over && Math.abs(tip.angle) < 0.1 && Math.abs(tip.speed) < 1) finish();
    else requestAnimationFrame(step);
  }

  function finish() {
    close(0);
    robin.rest();
    robin.owner = null;
    act = null;
    lastActive = performance.now();
  }

  function doze() {
    if (robin.owner || calm.matches) return;
    robin.owner = 'sleep';
    robin.prepare();
    button.setAttribute('aria-label', WAKE_LABEL);
    act = { time: 0, last: performance.now(), done: new Set(), tip: { angle: 0, speed: 0 }, nextStir: ASLEEP + 3, nextNod: ASLEEP + 5 };
    requestAnimationFrame(step);
  }

  function wake() {
    if (!act?.now || act.from) return;
    button.setAttribute('aria-label', label);
    tail.getAnimations()[0]?.play();
    Object.assign(act, { from: act.now, time: 0, done: new Set() });
  }

  let lastActive = performance.now();
  const noticeInput = () => { lastActive = performance.now(); };
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(type, noticeInput, { passive: true });
  document.addEventListener('visibilitychange', noticeInput);

  setInterval(() => {
    if (robin.owner || popup.open || document.hidden) noticeInput();
    else if (performance.now() - lastActive >= IDLE_MS) doze();
  }, 1000);

  button.addEventListener('doze', doze);
  // A press is noticed at once, whatever made it. A click also covers the Enter and Space keys.
  button.addEventListener('pointerdown', (event) => { if (event.button === 0) wake(); });
  button.addEventListener('click', wake);
  button.addEventListener('keydown', (event) => { if (event.key.toLowerCase() === 'f' && !event.metaKey && !event.ctrlKey && !event.altKey) wake(); });
})();
