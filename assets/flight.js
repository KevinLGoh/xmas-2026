/** Lifting the robin off the branch, and the flight it takes when it is let go high enough. */
(() => {
  'use strict';

  const LIFT_PX = 16; // An upward pull this long lifts the robin. Anything shorter is a click.
  const FLY_PX = 100;
  const GRIP = 45; // How far the robin is pulled before its toes slip off the branch, in units of the drawing.
  const MAX_SIDEWAYS = 230;
  const MAX_HEIGHT = 330;
  const PERCH = [516, 549]; // Where the middle of the flight drawing sits when the robin is on the branch.
  const RELEASE = 0.42; // The toes let go once the legs are straight.
  const TAKE_OFF = 0.6;
  const TOUCHDOWN = 9.65;
  const HANDOVER = 8.85; // From here on the perched drawing takes over again. It has real joints in its legs, so it does the landing.
  const FADE = 0.08; // One drawing fades in over the other, which then fades out, so neither pops.
  const MOON = [600, 488];
  const UPRIGHT = 42; // How steeply the perched robin holds its back.
  const HOME = 11.3;

  // Shaking the robin hard before letting it fly makes it run into Santa on the way.
  const SHAKE_PX = 40;
  // A wrist makes shorter strokes than a finger and tends to sink while it shakes, so a mouse gets easier limits.
  const MOUSE_SHAKE_PX = 28;
  const MOUSE_SHAKEN_FLY_PX = 40;
  const SHAKES = 3;
  const SHAKE_MS = 7000;
  const MEET = 4.4;
  const SLEIGH_SECONDS = 2.2;
  const PANIC_FROM = MEET - 0.9; // The robin sees the sleigh coming.
  const FREEZE = 0.1;
  const LANDING = 2.6;
  const CLOUD_SECONDS = 1.4;
  const PAUSE_SECONDS = 3;
  const ESCAPE = TOUCHDOWN + 2.9;
  const TINY = 0.081; // The robin on impact, when its body is smaller than a reindeer's.
  const COMEBACK = 6; // Where the flight picks up again after the pause.
  const CROOKED = -15;

  /** What the robin says when it sees the sleigh, when it comes back, and once it is safe. */
  const SONGS = {
    surprised: { song: [{ at: 0, length: 130, from: 3100, peak: 5900, to: 5400 }] },
    faint: { song: [{ at: 0, length: 110, from: 3300, peak: 3900, to: 3000 }, { at: 170, length: 90, from: 3400, peak: 3800, to: 3100 }], loudness: 0.03 },
    relieved: { song: [{ at: 0, length: 130, from: 3700, peak: 4800, to: 3600 }, { at: 190, length: 300, from: 4300, peak: 4500, to: 2500 }], loudness: 0.07 },
  };

  /*
   * Each table below holds moments in time, one per row. The first column is always the time in seconds,
   * and the object before the table names the others.
   */

  /** The angles of the shoulder, elbow and wrist, how far the wrist bends, how open and twisted the wing is, and how far it has folded. */
  const FOLDING_COLUMNS = { flap: 1, fore: 2, hand: 3, flex: 4, spread: 5, twist: 6, fold: 7 };
  /** Timed from touchdown. */
  const FOLDING = [
    [0, 50, 48, 38, 0, 0.96, 18, 0],
    [0.15, 53, 52, 44, 0, 0.96, 18, 0],
    [0.35, 26, 34, 38, 0.14, 0.88, 12, 0.08],
    [0.48, 6, 16, 22, 0.5, 0.56, 8, 0.42],
    [0.6, -16, -8, 0, 0.85, 0.3, 3, 0.62],
    [0.72, -32, -28, -24, 0.95, 0.14, 0, 0.8],
    [0.85, -40, -40, -40, 0.95, 0.1, 0, 1],
  ];
  const FAR_LAG = 0.05; // The far wing follows the near one a little later.

  /** How far the body leans back, and how far the feet reach ahead of it and are drawn up under it. */
  const REACHING_COLUMNS = { lean: 1, ahead: 2, drawnUp: 3 };
  /** Timed from touchdown. */
  const REACHING = [
    [-0.8, 0, 4, 50],
    [-0.65, -3.5, 5, 48],
    [-0.5, -8, 8, 40],
    [-0.35, -10, 13, 27],
    [-0.2, -9.5, 15, 12],
    [-0.08, -8, 12, 2.5],
    [0, -6, 10, 0],
  ];

  /** The lean, the way still to go and the drop of the body once the feet are held by the branch. */
  const SETTLING_COLUMNS = { lean: 1, x: 2, y: 3 };
  /** Timed from touchdown. The first row carries on the speed of the approach. */
  const SETTLING = [
    [-0.04, -6.6, -10.6, -3.6],
    [0, -6, -10, 0],
    [0.15, -3, -7, 14],
    [0.3, 1.5, -3, 26],
    [0.42, 3.5, -1, 31],
    [0.6, 3.5, 0, 28],
    [0.85, 1.3, 0, 10],
    [1, 0.2, 0, 1.6],
    [1.1, 0, 0, 0],
    [1.2, 0, 0, 0],
  ];

  /** How far the toes are closed, and how far the foot tips down. */
  const GRIPPING_COLUMNS = { curl: 1, turned: 2 };
  /** Timed from touchdown. The toes start off curled up, open slowly on the way in and close as soon as they touch. */
  const GRIPPING = [
    [-0.8, 70, 0],
    [-0.65, 66, 0],
    [-0.5, 48, 0],
    [-0.35, 22, -4],
    [-0.2, -6, -9],
    [-0.08, -22, -11],
    [0, -24, -8],
    [0.09, 7, 0],
    [0.2, 4, 0],
    [0.36, 0, 0],
    [0.4, 0, 0],
  ];

  const robin = window.robinRig;
  const { pose, rest, prepare, kickSnow, clamp, smooth } = robin;
  const art = window.robinFlight;
  const sleigh = window.robinSleigh;
  const sounds = window.crashSounds;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.querySelector('.robin');
  const mix = (a, b, t) => a + (b - a) * t;
  const wave = (cycles) => Math.sin(2 * Math.PI * cycles);
  const pulse = (t, from, to, edge) => smooth((t - from) / edge) * smooth((to - t) / edge);
  const send = (name) => button.dispatchEvent(new Event(name));
  const say = (song) => button.dispatchEvent(new CustomEvent('chirp', { detail: SONGS[song] }));

  /** Moves towards a target like a weight on a spring, so it can overshoot and settle. */
  function spring(state, target, stiffness, damping, dt) {
    state.speed += (stiffness * (target - state.at) - damping * state.speed) * dt;
    state.at += state.speed * dt;
    return state.at;
  }

  /** Slows down smoothly towards a limit instead of stopping dead at it. */
  const rubber = (value, limit) => limit * Math.tanh(value / limit);

  /** Where the robin is, its size, which way it faces, how far its nose is up and how it banks. */
  const ROUTE_COLUMNS = { x: 1, y: 2, scale: 3, yaw: 4, pitch: 5, roll: 6 };
  /** Timed from the start of the take-off. */
  const ROUTE = [
    [0.95, 598, 408, 0.97, 8, 6, 4],
    [1.3, 696, 368, 0.76, 30, -8, 10],
    [1.75, 806, 362, 0.46, 54, -11, 13],
    [2.3, 918, 388, 0.22, 74, -12, 4],
    [2.95, 984, 424, 0.17, 108, -18, -4],
    [3.5, 900, 436, 0.165, 127, -31, 2],
    [4.5, 600, 420, 0.165, 128, -34, 3],
    [5.5, 330, 470, 0.165, 144, -28, 3],
    [6.3, 258, 494, 0.195, 248, -6, -30],
    [7.2, 318, 430, 0.33, 296, 2, -27],
    [7.9, 372, 392, 0.62, 330, 8, -7],
    [8.4, 420, 402, 0.9, 353, 24, -1],
  ];

  /**
   * The end of the route, worked out from the seconds left before touchdown.
   * The way gets shorter ever more slowly, so the robin floats in instead of dropping.
   */
  const APPROACH = [0.8, 0.6, 0.4, 0.2, 0].map((left) => {
    const x = PERCH[0] - 10 - 15 * left - 50 * left ** 2;
    const y = PERCH[1] - 90 * left - 37.5 * left ** 2;
    return [TOUCHDOWN - left, x, y, 1, 360, UPRIGHT, 0];
  });

  /** A smooth curve through one column of a table. */
  function followCurve(table, t, column, read = (value) => value) {
    let i = 0;
    while (i < table.length - 2 && t > table[i + 1][0]) i++;
    const value = (k) => read(table[k][column]);
    const slope = (k) => {
      const a = Math.max(0, k - 1);
      const b = Math.min(table.length - 1, k + 1);
      return (value(b) - value(a)) / (table[b][0] - table[a][0]);
    };
    const span = table[i + 1][0] - table[i][0];
    const u = clamp((t - table[i][0]) / span, 0, 1);
    const [u2, u3] = [u * u, u * u * u];
    return (2 * u3 - 3 * u2 + 1) * value(i) + (u3 - 2 * u2 + u) * span * slope(i) + (3 * u2 - 2 * u3) * value(i + 1) + (u3 - u2) * span * slope(i + 1);
  }

  /** Reads every named column of a table at one moment. */
  const readAt = (table, columns, t) => Object.fromEntries(Object.entries(columns).map(([name, column]) => [name, followCurve(table, t, column)]));

  /** Reads one named column of the route that the robin is flying. */
  const routeAt = (t, name, read) => followCurve(act.route, t, ROUTE_COLUMNS[name], read);

  let act = null;

  const doomed = () => act.shaken && !act.back;
  const panic = (t) => (doomed() ? smooth((t - PANIC_FROM) / 0.12) : 0);

  function begin(mode) {
    robin.owner = 'flight';
    prepare();
    robin.whileStill(art.prepare);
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
      /** Shaken hard before it was let go, so it will meet the sleigh. */
      shaken: false,
      /** Where the robin was let go. */
      from: null,
      landed: false,
      route: null,
      /** The latest pose of the flight drawing. */
      air: null,
      /** The hat's swing behind the flying robin. */
      swing: 0,
      /** Wing beats per second on the way in, set once so that a beat ends at touchdown. */
      hurry: null,
      /** How often the sleigh bells have shaken. */
      bells: 1,
      /** On the way home after the collision. */
      back: false,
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

  /** Shows either the resting wing or the ones that can open, never both. Settled is 1 once they lie exactly like the resting one. */
  function showWings(wings, settled, farWings) {
    const { wing, wingShadow } = prepare();
    art.openPerched(wings, settled, farWings);
    wing.style.display = settled < 1 ? 'none' : '';
    wingShadow.style.opacity = settled;
  }

  const openWings = (wings, amount) => showWings(wings, 1 - smooth(amount));

  /** Each joint starts later than the one before it, so the wing folds from the shoulder to the tip. */
  function foldingWings(since) {
    const s = clamp(since, 0, 0.85);
    const { flap, fore, hand, flex, spread, twist, fold } = readAt(FOLDING, FOLDING_COLUMNS, s);
    return { flap, fore, hand, flex, spread: clamp(spread, 0.1, 1), twist, fold: clamp(fold, 0, 1) };
  }

  function foldWings(since, beaten) {
    // The last beat dies away while the wings already start to come down.
    const beating = (wings) => {
      for (const joint of ['flap', 'fore', 'hand']) wings[joint] += beaten[joint] - FOLDING[0][FOLDING_COLUMNS[joint]];
      return wings;
    };
    showWings(beating(foldingWings(since)), smooth((since - 0.4) / 0.46), beating(foldingWings(since - FAR_LAG)));
  }

  /** A half-open wing that flutters, for when the robin is only lifted. */
  function flutter(open, rate) {
    const [arm, elbow, tip] = [0, 0.08, 0.17].map((lag) => wave(act.time * rate - lag));
    const at = (angle) => mix(-60, angle, open);
    openWings({ flap: at(24 + 24 * arm), fore: at(18 + 28 * elbow), hand: at(8 + 34 * tip), spread: 0.8, twist: 0, fold: 1 - open }, clamp(open / 0.4, 0, 1));
  }

  function posePerched(extra = {}, still = 0) {
    const free = smooth((act.height.at - 12) / 26);
    act.airborne = free;
    const legs = dangle(act.time + 5, free * (1 - still), act.across.speed * 0.02);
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
  function trail(dt, head, tail, loose = 0) {
    spring(act.head, head, 90, 13, dt);
    spring(act.tail, tail + clamp(act.across.speed * 0.035 - act.height.speed * 0.02, -14, 14), 120, 9, dt);
    spring(act.hat, clamp(act.across.speed * 0.05 + act.height.speed * 0.035, -20, 24) - act.head.speed * 0.05 + loose, 130, 8, dt);
  }

  function lift(dt) {
    const [across, height] = held(act.pull);
    const wasFree = act.airborne > 0.5;
    spring(act.across, across, 210, 21, dt);
    spring(act.height, height, act.loose ? 210 : 320, act.loose ? 21 : 30, dt);
    trail(dt, 11 * act.airborne, 0);
    posePerched();
    flutter(0.85 * act.airborne, 5);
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
    // Speed left over from the lift would keep the hat leaning, and the robin would never settle.
    act.across.speed = act.height.speed = 0;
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
    posePerched({ y: dip });
    flutter(0.85 * spread, 5);
    if (since > 0.7 && settled()) finish();
  }

  const settled = () => [act.hat, act.tail, act.head].every(({ at, speed }) => Math.abs(at) < 0.12 && Math.abs(speed) < 1);

  function finish() {
    if (act.back) {
      art.ruffle(0);
      sleigh.hide();
      window.carol?.resume();
    }
    openWings({}, 0);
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
    const start = [TAKE_OFF, PERCH[0] + across + 20, PERCH[1] - height - 44, 1, 0, UPRIGHT, 0];
    return [start, ...ROUTE, ...APPROACH];
  }

  /** The wings follow one rhythm from opening on the branch to folding there again, whichever drawing shows them. */
  function beatWings(t, dt) {
    const distant = smooth((0.5 - Math.exp(routeAt(t, 'scale', Math.log))) / 0.34);
    // Far away the robin beats its wings in short bursts and glides in between.
    const cruise = act.back ? 0 : pulse(t, 3.4, 6.2, 0.3) * (1 - panic(t));
    const beating = (1 - cruise * smooth(0.5 + 2.2 * wave(t * 0.92 - 0.02))) * (1 - smooth((t - TOUCHDOWN + 0.28) / 0.5));
    const braking = smooth((t - 8.2) / 0.6);
    // In the turn back the beats are smaller, so the raised outer wing and the lowered inner one can be told apart.
    const banking = act.back ? 0 : pulse(t, 5.8, 7.4, 0.4);
    // The wings are raised again when the feet reach out for the branch.
    if (t >= 8) act.hurry ??= (Math.round(act.beat + 7) - act.beat) / (TOUCHDOWN - t);
    if (t > TAKE_OFF) act.beat += dt * (act.hurry ?? mix(mix(3.4, mix(4.6, 3.4, distant), smooth((t - TAKE_OFF) / 0.4)), 9, panic(t)));
    // Each joint follows the one before it, so a beat runs along the wing from the shoulder to the tip.
    // The push down takes longer than the recovery, and the wing slows down at either end.
    const beat = (lag) => {
      const angle = 2 * Math.PI * (act.beat - lag);
      const height = Math.cos(angle - 0.3 * Math.sin(angle));
      return height * (1.3 - 0.3 * height * height);
    };
    // Early on the robin is close enough to show the hand trailing behind the arm, so it follows later.
    const near = 1 - smooth((t - 1.4) / 0.5);
    const [stroke, middle, late] = [beat(0), beat(0.07 + 0.03 * near), beat(0.16 + 0.07 * near)];
    const pushing = Math.sin(2 * Math.PI * act.beat);
    // The first beats are the strongest.
    const power = 1 + 0.2 * (1 - smooth((t - TAKE_OFF) / 0.7)) + 0.1 * braking;
    const fold = t < TAKE_OFF ? 1 - smooth((t - 0.14) / 0.3) : 0;
    const down = t < TAKE_OFF ? 1 - smooth((t - 0.16) / 0.4) : 0;
    const at = (angle) => mix(angle, -60, down);
    // A deeper push shows the wing tips below the round belly when only the outline can be seen.
    // Seen from behind, wings that hang down would look like a cloak, so there they stay further out.
    const sideways = Math.sin(routeAt(t, 'yaw') * Math.PI / 180) ** 4;
    const lifted = 10 * sideways + 32 * banking * (1 - sideways);
    const deeper = (swing) => swing * (1 + 0.4 * distant * (1 - sideways) * smooth(-swing * 2)) * (1 - 0.4 * Math.max(banking, sideways));
    return {
      stroke,
      pushing,
      beating,
      distant,
      cruise,
      braking,
      wings: {
        flap: at(mix(mix(50, 12, distant), mix(10 + lifted, 60, braking) + mix(54, 17, braking) * power * deeper(stroke), beating)),
        fore: at(mix(mix(48, 9, distant), mix(8 + lifted, 57, braking) + mix(58, 20, braking) * power * deeper(middle), beating)),
        hand: at(mix(mix(38, -8, distant), 48 * braking + mix(60, 26, braking) * deeper(late), beating)),
        // The wrist bends on the way up and straightens to push down.
        flex: beating * (1 - braking) * (0.12 + 0.4 * Math.max(0, -pushing)) * mix(0.5, 1, near),
        // On the way up the wing half closes, so it slips through the air.
        spread: mix(0.96, 1 - 0.45 * (1 - 0.7 * braking) * Math.max(0, -pushing), beating),
        twist: mix(mix(3, 11, distant), -15 * pushing, beating) * (1 - braking) + 18 * braking,
        fold,
      },
    };
  }

  /** Each push of the wings lifts the body a little. The feet need a steady aim, so this fades before they touch. */
  const bobbing = (t, { pushing, beating }) => -6.5 * pushing * beating * smooth((t - TAKE_OFF) / 0.2) * smooth((TOUCHDOWN - 0.1 - t) / 0.5);

  /** The tail opens to brake and closes once the robin has its balance back. */
  const tailFan = (t) => 0.6 * smooth((t - 8.5) / 0.7) * (1 - smooth((t - TOUCHDOWN - 0.45) / 0.6));

  function airPose(t, dt, { stroke, pushing, beating, distant, cruise, braking, wings }) {
    const at = (name, read) => routeAt(t, name, read);
    const planned = Math.exp(at('scale', Math.log));
    const scale = doomed() ? mix(planned, TINY * sleigh.depth(Math.max(0, MEET - t)), smooth((t - 1) / 1.7)) : planned;
    // The pose holds still while one drawing takes over from the other.
    const away = smooth((t - TAKE_OFF - FADE) / 0.34);
    const yaw = at('yaw') * away;
    const turning = (at('yaw') - routeAt(Math.max(TAKE_OFF, t - 0.05), 'yaw')) / 0.05;
    act.swing = mix(act.swing, clamp(8 * stroke * beating - turning * 0.06, -20, 14), 1 - Math.exp(-dt * 9));
    const bob = scale * bobbing(t, { pushing, beating });
    return {
      x: at('x'),
      y: at('y') + bob - cruise * (1 - beating) * -5,
      scale,
      yaw,
      pitch: mix(UPRIGHT, at('pitch'), 0.8 * away) + 3 * stroke * beating * (1 - distant) * away * smooth((HANDOVER - t) / 0.3),
      nod: act.head.at * (1 - smooth((t - TAKE_OFF - 2 * FADE) / 0.3)),
      roll: at('roll'),
      ...wings,
      // The tail closes behind the body to fly straight. It opens to steer and to brake.
      fan: Math.max(0.02 + 0.16 * clamp(Math.abs(turning) / 90, 0, 1), tailFan(t), 0.5 * (1 - smooth((t - TAKE_OFF) / 0.3))),
      legs: 1 - smooth((t - 0.8) / 0.32),
      // The curled feet come down from the belly feathers while the robin turns back to the branch.
      curled: smooth((t - 7.4) / 0.8),
      // The legs trail for a moment after the push.
      stride: 30 * pulse(t, TAKE_OFF + 1.5 * FADE, 1.25, 0.16),
      // The hat streams out behind the robin at speed, and falls back as it slows down.
      swing: (act.swing + 24 * (1 - 0.8 * braking)) * away * smooth((HANDOVER - t) / 0.4),
      askew: act.back ? CROOKED : 0,
      haze: smooth((0.88 - scale) / 0.74),
      dusk: smooth((390 - Math.hypot(at('x') - MOON[0], at('y') - MOON[1])) / 130) * pulse(t, 2.6, 6.3, 0.9),
    };
  }

  function showPerched(opacity) {
    const { legLayers, wing } = prepare();
    for (const { style } of [wing.closest('.breath'), ...legLayers.map((layer) => layer.element)]) {
      style.opacity = opacity < 1 ? opacity : '';
      style.visibility = opacity > 0 ? '' : 'hidden';
    }
  }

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
      // The take-off sets the real pose later in the same frame, so this one is never seen.
      const { ahead, drawnUp } = readAt(REACHING, REACHING_COLUMNS, REACHING[0][0]);
      const { curl, turned } = readAt(GRIPPING, GRIPPING_COLUMNS, GRIPPING[0][0]);
      posePerched({ steps: [ahead, ahead], lifts: [drawnUp, drawnUp], folds: [turned, turned], curls: [curl, curl] });
      art.curlLegs(prepare().legLayers);
    }
    if (doomed() && t > MEET - SLEIGH_SECONDS) {
      const near = clamp(1 - (MEET - t) / SLEIGH_SECONDS, 0, 1);
      sleigh.approach(Math.max(0, MEET - t), [routeAt(MEET, 'x'), routeAt(MEET, 'y')]);
      ring(near, dt * mix(4, 15, near ** 2));
      cue(PANIC_FROM, 'surprise', () => say('surprised'));
      if (t >= MEET) {
        change('crash');
        return;
      }
    }
    const beat = beatWings(t, dt);
    if (t < TAKE_OFF + 2 * FADE) takeOff(t, dt);
    if (t >= TAKE_OFF && t < HANDOVER + 2 * FADE) {
      const air = airPose(Math.min(t, HANDOVER), dt, beat);
      if (t > HANDOVER) Object.assign(air, landingSpot(t, beat), { lean: followCurve(REACHING, t - TOUCHDOWN, REACHING_COLUMNS.lean) });
      act.air = air;
      art.show();
      art.draw(air);
      art.fade(smooth((t - TAKE_OFF) / FADE) * smooth((HANDOVER + 2 * FADE - t) / FADE));
      showPerched(t < HANDOVER ? 1 - smooth((t - TAKE_OFF - FADE) / FADE) : smooth((t - HANDOVER) / FADE));
    }
    if (act.back) tidyUp(t, dt);
    if (t >= HANDOVER) land(t, dt, beat);
    if (t < TAKE_OFF + 2 * FADE) openWings(beat.wings, clamp((t - 0.01) / 0.36, 0, 1));
    else if (act && t >= TOUCHDOWN) foldWings(t - TOUCHDOWN, beat.wings);
    else if (act && t >= HANDOVER) openWings(beat.wings, 1);
  }

  /** Shakes the bells each time another whole one has built up. */
  function ring(near, more) {
    const before = act.bells;
    act.bells = before + more;
    if (Math.floor(act.bells) > Math.floor(before) || act.bells === 1 + more) sounds.play('bell', near);
  }

  const card = document.querySelector('.card');

  function shakeScreen() {
    const knocks = [[0, 0], [-9, 5], [8, -6], [-6, -4], [5, 3], [-2, 1], [0, 0]];
    const frames = knocks.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` }));
    for (const element of card.querySelectorAll('.scene, .message')) element.animate(frames, { duration: 380 });
  }

  /** The robin and the sleigh fall out of the sky, and for a while nothing happens at all. */
  function crash() {
    const t = act.time;
    cue(0, 'collide', () => {
      window.carol?.hold();
      sounds.play('collide');
      sleigh.impact();
      card.classList.add('frozen');
    });
    if (t < FREEZE) return;
    cue(FREEZE, 'thaw', () => {
      card.classList.remove('frozen');
      shakeScreen();
    });
    cue(FREEZE + 0.12, 'fall', () => sounds.play('fall', LANDING - FREEZE - 0.2));
    if (t < LANDING) {
      const { x, y, turn, opacity } = sleigh.crash(t - FREEZE);
      // The drawing turns about the hips, so it is moved to make it turn about its middle.
      const [hx, hy, scale] = [86, 294, TINY];
      const [c, s] = [Math.cos(turn * Math.PI / 180), Math.sin(turn * Math.PI / 180)];
      const flail = wave(t * 7);
      art.draw({
        x: x - scale * (hx - hx * c + hy * s),
        y: y - scale * (hy - hx * s - hy * c),
        lean: turn,
        scale,
        yaw: 150,
        pitch: 0,
        flap: 20 + 45 * flail,
        fore: 12 + 40 * flail,
        hand: 30 * wave(t * 7 - 0.15),
        spread: 0.9,
        fan: 0.5,
        swing: 14 * wave(t * 3),
        haze: 1,
        dusk: 1,
        hatless: true,
        behind: true,
      });
      art.fade(opacity);
      return;
    }
    cue(LANDING, 'ground', () => {
      art.hide();
      sounds.play('ground');
    });
    if (t < LANDING + CLOUD_SECONDS) {
      // The hats and presents are lighter, so the last of them only come down now.
      sleigh.crash(t - FREEZE);
      sleigh.cloud((t - LANDING) / CLOUD_SECONDS);
    } else cue(LANDING + CLOUD_SECONDS, 'silence', () => sleigh.hide());
    if (t >= LANDING + CLOUD_SECONDS + PAUSE_SECONDS) comeBack();
  }

  function comeBack() {
    const { d: unit, f: top } = document.querySelector('.scene').getScreenCTM();
    const below = (innerHeight - top) / unit + 330;
    change('fly');
    act.time = COMEBACK;
    act.back = true;
    act.route = [
      [COMEBACK, 230, below, 1, 330, 30, 0],
      [7.3, 300, 760, 1, 338, 38, 0],
      [8.1, 400, 445, 1, 351, 24, -1],
      ...APPROACH,
    ];
    art.ruffle(1);
    art.inFront(true);
  }

  /** The perched robin shakes its feathers flat and sets its hat straight, and then Santa carries on with his journey. */
  function tidyUp(t, dt) {
    const since = t - TOUCHDOWN;
    cue(COMEBACK + 0.4, 'hello', () => say('faint'));
    cue(COMEBACK + 1, 'music', () => window.carol?.resume());
    if (act.air.y < 600) cue(0, 'clear', () => art.inFront(false));
    cue(TOUCHDOWN, 'thud', () => sounds.play('land'));
    if (since > 0.9) art.ruffle(1 - smooth((since - 1) / 0.75));
    cue(TOUCHDOWN + 2.3, 'relief', () => say('relieved'));
    if (t < ESCAPE) return;
    const escaped = sleigh.escape(t - ESCAPE);
    if (escaped > 0 && escaped < 0.8) ring(0.45 * (1 - escaped), dt * 11);
  }

  function takeOff(t, dt) {
    const { across, height } = act.from;
    const perched = 1 - smooth(height / 40);
    // The body sinks, then the legs straighten at the speed at which the robin leaves the branch.
    const crouch = perched * smooth(t / 0.24) * (1 - clamp((t - 0.28) / (RELEASE - 0.28), 0, 1) ** 1.2);
    const push = clamp((t - RELEASE) / (TAKE_OFF - RELEASE), 0, 1);
    if (act.air) {
      shadowFlight(act.air);
    } else {
      act.across.at = across + 20 * push ** 2;
      act.height.at = height + 44 * push;
    }
    trail(dt, -6 * push, 8 * push);
    const settle = smooth((t - 0.2) / (TAKE_OFF - 0.2));
    if (perched > 0.5) cue(RELEASE - 0.06, 'push', () => [0, 1].forEach((foot) => { kickSnow(foot, 6, true); kickSnow(foot, 6); }));
    // The legs stretch to their full length before the toes let go.
    const stretch = perched * pulse(t, 0.34, 0.6, 0.1);
    // The legs settle, so they match the drawing that takes over.
    posePerched({ y: 42 * crouch - 9 * stretch, lean: 11 * crouch - 3 * stretch, tail: act.tail.at * (1 - settle), hat: hatSwing() * (1 - settle) }, settle);
  }

  /** The last stretch follows the same curve as the flight. */
  function landingSpot(t, beat) {
    return { x: routeAt(t, 'x'), y: routeAt(t, 'y') + bobbing(t, beat) };
  }

  /**
   * Places the feet first, and the body in relation to them. In the air the feet belong to the body.
   * From touchdown on they stay on their spots, and only the body moves.
   */
  function footing(t, beat) {
    const since = t - TOUCHDOWN;
    if (since >= 0) {
      const { lean, x, y } = readAt(SETTLING, SETTLING_COLUMNS, Math.min(since, 1.1));
      act.across.speed = act.height.speed = act.across.at = act.height.at = 0;
      return { lean, x, y };
    }
    const { lean, ahead, drawnUp } = readAt(REACHING, REACHING_COLUMNS, since);
    const body = landingSpot(t, beat);
    act.across.at = body.x - PERCH[0] + ahead;
    act.height.at = PERCH[1] - body.y + drawnUp;
    return { lean, x: -ahead, y: drawnUp, tucked: true };
  }

  function land(t, dt, beat) {
    // The head, tail and hat stopped moving when the flight drawing took over, so they start afresh.
    cue(HANDOVER, 'arrive', () => Object.assign(act, { head: { at: 0, speed: 0 }, tail: { at: 0, speed: 0 }, hat: { at: 0, speed: 0 } }));
    cue(HANDOVER + 2 * FADE, 'swap', () => {
      showPerched(1);
      art.hide();
    });
    cue(TOUCHDOWN, 'grip', () => [0, 1].forEach((foot) => kickSnow(foot, 7)));
    const placed = footing(t, beat);
    const since = t - TOUCHDOWN;
    // Leaning before the fade is over would show two robins side by side.
    const blended = t - HANDOVER - 1.5 * FADE;
    const brace = smooth(blended / 0.3) * (1 - smooth(since / 0.3));
    const balance = 1 - smooth((since - 0.7) / 0.35);
    const { curl, turned } = readAt(GRIPPING, GRIPPING_COLUMNS, Math.min(since, 0.4));
    // A quick shake of the head sets the hat straight again.
    const [size, from, to, rate, fixed] = act.back ? [8, 0.95, 1.8, 5, 1.8] : [4, 0.82, 1.24, 3.4, 0.8];
    const shaken = (time) => size * pulse(time, TOUCHDOWN + from, TOUCHDOWN + to, 0.14) * wave((time - TOUCHDOWN) * rate);
    const fix = smooth((since - fixed) / 0.36);
    // The pom-pom is loose, so it answers each shake a little later.
    // On the way in the head stays level while the chest comes up, with its eyes on the branch.
    trail(dt, 7 * brace + 5 * smooth(since / 0.3) * balance, 6 * brace + 5 * smooth(since / 0.2) * balance, -3.4 * shaken(t - 0.1));
    posePerched({
      ...placed,
      lean: placed.lean + (act.back ? 0.3 * shaken(t - 0.04) : 0),
      fan: 31 * Math.max(0, tailFan(t) - 0.17),
      head: act.head.at + shaken(t),
      askew: (act.back ? CROOKED : -9 * smooth(blended / 0.3)) * (1 - fix) + 3 * Math.sin(Math.PI * clamp((fix - 0.6) / 0.4, 0, 1)),
      steps: [0, 0],
      lifts: [0, 0],
      folds: [turned, turned],
      curls: [curl, curl],
    });
    if (!act.back) cue(TOUCHDOWN + 1.3, 'thanks', () => send('chirp'));
    if (t > (act.back ? ESCAPE + 3.6 : HOME) && settled()) finish();
  }

  function step(now) {
    if (!act) return;
    const dt = clamp((now - act.last) / 1000, 0, 1 / 30);
    act.last = now;
    act.time += dt;
    ({ lift, drop, fly, crash })[act.mode](dt);
    if (act) requestAnimationFrame(step);
  }

  let press = null;

  /** Counts strokes to and fro. One only counts once it is long enough, so a trembling hand does not. */
  function makeShakeCounter(shortest) {
    const strokes = [];
    let [low, high, way] = [0, 0, 0];
    return (at) => {
      low = Math.min(low, at);
      high = Math.max(high, at);
      // A stroke is measured from the last turn, wherever that was, and not from where the shaking began.
      if (way <= 0 && at - low >= shortest) [way, high] = [1, at];
      else if (way >= 0 && high - at >= shortest) [way, low] = [-1, at];
      else return false;
      strokes.push(performance.now());
      const first = strokes[strokes.length - 2 * SHAKES];
      return first !== undefined && strokes[strokes.length - 1] - first <= SHAKE_MS;
    };
  }

  const measure = (event) => [event.clientX - press.x, press.y - event.clientY];

  button.addEventListener('pointerdown', (event) => {
    if (press || robin.owner || calm.matches || event.button !== 0) return;
    press = { id: event.pointerId, mouse: event.pointerType === 'mouse', x: event.clientX, y: event.clientY, unit: button.offsetWidth / 540 };
  });

  addEventListener('pointermove', (event) => {
    if (event.pointerId !== press?.id) return;
    const [right, up] = measure(event);
    if (!press.lifting) {
      if (Math.hypot(right, up) < LIFT_PX) return;
      // Strokes along the feathers go sideways or down, so only a clearly upward pull lifts the robin.
      // A mouse strokes them without being pressed, so it can start sideways and pull up later.
      const upward = press.mouse ? up >= LIFT_PX : up >= Math.abs(right) * 1.4;
      if (!upward || robin.owner) {
        if (!press.mouse || robin.owner) press = null;
        return;
      }
      begin('lift');
      button.dispatchEvent(new Event('lift'));
      press.lifting = true;
      press.shakes = [right, up].map(() => makeShakeCounter(press.mouse ? MOUSE_SHAKE_PX : SHAKE_PX));
      button.classList.add('held');
      button.setPointerCapture(event.pointerId);
    }
    act.pull = [right / press.unit, up / press.unit];
    [right, up].forEach((at, i) => { if (press.shakes[i](at)) act.shaken = true; });
  });

  function release(event, letFly) {
    if (event.pointerId !== press?.id) return;
    const { lifting, mouse } = press;
    const [, up] = measure(event);
    press = null;
    button.classList.remove('held');
    if (!lifting) return;
    const flying = letFly && up >= (mouse && act.shaken ? MOUSE_SHAKEN_FLY_PX : FLY_PX);
    if (flying && act.shaken) sounds.wake();
    change(flying ? 'fly' : 'drop');
  }

  addEventListener('pointerup', (event) => release(event, true));
  addEventListener('pointercancel', (event) => release(event, false));

  button.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'f' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (press || robin.owner || calm.matches) return;
    begin('fly');
  });
})();
