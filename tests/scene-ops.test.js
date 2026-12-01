// A booth changed by name (src/scene-ops.js): what the studio assistant and
// any agent do through studio-api, which runs this same code from the
// `npm run bundle:scene` build (Art-Talk-Back D-070). Every result must be a
// project today's app opens.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { blankProject, demoProject, validateProject } from "../src/model.js";
import { newHall } from "../src/hall.js";
import { manifestOf, projectFrom, sceneOf } from "../src/placement.js";
import {
  FORMAT, MAX_OPS, OPS, OP_NAMES, SceneOpError, applyOps, build, describe, fieldsOf, inches,
} from "../src/scene-ops.js";

const PNG = "data:image/png;base64,iVBORw0KGgo=";
/** A synced booth: demo art, one with an image, as a scene and its manifest. */
function synced() {
  const p = demoProject();
  p.name = "Winter Park";
  p.assets.heron = { width: 1000, height: 800, role: "artwork", name: "heron.png", data: PNG };
  p.art[0].asset = "heron";
  p.art[0].title = "Heron";
  p.booth.pedestals = [];
  return { p, scene: sceneOf(p), images: manifestOf(p, { heron: "01J000000000000000000000FF" }) };
}
/** The scene back as the app would open it, with its real images. */
const opens = (scene, p) => validateProject(projectFrom({ scene, images: manifestOf(p) }, p.assets));

test("describe: the booth, its walls, each work and piece with its id and place — never the images", () => {
  const { scene, images } = synced();
  const d = describe(scene, images);
  assert.equal(d.format, FORMAT);
  assert.equal(d.name, "Winter Park");
  assert.deepEqual(d.booth, { width: 120, depth: 120, height: 96, venue: "outdoor", tent: false, color: "#45474a" });
  assert.deepEqual(d.walls.map((w) => w.wall), ["back", "left", "right"]);
  assert.equal(d.art.length, 6);
  assert.deepEqual(d.art[0], { id: scene.art[0].id, title: "Heron", wall: "back", x: 12, y: 32, w: 36, h: 48, hasImage: true });
  assert.equal(d.art[1].hasImage, false);
  assert.match(d.frame, /x across from the booth's centre/);
  assert.equal(JSON.stringify(d).includes("base64"), false);
  assert.ok(JSON.stringify(d).length < 4000, "small enough to hand a model");
});

test("every op is in the catalog with a JSON Schema whose op is its own name", () => {
  assert.deepEqual(OP_NAMES, [
    "rename", "set_booth", "add_furniture", "change_furniture", "remove_furniture", "add_person", "change_person", "remove_person", "add_wall", "change_wall", "remove_wall", "change_art", "remove_art", "arrange_wall",
    "apply_look", "make_beautiful", "set_lighting",
    "start_floor", "set_floor", "add_booths", "add_floor_piece", "change_floor_piece", "remove_floor_piece", "set_exhibitor", "mark_my_booth", "fit_floor",
  ]);
  for (const o of OPS) {
    assert.equal(o.schema.properties.op.const, o.name);
    assert.ok(o.schema.required.includes("op"));
    assert.equal(o.schema.additionalProperties, false);
    assert.ok(o.description.length > 10);
  }
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(OPS)));
});

test("furniture: added by kind at its real size, moved, turned, resized and removed, by id or by ref", () => {
  const { p, scene, images } = synced();
  const { scene: s1, lines } = applyOps(scene, [
    { op: "add_furniture", kind: "table6", x: 0, z: 30, ref: "t" },
    { op: "add_furniture", kind: "chair", x: 0, z: 10, rotation: 180, ref: "c" },
    { op: "change_furniture", id: "@t", x: -24, rotation: 90 },
    { op: "change_furniture", id: "@c", width: 20, name: "Artist's chair" },
  ], images);
  assert.equal(lines.length, 4);
  assert.match(lines[0], /^Add Table 6′ with cloth \(6′ × 2′ 6″\), centred, 2′ 6″ toward the front$/);
  assert.match(lines[2], /Table 6′ with cloth: to 2′ left of centre, 2′ 6″ toward the front, turned to 90°/);
  const [table, chair] = s1.booth.pedestals;
  assert.deepEqual([table.kind, table.width, table.depth, table.height, table.x, table.z, table.rotation], ["table6", 72, 30, 30, -24, 30, 90]);
  assert.deepEqual([chair.name, chair.width, chair.rotation], ["Artist's chair", 20, 180]);
  assert.doesNotThrow(() => opens(s1, p));
  const { scene: s2, lines: l2 } = applyOps(s1, [{ op: "remove_furniture", id: table.id }], images);
  assert.deepEqual(s2.booth.pedestals.map((x) => x.id), [chair.id]);
  assert.equal(l2[0], "Remove Table 6′ with cloth");
  // A piece past the booth is pulled back to its edge, as a drag would be.
  const { scene: s3 } = applyOps(s1, [{ op: "change_furniture", id: chair.id, x: 500 }], images);
  assert.equal(s3.booth.pedestals[1].x, 60);
});

