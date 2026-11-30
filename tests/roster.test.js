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
