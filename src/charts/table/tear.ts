import { t as tr } from "../../i18n/index.js";
import type {Mark} from "vega";
import {address, readAddress, type Point} from "../../workspace/cell-address.js";
import type {TableMark, TableTear} from "../table-types.js";

export const tearAddresses = (tear: TableTear) => [tear.start, ...(tear.steps ?? [])];
export function setTearAddresses(tear: TableTear, keys: string[]): TableTear {
  const {steps: _, ...rest} = tear;
  const [start, ...steps] = [...new Set(keys)];
  if (!start) throw Error(tr('찢김을 시작할 셀을 지정하세요.'));
  return {...rest, start, ...(steps.length ? {steps} : {})};
}

export function remapTear(tear: TableTear, map: (point: Point) => Point | undefined): TableTear | undefined {
  const keys = tearAddresses(tear).flatMap((key) => {
    const pos = readAddress(key),
      p = pos && map(pos);
    return p ? [address(p.row, p.col)] : [];
  });
  return keys.length ? setTearAddresses(tear, keys) : undefined;
}

type Corner = {x: number; y: number; row: number; col: number; index: number};
const limit = (x: number, max: number) => Math.max(0, Math.min(x, max));
const round = (x: number) => Math.round(x * 100) / 100;

/** Construct the union of lower corners. The contour is in table coordinates,
 * with a reflection for left-hand tears. Its seed is independent of zoom and
 * content. A clipping path keeps the paper behind the table visible. */
export function tearLayout(tear: TableTear, xs: number[], ys: number[]) {
  const w = xs.at(-1)!,
    h = ys.at(-1)!,
    left = tear.side === "left";
  const reflect = (x: number) => (left ? w - x : x);
  const point = (x: number, y: number) => round(reflect(x)) + "," + round(y);
  const corners: Corner[] = tearAddresses(tear)
    .map((key, index) => {
      const p = readAddress(key);
      if (!p || p.row >= ys.length - 1 || p.col >= xs.length - 1)
        throw Error(tr('찢김 시작 셀 {0}이 표 범위를 벗어났습니다.', key));
      const {row, col} = p;
      const dw = xs[col + 1] - xs[col],
        dh = ys[row + 1] - ys[row],
        inset = tear.inset ?? Math.min(4.4, dh * 0.15, dw * 0.15);
      const d = limit(inset + (tear.dx ?? 0), dw * 0.85);
      return {row, col, index, x: reflect(xs[left ? col + 1 : col]) + d, y: ys[row] + limit(inset, dh * 0.4)};
    })
    .sort((a, b) => a.row - b.row || a.x - b.x);
  const visible: Corner[] = [];
  for (const q of corners) if (!visible.length || q.x < visible.at(-1)!.x) visible.push(q);
  const covered = (r: number, c: number, colSpan = 1) =>
    visible.some((q) => r >= q.row && (left ? c + colSpan - 1 <= q.col : c >= q.col));
  let seed = (tear.seed ?? 47) >>> 0;
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed / 0x100000000) * 2 - 1;
  }
  const rough = tear.roughness ?? 0.53;
  let x = w,
    y = visible[0].y;
  const first = point(x, y);
  let outline = "";
  function line(u: number, v: number, amplitude: number) {
    const dx = u - x,
      dy = v - y,
      length = Math.hypot(dx, dy);
    if (length < 0.01) return;
    const n = Math.min(160, Math.ceil(length / 12)),
      magnitude = Math.min(amplitude, length * 0.08) * rough;
    let previous = {x, y};
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        offset = i === n ? 0 : noise() * magnitude;
      const next = {x: x + dx * t + (dy / length) * offset, y: y + dy * t - (dx / length) * offset};
      outline +=
        "Q" + point(previous.x, previous.y) + " " + point((previous.x + next.x) / 2, (previous.y + next.y) / 2);
      previous = next;
    }
    outline += "L" + point(u, v);
    x = u;
    y = v;
  }
  const handles: Corner[] = [];
  for (const [i, c] of visible.entries()) {
    const stop = visible[i + 1]?.y ?? h,
      delta = stop - c.y;
    const dx = xs[c.col + 1] - xs[c.col],
      dy = ys[c.row + 1] - ys[c.row];
    const slack = Math.min(x - c.x, c.x - (visible[i + 1]?.x ?? 0));
    const tilt = Math.sign(tear.slope ?? 0) * Math.min((Math.abs(tear.slope ?? 0) * delta) / 2, slack * 0.34);
    const u = c.x + tilt,
      v = c.x - tilt;
    const r = Math.min(delta * 0.62, (x - u) * 0.46, Math.max(3, dy * 0.5));
    const horizontal = Math.min(6.5, dy * 0.18, delta * 0.3);
    handles.push({...c, x: reflect(u), y: c.y});
    if (c.x === 0) {
      // If the final step reaches the outer edge, the rip leaves the sheet
      // there. Do not draw a stray vertical rule below the remaining page.
      line(0, c.y, horizontal);
      break;
    }
    line(u + r, c.y, horizontal);
    outline += "Q" + point(u, c.y) + " " + point(u + ((v - u) * r) / delta, c.y + r);
    x = u + ((v - u) * r) / delta;
    y = c.y + r;
    line(v, stop, Math.min(5, dx * 0.14));
  }
  const pad = Math.max(w, h) + 64;
  const clip =
    "M" +
    point(-pad, -pad) +
    "L" +
    point(w + pad, -pad) +
    "L" +
    point(w + pad, visible[0].y) +
    "L" +
    first +
    outline +
    "L" +
    point(x === 0 ? -pad : x, x === 0 ? y : h + pad) +
    "L" +
    point(-pad, h + pad) +
    "Z";
  return {clip, edge: "M" + first + outline, handles, covered};
}

export function tornTableInk(mark: TableMark, layout: ReturnType<typeof tearLayout>, marks: Mark[]): Mark[] {
  const shadow = mark.tear?.shadow ?? 0;
  const stroke = mark.strokeWidth ?? 1;
  const edge = (color: string, width: number, offset = 0): Mark => ({
    type: "path",
    encode: {
      update: {
        path: {value: layout.edge},
        stroke: {value: color},
        strokeWidth: {value: width},
        strokeJoin: {value: "round"},
        x: {value: mark.tear?.side === "left" ? -offset : offset},
        y: {value: offset},
      },
    },
  });
  return [
    ...(shadow ? [edge("#aaa", shadow + stroke, shadow * 0.6)] : []),
    {type: "group", clip: {path: {signal: JSON.stringify(layout.clip)}}, marks},
    edge(mark.stroke ?? "#111", Math.max(0.45, stroke)),
  ];
}
