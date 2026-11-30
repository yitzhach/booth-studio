// The guided share step's picture (src/picture.js, DEMO_PHASE.md task A6):
// the size each device draws and the name that says it is a rendering.
import test from "node:test";
import assert from "node:assert/strict";
import { PICTURE_LONG, PICTURE_LONG_FALLBACK, PICTURE_LONG_TOUCH, pictureName, pictureSizes } from "../src/picture.js";

test("a computer draws the hero set's 4096 px, then 2048 px if that fails", () => {
  assert.deepEqual(pictureSizes(), [PICTURE_LONG, PICTURE_LONG_FALLBACK]);
  assert.deepEqual(pictureSizes({ touch: false, max: 16384 }), [4096, 2048]);
});

test("a phone or tablet draws a smaller picture first", () => {
  assert.deepEqual(pictureSizes({ touch: true }), [PICTURE_LONG_TOUCH, PICTURE_LONG_FALLBACK]);
  assert.ok(PICTURE_LONG_TOUCH < PICTURE_LONG);
});

test("never larger than the graphics card can draw, and no size tried twice", () => {
  assert.deepEqual(pictureSizes({ max: 3000 }), [3000, 2048]);
  assert.deepEqual(pictureSizes({ max: 2048 }), [2048]);
  assert.deepEqual(pictureSizes({ touch: true, max: 1024 }), [1024]);
});

test("the name says rendering and is safe as a file name", () => {
  assert.equal(pictureName("Red Dot booth 214"), "Red-Dot-booth-214-rendering.png");
  assert.equal(pictureName("10 × 10 fair tent"), "10-10-fair-tent-rendering.png");
  assert.equal(pictureName(""), "booth-rendering.png");
  assert.equal(pictureName("///"), "booth-rendering.png");
  assert.equal(pictureName(undefined), "booth-rendering.png");
  assert.match(pictureName("x".repeat(300)), /^x{80}-rendering\.png$/);
  for (const n of ["a/b\\c:d*e?f", "Ünïcödé 🎨", "  spaced  "]) assert.match(pictureName(n), /^[A-Za-z0-9-]+-rendering\.png$/);
});
