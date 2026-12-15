import {nextId} from "../science-edit.js";
import type {ParticleItem, ParticleSceneMark} from "./particle-types.js";
import {particleLayout} from "./particle-geometry.js";

export function clusterMembers(items: ParticleItem[], i: number) {
  const anchor = items[i];
  return items.flatMap((q, j) =>
    j === i || (anchor.cluster && q.cluster === anchor.cluster && q.frame === anchor.frame) ? [j] : [],
  );
}
const digits = (v: number) => +v.toFixed(5);
/** Rotate in the local coordinates of the selected atom. Its other members
 * keep their radii, z order and external links through their existing IDs. */
export function rotateCluster(m: ParticleSceneMark, i: number, degrees: number) {
  const items = m.particles.slice();
  const {x, y} = items[i],
    rad = (degrees * Math.PI) / 180,
    c = Math.cos(rad),
    s = Math.sin(rad);
  for (const j of clusterMembers(items, i)) {
    const q = items[j],
      u = q.x - x,
      v = q.y - y;
    items[j] = {...q, x: digits(x + u * c + v * s), y: digits(y + v * c - u * s)};
    if (q.angle !== undefined || q.trail || m.species.find((style) => style.id === q.species)?.orbit)
      items[j].angle = digits(((q.angle ?? 0) + degrees) % 360);
  }
  return items;
}
// Look for a nearby gap before copying into a crowded field of view. One
// translation per copy keeps the relative positions of all atoms intact.
function copyShift(all: ReturnType<typeof particleLayout>["particles"], members: Set<number>) {
  const cluster = all.filter((t) => members.has(t.i));
  const step = 3 * Math.max(...cluster.map((t) => t.r));
  let best = {x: step, y: 0},
    cost = Infinity;
  if (cluster.length * all.length > 100000) return best;
  for (let layer = 1; layer <= 4; layer++) {
    for (let slot = 0; slot < 12; slot++) {
      const angle = (slot * Math.PI) / 6;
      const x = layer * step * Math.cos(angle),
        y = layer * step * Math.sin(angle);
      let total = 0;
      for (const t of cluster) {
        if (t.frame?.q.clip) {
          const f = t.frame;
          const u = (t.q.x + x) / Math.max(0.01, f.w - t.r),
            v = (t.q.y + y) / Math.max(0.01, f.h - t.r);
          total += 1000 * Math.max(0, (f.oval ? Math.hypot(u, v) : Math.max(Math.abs(u), Math.abs(v))) - 1);
        }
        for (const other of all) {
          if (other.q.frame !== t.q.frame) continue;
          total += Math.max(0, 1.08 - Math.hypot(t.x + x - other.x, t.y + y - other.y) / (t.r + other.r));
        }
      }
      if (total < cost) {
        best = {x, y};
        cost = total;
      }
      if (total === 0) return best;
    }
  }
  return best;
}
export function atomSelection(m: ParticleSceneMark, keys: string[]) {
  if (!keys.length || !keys.every((k) => /^particles:\d+$/.test(k))) return;
  const selected = [...new Set(keys.map((k) => Number(k.split(":")[1])))];
  const items = m.particles;
  if (!selected.every((i) => items[i])) return;
  const first = items[selected[0]];
  const members = new Set(selected.flatMap((i) => clusterMembers(items, i)));
  const canGroup =
    selected.length > 1 &&
    selected.every((i) => items[i].frame === first.frame) &&
    (!first.cluster || selected.some((i) => items[i].cluster !== first.cluster));
  const canRelease = selected.some((i) => !!items[i].cluster);
  const key = (i: number) => "particles:" + i;
  const names = items.map((a) => ({id: a.cluster ?? ""}));
  function group(release = false) {
    const next = structuredClone(m);
    const id = nextId(names, "M");
    for (const i of members) {
      if (release) delete next.particles[i].cluster;
      else next.particles[i].cluster = id;
    }
    return {next, keys: selected.map(key)};
  }
  function duplicate() {
    const next = structuredClone(m);
    const layout = particleLayout(m).particles;
    const remap = new Map<string, string>(),
      clusters = new Map<string, string>();
    const delta = copyShift(layout, members);
    const used = names.slice();
    const ids: number[] = [];
    const seen = new Map<number, number>();
    for (let i = 0; i < items.length; i++)
      if (members.has(i)) {
        const q = structuredClone(items[i]);
        const id = nextId(next.particles, "P");
        remap.set(q.id, id);
        q.id = id;
        if (q.cluster) {
          const k = JSON.stringify([q.frame, q.cluster]);
          if (!clusters.has(k)) {
            const nextName = nextId(used, "M");
            used.push({id: nextName});
            clusters.set(k, nextName);
          }
          q.cluster = clusters.get(k)!;
        }
        q.x = digits(q.x + delta.x);
        q.y = digits(q.y + delta.y);
        seen.set(i, next.particles.length);
        next.particles.push(q);
      }
    for (const g of m.guides ?? []) {
      if (typeof g.from !== "string" || typeof g.to !== "string") continue;
      const from = remap.get(g.from),
        to = remap.get(g.to);
      if (from && to) next.guides!.push({...structuredClone(g), from, to});
    }
    for (const i of selected) ids.push(seen.get(i)!);
    return {next, keys: ids.map(key)};
  }
  function bond() {
    if (selected.length !== 2) return;
    const from = first.id,
      to = items[selected[1]].id;
    const existing =
      m.guides?.findIndex((g) => g.dots && ((g.from === from && g.to === to) || (g.from === to && g.to === from))) ??
      -1;
    if (existing >= 0) return {next: m, keys: ["guides:" + existing]};
    const radius = digits((m.fontSize ?? 22) * 0.064);
    const guides = [...(m.guides ?? []), {from, to, surface: true, dots: {radius, spacing: digits(radius * 4.2)}}];
    return {next: {...m, guides}, keys: ["guides:" + (guides.length - 1)]};
  }
  return {canGroup, canRelease, duplicate, group, bond, canConnect: selected.length === 2, grouped: canRelease};
}
