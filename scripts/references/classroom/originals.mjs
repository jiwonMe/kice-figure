import {readFileSync, writeFileSync} from "node:fs";
import {PNG} from "pngjs";
import {original, encode, mirror} from "./source.mjs";
import {poses} from "./poses.mjs";
import {portraitMask} from "./mask.mjs";
import {join} from "node:path";

// Sub-pixel offsets of the 540-dpi artwork, measured at the bounding box of
// each source strip. The 180-dpi plate is retained without resampling.
const registration = {
  lecture: [1, 2],
  seminar: [1, 2],
  discussion: [2, -1],
  talk: [1, 2],
  spin: [2, 0],
};
const encodePair = (a) => ({normal: encode(a), reflected: encode(mirror(a))});
export function buildPortraits(folder) {
  const records = {};
  const large = {};
  for (const [key, pose] of Object.entries(poses)) {
    const native = original(pose.id),
      cut = portraitMask(native, pose);
    const [x, y] = pose.box;
    const hand = pose.hand ? {x: pose.hand[0] - x, y: pose.hand[1] - y} : null;
    records[key] = {
      title: pose.title,
      source: pose.id,
      left: x,
      top: y,
      facing: pose.facing,
      width: cut.width,
      height: cut.height,
      hand,
      ...encodePair(cut),
    };
    if (folder) {
      const pixels = PNG.sync.read(readFileSync(join(folder, pose.id + "@3.png")));
      const [dx, dy] = registration[key] ?? registration.talk;
      large[key] = encodePair(portraitMask(pixels, pose, {scale: 3, dx, dy}));
    }
  }
  return {records, large};
}
const {records, large} = buildPortraits(process.argv[2]);
writeFileSync("src/diagrams/presenter/originals.json", JSON.stringify(records, null, 2) + "\n");
if (process.argv[2]) writeFileSync("src/diagrams/presenter/large.json", JSON.stringify(large, null, 2) + "\n");
