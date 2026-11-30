// The three example booths (src/examples.js, DEMO_PHASE.md task A7): each
// opens in today's app (validateProject), hangs eight works or more inside
// walls that show and clear of one another, and is in a look.
import test from "node:test";
import assert from "node:assert/strict";
import { EXAMPLES, EXAMPLE_KEYS, buildExample, paintSize } from "../src/examples.js";
import { validateProject, wallSpec } from "../src/model.js";
import { currentLook } from "../src/polish.js";
import { hungWorks } from "../src/guided.js";

// One transparent pixel stands in for the browser's painting.
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const stub = (work) => ({ data: PIXEL, ...paintSize(work) });

test("three examples, each named as an example", () => {
  assert.deepEqual(EXAMPLE_KEYS, ["painter", "photographer", "pedestals"]);
  for (const k of EXAMPLE_KEYS) assert.match(EXAMPLES[k].name, /^Example/);
});

for (const key of EXAMPLE_KEYS) {
  test(`${key}: opens, hangs ${EXAMPLES[key].works.length} works inside its walls, and is lit`, () => {
    const p = buildExample(key, stub);
    assert.doesNotThrow(() => validateProject(structuredClone(p)));
    const works = hungWorks(p);
    assert.ok(works.length >= 8, `${works.length} works hung`);
    assert.equal(works.length, EXAMPLES[key].works.length, "every work found a wall");
    for (const a of works) {
      const wall = wallSpec(p, a.wall);
      assert.ok(wall.enabled, `${a.title} on a wall that shows`);
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= wall.width + 0.01 && a.y + a.h <= wall.height + 0.01, `${a.title} inside ${a.wall}`);
      assert.ok(a.medium, `${a.title} has a medium`);
    }
    for (const a of works)
      for (const o of works)
        if (a !== o && a.wall === o.wall) assert.ok(!(a.x < o.x + o.w && o.x < a.x + a.w && a.y < o.y + o.h && o.y < a.y + a.h), `${a.title} clear of ${o.title}`);
    assert.notEqual(currentLook(p), null, "in one of the four looks");
    const sizes = Object.fromEntries(EXAMPLES[key].works.map((w) => [w.title, w]));
    for (const a of works) assert.deepEqual([a.w, a.h], [sizes[a.title].width, sizes[a.title].height], `${a.title} at its own size`);
  });
}

test("a pedestal example has its pedestals; an unknown key is no example", () => {
  const p = buildExample("pedestals", stub);
  assert.ok(p.booth.pedestals.filter((x) => !x.kind).length >= 3);
  assert.equal(buildExample("nope", stub), null);
});

test("each build is a new project, so opening one twice keeps both", () => {
  assert.notEqual(buildExample("painter", stub).id, buildExample("painter", stub).id);
});
