import {readFileSync, readdirSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

type Entry = {id: string; subject: string; sub: string; code: string; placement: string; scope: string; file: string};
export function socialInventory(root: string) {
  const ref = join(root, "reference");
  const files = new Map(readdirSync(ref, {recursive: true, encoding: "utf8"}).map((file) => [file.normalize(), file]));
  const db = JSON.parse(
    readFileSync(join(ref, files.get("목록.js")!), "utf8")
      .replace(/^window\.REFS=/, "")
      .replace(/;\s*$/, ""),
  );
  const index = new Map<string, Entry>(),
    maps = new Set<string>();
  for (const row of db.rows as Entry[]) {
    if (row.scope !== "사탐") continue;
    if (row.file.startsWith("02_")) maps.add(row.id);
    if (!index.has(row.id) || row.placement === "대표") index.set(row.id, row);
  }
  const fixtures = join(root, "examples", "reference");
  const legacy = new Set<string>(
    JSON.parse(readFileSync(join(fixtures, "cases.json"), "utf8")).map((c: Entry) => c.id),
  );
  const examples = new Set(readdirSync(fixtures));
  return [...index.values()].map((r) => {
    const file = files.get(r.file.normalize());
    if (!file) throw Error("Missing social reference: " + r.id);
    return {
      ...r,
      map: maps.has(r.id),
      legacy: legacy.has(r.id),
      reference: join("reference", file),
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
