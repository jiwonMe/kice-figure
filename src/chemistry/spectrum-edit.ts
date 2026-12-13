import type {SpectrumMark, SpectrumRow, SpectrumLine} from "./spectrum-types.js";
import {nextId} from "../science-edit.js";
import {spectrumLayout} from "./spectrum-geometry.js";

export function spectrumPart(m: SpectrumMark, key: string) {
  const i = m.references?.findIndex((r) => key === "ref:" + r.id) ?? -1;
  if (i >= 0) return {kind: "reference", i} as const;
  for (const [i, row] of m.rows.entries()) {
    if (key === "row:" + row.id) return {kind: "row", i} as const;
    const j = row.lines.findIndex((l) => key === "line:" + i + ":" + l.id);
    if (j !== -1) return {kind: "line", i, j} as const;
    const k = row.ranges?.findIndex((_, j) => key === "range:" + i + ":" + j) ?? -1;
    if (k !== -1) return {kind: "range", i, j: k} as const;
  }
}
export function removeSpectrumPart(m: SpectrumMark, key: string) {
  const sel = spectrumPart(m, key);
  if (!sel || (sel.kind === "row" && m.rows.length === 1)) return m;
  const next = structuredClone(m);
  const {i} = sel;
  switch (sel.kind) {
    case "reference": {
      const [ref] = next.references!.splice(i, 1);
      for (const row of next.rows)
        for (const line of row.lines) {
          if (line.at === ref.id) line.at = ref.at;
          if (line.separation?.reference === ref.id) delete line.separation;
        }
      break;
    }
    case "line": {
      const row = next.rows[i];
      const [line] = row.lines.splice(sel.j, 1);
      if (row.ranges) row.ranges = row.ranges.filter((r) => r.from !== line.id && r.to !== line.id);
      break;
    }
    case "range":
      next.rows[i].ranges!.splice(sel.j, 1);
      break;
    case "row":
      next.rows.splice(i, 1);
      break;
  }
  return next;
}

function midpoint(m: SpectrumMark, at: number[]) {
  const values = [m.min, ...at, m.max].sort((a, b) => a - b);
  let i = 0;
  for (let j = 1; j < values.length - 1; j++) if (values[j + 1] - values[j] > values[i + 1] - values[i]) i = j;
  return Number(((values[i] + values[i + 1]) / 2).toPrecision(12));
}

export function addSpectrumPart(m: SpectrumMark, what: "row" | "reference" | "line" | "range", index = 0) {
  const next = structuredClone(m),
    {bottom, value} = spectrumLayout(m),
    row = next.rows[index];
  const refs = m.references ?? [];
  if (what === "reference") {
    const id = nextId(refs, "R");
    (next.references ??= []).push({
      id,
      at: midpoint(
        m,
        refs.map((r) => r.at),
      ),
      arrow: true,
      label: {text: "*λ*_0"},
    });
    return {next, key: "ref:" + id};
  }
  if (what === "row") {
    const id = nextId(m.rows, "S");
    const item: SpectrumRow = {
      id,
      y: bottom + (m.fontSize ?? 26) * 0.8,
      height: row.height,
      label: {text: id},
      kind: row.kind,
      lines: [],
    };
    next.rows.push(item);
    return {next, key: "row:" + id};
  }
  if (what === "range") {
    if (row.lines.length < 2) throw new RangeError("Select two spectral lines");
    const ordered = row.lines.slice().sort((a, b) => value(a.at) - value(b.at));
    const ranges = (row.ranges ??= []);
    ranges.push({from: ordered[0].id, to: ordered.at(-1)!.id, label: {text: "X"}});
    return {next, key: "range:" + index + ":" + (ranges.length - 1)};
  }
  const id = nextId(row.lines, "L");
  const line: SpectrumLine = {
    id,
    at: midpoint(
      m,
      row.lines.map((l) => value(l.at)),
    ),
  };
  row.lines.push(line);
  return {next, key: "line:" + index + ":" + id};
}
