// Rebuild after changing either province or theme packs. No network needed.
import {readFileSync} from "node:fs";
import {neighbors} from "topojson-client";
import {dest, write} from "./pack-polygons.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(name + ".json", dest), "utf8"));
const regions = read("index");
const keys = [...new Set(Object.values(regions).map(([zone]) => zone)), "themes"];
const output = {};
for (const zone of keys) {
  for (const [id, [, parts]] of Object.entries(read(zone))) {
    const shape = parts.map((arcs) => ({type: "MultiPolygon", arcs}));
    // Store each shared edge once, in the same order as the place index.
    output[id] = neighbors(shape).flatMap((adjacent, i) => adjacent.flatMap((j) => (j > i ? [i, j] : [])));
  }
}
write("neighbours", output);
