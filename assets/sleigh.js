/** Santa's sleigh, and what is left of its flight after it meets the robin in front of the moon. */
(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const { clamp, smooth } = window.robinRig;
  const DARK = '#0F2626'; // The same as the robin's own outline against the moon.
  const SIZE = 0.85;
  const SPEED = 255;
  const GRAVITY = 330;
  const FREEZE = 0.09; // Everything hangs still for a moment on impact, as in a cartoon.
  const NOSE = [190, -30]; // The nose of the leading reindeer, measured from the sleigh.
  const REACH = 40; // From the middle of the distant robin to its beak.
  const TREETOPS = 780;

  const DEER = `<path d="M-24 -6C-20 -13 8 -13 20 -10C26 -16 28 -26 31 -33C34 -38 40 -38 44 -33L52 -29C53 -26 50 -24 46 -25L40 -24C38 -14 34 -2 24 4C10 8 -14 8 -22 3C-27 0 -27 -4 -24 -6ZM-22 -7L-32 -12L-27 -3Z"/>
    <path d="M35 -36C31 -44 32 -51 27 -58M32 -45L24 -49M31 -52L36 -58M39 -36C39 -46 44 -50 43 -58M41 -47L48 -52" class="line" stroke-width="2.6"/>
    ${[[-19, 0], [-14, 1], [17, 0], [22, -1]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 0L5 13L0 27" class="line" stroke-width="4.4"/></g>`).join('')}`;
  const SLEIGH = `<path d="M-42 -8C-46 -26 -38 -34 -31 -35L-34 -42L-22 -42L-25 -35C-16 -32 -12 -22 -14 -8Z"/>
    <path d="M-5 0C-6 -18 0 -29 10 -29C21 -29 26 -16 25 0Z"/><path d="M14 -22L33 -15" class="line" stroke-width="7"/>
    <circle cx="12" cy="-38" r="8.5"/><path d="M12 -38L22 -38C26 -30 23 -22 17 -19C11 -22 9 -30 12 -38Z"/><path d="M2 -43L22 -45C21 -55 11 -61 -3 -57C2 -53 2 -48 2 -43Z"/><circle cx="-5" cy="-55" r="4.2"/>
    <path d="M-47 -24C-40 -22 -38 -8 -33 -3C-18 2 8 0 15 -2C24 -5 29 -15 41 -17C40 0 32 18 17 19L-30 19C-45 16 -52 -6 -47 -24Z"/>
    <path d="M-48 31H31C48 31 53 18 44 12M-26 18V31M12 18V31" class="line" stroke-width="4"/>`;

  /** Where each one is along the team, and the speed and spin it is thrown off with. */
  const TEAM = [
    { markup: SLEIGH, along: 0, throwX: -95, throwY: -120, spin: -210, sway: 34 },
    { markup: DEER, along: 78, throwX: -55, throwY: -175, spin: 270, sway: 26 },
    { markup: DEER, along: 138, throwX: -15, throwY: -235, spin: -330, sway: 22 },
  ];
  const ROBIN = { throwX: 55, throwY: -190, spin: 480, sway: 24 };

  const STAR = 'M0 -10L2.6 -3.4L9.5 -3.1L4.1 1.3L5.9 8.1L0 4.3L-5.9 8.1L-4.1 1.3L-9.5 -3.1L-2.6 -3.4Z';
  const FEATHER = 'M0 -13C6 -6 5 6 0 13C-5 6 -6 -6 0 -13Z';
  const between = (a, b) => a + Math.random() * (b - a);
  const place = (element, x, y, turn, size) => element.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(3)})`);

  let stage;
  let meet;
  let pieces = [];

  function layer(markup, before) {
    const group = document.createElementNS(SVG, 'g');
    group.innerHTML = markup;
    group.style.display = 'none';
    document.querySelector(before).before(group);
    return group;
  }

  function makeStage() {
    const team = layer(`<g fill="${DARK}" stroke-linecap="round" stroke-linejoin="round"><path class="line" stroke-width="1.6"/>${TEAM.map(({ markup }) => `<g>${markup}</g>`).join('')}</g>`, '#trees');
    for (const line of team.querySelectorAll('.line')) {
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', DARK);
      line.removeAttribute('class');
    }
    const [reins, ...bodies] = team.firstElementChild.children;
    const legs = bodies.slice(1).map((deer) => [...deer.querySelectorAll('g > path')].filter((path) => path.parentNode !== deer));
    return { team, reins, bodies, legs, burst: layer('', '.breath') };
  }

  const start = () => [meet[0] - REACH - NOSE[0] * SIZE, meet[1] - NOSE[1] * SIZE];

  function gallop(time) {
    stage.legs.forEach((legs, deer) => legs.forEach((leg, i) => {
      const stride = Math.sin(time * 15 + deer * 1.1 + (i % 2) * 0.7 + (i > 1 ? Math.PI : 0));
      leg.setAttribute('transform', `rotate(${(stride * 34).toFixed(1)})`);
    }));
  }

  /** Seconds before the collision, counted down to 0. */
  function approach(left, spot) {
    stage ||= makeStage();
    meet = spot;
    const [x0, y0] = start();
    const time = -left;
    const [x, wave] = [x0 - SPEED * left, (along) => 9 * Math.sin(time * 3.2 - along * 0.018) * smooth(left / 0.5)];
    stage.team.style.display = '';
    stage.team.style.opacity = smooth((2.2 - left) / 0.7);
    stage.reins.style.display = '';
    const at = TEAM.map(({ along }) => [x + along * SIZE, y0 + wave(along)]);
    at.forEach(([px, py], i) => place(stage.bodies[i], px, py, 3 * Math.cos(time * 3.2 - i), SIZE));
    const [hand, second, lead] = [[31, -15], [27, -14], [27, -14]].map(([dx, dy], i) => [at[i][0] + dx * SIZE, at[i][1] + dy * SIZE]);
    stage.reins.setAttribute('d', `M${hand}Q${(hand[0] + second[0]) / 2} ${hand[1] + 9} ${second}Q${(second[0] + lead[0]) / 2} ${second[1] + 8} ${lead}`);
    gallop(time);
  }

  /** Thrown up a little, then down in a widening spiral. */
  function thrown({ throwX, throwY, spin, sway }, [x, y], seconds) {
    const t = Math.max(0, seconds - FREEZE);
    return { x: x + throwX * t + sway * Math.sin(t * 5) * smooth(t), y: y + throwY * t + GRAVITY / 2 * t * t, turn: spin * t };
  }

  const sinking = (y) => 1 - smooth((y - TREETOPS) / 110);

  function scatter() {
    const [x, y] = [meet[0] - REACH, meet[1]];
    const kinds = [
      { count: 11, markup: '<circle r="15" fill="#F6F3E9"/>', speed: [70, 190], life: [0.4, 0.75], size: [0.5, 1.1], fall: 0, puff: true },
      { count: 10, markup: `<path d="${FEATHER}" fill="#7A5A42"/><path d="M0 -11V14" stroke="#3E2A1E" stroke-width="1.2"/>`, speed: [70, 190], life: [1.7, 2.5], size: [0.7, 1.2], fall: 60, drag: 2.2, sway: 14 },
      { count: 16, markup: '<circle r="4" fill="#FBFAF2"/>', speed: [90, 260], life: [0.8, 1.4], size: [0.5, 1.2], fall: 170, drag: 1 },
      { count: 8, markup: `<path d="${STAR}" fill="#F2D27C"/>`, speed: [120, 230], life: [0.8, 1.2], size: [0.7, 1.3], fall: 40, drag: 1.6 },
    ];
    stage.burst.replaceChildren();
    pieces = kinds.flatMap(({ count, markup, speed, life, size, ...kind }) => Array.from({ length: count }, (_, i) => {
      const element = document.createElementNS(SVG, 'g');
      element.innerHTML = markup;
      stage.burst.append(element);
      const angle = (i + Math.random() * 0.8) / count * 2 * Math.PI;
      const pace = between(...speed);
      return { ...kind, element, x, y, vx: Math.cos(angle) * pace, vy: Math.sin(angle) * pace - 30, life: between(...life), size: between(...size), turn: between(0, 360), spin: between(-260, 260), phase: between(0, 6) };
    }));
  }

  function drawBurst(seconds) {
    for (const { element, x, y, vx, vy, life, size, turn, spin, phase, fall, drag = 3, sway = 0, puff } of pieces) {
      const u = clamp(seconds / life, 0, 1);
      const gone = (1 - Math.exp(-drag * seconds)) / drag;
      const px = x + vx * gone + sway * (Math.sin(seconds * 4 + phase) - Math.sin(phase));
      place(element, px, y + vy * gone + fall / 2 * seconds ** 2, turn + spin * gone, size * (puff ? 0.5 + 1.1 * smooth(u * 1.5) : 1));
      element.style.opacity = (puff ? 0.7 : 1) * (1 - smooth((u - 0.45) / 0.55));
    }
  }

  window.robinSleigh = {
    approach,
    /** Seconds since the collision. Returns where the robin has tumbled to. */
    crash(seconds) {
      if (!pieces.length) scatter();
      const [x0, y0] = start();
      stage.reins.style.display = 'none';
      stage.burst.style.display = '';
      TEAM.forEach((member, i) => {
        const { x, y, turn } = thrown(member, [x0 + member.along * SIZE, y0], seconds);
        place(stage.bodies[i], x, y, turn, SIZE);
        stage.bodies[i].style.opacity = sinking(y);
      });
      gallop(seconds * 1.6);
      drawBurst(seconds);
      const robin = thrown(ROBIN, meet, seconds);
      return { ...robin, opacity: sinking(robin.y) };
    },
    hide() {
      if (!stage) return;
      stage.team.style.display = stage.burst.style.display = 'none';
      for (const body of stage.bodies) body.style.opacity = '';
      stage.burst.replaceChildren();
      pieces = [];
    },
  };
})();
