import {readFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {primarySources, referenceInventory} from "./references/inventory.js";

export function socialInventory(root: string) {
  const {rows, fixtures, examples, original} = referenceInventory(root);
  const entries = rows.filter((r) => r.scope === "사탐");
  const index = primarySources(entries);
  const maps = new Set(entries.filter((r) => r.code === "map").map((r) => r.id));
  const legacy = new Set<string>(
    JSON.parse(readFileSync(join(fixtures, "cases.json"), "utf8")).map((c: {id: string}) => c.id),
  );
  return [...index.values()].map((r) => {
    return {
      ...r,
      map: maps.has(r.id),
      legacy: legacy.has(r.id),
      reference: original(r),
      editable: examples.has(r.id + ".figure.json"),
    };
  });
}
// A cross-listed illustration has a single source PNG. Leave the historical
// general suite and its region-specific thresholds intact.
export function socialReferences(root: string) {
  return socialInventory(root)
    .filter((r) => r.editable && !r.legacy)
    .map((r) => ({...r, regions: {}}));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
  const inventory = socialInventory(root);
  const stat = (name: string, rows: typeof inventory) =>
    console.log(name, rows.filter((r) => r.editable).length + "/" + rows.length);
  stat("사탐 전체", inventory);
  stat(
    "지도·공간 분포 (부도구 포함)",
    inventory.filter((r) => r.map),
  );
  for (const s of new Set(inventory.map((r) => r.subject)))
    stat(
      s,
      inventory.filter((r) => r.subject === s),
    );
}
