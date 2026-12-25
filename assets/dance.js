(() => {
  'use strict';

  const BEATS = 7;
  const TAPS = 6;
  const DEFAULT_BEAT_MS = 430;
  const WING_BEAT = 3;
  const TAP_HEIGHT = 15;
  const NECK = [650, 500];
  const HAT_FOLD = [556, 262];
  const TAIL_ROOT = [376, 690];
  const SHOULDER = [505, 478];
  const WING_ROOT = [530, 520];
  const HIPS = [636, 834];
  const LEG_OFFSET = 12; // The legs are drawn 12 units higher up their own layer than the body is.
  const MIDDLE = [630, 640];
  const MIDDLE_OFFSET = 7; // How far apart the leg and body layers sit.
  const BACKFLIP_CHANCE = 0.25;
  const SNOW = 5;
  const CUTS = 6;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
  const button = $('.robin');
  const card = $('.card');
  const flurry = $('.flurry');
  const body = $('.breath > g');
  const bodyBase = body.getAttribute('transform');

  function turn([x, y], degrees, [cx, cy]) {
    const angle = degrees * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
  }

  /** Splits a path into its absolute points and the text between them. Relative commands follow the point before them. */
  function readPath(element, cut = false) {
    const d = element.getAttribute('d');
    const text = [''];
    const points = [];
    for (const [, command, numbers] of (cut ? cutCurves(d) : d).matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      text[text.length - 1] += command;
      if (command !== command.toUpperCase() || command === 'Z') {
        text[text.length - 1] += numbers;
        continue;
      }
      const values = numbers.match(/-?[\d.]+/g).map(Number);
      for (let i = 0; i < values.length; i += 2) {
        points.push([values[i], values[i + 1]]);
        text.push(' ');
      }
    }
    return { element, d, text, points };
  }

  /** Cuts each curve into short ones, so shapes that share an edge still share it once they are bent. */
  function cutCurves(d) {
    if (/[a-y]/.test(d)) return d;
    let from;
    return d.replace(/([MLCQZ])([^A-Z]*)/g, (whole, command, numbers) => {
      if (command === 'Z') return whole;
      const values = numbers.match(/-?[\d.]+/g).map(Number);
      const degree = { M: 1, L: 1, Q: 2, C: 3 }[command];
      let out = '';
      for (let i = 0; i < values.length; i += degree * 2) {
        let rest = [from];
        for (let k = 0; k < degree; k++) rest.push([values[i + k * 2], values[i + k * 2 + 1]]);
        from = rest[degree];
        for (let left = degree > 1 ? CUTS : 1; left > 1; left--) {
          const near = [];
          const far = [];
          for (let row = rest; row.length; row = row.slice(1).map(([x, y], j) => [row[j][0] + (x - row[j][0]) / left, row[j][1] + (y - row[j][1]) / left])) {
            near.push(row[0]);
            far.unshift(row[row.length - 1]);
          }
          out += command + near.slice(1).join(' ');
          rest = far;
        }
        out += (command === 'M' && i ? 'L' : command) + rest.slice(1).join(' ');
      }
      return out;
    });
  }

  function writePath({ element, text, points }, move) {
    let d = text[0];
    points.forEach((point, i) => {
      const [x, y] = move(point);
      d += `${x.toFixed(2)} ${y.toFixed(2)}${text[i + 1]}`;
    });
    element.setAttribute('d', d);
  }

  /** Turns part of a drawing about a pivot. The turn fades out smoothly with the weight, so there is no seam. */
  function makeBend(elements, pivot, weight) {
    const large = [];
    const small = [];
    for (const element of elements) {
      const path = readPath(element);
      const strongest = Math.max(...path.points.map(weight));
      if (!strongest) continue;
      const xs = path.points.map(([x]) => x);
      const ys = path.points.map(([, y]) => y);
      const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      // A single small feather can turn whole, which is much cheaper than rewriting its outline.
      if (size < 50 && !element.hasAttribute('transform')) small.push({ element, weight: weight(path.points[0]) });
      else large.push(readPath(element, true));
    }
    return (degrees) => {
      for (const path of large) {
        if (degrees) writePath(path, (point) => turn(point, degrees * weight(point), pivot));
        else path.element.setAttribute('d', path.d);
      }
      for (const item of small) {
        if (degrees) item.element.setAttribute('transform', `rotate(${(degrees * item.weight).toFixed(3)} ${pivot})`);
        else item.element.removeAttribute('transform');
      }
    };
  }

  const headWeight = ([, y]) => smooth((530 - y) / 110);
  const hatWeight = ([x]) => smooth((548 - x) / 50);

  let rig;

  /** The robin's other wing. It only shows behind the back while the wings are spread. */
  function makeFarWing() {
    const far = $('.wing-place').cloneNode(true);
    far.removeAttribute('class');
    const shade = $('#wing path').cloneNode();
    shade.setAttribute('fill', '#1E120C');
    shade.setAttribute('opacity', '.38');
    far.firstElementChild.append(shade);
    far.setAttribute('display', 'none');
    $('.tail-place').after(far);
    return far;
  }

  /** Reading every path takes a moment, so it waits until the first dance. */
  function makeRig() {
    const shank = (left) => $$('.shanks path').map(readPath).filter(({ points }) => (points[0][0] < 640) === left);
    const leg = (side, hip, joint, foot) => ({ hip, joint, foot, paths: shank(side === 'left'), feet: $$(`.foot-${side}`).map((element) => ({ element, base: element.getAttribute('transform') })) });
    return {
      bendNeck: makeBend($$('#robin path, #breast path, .plumage path, .hat-shadow path, .beak > path'), NECK, headWeight),
      bendHat: makeBend($$('#crown path, .crown path'), HAT_FOLD, hatWeight),
      head: $$('.beak-parts, .eye, .hat'),
      pom: $('.pom'),
      wing: $('.wing-place'),
      farWing: makeFarWing(),
      wingShadow: $('.wing-shadow'),
      tail: $('.tail-place'),
      thighs: $('.thighs'),
      legLayers: $$('.foot-left').map(({ parentNode }) => ({ element: parentNode, base: parentNode.getAttribute('transform') })),
      legs: [leg('left', [596, 850], [586, 876], [590, 912]), leg('right', [676, 844], [669, 869], [675, 905])],
    };
  }

  /** The foot stays where it is told, the hip follows the body, and the joint between them folds backwards. */
  function poseLeg({ hip, joint, foot, paths, feet }, { x, y, lean }, lift, fold) {
    const turned = turn(hip, lean, [HIPS[0], HIPS[1] + LEG_OFFSET]);
    const top = [turned[0] + x, turned[1] + y];
    const end = [foot[0], foot[1] - lift];
    const upper = Math.hypot(joint[0] - hip[0], joint[1] - hip[1]);
    const lower = Math.hypot(foot[0] - joint[0], foot[1] - joint[1]);
    const reach = Math.hypot(end[0] - top[0], end[1] - top[1]);
    const span = Math.min(reach, upper + lower);
    const along = (upper ** 2 - lower ** 2 + span ** 2) / (2 * span);
    const out = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
    const [ux, uy] = [(end[0] - top[0]) / reach, (end[1] - top[1]) / reach];
    const knee = [top[0] + ux * along - uy * out, top[1] + uy * along + ux * out];
    const bend = (a, b, c, d) => (Math.atan2(d[1] - c[1], d[0] - c[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI;
    const upperTurn = bend(hip, joint, top, knee);
    const lowerTurn = bend(joint, foot, knee, end);
    for (const path of paths) {
      writePath(path, (point) => {
        const a = turn(point, upperTurn, hip);
        const b = turn(point, lowerTurn, foot);
        const down = smooth((point[1] - joint[1] + 9) / 18);
        return [
          (a[0] + top[0] - hip[0]) * (1 - down) + (b[0] + end[0] - foot[0]) * down,
          (a[1] + top[1] - hip[1]) * (1 - down) + (b[1] + end[1] - foot[1]) * down,
        ];
      });
    }
    for (const { element, base } of feet) {
      element.setAttribute('transform', lift || fold ? `translate(0 ${(-lift).toFixed(2)}) ${base} rotate(${(lift * 0.6 + fold).toFixed(2)})` : base);
    }
  }

  function pose({ x, y, lean, head, tail, hat, lifts, wing = 0, height = 0, spin = 0, tuck = 0, fold = 0 }) {
    const fly = (offset) => (height || spin % 360 ? `translate(0 ${(-height).toFixed(2)}) rotate(${spin.toFixed(2)} ${MIDDLE[0]} ${MIDDLE[1] + offset})` : '');
    for (const { element, base } of rig.legLayers) element.setAttribute('transform', `${base} ${fly(MIDDLE_OFFSET)}`);
    body.setAttribute('transform', `${bodyBase} ${fly(0)} translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${lean.toFixed(3)} ${HIPS})`);
    rig.thighs.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${lean.toFixed(3)} ${HIPS[0]} ${HIPS[1] + LEG_OFFSET})`);
    rig.legs.forEach((leg, i) => poseLeg(leg, { x, y, lean }, lifts[i] + tuck, fold));
    rig.bendNeck(head);
    for (const element of rig.head) element.setAttribute('transform', `rotate(${head.toFixed(3)} ${NECK})`);
    const [sx, sy] = turn(SHOULDER, head * headWeight(SHOULDER), NECK);
    const follow = `translate(${(sx - SHOULDER[0]).toFixed(2)} ${(sy - SHOULDER[1]).toFixed(2)})`;
    rig.wing.setAttribute('transform', `${follow} rotate(${wing.toFixed(2)} ${WING_ROOT})`);
    rig.wingShadow.style.opacity = clamp(1 - wing / 15, 0, 1);
    rig.farWing.setAttribute('display', wing > 1 ? 'inline' : 'none');
    rig.farWing.setAttribute('transform', `${follow} translate(30 0) rotate(${(wing * 1.5).toFixed(2)} ${WING_ROOT})`);
    rig.tail.setAttribute('transform', `rotate(${tail.toFixed(3)} ${TAIL_ROOT})`);
    rig.bendHat(hat);
    rig.pom.setAttribute('transform', `rotate(${hat.toFixed(3)} ${HAT_FOLD})`);
  }

  function rest() {
    body.setAttribute('transform', bodyBase);
    for (const element of [rig.thighs, rig.wing, rig.tail, rig.pom, ...rig.head]) element.removeAttribute('transform');
    rig.farWing.setAttribute('display', 'none');
    rig.wingShadow.style.opacity = '';
    for (const { element, base } of rig.legLayers) element.setAttribute('transform', base);
    rig.bendNeck(0);
    rig.bendHat(0);
    for (const { paths, feet } of rig.legs) {
      for (const { element, d } of paths) element.setAttribute('d', d);
      for (const { element, base } of feet) element.setAttribute('transform', base);
    }
  }

  /** Each tap lands on a beat, with the weight already over the other foot. */
  function movesAt(beat) {
    const ease = smooth(beat / 0.8) * smooth((BEATS - beat) / 1.2);
    const side = Math.cos(Math.PI * (beat - 0.7));
    const pulse = Math.cos(2 * Math.PI * (beat - 0.04));
    const lifts = [0, 0];
    const tap = Math.floor(beat);
    const rise = (beat - tap - 0.4) / 0.6;
    if (tap >= 0 && tap < TAPS && rise > 0) lifts[tap % 2] = TAP_HEIGHT * Math.sin(Math.PI * rise ** 1.3);
    return {
      x: 13 * side * ease,
      y: (6 + 4 * pulse) * ease,
      lean: 2.2 * side * ease,
      head: (3 * side + 3 * pulse) * ease,
      tail: (6 - 8 * pulse) * ease,
      lifts,
    };
  }

  /** Rises over the first span of beats, holds, and has faded out by the end. */
  const swell = (t, rise, end, fall) => smooth(t / rise) * smooth((end - t) / fall);
  const wave = (cycles) => Math.sin(2 * Math.PI * cycles);
  const crouch = (t) => swell(t, 0.75, 1, 0.22);
  const impact = (t) => (t > 0 ? smooth(t / 0.25) * (1 - smooth((t - 0.25) / 1.1)) : 0);

  /** Each ending adds to the last beat of the dance. Times are in beats, so jumps and landings stay on the music. */
  const ENDINGS = {
    backflip: {
      beats: 5,
      cues: [[1, 'snow'], [3, 'snow'], [3.5, 'chirp']],
      moves(t) {
        const p = clamp((t - 1) / 2, 0, 1);
        const turned = p - 0.11 * Math.sin(Math.PI * p); // Turning a little late keeps the tail on screen.
        const air = smooth(p / 0.2) * smooth((1 - p) / 0.25);
        const balance = swell(t - 2.6, 0.4, 2, 0.9);
        return {
          y: 18 * crouch(t) + 20 * impact(t - 3),
          height: 204 * 4 * p * (1 - p),
          spin: -360 * (turned - wave(turned) / (4 * Math.PI)),
          tuck: 24 * air,
          fold: 50 * air,
          head: -5 * air + 4 * impact(t - 3),
          wing: 40 * swell(t, 0.7, 1.3, 0.45) + 8 * air + balance * (22 + 12 * wave(2 * t)),
          tail: 6 * crouch(t) + 9 * impact(t - 3),
        };
      },
    },
    flutter: {
      beats: 3,
      cues: [],
      moves(t) {
        const ease = swell(t, 0.4, 3, 0.8);
        return { y: ease * (3 + 2 * wave(2 * t)), head: -3 * ease, wing: ease * (24 + 15 * wave(2 * t)), tail: 4 * ease };
      },
    },
    hop: {
      beats: 3.4,
      cues: [[1, 'snow'], [2, 'snow']],
      moves(t) {
        const p = clamp((t - 1) / 1, 0, 1);
        const air = Math.sin(Math.PI * p);
        return {
          y: 14 * crouch(t) + 14 * impact(t - 2),
          height: 62 * 4 * p * (1 - p),
          tuck: 9 * air,
          fold: 14 * air,
          head: -3 * air,
          wing: 30 * swell(t - 0.7, 0.4, 1.9, 0.9),
          tail: 7 * impact(t - 2),
        };
      },
    },
    tilt: {
      beats: 3.2,
      cues: [[1, 'chirp']],
      moves(t) {
        const ease = swell(t - 0.2, 0.6, 3, 0.8);
        return { head: -8 * ease, lean: -1.2 * ease, y: 3 * ease };
      },
    },
    wiggle: {
      beats: 3,
      cues: [],
      moves(t) {
        const ease = swell(t, 0.5, 3, 0.8);
        return { x: 4 * ease * wave(2 * t - 0.15), y: 4 * ease, lean: 0.8 * ease * wave(2 * t - 0.15), tail: ease * (4 + 11 * wave(2 * t)) };
      },
    },
  };

  let lastEnding;

  /** The four gentle endings share the rest of the odds and never come twice in a row. */
  function pickEnding() {
    const others = Object.keys(ENDINGS).filter((name) => name !== 'backflip' && name !== lastEnding);
    lastEnding = Math.random() < BACKFLIP_CHANCE ? 'backflip' : others[Math.floor(Math.random() * others.length)];
    return ENDINGS[lastEnding];
  }

  function add(moves, extra) {
    const sum = { ...moves };
    for (const key in extra) sum[key] = (sum[key] ?? 0) + extra[key];
    return sum;
  }

  /** A few flecks hop up from the snow around the foot, then fall past the branch. */
  function kickSnow({ feet }) {
    const matrix = feet[feet.length - 1].element.getScreenCTM();
    const box = card.getBoundingClientRect();
    const unit = Math.hypot(matrix.a, matrix.b);
    for (let i = 0; i < SNOW; i++) {
      const side = i % 2 ? 1 : -1;
      const from = new DOMPoint(side * (8 + Math.random() * 16), 1 + Math.random() * 3).matrixTransform(matrix);
      const size = (4 + Math.random() * 5) * unit;
      const flake = document.createElement('i');
      flake.style.cssText = `left:${from.x - box.left - size / 2}px;top:${from.y - box.top - size / 2}px;width:${size}px;height:${size * 0.85}px`;
      const speed = side * (25 + Math.random() * 45) * unit;
      const hop = (70 + Math.random() * 60) * unit;
      const seconds = 0.9 + Math.random() * 0.4;
      const frames = Array.from({ length: 13 }, (_, step) => {
        const t = (step / 12) * seconds;
        return {
          transform: `translate(${(speed * t).toFixed(2)}px, ${(-hop * t + 190 * unit * t * t).toFixed(2)}px)`,
          opacity: step < 7 ? 1 : (12 - step) / 5,
        };
      });
      flurry.append(flake);
      flake.animate(frames, { duration: seconds * 1000 }).finished.finally(() => flake.remove());
    }
  }

  let dancing = false;

  function dance() {
    if (dancing || calm.matches) return;
    dancing = true;
    rig ||= makeRig();
    const wait = window.carol?.msToNextBeat() ?? 0;
    const beatMs = window.carol?.beatMs ?? DEFAULT_BEAT_MS;
    const start = performance.now() + wait;
    const ending = pickEnding();
    const cues = [...ending.cues];
    const end = Math.max(BEATS, TAPS + ending.beats);
    const tip = { angle: 0, speed: 0 };
    let last = performance.now();
    let landed = 0;
    let flapped = false;

    function step(now) {
      const dt = clamp((now - last) / 1000, 0, 1 / 30);
      last = now;
      const beat = clamp((now - start) / beatMs, 0, end);
      const moves = add(movesAt(beat), beat > TAPS ? ending.moves(beat - TAPS) : {});

      // The tip hangs from a soft spring, so it trails behind the head and keeps swinging after it stops.
      const pull = moves.head * 1.5 - moves.y * 1.6 + (moves.height ?? 0) * 0.08 + (moves.spin ?? 0) * 0.12;
      tip.speed += (-150 * (tip.angle - pull) - 9 * tip.speed) * dt;
      tip.angle += tip.speed * dt;
      const swing = tip.angle - pull;
      const limit = swing < 0 ? 8 : 20;
      const hat = limit * Math.tanh(swing / limit);

      const due = Math.min(TAPS, Math.floor(beat));
      if (due > landed) {
        landed = due;
        kickSnow(rig.legs[(landed - 1) % 2]);
      }
      if (!flapped && beat >= WING_BEAT) {
        flapped = true;
        button.dispatchEvent(new Event('flap'));
      }
      while (cues.length && beat >= TAPS + cues[0][0]) {
        const [, cue] = cues.shift();
        if (cue === 'snow') rig.legs.forEach(kickSnow);
        else button.dispatchEvent(new Event(cue));
      }
      if (beat >= end && Math.abs(hat) < 0.1 && Math.abs(tip.speed) < 1) {
        rest();
        dancing = false;
        return;
      }
      pose({ ...moves, hat });
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  button.addEventListener('dance', dance);
})();
