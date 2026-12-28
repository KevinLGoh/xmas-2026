/** Santa's sleigh, and what is left of its flight after it meets the robin in front of the moon. */
(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const { clamp, smooth } = window.robinRig;
  const mix = (a, b, t) => a + (b - a) * t;
  const DARK = '#0F2626'; // The same as the robin's own outline against the moon.
  const SIZE = 1.3; // On impact.
  const SPEED = 255;
  const GRAVITY = 330;
  const NOSE = [190, -30]; // The nose of the leading reindeer, measured from the sleigh.
  const REACH = 19; // From the middle of the distant robin to its beak.
  const TREETOPS = 780;
  const CENTRE = 600; // Straight below the moon.

  const DEER = `<path d="M-24 -6C-20 -13 8 -13 20 -10C26 -16 28 -26 31 -33C34 -38 40 -38 44 -33L52 -29C53 -26 50 -24 46 -25L40 -24C38 -14 34 -2 24 4C10 8 -14 8 -22 3C-27 0 -27 -4 -24 -6ZM-22 -7L-32 -12L-27 -3Z"/>
    <path d="M35 -36C31 -44 32 -51 27 -58M32 -45L24 -49M31 -52L36 -58M39 -36C39 -46 44 -50 43 -58M41 -47L48 -52" class="line" stroke-width="2.6"/>
    ${[[-19, 0], [-14, 1], [17, 0], [22, -1]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 0L5 13L0 27" class="line" stroke-width="4.4"/></g>`).join('')}`;
  const SLEIGH = `<path d="M-42 -8C-46 -26 -38 -34 -31 -35L-34 -42L-22 -42L-25 -35C-16 -32 -12 -22 -14 -8Z"/>
    <path d="M-5 0C-6 -18 0 -29 10 -29C21 -29 26 -16 25 0Z"/><path d="M14 -22L33 -15" class="line" stroke-width="7"/>
    <circle cx="12" cy="-38" r="8.5"/><path d="M12 -38L22 -38C26 -30 23 -22 17 -19C11 -22 9 -30 12 -38Z"/><g class="cap"><path d="M2 -43L22 -45C21 -55 11 -61 -3 -57C2 -53 2 -48 2 -43Z"/><circle cx="-5" cy="-55" r="4.2"/></g>
    <path d="M-47 -24C-40 -22 -38 -8 -33 -3C-18 2 8 0 15 -2C24 -5 29 -15 41 -17C40 0 32 18 17 19L-30 19C-45 16 -52 -6 -47 -24Z"/>
    <path d="M-48 31H31C48 31 53 18 44 12M-26 18V31M12 18V31" class="line" stroke-width="4"/>`;

  /** Where each one is along the team, and the speed and spin it is thrown off with. */
  const TEAM = [
    { markup: SLEIGH, along: 0, throwX: 245, throwY: -205, spin: 250, sway: 34 },
    { markup: DEER, along: 78, throwX: -95, throwY: -175, spin: -340, sway: 26 },
    { markup: DEER, along: 138, throwX: 45, throwY: -225, spin: 400, sway: 22 },
  ];
  const ROBIN = { throwX: 110, throwY: -265, spin: 480, sway: 30 };

  const hat = (size) => `<g transform="scale(${size})"><path d="M-13 5C-14 -10 -4 -18 9 -15C18 -13 22 -4 21 5C17 -1 13 -4 9 -4L11 6Z" fill="#8E2233"/><path d="M-14 6L12 7" stroke="#F4EDE0" stroke-width="7" stroke-linecap="round"/><circle cx="21" cy="7" r="5" fill="#F4EDE0"/></g>`;
  const present = (paper, ribbon) => `<rect x="-9" y="-8" width="18" height="16" rx="1.5" fill="${paper}"/><path d="M0 -8V8M-9 0H9M0 -8C-7 -16 -9 -8 0 -8C9 -8 7 -16 0 -8" fill="none" stroke="${ribbon}" stroke-width="2.6"/>`;
  /** What comes loose, where it was on the robin or the sleigh, and how it is thrown. */
  const LOOSE = [
    { markup: hat(0.5), from: 'robin', at: [2, -15], throwX: 25, throwY: -350, spin: 420, sway: 16 },
    { markup: hat(0.95), from: 'sleigh', at: [10, -50], throwX: -55, throwY: -330, spin: -380, sway: 18 },
    { markup: present('#8E2233', '#F2D27C'), from: 'sleigh', at: [-28, -34], throwX: -170, throwY: -230, spin: 300, sway: 8 },
    { markup: present('#3F6B52', '#F4EDE0'), from: 'sleigh', at: [-24, -40], throwX: -60, throwY: -300, spin: -260, sway: 8 },
    { markup: present('#D9A441', '#8E2233'), from: 'sleigh', at: [-20, -34], throwX: 150, throwY: -270, spin: 340, sway: 8 },
    { markup: present('#F1EADB', '#8E2233'), from: 'sleigh', at: [-30, -30], throwX: 260, throwY: -210, spin: -310, sway: 8 },
  ];

  const STAR = 'M0 -10L2.6 -3.4L9.5 -3.1L4.1 1.3L5.9 8.1L0 4.3L-5.9 8.1L-4.1 1.3L-9.5 -3.1L-2.6 -3.4Z';
  const FEATHER = 'M0 -13C6 -6 5 6 0 13C-5 6 -6 -6 0 -13Z';
  const FLASH = Array.from({ length: 22 }, (_, i) => {
    const [angle, reach] = [i / 22 * 2 * Math.PI, i % 2 ? 30 : 58 + 16 * (i % 3)];
    return `${i ? 'L' : 'M'}${(Math.cos(angle) * reach).toFixed(1)} ${(Math.sin(angle) * reach).toFixed(1)}`;
  }).join('') + 'Z';
  const between = (a, b) => a + Math.random() * (b - a);
  const place = (element, x, y, turn, size) => {
    element.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(3)})`);
  };

  let stage;
  let meet;
  let pieces = [];

  function add(markup, parent, before = null) {
    const group = document.createElementNS(SVG, 'g');
    group.innerHTML = markup;
    parent.insertBefore(group, before);
    return group;
  }

  function layer(markup, before) {
    const next = document.querySelector(before);
    const group = add(markup, next.parentNode, next);
    group.style.display = 'none';
    return group;
  }

  function makeStage() {
    const cloud = layer('<defs><radialGradient id="snow-puff"><stop offset="0" stop-color="#F8F5EC"/><stop offset=".55" stop-color="#F1F0E8" stop-opacity=".75"/><stop offset="1" stop-color="#E9ECE6" stop-opacity="0"/></radialGradient></defs>', '#trees');
    // Drawn first, so that both of them stand out against it during the freeze frame.
    const flash = layer(`<path d="${FLASH}" fill="#FBF7EA"/><path d="${FLASH}" fill="#F2D27C" transform="scale(.6) rotate(8)"/>`, '#trees');
    const members = TEAM.map(({ markup }) => `<g>${markup}</g>`).join('');
    const reinsMarkup = '<path class="line" stroke-width="1.6"/>';
    const team = layer(`<g fill="${DARK}" stroke-linecap="round" stroke-linejoin="round">${reinsMarkup}${members}</g>`, '#trees');
    for (const line of team.querySelectorAll('.line')) {
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', DARK);
      line.removeAttribute('class');
    }
    const harness = team.firstElementChild;
    const [reins, ...bodies] = harness.children;
    const legs = bodies.slice(1).map((deer) => [...deer.querySelectorAll('g > path')].filter((path) => path.parentNode !== deer));
    const loose = LOOSE.map(({ markup }) => add(markup, team));
    const puffs = Array.from({ length: 13 }, (_, i) => ({
      element: add('<circle r="60" fill="url(#snow-puff)"/>', cloud),
      x: CENTRE + (i - 6) * 45,
      rise: between(70, 150),
      size: between(0.8, 1.6),
      late: between(0, 0.22),
    }));
    return { cloud, team, harness, reins, bodies, legs, loose, puffs, flash, cap: bodies[0].querySelector('.cap'), burst: layer('', '.breath') };
  }

  /** How big things look before the collision, compared with their size on impact. The robin and the sleigh share it, so they fly at the same depth. */
  const depth = (left) => 1 / (1 + left * 0.25);

  const start = () => [meet[0] - REACH - NOSE[0] * SIZE, meet[1] - NOSE[1] * SIZE];

  function gallop(time) {
    stage.legs.forEach((legs, deer) => legs.forEach((leg, i) => {
      const stride = Math.sin(time * 15 + deer * 1.1 + (i % 2) * 0.7 + (i > 1 ? Math.PI : 0));
      leg.setAttribute('transform', `rotate(${(stride * 34).toFixed(1)})`);
    }));
  }

  /** The whole team in line. */
  function drive([x, y], size, time, calm = 1, tilt = 0) {
    stage.team.style.display = stage.reins.style.display = stage.cap.style.display = '';
    for (const element of stage.loose) element.style.display = 'none';
    stage.harness.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)}) scale(${size.toFixed(3)})`);
    const heights = TEAM.map(({ along }) => 9 * calm * Math.sin(time * 3.2 - along * 0.018));
    TEAM.forEach(({ along }, i) => {
      place(stage.bodies[i], along, heights[i], 3 * Math.cos(time * 3.2 - i), 1);
      stage.bodies[i].style.opacity = '';
    });
    const [hand, second, lead] = [[31, -15], [27, -14], [27, -14]].map(([dx, dy], i) => [TEAM[i].along + dx, heights[i] + dy]);
    stage.reins.setAttribute('d', `M${hand}Q${(hand[0] + second[0]) / 2} ${hand[1] + 9} ${second}Q${(second[0] + lead[0]) / 2} ${second[1] + 8} ${lead}`);
    gallop(time);
  }

  /** Thrown up first, then down in a widening spiral, tumbling unevenly. */
  function thrown({ throwX, throwY, spin, sway }, [x, y], t) {
    return {
      x: x + throwX * t + sway * Math.sin(t * 5) * smooth(t),
      y: y + throwY * t + GRAVITY / 2 * t * t,
      turn: spin * t + 38 * Math.sin(t * 6.5) * smooth(t * 2),
    };
  }

  const sinking = (y) => 1 - smooth((y - TREETOPS) / 110);

  function scatter() {
    const [x, y] = [meet[0] - REACH, meet[1]];
    const feather = `<path d="${FEATHER}" fill="#7A5A42"/><path d="M0 -11V14" stroke="#3E2A1E" stroke-width="1.2"/>`;
    const kinds = [
      { count: 12, markup: '<circle r="17" fill="#F6F3E9"/>', speed: [110, 280], life: [0.4, 0.8], size: [0.5, 1.2], fall: 0, puff: true },
      { count: 18, markup: feather, speed: [120, 360], life: [1.6, 2.4], size: [0.4, 0.8], fall: 60, drag: 2.2, sway: 16 },
      { count: 26, markup: '<circle r="4" fill="#FBFAF2"/>', speed: [130, 400], life: [0.8, 1.4], size: [0.5, 1.3], fall: 190, drag: 1.2 },
      { count: 12, markup: `<path d="${STAR}" fill="#F2D27C"/>`, speed: [170, 380], life: [0.8, 1.3], size: [0.8, 1.6], fall: 40, drag: 1.7 },
    ];
    pieces = kinds.flatMap(({ count, markup, speed, life, size, ...kind }) => Array.from({ length: count }, (_, i) => {
      const angle = (i + Math.random() * 0.8) / count * 2 * Math.PI;
      const pace = between(...speed);
      return {
        ...kind,
        element: add(markup, stage.burst),
        x,
        y,
        vx: Math.cos(angle) * pace,
        vy: Math.sin(angle) * pace - 30,
        life: between(...life),
        size: between(...size),
        turn: between(0, 360),
        spin: between(-260, 260),
        phase: between(0, 6),
      };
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
    depth,
    /** Seconds before the collision, counted down to 0. */
    approach(left, spot) {
      stage ||= makeStage();
      meet = spot;
      const size = SIZE * depth(left);
      drive([start()[0] - SPEED * left, meet[1] - NOSE[1] * size], size, -left, smooth(left / 0.5));
      stage.team.style.opacity = smooth((2.2 - left) / 0.7);
    },
    /** The freeze frame, with nothing but a flash between the two. */
    impact() {
      place(stage.flash, meet[0] - REACH, meet[1], 0, 1);
      stage.flash.style.display = '';
      stage.flash.style.opacity = 1;
    },
    /** Seconds since everything was thrown apart. Returns where the robin has tumbled to. */
    crash(seconds) {
      if (!pieces.length) scatter();
      const home = start();
      stage.harness.removeAttribute('transform');
      stage.reins.style.display = stage.cap.style.display = 'none';
      stage.burst.style.display = '';
      place(stage.flash, meet[0] - REACH, meet[1], 0, 1 + 3 * seconds);
      stage.flash.style.opacity = 1 - smooth(seconds / 0.14);
      const drop = (element, member, from, size) => {
        const { x, y, turn } = thrown(member, from, seconds);
        place(element, x, y, turn, size);
        element.style.opacity = sinking(y);
        element.style.display = '';
      };
      TEAM.forEach((member, i) => drop(stage.bodies[i], member, [home[0] + member.along * SIZE, home[1]], SIZE));
      LOOSE.forEach((member, i) => {
        const [x, y] = member.from === 'robin' ? meet : home;
        drop(stage.loose[i], member, [x + member.at[0] * SIZE, y + member.at[1] * SIZE], SIZE);
      });
      gallop(seconds * 1.6);
      drawBurst(seconds);
      const robin = thrown(ROBIN, meet, seconds);
      return { ...robin, opacity: sinking(robin.y) };
    },
    /** Snow thrown up from behind the trees. Progress runs from 0 to 1. */
    cloud(progress) {
      stage.cloud.style.display = '';
      for (const { element, x, rise, size, late } of stage.puffs) {
        const u = clamp((progress - late) / (1 - late), 0, 1);
        const up = 1 - (1 - u) ** 3;
        place(element, x + (x - CENTRE) * 0.25 * up, 880 - rise * up, 0, size * (0.4 + 0.8 * up));
        element.style.opacity = 0.9 * smooth(u / 0.12) * (1 - smooth((u - 0.35) / 0.65));
      }
    },
    /** Santa peeps over the trees, then carries on with his journey. Returns how far he has got, from 0 to 1. */
    escape(seconds) {
      const flight = clamp((seconds - 1.5) / 2.1, 0, 1);
      const peeping = smooth(seconds / 0.8);
      const duck = 26 * smooth((seconds - 1.2) / 0.25) * (1 - smooth(flight / 0.2));
      const x = 815 + 1100 * flight ** 1.6;
      const y = mix(900, 765, peeping) + duck - 390 * smooth(flight * 1.1);
      const tilt = -14 * smooth(flight / 0.25) * (1 - smooth((flight - 0.5) / 0.5));
      drive([x, y], 0.85, seconds * (flight ? 1.3 : 0.4), 0.6, tilt);
      stage.team.style.opacity = smooth(seconds / 0.3) * (1 - smooth((flight - 0.85) / 0.15));
      return flight;
    },
    hide() {
      if (!stage) return;
      for (const name of ['team', 'burst', 'cloud', 'flash']) stage[name].style.display = 'none';
      stage.burst.replaceChildren();
      pieces = [];
    },
  };
})();
