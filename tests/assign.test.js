// Placing everyone (src/assign.js, DEMO_PHASE.md task B4).
import test from "node:test";
import assert from "node:assert/strict";
import { assign } from "../src/assign.js";
import { corners, neighbours } from "../src/floor-graph.js";
import { newHall } from "../src/hall.js";

const MEDIUMS = ["Oil", "Watercolour", "Glass", "Wood", "Clay", "Jewellery", "Photography", "Print", "Fibre", "Metal", "Sculpture", "Mixed media"];
const floor = (rows, perRow) => ({ ...newHall(), rows, perRow, backToBack: true });
const people = (n, extra = () => ({})) =>
  Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: `Exhibitor ${String(i + 1).padStart(3, "0")}`, medium: MEDIUMS[(i * 7) % 12], score: (i * 37) % 100, ...extra(i) }));
const sameBeside = (h, placed, roster) => {
  const m = new Map(roster.map((a) => [a.id, a.medium]));
  return neighbours(h).side.filter(([a, b]) => placed[a] && m.get(placed[a]) === m.get(placed[b]));
};

test("150 booths, 150 artists, 12 mediums: everyone placed, no one of a medium beside another, the same twice", () => {
  const h = floor(10, 15);
  const roster = people(150);
  const r = assign(h, { roster, seed: 7 });
  assert.equal(Object.keys(r.placed).length, 150);
  assert.deepEqual(r.unplaced, []);
  assert.equal(new Set(Object.values(r.placed)).size, 150, "nobody twice");
  assert.deepEqual(sameBeside(h, r.placed, roster), []);
  assert.deepEqual(r.why, []);
  assert.deepEqual(assign(h, { roster, seed: 7 }), r, "deterministic for a seed");
});

test("20 corner requests for 12 corners: the top 12 by score get one, the other 8 are named", () => {
  const h = floor(6, 10); // 6 rows → 12 corners
  const set = new Set(corners(h));
  assert.equal(set.size, 12);
  const roster = people(60, (i) => (i < 20 ? { corner: true } : {}));
  const r = assign(h, { roster, seed: 1 });
  const asking = roster.filter((a) => a.corner).sort((a, b) => b.score - a.score);
  const inCorner = new Set(Object.entries(r.placed).filter(([n]) => set.has(+n)).map(([, id]) => id));
  for (const a of asking.slice(0, 12)) assert.ok(inCorner.has(a.id), `${a.name} (${a.score}) got a corner`);
  for (const a of asking.slice(12)) assert.ok(r.why.some((w) => w.startsWith(`${a.name} asked for a corner`)), `${a.name} is named`);
});

test("160 artists for 150 booths: 10 unplaced, the lowest scores, named", () => {
  const h = floor(10, 15);
  const roster = people(160);
  const r = assign(h, { roster, seed: 3 });
  assert.equal(r.unplaced.length, 10);
  // Lowest score first; between equal scores, the one further down the list.
  const lowest = roster.map((a, i) => [a, i]).sort(([a, i], [b, j]) => a.score - b.score || j - i).slice(0, 10).map(([a]) => a.id).sort();
  assert.deepEqual([...r.unplaced].sort(), lowest);
  assert.match(r.why[0], /^10 accepted artists have no booth: the floor has 150\./);
});

test("booths the director placed by hand are never moved", () => {
  const h = floor(4, 10);
  const roster = people(40);
  const pinned = { 101: "r5", 120: "r9", 133: "r0" };
  const r = assign(h, { roster, pinned, seed: 2 });
  for (const [n, id] of Object.entries(pinned)) assert.equal(r.placed[n], id);
  assert.equal(Object.values(r.placed).filter((id) => id === "r5").length, 1);
});

test("a double goes to who asked for one", () => {
  const h = { items: [
    { id: "a", kind: "booth", number: 1, x: 60, y: 60, w: 120, d: 120 },
    { id: "b", kind: "booth", number: 2, x: 300, y: 60, w: 240, d: 120 },
    { id: "c", kind: "booth", number: 3, x: 540, y: 60, w: 120, d: 120 },
  ] };
  const roster = [{ id: "x", name: "X", medium: "Oil" }, { id: "y", name: "Y", medium: "Glass", double: true }, { id: "z", name: "Z", medium: "Wood" }];
  assert.equal(assign(h, { roster }).placed[2], "y");
});

test("300 booths in under a second", () => {
  const h = floor(20, 15);
  const t0 = performance.now();
  const r = assign(h, { roster: people(300), seed: 5 });
  const ms = performance.now() - t0;
  assert.equal(Object.keys(r.placed).length, 300);
  assert.ok(ms < 1000, `${ms.toFixed(0)} ms`);
});
