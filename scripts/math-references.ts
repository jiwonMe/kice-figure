import {fileURLToPath, pathToFileURL} from "node:url";
import {primarySources, referenceInventory} from "./references/inventory.js";

export function mathInventory(root: string) {
  const {rows, examples, original} = referenceInventory(root);
  const sources = primarySources(rows.filter((r) => r.scope === "수학"));
  return [...sources.values()].map((r) => ({
    ...r,
    reference: original(r),
    editable: examples.has(r.id + ".figure.json"),
  }));
}

export function mathReferences(root: string) {
  // All extracted mathematics figures have an editable counterpart.
  // Keep missing files in the manifest so deleting one fails the check.
  return mathInventory(root).map((r) => ({...r, regions: {}}));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
  const inventory = mathInventory(root);
  const stat = (name: string, rows: typeof inventory) =>
    console.log(name, rows.filter((r) => r.editable).length + "/" + rows.length);
  stat("수학 전체", inventory);
  for (const name of new Set(inventory.map((r) => r.subject)))
    stat(
      name,
      inventory.filter((r) => r.subject === name),
    );
}
