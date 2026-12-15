import {readFileSync} from "node:fs";
import {join} from "node:path";
import {PNG} from "pngjs";
import {primarySources, referenceInventory} from "../../../dist/scripts/references/inventory.js";

const inventory = referenceInventory(process.cwd());
const entries = primarySources(inventory.rows);

export function original(id) {
  const entry = entries.get(id);
  if (!entry) throw Error("No reference for " + id);
  const png = PNG.sync.read(readFileSync(join(process.cwd(), inventory.original(entry))));
  for (let i = 0; i < png.data.length; i += 4) {
    const a = png.data;
    if (a[i] !== a[i + 1] || a[i] !== a[i + 2] || a[i + 3] !== 255)
      throw Error("Expected an opaque monochrome plate: " + id);
  }
  return png;
}

export function inside(points, x, y) {
  let hit = false;
  for (let j = points.length - 1, i = 0; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j];
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) hit = !hit;
  }
  return hit;
}
