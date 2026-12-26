import { t } from "../../i18n/index.js";
import type {Source} from "../source.js";
import type {Drive, Input, Motion, Motions} from "./inputs.js";

// A hold is a choice of inverse operation for a *single* point, not a
// replacement of a geometric definition. Printing and group moves are unchanged.
const hold = /^\s*#\s*hold\s+([a-zA-Z_]\w*)\s*:\s*([a-zA-Z_]\w*(?:\s*,\s*[a-zA-Z_]\w*)*)\s*$/;
export const maxHeld = 5;
export const holdName = "다른 점 고정";
export const holdCaption = (ids: string[]) =>
  ids.length > 2 ? t("{0} 외 {1}점 고정", ids[0], ids.length - 1) : t("{0} 고정", ids.join(" · "));
function parse(line: string) {
  const found = line.match(hold);
  if (found) return {id: found[1], held: found[2].split(",").map((v) => v.trim())};
}
export function heldPoints(source: Source, id: string) {
  for (const line of source.lines) {
    const saved = parse(line);
    if (saved?.id === id) return saved.held;
  }
}
export function isHoldFor(line: string, id: string) {
  return parse(line)?.id === id;
}
export function removesHold(line: string, gone: ReadonlySet<string>) {
  const saved = parse(line);
  return !!saved && [saved.id, ...saved.held].some((id) => gone.has(id));
}
/** A midpoint may have to move its other endpoint to keep a centroid
 * fixed. Include independent fields of *both* constructions. An input
 * absent from the moving point's own Jacobian can be essential here.
 * Keep fixed literal coordinates byte-identical by excluding them. */
export function heldDrive(motions: Motions, id: string, held: string[]): Drive | undefined {
  const target = motions.get(id);
  if (!target || !held.length || held.length > maxHeld || held.includes(id) || new Set(held).size !== held.length)
    return;
  const fields = new Map<string, Input>();
  const locked = new Map<string, Input>();
  for (const key of [id, ...held]) {
    const point = motions.get(key);
    if (!point || point.local === "space") return;
    for (const drive of point.drives) {
      if (drive.held) continue;
      // Translation pairs are shortcuts for coordinates which already
      // have independent columns. Never include both representations.
      for (const v of drive.inputs) {
        if (v.peer) continue;
        const k = v.owner + "." + v.field;
        if (!v.relation && held.includes(v.owner) && motions.get(v.owner)?.local === "free") {
          if (key === id) locked.set(k, v);
          continue;
        }
        if (!fields.has(k)) fields.set(k, v);
      }
    }
    // Even a fully blocked setting needs an identifiable drive. It
    // must never fall back to a move of a protected endpoint.
    if (key === id && !fields.size) for (const [k, v] of locked) fields.set(k, v);
    if (!fields.size || fields.size > 24) return;
  }
  return {name: holdName, caption: holdCaption(held), held, inputs: [...fields.values()], support: true};
}
export function setHold(s: Source, motions: Motions, id: string, held?: string[]) {
  const at = s.byId.get(id)?.index;
  if (at === undefined || !motions.has(id)) throw Error(t('옮길 점을 다시 선택하세요.'));
  if (held && !heldDrive(motions, id, held))
    throw Error(t('옮길 점에 쓸 수 있는 연결값이 없습니다. 고정할 점을 줄이거나 옮길 점을 바꿔 주세요.'));
  return s.lines
    .flatMap((line, index) => {
      if (isHoldFor(line, id)) return [];
      if (held && index === at) return ["# hold " + id + ": " + held.join(", "), line];
      return [line];
    })
    .join("\n");
}
/** Restore the author's original # drag when this override is removed. */
export function applyHolds(s: Source, motions: Motions) {
  for (const line of s.lines) {
    const row = parse(line);
    if (!row) continue;
    const m = motions.get(row.id);
    if (!m || m.drives[0]?.held) continue;
    const drive = heldDrive(motions, row.id, row.held);
    if (!drive) continue;
    m.drives.unshift(drive);
    m.fixed = false;
  }
  return motions;
}
export function withoutHold(m: Motion): Motion {
  return m.drives[0]?.held ? {...m, drives: m.drives.slice(1)} : m;
}
