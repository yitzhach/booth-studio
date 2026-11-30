// Placing everyone (DEMO_PHASE.md, task B4): the accepted list put on the
// floor by the show's own rules, with a reason for every exception.
//
// In order: a booth the director already placed someone in is kept as it
// is; doubles go to those who asked for one, then corners to those who
// asked, highest score first; then everyone else, so that no two of one
// medium stand side by side and as few as possible face each other across
// a walkway. When there are more artists than booths, the lowest scores are
// left out, and named. Deterministic: the same floor, list and seed give
// the same result.
//
// Pure, and it writes nothing: `assign` returns the placements, and the
// caller writes them (one undo step). The floor's shape is src/floor-graph.js.
import { corners as cornersOf, doubles as doublesOf, floorBooths, neighbours } from "./floor-graph.js";

/** A small, repeatable random sequence from a seed. */
function seeded(seed) {
  let h = (Number(seed) || 0) ^ 0x9e3779b9;
  return () => {
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const mediumOf = (a) => String(a?.medium || "").trim().toLowerCase();
const byScore = (order) => (a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || order.get(a.id) - order.get(b.id);

/**
 * Place the accepted list on the floor.
 *
 * `roster` is the list (`{ id, name, medium?, score?, corner?, double? }`);
 * `pinned` maps booth numbers to roster ids the director placed by hand,
 * which are kept and never moved. Returns `placed`, booth number → roster
 * id for every booth filled (the pinned ones included); `unplaced`, the ids
 * left without a booth; and `why`, every unmet request and every clash left
 * on the floor, in words a director would use.
 * @param {any} h the floor (`p.hall`)
 * @param {{ roster?: any[], pinned?: Record<number, string>, seed?: number }} [options]
 */
export function assign(h, { roster = h?.roster || [], pinned = {}, seed = 1 } = {}) {
  const booths = floorBooths(h);
  const pairs = neighbours(h, booths);
  const corner = new Set(cornersOf(h, booths, pairs));
  const double = new Set(doublesOf(h, booths));
  const order = new Map(roster.map((a, i) => [a.id, i]));
  const people = new Map(roster.map((a) => [a.id, a]));
  const name = (id) => people.get(id)?.name || id;
  const rnd = seeded(seed);
  const why = [];

  const side = new Map(booths.map((b) => [b.number, []]));
  const across = new Map(booths.map((b) => [b.number, []]));
  for (const [a, b] of pairs.side) side.get(a).push(b), side.get(b).push(a);
  for (const [a, b] of pairs.facing) across.get(a).push(b), across.get(b).push(a);

  /** @type {Map<number, string>} */
  const placed = new Map();
  const numbers = new Set(booths.map((b) => b.number));
  for (const [n, id] of Object.entries(pinned)) if (numbers.has(+n) && people.has(id)) placed.set(+n, id);
  const done = new Set(placed.values());
  let waiting = roster.filter((a) => !done.has(a.id));
  const free = () => booths.map((b) => b.number).filter((n) => !placed.has(n));

  // More artists than booths: the lowest scores wait.
  const room = free().length;
  let unplaced = [];
  if (waiting.length > room) {
    const ranked = [...waiting].sort(byScore(order));
    unplaced = ranked.slice(room).map((a) => a.id);
    const out = new Set(unplaced);
    waiting = waiting.filter((a) => !out.has(a.id));
    why.push(`${unplaced.length} accepted ${unplaced.length === 1 ? "artist has" : "artists have"} no booth: the floor has ${booths.length}. Left out by lowest score: ${unplaced.map(name).join(", ")}.`);
  }

  // How bad an artist would be in a booth: a same-medium neighbour beside
  // costs ten, one across the walkway one.
  const cost = (n, a) => {
    const m = mediumOf(a);
    if (!m) return 0;
    let c = 0;
    for (const o of side.get(n)) if (placed.has(o) && mediumOf(people.get(placed.get(o))) === m) c += 10;
    for (const o of across.get(n)) if (placed.has(o) && mediumOf(people.get(placed.get(o))) === m) c += 1;
    return c;
  };

  // Requests, highest score first: doubles, then corners.
  /** @type {[string, Set<number>, string][]} */
  const requests = [["double", double, "double booth"], ["corner", corner, "corner"]];
  for (const [want, set, word] of requests) {
    const asking = waiting.filter((a) => a[want]).sort(byScore(order));
    for (const a of asking) {
      const options = free().filter((n) => set.has(n) && !(want === "corner" && double.has(n)));
      if (!options.length) {
        why.push(`${name(a.id)} asked for a ${word}; all ${set.size} went to higher scores${set.size ? "" : " (this floor has none)"}.`);
        continue;
      }
      const best = options.reduce((x, y) => (cost(y, a) < cost(x, a) ? y : x));
      placed.set(best, a.id);
    }
    const now = new Set(placed.values());
    waiting = waiting.filter((a) => !now.has(a.id));
  }

  // Everyone else, booth by booth along the floor: of the mediums that would
  // not clash, the one with the most artists still waiting, so no medium is
  // left over at the end with nowhere to go; within it, the highest score.
  // Doubles go last, so a single is not put in one while a single booth is free.
  const left = free().sort((x, y) => Number(double.has(x)) - Number(double.has(y)) || x - y);
  for (const n of left) {
    if (!waiting.length) break;
    const groups = new Map();
    for (const a of waiting) {
      const m = mediumOf(a) || `\u0000${a.id}`;
      if (!groups.has(m)) groups.set(m, []);
      groups.get(m).push(a);
    }
    let best = null;
    let bestKey = null;
    for (const list of groups.values()) {
      const a = list.sort(byScore(order))[0];
      const key = [cost(n, a), -list.length, rnd()];
      if (!best || key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))) {
        best = a;
        bestKey = key;
      }
    }
    placed.set(n, best.id);
    waiting = waiting.filter((a) => a !== best);
  }

  // Mend: swap two artists who were not pinned and asked for nothing when
  // the swap lowers the clashes, until no swap does (or a pass limit).
  const movable = (n) => !(n in pinned) && placed.has(n) && !people.get(placed.get(n))?.corner && !people.get(placed.get(n))?.double;
  const total = (n) => cost(n, people.get(placed.get(n)));
  for (let pass = 0; pass < 6; pass++) {
    let better = false;
    for (const [a] of pairs.side) {
      if (!movable(a) || total(a) === 0) continue;
      for (const b of placed.keys()) {
        if (b === a || !movable(b)) continue;
        const ia = placed.get(a);
        const ib = placed.get(b);
        if (mediumOf(people.get(ia)) === mediumOf(people.get(ib))) continue;
        const before = total(a) + total(b);
        placed.set(a, ib);
        placed.set(b, ia);
        if (total(a) + total(b) < before) {
          better = true;
          break;
        }
        placed.set(a, ia);
        placed.set(b, ib);
      }
    }
    if (!better) break;
  }

  // What is left to say about the floor.
  for (const [a, b] of pairs.side) {
    const ma = mediumOf(people.get(placed.get(a)));
    if (ma && ma === mediumOf(people.get(placed.get(b)))) why.push(`Booths ${a} and ${b} are side by side, both ${people.get(placed.get(a)).medium}: ${name(placed.get(a))} and ${name(placed.get(b))}.`);
  }
  for (const id of waiting.map((a) => a.id)) if (!unplaced.includes(id)) unplaced.push(id);
  return { placed: Object.fromEntries([...placed].sort((x, y) => x[0] - y[0])), unplaced, why };
}
