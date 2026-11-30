// The guided share step's picture (DEMO_PHASE.md, task A6): the hero set's
// Front shot (src/polish.js heroShots) as one PNG, sized for the device it is
// made on and named so that whoever receives it knows it is a rendering, not
// a photograph of a booth that stands somewhere.
//
// Pure: the sizes and the name. src/actions/export.js `save-picture` renders
// it. Kept out of src/polish.js because that module is bundled for the
// platform and compared byte for byte (DEMO_PHASE.md → Constraints).

/** A computer's picture: the hero set's own size. */
export const PICTURE_LONG = 4096;
/**
 * A phone's or a tablet's. A 4096 px render asks a phone for a drawing
 * buffer of nine and a half million pixels and a PNG of tens of megabytes it
 * then has to hold while the share sheet opens; 2560 px is still sharper
 * than any phone screen and any post, and is drawn in a fraction of the time.
 */
export const PICTURE_LONG_TOUCH = 2560;
/** The size tried once more when the first one fails, as the Export tab advises. */
export const PICTURE_LONG_FALLBACK = 2048;

/**
 * The sizes to try, largest first: the one this device should draw, held to
 * what its graphics card can draw at all, then the fallback when it is
 * smaller. `touch` is a phone or a tablet (a coarse pointer); `max` the
 * renderer's largest texture, or 0 when it is not known.
 * @param {{ touch?: boolean, max?: number }} [device]
 * @returns {number[]}
 */
export function pictureSizes({ touch = false, max = 0 } = {}) {
  const want = touch ? PICTURE_LONG_TOUCH : PICTURE_LONG;
  const first = max > 0 ? Math.min(want, max) : want;
  return first > PICTURE_LONG_FALLBACK ? [first, PICTURE_LONG_FALLBACK] : [first];
}

/**
 * The file's name: the booth's name made safe for a file system, then
 * "rendering", so a picture sent on, posted or printed still says what it is.
 * @param {string} name the project's name
 */
export function pictureName(name) {
  const safe = String(name || "")
    .replace(/[^a-z0-9-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  return `${safe || "booth"}-rendering.png`;
}
