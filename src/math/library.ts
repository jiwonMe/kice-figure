import { t } from "../i18n/index.js";
import library from "./kicedraw.json" with {type: "json"};
import {mathPresets, mathPresetIds, mathMark} from "./presets.js";

export type MathEntry = {
  code: string;
  title: string;
  summary: string;
  dsl: string;
  interactive?: boolean;
  category: "start" | "exam" | "catalogue";
};
export const mathLibrary: MathEntry[] = [
  ...mathPresetIds.map((code) => ({
    code,
    title: mathPresets[code].title,
    summary: mathPresets[code].keywords,
    dsl: mathPresets[code].dsl,
    category: "start" as const,
  })),
  ...library.reproductions.map((r) => ({...r, category: "exam" as const})),
  ...library.catalogue.map((r) => ({...r, category: "catalogue" as const})),
];
const entriesById = new Map(mathLibrary.map((q) => [q.code.toLocaleLowerCase(), q]));
export function mathEntry(code: string) {
  return entriesById.get(code.toLocaleLowerCase());
}
// Ten reference sheets rely on the automatic ClassGeo viewport. Keep its
// aspect at insertion without loading the entire typesetter on the main
// thread. See library.test.ts for comparisons against the exported scene.
const automaticAspect: Record<string, number> = {
  "CAL-01": 1.20028,
  "CAL-02": 1,
  "CAL-03": 1.67842,
  "CAL-04": 1.57264,
  "CAL-05": 1.35543,
  "CAL-06": 0.66714,
  "EXP-01": 1,
  "EXP-02": 1.10014,
  "EXP-03": 0.66714,
  "TRI-02": 0.95063,
};
export type MathAsset = `math.${string}`;
export const mathAssets = mathLibrary
  .filter((q) => q.category !== "start")
  .map((q) => ({...q, key: ("math." + q.code) as MathAsset}));
const byAsset = new Map(mathAssets.map((q) => [q.key, q]));
export function isMathAsset(key: string): key is MathAsset {
  return byAsset.has(key as MathAsset);
}
export function placeMathAsset(key: MathAsset, x: number, y: number, unit = 1) {
  const q = byAsset.get(key);
  if (!q) throw Error(t('수학 작도 예제를 찾을 수 없습니다.'));
  return mathMark(q.dsl, x, y, unit, automaticAspect[q.code]);
}
