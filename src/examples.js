// Three finished example booths (DEMO_PHASE.md, task A7): what the guided
// booth makes, open in one tap, for an artist who wants to see the end before
// starting — and for a demonstration on a phone at a show, with no pictures of
// one's own to hand and no network.
//
// Each is built in code from the same pieces an artist's booth is: Quick
// start's booth, a wall layout and a panel colour (src/wall-layouts.js), the
// works hung at their widths (src/hang.js) and Make it beautiful
// (src/polish.js). So an example is an ordinary project afterwards: every
// wall, work and light can be changed, and it saves and backs up like any
// other. The works' pictures are drawn in the browser the first time an
// example opens — fields of colour on a canvas, never image files, because
// the app must run with `public/assets` empty — and live in the project's
// `assets` like an upload.
//
// The specs and the building are pure: `buildExample(key, paint)` takes the
// painter as an argument, so tests build every example in Node with a stub.
// `paintWork` is the browser's painter. No names of real people or shows.
import { FURNITURE, constrainPedestal, uid } from "./model.js";
import { quickStart } from "./quickstart.js";
import { applyWallLayout } from "./wall-layouts.js";
import { hangNew } from "./hang.js";
import { polish } from "./polish.js";

/**
 * A work: its title, its width and height in inches as it hangs, its medium,
 * how its picture is painted (`style`) and the colours it is painted from.
 * Styles: "fields" (stacked soft-edged blocks), "horizon" (a sky over land,
 * the photographer's), "bands" (vertical stripes), "orb" (a disc on a ground).
 */
const w = (title, width, height, medium, style, colors) => ({ title, width, height, medium, style, colors });