test("people: a 7′ man looking left added beside the one there, turned, raised, swapped, hidden and removed (the owner, 2026-10-07)", () => {
  const { p, scene, images } = synced();
  scene.booth.people = [{ id: "man1", kind: "man", height: 72, x: -30, z: 18, rotation: 180 }];
  scene.booth.showPeople = false;
  assert.deepEqual(describe(scene, images).people, [{ id: "man1", kind: "man", name: "Man", height: 72, x: -30, z: 18, rotation: 180, looks: "back" }]);
  const { scene: s1, lines } = applyOps(scene, [{ op: "add_person", kind: "man", height: 84, looks: "left", ref: "m" }, { op: "change_person", id: "@m", x: 24, z: 40 }], images);
  const added = s1.booth.people[1];
  assert.deepEqual([added.kind, added.height, added.rotation, added.x, added.z], ["man", 84, -90, 24, 40]);
  assert.equal(lines[0], "Add a man, 7′ tall, looking left, centred, 1′ 6″ toward the front");
  assert.equal(lines[1], "Man: to 2′ right of centre, 3′ 4″ toward the front");
  assert.equal(s1.booth.showPeople, true, "figures switched off for the booth come back on, or the new one wouldn't show");
  assert.equal(describe(s1, images).people[1].looks, "left");
  assert.doesNotThrow(() => opens(s1, p));
  const { scene: s2, lines: l2 } = applyOps(s1, [
    { op: "change_person", id: added.id, looks: "right", lift: 6 },
    { op: "change_person", id: "man1", kind: "woman" },
    { op: "change_person", id: "man1", hidden: true },
  ], images);
  assert.deepEqual([s2.booth.people[1].rotation, s2.booth.people[1].lift], [90, 6]);
  assert.deepEqual([s2.booth.people[0].kind, s2.booth.people[0].height, s2.booth.people[0].hidden], ["woman", 66, true]);
  assert.equal(l2[0], "Man: looking right, raised 6″");
  assert.equal(l2[1], "Man: now a woman, 5′ 6″ tall");
  assert.doesNotThrow(() => opens(s2, p));
  const { scene: s3, lines: l3 } = applyOps(s2, [{ op: "remove_person", id: "man1" }], images);
  assert.deepEqual(s3.booth.people.map((x) => x.id), [added.id]);
  assert.equal(l3[0], "Remove the woman, 5′ 6″ tall, facing the back wall");
  // Refused in words: too tall, both facings, a seventh figure, an unknown id.
  assert.throws(() => applyOps(scene, [{ op: "add_person", kind: "man", height: 90 }], images), /height must be at most 84/);
  assert.throws(() => applyOps(scene, [{ op: "add_person", kind: "man", looks: "left", rotation: 10 }], images), /looks or rotation, not both/);
  assert.throws(() => applyOps(scene, Array.from({ length: 6 }, () => ({ op: "add_person", kind: "child" })), images), /at most 6 figures/);
  assert.throws(() => applyOps(scene, [{ op: "remove_person", id: "nobody" }], images), /no figure with id nobody/);
});

test("the booth: venue, size, height, canopy and colour; what no longer fits is pulled inside", () => {
  const { p, scene, images } = synced();
  const { scene: s1, lines } = applyOps(scene, [{ op: "set_booth", width: 180, depth: 96, tent: true, color: "#FFFFFF" }], images);
  assert.deepEqual([s1.booth.width, s1.booth.depth, s1.booth.tent, s1.booth.color], [180, 96, true, "#ffffff"]);
  assert.deepEqual([s1.booth.walls.back.width, s1.booth.walls.left.width, s1.booth.walls.right.width], [180, 96, 96]);
  assert.equal(lines[0], "Make the booth 15′ wide × 8′ deep, with a canopy, walls #ffffff");
  // Side walls of 60″: the works at x 73 and 80 no longer fit where they were.
  const { scene: s2 } = applyOps(scene, [{ op: "set_booth", depth: 60 }], images);
  for (const a of s2.art.filter((a) => a.wall !== "back")) assert.ok(a.x + a.w <= 60.001, `${a.title} inside the 60″ wall`);
  assert.doesNotThrow(() => opens(s2, p));
  const { scene: s3, lines: l3 } = applyOps(scene, [{ op: "set_booth", venue: "artshow", height: 120 }], images);
  assert.equal(s3.booth.venue, "artshow");
  assert.equal(s3.booth.tent, false);
  assert.equal(s3.booth.walls.back.height, 120);
  assert.equal(l3[0], "Make the booth an indoor art-show booth, walls 10′ tall");
  assert.doesNotThrow(() => opens(s3, p));
  assert.throws(() => applyOps(s3, [{ op: "set_booth", tent: true }], images), /art-show booth has no canopy/);
});

