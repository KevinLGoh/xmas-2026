(() => {
  'use strict';

  const DEFAULT_BEAT_MS = 430;
  const NECK = [650, 500];
  const HAT_FOLD = [556, 262];
  const TAIL_ROOT = [376, 690];
  const SHOULDER = [505, 478];
  const WING_ROOT = [530, 520];
  const HIPS = [636, 834];
  const LEG_OFFSET = 12; // The legs are drawn 12 units higher up their own layer than the body is.
  const MIDDLE = [630, 640];
  const MIDDLE_OFFSET = 7; // How far apart the leg and body layers sit.
  // The height of the snow along the branch, every 40 units from x = 480.
  const GROUND = [900.2, 900.4, 901.6, 898.2, 896, 890, 885.4, 882.7, 880];
  const FOOT_X = [556, 641];
  const CUTS = 6;
  const FURROW_SECONDS = 1.1;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
  /** Rises over the first span of beats, holds, and has faded out by the end. */
  const swell = (t, rise, end, fall) => smooth(t / rise) * smooth((end - t) / fall);
  const wave = (cycles) => Math.sin(2 * Math.PI * cycles);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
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
  function poseLeg({ hip, joint, foot, paths, feet }, { x, y, lean }, step, lift, fold) {
    const turned = turn(hip, lean, [HIPS[0], HIPS[1] + LEG_OFFSET]);
    const top = [turned[0] + x, turned[1] + y];
    const end = [foot[0] + step, foot[1] - lift];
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
      element.setAttribute('transform', step || lift || fold ? `translate(${step.toFixed(2)} ${(-lift).toFixed(2)}) ${base} rotate(${fold.toFixed(2)})` : base);
    }
  }

  function groundAt(x) {
    const place = clamp((x - 480) / 40, 0, GROUND.length - 1.001);
    const i = Math.floor(place);
    return GROUND[i] + (GROUND[i + 1] - GROUND[i]) * (place - i);
  }

  /** How much higher or lower the branch is once a foot has moved along it. */
  const climb = (i, along) => groundAt(FOOT_X[i] + along) - groundAt(FOOT_X[i]);

  function pose({ x, y: bob, lean, head, tail, hat, lifts, wing = 0, height = 0, spin = 0, tuck = 0, fold = 0, steps = [0, 0] }) {
    const y = bob + (climb(0, x) + climb(1, x)) / 2;
    const fly = (offset) => (height || spin % 360 ? `translate(0 ${(-height).toFixed(2)}) rotate(${spin.toFixed(2)} ${MIDDLE[0]} ${MIDDLE[1] + offset})` : '');
    for (const { element, base } of rig.legLayers) element.setAttribute('transform', `${base} ${fly(MIDDLE_OFFSET)}`);
    body.setAttribute('transform', `${bodyBase} ${fly(0)} translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${lean.toFixed(3)} ${HIPS})`);
    rig.thighs.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${lean.toFixed(3)} ${HIPS[0]} ${HIPS[1] + LEG_OFFSET})`);
    rig.legs.forEach((leg, i) => poseLeg(leg, { x, y, lean }, steps[i], lifts[i] + tuck - climb(i, steps[i]), fold));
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

  const crouch = (t) => swell(t, 0.75, 1, 0.22);
  const impact = (t) => (t > 0 ? smooth(t / 0.25) * (1 - smooth((t - 0.25) / 1.1)) : 0);

  /*
   * Every routine and ending has a length, cues and a pose for any moment. Times are in beats, so steps stay on the music.
   * In each pose, x moves the body along the branch and steps move the feet. The two must stay close for the legs to reach.
   */

  /** Bobs and taps each foot in turn. Each tap lands on a beat, with the weight already over the other foot. */
  function tapping() {
    const taps = 6;
    return {
      beats: taps,
      cues: [...Array.from({ length: taps }, (_, i) => [i + 1, 'snow', [i % 2]]), [3, 'flap']],
      moves(t) {
        const ease = swell(t, 0.8, taps + 1, 1.2);
        const side = Math.cos(Math.PI * (t - 0.7));
        const pulse = Math.cos(2 * Math.PI * (t - 0.04));
        const lifts = [0, 0];
        const tap = Math.floor(t);
        const rise = (t - tap - 0.4) / 0.6;
        if (tap < taps && rise > 0) lifts[tap % 2] = 15 * Math.sin(Math.PI * rise ** 1.3);
        return {
          x: 13 * side * ease,
          y: (6 + 4 * pulse) * ease,
          lean: 2.2 * side * ease,
          head: (3 * side + 3 * pulse) * ease,
          tail: (6 - 8 * pulse) * ease,
          lifts,
        };
      },
    };
  }

  /** Steps along the branch and back, one foot at a time, with the other foot closing up behind it. */
  function shuffle() {
    const walk = [[1, 32], [0, 32], [0, 0], [1, 0], [0, -30], [1, -30], [1, 0], [0, 0]];
    return {
      beats: walk.length,
      cues: walk.map(([foot], i) => [i + 1, 'snow', [foot]]),
      moves(t) {
        const steps = [0, 0];
        const lifts = [0, 0];
        walk.forEach(([foot, place], i) => {
          const p = clamp((t - i - 0.35) / 0.65, 0, 1);
          steps[foot] += (place - steps[foot]) * smooth(p);
          if (p < 1) lifts[foot] += 12 * Math.sin(Math.PI * p);
        });
        const ease = swell(t, 0.8, walk.length + 1, 1.2);
        const pulse = Math.cos(2 * Math.PI * (t - 0.04));
        const x = (steps[0] + steps[1]) / 2;
        return {
          x,
          y: (7 + 4 * pulse) * ease,
          lean: 2.5 * wave((t - 0.5) / 4) * ease,
          head: (3.5 * wave((t - 0.5) / 4) + 2.5 * pulse) * ease,
          tail: (4 - 7 * pulse) * ease,
          wing: 5 * (1 + pulse) * ease,
          steps,
          lifts,
        };
      },
    };
  }

  /** Hops forward, glides backwards past the starting place while the feet pretend to walk on, then hops home. */
  function moonwalk() {
    const hops = [[0, 0, 50, 30], [1, 50, 100, 30], [8, -20, 0, 20]];
    const from = 3;
    const slides = 5;
    const stride = 24;
    const home = 9;
    const flick = Math.random() < 0.5;
    const slideCues = Array.from({ length: slides }, (_, i) => [0.2, 0.4, 0.6, 0.8].map((part) => [from + i + part, 'spray', [i % 2]])).flat();
    return {
      beats: 11,
      cues: [[1, 'snow', [0, 1]], [2, 'snow', [0, 1]], ...slideCues, [home, 'snow', [0, 1]], ...(flick ? [] : [[home + 0.4, 'chirp']])],
      moves(t) {
        let x = 0;
        let height = 0;
        let bend = 0;
        for (const [start, before, after, high] of hops) {
          const p = clamp((t - start - 0.45) / 0.55, 0, 1);
          if (t >= start) x = before + (after - before) * p;
          height += high * 4 * p * (1 - p);
          bend += 9 * swell(t - start, 0.4, 0.5, 0.15) + 9 * impact(t - start - 1);
        }
        const glide = clamp(t - from, 0, slides);
        if (glide > 0 && t < hops[2][0]) x = 100 - stride * glide;
        const ease = swell(t - from, 0.5, slides, 0.5);
        const beat = Math.floor(glide);
        const part = glide - beat;
        const steps = [x, x];
        const lifts = [0, 0];
        // One foot slides back flat while the other stays put with its heel up, then they swap.
        steps[beat % 2] += stride * (0.5 - smooth(part)) * ease;
        steps[1 - (beat % 2)] += stride * (part - 0.5) * ease;
        lifts[1 - (beat % 2)] = 8 * Math.sin(Math.PI * part) * ease;
        const nod = wave(t - from);
        const flicks = flick ? swell(t - home, 0.2, 2, 0.7) * (5 + 12 * wave(2 * (t - home))) : 0;
        return {
          x,
          y: bend + (8 + 2 * nod) * ease,
          height,
          lean: 3 * ease,
          head: 4.5 * nod * ease,
          tail: (5 - 4 * nod) * ease + flicks,
          slider: glide > 0 && glide < slides ? beat % 2 : null,
          wing: (7 + 4 * nod) * ease + 16 * Math.min(1, height / 20),
          steps,
          lifts,
        };
      },
    };
  }

  /** Beats both wings in time while bouncing. */
  function wingDance() {
    const beats = 6;
    return {
      beats,
      cues: [[2, 'snow', [0]], [4, 'snow', [1]]],
      moves(t) {
        const ease = swell(t, 0.7, beats + 0.6, 0.9);
        const side = Math.cos(Math.PI * (t - 0.7) / 2);
        const pulse = Math.cos(2 * Math.PI * (t - 0.04));
        const lifts = [2, 4].map((land) => 13 * Math.sin(Math.PI * clamp((t - land + 0.6) / 0.6, 0, 1)));
        return {
          x: 8 * side * ease,
          y: (6 + 5 * pulse) * ease,
          lean: 1.8 * side * ease,
          head: (2 * side - 2.5 * pulse) * ease,
          tail: (5 + 6 * pulse) * ease,
          wing: (22 + 17 * pulse) * ease,
          lifts,
        };
      },
    };
  }

  const ENDINGS = {
    backflip: {
      beats: 5,
      cues: [[1, 'snow', [0, 1]], [3, 'snow', [0, 1]], [3.5, 'chirp']],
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
      cues: [[1, 'snow', [0, 1]], [2, 'snow', [0, 1]]],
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

  /** Starts an ending on the routine's last beat, or on the one given, while the routine itself fades out. */
  function finish(routine, ending, start = routine.beats) {
    return {
      beats: start + ending.beats,
      cues: [...routine.cues, ...ending.cues.map(([at, ...rest]) => [start + at, ...rest])],
      moves: (t) => (t > start ? add(routine.moves(t), ending.moves(t - start)) : routine.moves(t)),
    };
  }

  let lastEnding;

  function gentleEnding(...names) {
    lastEnding = any(names.filter((name) => name !== lastEnding));
    return ENDINGS[lastEnding];
  }

  /**
   * The share is how often a routine should come up. No routine may follow itself, which would leave the common ones short,
   * so the draw uses weights w where w * (1 - w) is in proportion to the shares.
   */
  const ROUTINES = [
    { name: 'tapping', share: 0.35, weight: 0.4476, make: () => finish(tapping(), gentleEnding('hop', 'tilt', 'wiggle')) },
    { name: 'shuffle', share: 0.25, weight: 0.2291, make: () => finish(shuffle(), gentleEnding('tilt', 'wiggle'), 7) },
    { name: 'moonwalk', share: 0.2, weight: 0.1703, make: moonwalk },
    { name: 'wings', share: 0.1, weight: 0.0765, make: () => finish(wingDance(), ENDINGS.flutter) },
    { name: 'backflip', share: 0.1, weight: 0.0765, make: () => finish(tapping(), ENDINGS.backflip) },
  ];

  let lastRoutine;

  function pickRoutine() {
    const odds = lastRoutine ? 'weight' : 'share';
    const choices = ROUTINES.filter((routine) => routine !== lastRoutine);
    let draw = Math.random() * choices.reduce((sum, routine) => sum + routine[odds], 0);
    lastRoutine = choices.find((routine) => (draw -= routine[odds]) < 0) ?? choices[0];
    return lastRoutine;
  }

  function add(moves, extra) {
    const sum = { ...moves };
    for (const key in extra) sum[key] = (sum[key] ?? 0) + extra[key];
    return sum;
  }

  const SVG = 'http://www.w3.org/2000/svg';

  /** The furrows that sliding feet leave in the snow, and the little bank pushed up behind them. They fill in again after the dance. */
  function makeTracks() {
    const make = (parent, tag, attributes) => {
      const element = document.createElementNS(SVG, tag);
      for (const name in attributes) element.setAttribute(name, attributes[name]);
      parent.append(element);
      return element;
    };
    const group = document.createElementNS(SVG, 'g');
    const feet = FOOT_X.map((_, foot) => ({ foot, reached: null, low: 0, high: 0, age: 0, lines: [] }));
    // Solid colours, widest first, so the furrows don't darken where they cross.
    for (const [width, colour, drop] of [[11, '#E3E5E1', 10], [7, '#CFD5D4', 9], [3, '#B9C3C5', 7.5]]) {
      for (const { foot, lines } of feet) {
        const id = `furrow-${foot}-${width}`;
        const fade = make(group, 'linearGradient', { id, gradientUnits: 'userSpaceOnUse', y1: 0, y2: 0 });
        const stops = [0, 1, 1, 0].map((opacity) => make(fade, 'stop', { 'stop-color': colour, 'stop-opacity': opacity }));
        lines.push({ drop, fade, stops, path: make(group, 'path', { fill: 'none', stroke: `url(#${id})`, 'stroke-width': width, 'stroke-linecap': 'round' }) });
      }
    }
    const bank = make(group, 'path', { fill: '#F7F5EE' });
    const depth = (x) => groundAt(x) + 0.9 * Math.sin(x * 0.11) + 0.5 * Math.sin(x * 0.23);
    rig.legLayers[1].element.before(group);

    function draw({ low, high, age, lines }) {
      const length = high - low;
      if (length < 0.5) return;
      // The points between the two ends stay put, so the line grows without wobbling.
      const xs = [low];
      for (let x = Math.ceil((low + 1) / 10) * 10; x < high - 1; x += 10) xs.push(x);
      xs.push(high);
      const soft = Math.min(0.5, 45 / length);
      const strength = smooth(age / FURROW_SECONDS) * smooth(length / 20);
      for (const { drop, fade, stops, path } of lines) {
        fade.setAttribute('x1', low - 2);
        fade.setAttribute('x2', high + 2);
        [0, soft, 1 - soft, 1].forEach((offset, i) => stops[i].setAttribute('offset', offset));
        stops[1].setAttribute('stop-opacity', strength);
        stops[2].setAttribute('stop-opacity', strength);
        const points = xs.map((x) => [x, depth(x) + drop]);
        let d = `M${points[0]}`;
        for (let i = 1; i < points.length - 1; i++) d += `Q${points[i]} ${(points[i][0] + points[i + 1][0]) / 2} ${(points[i][1] + points[i + 1][1]) / 2}`;
        path.setAttribute('d', `${d}L${points[points.length - 1]}`);
      }
    }

    function pile({ low, high }) {
      const size = smooth((high - low) / 80);
      const [wide, tall] = [32 * size, 11 * size];
      const left = low - 14 - wide;
      bank.setAttribute('d', `M${left} ${groundAt(low - 14) + 5}q${wide * 0.35} ${-tall * 0.5} ${wide * 0.6} ${-tall * 0.75}q${wide * 0.25} ${-tall * 0.5} ${wide * 0.6} ${-tall * 0.2}q${wide * 0.35} 0 ${wide * 0.8} ${tall * 0.95}Z`);
    }

    return {
      /** Marks how far back a foot has slid. */
      slide(foot, x) {
        const track = feet[foot];
        if (track.reached === null) track.low = track.high = track.reached = x;
        track.reached = Math.min(track.reached, x);
      },
      /** Lets each furrow fade in and follow its foot with a slight delay, so nothing pops into view. */
      update(dt) {
        for (const track of feet) {
          if (track.reached === null) continue;
          track.age += dt;
          track.low += (track.reached - track.low) * (1 - Math.exp(-dt * 7));
          draw(track);
          if (track.foot === 0) pile(track);
        }
      },
      fill: () => group.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1600, easing: 'ease-in-out' }).finished.finally(() => group.remove()),
    };
  }

  /** A few flecks hop up from the snow around the foot, then fall past the branch. Sprayed ones fly higher, behind the heel. */
  function kickSnow({ feet }, count, sprayed = false) {
    const matrix = feet[feet.length - 1].element.getScreenCTM();
    const box = card.getBoundingClientRect();
    const unit = Math.hypot(matrix.a, matrix.b);
    for (let i = 0; i < count; i++) {
      const side = i % 2 && !sprayed ? 1 : -1;
      const from = new DOMPoint(side * (sprayed ? 14 + Math.random() * 14 : 8 + Math.random() * 16), 1 + Math.random() * 3).matrixTransform(matrix);
      const size = (sprayed ? 6 + Math.random() * 6 : 4 + Math.random() * 5) * unit;
      const flake = document.createElement('i');
      flake.style.cssText = `left:${from.x - box.left - size / 2}px;top:${from.y - box.top - size / 2}px;width:${size}px;height:${size * 0.85}px`;
      const speed = side * (sprayed ? 40 + Math.random() * 90 : 25 + Math.random() * 45) * unit;
      const hop = (sprayed ? 110 + Math.random() * 90 : 70 + Math.random() * 60) * unit;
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
    const routine = pickRoutine().make();
    const cues = routine.cues.sort((a, b) => a[0] - b[0]);
    let tracks;
    const tip = { angle: 0, speed: 0 };
    let last = performance.now();

    function step(now) {
      const dt = clamp((now - last) / 1000, 0, 1 / 30);
      last = now;
      const beat = clamp((now - start) / beatMs, 0, routine.beats);
      const moves = routine.moves(beat);
      if (moves.slider != null) {
        tracks ||= makeTracks();
        tracks.slide(moves.slider, FOOT_X[moves.slider] + moves.steps[moves.slider]);
      }
      tracks?.update(dt);

      // The tip hangs from a soft spring, so it trails behind the head and keeps swinging after it stops.
      const pull = moves.head * 1.5 - moves.y * 1.6 + (moves.height ?? 0) * 0.08 + (moves.spin ?? 0) * 0.12;
      tip.speed += (-150 * (tip.angle - pull) - 9 * tip.speed) * dt;
      tip.angle += tip.speed * dt;
      const swing = tip.angle - pull;
      const limit = swing < 0 ? 8 : 20;
      const hat = limit * Math.tanh(swing / limit);

      while (cues.length && beat >= cues[0][0]) {
        const [, cue, feet] = cues.shift();
        if (feet) feet.forEach((foot) => kickSnow(rig.legs[foot], cue === 'spray' ? 4 : 5, cue === 'spray'));
        else button.dispatchEvent(new Event(cue));
      }
      if (beat >= routine.beats && Math.abs(hat) < 0.1 && Math.abs(tip.speed) < 1) {
        tracks?.fill();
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