export const EXAMPLES = Object.freeze({
  painter: {
    label: "A painter's 10 × 10 tent",
    short: "Painter's tent",
    blurb: "An outdoor fair: canopy, grey walls, nine paintings.",
    name: "Example · painter's tent",
    booth: { show: "artfair", size: "10x10", furniture: ["chair", "bin"] },
    layout: "u",
    color: "#8b8e92",
    works: [
      w("Harbour, late", 36, 48, "Oil on canvas", "fields", ["#1e3a5f", "#d98c3f", "#f2d7a6"]),
      w("Low tide", 30, 30, "Oil on canvas", "fields", ["#3d6b73", "#a9c6c2", "#e8e1cf"]),
      w("Orchard", 36, 48, "Oil on canvas", "fields", ["#5a6b2f", "#c9a443", "#efe6c5"]),
      w("Red barn study", 20, 24, "Oil on panel", "fields", ["#8e2b22", "#d7b98e", "#3b3a36"]),
      w("Morning field", 24, 20, "Oil on panel", "horizon", ["#9cc3e0", "#f6e7b4", "#6f8f3a"]),
      w("Dune grass", 20, 24, "Oil on panel", "bands", ["#d8c290", "#7f8f5a", "#f1ead6"]),
      w("Night swim", 20, 24, "Oil on panel", "orb", ["#14213d", "#e9c46a"]),
      w("Fog bank", 24, 20, "Oil on panel", "horizon", ["#c9d1d6", "#e7e5df", "#7d8a8f"]),
      w("Second light", 20, 24, "Oil on panel", "fields", ["#e76f51", "#f4a261", "#2a9d8f"]),
    ],
  },
  photographer: {
    label: "A photographer's panel booth",
    short: "Photographer's booth",
    blurb: "An indoor show: white panels, ten framed prints.",
    name: "Example · photographer's booth",
    booth: { show: "artshow", size: "10x10", furniture: ["chair"] },
    layout: "u",
    color: "#f4f3f0",
    works: [
      w("Salt flats", 40, 27, "Archival pigment print", "horizon", ["#bcd4e6", "#f1f1ee", "#d9d2c3"]),
      w("Canyon rim", 30, 20, "Archival pigment print", "horizon", ["#f2a65a", "#f7d9a8", "#8c4a2f"]),
      w("Blue hour", 30, 20, "Archival pigment print", "horizon", ["#26355d", "#6e7fb3", "#1b1f2e"]),
      w("Pier", 24, 16, "Archival pigment print", "horizon", ["#a7c4d4", "#e9eef0", "#4b5d67"]),
      w("Snowline", 24, 16, "Archival pigment print", "horizon", ["#dfe8ef", "#ffffff", "#7b8b97"]),
      w("Prairie storm", 24, 16, "Archival pigment print", "horizon", ["#4f5d6b", "#9aa5ae", "#a88d4f"]),
      w("Lighthouse", 16, 24, "Archival pigment print", "orb", ["#e9ecef", "#c0392b"]),
      w("Kelp", 16, 24, "Archival pigment print", "bands", ["#264653", "#2a9d8f", "#8ab17d"]),
      w("Desert road", 24, 16, "Archival pigment print", "horizon", ["#f4d6a0", "#f9ecd2", "#b5835a"]),
      w("Rain, city", 24, 16, "Archival pigment print", "fields", ["#3a3f47", "#8d99ae", "#edf2f4"]),
    ],
  },
  pedestals: {
    label: "A 10 × 20 with pedestals",
    short: "10 × 20 with pedestals",
    blurb: "A double indoor booth: tan panels, three pedestals, twelve works.",
    name: "Example · 10 × 20 with pedestals",
    booth: { show: "artshow", size: "10x20", furniture: ["table6", "chair"] },
    layout: "u",
    color: "#c9b593",
    pedestals: [
      { fx: -0.12, fz: 0.05 },
      { fx: 0.1, fz: -0.12 },
      { fx: 0.3, fz: 0.12 },
    ],
    works: [
      w("Tidepool I", 48, 36, "Acrylic on canvas", "fields", ["#0f4c5c", "#5f9ea0", "#e9d8a6"]),
      w("Tidepool II", 48, 36, "Acrylic on canvas", "fields", ["#9b2226", "#ca6702", "#e9d8a6"]),
      w("Sunflower", 30, 30, "Acrylic on canvas", "orb", ["#283618", "#ffb703"]),
      w("Window", 24, 30, "Acrylic on panel", "bands", ["#f1faee", "#a8dadc", "#457b9d"]),
      w("Coast road", 36, 24, "Acrylic on panel", "horizon", ["#90e0ef", "#fefae0", "#606c38"]),
      w("Market", 24, 30, "Acrylic on panel", "fields", ["#bc4749", "#f2e8cf", "#386641"]),
      w("Green hour", 24, 30, "Acrylic on panel", "fields", ["#2d6a4f", "#95d5b2", "#d8f3dc"]),
      w("Kiln", 24, 24, "Acrylic on panel", "orb", ["#3c1518", "#d58936"]),
      w("Shoreline", 36, 24, "Acrylic on panel", "horizon", ["#caf0f8", "#ffffff", "#e9c46a"]),
      w("Quarry", 24, 30, "Acrylic on panel", "bands", ["#6c757d", "#ced4da", "#343a40"]),
      w("Study, left", 16, 20, "Acrylic on paper", "fields", ["#ffcad4", "#f4acb7", "#9d8189"]),
      w("Study, right", 16, 20, "Acrylic on paper", "fields", ["#cdb4db", "#bde0fe", "#a2d2ff"]),
    ],
  },
});
export const EXAMPLE_KEYS = Object.freeze(Object.keys(EXAMPLES));

/**
 * The size a work's picture is drawn at, in pixels: the long side 640, its
 * shape the work's. Small enough that nine pictures are a few hundred KB in
 * the project, sharp enough for the walls on any screen and in a 4096 px
 * export of the whole booth.
 */
export const PAINT_LONG = 640;
export const paintSize = (work) => {
  const s = PAINT_LONG / Math.max(work.width, work.height);
  return { width: Math.round(work.width * s), height: Math.round(work.height * s) };
};

/**
 * Build an example. `paint(work)` returns the picture as an asset —
 * `{ data, width, height, thumb? }`, data a PNG or JPEG data URL — and is
 * called once a work. Returns a new project, or null for a key that is not
 * an example.
 * @param {string} key
 * @param {(work: any) => { data: string, width: number, height: number, thumb?: string }} paint
 */
