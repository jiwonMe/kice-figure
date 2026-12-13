import type {EnergyLevelsMark, EnergyTransition} from "./energy-types.js";
import {nextId} from "../science-edit.js";

export function energyPart(mark: EnergyLevelsMark, key: string) {
  for (const kind of ["levels", "transitions", "bands"] as const) {
    const i = mark[kind]?.findIndex((it) => key === kind + ":" + it.id) ?? -1;
    if (i >= 0) return {kind, i};
  }
  if (key.startsWith("breaks:")) {
    const i = Number(key.slice(7));
    if (mark.breaks?.[i]) return {kind: "breaks", i} as const;
  }
}

export function removeEnergyPart(mark: EnergyLevelsMark, key: string) {
  const sel = energyPart(mark, key);
  if (!sel || (sel.kind === "levels" && mark.levels.length <= 1)) return mark;
  if (sel.kind === "bands") return updateEnergyBand(mark, sel.i);
  const next = structuredClone(mark);
  if (sel.kind === "levels") {
    const [l] = next.levels.splice(sel.i, 1);
    if (next.transitions) next.transitions = next.transitions.filter((t) => t.from !== l.id && t.to !== l.id);
    if (next.bands) next.bands = next.bands.filter((b) => b.level !== l.id);
  } else next[sel.kind]!.splice(sel.i, 1);
  return next;
}

/** Insert where there is room, without renumbering existing physical levels. */
export function addLevel(mark: EnergyLevelsMark) {
  const id = nextId(mark.levels, "E");
  const edges = [0, ...mark.levels.map((l) => l.y), mark.height];
  let best = 0;
  for (let i = 1; i < edges.length - 1; i++) if (edges[i + 1] - edges[i] > edges[best + 1] - edges[best]) best = i;
  const y = (edges[best] + edges[best + 1]) / 2;
  const levels = [...mark.levels];
  levels.splice(best, 0, {id, y, energy: {text: id}});
  return {id, next: {...mark, levels}};
}

export function addTransition(mark: EnergyLevelsMark, at = 0) {
  const {levels, width, transitions = [], radial} = mark;
  if (levels.length < 2) throw new RangeError("A transition needs at least two levels");
  const index = levels[at] ? at : 0;
  const to = levels[index === levels.length - 1 ? index - 1 : index + 1];
  const id = nextId(transitions, "T");
  const start = radial?.start ?? 0,
    sweep = radial?.sweep ?? 90;
  const ts = transitions.map((t) =>
    radial ? ((t.angle ?? start + sweep / 2) - start) / sweep : (t.x ?? width / 2) / width,
  );
  const points = [0, ...ts.filter((x) => x > 0 && x < 1), 1].sort((a, b) => a - b);
  let best = 0;
  for (let i = 1; i < points.length - 1; i++) if (points[i + 1] - points[i] > points[best + 1] - points[best]) best = i;
  const k = (points[best] + points[best + 1]) / 2;
  const t: EnergyTransition = {
    id,
    from: levels[index].id,
    to: to.id,
    ...(radial ? {angle: start + sweep * k} : {x: width * k}),
    label: {text: id},
  };
  return {id, next: {...mark, transitions: [...transitions, t]}};
}

export function withProjection(mark: EnergyLevelsMark, radial: boolean): EnergyLevelsMark {
  if (radial === !!mark.radial) return mark;
  if (radial && mark.bands?.length) throw new TypeError("Energy bands require linear levels");
  const next = structuredClone(mark);
  if (!radial) {
    next.x -= next.width / 2;
    delete next.radial;
  } else {
    next.radial = {start: 40, sweep: 100};
    next.x += next.width / 2;
    if (next.height === next.levels.at(-1)!.y) next.height += next.fontSize ?? 26;
    for (const t of next.transitions ?? []) t.angle ??= 140 - (100 * (t.x ?? next.width / 2)) / next.width;
  }
  return next;
}

export function reverseTransition(t: EnergyTransition): EnergyTransition {
  const {from, to, fromCarrier, toCarrier, ...other} = t;
  return {
    ...other,
    from: to,
    to: from,
    ...(toCarrier && {fromCarrier: toCarrier}),
    ...(fromCarrier && {toCarrier: fromCarrier}),
  };
}

export function connectTransition(t: EnergyTransition, end: "from" | "to", level: string): EnergyTransition {
  if (t[end] === level) return t;
  const next = {...t, [end]: level};
  delete next[end === "from" ? "fromCarrier" : "toCarrier"];
  return next;
}

/** Preserve the last printed x when an attached carrier disappears. */
export function updateEnergyBand(
  mark: EnergyLevelsMark,
  i: number,
  value?: import("./energy-types.js").EnergyBand,
): EnergyLevelsMark {
  const next = structuredClone(mark);
  const [old] = next.bands!.splice(i, 1, ...(value ? [value] : []));
  for (const t of next.transitions ?? []) {
    for (const key of ["fromCarrier", "toCarrier"] as const) {
      const ref = t[key];
      if (ref?.band !== old.id) continue;
      if (value && ref.index < (value.carriers?.length ?? 0) && value.level === old.level) continue;
      t.x = old.x + old.width * old.carriers![ref.index];
      delete t[key];
    }
  }
  return next;
}
