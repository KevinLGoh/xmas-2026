/** Lifting the robin off the branch, and the flight it takes when it is let go high enough. */
(() => {
  'use strict';

  const LIFT_PX = 16; // An upward pull this long lifts the robin. Anything shorter is a click.
  const FLY_PX = 50;
  const GRIP = 45; // How far the robin is pulled before its toes slip off the branch, in units of the drawing.
  const MAX_SIDEWAYS = 230;
  const MAX_HEIGHT = 330;
  const PERCH = [516, 549]; // Where the middle of the flight drawing sits when the robin is on the branch.
  const RELEASE = 0.42; // The toes let go once the legs are straight.
  const TAKE_OFF = 0.6;
  const TOUCHDOWN = 9.35;
  const HANDOVER = 8.85; // From here on the perched drawing takes over again.
  const FADE = 0.08; // One drawing fades in over the other, which then fades out, so neither pops.
  const MOON = [600, 488];
  const UPRIGHT = 42; // How steeply the perched robin holds its back.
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

  /** Seconds since take-off began, where the robin is, its size, which way it faces and how far its nose is up and how it banks. */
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
    [7.9, 424, 394, 0.64, 330, 12, -7],
    [8.4, 492, 404, 0.91, 353, 32, -1],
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
    art.prepare();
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

  /** Swaps the folded wing for ones that can open. The resting wing is already there underneath while the open one closes over it. */
  function openWings(wings, amount) {
    const { wing, wingShadow } = prepare();
    const folded = 1 - smooth(amount * 2 - 1);
    art.openPerched(wings, smooth(amount * 2));
    wing.style.opacity = folded;
    wingShadow.style.opacity = folded;
  }

  /** A half-open wing that flutters, for when the robin is only lifted. */
  function flutter(open, rate) {
    const [arm, elbow, tip] = [0, 0.08, 0.17].map((lag) => wave(act.time * rate - lag));
    const at = (angle) => mix(-60, angle, open);
    openWings({ flap: at(24 + 24 * arm), fore: at(18 + 28 * elbow), hand: at(8 + 34 * tip), spread: 0.8, twist: 0, fold: 1 - open }, clamp(open / 0.16, 0, 1));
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
    openWings({}, 0);
    prepare().wing.style.opacity = '';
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
    return [start, ...ROUTE, [HANDOVER, PERCH[0], PERCH[1] - 100, 1, 360, UPRIGHT, 0], [TOUCHDOWN, ...PERCH, 1, 360, UPRIGHT, 0]];
  }

  /** The wings follow one rhythm from opening on the branch to folding there again, whichever drawing shows them. */
  function beatWings(t, dt) {
    const distant = smooth((0.5 - Math.exp(follow(act.route, t, 3, Math.log))) / 0.34);
    // Far away the robin beats its wings in short bursts and glides in between.
    const cruise = pulse(t, 3.4, 6.2, 0.3);
    const beating = (1 - cruise * smooth(0.5 + 2.2 * wave(t * 0.92 - 0.02))) * (1 - smooth((t - HANDOVER) / (TOUCHDOWN - HANDOVER)));
    const braking = smooth((t - 7.8) / 0.75);
    // In the turn back the beats are smaller, so the raised outer wing and the lowered inner one can be told apart.
    const banking = pulse(t, 5.8, 7.4, 0.4);
    // The wings are raised again when the feet reach out for the branch.
    if (t >= 8) act.hurry ??= (Math.round(act.beat + 4) - act.beat) / (HANDOVER - t);
    if (t > TAKE_OFF) act.beat += dt * (act.hurry ?? mix(3.4, mix(4.6, 3.4, distant), smooth((t - TAKE_OFF) / 0.4)));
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
    const fold = t < TAKE_OFF ? 1 - smooth((t - 0.14) / 0.3) : smooth((t - TOUCHDOWN - 0.26) / 0.62);
    const down = t < TAKE_OFF ? 1 - smooth((t - 0.16) / 0.4) : fold;
    const at = (angle) => mix(angle, -60, down);
    // A deeper push shows the wing tips below the round belly when only the outline can be seen.
    // Seen from behind, wings that hang down would look like a cloak, so there they stay further out.
    const sideways = Math.sin(follow(act.route, t, 4) * Math.PI / 180) ** 4;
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
        flap: at(mix(mix(50, 12, distant), mix(10 + lifted, 52, braking) + mix(54, 17, braking) * power * deeper(stroke), beating)),
        fore: at(mix(mix(48, 9, distant), mix(8 + lifted, 48, braking) + mix(58, 21, braking) * power * deeper(middle), beating)),
        hand: at(mix(mix(38, -8, distant), 34 * braking + mix(60, 28, braking) * deeper(late), beating)),
        // The wrist bends on the way up and straightens to push down.
        flex: beating * (1 - braking) * (0.12 + 0.4 * Math.max(0, -pushing)) * mix(0.5, 1, near),
        // On the way up the wing half closes, so it slips through the air.
        spread: mix(0.96, 1 - 0.45 * (1 - 0.7 * braking) * Math.max(0, -pushing), beating),
        twist: mix(mix(3, 11, distant), -15 * pushing, beating) * (1 - braking) + 18 * braking,
        fold,
      },
    };
  }

  function airPose(t, dt, { stroke, pushing, beating, distant, cruise, braking, wings }) {
    const at = (column, read) => follow(act.route, t, column, read);
    const scale = Math.exp(at(3, Math.log));
    // The pose holds still while one drawing takes over from the other.
    const away = smooth((t - TAKE_OFF - FADE) / 0.34);
    const yaw = at(4) * away;
    const turning = (at(4) - follow(act.route, Math.max(TAKE_OFF, t - 0.05), 4)) / 0.05;
    act.swing = mix(act.swing ?? 0, clamp(8 * stroke * beating - turning * 0.06, -20, 14), 1 - Math.exp(-dt * 9));
    const bob = -6.5 * pushing * beating * scale * smooth((t - TAKE_OFF) / 0.2) * smooth((HANDOVER - t) / 0.2);
    return {
      x: at(1),
      y: at(2) + bob - cruise * (1 - beating) * -5,
      scale,
      yaw,
      pitch: mix(UPRIGHT, at(5), 0.8 * away) + 3 * stroke * beating * (1 - distant) * away * smooth((HANDOVER - t) / 0.3),
      nod: act.head.at * (1 - smooth((t - TAKE_OFF - 2 * FADE) / 0.3)),
      roll: at(6),
      ...wings,
      // The tail closes behind the body to fly straight. It opens to steer and to brake.
      fan: Math.max(0.02 + 0.16 * clamp(Math.abs(turning) / 90, 0, 1), braking * (1 - 0.7 * smooth((t - 8.6) / 0.25)), 0.5 * (1 - smooth((t - TAKE_OFF) / 0.3))),
      legs: Math.max(smooth((t - 7.9) / 0.55), 1 - smooth((t - 0.8) / 0.32)),
      // The legs trail for a moment after the push, and reach forwards to land.
      stride: 30 * pulse(t, TAKE_OFF + 1.5 * FADE, 1.25, 0.16) - 28 * smooth((t - 8.05) / 0.35) + 12 * smooth((t - 8.5) / (HANDOVER - 8.5)),
      // The hat streams out behind the robin at speed, and falls back as it slows down.
      swing: (act.swing + 24 * (1 - 0.8 * braking)) * away * smooth((HANDOVER - t) / 0.4),
      haze: smooth((0.88 - scale) / 0.74),
      dusk: smooth((390 - Math.hypot(at(1) - MOON[0], at(2) - MOON[1])) / 130) * pulse(t, 2.6, 6.3, 0.9),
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
    }
    const beat = beatWings(t, dt);
    if (t < TAKE_OFF + 2 * FADE) takeOff(t, dt);
    if (t >= TAKE_OFF && t < HANDOVER + 2 * FADE) {
      const air = airPose(Math.min(t, HANDOVER), dt, beat);
      if (t > HANDOVER) Object.assign(air, landingSpot(t));
      act.air = air;
      art.show();
      art.draw(air);
      art.fade(smooth((t - TAKE_OFF) / FADE) * smooth((HANDOVER + 2 * FADE - t) / FADE));
      showPerched(t < HANDOVER ? 1 - smooth((t - TAKE_OFF - FADE) / FADE) : smooth((t - HANDOVER) / FADE));
    }
    if (t >= HANDOVER) land(t, dt);
    if (t < TAKE_OFF + 2 * FADE) openWings(beat.wings, clamp((t - 0.1) / 0.26, 0, 1));
    else if (act && t >= HANDOVER) openWings(beat.wings, clamp((TOUCHDOWN + 1.02 - t) / 0.56, 0, 1));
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

  /** The last drop onto the branch follows the same curve as the flight. */
  function landingSpot(t) {
    return { x: follow(act.route, t, 1), y: follow(act.route, t, 2) };
  }

  function land(t, dt) {
    // The head, tail and hat stopped moving when the flight drawing took over, so they start afresh.
    cue(HANDOVER, 'arrive', () => Object.assign(act, { head: { at: 0, speed: 0 }, tail: { at: 0, speed: 0 }, hat: { at: 0, speed: 0 } }));
    cue(HANDOVER + 2 * FADE, 'swap', () => {
      showPerched(1);
      art.hide();
    });
    cue(TOUCHDOWN, 'grip', () => [0, 1].forEach((foot) => kickSnow(foot, 7)));
    shadowFlight(landingSpot(t));
    const since = t - TOUCHDOWN;
    // Leaning before the fade is over would show two robins side by side.
    const blended = t - HANDOVER - 1.5 * FADE;
    const brace = smooth((-since) / 0.25) * smooth(blended / 0.16);
    // The legs take the weight first, and only then do the wings fold.
    const sink = since > 0 ? 82 * Math.sin(4.6 * since) * Math.exp(-3.2 * since) * (1 - smooth((since - 0.4) / 0.35)) : 0;
    const fold = 1 - smooth((since - 0.26) / 0.45);
    const reach = 16 * (1 - smooth((t - HANDOVER - 0.12) / (TOUCHDOWN - HANDOVER - 0.16)));
    // A quick shake of the head sets the hat straight again.
    const shaken = (time) => 6 * pulse(time, TOUCHDOWN + 0.48, TOUCHDOWN + 1.0, 0.14) * wave((time - TOUCHDOWN) * 3.4);
    const fix = smooth((t - TOUCHDOWN - 0.5) / 0.4);
    // The pom-pom is loose, so it answers each shake a little later.
    trail(dt, 5 * smooth(since / 0.2) * fold, 6 * brace, -3.4 * shaken(t - 0.1));
    posePerched({
      y: sink,
      lean: -4 * brace + 0.16 * sink,
      head: act.head.at + shaken(t),
      askew: -9 * smooth(blended / 0.3) * (1 - fix) + 3 * Math.sin(Math.PI * clamp((fix - 0.6) / 0.4, 0, 1)),
      steps: [reach, reach],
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
