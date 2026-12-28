(() => {
  'use strict';

  const DEFAULT_BEAT_MS = 430;
  const FURROW_SECONDS = 1.1;
  const SVG = 'http://www.w3.org/2000/svg';

  const { pose, rest, prepare, kickSnow, groundAt, FOOT_X, clamp, smooth } = window.robinRig;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** Rises over the first span of beats, holds, and has faded out by the end. */
  const swell = (t, rise, end, fall) => smooth(t / rise) * smooth((end - t) / fall);
  const wave = (cycles) => Math.sin(2 * Math.PI * cycles);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const button = document.querySelector('.robin');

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
    prepare().legLayers[1].element.before(group);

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
      bank.setAttribute('d', [
        `M${left} ${groundAt(low - 14) + 5}`,
        `q${wide * 0.35} ${-tall * 0.5} ${wide * 0.6} ${-tall * 0.75}`,
        `q${wide * 0.25} ${-tall * 0.5} ${wide * 0.6} ${-tall * 0.2}`,
        `q${wide * 0.35} 0 ${wide * 0.8} ${tall * 0.95}Z`,
      ].join(''));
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

  function dance() {
    if (window.robinRig.owner || calm.matches) return;
    window.robinRig.owner = 'dance';
    prepare();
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
        if (feet) feet.forEach((foot) => kickSnow(foot, cue === 'spray' ? 4 : 5, cue === 'spray'));
        else button.dispatchEvent(new Event(cue));
      }
      if (beat >= routine.beats && Math.abs(hat) < 0.1 && Math.abs(tip.speed) < 1) {
        tracks?.fill();
        rest();
        window.robinRig.owner = null;
        return;
      }
      pose({ ...moves, hat });
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  button.addEventListener('dance', dance);
})();
