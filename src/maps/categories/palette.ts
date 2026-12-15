import type {InkPattern} from "../../drawing/pattern-motifs.js";
import {minimumMapPitch} from "../map-patterns.js";
import type {MapObject} from "../map-places.js";
import type {MapCategory, MapCategories} from "./model.js";

export const mapPalettes = {
  print: {name: "흑백 인쇄", colors: ["#b2b2b2", "#e1e1e1", "#747474", "#414141", "#f4f4f4", "#929292"]},
  texture: {name: "흑백 무늬", colors: ["#bababa", "#ffffff", "#ffffff", "#626262", "#ffffff", "#e3e3e3"]},
  contrast: {name: "색 구분", colors: ["#66b6de", "#efb442", "#008d76", "#bc77a3", "#bd4915", "#295e9c"]},
  sea: {name: "청색 단계", colors: ["#dceff2", "#99cedd", "#4c9aba", "#195d8e", "#093656", "#021e32"]},
} as const;
export type MapPalette = keyof typeof mapPalettes;
type Style = Pick<MapCategory, "fill" | "pattern">;
const order = "가나다라마바사아자차카타파하";
export function paletteStyle(m: MapObject, id: MapPalette, index: number): Style {
  const colors = mapPalettes[id].colors;
  const j = index % colors.length;
  let pattern: InkPattern | undefined;
  if (id === "texture" && [1, 2, 4, 5].includes(j)) {
    const kind = j === 2 ? "dots" : j === 5 ? "crosses" : "hatch";
    const unit = (m.fontSize ?? (m.type === "koreaMap" ? 18 : 24)) / 18;
    const step = minimumMapPitch(kind, Math.hypot(m.width, m.height) / 2);
    pattern = {
      kind,
      angle: j === 1 ? 45 : j === 4 ? -45 : 0,
      spacing: Math.max(step, (kind === "dots" ? 4.6 : 7) * unit),
      size: Math.max(0.2, (kind === "dots" ? 0.84 : 0.9) * unit),
      color: "#333333",
    };
  }
  return {fill: colors[j], pattern};
}
export function newCategory(m: MapObject, groups: MapCategory[], style?: Style): MapCategory {
  const used = new Set(groups.map((g) => g.id)),
    labels = new Set(groups.map((g) => g.text));
  let n = 1;
  while (used.has("g" + n)) n++;
  let k = 0;
  const name = () => (k < order.length ? "(" + order[k] + ")" : "분류 " + (k + 1));
  while (labels.has(name())) k++;
  return {id: "g" + n, text: name(), ...(style ?? paletteStyle(m, "print", groups.length))};
}
export function defaultCategories(m: MapObject): MapCategories {
  const groups: MapCategory[] = [];
  for (let i = 0; i < 4; i++) groups.push(newCategory(m, groups));
  return {groups};
}
export function applyPalette(m: MapObject, set: MapCategories, id: MapPalette): MapCategories {
  return {...set, groups: set.groups.map((g, i) => ({...g, ...paletteStyle(m, id, i)}))};
}
export function sampleStyle(r: {fill?: string; pattern?: InkPattern}) {
  return JSON.stringify([
    (r.fill ?? "").toLowerCase(),
    r.pattern &&
      Object.entries(r.pattern)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b)),
  ]);
}