export function buildExample(key, paint) {
  const spec = EXAMPLES[key];
  if (!spec) return null;
  const p = quickStart({ ...spec.booth, name: spec.name });
  applyWallLayout(p, spec.layout);
  p.booth.color = spec.color;
  for (const at of spec.pedestals || []) {
    const { label, ...size } = FURNITURE.pedestal;
    p.booth.pedestals.push(constrainPedestal(p, { id: uid(), name: label, ...size, x: Math.round(at.fx * p.booth.width), z: Math.round(at.fz * p.booth.depth), rotation: 0 }));
  }
  const pictures = spec.works.map((work) => {
    const id = uid();
    p.assets[id] = { ...paint(work), name: work.title, role: "artwork" };
    return { asset: id, width: work.width };
  });
  const placed = hangNew(p, pictures);
  // hangNew titles a work from its asset's name and takes its height from
  // the picture's shape, which a canvas of whole pixels rounds by a few
  // thousandths of an inch; the spec's own height and medium go back on.
  placed.forEach((a, i) => {
    const work = spec.works[i];
    a.medium = work.medium;
    a.y = Math.max(0, +(a.y + (a.h - work.height) / 2).toFixed(3));
    a.h = work.height;
  });
  polish(p);
  return p;
}

// ------------------------------------------------------------ the painter

/** A small, repeatable random sequence, so an example looks the same every time. */
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * The browser's painter: a work's picture drawn on a canvas from its colours,
 * as a JPEG data URL with a thumbnail. Never called in Node.
 * @param {{ title: string, width: number, height: number, style: string, colors: string[] }} work
 */
export function paintWork(work) {
  const { width, height } = paintSize(work);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  const rnd = seeded(work.title);
  const [a, b, c = b] = work.colors;
  g.fillStyle = a;
  g.fillRect(0, 0, width, height);
  if (work.style === "horizon") {
    const line = height * (0.45 + rnd() * 0.2);
    const sky = g.createLinearGradient(0, 0, 0, line);
    sky.addColorStop(0, a);
    sky.addColorStop(1, b);
    g.fillStyle = sky;
    g.fillRect(0, 0, width, line);
    const land = g.createLinearGradient(0, line, 0, height);
    land.addColorStop(0, c);
    land.addColorStop(1, shade(c, -0.35));
    g.fillStyle = land;
    g.fillRect(0, line, width, height - line);
  } else if (work.style === "bands") {
    const n = 3 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      g.fillStyle = work.colors[i % work.colors.length];
      g.globalAlpha = 0.75 + rnd() * 0.25;
      const x = (i / n) * width;
      g.fillRect(x, 0, width / n + 1, height);
    }
    g.globalAlpha = 1;
  } else if (work.style === "orb") {
    g.fillStyle = b;
    g.filter = `blur(${Math.round(width / 60)}px)`;
    g.beginPath();
    g.arc(width * (0.4 + rnd() * 0.2), height * (0.35 + rnd() * 0.2), Math.min(width, height) * (0.22 + rnd() * 0.1), 0, Math.PI * 2);
    g.fill();
    g.filter = "none";
  } else {
    // Fields: two or three soft-edged blocks on the ground colour.
    const blocks = work.colors.slice(1);
    const pad = width * 0.08;
    let y = height * 0.07;
    const room = height - 2 * y;
    blocks.forEach((col, i) => {
      const hgt = room * (i === blocks.length - 1 ? 1 - 0.55 * (blocks.length - 1) / blocks.length : 0.5 / blocks.length + rnd() * 0.1);
      g.fillStyle = col;
      g.filter = `blur(${Math.max(2, Math.round(width / 90))}px)`;
      g.fillRect(pad, y, width - 2 * pad, Math.max(4, hgt - height * 0.03));
      y += hgt;
    });
    g.filter = "none";
  }
  // A little grain, so a wall of them reads as paint and paper, not plastic.
  const grain = g.getImageData(0, 0, width, height);
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = (rnd() - 0.5) * 14;
    grain.data[i] += n;
    grain.data[i + 1] += n;
    grain.data[i + 2] += n;
  }
  g.putImageData(grain, 0, 0);
  const data = canvas.toDataURL("image/jpeg", 0.86);
  const t = document.createElement("canvas");
  const ts = 256 / Math.max(width, height);
  t.width = Math.max(1, Math.round(width * ts));
  t.height = Math.max(1, Math.round(height * ts));
  t.getContext("2d").drawImage(canvas, 0, 0, t.width, t.height);
  return { data, width, height, thumb: t.toDataURL("image/jpeg", 0.72) };
}

/** A hex colour lightened (+) or darkened (−) by a fraction. */
function shade(hex, by) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by)));
  return `rgb(${ch(n >> 16)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
}
