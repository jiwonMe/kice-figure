import { t } from "../i18n/index.js";
import type {CloudSample, PointCloudMark} from "./cloud-types.js";
import {cloudSamples} from "./cloud-geometry.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function makeCloud(x: number, y: number, k = 1): PointCloudMark {
  return {
    type: "pointCloud",
    x,
    y,
    dot: 0.96 * k,
    fontSize: 21 * k,
    layers: [{x: 0, y: 0, rx: 86 * k, ry: 86 * k, profile: "central", count: 3200, spread: 0.225, seed: 42}],
    axes: [
      {length: 124 * k, angle: -143, label: {text: "*x*", dx: 7 * k, dy: 8 * k}},
      {length: 114 * k, angle: 0, label: {text: "*y*", dx: -7 * k, dy: 14 * k}},
      {length: 114 * k, angle: 90, label: {text: "*z*", dx: -11 * k, dy: 3 * k}},
    ],
  };
}
export function cloudPart(m: PointCloudMark, key: string) {
  if (key === "diagram" || (key === "caption" && m.caption)) return {kind: key, i: 0} as const;
  const [kind, j] = key.split(":"),
    i = +j;
  if ((kind === "layer" && m.layers[i]) || (kind === "axis" && m.axes?.[i])) return {kind, i} as const;
}
export function removeCloudPart(m: PointCloudMark, key: string) {
  const pick = cloudPart(m, key);
  if (!pick || pick.kind === "diagram") return m;
  const next = structuredClone(m);
  if (pick.kind === "layer") {
    if (m.layers.length === 1) return m;
    next.layers.splice(pick.i, 1);
  } else if (pick.kind === "axis") next.axes!.splice(pick.i, 1);
  else delete next.caption;
  return next;
}
export function cloudSheet(m: PointCloudMark, base: Path, i: number, start = 0): Sheet {
  const samples = cloudSamples(m.layers[i]);
  const out = (next: CloudSample[]) => [[[...base, "layers", i, "samples"], next] as [Path, CloudSample[]]];
  return {
    headers: ["가로 비율", "세로 비율", "점 배율"],
    rows: samples
      .slice(start, start + 250)
      .map(([x, y, s]) => [x, y, s ?? 1].map((value) => ({value: +value.toFixed(6)}))),
    write({row, col}, matrix) {
      const next = structuredClone(samples);
      matrix.forEach((line, j) =>
        line.forEach((raw, k) => {
          const x = col + k,
            y = start + row + j,
            where = address(y, x);
          if (x > 2 || y >= 20000) throw Error(t('{0} 범위를 확인하세요.', where));
          if (!raw.trim() || !Number.isFinite(+raw) || (x === 2 && +raw <= 0))
            throw Error(t('{0} 수치를 확인하세요.', where));
          while (next.length <= y) next.push([0, 0]);
          next[y][x] = +raw;
        }),
      );
      return out(next);
    },
    append: samples.length < 20000 ? () => out([...samples, [0, 0]]) : undefined,
    removeRow: samples.length > 1 ? (j) => out(samples.filter((_, k) => k !== j + start)) : undefined,
  };
}
