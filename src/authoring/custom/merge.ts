import { t } from "../../i18n/index.js";
import {ensure, object} from "../fields.js";

// Repeated scaling rounds coordinates to six decimals. It is still the same
// value when a new copy of the original is scaled in a single step.
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < 0.00005;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!object(a) || !object(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
}

function key(v: unknown) {
  if (!object(v)) return;
  const name = v.id ?? v.name;
  if (typeof name === "string" && name) return String(v.type ?? "") + "/" + name;
}
function ids(a: unknown[]) {
  const ids = a.map(key);
  if (ids.every((s): s is string => s !== undefined) && new Set(ids).size === ids.length) return ids;
}

const conflict = "직접 수정한 부분과 겹칩니다. 해당 수정을 되돌리거나 속성 연결을 해제한 뒤 개별 편집하세요.";

/** Keep direct edits on the canvas while changing a shared value. Untouched
 * children take the new drawing. Two changes to the same value need a choice. */
export function preserveEdits(base: unknown, live: unknown, next: unknown): unknown {
  if (same(base, next) || same(live, next)) return live;
  if (object(live) && live.locked) throw Error(t('잠긴 하위 요소가 있습니다. 잠금을 해제한 뒤 다시 시도하세요.'));
  if (same(base, live)) return next;
  if (Array.isArray(base) && Array.isArray(live) && Array.isArray(next)) {
    const b = ids(base),
      a = ids(live),
      n = ids(next);
    if (a && b && n) {
      // Keep the user's stacking order. Newly visible layers belong before
      // the next surviving neighbour, not unconditionally on top.
      const order = [...a];
      for (const [i, k] of n.entries())
        if (!b.includes(k) && !order.includes(k)) {
          const neighbour = n.slice(i + 1).find((q) => order.includes(q));
          order.splice(neighbour === undefined ? order.length : order.indexOf(neighbour), 0, k);
        }
      const merged = new Map<string, unknown>();
      for (const k of new Set([...b, ...order]))
        merged.set(k, preserveEdits(base[b.indexOf(k)], live[a.indexOf(k)], next[n.indexOf(k)]));
      return order.map((k) => merged.get(k)).filter((item) => item !== undefined);
    }
    ensure(live.length === base.length, conflict);
    const items: unknown[] = [];
    for (let i = 0; i < Math.max(base.length, next.length); i++) {
      const value = preserveEdits(base[i], live[i], next[i]);
      if (value !== undefined) items.push(value);
    }
    return items;
  }
  if (object(base) && object(live) && object(next)) {
    if ("type" in base) ensure(live.type === base.type && next.type === base.type, conflict);
    const entries: [string, unknown][] = [];
    const own = (q: Record<string, unknown>, k: string) => (Object.hasOwn(q, k) ? q[k] : undefined);
    for (const k of new Set([...Object.keys(base), ...Object.keys(live), ...Object.keys(next)])) {
      const value = preserveEdits(own(base, k), own(live, k), own(next, k));
      if (value !== undefined) entries.push([k, value]);
    }
    return Object.fromEntries(entries);
  }
  throw Error(conflict);
}
