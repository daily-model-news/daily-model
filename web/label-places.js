/*
 * Finds a place for every name on a chart, so that no name covers another name, a dot or the
 * edge. It knows nothing about models or drawing. tests/app/label-places.test.js tries it on
 * many random charts.
 */

/** @typedef {{left: number, top: number, right: number, bottom: number}} Box */
/** @typedef {{x: number, y: number, text: string}} Point */
/** @typedef {{x1: number, y1: number, x2: number, y2: number}} Line */
/** @typedef {Point & {box: Box, line: Line | null}} PlacedLabel box is where its text goes */

export const dotRadius = 5;
const gap = 4; // kept clear around every dot and name
const farthest = 150;
const step = 5;
const shortLine = 40;
const mostTries = 40;
const longestWithoutLine = dotRadius + gap + step;

// To the right first, because that is where people look, then around the clock.
const angles = [0, 180, 270, 90, 315, 45, 225, 135, 337, 23, 203, 157, 293, 67, 247, 113];
const directions = angles.map((degrees) => ({
  x: Math.cos((degrees * Math.PI) / 180),
  y: Math.sin((degrees * Math.PI) / 180),
}));

// The app's label font at weight 550, measured in a browser: hundredths of the text size.
// prettier-ignore
/** @type {Record<string, number>} */
const letterWidths = {
  0: 65, 1: 42, 2: 62, 3: 63, 4: 66, 5: 61, 6: 63, 7: 57, 8: 63, 9: 63,
  A: 72, B: 66, C: 74, D: 72, E: 60, F: 59, G: 75, H: 75, I: 27, J: 58, K: 70, L: 57, M: 92,
  N: 76, O: 77, P: 64, Q: 77, R: 65, S: 65, T: 66, U: 74, V: 72, W: 101, X: 71, Y: 70, Z: 65,
  a: 57, b: 62, c: 58, d: 62, e: 59, f: 38, g: 62, h: 61, i: 26, j: 26, k: 56, l: 26, m: 89,
  n: 61, o: 61, p: 62, q: 62, r: 39, s: 54, t: 35, u: 61, v: 58, w: 83, x: 56, y: 58, z: 56,
  ' ': 26, '.': 31, ',': 31, ':': 31, '-': 46, '(': 37, ')': 37, '+': 67, '&': 66, '/': 37,
};
const widestLetter = 102;

/**
 * How wide text is, since a chart is drawn before it can be measured.
 * @param {string} text
 * @param {number} size
 */
export function widthOf(text, size) {
  const widths = [...text].map((letter) => letterWidths[letter] ?? widestLetter);
  return (widths.reduce((total, width) => total + width, 0) / 100) * size + 2;
}

/**
 * The first point has first choice of place. If a name finds no room, or only far from its dot,
 * other orders are tried and the clearest result wins. A name that never fits is left out.
 * @param {Point[]} points
 * @param {Box} area
 * @param {number} textSize
 * @returns {PlacedLabel[]}
 */
export function placeLabels(points, area, textSize) {
  let best = placeInOrder(points, area, textSize);
  let latest = best;
  // The more often a name ends up without a good place, the earlier it chooses the next time.
  const trouble = points.map((point) => ({ point, times: 0 }));
  for (let tries = 1; mess(best, points) > shortLine && tries < mostTries; tries += 1) {
    const settled = latest.filter(({ line }) => lengthOf(line) <= shortLine);
    for (const item of trouble) {
      if (!settled.some((label) => isSame(label, item.point))) item.times += 1;
    }
    trouble.sort((a, b) => b.times - a.times);
    latest = placeInOrder(
      trouble.map(({ point }) => point),
      area,
      textSize,
      tries,
    );
    if (mess(latest, points) < mess(best, points)) best = latest;
  }
  return best;
}

/** The longest line, where a missing name is worse than any line. @param {PlacedLabel[]} placed @param {Point[]} points */
const mess = (placed, points) =>
  (points.length - placed.length) * 1000 + Math.max(0, ...placed.map(({ line }) => lengthOf(line)));

/** @param {Line | null} line */
const lengthOf = (line) => (line ? Math.hypot(line.x2 - line.x1, line.y2 - line.y1) : 0);

/** @param {Point} a @param {Point} b */
const isSame = (a, b) => a.x === b.x && a.y === b.y && a.text === b.text;

