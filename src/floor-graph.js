// The show floor as neighbours (DEMO_PHASE.md, task B3): which booths stand
// side by side, which face each other across a walkway, which are corners
// and which are doubles — what a show director thinks about when placing
// artists, read from the floor's own pieces (src/show.js `showItems`).
//
// Pure. A booth is a piece `{ number, x, y, w, d, rot }`: `w` wide along its
// open front, `d` deep, centred on x, y, turned `rot` degrees clockwise. A
// booth turned 0 opens toward +y (the entrance, down the map), 90 toward −x,
// 180 toward −y, 270 toward +x (src/hall.js, src/show.js FLOOR_TEMPLATES).
import { boxOf, showItems } from "./show.js";

/**
 * How close two booths' sides may be and still be side by side, in inches.
 * The plan said 6″; an outdoor fair's tents stand about 2′ apart (the
 * street template's gap), which no visitor walks through, so neighbours are
 * booths closer than a walkway: 3′.
 */
export const SIDE_GAP = 36;
/** The widest walkway two booths can face each other across: 16 ft. */
export const FACING_GAP = 192;
/** A double: 20 ft wide or more along its front. */
export const DOUBLE_WIDTH = 240;

/** The way a booth opens, as a unit step on the floor's axes. */
export function frontOf(it) {
  const r = ((Math.round(it.rot || 0) % 360) + 360) % 360;
  return r === 90 ? [-1, 0] : r === 180 ? [0, -1] : r === 270 ? [1, 0] : [0, 1];
}

/** The booths of a floor, each with its box and the way it opens. */
export function floorBooths(h) {
  return showItems(h)
    .filter((it) => it.kind === "booth" && Number.isInteger(it.number))
    .map((it) => ({ number: it.number, w: it.w, d: it.d, box: boxOf(it), front: frontOf(it) }));
}

/**
 * How two boxes sit: the gap between them across x and across y (negative
 * when they overlap on that axis) and how much they overlap along each.
 */
function relation(a, b) {
  const gx = Math.max(a.l, b.l) - Math.min(a.r, b.r);
  const gy = Math.max(a.t, b.t) - Math.min(a.b, b.b);
  return { gx, gy, ox: -gx, oy: -gy };
}

/**
 * The floor's pairs: `side` — booths side by side (sides within SIDE_GAP,
 * overlapping along their fronts by at least half the shorter, and touching
 * on a side of at least one of them, never only back to back), and `facing`
 * — booths whose open fronts face each other across a walkway of
 * FACING_GAP or less. Each pair once, lower number first.
 * @param {any} h
 * @returns {{ side: [number, number][], facing: [number, number][] }}
 */
export function neighbours(h, booths = floorBooths(h)) {
  const side = [];
  const facing = [];
  // Sorted by left edge, so each booth looks only at the ones that can reach it.
  const list = [...booths].sort((a, b) => a.box.l - b.box.l);
  const reach = Math.max(SIDE_GAP, FACING_GAP);
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.box.l - a.box.r > reach) break;
      const { gx, gy, ox, oy } = relation(a.box, b.box);
      const pair = /** @type {[number, number]} */ (a.number < b.number ? [a.number, b.number] : [b.number, a.number]);
      // Side by side across x: they overlap along y, and x is a side (not the
      // front-to-back axis) of at least one of them.
      const lateral = (axis) => a.front[axis] === 0 || b.front[axis] === 0;
      const ay = Math.min(a.box.b - a.box.t, b.box.b - b.box.t);
      const ax = Math.min(a.box.r - a.box.l, b.box.r - b.box.l);
      if (gx >= -1 && gx <= SIDE_GAP && oy >= ay / 2 && lateral(0)) side.push(pair);
      else if (gy >= -1 && gy <= SIDE_GAP && ox >= ax / 2 && lateral(1)) side.push(pair);
      // Facing: fronts opposite, each in front of the other, a walkway between.
      else if (a.front[0] === -b.front[0] && a.front[1] === -b.front[1]) {
        const [fx, fy] = a.front;
        const ahead = fx ? (b.box.l + b.box.r - a.box.l - a.box.r) * fx > 0 : (b.box.t + b.box.b - a.box.t - a.box.b) * fy > 0;
        const gap = fx ? gx : gy;
        const over = fx ? oy : ox;
        if (ahead && gap > SIDE_GAP && gap <= FACING_GAP && over > 0) facing.push(pair);
      }
    }
  }
  const order = (x, y) => x[0] - y[0] || x[1] - y[1];
  return { side: side.sort(order), facing: facing.sort(order) };
}

/**
 * Corner booths: two open sides or more — the front, and a side with no
 * booth beside it. The end booth of a row is one; a booth in the middle of
 * a row is not. Sorted by number.
 */
export function corners(h, booths = floorBooths(h), pairs = neighbours(h, booths)) {
  const beside = new Map(booths.map((b) => [b.number, []]));
  for (const [a, b] of pairs.side) {
    beside.get(a).push(b);
    beside.get(b).push(a);
  }
  const byNumber = new Map(booths.map((b) => [b.number, b]));
  const out = [];
  for (const b of booths) {
    // Its two sides: the ends along its front's width.
    const [fx] = b.front;
    const along = fx === 0 ? "x" : "y";
    const open = [-1, 1].filter((s) =>
      !beside.get(b.number).some((n) => {
        const o = byNumber.get(n).box;
        return along === "x" ? (s < 0 ? o.r <= b.box.l + 1 : o.l >= b.box.r - 1) : s < 0 ? o.b <= b.box.t + 1 : o.t >= b.box.b - 1;
      }),
    );
    if (open.length) out.push(b.number);
  }
  return out.sort((x, y) => x - y);
}

/** Double booths: DOUBLE_WIDTH or wider along the front. Sorted by number. */
export function doubles(h, booths = floorBooths(h)) {
  return booths.filter((b) => b.w >= DOUBLE_WIDTH).map((b) => b.number).sort((x, y) => x - y);
}
