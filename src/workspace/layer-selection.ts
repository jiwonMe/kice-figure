import { t } from "../i18n/index.js";
import {child, markPath, node, parent, type Change, type RecordNode} from "./figure-path.js";
import {markTranslation} from "./layer-geometry.js";
import type {FigureMark, FigureSpec} from "../types.js";

export type LayerDrop = {target: string; edge: "above" | "below"};
export type LayerCommand = "delete" | "duplicate" | "up" | "down" | "front" | "back" | "group" | "ungroup";
export const containsLayer = (id: string, child: string) => id === child || child.startsWith(id + ".");
/** Look up dotted ancestors, independent of the number of selected or hidden layers. */
export function includesLayer(id: string, ids: ReadonlySet<string>) {
  if (!ids.size) return false;
  if (ids.has(id)) return true;
  for (let i = id.indexOf("."); i >= 0; i = id.indexOf(".", i + 1)) {
    if (ids.has(id.slice(0, i))) return true;
  }
  return false;
}
export const hiddenLayer = includesLayer;
export const sameParent = (ids: string[]) => !!ids.length && ids.every((id) => parent(id) === parent(ids[0]));
/** Return the outermost lock so a single unlock never opens a nested lock as well. */
export function layerLocks(doc: FigureSpec) {
  const locks = new Set<string>();
  visit(entries(doc), (m, id) => {
    if (m.locked) locks.add(id);
  });
  return locks;
}
export function lockOwner(id: string, locks: Set<string>) {
  let owner = "";
  for (let k = id; k; k = parent(k)) if (locks.has(k)) owner = k;
  return owner;
}
export function setLayerLocks(doc: FigureSpec, ids: string[], locked: boolean) {
  const next = structuredClone(doc);
  for (const id of ids) {
    const layer = id && node(next, id);
    if (!layer) continue;
    if (locked) layer.locked = true;
    else delete layer.locked;
  }
  return next;
}
export function layersIn(doc: FigureSpec, scope = "", hidden?: Set<string>) {
  return ((node(doc, scope)?.marks ?? []) as FigureMark[])
    .map((_, i) => child(scope, i))
    .filter((id) => !hidden || !hiddenLayer(id, hidden));
}

/** A group and a descendant must never be moved twice. The last explicit pick wins. */
export function addLayer(ids: string[], id: string, toggle = false) {
  if (!id) return ids;
  if (toggle && ids.includes(id)) return ids.filter((k) => k !== id);
  return [...ids.filter((k) => !containsLayer(k, id) && !containsLayer(id, k)), id];
}
// Equivalent to adding the ids in order. Even a group later replaced by
// one of its children must still suppress its earlier descendants.
export function orderedLayers(ids: string[]) {
  const later = new Set<string>(), ancestors = new Set<string>();
  const result: string[] = [];
  for (let i = ids.length - 1; i >= 0; i--) {
    const id = ids[i];
    if (!id || later.has(id)) continue;
    if (!ancestors.has(id) && !includesLayer(id, later)) result.push(id);
    later.add(id);
    for (let j = id.indexOf("."); j >= 0; j = id.indexOf(".", j + 1)) ancestors.add(id.slice(0, j));
  }
  return result.reverse();
}
export function selectLayers(doc: FigureSpec, ids: string[]) {
  return orderedLayers(ids.filter((id) => id && node(doc, id)));
}
export function layerRange(a: string, b: string, visible: string[]) {
  if (!a || !b || parent(a) !== parent(b)) return [b];
  const rows = visible.filter((k) => k && parent(k) === parent(b));
  const start = rows.indexOf(a),
    end = rows.indexOf(b);
  if (start < 0 || end < 0) return [b];
  return start > end ? rows.slice(end, start + 1).reverse() : rows.slice(start, end + 1);
}

type Item = RecordNode;
const entries = (q: Item): Item[] => q.marks ?? [];
export const translatable = (marks: Item[]) =>
  marks.every((m) => markTranslation(m, [], true) || (m.anchor?.mark && marks.some((q) => q.name === m.anchor.mark)));
function visit(list: Item[], f: (m: Item, id: string) => void, path = "") {
  list.forEach((m, i) => {
    const id = child(path, i);
    f(m, id);
    if (m.type === "group") visit(entries(m), f, id);
  });
}

/** A translated wrapper can be dissolved without losing its children's world positions.
 * Groups with layout, clipping, transforms or data keep their scope. */
