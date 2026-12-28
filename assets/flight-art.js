/** The robin on the wing. Every view is built from the artwork of the perched robin, bent into a flying pose. */
(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const { clamp, smooth } = window.robinRig;
  const { readPath, writePath } = window.robinPaths;
  const HAZE = [31, 66, 66];
  const SILHOUETTE = [15, 38, 38]; // Darker still, for crossing the moon.
  const MIDDLE = [550, 540]; // The middle of the body in the perched drawing. Everything below is measured from here.
  const REST = 42; // How steeply the perched robin holds its back.
  const NECK = [650, 500];
  const SHOULDER = [52, 26];
  // The perched robin's folded wing is a drop shape. These are its top corner, the way it points and how long it is.
  const FOLDED = { corner: [-45, -62], along: [-0.714, 0.7], length: 338 };
  const HIPS = [636, 834];
  const HEAD_SIZE = 1.18; // Makes the round heads of the rear and front views as big as the perched one.
  const HAT_FOLD = [556, 262];
  const HAT_BASE = [645, 340];
  const GIRTH = 0.92; // How wide the body is compared with its length. The robin is nearly as round as a ball.
  const LOOK = 0.62; // How much of the body's tilt the head follows.
  // The edge of the perched back, from under the hat to the tail.
  const BACK = [[[524, 352], [495, 384], [475, 425], [460, 470]], [[460, 470], [430, 550], [372, 612], [312, 672]]];
  const BACK_CURVE = 15; // How far the back of the flying robin arches above a straight line.
  const BACK_END = 13; // How high the back still is where it meets the tail.
  const WING_SIZE = 1.62;
  const SWEEP = [0.1, 0.18]; // How far the inner and outer wing slant back.
  const WRIST_BEND = 0.28; // How far a level wing bends back, most of it at the wrist.
  const FORWARDS = 0.12; // A lowered wing reaches forwards instead.
  const RAISED = 0.34; // A raised wing slants back further, which keeps it clear of the face.
  const FAR_HOME = 0.45; // Below this size the robin flies behind all of the falling snow.
  const FINE = 0.24; // Below this size the smallest shadows cannot be seen, so they are left out.

  const mix = (a, b, t) => a + (b - a) * t;
  const radians = (degrees) => degrees * Math.PI / 180;
  const cosine = (degrees) => Math.cos(radians(degrees));
  const sine = (degrees) => Math.sin(radians(degrees));

  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const $ = (selector, from = document) => from.querySelector(selector);
  const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];

  function add(parent, markup = '', before = null) {
    const group = document.createElementNS(SVG, 'g');
    group.innerHTML = markup;
    parent.insertBefore(group, before);
    return group;
  }

  const BACK_POINTS = BACK.flatMap(([a, b, c, d], part) => Array.from({ length: 16 }, (_, i) => {
    const t = (i + part) / 16;
    return [0, 1].map((k) => a[k] * (1 - t) ** 3 + 3 * b[k] * t * (1 - t) ** 2 + 3 * c[k] * t * t * (1 - t) + d[k] * t ** 3);
  }));

  /** Tips the whole perched robin forwards without changing its size or shape. The head turns a little less, so it keeps looking ahead. */
  function posture({ pitch, nod }) {
    const lean = REST - pitch;
    const turn = ([ox, oy], [px, py], angle) => {
      const [c, s] = [cosine(angle), sine(angle)];
      return ([x, y]) => [px + (x - ox) * c - (y - oy) * s, py + (x - ox) * s + (y - oy) * c];
    };
    const tip = turn(MIDDLE, MIDDLE, lean);
    const leant = smooth(lean / 10);
    // The folded wings hide a square corner under the perched tail. In flight it narrows into the tail instead.
    const body = ([x, y]) => {
      const [dx, dy] = [x - MIDDLE[0], y - MIDDLE[1]];
      const [f, u] = [dx * cosine(REST) - dy * sine(REST), -dx * sine(REST) - dy * cosine(REST)];
      const fall = Math.min(0, u - 4) * 0.62 * smooth((-185 - f) / 80) * leant;
      return tip([x + fall * sine(REST), y + fall * cosine(REST)]);
    };
    const neck = body(NECK);
    const facing = lean * LOOK + nod;
    const head = turn(NECK, neck, facing);
    const bent = (point) => {
      const weight = smooth((600 - point[1]) / 180);
      const [a, b] = [body(point), head(point)];
      return [mix(a[0], b[0], weight), mix(a[1], b[1], weight)];
    };
    /** How far a point lies ahead of the middle and above it, measured along the tilted body. */
    const along = ([x, y]) => {
      const [dx, dy] = [x - MIDDLE[0], y - MIDDLE[1]];
      return [dx * cosine(pitch) - dy * sine(pitch), -dx * sine(pitch) - dy * cosine(pitch)];
    };
    // The head turns less than the body, which leaves a dip at the nape and a hump behind it. One arch from the hat to the tail replaces both.
    const edge = BACK_POINTS.map((point) => along(bent(point)));
    const [[front, high], [rear]] = [edge[0], edge[edge.length - 1]];
    const heights = edge.map(([f, u]) => {
      const t = (f - rear) / (front - rear);
      return [f, mix(1, (mix(BACK_END, high, t) + BACK_CURVE * 4 * t * (1 - t)) / u, leant)];
    });
    const stretch = (f) => {
      const i = heights.findIndex(([at]) => at <= f);
      if (i === 0) return 1;
      if (i < 0) return heights[heights.length - 1][1];
      const [[a, from], [b, to]] = [heights[i - 1], heights[i]];
      return mix(from, to, (f - a) / (b - a));
    };
    // Only the upper half stretches, so the belly keeps its shape.
    const whole = (point) => {
      const [x, y] = bent(point);
      const [f, u] = along([x, y]);
      const lift = Math.max(0, u) * (stretch(f) - 1);
      return [x - lift * sine(pitch), y - lift * cosine(pitch)];
    };
    const neckPlace = neck.map((value) => value.toFixed(2)).join(' ');
    const headTransform = `translate(${neckPlace}) rotate(${facing.toFixed(2)}) translate(${-NECK[0]} ${-NECK[1]})`;
    return { body, head, whole, headTransform };
  }

  /** The straight-line version of a bend around one point, for shapes that are not paths. */
  function nearby(move, [x, y]) {
    const [ox, oy] = move([x, y]);
    const [ax, ay] = move([x + 1, y]);
    const [bx, by] = move([x, y + 1]);
    const [a, b, c, d] = [ax - ox, ay - oy, bx - ox, by - oy];
    return `matrix(${[a, b, c, d, ox - a * x - c * y, oy - b * x - d * y].map((value) => value.toFixed(4)).join(' ')})`;
  }

  /** Copies part of the perched robin, pointing it at copies of the clip paths that can bend with it. */
  function copy(source, own = {}) {
    const clone = source.cloneNode(true);
    for (const element of [clone, ...$$('*', clone)]) {
      element.removeAttribute('class');
      element.removeAttribute('style');
      element.removeAttribute('id');
      for (const name of ['fill', 'clip-path']) {
        const id = /^url\(#(\w+)\)$/.exec(element.getAttribute(name) ?? '')?.[1];
        if (own[id]) element.setAttribute(name, `url(#${own[id]})`);
      }
    }
    return clone;
  }

  const TRIM = 'M536 347Q646 365 748 328';
  const BEAK = 'M766 380C806 384 833 397 849 419C835 425 812 428 780 428Z';

  function makeHat(id) {
    const group = add(document.createElementNS(SVG, 'g'));
    const clip = copy($('#crown'));
    clip.id = id;
    const crown = copy($('.crown'), { crown: id });
    const pom = copy($('.pom'));
    group.append(clip, ...[...$('.hat').children].map((child) => (child.matches('.crown') ? crown : child.matches('.pom') ? pom : copy(child))));
    const veil = add(group, `<path d="${$('#crown path').getAttribute('d')}"/><path d="${TRIM}" fill="none" stroke-width="50" stroke-linecap="round"/><circle cx="480" cy="326" r="34"/>`);
    const loose = [...$$('path', clip), ...$$('path', crown), veil.children[0]].map(readPath);
    return { group, veil, pom, loose, swing: 0 };
  }

  /** Only the folded-over part of the hat is loose. */
  function swingHat(hat, swing) {
    if (Math.abs(swing - hat.swing) < 0.3) return;
    hat.swing = swing;
    const turn = ([x, y]) => {
      const angle = swing * smooth((548 - x) / 50);
      const [dx, dy, c, s] = [x - HAT_FOLD[0], y - HAT_FOLD[1], cosine(angle), sine(angle)];
      return [HAT_FOLD[0] + dx * c - dy * s, HAT_FOLD[1] + dx * s + dy * c];
    };
    for (const path of hat.loose) writePath(path, turn);
    for (const element of [hat.pom, hat.veil.children[2]]) element.setAttribute('transform', `rotate(${swing.toFixed(2)} ${HAT_FOLD})`);
  }

  function makeSide(defs) {
    const own = Object.fromEntries(['robin', 'breast', 'belly', 'bellyWide', 'bellyShade'].map((id) => [id, `fly-${id}`]));
    const group = document.createElementNS(SVG, 'g');
    const inner = add(group);
    for (const [id, name] of Object.entries(own)) {
      const clone = copy($(`#${id}`));
      clone.id = name;
      defs.append(clone);
    }
    const bodyParts = ['.plumage', '#shade', '.hat-shadow'].map((selector) => copy($(selector), own));
    const beak = copy($('.beak-parts'));
    const eye = copy($('.eye'));
    const hat = makeHat('fly-crown');
    inner.append(beak, bodyParts[0], bodyParts[1], eye);
    const veil = add(inner, `<path d="${$('#robin path').getAttribute('d')}"/><path d="${BEAK}"/>`);
    inner.append(bodyParts[2], hat.group);
    for (const rect of bodyParts.flatMap((part) => $$('rect', part))) {
      for (const [name, value] of Object.entries({ x: 0, y: 0, width: 1200, height: 1200 })) rect.setAttribute(name, value);
    }
    const outlines = ['robin', 'breast', 'belly', 'bellyWide'].map((id) => $('path', $(`#fly-${id}`, defs)));
    const paths = [...bodyParts.flatMap((part) => $$('path', part)), veil.children[0], ...outlines].map(readPath);
    const lights = $$('ellipse', bodyParts[1]).map((element) => ({
      element,
      base: element.getAttribute('transform') ?? '',
      at: [Number(element.getAttribute('cx')), Number(element.getAttribute('cy'))],
    }));
    const backLines = $$('.plumage path[stroke-width="4"]').filter((path) => !path.hasAttribute('opacity')).slice(0, 2);
    const back = add(bodyParts[0], patch([0, 0, 260, 92], BROWN, BROWN, backLines, [560, 560], 150));
    inner.setAttribute('transform', `translate(${-MIDDLE[0]} ${-MIDDLE[1]})`);
    return { group, inner, back, hat, veil, paths, lights, shade: $('#fly-bellyShade', defs), rigid: [beak, eye, hat.group, veil.children[1]], shape: {} };
  }

  function bendSide(side, shape, scale) {
    const was = side.shape;
    const change = Math.abs(shape.pitch - was.pitch) * 4 + Math.abs(shape.nod - was.nod) * 4 + Math.abs(shape.askew - was.askew) * 4;
    if (change * scale < 0.8) return;
    side.shape = shape;
    const { whole, body, headTransform } = posture(shape);
    for (const path of side.paths) writePath(path, whole);
    for (const { element, base, at } of side.lights) element.setAttribute('transform', `${nearby(whole, at)} ${base}`);
    side.shade.setAttribute('gradientTransform', nearby(body, [668, 640]));
    for (const element of side.rigid) {
      const crooked = element === side.hat.group && shape.askew ? ` rotate(${shape.askew} ${HAT_BASE})` : '';
      element.setAttribute('transform', headTransform + crooked);
    }
  }

  /** Loose feathers that stick out from behind the outline, as a direction from the middle of the body, a slant away from it, a length and a colour. */
  const TUFTS = [
    [-141, -58, 26, '#6F513B'], [-146, -40, 34, '#7A5A42'], [-150, -62, 24, '#6F513B'], [-163, -52, 30, '#7A5A42'], [-167, -36, 25, '#6F513B'],
    [-27, 62, 22, '#A83430'], [-14, 44, 31, '#B03A34'], [-10, 66, 24, '#A83430'],
    [7, 60, 28, '#B03A34'], [12, 40, 20, '#A83430'], [27, 56, 30, '#A83430'], [31, 38, 22, '#B03A34'],
    [52, 62, 24, '#EFE7D8'], [57, 46, 18, '#E4D9C6'],
  ];

  function makeTufts() {
    const outline = $('#robin path');
    const middle = [640, 600];
    const points = Array.from({ length: 240 }, (_, i) => outline.getPointAtLength(outline.getTotalLength() * i / 240));
    const angleOf = ({ x, y }) => Math.atan2(y - middle[1], x - middle[0]) * 180 / Math.PI;
    return TUFTS.map(([angle, slant, long, colour]) => {
      const off = (point) => Math.abs((angleOf(point) - angle + 540) % 360 - 180);
      const { x, y } = points.reduce((best, point) => (off(point) < off(best) ? point : best));
      const d = `M-5 9C-7 ${-long * 0.4} -4 ${-long * 0.8} 3 ${-long}C4 ${-long * 0.6} 6 ${-long * 0.2} 5 9Z`;
      return {
        at: [x, y],
        base: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle + 90 + slant})`,
        markup: `<path d="${d}" fill="${colour}" transform="scale(${Math.sign(slant)} 1)"/>`,
      };
    });
  }

  const ROUND = 'M0 -166C64 -166 108 -150 118 -112C126 -66 152 -26 152 34C152 118 88 166 0 166C-88 166 -152 118 -152 34C-152 -26 -126 -66 -118 -112C-108 -150 -64 -166 0 -166Z';
  const HEAD = 'M0 -118C66 -118 124 -62 124 4C124 72 70 120 0 120C-70 120 -124 72 -124 4C-124 -62 -66 -118 0 -118Z';

  const shade = (from, to, t) => `rgb(${from.map((value, i) => Math.round(mix(value, to[i], t)))})`;
  const RED = [180, 48, 44];
  const BROWN = [122, 90, 65];
  const CREAM = [243, 233, 216];

  /** Small feathers in between colours, laid over the edge of a patch like the ones on the perched robin. */
  function fringe([cx, cy, rx, ry], inside, outside, count) {
    let markup = '';
    for (let i = 0; i < count; i++) {
      const angle = (i + random()) / count * 2 * Math.PI;
      const out = (random() - 0.5) * 0.3;
      const [x, y] = [cx + Math.cos(angle) * rx * (1 + out), cy + Math.sin(angle) * ry * (1 + out)];
      const turn = ((random() - 0.5) * 50).toFixed(0);
      const size = (0.8 + random() * 0.7).toFixed(2);
      const fill = shade(inside, outside, clamp(0.5 + out * 2.6 + (random() - 0.5) * 0.7, 0, 1));
      const opacity = (0.45 + random() * 0.3).toFixed(2);
      const transform = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn}) scale(${size})`;
      markup += `<path d="M0 -14C6 -8 8 8 0 16C-8 8 -6 -8 0 -14Z" transform="${transform}" fill="${fill}" opacity="${opacity}"/>`;
    }
    return markup;
  }

  /** The strokes of the perched robin's feathers, moved so the part around one point lands in the middle. */
  function strokes(paths, [x, y], size = 1) {
    return `<g transform="scale(${size}) translate(${-x} ${-y})">${paths.map((path) => copy(path).outerHTML).join('')}</g>`;
  }

  let patches = 0;

  /** A soft-edged patch of coloured plumage, whose strokes stay inside it. */
  function patch(area, colour, outside, lines, from, tufts) {
    const [cx, cy, rx, ry] = area;
    const id = `fly-patch-${patches++}`;
    const oval = (grow, rest) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx + grow}" ry="${ry + grow}" ${rest}/>`;
    const fill = `fill="${shade(colour, colour, 0)}"`;
    return [
      `<clipPath id="${id}">${oval(4, '')}</clipPath>`,
      ...[12, 8, 4].map((grow) => oval(grow, `${fill} opacity=".22"`)),
      oval(0, fill),
      `<g clip-path="url(#${id})">${strokes(lines, from)}</g>`,
      fringe(area, colour, outside, tufts),
    ].join('');
  }

  function makeEnd(front) {
    const lines = $$('.plumage path[stroke-width="4"]').filter((path) => !path.hasAttribute('opacity'));
    const [brown, cream, red] = [lines.slice(0, 2), lines.slice(2, 4), lines.slice(4, 6)];
    const belly = [0, 104, 126, 92];
    const breast = [0, -34, 122, 122];
    const cheek = () => `<g class="cheek">${patch([0, -20, 104, 100], RED, BROWN, red, [760, 500], 130)}</g>`;
    const bodyArt = `<rect x="-300" y="-300" width="600" height="600" fill="#7A5A41"/>${strokes(brown, [560, 560])}`
      + (front ? `${patch(belly, CREAM, BROWN, cream, [660, 690], 140)}${patch(breast, RED, [214, 170, 148], red, [760, 500], 150)}` : cheek());
    const face = [0, 34, 104, 104];
    const headArt = [
      '<rect x="-300" y="-300" width="600" height="600" fill="#7A5A41"/>',
      strokes(brown, [560, 420]),
      front ? patch(face, RED, BROWN, red, [760, 420], 120) : cheek(),
    ].join('');
    const group = add(document.createElementNS(SVG, 'g'), `
      <g class="end-body"><g clip-path="url(#fly-round)">${bodyArt}<path d="${ROUND}" fill="url(#fly-edge)"/></g></g>
      <g class="end-head"><g clip-path="url(#fly-head)">${headArt}<path d="${HEAD}" fill="url(#fly-edge)"/></g>
        ${front ? '<g class="eyes"></g><g class="front-beak"><path d="M-21 25Q0 12 21 25Q12 48 0 57Q-12 48 -21 25Z" fill="#3B2E26"/><path d="M-21 25Q0 12 21 25Q8 34 0 46Q-8 34 -21 25Z" fill="#2B211B"/><path d="M-19 28Q0 38 19 28Q0 34 -19 28Z" fill="#0C0706"/></g>' : ''}
        <g class="hat-place"></g></g>`);
    const veils = ['.end-body', '.end-head'].map((name, i) => {
      const veil = add($(name, group), `<path d="${i ? HEAD : ROUND}"/>`);
      return veil;
    });
    const hat = makeHat(front ? 'fly-crown-front' : 'fly-crown-rear');
    const place = $('.hat-place', group);
    place.append(hat.group);
    group.querySelector('.end-head').append(place);
    if (front) for (const side of [-1, 1]) {
      const eye = add($('.eyes', group));
      eye.append(copy($('.eye')));
      eye.firstElementChild.setAttribute('transform', `scale(${side * 0.86} .86) translate(-716 -397)`);
    }
    // The rear view shows the body in front of the head, and the front view the other way round.
    if (!front) group.append($('.end-body', group));
    return {
      group,
      body: $('.end-body', group),
      head: $('.end-head', group),
      hat,
      place,
      veils,
      cheeks: $$('.cheek', group),
      eyes: $$('.eyes > g', group),
      beak: $('.front-beak', group),
    };
  }

  const TONES = ['3E2B1E', '453122', '4B3625', '523B29', '58402D', '5F4631', '654B34', '6B5038', '72563C', '785B40', '7F6044', '856547'];
  const UNDERSIDE = [214, 194, 170];
  const parse = (colour) => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));

  /** One set of feather colours for each flat part of a wing, since either face of it can be showing. */
  function makePalette(defs, name) {
    const stops = TONES.flatMap((tone) => {
      const gradient = $(`#q${tone}`).cloneNode(true);
      gradient.id = `fly-${name}-${tone}`;
      defs.append(gradient);
      return [...gradient.children].map((element) => ({ element, colour: parse(element.getAttribute('stop-color')) }));
    });
    return { name, stops, key: '' };
  }

  /** Under runs from 0 for the top of a wing to 1 for its underside. */
  function tint(palette, under, dim, haze, dusk, bright = 1.06) {
    const key = `${under} ${dim} ${bright.toFixed(2)}${haze.toFixed(2)}${dusk.toFixed(2)}`;
    if (key === palette.key) return;
    palette.key = key;
    const target = HAZE.map((value, i) => mix(value, SILHOUETTE[i], dusk));
    for (const { element, colour } of palette.stops) {
      const face = colour.map((value, i) => mix(value * bright, mix(value, UNDERSIDE[i], 0.24) * 1.04, under) * dim);
      element.setAttribute('stop-color', shade(face, target, haze));
    }
  }

  /** The long flight feathers are hidden in the perched drawing. They narrow to a soft tip, and the web behind them keeps the edge of an open wing whole. */
  const VANE = 'M-3 0C-11 24 -19 78 -19 128C-19 168 -12 195 1 200C13 195 20 168 20 126C20 78 11 24 3 0Z';

  /** A feather from the perched robin, with its own soft shadow. */
  function feather(source, tone, palette, d = source.lastElementChild.getAttribute('d')) {
    const shaft = d === VANE ? `<path d="M0 10Q3 90 1 192" fill="none" stroke="url(#fly-${palette}-${TONES[tone + 4]})" stroke-width="2.4"/>` : '';
    const markup = [
      `<path d="${d}" transform="translate(1.2 2.4)" fill="#1E110A" opacity=".12"/>`,
      `<path d="${d}" transform="translate(2.4 5)" fill="#1E110A" opacity=".1"/>`,
      `<path d="${d}" fill="url(#fly-${palette}-${TONES[tone]})"/>${shaft}`,
    ].join('');
    return { markup, length: d === VANE ? 200 : Math.max(...readPath(source.lastElementChild).parts.flatMap(([, points]) => points.map(([, y]) => y))) };
  }

  const PRIMARY = [172, 178, 182, 184, 182, 176, 166, 152, 134];

  /**
   * Where every feather of a wing sits, given how far it is spread. Each is [hand, tone, along, back, angle, length, width].
   * Long feathers come first, so each row of smaller ones overlaps the row behind it.
   */
  function wingFeathers(spread) {
    const reach = 0.5 + 0.5 * spread;
    const wrist = [112 * reach, 22 + 24 * (1 - spread)];
    const tip = [wrist[0] + 46 * reach, wrist[1] - 16 - 30 * (1 - spread)];
    const list = [];
    const edge = (t) => (t < 0.7
      ? [mix(-8, wrist[0], t / 0.7), mix(0, wrist[1], t / 0.7)]
      : [mix(wrist[0], tip[0], (t - 0.7) / 0.3), mix(wrist[1], tip[1], (t - 0.7) / 0.3)]);
    for (let j = 8; j >= 0; j--) {
      const t = j / 8;
      list.push([
        true,
        j % 3,
        mix(wrist[0], tip[0], t),
        mix(wrist[1], tip[1], t),
        mix(4 + 14 * spread, 26 + 66 * spread, t ** 0.9),
        PRIMARY[j],
        mix(1, 0.72, smooth((t - 0.3) / 0.5) * spread),
      ]);
    }
    for (let i = 8; i >= 0; i--) {
      const t = i / 8;
      list.push([false, 3 + i % 3, mix(-6, wrist[0], t), mix(-4, wrist[1], t), mix(-10, 16, t), mix(94, 172, Math.sin(t * 2)), 1.05]);
    }
    const row = (count, tone, lift, from, to, width, fanned) => {
      for (let i = count - 1; i >= 0; i--) {
        const t = i / (count - 1);
        const [along, back] = edge(t);
        list.push([t >= 0.7, tone + (i * 5 + count) % 3, along, back + lift * mix(1, 0.72, t), mix(-8, 14 + fanned * spread, t * t), mix(from, to, t), width]);
      }
    };
    row(12, 5, 6, 76, 94, 1.05, 44);
    row(12, 7, 16, 62, 68, 1, 36);
    row(11, 8, 27, 60, 48, 0.95, 28);
    row(11, 9, 37, 42, 34, 0.85, 20);
    // These lie along the back and hide where the wing meets it.
    for (let i = 0; i < 5; i++) list.push([false, 7 + i % 4, -14 + i * 9, 26 + i * 3, -14 + i * 5, 78 - i * 5, 1.05]);
    return { list, wrist, tip };
  }

  /** Where each feather of an open wing lies once the wing is folded, taken from the feathers of the perched robin. */
  function restingPlaces(quills) {
    const [, x, y, turn] = quills[0].parentNode.getAttribute('transform').match(/translate\((\S+) (\S+)\) rotate\((\S+)\)/).map(Number);
    const spots = quills.map((quill) => {
      const [, qx, qy, angle] = quill.getAttribute('transform').match(/translate\((\S+) (\S+)\) rotate\((\S+)\)/).map(Number);
      const [s, c] = [sine(turn), cosine(turn)];
      return {
        across: qx,
        root: [x + qx * c - qy * s - MIDDLE[0], y + qx * s + qy * c - MIDDLE[1]],
        angle: turn + angle,
        length: feather(quill, 0, '').length,
      };
    });
    const outerFirst = (list) => [...list].sort((a, b) => b.across - a.across);
    const long = outerFirst(spots.slice(0, 8));
    const short = spots.slice(8);
    let used = 0;
    return [[long, 9], [long, 9], ...[12, 12, 11, 11, 5].map((count) => {
      const from = Math.floor(used * short.length / 51);
      used += count;
      return [outerFirst(short.slice(from, Math.floor(used * short.length / 51))), count];
    })].flatMap(([row, count]) => Array.from({ length: count }, (_, i) => row[Math.min(row.length - 1, Math.floor(i * row.length / count))]));
  }

  function makeWing(defs, parent, name) {
    const quills = $$('.wing-place .wing > g > g > g'); // The far wing is a copy with the same classes inside.
    const resting = restingPlaces(quills);
    const palettes = ['arm', 'hand'].map((half) => makePalette(defs, `${name}-${half}`));
    const feathers = wingFeathers(1).list.map(([hand, tone, , , , length], i) => {
      const pool = length > 115 ? quills.slice(0, 8) : length > 70 ? quills.slice(8, 21) : quills.slice(21);
      return feather(pool[i % pool.length], tone, palettes[Number(hand)].name, i < 18 ? VANE : undefined);
    });
    const group = add(parent, feathers.map(({ markup }) => `<g>${markup}</g>`).join(''));
    const items = [...group.children].map((element, i) => ({ element, length: feathers[i].length, resting: resting[i] }));
    // The bone of the wing gives it a smooth front edge under the smallest feathers.
    const armStroke = `stroke="url(#fly-${name}-arm-${TONES[8]})" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"`;
    const bone = add(group, `<path fill="none" ${armStroke}/>`, items[items.length - 16].element);
    // A soft web behind the long feathers closes the gaps between their tips.
    const web = add(group, `<path fill="url(#fly-${name}-hand-${TONES[1]})"/>`, group.firstElementChild);
    return { group, palettes, items, bone: bone.firstElementChild, web: web.firstElementChild };
  }

  const FLANK = [430, 610]; // The middle of the folded wing.

  /**
   * The near wing puts on the surface of the resting one as it folds, always inside its own outline.
   * Once it is fully dressed the two look the same, so they can change places without ever showing together.
   */
  function makeDress(defs, wing) {
    const drop = $('#wing path').getAttribute('d');
    defs.insertAdjacentHTML('beforeend', `<clipPath id="fly-dress"><path/><path d="${drop}"/></clipPath><clipPath id="fly-trim"><path d="${drop}"/></clipPath>`);
    const loose = add(wing.group);
    loose.append(...[...wing.group.children].filter((child) => child !== loose));
    const surface = add(wing.group);
    surface.setAttribute('clip-path', 'url(#fly-dress)');
    add(surface).append(copy($('.wing-place .wing')));
    const [outline, filled] = $$('#fly-dress path', defs);
    return { loose, surface, outline, filled, trim: $('#fly-trim path', defs) };
  }

  function wearDress({ loose, surface, outline, filled, trim }, { web, items }, amount) {
    // It turns with the feathers until they lie still.
    const turned = [4, 13].reduce((sum, i) => {
      const [, , c, d] = items[i].element.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
      return sum + ((-Math.atan2(c, d) * 180 / Math.PI - items[i].resting.angle + 540) % 360 - 180) / 2;
    }, 0);
    const follow = `rotate(${turned.toFixed(2)} ${FOLDED.corner})`;
    const flankPlace = `translate(${FLANK[0] - MIDDLE[0]} ${FLANK[1] - MIDDLE[1]})`;
    const sized = (size) => `${follow} ${flankPlace} scale(${size.toFixed(4)}) translate(${-FLANK[0]} ${-FLANK[1]})`;
    surface.style.display = amount > 0 ? '' : 'none';
    if (amount > 0) loose.setAttribute('clip-path', 'url(#fly-trim)');
    else loose.removeAttribute('clip-path');
    if (amount <= 0) return;
    surface.style.opacity = smooth(amount * 1.4);
    surface.firstElementChild.setAttribute('transform', `${follow} translate(${-MIDDLE[0]} ${-MIDDLE[1]})`);
    outline.setAttribute('d', web.getAttribute('d'));
    filled.setAttribute('transform', sized(Math.max(0.01, smooth(amount * 1.5))));
    trim.setAttribute('transform', sized(1 + 0.8 * (1 - smooth(amount * 1.5))));
  }

  let stage;

  function makeStage() {
    const overlay = document.createElementNS(SVG, 'svg');
    overlay.setAttribute('class', 'scene');
    overlay.setAttribute('viewBox', '0 0 1200 1500');
    overlay.setAttribute('aria-hidden', 'true');
    $('.snow-far').after(overlay);
    const root = add(overlay, `<defs>
      <clipPath id="fly-round"><path d="${ROUND}"/></clipPath><clipPath id="fly-head"><path d="${HEAD}"/></clipPath>
      <radialGradient id="fly-edge" gradientUnits="userSpaceOnUse" cx="-20" cy="-40" r="215"><stop offset="0" stop-color="#FFE9CF" stop-opacity=".14"/><stop offset=".4" stop-color="#2A140E" stop-opacity="0"/><stop offset="1" stop-color="#2A140E" stop-opacity=".5"/></radialGradient>
    </defs>`);
    const defs = $('defs', root);
    const parts = { left: makeWing(defs, root, 'left'), right: makeWing(defs, root, 'right') };
    const tailPalette = makePalette(defs, 'tail');
    const tailFeathers = $$('.tail > g');
    const tail = [0, 4, 1, 3, 2].map((i) => ({ ...feather(tailFeathers[i], [1, 2, 4, 3, 5][i], 'tail'), spot: (i - 2) / 2 }));
    parts.tail = { group: add(root, tail.map(({ markup }) => `<g>${markup}</g>`).join('')), palettes: [tailPalette] };
    parts.tail.items = [...parts.tail.group.children].map((element, i) => ({ element, ...tail[i] }));
    parts.legs = { group: add(root), standing: null, curled: null };
    parts.legs.standing = add(parts.legs.group);
    for (const { parentNode } of $$('.foot-left')) {
      const clone = copy(parentNode);
      $$('ellipse', clone).forEach((element) => element.remove());
      parts.legs.standing.append(clone);
    }
    parts.side = makeSide(defs);
    parts.rear = makeEnd(false);
    parts.front = makeEnd(true);
    root.append(...['side', 'rear', 'front'].map((name) => parts[name].group));
    root.style.display = 'none';
    // The perched robin opens these instead of its folded wing, which is only drawn as one flat shape.
    const perched = [['near', 1, '.wing-place'], ['far', -1, '.tail-place']].map(([name, sign, place]) => {
      // Colours kept in the hidden flight drawing would not show here.
      const colours = add($(place).parentNode, '<defs></defs>').firstElementChild;
      const wing = makeWing(colours, root, name);
      wing.group.setAttribute('transform', `translate(${MIDDLE})`);
      wing.group.style.display = 'none';
      $(place).after(wing.group);
      return { wing, sign, dress: sign > 0 ? makeDress(colours, wing) : null };
    });
    return { perched, root, overlay, parts, order: '', fine: true, shadows: $$('path[fill="#1E110A"]', root) };
  }

  /** Covers the detailed drawing with one flat colour, bit by bit, as the robin flies off into the mist. */
  function drawVeils(haze, dusk) {
    const cover = shade(HAZE, SILHOUETTE, dusk);
    const { side, rear, front } = stage.parts;
    for (const veil of [side.veil, ...rear.veils, ...front.veils]) {
      veil.setAttribute('fill', cover);
      veil.setAttribute('stroke', cover); // Covers the pale edge of the drawing as well.
      veil.setAttribute('stroke-width', 3);
      veil.style.opacity = haze;
    }
    // The hat keeps a trace of its red and white, except in front of the moon.
    for (const { veil } of [side.hat, rear.hat, front.hat]) {
      veil.setAttribute('fill', cover);
      veil.setAttribute('stroke', 'none');
      veil.children[1].setAttribute('stroke', cover);
      veil.style.opacity = haze * mix(0.84, 1, dusk);
    }
  }

  /** Works out where points on the robin land on screen for one way of facing. */
  function view(yaw, pitch, roll, dusk) {
    const [cy, sy, cp, sp, cr, sr] = [yaw, pitch, roll].flatMap((angle) => [cosine(angle), sine(angle)]);
    // Forward, up and right as seen on screen: across, upwards and towards the viewer.
    const forward = [cy * cp, sp, -sy * cp];
    const lift = [-cy * sp, cp, sy * sp];
    const side = [sy, 0, cy];
    const up = lift.map((value, i) => value * cr + side[i] * sr);
    const right = side.map((value, i) => value * cr - lift[i] * sr);
    // The robin is seen from slightly above, or from below as it flies closer. Above the moon the view is higher, which shows the wings spread to either side.
    const camera = 20 * sy + 10 * cy * cy + 4 * dusk;
    const [level, drop] = [cosine(camera), sine(camera)];
    const spot = (f, u, r) => [0, 1, 2].map((i) => forward[i] * f + up[i] * u + right[i] * r);
    const place = (f, u, r) => { const [across, high, near] = spot(f, u, r); return [across, near * drop - high * level]; };
    const depth = (f, u, r) => spot(f, u, r)[2];
    const facing = (f, u, r) => { const [, high, near] = spot(f, u, r); return near * level + high * drop; };
    return { cy, sy, cp, sp, forward, place, depth, facing };
  }

  /**
   * Lays a feather on a flat surface, given what a step sideways and a step forwards on that surface look like on screen.
   * Folding turns it towards its resting place instead.
   */
  const lay = (element, [ox, oy], [ax, ay], [bx, by], angle, long, wide, resting = null, fold = 0) => {
    const [s, c] = [sine(angle), cosine(angle)];
    const [rs, rc] = resting ? [sine(resting.angle), cosine(resting.angle)] : [0, 0];
    const matrix = [
      mix((ax * c + bx * s) * wide, rc, fold),
      mix((ay * c + by * s) * wide, rs, fold),
      mix((ax * s - bx * c) * long, -rs * resting?.scale || 0, fold),
      mix((ay * s - by * c) * long, rc * resting?.scale || 0, fold),
      ox,
      oy,
    ];
    element.setAttribute('transform', `matrix(${matrix.map((value) => value.toFixed(4)).join(' ')})`);
  };

  /** Fold runs from 0 for an open wing to 1 for one that lies along the flank. */
  function drawWing(
    { items, palettes, bone, web },
    sign,
    { cy, sy, place, depth, facing },
    { flap, fore, hand, spread, twist, flex = 0, roll, fold },
    haze,
    dusk,
  ) {
    const wingSize = WING_SIZE * (1 + 0.1 * dusk) * (1 + 0.2 * Math.min(0, depth(0, 0, sign)));
    // In a banked turn the outer wing lifts and bends at the wrist, while the inner one reaches out.
    const outer = clamp(-sign * roll / 34, -1, 1);
    const { list, wrist, tip } = wingFeathers(clamp(mix(spread - 0.32 * Math.max(0, outer), 0.1, fold), 0.1, 1));
    const joints = [flap + 17 * outer, fore + 14 * outer, hand + 4 * outer];
    const past = (joint, along) => smooth((along - joint + 32) / 64);
    const angleAt = (along) => mix(mix(joints[0], joints[1], past(wrist[0] * 0.48, along)), joints[2], past(wrist[0], along));
    // In front of the moon it slants back even more, so the outline of the hat stays clear.
    const raised = RAISED * (1 - 0.7 * Math.abs(sy)) + 0.25 * dusk * Math.abs(cy);
    // As the robin turns away, its near wing would swing across its face, so it stays further back.
    const clear = 0.75 * Math.max(0, sign * sy * cy) * smooth((Math.abs(cy) - 0.5) / 0.3) * (1 - dusk);
    // Gliding wings reach further out, with the hands swept back from the wrist.
    const longer = wingSize * (1 + 0.28 * dusk);
    // A level wing points at the viewer and would look like a box, so the arm slants back and the hand bends further back at the wrist.
    const bent = WRIST_BEND * cy * cy * cosine(joints[2]) ** 2 * (1 - dusk) * (1 - fold);
    const swept = [SWEEP[0] - 0.08 * dusk + 0.2 * bent, SWEEP[1] + 0.22 * dusk + flex + 0.8 * bent];
    const outAt = (along) => {
      const angle = angleAt(along);
      const slant = mix(...swept, past(wrist[0], along)) + clear + raised * Math.max(0, sine(angle)) + FORWARDS * Math.min(0, sine(angle));
      return place(-slant * longer, sine(angle) * longer, sign * cosine(angle) * longer);
    };
    // The front edge turns down to push and up to recover, and the hand twists further than the arm.
    // From behind or in front, a level wing would be seen edge-on as a thin line, so it is tipped up to show its surface.
    const tipped = 42 * sy ** 6;
    const plainTwist = (along) => twist * mix(0.1, 1, clamp(along / 200, 0, 1)) + tipped;
    // At any other angle the hand flips quickly past edge-on, so the wing never lingers as a thin line.
    const outerHand = angleAt(200);
    const [flat, upright] = [facing(0, cosine(outerHand), -sign * sine(outerHand)), facing(-1, 0, 0)];
    const past90 = plainTwist(200) - Math.atan2(upright, flat) * 180 / Math.PI + 90;
    const offEdge = past90 - 180 * Math.round(past90 / 180);
    const flip = 26 * Math.tanh(offEdge / 0.6) * (1 - Math.abs(offEdge) / 90) * Math.hypot(flat, upright) * (1 - fold);
    const twistAt = (along) => plainTwist(along) + flip * clamp(along / 120, 0, 1);
    const forwardsAt = (along) => {
      const [angle, turn] = [angleAt(along), twistAt(along)];
      return place(cosine(turn) * wingSize, sine(turn) * cosine(angle) * wingSize, -sign * sine(turn) * sine(angle) * wingSize);
    };
    const base = place(...SHOULDER, sign * (60 + 85 * Math.abs(sy)));
    const line = [base];
    for (let i = 0; i < 26; i++) {
      const step = outAt(i * 10 + 5);
      line.push([line[i][0] + step[0] * 10, line[i][1] + step[1] * 10]);
    }
    // The shoulder tucks in first, then the elbow and the wrist, and the outer feathers follow.
    const foldAt = (along) => smooth(1.3 * fold - 0.3 * clamp(along / 160, 0, 1));
    const inDrop = (wide, long) => [
      FOLDED.corner[0] + FOLDED.along[1] * wide + FOLDED.along[0] * long,
      FOLDED.corner[1] - FOLDED.along[0] * wide + FOLDED.along[1] * long,
    ];
    const tucked = (along, back) => inDrop(8 + along * 1.85, 12 - back * 0.4);
    const reach = (along, back) => {
      const i = clamp(Math.floor(along / 10), 0, 25);
      const forwards = forwardsAt(along);
      return [0, 1].map((k) => mix(line[i][k], line[i + 1][k], along / 10 - i) + forwards[k] * back);
    };
    const at = (along, back) => {
      const inside = tucked(along, back);
      return reach(along, back).map((value, k) => mix(value, inside[k], foldAt(along)));
    };
    /** In a folded wing the web narrows to the tip of the drop shape. */
    const closed = list.slice(0, 18).map(([, , along, back], i) => {
      const [root, end] = [tucked(along, back), inDrop(7, FOLDED.length)];
      const part = i < 9 ? mix(0.9, 0.99, i / 8) : mix(0.92, 0.74, (i - 9) / 8);
      return [0, 1].map((k) => (end[k] - root[k]) * part);
    });
    items.forEach(({ element, length, resting }, i) => {
      const [, , along, back, angle, size, wide] = list[i];
      const [open, tucking] = [reach(along, back), foldAt(along)];
      const root = open.map((value, k) => mix(value, resting.root[k], tucking));
      lay(element, root, outAt(along), forwardsAt(along), angle, size / length, wide, { angle: resting.angle, scale: resting.length / length }, tucking);
    });
    // It stops short of the outermost ones, so only the tip of the wing shows separate feathers.
    const ends = list.slice(0, 18).map(([, , along, back, angle, size], i) => {
      const [root, out, forwards] = [at(along, back), outAt(along), forwardsAt(along)];
      const long = size * mix(0.7, 0.98, smooth(i / 6));
      return [0, 1].map((k) => root[k] + mix((out[k] * sine(angle) - forwards[k] * cosine(angle)) * long, closed[i][k] * 0.95, foldAt(along)));
    });
    const show = (point) => point.map((value) => value.toFixed(1)).join(' ');
    const edge = ends.slice(1).map((end, i) => `Q${show(ends[i])} ${show(end.map((value, k) => (value + ends[i][k]) / 2))}`).join('');
    // The web draws back from the front edge as the wing folds, so it never shows as a dark gap there.
    const middle = [0, 1].map((k) => ends.reduce((sum, end) => sum + end[k], 0) / ends.length);
    const front = (along, back) => show(at(along, back).map((value, k) => mix(value, middle[k], 0.3 * smooth(fold / 0.3))));
    const frontEdge = `L${front(-6, 27)}L${front(wrist[0] * 0.5, 26 + wrist[1] * 0.5)}L${front(wrist[0], wrist[1] + 21)}`;
    web.setAttribute('d', `M${front(...tip)}L${show(ends[0])}${edge}${frontEdge}Z`);
    const points = [
      [-6, 27],
      [wrist[0] * 0.33, 27 + wrist[1] * 0.33],
      [wrist[0] * 0.67, 25 + wrist[1] * 0.67],
      [wrist[0], wrist[1] + 21],
      tip.map((value, i) => value + i * 13),
    ];
    // The front edge of a folded wing is made of feathers alone.
    bone.setAttribute('stroke-width', (18 * (1 - smooth(fold / 0.3))).toFixed(1));
    bone.setAttribute('d', `M${points.map(([along, back]) => at(along, back).map((value) => value.toFixed(1)).join(' ')).join('L')}`);
    const dim = depth(0, 0, sign) < -0.35 ? 0.82 : 1;
    // In front of the moon, a slightly paler near wing still shows against the belly.
    const shadow = dusk * (depth(0, 0, sign) > 0.35 ? 0.7 : 1);
    palettes.forEach((palette, i) => {
      const [angle, turn] = [wrist[0] * 0.5, wrist[0] + 40].map((along) => [angleAt(along), twistAt(along)])[i];
      const above = facing(-sine(turn), cosine(turn) * cosine(angle), -sign * cosine(turn) * sine(angle));
      const under = Math.round(8 * smooth(0.5 - above / 0.3) * (1 - smooth(fold * 2))) / 8;
      tint(palette, under, dim, haze, shadow, mix(1.06, 1, fold));
    });
  }

  /**
   * Draws the robin at one moment. Yaw is 0 facing right, 90 facing away, 180 facing left and 270 facing the viewer.
   * Pitch is the slope of the back. Lean tips the whole drawing about the hips, as the perched one does.
   * Flap, fore and hand raise the wing in degrees at the shoulder, elbow and wrist.
   * Flex sweeps the hand back from the wrist, twist tips the front edge up, and spread opens it from 0 to 1.
   * Askew tips the hat, hatless leaves it out, and behind puts the robin behind the distant trees.
   * Curled lowers the curled-up feet out of the belly feathers. Stride swings the legs, backwards when it is positive.
   * Haze runs from 0 to 1 with distance, and dusk darkens it further.
   */
  function draw({
    x, y, scale, yaw, pitch, lean = 0, nod = 0, roll = 0,
    flap, fore = flap, hand, spread, twist = 0, flex = 0,
    fan = 0, legs = 0, curled = 0, stride = 0,
    swing = 0, askew = 0, hatless = false,
    haze = 0, dusk = 0, behind: hidden = false,
  }) {
    const { parts, root, overlay } = stage;
    haze *= mix(0.93, 1, dusk);
    const seen = view(yaw, pitch, roll, dusk);
    const { cy, sy, cp, sp, forward, place, depth } = seen;
    // The head and body are placed as if level, then turned together, so a bank never twists or slants them.
    const level = view(yaw, pitch, 0, dusk).place;
    const bank = `rotate(${(roll * sy).toFixed(2)})`;
    const hips = HIPS.map((value, i) => value - MIDDLE[i]);
    root.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)}) rotate(${lean.toFixed(3)} ${hips})`);

    const wings = { flap, fore, hand, spread, twist, flex, roll, fold: 0 };
    for (const [name, sign] of [['left', -1], ['right', 1]]) drawWing(parts[name], sign, seen, wings, haze, dusk);

    // The tail tilts towards the viewer, so its fan shows from the side as well.
    const tilt = cy * 0.82;
    // From behind or in front it hangs a little, so it shows beneath the body.
    const behind = sy ** 4;
    // Leaning forwards would lift it out of sight, so it hangs further to make up for that.
    const leant = clamp(4 - pitch, 0, 18);
    const hang = (44 + leant) * behind;
    const [tailF, tailU] = [mix(-226, -190, behind), mix(6, -74 - 5 * leant, behind)];
    // The side view is a flat drawing, so there the tail has to start where the drawing ends.
    const flatEnd = [(tailF * cp - tailU * sp) * (cy < 0 ? -1 : 1) * Math.hypot(cy, GIRTH * sy), -tailF * sp - tailU * cp];
    const [bankS, bankC] = [sine(roll * sy), cosine(roll * sy)];
    const drawnEnd = [flatEnd[0] * bankC - flatEnd[1] * bankS, flatEnd[0] * bankS + flatEnd[1] * bankC];
    const tailRoot = place(tailF, tailU, 0).map((value, i) => mix(value, drawnEnd[i], smooth((Math.abs(cy) - 0.4) / 0.2)));
    const across = place(0, -tilt, Math.sqrt(1 - tilt * tilt));
    const along = place(cosine(hang), sine(hang), 0);
    // Seen edge-on it would shrink to a line, so it always keeps some of its width.
    const normal = [-along[1], along[0]].map((value) => value / Math.max(0.01, Math.hypot(...along)));
    const width = across[0] * normal[0] + across[1] * normal[1];
    const wider = Math.max(0, 0.5 - Math.abs(width)) * (width < 0 ? -1 : 1);
    across.forEach((value, i) => { across[i] = value + normal[i] * wider; });
    for (const { element, spot: at } of parts.tail.items) {
      const from = [0, 1].map((i) => tailRoot[i] + across[i] * at * 14);
      lay(element, from, across, along, at * (4 + 31 * fan), 1.04 - Math.abs(at) * 0.05, mix(0.88, 1.15, smooth(fan / 0.8)));
    }
    tint(parts.tail.palettes[0], 0, 1, haze, dusk);

    const showLegs = legs > 0.02 || curled > 0;
    parts.legs.group.style.display = showLegs ? '' : 'none';
    if (showLegs) {
      const [hx, hy] = posture({ pitch, nod }).body(HIPS);
      const width = cy < 0 ? -1 : 1;
      parts.legs.standing.style.display = curled ? 'none' : '';
      parts.legs.curled.style.display = curled ? '' : 'none';
      parts.legs.curled.setAttribute('transform', `translate(0 ${(-80 * (1 - curled)).toFixed(2)})`);
      if (curled) legs = 1;
      parts.legs.group.style.opacity = smooth(legs * 3);
      parts.legs.group.setAttribute('transform', [
        bank,
        `scale(${(width * Math.hypot(cy, 0.7 * sy)).toFixed(3)} 1)`,
        `translate(${(hx - MIDDLE[0] + 40 * (1 - legs)).toFixed(2)} ${(hy - MIDDLE[1] - 40 - 90 * (1 - legs)).toFixed(2)})`,
        `rotate(${(64 * (1 - legs) + stride).toFixed(2)})`,
        `scale(1 ${(mix(0.5, 1, legs) * (1 + Math.abs(stride) / 200)).toFixed(3)})`,
        `translate(${34 - HIPS[0]} ${31 - HIPS[1]})`,
      ].join(' '));
    }

    for (const { hat } of [parts.side, parts.rear, parts.front]) hat.group.style.display = hatless ? 'none' : '';

    const beside = smooth((Math.abs(cy) - 0.49) / 0.06);
    const endOn = 1 - smooth((Math.abs(cy) - 0.53) / 0.06);
    const away = sy > 0;
    const mirror = cy < 0 ? -1 : 1;
    parts.side.group.style.opacity = beside;
    parts.side.group.style.display = beside ? '' : 'none';
    if (beside) {
      bendSide(parts.side, { pitch, nod, askew }, scale);
      swingHat(parts.side.hat, swing);
      // As the robin turns away, its back rolls over the breast and belly.
      const turned = smooth((sy - 0.12) / 0.62);
      parts.side.back.style.display = turned ? '' : 'none';
      parts.side.back.setAttribute('transform', `translate(${(MIDDLE[0] + 10).toFixed(1)} ${(MIDDLE[1] - 190 + 150 * turned).toFixed(1)})`);
      parts.side.group.setAttribute('transform', `${bank} scale(${(mirror * Math.hypot(cy, GIRTH * sy)).toFixed(4)} 1)`);
    }
    for (const [name, showing] of [['rear', away], ['front', !away]]) {
      const { group, body, head, hat, place: hatPlace, cheeks, eyes, beak } = parts[name];
      group.style.display = endOn && showing ? '' : 'none';
      if (!endOn || !showing) continue;
      group.style.opacity = endOn;
      group.setAttribute('transform', bank);
      swingHat(hat, swing);
      // Around the change of drawing, the head follows the side view so the two line up.
      const width = Math.hypot(cy, GIRTH * sy);
      const match = smooth((Math.abs(cy) - 0.25) / 0.35);
      const sidePose = posture({ pitch, nod });
      const besideHead = sidePose.head([645, 402]);
      const besideBody = sidePose.body([636, 606]);
      const middle = level(-4, -98, 0).map((value, i) => mix(value, (besideBody[i] - MIDDLE[i]) * (i ? 1 : mirror * width), match));
      const ahead = level(158, 40, 0);
      const headX = mix(ahead[0], (besideHead[0] - MIDDLE[0]) * mirror * width, match);
      const headY = mix(ahead[1], besideHead[1] - MIDDLE[1], match);
      // The body tilts towards the head and the head tilts with it, so the two stay joined.
      const steepest = mix(0.5, 0.26, match);
      const tilt = -Math.atan(clamp((headX - middle[0]) / Math.min(-1, headY - middle[1]), -steepest, steepest)) * 180 / Math.PI;
      body.setAttribute('transform', `translate(${middle.map((value) => value.toFixed(2)).join(' ')}) rotate(${tilt.toFixed(2)}) scale(1.24)`);
      const headTurn = mix(tilt, mirror * (REST - pitch) * LOOK, match).toFixed(2);
      head.setAttribute('transform', `translate(${headX.toFixed(2)} ${headY.toFixed(2)}) rotate(${headTurn}) scale(${HEAD_SIZE})`);
      hatPlace.setAttribute('transform', `scale(${(mirror * mix(1, width, match) / HEAD_SIZE).toFixed(3)} ${(1 / HEAD_SIZE).toFixed(3)}) translate(-645 -402)`);
      // Seen from behind, red creeps in from the side that the face is on. From the front, the face slides round the head.
      for (const cheek of cheeks) cheek.setAttribute('transform', `translate(${(mirror * (226 - 156 * Math.abs(cy))).toFixed(1)} 0)`);
      // Only one face shows at a time while the views change over.
      for (const part of [...eyes, beak]) if (part) part.style.opacity = 1 - smooth(beside * 2.5);
      eyes.forEach((eye, i) => {
        const own = i ? 1 : -1;
        const far = own === mirror;
        const eyeX = (own * 56 + (far ? 66 : 140) * cy).toFixed(1);
        eye.setAttribute('transform', `translate(${eyeX} -4) scale(${(far ? 1 - 0.8 * Math.abs(cy) : 1).toFixed(3)} 1)`);
      });
      beak?.setAttribute('transform', `translate(${(138 * cy).toFixed(1)} ${(-10 * Math.abs(cy)).toFixed(1)})`);
    }

    const under = ['legs'];
    const before = [];
    (forward[2] < -0.3 ? before : under).push('tail');
    for (const [name, sign] of [['left', -1], ['right', 1]]) (depth(-60, 0, sign * 60) > 0 ? before : under).push(name);
    const order = [...under.reverse(), 'rear', 'front', 'side', ...before].join();
    if (order !== stage.order) {
      stage.order = order;
      root.append(...order.split(',').map((name) => parts[name].group));
    }

    const fine = scale > FINE;
    if (fine !== stage.fine) {
      stage.fine = fine;
      for (const element of stage.shadows) element.style.display = fine ? '' : 'none';
    }
    const near = scale > FAR_HOME;
    const home = near ? 'near' : hidden ? '#trees' : '.breath';
    if (home !== stage.home || near !== (root.parentNode === overlay)) {
      stage.home = home;
      if (near) overlay.append(root);
      else $(home).before(root);
    }
    drawVeils(haze, dusk);
  }

  window.robinFlight = {
    /** The copies are taken while the robin sits still, so this has to run before anything moves it. */
    prepare() { stage ||= makeStage(); },
    show() { stage.root.style.display = ''; },
    /** Copies the legs of the perched drawing as they are at this moment, for the last part of the flight. */
    curlLegs(layers) {
      const { legs } = stage.parts;
      if (legs.curled) return;
      legs.curled = add(legs.group);
      for (const { element, base } of layers) {
        const clone = copy(element);
        clone.setAttribute('transform', base);
        $$('ellipse', clone).forEach((shadow) => shadow.remove());
        legs.curled.append(clone);
      }
    },
    /** Opens the wings of the perched drawing. Settled runs to 1, where the resting wing takes over and these are put away. */
    openPerched(wings, settled, farWings = wings) {
      for (const { wing, sign, dress } of stage.perched) {
        wing.group.style.display = settled < 1 ? '' : 'none';
        if (settled >= 1) continue;
        drawWing(wing, sign, view(0, REST, 0, 0), { ...(sign > 0 ? wings : farWings), roll: 0 }, 0, 0);
        if (dress) wearDress(dress, wing, settled);
        else {
          // The far wing slips behind the body as it folds, so nothing of it is left above the back.
          const away = smooth((farWings.fold - 0.06) / 0.42);
          wing.group.setAttribute('transform', `translate(${MIDDLE[0] + 100 * away} ${MIDDLE[1] + 25 * away})`);
        }
      }
    },
    /** Makes the feathers stick out, from 1 down to 0 when they lie flat again. */
    ruffle(amount) {
      if (!stage.tufts) {
        if (!amount) return;
        const { side } = stage.parts;
        const inFlight = add(side.inner, '', side.inner.firstChild);
        const perched = add($('.breath > g'), '', $('.tail-place').nextSibling);
        stage.tufts = { groups: [inFlight, perched], perched: [] };
        for (const { at, base, markup } of makeTufts()) {
          const element = add(inFlight, markup);
          side.lights.push({ element, base, at });
          stage.tufts.perched.push({ element: add(perched, markup), base });
        }
        side.shape = {};
      }
      for (const { style } of stage.tufts.groups) style.display = amount ? '' : 'none';
      for (const { element, base } of stage.tufts.perched) element.setAttribute('transform', `${base} scale(${amount.toFixed(3)})`);
    },
    /** Flies in front of the snowy hill instead of behind it. */
    inFront(yes) { $(yes ? '.paper' : '.snow-mid').before(stage.overlay); },
    fade(opacity) { stage.root.style.opacity = opacity; },
    hide() {
      stage.root.style.display = 'none';
      stage.overlay.append(stage.root);
    },
    draw,
  };
})();
