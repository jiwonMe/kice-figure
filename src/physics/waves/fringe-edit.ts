import { t } from "../../i18n/index.js";
import type {FringePatternMark, FringeStrip} from "./fringe-types.js";
import {fringeLayout} from "./fringe-geometry.js";
import type {Path} from "../../workspace/figure-path.js";
import {nextId, scienceSheet} from "../../science-edit.js";
import type {Sheet} from "../../workspace/sheet.js";

export function fringePart(m: FringePatternMark, key: string) {
  if (key === "strip" || (key === "measure" && m.measure) || (key === "title" && m.title))
    return {kind: key, i: 0} as const;
  if (key.startsWith("samples:")) {
    const i = m.samples?.findIndex((s) => s.id === key.slice(8)) ?? -1;
    if (i >= 0) return {kind: "samples", i} as const;
  }
}
export function removeFringePart(m: FringePatternMark, key: string) {
  const part = fringePart(m, key);
  if (!part || part.kind === "strip") return m;
  const next = structuredClone(m);
  if (part.kind === "samples") next.samples!.splice(part.i, 1);
  else delete next[part.kind];
  return next;
}
export function turnFringe(m: FringePatternMark) {
  const {width, height, x, y} = m;
  const next = {
    ...m,
    width: height,
    height: width,
    x: x + (width - height) / 2,
    y: y + (height - width) / 2,
    vertical: !m.vertical,
  };
  const note = m.measure?.label;
  if (note) next.measure = {...m.measure!, label: {...note, dx: note.dy, dy: note.dx}};
  return next;
}
export function newMeasure(m: FringeStrip, vertical: boolean, fs: number) {
  const {span} = fringeLayout(m, vertical);
  return {
    start: 0,
    baseline: span / 2 + fs * 1.25,
    label: {text: "Δ*x*", dx: vertical ? fs : 0, dy: vertical ? 0 : fs * 0.84},
  };
}
export function addFringePoint(m: FringePatternMark) {
  const id = nextId(m.samples ?? [], "P");
  const samples = m.samples ?? [];
  const {length} = fringeLayout(m, m.vertical);
  let at = 0;
  for (let n = 1; n <= samples.length && samples.some((s) => s.at === at); n++)
    at = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.5;
  if (Math.abs(at * m.period + (m.phase ?? 0)) > length / 2) at = 0;
  return {
    key: "samples:" + id,
    next: {...m, samples: [...samples, {id, at, label: {text: id}, halo: (m.fontSize ?? 26) * 0.14}]},
  };
}
export function fringeSheet(m: FringePatternMark, base: Path): Sheet {
  const rows = (m.samples ?? []).map((s) => ({
    id: s.id,
    at: s.at,
    offset: s.offset ?? 0,
    dot: s.dot ?? (m.fontSize ?? 26) * 0.16,
    label: s.label?.text,
  }));
  const data = scienceSheet(rows, base, [
    {key: "id", name: "점", locked: true},
    {key: "at", name: "차수", numeric: true},
    {key: "offset", name: "세로·가로", numeric: true},
    {key: "dot", name: "반지름", numeric: true},
    {key: "label", name: "표기", optional: true},
  ]);
  return {
    ...data,
    write(at, matrix) {
      const values = data.write(at, matrix)[0][1] as typeof rows;
      const samples = structuredClone(m.samples ?? []);
      samples.forEach((s, i) => {
        const r = values[i];
        if (r.dot <= 0) throw Error(t('점의 반지름은 양수입니다.'));
        s.at = r.at;
        if (r.offset !== rows[i].offset) s.offset = r.offset;
        if (r.dot !== rows[i].dot) s.dot = r.dot;
        if (r.label) s.label = {...s.label, text: r.label};
        else delete s.label;
      });
      return [[[...base, "samples"], samples]];
    },
  };
}
