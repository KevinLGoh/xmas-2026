/** The robin on the wing. The body has side, rear and front drawings, while the wings and tail are solid shapes that can be seen from anywhere. */
(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const { clamp, smooth } = window.robinRig;
  const HAZE = [31, 66, 66];
  const DEEPEST = 0.9; // A trace of the real colours stays, so the hat still reads as a hat.
  const WOOL = ['#C9BBA5', '#F1EADB', '#F6F0E3']; // The hat's trim stays a little paler, so it still shows from afar.
  const GIRTH = 0.6; // How wide the body is compared with its length.
  const ARM = 150;
  const WING_SIZE = 1.16;
  const FAR_HOME = 0.45; // Below this size the robin flies behind all of the falling snow.

  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = (a, b, t) => a + (b - a) * t;
  const radians = (degrees) => degrees * Math.PI / 180;

  /** Short strokes that break up the flat colour, like the ones on the perched robin. */
  function ticks(count, [left, top, right, bottom], slant, colour, width = 4) {
    let d = '';
    for (let i = 0; i < count; i++) {
      const angle = radians(slant + (random() - 0.5) * 24);
      const length = 12 + random() * 14;
      d += `M${mix(left, right, random()).toFixed(1)} ${mix(top, bottom, random()).toFixed(1)}q${(Math.cos(angle) * length * 0.5 + 1.5).toFixed(1)} ${(Math.sin(angle) * length * 0.5 - 1.5).toFixed(1)} ${(Math.cos(angle) * length).toFixed(1)} ${(Math.sin(angle) * length).toFixed(1)}`;
    }
    return `<path class="detail" d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" opacity=".5"/>`;
  }

  /** Woolly trim made of overlapping puffs, with a soft shadow below. */
  function wool(points, size) {
    const puffs = points.map(([x, y]) => [x + (random() - 0.5) * 4, y + (random() - 0.5) * 4, size * (0.85 + random() * 0.3)]);
    const draw = (colour, drop) => puffs.map(([x, y, r]) => `<circle cx="${x.toFixed(1)}" cy="${(y + drop).toFixed(1)}" r="${r.toFixed(1)}" fill="${colour}"/>`).join('');
    return draw('#C9BBA5', 4) + draw('#F1EADB', 0);
  }

  const along = (count, at) => Array.from({ length: count }, (_, i) => at(i / (count - 1)));
  const pom = (x, y) => `${wool(along(9, (t) => [x + Math.cos(t * 5.6) * 14, y + Math.sin(t * 5.6) * 14]), 9)}<circle cx="${x}" cy="${y}" r="17" fill="#F6F0E3"/>`;
  const eye = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.12}" fill="#7C2422"/><circle cx="${x}" cy="${y}" r="${r}" fill="#120C0A"/><circle class="detail" cx="${x + r * 0.32}" cy="${y - r * 0.4}" r="${r * 0.24}" fill="#FFFDF6"/>`;
  const shape = (id, d) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;

  const SIDE_BODY = 'M-248 2C-190 -72 -70 -138 60 -150C160 -150 222 -90 216 0C206 95 92 150 -30 142C-130 132 -205 78 -248 24Z';
  const END_BODY = 'M0 -120C95 -120 152 -50 152 30C152 118 88 166 0 166C-88 166 -152 118 -152 30C-152 -50 -95 -120 0 -120Z';
  const HEAD = 'M0 -112C64 -112 112 -62 112 0C112 64 64 112 0 112C-64 112 -112 64 -112 0C-112 -62 -64 -112 0 -112Z';

  const SIDE = `
    <g clip-path="url(#fly-side)">
      <path d="${SIDE_BODY}" fill="#75553D"/>
      <path d="M-260 40C-150 44 -40 42 60 72L90 170L-260 170Z" fill="#EFE4D2"/>
      ${ticks(26, [-200, 62, 60, 138], 12, '#C6B8A4')}
      ${ticks(34, [-190, -110, 70, 30], 22, '#4F3727')}
      ${ticks(16, [-170, -120, 60, 10], 22, '#A07B5C')}
      <path d="M108 -160C62 -90 66 0 92 56C102 92 80 128 44 152L260 160L260 -160Z" fill="#B4302C"/>
      ${ticks(24, [92, -90, 210, 120], 68, '#8A211F')}
      <path d="${SIDE_BODY}" fill="url(#fly-under)"/>
    </g>
    <g class="side-head">
      <g clip-path="url(#fly-head)">
        <path d="${HEAD}" fill="#75553D"/>
        ${ticks(12, [-100, -60, -30, 90], 60, '#4F3727')}
        <path d="M-5 -112C-50 -60 -62 10 -50 112L130 112L130 -112Z" fill="#B4302C"/>
        ${ticks(16, [-30, -30, 90, 100], 66, '#8A211F')}
      </g>
      <path d="M98 -10C124 -9 148 4 162 17C142 24 118 29 96 29Z" fill="#3B2E26"/>
      <path d="M97 9Q130 9 162 17Q130 15 97 13Z" fill="#1B120E"/>
      ${eye(60, -8, 25)}
      <path d="M98 -66C92 -130 56 -174 -8 -178C-50 -180 -92 -166 -106 -112L-106 -44Z" fill="url(#fly-felt)"/>
      <g class="tip">
        <path d="M-28 -174C-92 -182 -146 -142 -158 -84L-134 -78C-124 -108 -104 -122 -62 -124Z" fill="url(#fly-felt)"/>
        ${pom(-148, -64)}
      </g>
      ${wool(along(13, (t) => [mix(-104, 102, t), -44 - 22 * t + 34 * Math.sin(Math.PI * t) * 0.55]), 17)}
    </g>`;

  const cap = `<path d="M-104 -46C-104 -140 -56 -188 4 -190C64 -188 104 -140 104 -46Z" fill="url(#fly-felt)"/>`;
  const brim = (sag) => wool(along(14, (t) => [mix(-106, 106, t), -46 + sag * Math.sin(Math.PI * t)]), 17);

  const REAR = `
    <g class="end-head">
      <path d="${HEAD}" fill="#6B4C36"/>
      ${ticks(16, [-80, -10, 80, 90], 90, '#463022')}
      ${cap}${brim(10)}
      <g class="tip"><path d="M14 -189C-60 -204 -132 -152 -124 -76L-98 -72C-96 -112 -66 -136 -20 -140Z" fill="url(#fly-felt)"/>${pom(-112, -58)}</g>
    </g>
    <g clip-path="url(#fly-end)">
      <path d="${END_BODY}" fill="#75553D"/>
      ${ticks(44, [-120, -90, 120, 140], 90, '#4F3727')}
      ${ticks(20, [-110, -90, 110, 120], 90, '#A07B5C')}
      <path d="${END_BODY}" fill="url(#fly-round)"/>
    </g>`;

  const FRONT = `
    <g clip-path="url(#fly-end)">
      <path d="${END_BODY}" fill="#75553D"/>
      <ellipse cx="0" cy="96" rx="128" ry="96" fill="#EFE4D2"/>
      ${ticks(26, [-90, 80, 90, 150], 90, '#C6B8A4')}
      <ellipse cx="0" cy="-16" rx="122" ry="98" fill="#B4302C"/>
      ${ticks(26, [-90, -10, 90, 70], 90, '#8A211F')}
      <path d="${END_BODY}" fill="url(#fly-round)"/>
    </g>
    <g class="end-head">
      <path d="${HEAD}" fill="#75553D"/>
      <path d="M-92 -40C-104 40 -62 112 0 112C62 112 104 40 92 -40Z" fill="#B4302C"/>
      ${ticks(18, [-60, 34, 60, 96], 90, '#8A211F')}
      ${eye(-50, 13, 20)}${eye(50, 13, 20)}
      <path d="M-20 31Q0 16 20 31Q11 52 0 60Q-11 52 -20 31Z" fill="#3B2E26"/>
      <path d="M-19 33Q0 43 19 33Q0 38 -19 33Z" fill="#17100C"/>
      <g class="tip"><path d="M14 -189C-60 -204 -132 -152 -124 -76L-98 -72C-96 -112 -66 -136 -20 -140Z" fill="#6A1422"/>${pom(-114, -58)}</g>
      ${cap}${brim(12)}
    </g>`;

  /** A pointed-oval blade between its root and its tip, as points on the flat wing. */
  function blade([s, c], angle, length, width) {
    const [us, uc] = [Math.sin(radians(angle)), -Math.cos(radians(angle))];
    const at = (far, side) => [s + us * length * far - uc * width * side, c + uc * length * far + us * width * side];
    return [at(0, -0.24), at(0.5, -0.66), at(0.88, -0.34), at(1.04, 0), at(0.88, 0.34), at(0.5, 0.66), at(0, 0.24)];
  }

  const PRIMARY = [168, 178, 187, 194, 198, 196, 188, 174, 150];

  /** Every feather of a wing, given how far it is spread. Outer feathers come first so the inner ones overlap them. */
  function wingShapes(spread) {
    const reach = 0.62 + 0.38 * spread;
    const wrist = [ARM * reach, 26 + 26 * (1 - spread)];
    const hand = [wrist[0] + 58 * reach, wrist[1] - 18 - 30 * (1 - spread)];
    const list = [];
    for (let j = 8; j >= 0; j--) {
      const t = j / 8;
      list.push(blade([mix(wrist[0], hand[0], t), mix(wrist[1], hand[1], t)], mix(18, 24 + 58 * spread, t ** 0.9), PRIMARY[j], 30));
    }
    for (let i = 7; i >= 0; i--) {
      const t = i / 7;
      list.push(blade([mix(4, wrist[0], t), mix(-4, wrist[1], t)], mix(-8, 20, t), mix(132, 164, t), 38));
    }
    for (let i = 9; i >= 0; i--) {
      const t = i / 9;
      const root = t < 0.7 ? [mix(4, wrist[0], t / 0.7), mix(4, wrist[1], t / 0.7)] : [mix(wrist[0], hand[0], (t - 0.7) / 0.3), mix(wrist[1], hand[1], (t - 0.7) / 0.3)];
      list.push(blade(root, mix(-6, 16 + 50 * spread, t * t), mix(82, 74, t), 40));
    }
    list.push([[-14, 20], [wrist[0] * 0.5, 44], [wrist[0], wrist[1] + 20], [hand[0] + 34, hand[1] + 8], [hand[0] + 4, hand[1] - 34], [wrist[0] * 0.55, -34], [-14, -44]].reverse());
    return list;
  }

  const KINDS = [...Array(9).fill(0), ...Array(8).fill(1), ...Array(10).fill(2), 3];
  const ABOVE = [[66, 45, 32], [80, 56, 40], [98, 71, 51], [117, 85, 61]];
  const BELOW = [[134, 116, 99], [150, 131, 113], [170, 152, 132], [188, 160, 134]];

  /** The first point is where the outline starts. After it, each pair is a curve's control point and its end. */
  function outline(points) {
    const at = (i) => `${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)}`;
    return `M${at(0)}Q${at(1)} ${at(2)}Q${at(3)} ${at(4)}Q${at(5)} ${at(6)}Z`;
  }

  const cross = (points) => points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0);

  const add = (parent, markup, name) => {
    const group = document.createElementNS(SVG, 'g');
    if (name) group.setAttribute('class', name);
    group.innerHTML = markup;
    parent.append(group);
    return group;
  };

  let stage;

  function makeStage() {
    const overlay = document.createElementNS(SVG, 'svg');
    overlay.setAttribute('class', 'scene');
    overlay.setAttribute('viewBox', '0 0 1200 1500');
    overlay.setAttribute('aria-hidden', 'true');
    document.querySelector('.snow-far').after(overlay);
    const root = add(overlay, `<defs>
      ${shape('fly-side', SIDE_BODY)}${shape('fly-end', END_BODY)}${shape('fly-head', HEAD)}
      <linearGradient id="fly-under" gradientUnits="userSpaceOnUse" x1="-30" y1="-150" x2="10" y2="150"><stop offset="0" stop-color="#F2CFA4" stop-opacity=".14"/><stop offset=".45" stop-color="#1E0F08" stop-opacity="0"/><stop offset="1" stop-color="#1E0F08" stop-opacity=".42"/></linearGradient>
      <radialGradient id="fly-round" gradientUnits="userSpaceOnUse" cx="-20" cy="-30" r="200"><stop offset=".35" stop-color="#1E0F08" stop-opacity="0"/><stop offset="1" stop-color="#1E0F08" stop-opacity=".5"/></radialGradient>
      <radialGradient id="fly-felt" gradientUnits="userSpaceOnUse" cx="24" cy="-150" r="190"><stop offset="0" stop-color="#A12A3B"/><stop offset=".45" stop-color="#84192A"/><stop offset="1" stop-color="#55101C"/></radialGradient>
    </defs>`);
    const blades = (count) => Array.from({ length: count }, () => '<path stroke="#24160E" stroke-opacity=".5" stroke-width="2.4" stroke-linejoin="round"/>').join('');
    const wing = () => { const group = add(root, blades(KINDS.length)); return { group, paths: [...group.children] }; };
    const parts = { left: wing(), right: wing() };
    parts.tail = { group: add(root, blades(7)) };
    parts.tail.paths = [...parts.tail.group.children];
    parts.legs = { group: add(root, '<path fill="none" stroke="#8B5133" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>') };
    parts.side = { group: add(root, SIDE) };
    parts.rear = { group: add(root, REAR) };
    parts.front = { group: add(root, FRONT) };
    const colours = [];
    for (const element of root.querySelectorAll('*')) {
      for (const name of ['fill', 'stroke', 'stop-color']) {
        const value = element.getAttribute(name);
        if (/^#\w{6}$/.test(value)) colours.push({ element, name, clear: WOOL.includes(value) ? 0.78 : 1, from: [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) });
      }
    }
    return {
      root, overlay, parts, colours, order: '', haze: 0,
      sideHead: root.querySelector('.side-head'),
      endHeads: root.querySelectorAll('.end-head'),
      tips: root.querySelectorAll('.tip'),
      details: root.querySelectorAll('.detail'),
    };
  }

  const hazy = (from, haze) => `rgb(${from.map((value, i) => Math.round(mix(value, HAZE[i], haze)))})`;

  function paint(haze) {
    if (Math.abs(haze - stage.haze) < 0.004) return;
    stage.haze = haze;
    for (const { element, name, clear, from } of stage.colours) element.setAttribute(name, hazy(from, haze * clear));
    for (const element of stage.details) element.style.opacity = haze > 0.02 ? 0.5 * clamp(1 - haze * 1.5, 0, 1) : '';
  }

  /**
   * Draws the robin at one moment. Yaw is 0 facing right, 90 facing away, 180 facing left and 270 facing the viewer.
   * Flap raises the wings in degrees and spread opens them from 0 to 1. Haze runs from 0 to 1 with distance.
   */
  function draw({ x, y, scale, yaw, pitch, roll = 0, flap, hand, spread, fan = 0, legs = 0, swing = 0, haze = 0 }) {
    const [cy, sy, cp, sp, cr, sr] = [yaw, pitch, roll].flatMap((angle) => [Math.cos(radians(angle)), Math.sin(radians(angle))]);
    // Forward, up and right as seen on screen: across, upwards and towards the viewer.
    const forward = [cy * cp, sp, -sy * cp];
    const lift = [-cy * sp, cp, sy * sp];
    const side = [sy, 0, cy];
    const up = lift.map((value, i) => value * cr + side[i] * sr);
    const right = side.map((value, i) => value * cr - lift[i] * sr);
    const place = (f, u, r) => [forward[0] * f + up[0] * u + right[0] * r, -(forward[1] * f + up[1] * u + right[1] * r)];
    const depth = (f, u, r) => forward[2] * f + up[2] * u + right[2] * r;
    const { parts, root, overlay } = stage;
    root.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)})`);

    const flats = wingShapes(spread);
    const [c1, s1, c2, s2] = [flap, hand].flatMap((angle) => [Math.cos(radians(angle)), Math.sin(radians(angle))]);
    for (const [name, sign] of [['left', -1], ['right', 1]]) {
      const { paths } = parts[name];
      const shade = depth(0, 0, sign) < -0.35 ? 0.74 : 1;
      flats.forEach((flat, i) => {
        const points = flat.map(([s, c]) => {
          const arm = Math.min(s, ARM);
          const rest = Math.max(0, s - ARM);
          return place(40 + c * WING_SIZE, 52 + (arm * s1 + rest * s2) * WING_SIZE, sign * (48 + (arm * c1 + rest * c2) * WING_SIZE));
        });
        paths[i].setAttribute('d', outline(points));
        const top = cross(points) * sign < 0;
        paths[i].setAttribute('fill', hazy((top ? ABOVE : BELOW)[KINDS[i]].map((value) => value * shade), haze));
      });
    }

    parts.tail.paths.forEach((path, i) => {
      const spot = (i < 6 ? [-3, 3, -2, 2, -1, 1][i] : 0) / 3;
      const flat = blade([spot * 14, 0], spot * (9 + 30 * fan), 205 - Math.abs(spot) * 22, 34);
      // The tail is a shallow arch, so it never vanishes when it is seen edge-on.
      const points = flat.map(([s, c]) => place(-205 + c, 4 + c * -0.12 - Math.abs(s) * 0.5 + s * 0.22, s));
      path.setAttribute('d', outline(points));
      path.setAttribute('fill', hazy(i % 2 ? [86, 61, 44] : [72, 50, 36], haze));
    });

    let toes = '';
    for (const sign of [-1, 1]) {
      const ankle = [mix(-120, -44, legs), mix(-122, -190, legs)];
      const line = (...points) => { toes += points.map(([f, u, r], i) => `${i ? 'L' : 'M'}${place(f, u, r).map((value) => value.toFixed(1)).join(' ')}`).join(''); };
      line([-14, -100, sign * 40], [mix(-66, -58, legs), mix(-128, -146, legs), sign * 42], [...ankle, sign * 42]);
      const [tf, tu] = [mix(-34, 26, legs), mix(-4, -24, legs)];
      for (const splay of [-15, 0, 15]) line([...ankle, sign * 42], [ankle[0] + tf, ankle[1] + tu, sign * 42 + splay]);
      line([...ankle, sign * 42], [ankle[0] - mix(-10, 18, legs), ankle[1] - mix(14, 4, legs), sign * 42]);
    }
    parts.legs.group.firstElementChild.setAttribute('d', toes);

    const beside = smooth((Math.abs(cy) - 0.62) / 0.08);
    const endOn = 1 - smooth((Math.abs(cy) - 0.68) / 0.05);
    const away = sy > 0;
    parts.side.group.style.opacity = beside;
    parts.rear.group.style.display = endOn && away ? '' : 'none';
    parts.front.group.style.display = endOn && !away ? '' : 'none';
    const mirror = cy < 0 ? -1 : 1;
    parts.side.group.setAttribute('transform', `scale(${(mirror * Math.hypot(cy, GIRTH * sy)).toFixed(4)} 1) rotate(${(-pitch).toFixed(2)})`);
    stage.sideHead.setAttribute('transform', `translate(140 -70) rotate(${(pitch * 0.85).toFixed(2)} -30 30)`);
    const stretch = Math.min(1.35, Math.hypot(sy, cy / GIRTH));
    for (const name of ['rear', 'front']) {
      parts[name].group.style.opacity = endOn;
      parts[name].group.setAttribute('transform', `rotate(${(roll * (away ? 1 : -1) * 0.6).toFixed(2)}) scale(${stretch.toFixed(4)} 1)`);
    }
    // The head leads the body into a turn, and keeps its own width while the body lengthens.
    for (const head of stage.endHeads) head.setAttribute('transform', `translate(${(150 * cy / stretch).toFixed(2)} ${(-66 - 70 * sp).toFixed(2)}) scale(${(1 / stretch).toFixed(4)} 1)`);
    for (const tip of stage.tips) tip.setAttribute('transform', `rotate(${swing.toFixed(2)} -20 -170)`);

    const body = ['rear', 'front', 'side'];
    const behind = ['legs'];
    const before = [];
    (forward[2] < -0.3 ? before : behind).push('tail');
    for (const [name, sign] of [['left', -1], ['right', 1]]) (depth(-60, 0, sign * 60) > 0 ? before : behind).push(name);
    const order = [...behind.reverse(), ...body, ...before].join();
    if (order !== stage.order) {
      stage.order = order;
      root.append(...order.split(',').map((name) => parts[name].group));
    }

    const near = scale > FAR_HOME;
    if (near !== (root.parentNode === overlay)) {
      if (near) overlay.append(root);
      else document.querySelector('.breath').before(root);
    }
    paint(haze * DEEPEST);
  }

  window.robinFlight = {
    show() {
      stage ||= makeStage();
      stage.root.style.display = '';
    },
    fade(opacity) { stage.root.style.opacity = opacity; },
    hide() {
      stage.root.style.display = 'none';
      stage.overlay.append(stage.root);
    },
    draw,
  };
})();