test("art: moved along and between walls, resized keeping its shape, retitled, taken down; a wall hung at 60″ and spaced", () => {
  const { p, scene, images } = synced();
  const heron = scene.art[0].id;
  const { scene: s1, lines } = applyOps(scene, [
    { op: "change_art", id: heron, w: 45 },
    { op: "change_art", id: heron, wall: "left", x: 30, y: 40, title: "Great Blue Heron" },
  ], images);
  const a = s1.art.find((x) => x.id === heron);
  // 60″ tall on a 96″ wall: asked for 40″ up, pulled back to 36″, and the card says where it went.
  assert.deepEqual([a.wall, a.x, a.y, a.w, a.h, a.title], ["left", 30, 36, 45, 60, "Great Blue Heron"]);
  assert.equal(lines[0], "“Heron”: 3′ 9″ × 5′");
  assert.match(lines[1], /^“Heron”: to Left wall, 2′ 6″ from the wall's left end, bottom 3′ off the floor, titled “Great Blue Heron”$/);
  assert.doesNotThrow(() => opens(s1, p));
  assert.throws(() => applyOps(scene, [{ op: "change_art", id: heron, w: 200 }], images), /bigger than Back wall/);

  const { scene: s2, lines: l2 } = applyOps(scene, [{ op: "arrange_wall", wall: "back" }], images);
  const back = s2.art.filter((x) => x.wall === "back").sort((x, y) => x.x - y.x);
  for (const w of back) assert.equal(w.y + w.h / 2, 60, `${w.title} centred at 60″`);
  const gaps = [back[0].x, back[1].x - (back[0].x + back[0].w), 120 - (back[1].x + back[1].w)];
  assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.02, `even gaps ${gaps}`);
  assert.equal(l2[0], "Back wall: 2 works centred 5′ off the floor, evenly spaced");

  const { scene: s3, lines: l3 } = applyOps(scene, [{ op: "remove_art", id: heron }], images);
  assert.equal(s3.art.length, 5);
  assert.equal(l3[0], "Take “Heron” off the wall");
  // Its image stays in the manifest the caller keeps; the scene just no longer hangs it.
  assert.doesNotThrow(() => opens(s3, p));
});

test("free-standing walls: added, hung on (by ref), moved, and only removed once empty; perimeter walls hide", () => {
  const { p, scene, images } = synced();
  const heron = scene.art[0].id;
  const { scene: s1, lines } = applyOps(scene, [
    { op: "add_wall", x: 0, z: 0, width: 60, name: "Divider", ref: "d" },
    { op: "change_art", id: heron, wall: "panel:@d", x: 10, y: 30 },
    { op: "change_wall", wall: "panel:@d", rotation: 45, x: 20 },
    { op: "change_wall", wall: "right", hidden: true },
  ], images);
  const panel = s1.booth.panels[0];
  assert.deepEqual([panel.name, panel.width, panel.x, panel.rotation], ["Divider", 60, 20, 45]);
  assert.equal(s1.art.find((x) => x.id === heron).wall, `panel:${panel.id}`);
  assert.equal(s1.booth.walls.right.enabled, false);
  assert.equal(lines[3], "Right wall: hidden");
  assert.doesNotThrow(() => opens(s1, p));
  assert.throws(() => applyOps(s1, [{ op: "remove_wall", wall: `panel:${panel.id}` }], images), /1 work hangs on Divider; move or remove it first/);
  const { scene: s2 } = applyOps(s1, [{ op: "remove_art", id: heron }, { op: "remove_wall", wall: `panel:${panel.id}` }], images);
  assert.deepEqual(s2.booth.panels, []);
  assert.throws(() => applyOps(scene, [{ op: "remove_wall", wall: "back" }], images), /hidden .* but not removed/);
  assert.throws(() => applyOps(scene, [{ op: "change_wall", wall: "back", width: 200 }], images), /at most 10′ wide/);
});

