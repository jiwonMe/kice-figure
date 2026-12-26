import { t } from "../../i18n/index.js";
import type {BenchKind, BenchAnchor, OpticalBenchMark} from "./bench-types.js";
import {benchLayout} from "./bench-geometry.js";
import {nextId, scienceSheet} from "../../science-edit.js";
import type {Path} from "../../workspace/figure-path.js";
import type {Sheet} from "../../workspace/sheet.js";

export function benchPart(m: OpticalBenchMark, key: string) {
  if (key === "axis" || (key === "construction" && m.construction)) return {kind: key, i: 0} as const;
  if (key.startsWith("parts:")) {
    const i = m.parts.findIndex((b) => b.id === key.slice(6));
    if (i >= 0) return {kind: "parts", i} as const;
  } else if (/^guides:\d+$/.test(key)) {
    const i = Number(key.slice(7));
    if (m.guides?.[i]) return {kind: "guides", i} as const;
  }
}

export function removeBenchPart(m: OpticalBenchMark, key: string) {
  const sel = benchPart(m, key);
  if (!sel || sel.kind === "axis") return m;
  const next = structuredClone(m);
  if (sel.kind === "construction") delete next.construction;
  else if (sel.kind === "guides") next.guides!.splice(sel.i, 1);
  else {
    const id = m.parts[sel.i].id;
    const {anchor} = benchLayout(m);
    const pin = (a: BenchAnchor) =>
      a === id || (typeof a === "object" && "part" in a && a.part === id) ? anchor(a) : a;
    for (const g of next.guides ?? []) {
      g.from = pin(g.from);
      g.to = pin(g.to);
    }
    if (m.construction?.object === id || m.construction?.lens === id) delete next.construction;
    next.parts.splice(sel.i, 1);
  }
  return next;
}

export function addBenchPart(m: OpticalBenchMark, kind: BenchKind | "distance" | "light" | "copy", selected = 0) {
  const next = structuredClone(m),
    {fs} = benchLayout(m),
    current = m.parts[selected];
  let key: string;
  if (kind === "distance" || kind === "light") {
    const first = current?.id ?? m.length * 0.28;
    const second = m.parts.find((_, i) => i !== selected)?.id ?? m.length * 0.71;
    const n = (next.guides ??= []).push(
      kind === "distance"
        ? {
            kind: "dimension",
            from: first,
            to: second,
            baseline: fs * 2.7,
            extension: fs * 0.3,
            label: "*d*",
          }
        : {
            kind: "arrow",
            from: typeof first === "string" ? {part: first, end: "top"} : first,
            to: second,
          },
    );
    key = "guides:" + (n - 1);
  } else {
    const id = nextId(m.parts, "P");
    const at = current ? (current.at + fs * 2.35) % m.length : m.length * 0.5;
    const part =
      kind === "copy"
        ? {...structuredClone(current), at, id}
        : {
            id,
            kind,
            at,
            ...(kind === "slit" && {separation: fs * (m.rail ? 0.73 : 1.85), aperture: fs * 0.18}),
            ...(kind === "point" && {dot: fs * 0.16, axisLabel: {text: id}}),
          };
    next.parts.push(part);
    key = "parts:" + id;
  }
  return {next, key};
}
export function benchSheet(m: OpticalBenchMark, base: Path): Sheet {
  const rows = benchLayout(m).parts.map(({part: b, height, width}) => ({
    id: b.id,
    kind: b.kind,
    at: b.at,
    height,
    width,
    offset: b.offset ?? 0,
    label: b.label?.text,
    foot: b.axisLabel?.text,
  }));
  const sheet = scienceSheet(rows, base, [
    {key: "id", name: "부품", locked: true},
    {key: "kind", name: "종류", locked: true},
    {key: "at", name: "위치", numeric: true},
    {key: "height", name: "높이", numeric: true},
    {key: "width", name: "폭", numeric: true},
    {key: "offset", name: "축 이탈", numeric: true},
    {key: "label", name: "표기", optional: true},
    {key: "foot", name: "축 표기", optional: true},
  ]);
  return {
    ...sheet,
    write(at, matrix) {
      const values = sheet.write(at, matrix)[0][1] as typeof rows;
      const parts = structuredClone(m.parts);
      parts.forEach((part, i) => {
        const r = values[i],
          old = rows[i];
        if (r.width <= 0) throw Error(t('부품의 폭은 양수입니다.'));
        if (!["object", "image", "point", "illumination"].includes(r.kind) && r.height <= 0)
          throw Error(t('장치의 높이는 양수입니다.'));
        for (const k of ["at", "height", "width", "offset"] as const) if (r[k] !== old[k]) part[k] = r[k];
        if (r.label) part.label = {...part.label, text: r.label};
        else delete part.label;
        if (r.foot) part.axisLabel = {...part.axisLabel, text: r.foot};
        else delete part.axisLabel;
      });
      benchLayout({...m, parts});
      return [[[...base, "parts"], parts]];
    },
  };
}