export function canUngroup(m: Item) {
  if (
    !m ||
    m.type !== "group" ||
    !m.marks?.length ||
    Object.keys(m).some((k) => !["type", "marks", "name", "encode", "locked", "parameters"].includes(k))
  )
    return false;
  if (Object.keys(m.encode ?? {}).some((k) => k !== "update")) return false;
  const update = m.encode?.update ?? {};
  if (
    Object.keys(update).some(
      (k) => !["x", "y"].includes(k) || typeof update[k]?.value !== "number" || Object.keys(update[k]).length !== 1,
    )
  )
    return false;
  return !(update.x?.value || update.y?.value) || translatable(entries(m));
}
function translate(m: Item, x: number, y: number) {
  const changes = markTranslation(m, [])?.(x, y);
  if (!changes) return;
  for (const [path, value] of changes) {
    let target = m;
    for (const k of path.slice(0, -1)) target = target[k] ??= {};
    target[path.at(-1)!] = value;
  }
}
type Offset = number | {x: number; y: number};
export function copySiblings(input: Item[], siblings: Item[], offset: Offset) {
  const delta = typeof offset === "number" ? {x: offset, y: offset} : offset;
  const taken = new Set(siblings.map((m) => m.name).filter(Boolean));
  const clones = structuredClone(input),
    renames = new Map<string, string>();
  for (const m of clones) {
    if (m.name) {
      const base = m.name;
      let n = 1;
      while (taken.has(m.name)) m.name = base + "_" + ++n;
      taken.add(m.name);
      renames.set(base, m.name);
    }
  }
  const canMove = translatable(input);
  for (const m of clones) {
    if (m.anchor && renames.has(m.anchor.mark)) m.anchor.mark = renames.get(m.anchor.mark);
    if (Array.isArray(m.targets)) m.targets = m.targets.map((v: string) => renames.get(v) ?? v);
    if (m.target && renames.has(m.target)) m.target = renames.get(m.target);
    if ((delta.x || delta.y) && canMove) translate(m, delta.x, delta.y);
  }
  return clones;
}

export function layerClipboard(doc: FigureSpec, ids: string[], hidden: Set<string> = new Set()) {
  const selected = new Set(selectLayers(doc, ids));
  const marks: FigureMark[] = [];
  const visibility: string[] = [];
  visit(entries(doc), (m, id) => {
    if (!selected.has(id)) return;
    for (const k of hidden) if (containsLayer(id, k)) visibility.push(String(marks.length) + k.slice(id.length));
    marks.push(structuredClone(m) as FigureMark);
  });
  return {marks, scope: sameParent(ids) ? parent(ids[0]) : "", visibility};
}

export function pasteLayers(doc: FigureSpec, clip: ReturnType<typeof layerClipboard>, scope: string, offset: Offset = 12) {
  const next = structuredClone(doc);
  const root = node(next, scope);
  if (!root || (scope && root.type !== "group")) throw Error(t('붙여넣을 그룹을 선택하세요.'));
  const list: Item[] = (root.marks ??= []);
  const ids = clip.marks.map((_, i) => child(scope, list.length + i));
  list.push(...copySiblings(clip.marks, list, offset));
  const hidden = clip.visibility.map((k) => {
    const [index, ...rest] = k.split(".");
    return [ids[Number(index)], ...rest].join(".");
  });
  return {doc: next, ids, hidden};
}

