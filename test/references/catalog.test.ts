import assert from "node:assert/strict";
import {test} from "node:test";
import {existsSync, readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {buildCatalog} from "../../scripts/references/catalog.js";
import {referenceInventory} from "../../scripts/references/inventory.js";
import {mathReferences} from "../../scripts/math-references.js";

const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));

test("each math crop has its PDF location, an editable construction and a regression floor", () => {
  const cases = mathReferences(root);
  const floors = JSON.parse(readFileSync(join(root, "examples/reference/math-baselines.json"), "utf8"));
  assert.deepEqual(Object.keys(floors).sort(), cases.map((r) => r.id).sort());
  const count = (year: number) => cases.filter((r) => r.year === year);
  for (let year = 2023; year <= 2027; year++) {
    assert.deepEqual(new Set(count(year).map((r) => r.exam)), new Set(["JUN", "SEP", "CSAT"]));
  }
  assert.deepEqual(
    count(2028)
      .filter((r) => r.exam === "SAMPLE")
      .map((r) => r.number),
    [12, 17, 19, 21, 27, 29],
  );
  for (const r of cases) {
    assert(r.editable && r.widthMm && r.paperPage && r.paper?.endsWith("#page=" + r.paperPage), r.id);
    assert(floors[r.id] > 0 && floors[r.id] <= 1, r.id);
    const {marks} = JSON.parse(readFileSync(join(root, "examples/reference/" + r.id + ".figure.json"), "utf8"));
    assert(
      marks.length > 0 &&
        marks.every((m: {type: string}) => ["mathDiagram", "probabilityKit", "sectionSolid", "table"].includes(m.type)),
      r.id,
    );
  }
});

test("the subject pages list each published example once and link to existing original and drawing files", () => {
  const {ids, rows} = referenceInventory(root);
  const pages = buildCatalog(root);
  const subjects: string[] = [];
  const maps: string[] = [];
  for (const [path, body] of pages) {
    const current = join(root, "examples", path);
    assert.ok(readFileSync(current, "utf8") === body, "Run npm run catalog:build for examples/" + path);
    for (const [, url] of body.matchAll(/\]\(([^)]+)\)/g)) {
      if (url.startsWith("https://")) continue;
      const local = join(dirname(current), decodeURIComponent(url));
      assert.ok(existsSync(local), local);
    }
    for (const [, id] of body.matchAll(/\?figure=([\w-]+)\)/g)) {
      assert.ok(body.includes("?recreate=" + id + ")"));
      assert.ok(body.includes("/" + id + ".figure.json)"));
      (path.endsWith("/maps.md") ? maps : subjects).push(id);
    }
  }
  assert.deepEqual(subjects.sort(), ids);
  const mapped = new Set(rows.filter((r) => r.scope === "사탐" && r.code === "map").map((r) => r.id));
  assert.deepEqual(
    maps.sort(),
    ids.filter((id) => mapped.has(id)),
  );
});
