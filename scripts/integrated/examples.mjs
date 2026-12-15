// Run from the repository root after npm run build.
import {writeFile} from "node:fs/promises";
import {compileFigureAsync, renderSVG} from "../../dist/src/index.js";
import {assertFigureSchema} from "../../dist/src/validate.js";
import {textLabel} from "../../dist/src/authoring/model.js";
import {initialLab} from "../../dist/src/integrated/catalog.js";
import {laboratoryObject, roadObject} from "../../dist/src/integrated/linked.js";
import {simulate} from "../../dist/src/integrated/model.js";
import {partIds, parts, makePart} from "../../dist/src/integrated/parts.js";
import {initialRoad} from "../../dist/src/integrated/road.js";

const dir = "examples/illustrations/";
const page = {width: 1000, height: 800};
const figure = (page, marks) => assertFigureSchema({figureVersion: 1, page, typography: "kice-print", marks});
async function save(path, doc, {svg = true, json = true} = {}) {
  const output = await renderSVG(await compileFigureAsync(doc));
  if (/<image\b|\b(NaN|Infinity)\b/.test(output)) throw Error(path);
  if (json) await writeFile(dir + path + ".figure.json", JSON.stringify(doc) + "\n");
  if (svg) await writeFile(dir + path + ".svg", output + "\n");
}

const lab = initialLab("induction");
const run = simulate(lab.experiment, lab.settings);
lab.position = run.events[0].at;
lab.baseline = {...lab.settings, stack: 1};
lab.readings = [0, ...run.events.map(e => e.at), 0.4];
await save("integrated/induction", figure(page, [laboratoryObject(lab, undefined, page)]));
const road = {...initialRoad(), time: 0.754};
await save("suspension/assembly", figure(page, [roadObject(road, undefined, page)]), {svg: false});

const cols = 5, dx = 224, dy = 202;
const sheet = {width: cols * dx, height: dy * Math.ceil(partIds.length / cols)};
const marks = partIds.flatMap((id, i) => {
  const x = (i % cols + 0.5) * dx, y = Math.floor(i / cols) * dy;
  const {w, h, name} = parts[id];
  return [makePart(id, x, y + 87, Math.min(192 / w, 142 / h)), textLabel(name, x, y + 177, 17)];
});
await save("integrated/parts", figure(sheet, marks), {json: false});
