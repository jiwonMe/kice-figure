import type {FigureSpec} from "../types.js";
import {at, type Change, type RecordNode} from "./figure-path.js";

const round = (v: number) => Math.round(v * 1000) / 1000;

// Frames are immutable. Copy each edited branch once, including branches
// introduced by an earlier change in the same batch. Keep unrelated layers
// (in particular embedded images, map data and chart tables) shared.
export function apply(doc: FigureSpec, changes: Change[]): FigureSpec {
  const next = {...doc};
  const owned = new Set<object>();
  function branch(obj: RecordNode, key: string | number): RecordNode {
    const current = Object.hasOwn(obj, key) ? obj[key] : undefined;
    if (owned.has(current)) return current;
    const copy = Array.isArray(current) ? current.slice() : {...current};
    owned.add(copy);
    Object.defineProperty(obj, key, {value: copy, writable: true, configurable: true, enumerable: true});
    return copy;
  }
  for (const [path, value] of changes) {
    let obj: RecordNode = next;
    for (let i = 0; i < path.length - 1; i++) obj = branch(obj, path[i]);
    const field = path.at(-2);
    // A group resize preserves the plot's right/bottom inset as well as
    // resizing the transparent hit area.
    if (
      (field === "width" || field === "height") &&
      path.at(-1) === "value" &&
      path.at(-4) === "encode" &&
      typeof value === "number"
    ) {
      const group = at(next, path.slice(0, -4));
      const edge = field === "width" ? "right" : "bottom";
      const start = field === "width" ? "left" : "top";
      if (
        group.type === "group" &&
        typeof group.plot?.[edge] === "number" &&
        typeof group.plot[start] === "number" &&
        typeof obj.value === "number"
      ) {
        const inset = obj.value - group.plot[edge];
        const end = Math.max(group.plot[start] + 1, value - inset);
        branch(group, "plot")[edge] = round(end);
        obj.value = round(end + inset);
        continue;
      }
    }
    const key = path.at(-1)!;
    if (key === "__proto__") Object.defineProperty(obj, key, {value, writable: true, configurable: true, enumerable: true});
    else obj[key] = value;
  }
  return next;
}
