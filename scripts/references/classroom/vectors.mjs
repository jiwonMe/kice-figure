import {readSheet} from "./strips.mjs";
import {portrait} from "./portrait-art.mjs";
import {catalog} from "./catalog.mjs";
import {writeLibrary} from "./pack.mjs";

const folder = process.argv[2];
if (!folder) throw Error("Expected a folder of original PDF strips from pdf.py");
let last, sheet;
function* drawings() {
  for (const [key, pose] of catalog()) {
    if (last !== pose.id) {
      sheet = readSheet(folder, pose.id);
      last = pose.id;
    }
    const record = portrait(sheet, key, pose);
    console.log(
      key,
      record.paths.length,
      "compound paths",
      record.paths.reduce((n, p) => n + p.d.length, 0),
      "characters",
    );
    yield [key, record];
  }
}
writeLibrary(drawings(), process.argv[3]);