test("nothing is half-done: a bad op anywhere refuses the whole list, and says which and why", () => {
  const { scene, images } = synced();
  const before = JSON.stringify(scene);
  const cases = [
    [[{ op: "fly" }], /Op 1: there is no op "fly"/],
    [[{ op: "rename", name: "A", colour: "red" }], /Op 1 \(rename\): unknown field "colour"/],
    [[{ op: "add_furniture" }], /Op 1 \(add_furniture\) needs kind/],
    [[{ op: "add_furniture", kind: "sofa" }], /kind must be one of/],
    [[{ op: "add_furniture", kind: "chair", x: "left" }], /x must be a number/],
    [[{ op: "rename", name: "ok" }, { op: "change_furniture", id: "nope", x: 1 }], /Op 2: this booth has no furniture with id nope/],
    [[{ op: "change_furniture", id: "@t", x: 1 }], /nothing earlier in this list was given ref "t"/],
    [[{ op: "add_furniture", kind: "chair", width: 200 }], /a Chair is 4–96″ wide/],
    [[{ op: "set_booth", width: 20 }], /width must be at least 48/],
    [[{ op: "set_booth" }], /say what to change/],
    [[{ op: "change_art", id: scene.art[0].id, wall: "ceiling" }], /no wall "ceiling"/],
    [Array.from({ length: MAX_OPS + 1 }, () => ({ op: "rename", name: "x" })), /At most 50 ops/],
    [[], /at least one op/],
  ];
  for (const [ops, re] of cases) {
    const err = (() => { try { applyOps(scene, ops, images); } catch (e) { return e; } })();
    assert.ok(err instanceof SceneOpError, `${JSON.stringify(ops).slice(0, 80)} → SceneOpError`);
    assert.match(err.message, re);
  }
  assert.equal(JSON.stringify(scene), before, "the scene passed in is never changed");
  const err = (() => { try { applyOps(scene, [{ op: "rename", name: "x" }, { op: "fly" }], images); } catch (e) { return e; } })();
  assert.equal(err.index, 1);
});

test("too many pieces is refused in words, not by the validator", () => {
  const { scene, images } = synced();
  const ops = Array.from({ length: 25 }, (_, i) => ({ op: "add_furniture", kind: "stool", x: i - 12 }));
  assert.throws(() => applyOps(scene, ops, images), /at most 24 pieces of furniture/);
});

test("build: a new booth from a show, a size and ops, with columns for its placement", () => {
  const { scene, lines } = build({
    name: "Spring Fling",
    show: "artshow",
    size: "10x15",
    ops: [
      { op: "add_furniture", kind: "table6", x: 0, z: 40, ref: "t" },
      { op: "add_furniture", kind: "chair", x: 0, z: 15, rotation: 180 },
      { op: "change_furniture", id: "@t", x: -30 },
    ],
  });
  assert.equal(lines[0], "New 10 × 15 ft booth for indoor art show · panel walls and light bar, named “Spring Fling”");
  assert.equal(lines.length, 4);
  assert.equal(scene.assets, undefined);
  assert.equal(scene.booth.venue, "artshow");
  assert.equal(scene.booth.pedestals.length, 2);
  assert.deepEqual(fieldsOf(scene), { kind: "booth", name: "Spring Fling", format: FORMAT, width: 180, depth: 120, height: scene.booth.height, sizeUnit: "in" });
  assert.doesNotThrow(() => validateProject({ ...scene, assets: {} }));
  const plain = build();
  assert.equal(plain.scene.booth.width, 120);
  assert.throws(() => build({ show: "circus" }), /show must be one of/);
  assert.throws(() => build({ size: "9x9" }), /size must be one of/);
});

test("inches reads like a tape: feet and inches", () => {
  assert.deepEqual([inches(66), inches(8), inches(24), inches(0), inches(-30), inches(30.25)], ["5′ 6″", "8″", "2′", "0″", "−2′ 6″", "2′ 6.3″"]);
});

test("the bundle studio-api vendors runs on its own: no DOM, the same ops, the same results", async () => {
  execFileSync("npm", ["run", "-s", "bundle:scene"], { stdio: "pipe" });
  const bundle = await import(`../dist-scene/booth-scene.js?${Date.now()}`);
  assert.deepEqual(bundle.OP_NAMES, OP_NAMES);
  const { scene, images } = synced();
  const ops = [{ op: "set_booth", width: 180 }, { op: "arrange_wall", wall: "back", line: 58 }];
  const strip = (s) => JSON.stringify(s);
  assert.equal(strip(bundle.applyOps(scene, ops, images).scene), strip(applyOps(scene, ops, images).scene));
  assert.ok(new bundle.SceneOpError("x") instanceof Error);
});