/** Edit sibling runs in one pass. Re-index selected and hidden layers by identity after the edit. */
export function editLayers(
  source: FigureSpec,
  ids: string[],
  hidden: Set<string>,
  cmd: LayerCommand | LayerDrop,
  offset: Offset = 12,
  backdrop?: FigureMark,
) {
  ids = selectLayers(source, ids);
  if (!ids.length || (cmd === "group" && (ids.length < (backdrop ? 1 : 2) || !sameParent(ids)))) return;
  // A drop changes paint order within one coordinate/data scope. Moving
  // across groups would also change transforms, anchors and named scales.
  if (
    typeof cmd === "object" &&
    (!cmd.target ||
      ids.includes(cmd.target) ||
      !sameParent([...ids, cmd.target]) ||
      !selectLayers(source, [cmd.target]).length)
  )
    return;
  const doc = structuredClone(source),
    picked = new Set<Item>(ids.map((id) => node(doc, id)));
  const invisible = new Set<Item>([...hidden].map((id) => node(doc, id)).filter(Boolean));
  const scopes = new Set(ids.map((id) => node(doc, parent(id))));
  const after = new Set<Item>();
  let changed = false;
  if (cmd === "ungroup" && ![...picked].every(canUngroup)) return;
  for (const root of scopes) {
    const list = entries(root),
      selected = list.filter((q) => picked.has(q)),
      rest = list.filter((q) => !picked.has(q));
    const index = list.lastIndexOf(selected.at(-1)!);
    let next: Item[];
    if (cmd === "delete") {
      next = rest;
    } else if (cmd === "duplicate") {
      const extra = copySiblings(selected, list, offset);
      next = [...list.slice(0, index + 1), ...extra, ...list.slice(index + 1)];
      // Include invisible descendants as well as each directly hidden item.
      const copyVisibility = (original: Item, clone: Item) => {
        if (invisible.has(original)) invisible.add(clone);
        entries(original).forEach((m, i) => copyVisibility(m, entries(clone)[i]));
      };
      extra.forEach((q, i) => {
        after.add(q);
        copyVisibility(selected[i], q);
      });
    } else if (cmd === "group") {
      const wrapper = {type: "group", encode: {update: {x: {value: 0}, y: {value: 0}}}, marks: backdrop ? [backdrop, ...selected] : selected};
      next = rest.slice();
      next.splice(index + 1 - selected.length, 0, wrapper);
      after.add(backdrop ?? wrapper);
    } else if (cmd === "ungroup") {
      next = list.flatMap((m) => {
        if (!picked.has(m)) return [m];
        const u = m.encode?.update;
        for (const q of entries(m)) {
          if (u?.x?.value || u?.y?.value) translate(q, u?.x?.value ?? 0, u?.y?.value ?? 0);
          if (invisible.has(m)) invisible.add(q);
          after.add(q);
        }
        return entries(m);
      });
    } else {
      for (const q of selected) after.add(q);
      if (typeof cmd === "object") {
        const at = rest.indexOf(node(doc, cmd.target));
        if (at < 0) return;
        next = rest.slice();
        // SVG paints the last item on top. The Layers list shows it first.
        next.splice(at + (cmd.edge === "above" ? 1 : 0), 0, ...selected);
      } else if (cmd === "front") next = [...rest, ...selected];
      else if (cmd === "back") next = [...selected, ...rest];
      else {
        next = list.slice();
        const step = cmd === "up" ? 1 : -1;
        for (
          let i = step > 0 ? list.length - 2 : 1;
          i >= 0 && i < list.length && i + step >= 0 && i + step < list.length;
          i -= step
        ) {
          const j = i + step;
          if (picked.has(next[i]) && !picked.has(next[j])) [next[i], next[j]] = [next[j], next[i]];
        }
      }
    }
    root.marks = next;
    changed ||= next.length !== list.length || list.some((q, i) => q !== next[i]);
  }
  if (!changed) return;
  const result: string[] = [],
    off = new Set<string>();
  visit(entries(doc), (m, id) => {
    if (after.has(m)) result.push(id);
    if (invisible.has(m)) off.add(id);
  });
  return {doc, ids: result, hidden: off};
}

export type SharedStyle = "fontSize" | "strokeWidth" | "fill" | "stroke";
export function sharedOffset(range: readonly [number, number], delta: number, min: number, max: number) {
  // Clamp one offset for all values. Out-of-bounds imported values can be
  // nudged back into range without moving the rest on pointer-down.
  return Math.max(Math.min(0, min - range[0]), Math.min(Math.max(0, max - range[1]), delta));
}

export function sharedStyle(doc: FigureSpec, ids: string[], field: SharedStyle) {
  const properties = ids.map((id) => {
    const m = node(doc, id),
      p = markPath(id);
    const phase = m.encode?.update?.[field] ? "update" : "enter",
      v = m.encode?.[phase]?.[field];
    if (v != null) {
      if (v.scale || v.field || v.signal || !["number", "string"].includes(typeof v.value)) return;
      return {path: [...p, "encode", phase, field, "value"], value: v.value};
    }
    if (["number", "string"].includes(typeof m[field])) return {path: [...p, field], value: m[field]};
  });
  if (!ids.length || properties.some((p) => !p)) return;
  const first = properties[0]!.value;
  const numeric = field === "strokeWidth" || field === "fontSize";
  // Do not send a paint string through a numeric channel or replace a
  // data-driven appearance with a constant during a batch edit.
  if (properties.some((p) => (numeric ? !Number.isFinite(p!.value) : typeof p!.value !== "string"))) return;
  const mixed = properties.some((q) => q!.value !== first);
  const range =
    numeric && mixed
      ? properties.reduce<[number, number]>(
          ([lo, hi], p) => [Math.min(lo, p!.value), Math.max(hi, p!.value)],
          [Infinity, -Infinity],
        )
      : undefined;
  return {
    range,
    // Resolve a drag against the values at pointer-down. Clamp one delta,
    // preserving differences and the exact originals on cancellation.
    shift(delta: number, min: number, max: number): Change[] {
      if (!range || !Number.isFinite(delta)) return [];
      const offset = sharedOffset(range, delta, min, max);
      return properties.map((p) => [p!.path, offset ? Number((p!.value + offset).toFixed(10)) : p!.value]);
    },
    value: first as string | number,
    mixed,
    write: (v: string | number): Change[] => properties.map((q) => [q!.path, v]),
  };
}
