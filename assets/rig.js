/** The robin's joints, shared by everything that moves its whole body. */
(() => {
  'use strict';

  const NECK = [650, 500];
  const HAT_FOLD = [556, 262];
  const HAT_BASE = [645, 340];
  const TAIL_ROOT = [376, 690];
  const SHOULDER = [505, 478];
  const WING_ROOT = [530, 520];
  const TIP_BEND = [450, 610];
  const HIPS = [636, 834];
  const CHEST_SWELL = 4.5; // Just under 1% of the width of the body.
  const WING_SWELL = 0.3; // How much of that the wing follows.
  const NECK_FILL = 0.94; // For each degree that a sunken head is tipped forwards.
  const LEG_OFFSET = 12; // The legs are drawn 12 units higher up their own layer than the body is.
  const MIDDLE = [630, 640];
  const MIDDLE_OFFSET = 7; // How far apart the leg and body layers sit.
  // The height of the snow along the branch, every 40 units from x = 480.
  const GROUND = [900.2, 900.4, 901.6, 898.2, 896, 890, 885.4, 882.7, 880];
  const FOOT_X = [556, 641];
  const CUTS = 6;

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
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
  function readOutline(element, cut = false) {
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
    const write = (points) => points.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join(' ');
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
          out += command + write(near.slice(1));
          rest = far;
        }
        out += (command === 'M' && i ? 'L' : command) + write(rest.slice(1));
      }
      return out;
    });
  }

  function writeOutline({ element, text, points }, move) {
    let d = text[0];
    points.forEach((point, i) => {
      const [x, y] = move(point, i);
      d += `${x.toFixed(2)} ${y.toFixed(2)}${text[i + 1]}`;
    });
    element.setAttribute('d', d);
  }

  /**
   * Turns part of a drawing about a pivot, and can also push it in other ways. Each push says how far and which way it moves a point for every unit.
   * It all fades out smoothly with the weights, so there is no seam. Only the parts that a change reaches are redrawn.
   */
  function makeBend(elements, pivot, weight, wholeBelow = 50, pushes = []) {
    const large = [];
    const small = [];
    for (const element of elements) {
      const path = readOutline(element);
      const turns = path.points.some(weight);
      const pushed = pushes.map((push) => path.points.some((point) => push(point).some(Boolean)));
      if (!turns && !pushed.includes(true)) continue;
      const xs = path.points.map(([x]) => x);
      const ys = path.points.map(([, y]) => y);
      const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      // A single small feather can turn whole, which is much cheaper than rewriting its outline.
      if (size < wholeBelow && !element.hasAttribute('transform')) small.push({ element, turns, pushed, weight: weight(path.points[0]), from: path.points[0] });
      else large.push({ ...readOutline(element, true), turns, pushed });
    }
    const shift = (point, amounts) => pushes.reduce(([x, y], push, i) => {
      if (!amounts[i]) return [x, y];
      const [dx, dy] = push(point);
      return [x + dx * amounts[i], y + dy * amounts[i]];
    }, [0, 0]);
    let last = 0;
    let lastAmounts = pushes.map(() => 0);
    return (degrees, amounts = pushes.map(() => 0)) => {
      const turned = degrees !== last;
      const differs = amounts.map((amount, i) => amount !== lastAmounts[i]);
      if (!turned && !differs.includes(true)) return;
      last = degrees;
      lastAmounts = amounts;
      const moved = degrees || amounts.some(Boolean);
      // Coming to rest puts every part back, including those that stopped moving earlier.
      const changed = ({ turns, pushed }) => !moved || (turned && turns) || pushed.some((reached, i) => reached && differs[i]);
      for (const path of large.filter(changed)) {
        if (moved) {
          writeOutline(path, (point) => {
            const [x, y] = turn(point, degrees * weight(point), pivot);
            const [dx, dy] = shift(point, amounts);
            return [x + dx, y + dy];
          });
        } else path.element.setAttribute('d', path.d);
      }
      for (const item of small.filter(changed)) {
        const push = amounts.some(Boolean) ? `translate(${shift(item.from, amounts).map((value) => value.toFixed(2)).join(' ')}) ` : '';
        if (moved) item.element.setAttribute('transform', `${push}rotate(${(degrees * item.weight).toFixed(3)} ${pivot})`);
        else item.element.removeAttribute('transform');
      }
    };
  }

  const tipWeight = ([x]) => smooth((470 - x) / 150);

  /** The three long feathers at the tip of the wing, from the lowest to the highest, and which way each one opens. */
  const LONG_FEATHERS = [
    { middle: [370, 717], root: [428, 698], way: -1 },
    { middle: [340, 703], root: [391, 675], way: 0 },
    { middle: [310, 690], root: [353, 657], way: 1 },
  ];

  /** Draws the blunt end of the wing back a little, so it never shows between the long feathers once they open. */
  function tuckEnd([x, y], spread) {
    const [dx, dy] = [x - TIP_BEND[0], y - TIP_BEND[1]];
    const kept = 1 - 0.012 * spread * smooth((Math.hypot(dx, dy) - 115) / 40) * tipWeight([x, y]);
    return [TIP_BEND[0] + dx * kept, TIP_BEND[1] + dy * kept];
  }

  /** Finds the long feather that each point of a path belongs to, if any. One path can hold several feathers. */
  function feathersOf({ text, points }, place) {
    const shapes = [];
    points.forEach((point, i) => {
      if (!i || text[i].includes('M')) shapes.push([]);
      shapes[shapes.length - 1].push(place(point));
    });
    return shapes.flatMap((shape) => {
      const middle = [0, 1].map((axis) => (Math.min(...shape.map((point) => point[axis])) + Math.max(...shape.map((point) => point[axis]))) / 2);
      const feather = LONG_FEATHERS.find((one) => Math.hypot(one.middle[0] - middle[0], one.middle[1] - middle[1]) < 16);
      return shape.map(() => feather);
    });
  }

  /** Lets the outer part of a wing hang and spreads its long feathers, together with the clip path that gives it its outline. */
  function makeTips(wing, clip) {
    const paths = [];
    for (const element of [clip, ...wing.querySelectorAll('path')]) {
      let matrix = new DOMMatrix();
      for (let node = element; node !== wing && node !== clip.parentNode; node = node.parentNode) {
        // Safari writes the combined matrix back to the element, and the flight still needs its original transform, so a copy is measured.
        const own = node.cloneNode().transform.baseVal.consolidate()?.matrix;
        if (own) matrix = DOMMatrix.fromMatrix(own).multiply(matrix);
      }
      const { a, b, c, d, e, f } = matrix;
      const place = ([x, y]) => [a * x + c * y + e, b * x + d * y + f];
      const path = readOutline(element, element === clip || element.parentNode.matches('.wing'));
      if (!path.points.some((point) => tipWeight(place(point)))) continue;
      const size = a * d - b * c;
      const back = ([x, y]) => [(d * (x - e) - c * (y - f)) / size, (a * (y - f) - b * (x - e)) / size];
      const feathers = feathersOf(path, place);
      const move = (droop, spread) => (point, i) => {
        const at = place(point);
        // Each long feather turns whole from its root, so it stays slim.
        const opened = feathers[i] ? turn(at, spread * feathers[i].way, feathers[i].root) : tuckEnd(at, spread);
        return back(turn(opened, -droop * tipWeight(at), TIP_BEND));
      };
      paths.push({ path, move });
    }
    let last = [0, 0];
    return (droop, spread) => {
      if (droop === last[0] && spread === last[1]) return;
      last = [droop, spread];
      for (const { path, move } of paths) {
        if (droop || spread) writeOutline(path, move(droop, spread));
        else path.element.setAttribute('d', path.d);
      }
    };
  }

  const headWeight = ([, y]) => smooth((530 - y) / 110);
  /** The front of the neck fills out as the head tips into it. */
  const neckFill = ([x, y]) => [smooth((x - 680) / 110) * smooth(1 - Math.abs(y - 465) / 90), 0];
  /** The head sinks between the shoulders. */
  const headSink = ([, y]) => [0, smooth((690 - y) / 270)];
  /** A breath swells the chest and the front of the belly outwards. It never reaches the head, the back, the tail or the hips. */
  function chestSwell([x, y]) {
    const amount = smooth((x - 600) / 170) * smooth((y - 440) / 120) * smooth((815 - y) / 110);
    const far = Math.hypot(x - 600, y - 600) || 1;
    return [amount * (x - 600) / far, amount * (y - 600) / far];
  }
  const toeWeight = ([x, y]) => smooth(Math.hypot(x, y) / 34);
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
    // Its tip bends at its own time, so it needs an outline of its own.
    const outline = $('#wing').cloneNode(true);
    outline.id = 'farWing';
    $('#wing').after(outline);
    for (const element of far.querySelectorAll('[clip-path="url(#wing)"]')) element.setAttribute('clip-path', 'url(#farWing)');
    $('.tail-place').after(far);
    return far;
  }

  /** Reading every path takes a moment, so it waits until the first breath or movement needs it. */
  function makeRig() {
    const farWing = makeFarWing();
    const shank = (left) => $$('.shanks path').map(readOutline).filter(({ points }) => (points[0][0] < 640) === left);
    const footPart = (element) => ({
      element,
      base: element.getAttribute('transform'),
      bendToes: makeBend([...element.querySelectorAll('path')], [0, 0], toeWeight, 0),
    });
    const leg = (side, hip, joint, foot) => ({ hip, joint, foot, paths: shank(side === 'left'), feet: $$(`.foot-${side}`).map(footPart) });
    return {
      bendNeck: makeBend($$('#robin path, #breast path, .plumage path, .hat-shadow path'), NECK, headWeight, 50, [neckFill, headSink, chestSwell]),
      bendHat: makeBend($$('#crown path, .crown path'), HAT_FOLD, hatWeight),
      head: $$('.beak-parts, .eye, .eyelids, .hat'),
      pom: $('.pom'),
      wing: $('.wing-place'),
      farWing,
      tips: [makeTips($('.wing-place'), $('#wing path')), makeTips(farWing, $('#farWing path'))],
      wingShadow: $('.wing-shadow'),
      tail: $('.tail-place'),
      tailFeathers: $$('.tail > g').map((element) => ({ element, base: element.getAttribute('transform').match(/^translate\([^)]*\) rotate\([^)]*\)/)[0] })),
      fan: 0,
      curls: [0, 0],
      thighs: $('.thighs'),
      toeShadows: $$('.foot-left ellipse[fill="#33302E"], .foot-right ellipse[fill="#33302E"]'),
      legLayers: $$('.foot-left').map(({ parentNode }) => ({ element: parentNode, base: parentNode.getAttribute('transform') })),
      legs: [leg('left', [596, 850], [586, 876], [590, 912]), leg('right', [676, 844], [669, 869], [675, 905])],
    };
  }

  /** Hides whatever part of the legs is pulled up into the belly, so tucked feet do not show in front of it. */
  function makeTuck() {
    const make = (name, parent) => parent.appendChild(document.createElementNS('http://www.w3.org/2000/svg', name));
    const clip = make('clipPath', $('#robin').parentNode);
    clip.id = 'below-belly';
    const outline = make('path', clip);
    outline.setAttribute('clip-rule', 'evenodd');
    outline.setAttribute('d', `M-3000 -3000H5000V4000H-3000Z${$('#robin path').getAttribute('d')}`);
    const layers = rig.legLayers.map(({ element }) => {
      const layer = make('g', element);
      layer.append(...[...element.children].filter((child) => child !== layer && child.querySelector('.thighs') === null));
      element.prepend(layer);
      return layer;
    });
    return { outline, layers };
  }

  function tuckLegs(tucked, move) {
    if (tucked === false && rig.tuck === undefined) return;
    rig.tuck ??= makeTuck();
    for (const layer of rig.tuck.layers) {
      if (tucked) layer.setAttribute('clip-path', 'url(#below-belly)');
      else layer.removeAttribute('clip-path');
    }
    if (tucked) rig.tuck.outline.setAttribute('transform', `translate(0 ${MIDDLE_OFFSET}) ${move}`);
  }

  /** Opens the tail by turning each feather about its own root, the outer ones most. */
  function fanTail(degrees) {
    if (degrees === rig.fan) return;
    rig.fan = degrees;
    rig.tailFeathers.forEach(({ element, base }, i) => {
      element.setAttribute('transform', degrees ? `${base} rotate(${((i - 2) / 2 * degrees).toFixed(2)})` : base);
    });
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
      writeOutline(path, (point) => {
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

  /** Raised feathers make the robin rounder, from the hips up so the feet stay put. */
  function fluff(puff, offset) {
    if (!puff) return '';
    const scale = `scale(${(1 + 0.055 * puff).toFixed(5)} ${(1 + 0.025 * puff).toFixed(5)})`;
    return ` translate(${HIPS[0]} ${HIPS[1] + offset}) ${scale} translate(${-HIPS[0]} ${-HIPS[1] - offset})`;
  }

  let idleBreath = 0;
  let idleSwell = 0;
  /** A tenth of a unit is too small to see, and steps of that size save redrawing the chest on every frame. */
  const swellOf = (breath) => Math.round(CHEST_SWELL * breath * 10) / 10;

  function drawBreath() {
    const swell = swellOf(idleBreath);
    if (swell === idleSwell) return;
    idleSwell = swell;
    rig ||= makeRig();
    rig.bendNeck(0, [0, 0, swell]);
    for (const element of [rig.wing, rig.wingShadow]) {
      if (swell) element.setAttribute('transform', `translate(${(WING_SWELL * swell).toFixed(2)} 0)`);
      else element.removeAttribute('transform');
    }
  }

  /** Sets the breath of the waking robin, from 0 to 1. While something else moves the body, it is only added to the next pose. */
  function breathe(amount) {
    idleBreath = amount;
    if (!window.robinRig.owner) drawBreath();
  }

  /** Runs something while the robin is drawn at rest, without its breath. */
  function whileStill(run) {
    reset();
    run();
    drawBreath();
  }

  function pose({
    x, y: bob, across = 0, height = 0, spin = 0,
    lean, puff = 0, breath = 0,
    head, sink = 0, hat, askew = 0,
    tail, fan = 0,
    wing = 0, farWing = wing, tips = [[0, 0], [0, 0]],
    lifts, steps = [0, 0], tuck = 0, tucked = false, fold = 0, folds = [fold, fold], curls = [0, 0],
  }) {
    const y = bob + (climb(0, x) + climb(1, x)) / 2;
    const fly = (offset) => {
      if (!across && !height && !(spin % 360)) return '';
      return `translate(${across.toFixed(2)} ${(-height).toFixed(2)}) rotate(${spin.toFixed(2)} ${MIDDLE[0]} ${MIDDLE[1] + offset})`;
    };
    for (const { element, base } of rig.legLayers) element.setAttribute('transform', `${base} ${fly(MIDDLE_OFFSET)}`);
    const settled = `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${lean.toFixed(3)} ${HIPS})${fluff(puff, 0)}`;
    body.setAttribute('transform', `${bodyBase} ${fly(0)} ${settled}`);
    tuckLegs(tucked, settled);
    fanTail(fan);
    const thighTurn = `rotate(${lean.toFixed(3)} ${HIPS[0]} ${HIPS[1] + LEG_OFFSET})`;
    rig.thighs.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) ${thighTurn}${fluff(puff, LEG_OFFSET)}`);
    rig.legs.forEach((leg, i) => poseLeg(leg, { x, y, lean }, steps[i], lifts[i] + tuck - climb(i, steps[i]), folds[i]));
    rig.legs.forEach(({ feet: [back, front] }, i) => {
      if (rig.curls[i] === curls[i]) return;
      rig.curls[i] = curls[i];
      // The back toe closes towards the front ones, like a hand.
      back.bendToes(-curls[i]);
      front.bendToes(curls[i]);
    });
    for (const shadow of rig.toeShadows) shadow.style.opacity = height > 0 ? clamp(1 - height / 20, 0, 1) * 0.26 : '';
    // Without the fill, a head tipped into the chest folds the outline under the beak into a sharp dent.
    const swell = swellOf(breath + idleBreath);
    rig.bendNeck(head, [NECK_FILL * Math.max(0, head) * smooth(sink / 20), sink, swell]);
    const sunk = sink ? `translate(0 ${sink.toFixed(2)}) ` : '';
    for (const element of rig.head) {
      const crooked = askew && element.matches('.hat') ? ` rotate(${askew.toFixed(2)} ${HAT_BASE})` : '';
      element.setAttribute('transform', `${sunk}rotate(${head.toFixed(3)} ${NECK})${crooked}`);
    }
    const [sx, sy] = turn(SHOULDER, head * headWeight(SHOULDER), NECK);
    const follow = `translate(${(sx - SHOULDER[0] + WING_SWELL * swell).toFixed(2)} ${(sy - SHOULDER[1]).toFixed(2)})`;
    for (const element of [rig.wing, rig.wingShadow]) element.setAttribute('transform', `${follow} rotate(${wing.toFixed(2)} ${WING_ROOT})`);
    rig.wingShadow.style.opacity = clamp(1 - wing / 30, 0, 1);
    // The far wing waits behind the body and opens a little later, so its tip never shows beside the near one.
    const out = smooth((farWing - 10) / 24);
    rig.farWing.setAttribute('display', farWing > 10 ? 'inline' : 'none');
    const farPlace = `translate(${(100 - 70 * out).toFixed(1)} ${(10 - 10 * out).toFixed(1)})`;
    rig.farWing.setAttribute('transform', `${follow} ${farPlace} rotate(${(farWing * 1.5 * out).toFixed(2)} ${WING_ROOT})`);
    rig.tips.forEach((bend, i) => bend(...tips[i]));
    rig.tail.setAttribute('transform', `rotate(${tail.toFixed(3)} ${TAIL_ROOT})`);
    rig.bendHat(hat);
    rig.pom.setAttribute('transform', `rotate(${hat.toFixed(3)} ${HAT_FOLD})`);
  }

  function rest() {
    reset();
    drawBreath();
  }

  function reset() {
    idleSwell = 0;
    body.setAttribute('transform', bodyBase);
    for (const element of [rig.thighs, rig.wing, rig.wingShadow, rig.tail, rig.pom, ...rig.head]) element.removeAttribute('transform');
    rig.farWing.setAttribute('display', 'none');
    for (const bend of rig.tips) bend(0, 0);
    tuckLegs(false);
    fanTail(0);
    rig.wingShadow.style.opacity = '';
    for (const shadow of rig.toeShadows) shadow.style.opacity = '';
    rig.curls = [0, 0];
    for (const { element, base } of rig.legLayers) element.setAttribute('transform', base);
    rig.bendNeck(0);
    rig.bendHat(0);
    for (const { paths, feet } of rig.legs) {
      for (const { element, d } of paths) element.setAttribute('d', d);
      for (const { element, base, bendToes } of feet) {
        element.setAttribute('transform', base);
        bendToes(0);
      }
    }
  }

  /** A few flecks hop up from the snow around the foot, then fall past the branch. Sprayed ones fly higher, behind the heel. */
  function kickSnow(foot, count, sprayed = false) {
    const { feet } = rig.legs[foot];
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

  window.robinRig = {
    /** Who is moving the robin at the moment, so only one animation has hold of it. */
    owner: null,
    prepare: () => (rig ||= makeRig()),
    pose,
    rest,
    breathe,
    whileStill,
    kickSnow,
    groundAt,
    FOOT_X,
    clamp,
    smooth,
  };
})();
