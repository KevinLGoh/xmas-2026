/** Reads and rewrites SVG paths point by point, so that a drawing can be bent. */
(() => {
  'use strict';

  /** Cuts a long curve in half until its pieces are short enough to follow a bend. */
  function shorten(kind, from, points) {
    const end = points[points.length - 1];
    if (kind === 'M' || Math.hypot(end[0] - from[0], end[1] - from[1]) < 50) return [[kind, points]];
    const near = [];
    const far = [];
    for (let row = [from, ...points]; row.length; row = row.slice(1).map(([x, y], i) => [(x + row[i][0]) / 2, (y + row[i][1]) / 2])) {
      near.push(row[0]);
      far.unshift(row[row.length - 1]);
    }
    return [...shorten(kind, from, near.slice(1)), ...shorten(kind, far[0], far.slice(1))];
  }

  /** Splits a path into absolute points, so that bending it also turns its shortest strokes. */
  function readPath(element) {
    const parts = [];
    let at = [0, 0];
    for (const [, command, numbers] of element.getAttribute('d').matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const kind = command.toUpperCase();
      const step = { M: 1, L: 1, Q: 2, C: 3, Z: 0 }[kind];
      const values = (numbers.match(/-?[\d.]+/g) ?? []).map(Number);
      if (!step) parts.push([kind, []]);
      for (let i = 0; i < values.length; i += step * 2) {
        const points = [];
        for (let k = 0; k < step; k++) {
          const point = [values[i + k * 2], values[i + k * 2 + 1]];
          points.push(command === kind ? point : [at[0] + point[0], at[1] + point[1]]);
        }
        parts.push(...shorten(kind, at, points));
        at = points[step - 1];
      }
    }
    return { element, parts };
  }

  function writePath({ element, parts }, move) {
    let d = '';
    for (const [kind, points] of parts) {
      d += kind;
      for (const point of points) {
        const [x, y] = move(point);
        d += `${x.toFixed(1)} ${y.toFixed(1)} `;
      }
    }
    element.setAttribute('d', d);
  }

  window.robinPaths = { readPath, writePath };
})();