test("a blank booth (no art, no furniture list) takes ops too", () => {
  const p = blankProject();
  delete p.booth.pedestals;
  const { scene } = applyOps(sceneOf(p), [{ op: "add_furniture", kind: "pedestal" }]);
  assert.equal(scene.booth.pedestals.length, 1);
  assert.equal(scene.booth.pedestals[0].kind, undefined, "a pedestal is stored the way the app stores one");
});

// ---------------------------------------------------------------- the show floor

test("a show floor from a spec: venue, booth blocks, an entrance, a stage, exhibitors and my booth", () => {
  const { p, scene, images } = synced();
  const { scene: s1, lines } = applyOps(scene, [
    { op: "start_floor", venue: "indoor", width: 1440, depth: 960, drape: "#1F2226" },
    { op: "add_booths", count: 16, perRow: 8, x: 120, y: 120, backToBack: true, aisle: 120 },
    { op: "add_booths", count: 6, perRow: 6, w: 240, x: 120, y: 600, start: 201, style: "hardwall" },
    { op: "add_floor_piece", kind: "door", x: 720, y: 954, w: 192, text: "Main entrance" },
    { op: "add_floor_piece", kind: "stage", x: 1260, y: 240, rot: 90, ref: "stage" },
    { op: "change_floor_piece", piece: "@stage", y: 300 },
    { op: "set_exhibitor", number: 105, name: "Ada Pottery", status: "sold" },
    { op: "mark_my_booth", number: 112 },
  ], images);
  const h = s1.hall;
  assert.deepEqual(h.venue, { kind: "indoor", width: 1440, depth: 960, drape: "#1f2226" });
  const booths = h.items.filter((x) => x.kind === "booth");
  assert.equal(booths.length, 22);
  assert.deepEqual(booths.slice(0, 16).map((b) => b.number), Array.from({ length: 16 }, (_, k) => 101 + k));
  assert.deepEqual(booths.slice(16).map((b) => [b.number, b.w, b.style]), [201, 202, 203, 204, 205, 206].map((n) => [n, 240, "hardwall"]));
  assert.equal(booths[0].rot, 180, "back to back: the first row faces the back");
  assert.equal(h.items.find((x) => x.kind === "stage").y, 300);
  assert.deepEqual(h.booths[105], { name: "Ada Pottery", status: "sold" });
  assert.equal(h.mine, 112);
  assert.deepEqual(lines.slice(0, 3), [
    "Start an empty floor: indoor hall, 120′ × 80′",
    "Add 16 booths 10′ × 10′, numbered 101–116, 8 to a row, back to back",
    "Add 6 booths 20′ × 10′, numbered 201–206, in one row",
  ]);
  assert.equal(lines[3], "Add Entrance “Main entrance” (16′ × 1′) at 60′ across, 79′ 6″ from the back");
  assert.equal(lines[6], "Booth 105: “Ada Pottery”, sold");
  assert.equal(lines[7], "Booth 112 is mine");
  assert.doesNotThrow(() => opens(s1, p));
  // describe reads it back: booths by number with their exhibitor, the other pieces, my booth.
  const d = describe(s1, images);
  assert.equal(d.floor.mine, 112);
  assert.deepEqual(d.floor.counts, { booths: 22, other: 2 });
  assert.deepEqual(d.floor.booths.find((b) => b.number === 105), { number: 105, id: booths[4].id, x: booths[4].x, y: booths[4].y, w: 120, d: 120, rot: 180, status: "sold", exhibitor: "Ada Pottery" });
  assert.match(d.floor.frame, /back-left corner/);
  assert.equal(describe(scene, images).floor, null, "no floor, said so");
});

test("floor pieces move, turn, restyle and leave; a booth takes its exhibitor and my-booth mark with it", () => {
  const { p, scene, images } = synced();
  const { scene: s1 } = applyOps(scene, [
    { op: "start_floor", width: 1200, depth: 600 },
    { op: "add_booths", count: 4, x: 0, y: 0 },
    { op: "set_exhibitor", number: 102, name: "Heron Prints" },
    { op: "mark_my_booth", number: 102 },
  ], images);
  const { scene: s2, lines } = applyOps(s1, [
    { op: "change_floor_piece", piece: "#103", x: 600, rot: 90, style: "tent" },
    { op: "remove_floor_piece", piece: "#102" },
  ], images);
  const b103 = s2.hall.items.find((x) => x.number === 103);
  assert.deepEqual([b103.x, b103.rot, b103.style], [600, 90, "tent"]);
  assert.equal(s2.hall.items.some((x) => x.number === 102), false);
  assert.equal(s2.hall.booths[102], undefined);
  assert.equal(s2.hall.mine, undefined);
  assert.deepEqual(lines, ["Booth 103: to 50′ across, 5′ from the back, turned to 90°, canopy tent", "Remove Booth 102"]);
  assert.doesNotThrow(() => opens(s2, p));
});

