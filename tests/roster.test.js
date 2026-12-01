// The accepted list (src/roster.js, DEMO_PHASE.md task B2): what spreadsheets
// write, the columns directors name differently, and an import that never
// doubles the list.
import test from "node:test";
import assert from "node:assert/strict";
import { MAX_ROSTER, csvCell, guessColumns, mergeRoster, parseCSV, rosterFromRows } from "../src/roster.js";

test("parseCSV reads quoted commas, quotes, line breaks, a byte-order mark and CRLF", () => {
  const text = '﻿Name,Medium,Note\r\n"Ash, Rowan",Oil,"said ""hi""\r\nthen left"\r\nBea,Glass,\r\n\r\n';
  assert.deepEqual(parseCSV(text), [
    ["Name", "Medium", "Note"],
    ["Ash, Rowan", "Oil", 'said "hi"\r\nthen left'],
    ["Bea", "Glass", ""],
  ]);
  assert.deepEqual(parseCSV("a;b\n1;2"), [["a", "b"], ["1", "2"]], "semicolons, as a European spreadsheet writes");
  assert.deepEqual(parseCSV(""), []);
});

test("guessColumns finds the fields under the names directors give them", () => {
  assert.deepEqual(guessColumns(["Artist Name", "Category", "Jury Score", "Corner Request", "Notes"]), { name: 0, first: -1, last: -1, medium: 1, score: 2, corner: 3, double: -1, note: 4 });
  const fl = guessColumns(["First Name", "Last Name", "Medium", "Booth Size"]);
  assert.equal(fl.name, -1);
  assert.equal(fl.first, 0);
  assert.equal(fl.last, 1);
  assert.equal(fl.double, 3);
  assert.equal(guessColumns(["Business Name", "Discipline"]).name, 0);
  assert.equal(guessColumns(["Exhibitor", "Booth type"]).corner, 1);
});

test("rosterFromRows: records, a name from first and last, requests, and every skip with its reason", () => {
  const [header, ...rows] = parseCSV("First,Last,Medium,Score,Corner,Booth size\nAsh,Rowan,Oil,8.5,yes,10x10\nBea,Lund,Glass,7,,10 x 20\n,,Wood,9,,\nash , rowan,Oil,6,,\n");
  const { records, skipped } = rosterFromRows(rows, guessColumns(header));
  assert.deepEqual(records.map((r) => [r.name, r.medium, r.score, !!r.corner, !!r.double]), [
    ["Ash Rowan", "Oil", 8.5, true, false],
    ["Bea Lund", "Glass", 7, false, true],
  ]);
  assert.deepEqual(skipped, [{ line: 4, why: "no name" }, { line: 5, why: "ash rowan is already on the list" }]);
  assert.ok(records.every((r) => /^r-[0-9a-z]+$/.test(r.id)));
});

test("1,200 rows with accents, emoji and long notes in well under 200 ms, and no more than 1,200 kept", () => {
  const lines = ["Name,Medium,Score,Notes"];
  for (let i = 0; i < 1300; i++) lines.push(`"Émile Ñúñez ${i} 🎨",${["Oil", "Glass", "Wood"][i % 3]},${i % 10},"${"x".repeat(300)}, with a comma"`);
  const t0 = performance.now();
  const [header, ...rows] = parseCSV(lines.join("\n"));
  const { records, skipped } = rosterFromRows(rows, guessColumns(header));
  const ms = performance.now() - t0;
  assert.ok(ms < 200, `${ms.toFixed(0)} ms`);
  assert.equal(records.length, MAX_ROSTER);
  assert.equal(skipped.length, 100);
  assert.ok(records[0].name.includes("🎨"));
  assert.equal(records[0].note.length, 300);
});

test("importing the same list twice does not double it, and corrections survive", () => {
  const [header, ...rows] = parseCSV("Name,Medium\nAsh,Oil\nBea,Glass\n");
  const { records } = rosterFromRows(rows, guessColumns(header));
  const first = mergeRoster([], records);
  first.roster[0] = { ...first.roster[0], medium: "Painting" };
  const second = mergeRoster(first.roster, rosterFromRows(rows, guessColumns(header)).records);
  assert.equal(second.added, 0);
  assert.equal(second.roster.length, 2);
  assert.equal(second.roster[0].medium, "Painting");
});

test("csvCell never lets a spreadsheet run a name as a formula", () => {
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell("+1"), "'+1");
  assert.equal(csvCell("-2"), "'-2");
  assert.equal(csvCell("@x"), "'@x");
  assert.equal(csvCell('Ash, "R"'), '"Ash, ""R"""');
  assert.equal(csvCell("Bea"), "Bea");
});

// --- B1: the list, a placement and the show's details on the plan (src/hall.js validHall),
// the one change to a module the platform runs as well.
import { newHall, validHall, hallCSV } from "../src/hall.js";
import { blankProject, validateProject } from "../src/model.js";

const person = (i, over = {}) => ({ id: `r${i}`, name: `Exhibitor ${String(i).padStart(3, "0")}`, ...over });
const withHall = (hall) => Object.assign(blankProject(), { hall });
const refused = (hall, what) => {
  assert.equal(validHall(hall), false, what);
  assert.throws(() => validateProject(withHall(hall)), /not a valid/, what);
};

