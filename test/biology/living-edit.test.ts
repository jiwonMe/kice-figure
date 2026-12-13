import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {cladeLayout, locusLayout, filamentLayout} from "../../src/biology/living-geometry.js";
import {
  addLocus,
  cladeSheet,
  editLocusEdge,
  flipClade,
  livingPart,
  locusSheet,
  makeClade,
  makeLocus,
  makeSarcomere,
  moveCladeLabel,
  removeLivingPart,
  renameLocus,
  splitClade,
  toggleLocus,
} from "../../src/biology/living-edit.js";

test("columns move together, survive renames, and remain disjoint after repeated resizing", () => {
  const m = makeLocus(250, 120);
  let v = renameLocus(toggleLocus(m, 0, 2), 2, "S");
  assert.deepEqual(v.rows[0].sites, ["A", "B", "S", "D"]);
  assert.deepEqual(v.rows[1].sites, ["B", "S"]);
  assert.equal(renameLocus(v, 1, "A"), v);
  assert.deepEqual(m.rows[0].sites, ["A", "B", "D"]);
  for (let i = 0; i < 6; i++) v = addLocus(v, "sites");
  for (const k of ["start", "pitch", "width", "promoter", "end"] as const) {
    for (const val of [2, -1, 0.217]) {
      v = editLocusEdge(v, k, val);
      const {rows} = locusLayout(v);
      assert.ok(rows.every((q) => q.sites.every((a) => a.end <= v.promoter.start + 1e-10)));
      assertFigureSchema({figureVersion: 1, marks: [v]});
    }
  }
  const collapsed = removeLivingPart(v, "sites:2");
  assert.ok(!collapsed.rows.some((q) => q.sites.includes("S")));
  assert.ok(!livingPart(collapsed, "sites:50"));
});
test("site sheet validates the entire paste before returning a change", () => {
  const m = makeLocus(260, 120);
  const sheet = locusSheet(m, ["marks", 0]);
  const [[path, rows]] = sheet.write({row: 0, col: 0}, [
    ["p", "1", "0", "0", "1"],
    ["q", "0", "", "1", "0"],
  ]);
  assert.deepEqual(path, ["marks", 0, "rows"]);
  assert.deepEqual(rows, [{gene: "p", sites: ["A", "D"]}, {gene: "q", sites: ["C"]}, m.rows[2]]);
  assert.throws(
    () =>
      sheet.write({row: 0, col: 1}, [
        ["1", "0"],
        ["0", "2"],
      ]),
    /C2/,
  );
  assert.equal(m.rows[0].gene, "a");
});
test("tree operations target a branch by path even when the names repeat", () => {
  const m = makeClade(200, 200);
  const split = splitClade(m, "00");
  assert.deepEqual(removeLivingPart(split, "node:001"), m);
  assert.deepEqual(flipClade(m, "1").tree, [
    ["A", "B"],
    [["D", "E"], "C"],
  ]);
  const reordered = moveCladeLabel(m, 2, 0);
  assert.deepEqual(reordered.tree, [
    ["C", "A"],
    ["B", ["D", "E"]],
  ]);
  const [[, renamed]] = cladeSheet(m, []).write({row: 1, col: 0}, [["A"], ["A"]]);
  assert.deepEqual(renamed, [
    ["A", "A"],
    ["A", ["D", "E"]],
  ]);
  const pair = removeLivingPart(m, "node:1");
  assert.equal(removeLivingPart(pair, "node:0"), pair);
  assert.equal(cladeLayout(pair).root.x, pair.width / 2);
  assert.equal(cladeLayout(split).branches.length, 10);
});
test("filament measures and local annotations follow the same origin inside a group", async () => {
  const m = makeSarcomere(210, 125);
  const v = filamentLayout({...m, rows: 2, measure: "filament"});
  assert.equal(v.spacing, m.height);
  assert.equal(v.thickStart + v.thickEnd, m.width);
  assert.equal(v.thinEnd, m.thin * m.width);
  assert.ok(v.upper < -v.gap);
  for (const item of [m, makeLocus(250, 120), makeClade(210, 130)]) {
    const mark = {...item, annotations: [{x: 10, y: -64, text: "ABC"}]};
    const svg = await renderSVG(compileFigure({figureVersion: 1, width: 520, height: 310, marks: [mark]}));
    assert.match(svg, /ABC/);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
});
