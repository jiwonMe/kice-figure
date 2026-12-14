import library from "./kicedraw.json" with {type: "json"};
import {mathPresets, mathPresetIds} from "./presets.js";

export type MathEntry = {
  code: string;
  title: string;
  summary: string;
  dsl: string;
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