test("a grid plan (the hall planner's) becomes pieces at the first floor op, its sales kept by number", () => {
  const { p, scene, images } = synced();
  const withGrid = { ...scene, hall: { ...newHall(), booths: { 103: { name: "Grid Seller", status: "held" } } } };
  assert.equal(describe(withGrid, images).floor.counts.booths, 16);
  const { scene: s1 } = applyOps(withGrid, [{ op: "add_floor_piece", kind: "column", x: 30, y: 30 }], images);
  assert.equal(s1.hall.items.length, 17);
  assert.equal(s1.hall.booths[103].name, "Grid Seller");
  assert.doesNotThrow(() => opens(s1, p));
  // A floor with pieces is only started again when asked; then sales stay by number.
  assert.throws(() => applyOps(s1, [{ op: "start_floor", width: 1200, depth: 600 }], images), /already has a show floor; say replace: true/);
  const { scene: s2 } = applyOps(s1, [{ op: "start_floor", template: "convention", replace: true }], images);
  assert.equal(s2.hall.booths[103].name, "Grid Seller");
  assert.ok(s2.hall.items.length > 0);
  assert.doesNotThrow(() => opens(s2, p));
});

test("floor ops refuse what the floor can't take, in words", () => {
  const { scene, images } = synced();
  const floor = applyOps(scene, [{ op: "start_floor", width: 1200, depth: 600 }, { op: "add_booths", count: 2, x: 0, y: 0 }], images).scene;
  const cases = [
    [scene, [{ op: "add_booths", count: 2, x: 0, y: 0 }], /no show floor yet; start one with start_floor/],
    [scene, [{ op: "start_floor" }], /give width and depth, or a template/],
    [floor, [{ op: "add_floor_piece", kind: "booth", number: 102, x: 0, y: 0 }], /booth 102 is already on the floor/],
    [floor, [{ op: "add_floor_piece", kind: "stage", number: 5, x: 0, y: 0 }], /only a booth has a number or a style/],
    [floor, [{ op: "change_floor_piece", piece: "#999", x: 1 }], /no booth 999/],
    [floor, [{ op: "set_exhibitor", number: 999, name: "X" }], /no booth 999/],
    [floor, [{ op: "mark_my_booth", number: 999 }], /no booth 999/],
    [floor, [{ op: "add_floor_piece", kind: "moat", x: 0, y: 0 }], /kind must be one of/],
    [floor, [{ op: "add_booths", count: 2401, x: 0, y: 0 }], /count must be at most 600/],
  ];
  for (const [sc, ops, re] of cases) assert.throws(() => applyOps(sc, ops, images), re, JSON.stringify(ops));
  // A start below the floor's numbers carries on past them rather than doubling a number.
  const more = applyOps(floor, [{ op: "add_booths", count: 2, x: 0, y: 300, start: 101 }], images).scene;
  assert.deepEqual(more.hall.items.map((x) => x.number), [101, 102, 103, 104]);
});

test("fit_floor grows the venue round pieces placed past its edge; the app's validator takes it", () => {
  const { p, scene, images } = synced();
  const { scene: s1, lines } = applyOps(scene, [
    { op: "start_floor", width: 600, depth: 600 },
    { op: "add_booths", count: 10, x: 0, y: 0 },
    { op: "fit_floor" },
  ], images);
  assert.ok(s1.hall.venue.width >= 1200, `${s1.hall.venue.width}`);
  assert.match(lines[2], /^Grow the floor to/);
  assert.doesNotThrow(() => opens(s1, p));
});

