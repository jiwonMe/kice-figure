import { t } from "../../src/i18n/index";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {poseInfo} from "../../src/diagrams/presenter/geometry.js";
import type {PresenterPose, PortraitLayer} from "../../src/diagrams/presenter/types.js";

// Keep 75 MB of vector originals out of the startup bundle. The file stem
// comes from the built-in asset catalogue, never from the input document.
const cache = new Map<string, Record<string, PortraitLayer[]>>();
export function portraitDrawing(pose: PresenterPose) {
  const pack = poseInfo(pose)?.pack;
  if (!pack || !/^[a-z]+-\d+$/.test(pack)) throw Error(t('등록되지 않은 인물 삽화입니다.'));
  if (!cache.has(pack)) {
    const source = readFileSync(new URL("art/" + pack + ".json.gz", import.meta.url));
    if (cache.size >= 4) cache.delete(cache.keys().next().value!);
    cache.set(pack, JSON.parse(gunzipSync(source).toString("utf8")));
  }
  return cache.get(pack)![pose];
}
