// The accepted list (DEMO_PHASE.md, task B2): the spreadsheet a show
// director already keeps of the artists who got in, read as records the
// floor can place (src/assign.js).
//
// Directors export it from whatever took the applications, so the columns
// are never named the same way twice: `guessColumns` reads the header row
// for a name (Name, Artist, Business, or First and Last joined), a medium
// (Medium, Category, Discipline), a jury score, and whether they asked for a
// corner or a double, and the import shows its guess to be corrected.
//
// Pure. `parseCSV` reads what spreadsheets write: quoted fields holding
// commas, quotes and line breaks, a byte-order mark, CRLF or LF.

// The list's limit is the plan's (src/hall.js validates it there, where the
// platform runs it too), so the two can never disagree.
import { MAX_ROSTER, csvCell } from "./hall.js";
export { MAX_ROSTER, csvCell };
/** The longest name kept, as a booth's exhibitor name in src/hall.js. */
export const MAX_NAME = 120;

/**
 * Rows of cells from CSV text. Commas or semicolons, whichever the header
 * row has more of outside quotes (a European spreadsheet writes semicolons).
 * Empty lines are dropped.
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCSV(text) {
  const s = String(text || "").replace(/^\uFEFF/, "");
  const firstLine = s.slice(0, s.search(/\r?\n|$/));
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) row.push(cell), (cell = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) row.push(cell), rows.push(row);
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

const norm = (h) => String(h || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Header words for each field, in the order they win. */
const WORDS = {
  name: ["name", "artist name", "artist", "exhibitor", "exhibitor name", "business name", "business", "studio name", "company"],
  first: ["first name", "first", "given name"],
  last: ["last name", "last", "surname", "family name"],
  medium: ["medium", "category", "discipline", "media", "medium category", "art category"],
  score: ["score", "jury score", "average score", "avg score", "rating", "total score", "jury"],
  corner: ["corner", "corner request", "wants corner", "corner booth", "booth type", "booth request"],
  double: ["double", "double booth", "booth size", "size"],
  note: ["note", "notes", "comments", "comment"],
};

/**
 * Which column holds what: each field's column index, or -1. A header
 * matching a field's words exactly wins; then one that contains them. A
 * column is used once.
 * @param {string[]} header
 * @returns {{ name: number, first: number, last: number, medium: number, score: number, corner: number, double: number, note: number }}
 */
export function guessColumns(header) {
  const cols = (header || []).map(norm);
  const used = new Set();
  const out = /** @type {any} */ ({});
  const take = (field, test) => {
    if (out[field] >= 0) return;
    for (const w of WORDS[field]) {
      const i = cols.findIndex((c, j) => !used.has(j) && test(c, w));
      if (i >= 0) {
        out[field] = i;
        used.add(i);
        return;
      }
    }
  };
  for (const f of Object.keys(WORDS)) out[f] = -1;
  // Exact first for every field, then "contains", so "Artist name" is never
  // taken by a looser word of another field before its own exact match.
  for (const f of Object.keys(WORDS)) take(f, (c, w) => c === w);
  for (const f of Object.keys(WORDS)) take(f, (c, w) => w.length > 3 && c.includes(w));
  // A name column beats first and last; without one, both are joined.
  if (out.name >= 0) out.first = out.last = -1;
  return out;
}

const yes = (v) => /^(y|yes|true|1|x|✓|corner|requested)$/i.test(String(v || "").trim());
const isDouble = (v) => yes(v) || /double|10\s*[x×]\s*20|20\s*[x×]\s*10/i.test(String(v || ""));
/** Strip the control characters and runs of spaces from a cell. */
// eslint-disable-next-line no-control-regex -- control characters are exactly what is stripped
const clean = (v, max) => String(v || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
/** A stable id from a name, so importing the same list twice finds the same people. */
export const keyOf = (name) => clean(name, MAX_NAME).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/**
 * Records from the rows after the header, by the columns chosen: `{ id,
 * name, medium?, score?, corner?, double?, note? }`. A row with no name is
 * skipped, and so is a second row of the same name; `skipped` says which
 * rows and why (1-based, counting the header as row 1). At most MAX_ROSTER.
 * @param {string[][]} rows the rows after the header
 * @param {ReturnType<typeof guessColumns>} cols
 */
export function rosterFromRows(rows, cols) {
  const records = [];
  const skipped = [];
  const seen = new Set();
  const ids = new Set();
  const cell = (r, i) => (i >= 0 ? r[i] ?? "" : "");
  rows.forEach((r, i) => {
    const line = i + 2;
    const name = clean(cols.name >= 0 ? cell(r, cols.name) : [cell(r, cols.first), cell(r, cols.last)].join(" "), MAX_NAME);
    if (!name) return skipped.push({ line, why: "no name" });
    const key = keyOf(name);
    if (seen.has(key)) return skipped.push({ line, why: `${name} is already on the list` });
    if (records.length >= MAX_ROSTER) return skipped.push({ line, why: `the list holds ${MAX_ROSTER} at most` });
    seen.add(key);
    // The id is the name's hash, so the same list imported twice finds the
    // same people; two names whose hashes meet get a suffix, because the
    // plan refuses a list with one id twice (src/hall.js validHall).
    let id = "r-" + hash(key);
    for (let k = 2; ids.has(id); k++) id = `r-${hash(key)}-${k}`;
    ids.add(id);
    const rec = /** @type {any} */ ({ id, name });
    const medium = clean(cell(r, cols.medium), 60);
    if (medium) rec.medium = medium;
    const score = Number(String(cell(r, cols.score)).replace(/[^0-9.-]/g, ""));
    if (cell(r, cols.score) !== "" && Number.isFinite(score)) rec.score = score;
    if (yes(cell(r, cols.corner)) || /corner/i.test(cell(r, cols.corner))) rec.corner = true;
    if (isDouble(cell(r, cols.double)) || /double/i.test(cell(r, cols.corner))) rec.double = true;
    const note = clean(cell(r, cols.note), 300);
    if (note) rec.note = note;
    records.push(rec);
  });
  return { records, skipped };
}

/** A short, stable id from text (FNV-1a, base 36). */
function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
}

/**
 * The list after an import: everyone already on it kept as they are (a
 * director's corrections survive a second import), and the newcomers added
 * after them. Returns the list and how many were new.
 */
export function mergeRoster(current, incoming) {
  const have = new Set((current || []).map((r) => keyOf(r.name)));
  // Someone renamed by hand keeps the id their first import gave them, so a
  // second import of the old sheet would bring the old name back under the
  // same id: a newcomer whose id is taken is someone already on the list.
  const ids = new Set((current || []).map((r) => r.id));
  const added = incoming.filter((r) => !have.has(keyOf(r.name)) && !ids.has(r.id));
  return { roster: [...(current || []), ...added].slice(0, MAX_ROSTER), added: added.length };
}

