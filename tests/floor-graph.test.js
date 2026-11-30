// The floor as neighbours (src/floor-graph.js, DEMO_PHASE.md task B3), on
// the grid plan and on every floor template, with the counts stated.
import test from "node:test";
import assert from "node:assert/strict";
import { corners, doubles, floorBooths, frontOf, neighbours } from "../src/floor-graph.js";
import { FLOOR_TEMPLATES, boothBlock } from "../src/show.js";
import { newHall } from "../src/hall.js";

test("a booth opens toward +y unturned, and round the compass as it turns", () => {
  assert.deepEqual([0, 90, 180, 270, -90, 360].map((rot) => frontOf({ rot })), [[0, 1], [-1, 0], [0, -1], [1, 0], [1, 0], [0, 1]]);
});

test("the grid plan: two back-to-back rows of eight", () => {
  const h = newHall();
  const n = neighbours(h);
  assert.equal(floorBooths(h).length, 16);
  assert.equal(n.side.length, 14, "seven pairs in each row");
  assert.ok(!n.side.some(([a, b]) => b - a === 8), "a back-to-back pair are not neighbours through their shared back");
  assert.deepEqual(n.facing, []);
  assert.deepEqual(corners(h), [101, 108, 109, 116], "the ends of each row");
  assert.deepEqual(doubles(h), []);
});

test("every floor template, counted", () => {
  const counts = Object.fromEntries(Object.entries(FLOOR_TEMPLATES).map(([k, t]) => {
    const h = t.build(101);
    const n = neighbours(h);
    return [k, [floorBooths(h).length, n.side.length, n.facing.length, corners(h).length]];
  }));
  assert.deepEqual(counts, {
    street: [24, 22, 0, 4], // tents 2′ apart are neighbours; the street is 20′, wider than facing
    convention: [59, 52, 24, 14],
    pavilion: [12, 10, 0, 4],
  });
});

test("rows facing across a 10′ aisle face each other; a 20′ wide booth is a double", () => {
  const items = [];
  items.push(...boothBlock(items, { count: 4, perRow: 4, w: 120, d: 120, y: 0 }));
  for (const it of boothBlock(items, { count: 4, perRow: 4, w: 120, d: 120, y: 240 })) items.push({ ...it, rot: 180 });
  items.push({ id: "big", kind: "booth", number: 201, x: 1000, y: 60, w: 240, d: 120 });
  const h = { items };
  const n = neighbours(h);
  assert.deepEqual(n.facing, [[101, 105], [102, 106], [103, 107], [104, 108]]);
  assert.deepEqual(doubles(h), [201]);
  assert.ok(corners(h).includes(201), "a booth on its own is open on both sides");
});
