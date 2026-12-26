import { t as tr } from "../i18n/index.js";
import type {RadialDiagramMark, RadialBand} from "./radial-types.js";
import {radialLayout} from "./radial-geometry.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function makeRadial(x: number, y: number, k = 1): RadialDiagramMark {
  return {
    type: "radialDiagram",
    x,
    y,
    radius: 105 * k,
    hole: 0.45,
    start: -16,
    fontSize: 21 * k,
    cycle: {width: 6.2 * k, strokeWidth: 0.88 * k},
    center: {text: "세포\n주기"},
    bands: [
      {
        slices: [
          {value: 9, label: {text: "M기"}},
          {value: 37, label: {text: "G_1기"}},
          {value: 31, label: {text: "S기"}},
          {value: 23, label: {text: "G_2기"}},
        ],
      },
    ],
  };
}
export function makeRadialLayers(x: number, y: number, k = 1): RadialDiagramMark {
  return {
    type: "radialDiagram",
    x,
    y,
    radius: 112 * k,
    fontSize: 21 * k,
    strokeWidth: 0,
    center: {text: "중심핵", haloWidth: 4 * k},
    bands: [
      {weight: 1, slices: [{value: 1, fill: "#919191"}]},
      {weight: 1.2, slices: [{value: 1, fill: "#b2b2b2", label: {text: "복사층", at: 0, haloWidth: 4 * k}}]},
      {slices: [{value: 1, fill: "#cccccc", label: {text: "대류층", at: 0, haloWidth: 4 * k}}]},
    ],
  };
}
export function makeRadialPie(x: number, y: number, k = 1): RadialDiagramMark {
  return {
    type: "radialDiagram",
    x,
    y,
    radius: 106 * k,
    fontSize: 18 * k,
    hole: 0,
    bands: [
      {
        slices: [
          {value: 55, fill: "#e5e5e5", label: {text: "A", depth: 0.61, percent: "below"}},
          {
            value: 27,
            label: {text: "B", depth: 0.63, percent: "below", haloWidth: 4 * k},
            pattern: {kind: "hatch", spacing: 6.5 * k},
          },
          {value: 18, label: {text: "C", depth: 0.7, percent: "below"}},
        ],
      },
    ],
  };
}
export function radialPart(m: RadialDiagramMark, key: string) {
  if (key === "diagram" || (key === "center" && m.center) || (key === "caption" && m.caption))
    return {kind: key, i: 0, j: 0} as const;
  const [kind, a, b] = key.split(":"),
    i = +a,
    j = +(b ?? "0");
  if (kind === "slice" && m.bands[i]?.slices[j]) return {kind, i, j} as const;
  if (kind === "guide" && m.guides?.[i]) return {kind, i, j} as const;
}
export function removeRadialPart(m: RadialDiagramMark, key: string) {
  const q = radialPart(m, key);
  if (!q || q.kind === "diagram") return m;
  const next = structuredClone(m);
  const {kind, i, j} = q;
  if (kind === "guide") next.guides!.splice(i, 1);
  else if (kind === "center" || kind === "caption") delete next[kind];
  else {
    const {slices} = next.bands[i];
    if (slices.length < 2) {
      if (next.bands.length === 1) return m;
      const removed = next.bands.splice(i, 1)[0];
      const neighbour = next.bands[Math.max(0, i - 1)];
      neighbour.weight = (neighbour.weight ?? 1) + (removed.weight ?? 1);
    } else {
      const removed = slices.splice(j, 1)[0];
      slices[Math.max(0, j - 1)].value += removed.value;
    }
  }
  return next;
}
export function splitSlice(m: RadialDiagramMark, i: number, j: number) {
  const next = structuredClone(m),
    {slices} = next.bands[i],
    q = slices[j];
  q.value /= 2;
  slices.splice(j + 1, 0, {value: q.value, label: {text: "새 구간"}});
  return {next, key: "slice:" + i + ":" + (j + 1)};
}
export function splitBand(m: RadialDiagramMark, i: number) {
  const next = structuredClone(m),
    q = next.bands[i];
  q.weight = (q.weight ?? 1) / 2;
  next.bands.splice(i + 1, 0, {weight: q.weight, slices: [{value: 1, fill: "#e6e6e6"}]});
  return {next, key: "slice:" + (i + 1) + ":0"};
}
function share(sum: number, value: number) {
  const min = Math.min(0.001, sum * 0.001);
  const rounded = +value.toPrecision(12);
  return Math.min(sum - min, Math.max(min, rounded));
}
/** Move only the common edge. Unrelated values and the total stay constant. */
export function resizeSlice(band: RadialBand, j: number, change: number, sweep: number) {
  const slices = structuredClone(band.slices);
  const prev = slices[j - 1],
    next = slices[j];
  if (!prev || !next) return slices;
  const value = prev.value + (change * slices.reduce((s, t) => s + t.value, 0)) / sweep;
  const sum = prev.value + next.value;
  prev.value = share(sum, value);
  next.value = +(sum - prev.value).toPrecision(14);
  return slices;
}
export function resizeBand(m: RadialDiagramMark, i: number, change: number) {
  const bands = structuredClone(m.bands);
  if (i < 1 || i >= bands.length) return bands;
  const {total, hole} = radialLayout(m);
  const a = bands[i - 1],
    b = bands[i],
    sum = (a.weight ?? 1) + (b.weight ?? 1);
  a.weight = share(sum, (a.weight ?? 1) + (change / (m.radius - hole)) * total);
  b.weight = +(sum - a.weight).toPrecision(14);
  return bands;
}
export function radialSheet(m: RadialDiagramMark, base: Path, i: number): Sheet {
  const {slices} = m.bands[i];
  return {
    headers: [tr("구간"), tr("값"), tr("채우기")],
    rows: slices.map((q) => [{value: q.label?.text ?? ""}, {value: q.value}, {value: q.fill ?? ""}]),
    write({row, col}, matrix) {
      const next = structuredClone(slices);
      matrix.forEach((line, j) =>
        line.forEach((raw, k) => {
          const x = col + k,
            y = row + j,
            where = address(y, x);
          if (x > 2 || y >= slices.length + 128) throw Error(tr('{0} 범위를 확인하세요.', where));
          while (next.length <= y) next.push({value: 1});
          const q = next[y];
          if (x === 0) {
            if (raw || q.label?.percent) q.label = {...q.label, text: raw};
            else delete q.label;
          } else if (x === 1) {
            if (!Number.isFinite(+raw) || +raw <= 0) throw Error(tr('{0} 0보다 큰 값을 입력하세요.', where));
            q.value = +raw;
          } else if (raw.trim()) q.fill = raw.trim();
          else delete q.fill;
        }),
      );
      return [[[...base, "bands", i, "slices"], next]];
    },
    append: () => [
      [
        [...base, "bands", i, "slices"],
        [...slices, {value: 1}],
      ],
    ],
    removeRow:
      slices.length > 1 ? (j) => [[[...base, "bands", i, "slices"], slices.filter((_, k) => j !== k)]] : undefined,
  };
}
