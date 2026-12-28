(() => {
  'use strict';

  const { clamp, smooth } = window.robinRig;
  const FEATHERS = [[[184, 64, 59], [195, 83, 74]], [[193, 76, 69], [210, 112, 96]]];
  const LOWERED = 40;
  const MIDDLE = 716;
  const CENTRE = 397;
  const SIDE = 44;
  const MEET = 400;
  const [UPPER, LOWER] = [360, 433];
  const RESTING = 419.5;
  const CORNERS = MEET - 4.5;
  const CREASE = 22;
  const PLAIN = 1 / 3;
  const TAPERS = 0.78;
  const HOLE = { from: 36, to: 25.4, by: 0.3 };
  const WAKING = { ring: 29.6, from: 0.85, by: 0.4, resting: 427.5 };
  const REOPENS = 0.38;

  const group = document.querySelector('.eyelids');
  const [upper, lower, around] = group.querySelectorAll('#lid-area path');
  const shading = group.querySelectorAll('#lid-feathers stop');
  const [dusk, shade, crease, rim] = group.querySelectorAll('.lid-edges path');
  const casts = group.querySelectorAll('.lid-shadow path');
  const mix = (a, b, t) => a + (b - a) * t;

  function curve({ at, ends, reach, full }, way = 1) {
    const pull = (ends + (at - ends) * 4 / 3).toFixed(2);
    const x = (share) => (MIDDLE + way * share * reach).toFixed(2);
    return `C${x(-full)} ${pull} ${x(full)} ${pull} ${x(1)} ${ends.toFixed(2)}`;
  }
  const start = ({ ends, reach }) => `${(MIDDLE - reach).toFixed(2)} ${ends.toFixed(2)}`;
  const lid = (edge, far) => `M${MIDDLE - SIDE} ${far}V${edge.ends.toFixed(2)}L${start(edge)}${curve(edge)}H${MIDDLE + SIDE}V${far}Z`;
  const taper = (edge, above, below) => `M${start(edge)}${curve({ ...edge, at: edge.at - above })}${curve({ ...edge, at: edge.at + below }, -1)}Z`;

  window.robinEyelids = {
    close(shut, sink = 0, waking = 0) {
      const open = shut <= 0.005;
      group.setAttribute('display', open ? 'none' : 'inline');
      if (open) return;
      const light = clamp(sink / LOWERED, 0, 1);
      FEATHERS.forEach(([high, low], i) => shading[i].setAttribute('stop-color', `rgb(${high.map((value, k) => Math.round(mix(value, low[k], light)))})`));
      const wide = shut < 0.12
        ? mix(HOLE.from, WAKING.ring, smooth(shut / 0.12))
        : mix(WAKING.ring, HOLE.to, smooth((shut - WAKING.by) / (WAKING.from - WAKING.by)));
      const hole = mix(mix(HOLE.from, HOLE.to, smooth(shut / HOLE.by)), wide, waking);
      const height = mix(UPPER, MEET, 1 - (1 - shut) ** 1.75);
      const resting = mix(RESTING, WAKING.resting, waking * (1 - smooth((shut - 0.25) / 0.4)));
      const depth = mix(mix(LOWER, resting, smooth(shut / 0.4)), MEET, smooth((shut - 0.4) / 0.6));
      const late = smooth((shut - TAPERS) / (1 - TAPERS));
      const dip = 7 * smooth(shut / 0.5) * (1 - smooth((shut - 0.52) / 0.34));
      const ends = CORNERS + dip;
      const corners = { ends, reach: mix(Math.sqrt(hole ** 2 - (ends - CENTRE) ** 2), CREASE, late) };
      const lidEdge = (at) => ({ ...corners, at, full: mix(mix(PLAIN, 1, clamp(Math.abs(at - ends) / corners.reach, 0, 1)), PLAIN, late) });
      const top = lidEdge(height);
      const bottom = lidEdge(depth);
      upper.setAttribute('d', lid({ ...top, at: top.at + 0.6 }, 330));
      lower.setAttribute('d', lid(bottom, 460));
      const skin = `M${MIDDLE - SIDE} 330H${MIDDLE + SIDE}V460H${MIDDLE - SIDE}Z`;
      const opening = `M${MIDDLE - hole} ${CENTRE}a${hole} ${hole} 0 1 0 ${2 * hole} 0a${hole} ${hole} 0 1 0 ${-2 * hole} 0Z`;
      around.setAttribute('d', skin + opening);
      const shown = smooth(shut / HOLE.by);
      const closed = smooth((shut - 0.7) / 0.3);
      shade.setAttribute('d', taper(top, 2.5, 0.6));
      shade.setAttribute('opacity', (0.1 * smooth((shut - 0.25) / 0.35) * (1 - closed)).toFixed(3));
      crease.setAttribute('d', taper(top, mix(0.7, 1.55, closed), mix(0.7, 1.55, closed)));
      crease.setAttribute('opacity', (shown * mix(0.4, 0.88, closed)).toFixed(3));
      dusk.setAttribute('d', `M${start(top)}${curve(top)}${curve(bottom, -1)}Z`);
      dusk.setAttribute('opacity', smooth((shut - 0.82) / 0.13).toFixed(3));
      casts.forEach((cast, i) => cast.setAttribute('d', taper(top, 1, 2.5 * (i + 1))));
      casts[0].parentNode.setAttribute('opacity', shown.toFixed(3));
      rim.setAttribute('d', taper(bottom, 0.5, 1.6));
      rim.setAttribute('opacity', (0.22 * smooth((shut - 0.45) / 0.2)).toFixed(3));
    },
    blinkAt: (t) => (t < REOPENS ? smooth(t / REOPENS) : 1 - smooth((t - REOPENS) / (1 - REOPENS))),
  };
})();