test("B1: a backup with a floor and no list or show details still loads", () => {
  const h = newHall();
  h.booths[101] = { name: "Exhibitor 001", status: "sold", price: 45000 };
  assert.equal(validHall(h), true);
  validateProject(withHall(h));
  validateProject(blankProject());
});

test("B1: the accepted list, a placement and the show's details", () => {
  const h = newHall();
  h.roster = [person(1, { medium: "Painting", score: 92, corner: true }), person(2, { medium: "Jewelry", double: true, note: "Needs power" }), person(3, { score: 2024001 })];
  h.booths[101] = { name: "Exhibitor 001", who: "r1" };
  h.info = { dates: "June 6–7", place: "Riverside Park", contact: "show@example.org", rules: "Tents must be weighted.", loadIn: ["Fri 2–4 pm", "Fri 4–6 pm", "Sat 6–8 am"] };
  assert.equal(validHall(h), true);
  validateProject(withHall(h));
  h.roster = Array.from({ length: MAX_ROSTER }, (_, i) => person(i));
  assert.equal(validHall(h), true, "1,200 is allowed");
});

test("B1: what is refused", () => {
  const base = () => ({ ...newHall(), roster: [person(1), person(2)] });
  refused({ ...base(), roster: Array.from({ length: MAX_ROSTER + 1 }, (_, i) => person(i)) }, "1,201 records");
  refused({ ...base(), roster: [person(1), person(1)] }, "a duplicate id");
  refused({ ...base(), roster: [person(1, { name: "x".repeat(121) })] }, "a 121-character name");
  refused({ ...base(), booths: { 101: { who: "r9" } } }, "a who naming nobody");
  refused({ ...newHall(), booths: { 101: { who: "r1" } } }, "a who with no list at all");
  refused({ ...base(), roster: [person(1, { name: "" })] }, "an empty name");
  refused({ ...base(), roster: [{ name: "No id" }] }, "no id");
  refused({ ...base(), roster: "Exhibitor 001" }, "not a list");
  refused({ ...base(), roster: [person(1, { score: "high" })] }, "a score that is not a number");
  refused({ ...base(), roster: [person(1, { score: Infinity })] }, "a score that is not finite");
  refused({ ...base(), roster: [person(1, { corner: "yes" })] }, "a corner that is not yes or no");
  refused({ ...base(), roster: [person(1, { note: "x".repeat(301) })] }, "a 301-character note");
  refused({ ...base(), info: { rules: 7 } }, "rules that are not text");
  refused({ ...base(), info: { loadIn: Array.from({ length: 25 }, (_, i) => `Window ${i}`) } }, "25 load-in windows");
  refused({ ...base(), info: "June" }, "details that are not a record");
});

test("B1: what the import makes, the plan accepts", () => {
  const header = ["Name", "Medium", "Score", "Corner", "Notes"];
  const { records: roster } = rosterFromRows([["Zoë Ångström 🎨", "Céramique", "88.5", "yes", "n".repeat(400)], ["Bea Hale", "Glass", "", "", ""], ["Cy", "Wood", "2024001", "", ""]], guessColumns(header));
  assert.equal(roster.length, 3);
  const h = { ...newHall(), roster };
  h.booths[101] = { name: roster[0].name, who: roster[0].id };
  assert.equal(validHall(h), true);
});

test("hallCSV: a cell a spreadsheet would run as a formula is text", () => {
  const h = newHall();
  h.booths[101] = { name: "=HYPERLINK(\"http://x\")", note: "-3 tables", status: "sold" };
  h.booths[102] = { name: "@risk", note: "+1 chair" };
  const csv = hallCSV(h);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)"/);
  assert.match(csv, /,'-3 tables/);
  assert.match(csv, /,'@risk,/);
  assert.match(csv, /,'\+1 chair/);
});

test("ids: two names whose hashes meet still get two ids, and a second import never brings an id back twice", () => {
  // FNV-1a gives these two names the same 32-bit hash.
  const { records } = rosterFromRows([["Exhibitor 259868"], ["Exhibitor 1091384"]], guessColumns(["Name"]));
  assert.equal(records.length, 2);
  assert.notEqual(records[0].id, records[1].id);
  assert.equal(validHall({ ...newHall(), roster: records }), true);
  // A director renames someone; the old sheet imported again is not a newcomer.
  const { records: first } = rosterFromRows([["Ash Rowan"], ["Bea Hale"]], guessColumns(["Name"]));
  const edited = first.map((r) => (r.name === "Ash Rowan" ? { ...r, name: "Ash Rowan-Lee" } : r));
  const { roster, added } = mergeRoster(edited, first);
  assert.equal(added, 0);
  assert.deepEqual(roster.map((r) => r.name), ["Ash Rowan-Lee", "Bea Hale"]);
  assert.equal(validHall({ ...newHall(), roster }), true);
});

test("hallCSV quotes a semicolon, as csvCell does, for a spreadsheet that separates with one", () => {
  const h = newHall();
  h.booths[101] = { name: "Ash", note: "Needs power; corner" };
  assert.match(hallCSV(h), /"Needs power; corner"/);
});
