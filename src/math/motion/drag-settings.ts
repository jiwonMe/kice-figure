import { t } from "../../i18n/index.js";
import {isHoldFor, removesHold} from "./hold.js";
import type {Source} from "../source.js";
import type {Drive, Input, Motion, Motions} from "./inputs.js";

// Brackets distinguish a saved selection of individual fields from an
// author's unqualified parameter hint. Removing this line restores that
// original hint. Older readers render exactly the same construction.
const spec = /^\s*#\s*drag\s+([a-zA-Z_]\w*)\s*:\s*\[([^\]]*)\]\s*$/;
export const dragKey = (q: Input) =>
  q.owner === "@" ? "@" + q.field : (q.peer ? q.owner + "+" + q.peer : q.owner) + "." + q.field;

export function dragInputs(motion: Motion) {
  const slots = new Map<string, Input>();
  for (const drive of motion.drives) if (!drive.held) for (const v of drive.inputs) slots.set(dragKey(v), v);
  return slots;
}

export function overlapsInput(a: Input, b: Input) {
  if (a.field !== b.field) return false;
  return a.owner === b.owner || a.owner === b.peer || a.peer === b.owner || (!!a.peer && a.peer === b.peer);
}

function resolve(m: Motion, keys: string[]) {
  if (keys.length === 0 || keys.length > 24) return;
  const options = dragInputs(m);
  const inputs: Input[] = [];
  for (const key of keys) {
    const p = options.get(key);
    if (!p || inputs.some((q) => overlapsInput(q, p))) return;
    inputs.push(p);
  }
  return inputs;
}

function selection(s: Source, id: string) {
  for (const line of s.lines) {
    const found = line.match(spec);
    if (found?.[1] === id) return found[2].split(",").map((key) => key.trim());
  }
}

/** Retarget saved field choices when a coordinate is linked or released.
 * Another point's unrelated settings should remain byte-for-byte intact. */
export function remapDragSetting(line: string, map: (id: string, key: string) => string[]) {
  const m = line.match(spec);
  if (!m) return line;
  const old = m[2].split(",").map((s) => s.trim());
  const fields = [...new Set(old.flatMap((key) => map(m[1], key)))];
  if (fields.join(",") === old.join(",")) return line;
  return fields.length ? "# drag " + m[1] + ": [" + fields.join(", ") + "]" : "";
}

export function isDeletedDragSetting(line: string, deleted: ReadonlySet<string>) {
  const id = line.match(spec)?.[1];
  return (!!id && deleted.has(id)) || removesHold(line, deleted);
}

export function hasDragSetting(s: Source, id: string) {
  return !!selection(s, id);
}

export function setDragSetting(s: Source, motion: Motion, keys?: string[]) {
  const id = motion.id;
  const row = s.byId.get(id);
  if (!row) throw Error(t('조절할 작도점을 다시 선택하세요.'));
  if (keys && !resolve(motion, keys)) throw Error(t('겹치지 않는 입력값을 1개에서 24개까지 선택하세요.'));
  return s.lines
    .flatMap((line, index) => {
      // An explicit replacement takes precedence over the old inverse.
      if (line.match(spec)?.[1] === id || (keys && isHoldFor(line, id))) return [];
      if (index === row.index && keys) return ["# drag " + id + ": [" + keys.join(", ") + "]", line];
      return [line];
    })
    .join("\n");
}

export function savedCaption(fields: Input[]) {
  const labels = new Map<string, string[]>();
  for (const p of fields) {
    const k = p.owner === "@" ? (p.title ?? p.field) : p.peer ? p.owner + "·" + p.peer : p.owner;
    const label = p.owner !== "@" && ["x", "y", "z"].includes(p.field) ? p.field.toUpperCase() : "";
    const parts = labels.get(k) ?? [];
    if (label) parts.push(label);
    labels.set(k, parts);
  }
  return [...labels].map(([k, v]) => k + (v.length === 1 ? " " + v[0] : "")).join(" · ");
}

/** Apply only after graph traversal. A saved choice for M does not
 * restrict what its descendants or another selected point may edit. */
export function applyDragSettings(s: Source, motions: Motions) {
  const seen = new Set<string>();
  for (const line of s.lines) {
    const match = line.match(spec);
    if (!match || seen.has(match[1])) continue;
    seen.add(match[1]);
    const m = motions.get(match[1]);
    if (!m) continue;
    const keys = match[2].split(",").map((q) => q.trim());
    const inputs = resolve(m, keys);
    if (!inputs) continue;
    const index = m.drives.findIndex(
      (d) => d.inputs.length === keys.length && d.inputs.every((v) => keys.includes(dragKey(v))),
    );
    const group: Drive =
      index < 0
        ? {name: t("선택한 입력"), custom: true, inputs, support: !!m.local, caption: savedCaption(inputs)}
        : m.drives.splice(index, 1)[0];
    m.drives.unshift({...group, saved: true});
    m.primary = true;
  }
  return motions;
}
