import assert from "node:assert/strict";
import {test} from "node:test";
import {existsSync, readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {buildCatalog} from "../../scripts/references/catalog.js";
import {referenceInventory} from "../../scripts/references/inventory.js";

const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));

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
