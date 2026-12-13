// node scripts/maps/prepare-peninsula.mjs [folder with ne_10m_admin_0_countries.geojson]
// Reuse the verified v5.1.2 source and the atlas' longitude-first encoding.
import {writeFileSync} from "node:fs";
import {read, simplify, encode} from "./natural-earth.mjs";

const source = await read("admin_0_countries");
function outer(code) {
  const g = source.find((f) => f.properties.ADM0_A3 === code).geometry;
  if (g.type !== "MultiPolygon") throw Error(code + " atlas changed");
  return g.coordinates.map((p) => p[0]).sort((a, b) => b.length - a.length);
}
const [north, ...islands] = outer("PRK");
const [south] = outer("KOR");
const joint = new Set(south.map(String));
// Extract the continuous arc between the ends of the shared boundary.
// Ring orientation and starting node do not affect the saved result.
const all = north.slice(0, -1);
const common = all.map((q) => joint.has(String(q)));
const start = common.findIndex((v, i) => v && !common[(i + 1) % all.length]);
if (start < 0) throw Error("The land boundary is missing");
const coast = [all[start]];
for (let j = 1; j < all.length; j++) {
  const i = (start + j) % all.length;
  coast.push(all[i]);
  if (common[i]) break;
}
if (coast[0][0] > coast.at(-1)[0]) coast.reverse();
if (coast.length < 1000 || coast.length + common.filter(Boolean).length !== all.length + 2)
  throw Error("Unexpected split boundary");

// Context linework is optional. Keep the neighbouring coasts and the
// Russia–China boundary, excluding edges already drawn by the peninsula.
const mainland = new Set(coast.map(String));
const pathSet = new Set(),
  adjacent = [],
  context = [];
function unique(a, b) {
  const key = [String(a), String(b)].sort().join("/");
  if (pathSet.has(key)) return false;
  pathSet.add(key);
  return true;
}
for (let i = 1; i < coast.length; i++) unique(coast[i - 1], coast[i]);
const inside = ([x, y]) => x >= 119 && x <= 137 && y >= 29 && y <= 46;
for (const code of ["CHN", "RUS", "JPN"]) {
  for (const line of outer(code)) {
    let path = [];
    function finish() {
      if (path.length > 1) {
        // Keep the coasts meeting the Yalu and Tumen and the land border at the tripoint.
        const layer = mainland.has(String(path[0])) || mainland.has(String(path.at(-1))) ? adjacent : context;
        layer.push(encode(simplify(path, 0.0025)));
      }
      path = [];
    }
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      if ((!inside(a) && !inside(b)) || !unique(a, b)) finish();
      else {
        if (!path.length) path.push(a);
        path.push(b);
      }
    }
    finish();
  }
}
if (adjacent.length !== 3) throw Error("Check the shared borders around the peninsula");
const atlas = {coast: encode(coast), islands: islands.map(encode), adjacent, context};
writeFileSync(new URL("../../src/maps/data/peninsula.json", import.meta.url), JSON.stringify(atlas) + "\n");
