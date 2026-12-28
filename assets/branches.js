(() => {
  'use strict';

  const LENGTH = 270; // The fir sprig runs from x=0 at its base to x=270 at its tip.
  const REACH = 58;
  const MIN_REACH_PX = 30; // Keeps the sprigs easy to hit with a finger on small screens.
  const MAX_BEND = 46;
  const MAX_SPEED = 420;
  const STIFFNESS = 34;
  const DAMPING = 4.2;
  const SHED_INTERVAL = 380;
  const REGROW_AFTER = 6000;
  /** Position along the stem, half-width and half-height of each lump of snow. */
  const DRIFTS = [[24, 13, 5], [41, 10, 6], [55, 8, 3.5], [92, 9, 4], [105, 12, 5.5], [120, 7, 3.5], [158, 11, 4.5], [172, 7, 3], [211, 9, 3.5], [221, 5, 2.5]];
  const GRAVITY = 300;
  const DRAG = 1.7;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const card = document.querySelector('.card');
  const flurry = document.querySelector('.flurry');
  const fir = document.getElementById('fir');
  const SVG = 'http://www.w3.org/2000/svg';
  const offsetAt = (bend, x) => bend * (x / LENGTH) ** 2;
  const limitTo = (value, limit) => Math.max(-limit, Math.min(limit, value));

  /** Snow resting on a sprig: the strokes already drawn on the needles, plus soft lumps along the top of the stem. */
  function layClumps(group, strokes) {
    const add = (tag, attributes, clump) => {
      const element = document.createElementNS(SVG, tag);
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
      element.classList.add('clump');
      group.append(element);
      return { element, resting: true, ...clump };
    };
    const onNeedles = [...strokes.getAttribute('d').matchAll(/M(-?[\d.]+) (-?[\d.]+)l(-?[\d.]+) (-?[\d.]+)/g)].map((match) => {
      const [x, y, dx, dy] = match.slice(1).map(Number);
      return add('path', { d: match[0], stroke: '#F4EFE2', 'stroke-width': 4 },
        { x: x + dx / 2, y: y + dy / 2, dx, dy, length: Math.hypot(dx, dy) + 4, thickness: 4 });
    });
    strokes.remove();
    const up = group.getScreenCTM().d > 0 ? -1 : 1;
    // Overlapping lumps of uneven size read as drifts, where even spacing would look like beads.
    const onStem = DRIFTS.map(([x, rx, ry]) => {
      const t = x / LENGTH;
      const y = -28 * t * (1 - t) + 10 * t * t + up * ry;
      return add('ellipse', { cx: x, cy: y, rx, ry, fill: '#F8F3E6', stroke: 'none' },
        { x, y, dx: 1, dy: 0, length: rx * 2, thickness: ry * 2 });
    });
    return [...onNeedles, ...onStem];
  }

  /** Each <use> becomes its own copy, because a shared shape cannot bend one sprig at a time. */
  const sprigs = [...document.querySelectorAll('use[href="#fir"]')].map((use) => {
    const group = fir.cloneNode(true);
    group.removeAttribute('id');
    group.setAttribute('transform', use.getAttribute('transform'));
    use.replaceWith(group);
    const [stem, ...needles] = group.querySelectorAll('path');
    const clumps = layClumps(group, needles.pop());
    return {
      group,
      stem,
      needles: needles.map((path) => ({ path, d: path.getAttribute('d') })),
      clumps,
      bend: 0,
      speed: 0,
      lastShed: -Infinity,
    };
  });

  /** Offsets grow with the square of the distance from the base, so the sprig curves instead of pivoting. */
  function draw({ stem, needles, clumps, bend }) {
    stem.setAttribute('d', `M0 0Q130 -14 270 ${(10 + bend).toFixed(2)}`);
    for (const { path, d } of needles) {
      path.setAttribute('d', d.replace(/M(-?[\d.]+)\s*(-?[\d.]+)/g, (_, x, y) =>
        `M${x} ${(Number(y) + offsetAt(bend, x)).toFixed(2)}`));
    }
    for (const { element, x } of clumps) element.setAttribute('transform', `translate(0 ${offsetAt(bend, x).toFixed(2)})`);
  }

  let frame = 0;
  let lastTime = 0;

  function step(time) {
    const elapsed = Math.min((time - lastTime) / 1000, 1 / 30);
    lastTime = time;
    let moving = false;
    for (const sprig of sprigs) {
      if (!sprig.bend && !sprig.speed) continue;
      sprig.speed += (-STIFFNESS * sprig.bend - DAMPING * sprig.speed) * elapsed;
      sprig.bend = limitTo(sprig.bend + sprig.speed * elapsed, MAX_BEND);
      if (Math.abs(sprig.bend) < 0.05 && Math.abs(sprig.speed) < 0.5) sprig.bend = sprig.speed = 0;
      else moving = true;
      draw(sprig);
    }
    frame = moving ? requestAnimationFrame(step) : 0;
  }

  function push(sprig, amount) {
    sprig.speed = limitTo(sprig.speed + amount, MAX_SPEED);
    if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(step);
    }
    if (Math.abs(sprig.speed) > 60) shed(sprig);
  }

  function shed(sprig) {
    const now = performance.now();
    if (now - sprig.lastShed < SHED_INTERVAL) return;
    sprig.lastShed = now;
    const loose = sprig.clumps.filter((clump) => clump.resting).sort(() => Math.random() - 0.5).slice(0, 4 + Math.floor(Math.random() * 3));
    for (const clump of loose) {
      clump.resting = false;
      setTimeout(() => drop(sprig, clump), Math.random() * 260);
    }
  }

  /** Swaps a resting clump for a flake of the same size, place and angle, so the snow visibly comes off the branch. */
  function drop(sprig, clump) {
    const matrix = sprig.group.getScreenCTM();
    const box = card.getBoundingClientRect();
    const unit = Math.hypot(matrix.a, matrix.b);
    const from = new DOMPoint(clump.x, clump.y + offsetAt(sprig.bend, clump.x)).matrixTransform(matrix);
    const angle = Math.atan2(matrix.b * clump.dx + matrix.d * clump.dy, matrix.a * clump.dx + matrix.c * clump.dy);
    const width = clump.length * unit;
    const height = clump.thickness * unit;

    const flake = document.createElement('i');
    flake.style.cssText = `left:${from.x - box.left - width / 2}px;top:${from.y - box.top - height / 2}px;width:${width}px;height:${height}px`;

    const carried = offsetAt(sprig.speed, clump.x);
    let vx = matrix.c * carried;
    let vy = matrix.d * carried;
    let x = 0;
    let y = 0;
    const seconds = 1.7 + Math.random() * 0.6;
    const steps = 20;
    const dt = seconds / steps;
    const flutter = (Math.random() - 0.5) * 60 * unit;
    const frames = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const rounding = Math.min(1, t * 3);
      const squash = 1 + (Math.min(1, (height * 1.3) / width) - 1) * rounding;
      frames.push({
        transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${angle.toFixed(3)}rad) scaleX(${squash.toFixed(3)})`,
        opacity: t < 0.6 ? 1 : (1 - t) / 0.4,
      });
      vx += (flutter * Math.cos(t * 5) - DRAG * vx) * dt;
      vy += (GRAVITY * unit - DRAG * vy) * dt;
      x += vx * dt;
      y += vy * dt;
    }
    clump.element.classList.add('fallen');
    flurry.append(flake);
    flake.animate(frames, { duration: seconds * 1000, easing: 'linear' }).finished.finally(() => flake.remove());
    setTimeout(() => {
      clump.element.classList.remove('fallen');
      clump.resting = true;
    }, REGROW_AFTER + Math.random() * 4000);
  }

  /** Calls back with the pointer's position in each nearby sprig's own coordinates. */
  function eachNear(x, y, callback) {
    for (const sprig of sprigs) {
      const inverse = sprig.group.getScreenCTM().inverse();
      const at = new DOMPoint(x, y).matrixTransform(inverse);
      if (at.x < 0 || at.x > LENGTH + 25) continue;
      const side = at.y - offsetAt(sprig.bend, at.x);
      const reach = Math.max(REACH, MIN_REACH_PX * Math.hypot(inverse.a, inverse.b));
      if (Math.abs(side) < reach) callback(sprig, inverse, side, Math.min(1, 0.35 + at.x / LENGTH));
    }
  }

  const pointers = new Map();

  function brush(event) {
    const last = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!last || calm.matches) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    // A quick flick can jump right over a sprig between events, so sample along the way.
    const samples = Math.min(24, Math.ceil(Math.hypot(dx, dy) / 12));
    for (let i = 1; i <= samples; i++) {
      eachNear(last.x + (dx * i) / samples, last.y + (dy * i) / samples, (sprig, inverse, side, leverage) => {
        const across = (inverse.b * dx + inverse.d * dy) / samples;
        const along = Math.abs(inverse.a * dx + inverse.c * dy) / samples;
        push(sprig, (across * 2.6 - Math.sign(side) * along * 0.5) * leverage);
      });
    }
  }

  function press(event) {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (calm.matches) return;
    eachNear(event.clientX, event.clientY, (sprig, _, side, leverage) => push(sprig, (side > 0 ? -1 : 1) * 190 * leverage));
  }

  const release = (event) => pointers.delete(event.pointerId);

  addEventListener('pointermove', brush, { passive: true });
  addEventListener('pointerdown', press, { passive: true });
  addEventListener('pointercancel', release);
  addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') release(event); });
  document.documentElement.addEventListener('pointerleave', release);
})();
