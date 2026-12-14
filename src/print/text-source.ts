import type {Mark} from "vega";
import type {Path} from "../workspace/figure-path.js";

/**
 * One authored label can produce several text marks, an outline, a radical or
 * a fraction bar. Trace the whole run by object identity on the compiler's
 * private clone. No IDs, hidden text or editor properties enter the document,
 * Vega specification or exported SVG. Identical captions stay independent.
 */
export type TextSources = Map<string, Path>;
const origins = new WeakMap<object, Path>();
export type TextAlignmentMode = "block" | "anchor";
const alignment = new WeakMap<Path, TextAlignmentMode>();
export function textAlignmentMode(path: Path) {
  return alignment.get(path);
}
// Generated labels need an initial value when their SVG consists only of outlines.
const derivedText = new WeakMap<Path, string>();
export function defaultLabelText(path: Path) {
  return derivedText.get(path);
}
const fragments = new WeakMap<object, Path>();
const rows = new WeakMap<Mark, Map<number, Path>>();

/** Per-datum labels in a shared Vega text layer have distinct source addresses. */
export function bindTextItem(mark: Mark, index: number, owner: object, ...tail: Path) {
  const path = origins.get(owner);
  if (!path) return;
  const items = rows.get(mark) ?? new Map<number, Path>();
  items.set(index, [...path, ...tail]);
  rows.set(mark, items);
}

export function indexTextOwners(marks: unknown[]) {
  function index(value: unknown, path: Path) {
    if (!value || typeof value !== "object") return;
    origins.set(value, path);
    if (Array.isArray(value)) {
      value.forEach((v, i) => index(v, [...path, i]));
    } else {
      for (const [key, v] of Object.entries(value)) {
        if (v && typeof v === "object") index(v, [...path, key]);
      }
    }
  }
  index(marks, ["marks"]);
}

/** Preserve the source of a derived print-only value, e.g. a vertical spelling. */
export function withTextOrigin<T extends object>(owner: object, derived: T, ...tail: Path): T {
  const path = origins.get(owner);
  if (path) origins.set(derived, [...path, ...tail]);
  return derived;
}

/** Bind all fragments emitted since the given start index to one source field. */
export function bindText(
  marks: Mark[],
  start: number,
  owner: object,
  key: string | number = "text",
  mode?: TextAlignmentMode,
  fallback?: string,
) {
  const parent = origins.get(owner);
  if (!parent) return;
  const source = [...parent, key];
  if (mode) alignment.set(source, mode);
  if (fallback !== undefined) derivedText.set(source, fallback);
  for (let i = start; i < marks.length; i++) fragments.set(marks[i], source);
}

export function collectTextSources(marks: Mark[], result: TextSources, scope = "") {
  marks.forEach((mark, i) => {
    const id = scope ? scope + "." + i : String(i);
    const path = fragments.get(mark);
    if (path) result.set(id, path);
    rows.get(mark)?.forEach((value, index) => result.set(id + ":" + index, value));
    if (mark.type === "group" && mark.marks) collectTextSources(mark.marks, result, id);
  });
}
