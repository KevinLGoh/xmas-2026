/** Lifting the robin off the branch, and the flight it takes when it is let go high enough. */
(() => {
  'use strict';

  const LIFT_PX = 16; // An upward pull this long lifts the robin. Anything shorter is a click.
  const FLY_PX = 50;
  const GRIP = 45; // How far the robin is pulled before its toes slip off the branch, in units of the drawing.
  const MAX_SIDEWAYS = 230;
  const MAX_HEIGHT = 330;
  const PERCH = [538, 571]; // Where the middle of the flight drawing sits when the robin is on the branch.
  const TAKE_OFF = 0.5;
  const TOUCHDOWN = 9.35;
  const HANDOVER = 8.85; // From here on the perched drawing takes over again.
  const FADE = 0.09;
  const NEAR = 1.1; // The flight drawing is a little slimmer, so this size matches the perched one.
  const HOME = 11;

  const robin = window.robinRig;
  const { pose, rest, prepare, kickSnow, groundAt, FOOT_X, clamp, smooth } = robin;
  const art = window.robinFlight;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.querySelector('.robin');
  const mix = (a, b, t) => a + (b - a) * t;
  const wave = (cycles) => Math.sin(2 * Math.PI * cycles);
  const pulse = (t, from, to, edge) => smooth((t - from) / edge) * smooth((to - t) / edge);
  const send = (name) => button.dispatchEvent(new Event(name));

  /** Moves towards a target like a weight on a spring, so it can overshoot and settle. */
  function spring(state, target, stiffness, damping, dt) {
    state.speed += (stiffness * (target - state.at) - damping * state.speed) * dt;
    state.at += state.speed * dt;
    return state.at;
  }

  /** Slows down smoothly towards a limit instead of stopping dead at it. */
  const rubber = (value, limit) => limit * Math.tanh(value / limit);

  /** Seconds since take-off began, where the robin is, its size, which way it faces and how far its nose is up. */
  const ROUTE = [
    [1.1, 676, 372, 0.84, 38, 34],
    [1.7, 772, 372, 0.38, 78, 30],
    [2.5, 846, 452, 0.13, 100, 16],
    [3.3, 775, 505, 0.105, 158, 6],
    [4.4, 545, 452, 0.1, 180, 2],
    [5.5, 325, 492, 0.105, 212, 2],
    [6.3, 262, 512, 0.135, 272, 8],
    [7.2, 318, 436, 0.31, 290, 16],
    [8, 432, 388, 0.7, 304, 26],
    [8.5, 520, 402, 1.04, 338, 36],
  ];

  /** A smooth curve through one column of the route. */
  function follow(route, t, column, read = (value) => value) {
    let i = 0;
    while (i < route.length - 2 && t > route[i + 1][0]) i++;
    const value = (k) => read(route[k][column]);
    const slope = (k) => {
      const a = Math.max(0, k - 1);
      const b = Math.min(route.length - 1, k + 1);
      return (value(b) - value(a)) / (route[b][0] - route[a][0]);
    };
    const span = route[i + 1][0] - route[i][0];
    const u = clamp((t - route[i][0]) / span, 0, 1);
    const [u2, u3] = [u * u, u * u * u];
    return (2 * u3 - 3 * u2 + 1) * value(i) + (u3 - 2 * u2 + u) * span * slope(i) + (3 * u2 - 2 * u3) * value(i + 1) + (u3 - u2) * span * slope(i + 1);
  }

  let act = null;

  function begin(mode) {
    robin.owner = 'flight';
    prepare();
    act = {
      mode,
      time: 0,
      last: performance.now(),
      pull: [0, 0],
      across: { at: 0, speed: 0 },
      height: { at: 0, speed: 0 },
      head: { at: 0, speed: 0 },
      tail: { at: 0, speed: 0 },
      hat: { at: 0, speed: 0 },
      loose: false,
      airborne: 0,
      nextChirp: 0,
      beat: 0,
      cues: [],
    };
    requestAnimationFrame(step);
  }

  function change(mode) {
    act.mode = mode;
    act.time = 0;
  }

  /** How far up and across the robin is held. It hangs on at first, then comes free and catches up with the pointer. */
  function held([right, up]) {
    if (up > GRIP) act.loose = true;
    if (up < GRIP * 0.4) act.loose = false;
    if (!act.loose) return [clamp(right * 0.05, -4, 4), clamp(up * 0.3, 0, 13)];
    return [rubber(right, MAX_SIDEWAYS), rubber(Math.max(up - 12, 16), MAX_HEIGHT)];
  }

  /** Legs hang from the body and paddle at different speeds, so they never fall into step. */
  function dangle(t, amount, drag) {
    const legs = [0, 1].map((i) => {
      const paddle = t * [1.75, 2.15][i] + i * 0.42;
      const reach = smooth(0.5 + 0.9 * wave(t * [0.42, 0.55][i] + i * 0.5));
      return {
        step: clamp(12 * wave(paddle) * (1 - 0.45 * reach) - drag, -20, 20),
        lift: (9 + 8 * wave(paddle + 0.27)) * (1 - reach),
        fold: 16 * wave(paddle + 0.12),
        curl: 6 + 24 * wave(t * [1.35, 1.7][i] + i * 0.3),
      };
    });
    const of = (name) => legs.map((leg) => leg[name] * amount);
    return { steps: of('step'), lifts: of('lift'), folds: of('fold'), curls: of('curl') };
  }

  /** Before the toes let go, the heels come up while the tips still hold the snow. */
  const tiptoe = (height, free) => ({ grip: clamp(height / 13, 0, 1) * (1 - free) });

  function posePerched(extra = {}) {
    const free = smooth((act.height.at - 12) / 26);
    act.airborne = free;
    const legs = dangle(act.time + 5, free, act.across.speed * 0.02);
    const { grip } = tiptoe(act.height.at, free);
    const legParts = {
      steps: legs.steps,
      lifts: legs.lifts,
      folds: legs.folds.map((fold) => fold + 16 * grip),
      curls: legs.curls.map((curl) => curl - 20 * grip),
    };
    pose({
      x: 0,
      y: 0,
      lean: 0,
      wing: 0,
      ...legParts,
      across: act.across.at,
      height: Math.max(0, act.height.at),
      head: act.head.at,
      tail: act.tail.at,
      hat: hatSwing(),
      ...extra,
    });
  }

  const hatSwing = () => {
    const limit = act.hat.at < 0 ? 8 : 22;
    return limit * Math.tanh(act.hat.at / limit);
  };

  /** The head, tail and hat trail behind whatever the body is doing. */
  function trail(dt, head, tail) {
    spring(act.head, head, 90, 13, dt);
    spring(act.tail, tail + clamp(act.across.speed * 0.035 - act.height.speed * 0.02, -14, 14), 120, 9, dt);
    spring(act.hat, clamp(act.across.speed * 0.05 + act.height.speed * 0.035, -20, 24) - act.head.speed * 0.05, 130, 8, dt);
  }

  function lift(dt) {
    const [across, height] = held(act.pull);
    const wasFree = act.airborne > 0.5;
    spring(act.across, across, 210, 21, dt);
    spring(act.height, height, act.loose ? 210 : 320, act.loose ? 21 : 30, dt);
    trail(dt, 11 * act.airborne, 0);
    posePerched({ wing: act.airborne * (9 + 8 * wave(act.time * 6.5)) });
    if (!wasFree && act.airborne > 0.5) {
      kickSnow(0, 4);
      kickSnow(1, 4);
    }
    if (act.airborne > 0.5 && act.time > act.nextChirp) {
      send('chirp');
      act.nextChirp = act.time + 1.5 + Math.random() * 1.1;
    }
  }

  /** Let go close to the branch, the robin flutters down and finds its grip again. */
  function drop(dt) {
    act.from ??= { across: act.across.at, height: act.height.at, seconds: 0.28 + clamp(act.height.at, 0, 160) / 420 };
    const { across, height, seconds } = act.from;
    const t = act.time / seconds;
    const left = 1 - smooth(t);
    act.across.speed = 0;
    act.across.at = across * left;
    act.height.at = height * left;
    trail(dt, 0, 0);
    if (t >= 1 && !act.landed) {
      act.landed = true;
      if (height > 14) [0, 1].forEach((foot) => kickSnow(foot, 5));
    }
    const since = act.time - seconds;
    const dip = height > 14 ? 9 * pulse(since, -0.05, 0.42, 0.18) : 0;
    const spread = smooth(height / 50) * smooth((0.25 - since) / 0.3);
    posePerched({ y: dip, wing: spread * (24 + 13 * wave(act.time * 7)) });
    if (since > 0.7 && settled()) finish();
  }

  const settled = () => [act.hat, act.tail, act.head].every(({ at, speed }) => Math.abs(at) < 0.12 && Math.abs(speed) < 1);

  function finish() {
    rest();
    act = null;
    robin.owner = null;
  }

  function cue(at, name, run) {
    if (act.time < at || act.cues.includes(name)) return;
    act.cues.push(name);
    run();
  }

  /** The way back always ends in the same place, but it starts wherever the robin was let go. */
  function plan() {
    const { across, height } = act.from;
    const start = [TAKE_OFF, PERCH[0] + across + 14, PERCH[1] - height - 96, NEAR, 4, 40];
    return [start, ...ROUTE, [HANDOVER, PERCH[0], PERCH[1] - 128, NEAR, 360, 42]];
  }

  function airPose(t, dt) {
    const at = (column, read) => follow(act.route, t, column, read);
    const scale = Math.exp(at(3, Math.log));
    const yaw = at(4);
    const distant = smooth((0.5 - scale) / 0.36);
    // Far away the robin beats its wings in short bursts and glides in between.
    const cruise = pulse(t, 2.6, 6.2, 0.4);
    const beating = 1 - cruise * smooth(0.5 + 2.2 * wave(t * 0.92 + 0.1));
    const braking = smooth((t - 8) / 0.6);
    // The last few beats are timed so the wings are up when the perched drawing takes over.
    if (t >= 8) act.hurry ??= (Math.round(act.beat + 4.6) - act.beat) / (HANDOVER - t);
    act.beat += dt * (act.hurry ?? mix(5, 3.6, distant));
    const stroke = Math.cos(2 * Math.PI * act.beat);
    const late = Math.cos(2 * Math.PI * act.beat - 0.95);
    const rising = Math.max(0, Math.sin(2 * Math.PI * act.beat - Math.PI));
    const turning = (at(4) - follow(act.route, Math.max(TAKE_OFF, t - 0.05), 4)) / 0.05;
    act.swing = mix(act.swing ?? 0, clamp(8 * stroke * beating - turning * 0.06, -20, 14), 1 - Math.exp(-dt * 9));
    const bob = -9 * Math.sin(2 * Math.PI * act.beat) * beating * scale;
    return {
      x: at(1),
      y: at(2) + bob - cruise * (1 - beating) * -5,
      scale,
      yaw,
      pitch: at(5) + 3 * stroke * beating * (1 - distant),
      roll: clamp(turning * 0.16, -24, 24) + 12 * cruise,
      flap: mix(11, 14 + 46 * stroke, beating) + 8 * braking,
      hand: mix(5, 12 + 60 * late, beating),
      spread: mix(0.94, 1 - 0.42 * rising, beating),
      fan: Math.max(braking, 1 - smooth((t - 0.6) / 0.5)),
      legs: Math.max(smooth((t - 8) / 0.7), 1 - smooth((t - 0.55) / 0.4)),
      swing: act.swing,
      haze: distant,
    };
  }

  const showPerched = (visible) => {
    const { legLayers, wing } = prepare();
    for (const element of [wing.closest('.breath'), ...legLayers.map((layer) => layer.element)]) element.style.visibility = visible ? '' : 'hidden';
  };

  /** Puts the perched drawing exactly where the flight drawing is, so one can replace the other. */
  function shadowFlight({ x, y }) {
    act.across.at = x - PERCH[0];
    act.height.at = PERCH[1] - y;
  }

  function fly(dt) {
    const t = act.time;
    if (!act.route) {
      act.from = { across: act.across.at, height: Math.max(0, act.height.at) };
      act.route = plan();
      act.across.speed = act.height.speed = 0;
    }
    if (t < TAKE_OFF + FADE) takeOff(t, dt);
    if (t >= TAKE_OFF && t < HANDOVER + FADE) {
      const air = airPose(Math.min(t, HANDOVER), dt);
      if (t > HANDOVER) Object.assign(air, landingSpot(t));
      act.air = air;
      art.show();
      art.draw(air);
      art.fade(smooth((t - TAKE_OFF) / FADE) * smooth((HANDOVER + FADE - t) / FADE));
      cue(TAKE_OFF + FADE, 'leave', () => showPerched(false));
    }
    if (t >= HANDOVER) land(t, dt);
  }

  function takeOff(t, dt) {
    const { across, height } = act.from;
    const perched = 1 - smooth(height / 40);
    const crouch = perched * pulse(t, 0, 0.34, 0.15);
    const push = clamp((t - 0.2) / (TAKE_OFF - 0.2), 0, 1) ** 1.7;
    if (act.air) {
      shadowFlight(act.air);
    } else {
      act.across.at = across + 14 * push;
      act.height.at = height + 96 * push;
    }
    trail(dt, -6 * push, 8 * push);
    const wing = 58 * smooth((t - 0.06) / 0.36);
    if (perched > 0.5) cue(0.24, 'push', () => [0, 1].forEach((foot) => { kickSnow(foot, 6, true); kickSnow(foot, 6); }));
    posePerched({ y: 13 * crouch, lean: 3 * crouch, wing });
  }

  /** The last drop onto the branch slows down as the wings brake. */
  function landingSpot(t) {
    const fall = clamp((t - HANDOVER) / (TOUCHDOWN - HANDOVER), 0, 1);
    return { x: PERCH[0], y: PERCH[1] - 128 * (1 - fall) ** 1.5 };
  }

  function land(t, dt) {
    cue(HANDOVER, 'arrive', () => {
      showPerched(true);
      act.askew = -9;
      act.hat.at = -6;
    });
    cue(HANDOVER + FADE, 'swap', () => art.hide());
    cue(TOUCHDOWN, 'grip', () => [0, 1].forEach((foot) => kickSnow(foot, 7)));
    shadowFlight(landingSpot(t));
    const since = t - TOUCHDOWN;
    const brace = smooth((-since) / 0.25);
    const fold = 1 - smooth((since - 0.05) / 0.45);
    // A quick shake of the head sets the hat straight again.
    const shake = pulse(t, TOUCHDOWN + 0.55, TOUCHDOWN + 1.2, 0.16);
    const fix = smooth((t - TOUCHDOWN - 0.62) / 0.42);
    trail(dt, 5 * smooth(since / 0.2) * fold, 6 * brace);
    posePerched({
      y: 13 * pulse(since, -0.04, 0.5, 0.2),
      lean: -4 * brace,
      wing: fold * (44 + 13 * wave(t * 5.4)),
      head: act.head.at + shake * 5.5 * wave((t - TOUCHDOWN) * 3.4),
      askew: act.askew * (1 - fix) + 3 * Math.sin(Math.PI * clamp((fix - 0.6) / 0.4, 0, 1)),
      steps: [7 * brace, 7 * brace],
      lifts: [0, 0],
      folds: [-12 * brace, -12 * brace],
      curls: [-24 * brace, -24 * brace],
    });
    cue(TOUCHDOWN + 1.3, 'thanks', () => send('chirp'));
    if (t > HOME && settled()) finish();
  }

  function step(now) {
    if (!act) return;
    const dt = clamp((now - act.last) / 1000, 0, 1 / 30);
    act.last = now;
    act.time += dt;
    ({ lift, drop, fly })[act.mode](dt);
    if (act) requestAnimationFrame(step);
  }

  let press = null;

  const measure = (event) => [event.clientX - press.x, press.y - event.clientY];

  button.addEventListener('pointerdown', (event) => {
    if (press || robin.owner || calm.matches || event.button !== 0) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, unit: button.offsetWidth / 540 };
  });

  addEventListener('pointermove', (event) => {
    if (event.pointerId !== press?.id) return;
    const [right, up] = measure(event);
    if (!press.lifting) {
      if (Math.hypot(right, up) < LIFT_PX) return;
      // Strokes along the feathers go sideways or down, so only a clearly upward pull lifts the robin.
      if (up < Math.abs(right) * 1.4 || robin.owner) {
        press = null;
        return;
      }
      begin('lift');
      press.lifting = true;
      button.classList.add('held');
      button.setPointerCapture(event.pointerId);
    }
    act.pull = [right / press.unit, up / press.unit];
  });

  function release(event, letFly) {
    if (event.pointerId !== press?.id) return;
    const { lifting } = press;
    const [, up] = measure(event);
    press = null;
    button.classList.remove('held');
    if (lifting) change(letFly && up >= FLY_PX ? 'fly' : 'drop');
  }

  addEventListener('pointerup', (event) => release(event, true));
  addEventListener('pointercancel', (event) => release(event, false));

  button.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'f' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (press || robin.owner || calm.matches) return;
    begin('fly');
  });
})();
