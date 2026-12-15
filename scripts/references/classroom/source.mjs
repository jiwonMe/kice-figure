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

export const blank = (width, height) => new PNG({width, height, fill: true});
export function encode(image) {
  return PNG.sync.write(image, {colorType: 4, deflateLevel: 9, filterType: -1}).toString("base64");
}
export function mirror(image) {
  const {width, height} = image;
  const flip = blank(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      image.data.copy(flip.data, (y * width + width - x - 1) * 4, from, from + 4);
    }
  return flip;
}
export function extract(image, [x, y, right, bottom], include = () => true) {
  const result = blank(right - x, bottom - y);
  for (let j = y; j < bottom; j++)
    for (let i = x; i < right; i++) {
      if (!include(i, j) || i < 0 || j < 0 || i >= image.width || j >= image.height) continue;
      const k = 4 * (j * image.width + i);
      image.data.copy(result.data, 4 * ((j - y) * result.width + i - x), k, k + 4);
    }
  return result;
}