test("a look and Make it beautiful, by name: what the Lighting tab's buttons do, on a card", () => {
  const { p, scene, images } = synced();
  // A look sets the environment, the room light and every spotlight together.
  const { scene: s1, lines: l1 } = applyOps(scene, [{ op: "apply_look", look: "evening" }], images);
  assert.equal(s1.booth.envPreset, "home");
  assert.equal(s1.ambient, 0.8);
  assert.ok(s1.lights.length && s1.lights.every((l) => l.kelvin === 3000 && l.power === 120));
  assert.equal(l1[0], "Light it as Warm evening");
  assert.doesNotThrow(() => opens(s1, p));
  assert.throws(() => applyOps(scene, [{ op: "apply_look", look: "neon" }], images), /look must be one of gallery, hall, fair, evening/);
  assert.throws(() => applyOps(scene, [{ op: "apply_look" }], images), SceneOpError);

  // Make it beautiful: the venue's look, every wall hung on the 60″ line, the lights on the work.
  const { scene: s2, lines: l2 } = applyOps(scene, [{ op: "make_beautiful" }], images);
  assert.equal(s2.booth.envPreset, "studio", "an outdoor booth with no canopy is shown in gallery white");
  for (const w of s2.art.filter((a) => (a.face || "inside") === "inside")) assert.equal(w.y + w.h / 2, 60, `${w.title} centred at 60″`);
  assert.ok(s2.lights.length >= 1 && s2.lights.length <= 4);
  for (const l of s2.lights) assert.ok(Math.abs(l.x) <= 60 && Math.abs(l.z) <= 60, "every light inside the footprint");
  assert.match(l2[0], /^Make it beautiful: Gallery white, \d walls? hung evenly, \d spotlights? aimed at the work$/);
  assert.doesNotThrow(() => opens(s2, p));

  // A look of its own, and an art-show booth that leaves its white hall for a photographed sky.
  const { scene: s3, lines: l3 } = applyOps(scene, [{ op: "set_booth", venue: "artshow" }, { op: "make_beautiful", look: "fair" }], images);
  assert.equal(s3.booth.envPreset, "artfair");
  assert.match(l3[1], /^Make it beautiful: Outdoor fair, .*; the white hall goes, under the photographed sky$/);
  assert.doesNotThrow(() => opens(s3, p));

  // An empty booth has nothing to hang or light: the look alone, said plainly.
  const empty = sceneOf(blankProject());
  const { lines: l4 } = applyOps(empty, [{ op: "make_beautiful" }], []);
  assert.equal(l4[0], "Make it beautiful: Gallery white, nothing hung to space");
  // Work that hangs beside a label is left as it hangs, and the card says why rather than "nothing hung".
  const labelled = { ...scene, art: scene.art.map((a, n) => (n % 2 ? a : { ...a, kind: "label" })) };
  assert.match(applyOps(labelled, [{ op: "make_beautiful" }], images).lines[0], /^Make it beautiful: Gallery white, no wall respaced \(a wall carrying a sign or label is left as it hangs\), \d spotlights? aimed at the work$/);
  // A scene that came without its lights is refused in words, never a crash.
  const { lights: _l, ...unlit } = scene;
  assert.throws(() => applyOps(unlit, [{ op: "apply_look", look: "gallery" }], images), SceneOpError);
});

