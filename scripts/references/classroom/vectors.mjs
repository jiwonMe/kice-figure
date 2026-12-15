import {writeFileSync} from "node:fs";
import {readSheet} from "./strips.mjs";
import {portrait} from "./portrait-art.mjs";
import {poses} from "./poses.mjs";

const folder = process.argv[2];
if (!folder) throw Error("Expected a folder of original PDF strips from pdf.py");
const manifest = {},
  drawings = {},
  sheets = new Map();
for (const key of Object.keys(poses)) {
  const {id} = poses[key];
  if (!sheets.has(id)) sheets.set(id, readSheet(folder, id));
  const {paths, ...metadata} = portrait(sheets.get(id), key);
  manifest[key] = metadata;
  drawings[key] = paths;
  console.log(
    key,
    paths.length,
    "compound paths",
    paths.reduce((n, p) => n + p.d.length, 0),
    "characters",
  );
}
const dest = "src/diagrams/presenter/";
writeFileSync(dest + "originals.json", JSON.stringify(manifest, null, 2) + "\n");
writeFileSync(
  dest + "paths.json",
  JSON.stringify(drawings, null, 2).replace(/\[\n\s+([\d.]+),\n\s+(\d+)\n\s+\]/g, "[$1, $2]") + "\n",
);
