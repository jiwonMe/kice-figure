import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {mathInventory} from "../../scripts/math-references.js";
import {findSnap} from "../../src/graphics/snap/pick.js";
import {coordinates} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathLibrary} from "../../src/math/library.js";
import {renderMathSync} from "../../src/math/render.js";
import {mathBoundaries} from "../../src/math/snapping/boundaries.js";
import {linkQuery} from "../../src/math/snapping/link.js";
import {verifiedLinks} from "../../src/math/snapping/verify-links.js";
import {appendDeclarations, freeId, readSource} from "../../src/math/source.js";
import type {MathDiagramMark} from "../../src/math/types.js";
import type {FigureSpec} from "../../src/types.js";

test("the visible intersections in shipped constructions accept a new independent point, even at high zoom", () => {
  let checked = 0;
  function check(name: string, mark: MathDiagramMark) {
    const source = readSource(mark.dsl);
    const roots = source.rows.filter((r) => r.kind === "Intersect");
    if (!roots.length) return;
    const print = renderMathSync(mark, true);
    const inspection = inspectMath(mark, print);
    const view = {scene: print.scene, inspection};
    const c = coordinates(inspection.frame!, view.scene);
    const id = freeId(source, "probeCandidate");
    for (const zoom of [1, 4, 8, 10]) {
      const paths = mathBoundaries(source, view, zoom);
      for (const row of roots) {
        const caption = name + " · " + row.id + " · " + zoom;
        // Inline constructions like Line(A -> B) have no named selectable
        // path. A hidden construction must not become a magnetic target.
        const ids = row.positional.map((q) => q.replace(/^Axis\(([xy])\)$/, "@axis:$1"));
        if (ids.some((key) => key.includes("("))) continue;
        const pair = paths.filter((q) => ids.includes(q.id));
        const hidden = ids.filter((key) => {
          const note = source.notes.get(key)?.fields;
          return note?.visible === "false" || note?.isGuide === "true" || note?.lineWidth === "0";
        });
        assert.equal(pair.length, 2 - hidden.length, caption);
        if (hidden.length) continue;
        const p = inspection.points[row.id];
        assert(p, caption);
        const hit = findSnap(pair, p, zoom, {acceptCrossing: (a, b) => a !== b});
        assert(hit?.kind === "intersection" && hit.distance < 0.2, caption);
        // Use the snap result, not the existing solved coordinates. Include
        // the world-coordinate rounding of an actual drop and a second solve.
        const at = c.world(hit.at);
        const dsl = appendDeclarations(mark.dsl, [id + ": FreePoint(" + at.x + ", " + at.y + ")"], []);
        const points = {...inspection.points, [id]: c.canvas(at)};
        const placed = {...view, inspection: {...inspection, points}};
        const q = linkQuery(readSource(dsl), placed, id, zoom, () => pair);
        assert(q && verifiedLinks(dsl, q).some((link) => link.kind === "Intersect"), caption);
        if (zoom === 1) checked++;
      }
    }
  }
  for (const {code, dsl} of mathLibrary) check(code, {type: "mathDiagram", x: 0, y: 0, width: 709, dsl});
  for (const {id} of mathInventory(process.cwd())) {
    const doc: FigureSpec = JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8"));
    for (const m of doc.marks ?? []) if (m.type === "mathDiagram") check(id, m);
  }
  assert(checked >= 82, "lost a previously selectable crossing");
});
