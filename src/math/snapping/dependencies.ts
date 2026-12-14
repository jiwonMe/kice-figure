import type {Source} from "../source.js";
import {parentsOf} from "../dependencies.js";
import {choice, type Motions} from "../motion/inputs.js";
import {withoutHold} from "../motion/hold.js";

/** A moving support cannot attract its own point, even through another
 * construction or a shared formula. A selected hold can make it stable. */
export function affectedByDrag(s: Source, motions: Motions, ids: string[], drivers: ReadonlyMap<string, string>) {
  const changed = new Set(ids),
    pinned = new Set<string>();
  const vars = new Set<string>();
  for (const id of ids) {
    const item = motions.get(id);
    if (!item) continue;
    const m = ids.length > 1 ? withoutHold(item) : item;
    const active = choice(m, drivers.get(id));
    if (!active) {
      for (const option of m.constants ?? []) changed.add(option.curve);
      continue;
    }
    for (const k of active.held ?? []) pinned.add(k);
    for (const {owner, field, peer} of active.inputs) {
      if (active.contributors?.length && !active.contributors.includes(owner)) continue;
      if (owner === "@") vars.add(field);
      else changed.add(owner);
      if (peer) changed.add(peer);
    }
  }
  const uses = (value: string) => value.match(/[a-zA-Z_]\w*/g)?.some((name) => vars.has(name));
  const children = new Map<string, string[]>();
  if (vars.size) {
    const fields = s.lines.map((l) => l.match(/^\s*@(let|solve)\s*:\s*(\w+)\s*=\s*(.*)/)).filter((v) => !!v);
    let count = -1;
    while (count !== vars.size) {
      count = vars.size;
      for (const m of fields) if (uses(m[3])) vars.add(m[2]);
    }
  }
  for (const q of s.rows) {
    if (q.section !== "objects" || pinned.has(q.id)) continue;
    if (vars.size && [...s.lines[q.index].matchAll(/\$\{([^}]+)\}/g)].some((m) => uses(m[1]))) changed.add(q.id);
    for (const id of motions.get(q.id)?.sources ?? parentsOf(s, q)) {
      const next = children.get(id);
      if (next) next.push(q.id);
      else children.set(id, [q.id]);
    }
  }
  for (const id of pinned) changed.delete(id);
  for (const id of changed) for (const key of children.get(id) ?? []) changed.add(key);
  return changed;
}