test("the lighting by hand: described as the Lighting tab shows it, set as its sliders set it", () => {
  const { p, scene, images } = synced();
  // A new booth is in no look: the neutral studio, with the room light and spotlights it starts with.
  assert.deepEqual(describe(scene, images).lighting, {
    look: null, environment: "Studio · neutral", ambient: 1.25,
    spotlights: [{ kelvin: 4000, power: 75 }, { kelvin: 4000, power: 75 }],
  });
  // A look is named while every value still matches it, and in none once one is changed by hand.
  const { scene: s1 } = applyOps(scene, [{ op: "apply_look", look: "evening" }], images);
  assert.equal(describe(s1, images).lighting.look, "evening");
  const { scene: s2, lines } = applyOps(s1, [{ op: "set_lighting", ambient: 0.6, kelvin: 2700 }], images);
  assert.equal(lines[0], "Light it: ambient 0.6; both spotlights at 2700 K");
  assert.equal(s2.ambient, 0.6);
  assert.ok(s2.lights.every((l) => l.kelvin === 2700 && l.power === 120), "brightness left as it was");
  assert.deepEqual(describe(s2, images).lighting, {
    look: null, environment: "Home · interior", ambient: 0.6,
    spotlights: [{ kelvin: 2700, power: 120 }, { kelvin: 2700, power: 120 }],
  });
  assert.doesNotThrow(() => opens(s2, p));
  const { lines: l3 } = applyOps(s1, [{ op: "set_lighting", power: 150.4, kelvin: 3500 }], images);
  assert.equal(l3[0], "Light it: both spotlights at 3500 K, brightness 150");
  // On the sliders' own steps (0.05, 100 K, 5), so the tab shows what the card says.
  const { scene: s5, lines: l5 } = applyOps(s1, [{ op: "set_lighting", ambient: 0.62, kelvin: 3250, power: 92 }], images);
  assert.equal(l5[0], "Light it: ambient 0.6; both spotlights at 3300 K, brightness 90");
  assert.deepEqual([s5.ambient, s5.lights[0].kelvin, s5.lights[0].power], [0.6, 3300, 90]);

  // A look is lost to any of its values changed by hand, the horizon as much as a light.
  assert.equal(describe({ ...s1, booth: { ...s1.booth, horizon: "open" } }, images).lighting.look, null);

  // A hidden spotlight is listed as hidden, changed with the rest, and the card says so.
  const one = { ...scene, lights: [{ ...scene.lights[0], on: false }] };
  assert.deepEqual(describe(one, images).lighting.spotlights, [{ kelvin: 4000, power: 75, hidden: true }]);
  assert.equal(applyOps(one, [{ op: "set_lighting", power: 90 }], images).lines[0], "Light it: the spotlight (hidden) at brightness 90");
  const two = { ...scene, lights: [scene.lights[0], { ...scene.lights[1], on: false }] };
  assert.equal(applyOps(two, [{ op: "set_lighting", kelvin: 2700 }], images).lines[0], "Light it: both spotlights (1 hidden) at 2700 K");

  // An art-show booth's light bar: described on the tab's own scale, and set on it.
  const { scene: show } = applyOps(scene, [{ op: "set_booth", venue: "artshow" }], images);
  assert.deepEqual(describe(show, images).lighting.lightBar, { on: true, kelvin: 3500, brightness: 50 });
  const { scene: s4, lines: l4 } = applyOps(show, [{ op: "set_lighting", barKelvin: 3000, barBrightness: 40 }], images);
  assert.equal(l4[0], "Light it: the light bar at 3000 K, brightness 40");
  assert.deepEqual([s4.booth.lightBar.kelvin, s4.booth.lightBar.power], [3000, 6.4]);
  assert.deepEqual(describe(s4, images).lighting.lightBar, { on: true, kelvin: 3000, brightness: 40 });
  assert.doesNotThrow(() => opens(s4, p));
  // Switched off and on, as the tab's checkbox does; a change to a bar that stays off says so.
  const { scene: off, lines: l6 } = applyOps(s4, [{ op: "set_lighting", barOn: false }], images);
  assert.equal(l6[0], "Light it: the light bar switched off");
  assert.equal(describe(off, images).lighting.lightBar.on, false);
  assert.equal(applyOps(off, [{ op: "set_lighting", barKelvin: 2700 }], images).lines[0], "Light it: the light bar (switched off) at 2700 K");
  assert.equal(applyOps(off, [{ op: "set_lighting", barOn: true, barBrightness: 60 }], images).lines[0], "Light it: the light bar switched on at brightness 60");
  assert.equal(describe(scene, images).lighting.lightBar, undefined, "an outdoor booth has no bar");
  assert.throws(() => applyOps(scene, [{ op: "set_lighting", barKelvin: 3000 }], images), /no light bar; it comes with an art-show booth/);

  // Refused by name, and nothing written: nothing to change, past a slider's end, no spotlights to set.
  assert.throws(() => applyOps(scene, [{ op: "set_lighting" }], images), /set_lighting\): say what to change/);
  assert.throws(() => applyOps(scene, [{ op: "set_lighting", kelvin: 9000 }], images), /kelvin must be at most 6500/);
  assert.throws(() => applyOps(scene, [{ op: "set_lighting", ambient: -1 }], images), /ambient must be at least 0/);
  const dark = { ...scene, lights: [] };
  assert.throws(() => applyOps(dark, [{ op: "set_lighting", power: 100 }], images), /no spotlights\. make_beautiful adds them, aimed at the work hanging on its walls/);
  assert.equal(applyOps(dark, [{ op: "set_lighting", ambient: 2 }], images).lines[0], "Light it: ambient 2");
});

test("set_exhibitor lets go of a booth's place on the accepted list when the name changes, not otherwise", () => {
  const { scene, images } = synced();
  const { scene: s1 } = applyOps(scene, [
    { op: "start_floor", venue: "indoor", width: 1440, depth: 960 },
    { op: "add_booths", count: 4, perRow: 4, x: 120, y: 120 },
  ], images);
  s1.hall.roster = [{ id: "r-ash", name: "Ash Rowan" }];
  s1.hall.booths[101] = { name: "Ash Rowan", who: "r-ash" };
  s1.hall.booths[102] = { name: "Ash Rowan", who: "r-ash" };
  const { scene: s2 } = applyOps(s1, [
    { op: "set_exhibitor", number: 101, note: "Needs power" },
    { op: "set_exhibitor", number: 102, name: "Bea Hale" },
  ], images);
  assert.equal(s2.hall.booths[101].who, "r-ash", "a note is not a new exhibitor");
  assert.equal(s2.hall.booths[102].who, undefined, "a new name is someone else");
  const { scene: s3 } = applyOps(s2, [{ op: "set_exhibitor", number: 101, name: "" }], images);
  assert.equal(s3.hall.booths[101].who, undefined, "no exhibitor, no place on the list");
});
