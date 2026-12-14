import type {StudyArea} from "../../graphics/study-area.js";
import {studyLayout} from "../../graphics/study-area.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {IsolineMapMark as Field} from "./types.js";
import type {FieldEdit} from "./edit.js";

export const isoArea = (i: number) => "isoArea:" + i;
const fix = (v: number) => +v.toFixed(4);
function unused(m: Field, areas = m.areas ?? []) {
  const ids = new Set([...areas, ...(m.stations ?? [])].flatMap((s) => [s.id, s.label?.text]));
  for (let i = 0; ; i++) {
    const id = i < 26 ? String.fromCharCode(65 + i) : "R" + (i - 25);
    if (!ids.has(id)) return id;
  }
}
export function addStudyArea(
  m: Field,
  p: Point = {x: m.width / 2, y: m.height / 2},
  rx = m.width * 0.12,
  ry = m.height * 0.16,
): FieldEdit {
  const id = unused(m),
    areas = m.areas ?? [];
  const a: StudyArea = {x: fix(p.x), y: fix(p.y), id, rx: fix(rx), ry: fix(ry), label: {text: id}};
  return {next: {...m, areas: [...areas, a]}, key: isoArea(areas.length)};
}

/** Preserve the location of a common label if its first ring is removed. */
export function removeStudyArea(areas: StudyArea[], i: number) {
  const old = areas[i];
  const result = areas.filter((_, k) => k !== i);
  const heir = result.find((a) => a.share === old.id);
  if (!heir) return result;
  return result.map((a) => {
    if (a.share !== old.id) return a;
    if (a !== heir) return {...a, share: heir.id};
    const next = {...a};
    delete next.share;
    if (old.label)
      next.label = {
        ...old.label,
        dx: fix(old.x - a.x + (old.label.dx ?? 0)),
        dy: fix(old.y - a.y + (old.label.dy ?? 0)),
      };
    return next;
  });
}
export function splitStudyLabels(areas: StudyArea[], indices: number[]) {
  const ids = new Set(indices.map((i) => areas[i].share ?? areas[i].id));
  return areas.map((a) => {
    if (!ids.has(a.share ?? a.id)) return a;
    const next = {...a};
    delete next.share;
    if (!next.label?.text) next.label = {text: a.id};
    else if (next.label.joint) {
      next.label = {...next.label};
      delete next.label.joint;
    }
    return next;
  });
}

export function externalLabel(m: Field, a: StudyArea, fs = a.label?.fontSize ?? m.fontSize ?? 20) {
  const t = ((a.angle ?? 0) * Math.PI) / 180;
  const up = Math.hypot(a.rx * Math.sin(t), a.ry * Math.cos(t));
  const side = Math.hypot(a.rx * Math.cos(t), a.ry * Math.sin(t));
  const d = fs * 1.65;
  const options = [
    {dx: 0, dy: -up - d},
    {dx: side + d, dy: 0},
    {dx: -side - d, dy: 0},
    {dx: 0, dy: up + d},
  ];
  const room = ({dx, dy}: {dx: number; dy: number}) =>
    Math.min(a.x + dx, m.width - a.x - dx, a.y + dy, m.height - a.y - dy);
  const choice = options.find((v) => room(v) > fs * 0.7) ?? options.sort((a, b) => room(b) - room(a))[0];
  return {dx: fix(choice.dx), dy: fix(choice.dy)};
}

export function combineStudyLabels(m: Field, indices: number[]): FieldEdit {
  const areas = m.areas ?? [],
    g = studyLayout(areas, m.fontSize ?? 20);
  const hosts = new Set(indices.map((i) => g.hosts[i]));
  const first = g.hosts[indices[0]];
  const head = areas[first];
  const members = areas.filter((_, i) => hosts.has(g.hosts[i]));
  const label = {...head.label, text: head.label?.text || head.id, leader: true};
  // Start a centred caption outside the union so every ring can have a lead.
  if (!label.dx && !label.dy) {
    const boxes = g.rings.filter((_, i) => hosts.has(g.hosts[i]));
    const x0 = Math.min(...boxes.map((b) => b.x - b.width / 2)),
      x1 = Math.max(...boxes.map((b) => b.x + b.width / 2));
    const y0 = Math.min(...boxes.map((b) => b.y - b.height / 2)),
      y1 = Math.max(...boxes.map((b) => b.y + b.height / 2));
    const x = (x0 + x1) / 2,
      y = (y0 + y1) / 2;
    const p = externalLabel(m, {...head, x, y, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2, angle: 0});
    label.dx = fix(x + p.dx - head.x);
    label.dy = fix(y + p.dy - head.y);
  }
  const next = areas.map((a, i) => (i === first ? {...head, label} : members.includes(a) ? {...a, share: head.id} : a));
  return {next: {...m, areas: next}, key: isoArea(first)};
}

export function duplicateStudyAreas(m: Field, indices: number[]) {
  const areas = [...(m.areas ?? [])],
    keys: string[] = [];
  const copied = new Map<string, string>();
  const shift = fix((m.fontSize ?? 20) * 1.1);
  for (const i of new Set(indices)) {
    const a = m.areas?.[i];
    if (!a) continue;
    const id = unused(m, areas);
    copied.set(a.id, id);
    const q = {...a, id, x: fix(a.x + shift), y: fix(a.y + shift), label: {...a.label, text: id}};
    keys.push(isoArea(areas.length));
    areas.push(q);
  }
  for (const a of areas.slice(areas.length - keys.length)) {
    if (a.share && copied.has(a.share)) a.share = copied.get(a.share);
    else delete a.share;
  }
  return {next: {...m, areas}, key: keys.at(-1) ?? "", keys};
}
