import { t as tr } from "../../i18n/index.js";
import {parseClipboard} from "../../workspace/sheet.js";
import {readChartNumber} from "../chart-cells.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";

const numberAt = (s: string, i: number, j: number) => {
  const v = readChartNumber(s, i, j);
  if (v === null) throw Error(tr('{0}행에 빠진 값이 있습니다.', i + 1));
  return v;
};

/** Kilometres along the transect, metres above sea level. A single column is evenly sampled. */
export function readElevation(input: string, distance: number): DiagramPoint[] {
  const text = input.trimEnd().replaceAll("\r\n", "\n");
  const separator = text.includes("\t") ? "\t" : text.includes(";") ? ";" : ",";
  const rows = parseClipboard(text, separator).filter((row) => row.some((v) => v.trim()));
  if (!rows.length) throw Error(tr('고도 자료를 붙여 넣어 주세요.'));
  if (rows.every((row) => row.length === 1)) {
    for (let i = 0; i < rows.length; i++) rows[i] = rows[i][0].trim().split(/\s+/);
  }
  const header = /^(거리|수평\s*거리|누적\s*거리|지점|고도|높이|해발|distance|height|elevation|x\b|y\b|km\b)/i.test(
    rows[0][0].trim(),
  );
  if (header) rows.shift();
  if (rows.length < 2) throw Error(tr('시작과 끝을 포함해 두 지점 이상 입력하세요.'));
  const n = rows[0].length;
  if (n > 2 || rows.some((row) => row.length !== n))
    throw Error(tr('고도 한 열 또는 거리와 고도 두 열의 행 수를 맞춰 주세요.'));
  if (n === 1 && !(Number.isFinite(distance) && distance > 0))
    throw Error(tr('고도 한 열을 사용할 때에는 전체 거리를 입력하세요.'));
  let previous = -Infinity;
  return rows.map((row, j) => {
    const i = j + Number(header);
    const x = n === 1 ? +((distance * j) / (rows.length - 1)).toPrecision(12) : numberAt(row[0], i, 0);
    const y = numberAt(row[n - 1], i, n - 1);
    if (!j && x !== 0) throw Error(tr('첫 지점의 누적 거리는 0 km로 입력하세요.'));
    if (x <= previous) throw Error(tr('{0}행의 거리를 앞 지점보다 크게 입력하세요.', i + 1));
    previous = x;
    return {x, y};
  });
}

export function describeProfile(points: DiagramPoint[]) {
  if (points.length < 2) throw Error(tr('두 지점 이상의 고도 자료가 필요합니다.'));
  let high = 0,
    low = 0;
  points.forEach((p, i) => {
    if (p.y > points[high].y) high = i;
    if (p.y < points[low].y) low = i;
  });
  return {high, low, distance: points.at(-1)!.x, minimum: points[low].y, maximum: points[high].y};
}

/** A teaching sketch, never an inferred or downloaded terrain model. */
export function sampleElevation(distance = 3000) {
  return [
    [0, 120],
    [0.08, 260],
    [0.13, 190],
    [0.18, 490],
    [0.27, 140],
    [0.4, 320],
    [0.45, 980],
    [0.5, 3680],
    [0.53, 3240],
    [0.54, 4710],
    [0.59, 2560],
    [0.61, 2770],
    [0.65, 470],
    [0.67, 30],
    [0.71, -370],
    [0.74, -4100],
    [0.76, -6070],
    [0.78, -3710],
    [0.82, -3950],
    [0.93, -3810],
    [0.95, -3290],
    [1, -3800],
  ].map(([t, y]) => ({x: +(distance * t).toPrecision(12), y}));
}