/** @param {Point[]} points @param {Box} area @param {number} textSize @param {number} [turn] starts looking from another side */
function placeInOrder(points, area, textSize, turn = 0) {
  const start = turn % directions.length;
  const sides = [...directions.slice(start), ...directions.slice(0, start)];
  /** @type {PlacedLabel[]} */
  const placed = [];
  for (const point of points) {
    const label = findPlace(point, points, placed, area, textSize, sides);
    if (label) placed.push(label);
  }
  return placed;
}

/** Tries every direction close to the dot, then a little farther away each time. @param {Point} point @param {Point[]} points @param {PlacedLabel[]} placed @param {Box} area @param {number} textSize @param {typeof directions} sides */
function findPlace(point, points, placed, area, textSize, sides) {
  for (let distance = dotRadius + gap; distance <= farthest; distance += step) {
    for (const direction of sides) {
      const box = boxBeside(point, direction, distance, textSize);
      const line = distance > longestWithoutLine ? lineTo(point, box) : null;
      if (isFree(box, line, point, points, placed, area)) return { ...point, box, line };
    }
  }
  return null;
}

/** The text's box, touching a circle around the dot. @param {Point} point @param {{x: number, y: number}} direction @param {number} distance @param {number} textSize @returns {Box} */
function boxBeside({ x, y, text }, direction, distance, textSize) {
  const [width, height] = [widthOf(text, textSize), textSize * 1.2];
  const centerX = x + direction.x * (distance + width / 2);
  const centerY = y + direction.y * (distance + height / 2);
  return {
    left: centerX - width / 2,
    right: centerX + width / 2,
    top: centerY - height / 2,
    bottom: centerY + height / 2,
  };
}

/** From the edge of the dot to the nearest point of the text. @param {Point} point @param {Box} box @returns {Line} */
function lineTo({ x, y }, box) {
  const x2 = Math.min(Math.max(x, box.left), box.right);
  const y2 = Math.min(Math.max(y, box.top), box.bottom);
  const length = Math.hypot(x2 - x, y2 - y) || 1;
  const start = (dotRadius + 1) / length;
  return { x1: x + (x2 - x) * start, y1: y + (y2 - y) * start, x2, y2 };
}

/** @param {Box} box @param {Line | null} line @param {Point} point @param {Point[]} points @param {PlacedLabel[]} placed @param {Box} area */
function isFree(box, line, point, points, placed, area) {
  const isInside =
    box.left >= area.left &&
    box.right <= area.right &&
    box.top >= area.top &&
    box.bottom <= area.bottom;
  if (!isInside) return false;
  const roomy = grow(box, gap / 2);
  const isClearOfDots = points.every((other) => {
    const dot = grow({ left: other.x, right: other.x, top: other.y, bottom: other.y }, dotRadius);
    if (overlap(roomy, dot)) return false;
    return !line || other === point || !crosses(line, grow(dot, 1));
  });
  return (
    isClearOfDots &&
    placed.every(
      (other) =>
        !overlap(roomy, grow(other.box, gap / 2)) &&
        !(line && crosses(line, other.box)) &&
        !(other.line && crosses(other.line, roomy)) &&
        !(line && other.line && linesMeet(line, other.line)),
    )
  );
}

/** @param {Box} box @param {number} by @returns {Box} */
const grow = (box, by) => ({
  left: box.left - by,
  right: box.right + by,
  top: box.top - by,
  bottom: box.bottom + by,
});

/** @param {Box} a @param {Box} b */
export const overlap = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Whether a line touches a box. @param {Line} line @param {Box} box */
export function crosses(line, { left, right, top, bottom }) {
  const isInside = line.x1 > left && line.x1 < right && line.y1 > top && line.y1 < bottom;
  return (
    isInside ||
    linesMeet(line, { x1: left, y1: top, x2: right, y2: bottom }) ||
    linesMeet(line, { x1: left, y1: bottom, x2: right, y2: top })
  );
}

/** @param {Line} a @param {Line} b */
export function linesMeet(a, b) {
  /** @param {Line} line @param {number} x @param {number} y */
  const side = (line, x, y) =>
    Math.sign((line.x2 - line.x1) * (y - line.y1) - (line.y2 - line.y1) * (x - line.x1));
  return side(a, b.x1, b.y1) !== side(a, b.x2, b.y2) && side(b, a.x1, a.y1) !== side(b, a.x2, a.y2);
}
