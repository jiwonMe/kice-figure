import { t as tr } from "../../i18n/index.js";
import {surveyProjection, retainPath, placeSurveyTags} from "./survey.js";
import {labelBox} from "../../graphics/diagram-label.js";
import {levelPaths} from "./march.js";
import {fieldLine, fieldLayout} from "./layout.js";
import {hatchDefaults} from "./actions.js";
import type {IsolineMapMark as Field, ObservationGrid, ContourLine, SiteLocation} from "./types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {address, parseClipboard} from "../../workspace/sheet.js";
import {printLabelWidth} from "../../print/typography.js";

export type GridMode = "add" | "revise" | "replace";
export function observationNumber(s: string) {
  const trimmed = s.trim().replace(/^−/, "-");
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed) ? Number(trimmed) : NaN;
}
export function readGrid(text: string) {
  // Whitespace outside a CSV cell is harmless. The first or last tab,
  // however, is a real (empty) measurement and must keep its position.
  const source = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/^\n+|\n+$/g, "");
  if (!source.trim()) throw Error(tr('관측값을 두 행, 두 열 이상 입력하세요.'));
  const data = source.includes("\t")
    ? parseClipboard(source)
    : source.includes(",")
      ? parseClipboard(source, ",")
      : source.split("\n").map((s) => s.trim().split(/\s+/));
  return data.map((r, i) => {
    if (r.length !== data[0].length)
      throw Error(tr('{0}행은 {1}열입니다. 첫 행과 같은 {2}열을 입력하세요.', i + 1, r.length, data[0].length));
    return r.map((cell, j) => {
      const n = observationNumber(cell);
      if (!Number.isFinite(n)) throw Error(tr('{0}에 단위 없이 숫자만 입력하세요.', address(i, j)));
      return n;
    });
  });
}
export function gridRange(values: number[][]) {
  if (!Array.isArray(values) || values.length < 2 || !Array.isArray(values[0]) || values[0].length < 2)
    throw Error(tr('관측값은 두 행, 두 열 이상이어야 합니다.'));
  const count = values[0].length;
  if (values.length * count > 65536) throw Error(tr('관측값이 너무 많습니다. 범위를 줄이거나 격자를 나눠 주세요.'));
  let min = Infinity,
    max = -Infinity;
  values.forEach((r, i) => {
    if (!Array.isArray(r) || r.length !== count) throw Error(tr('{0}행의 관측값 개수를 확인하세요.', i + 1));
    r.forEach((x, j) => {
      if (!Number.isFinite(x)) throw Error(tr('{0}에 유한한 수를 입력하세요.', address(i, j)));
      min = Math.min(min, x);
      max = Math.max(max, x);
    });
  });
  if (!Number.isFinite(max - min)) throw Error(tr('관측값의 범위가 너무 큽니다. 단위를 바꿔 주세요.'));
  if (min === max) throw Error(tr('관측값이 모두 같습니다. 다른 값이 있는 범위를 넣으세요.'));
  return {min, max, rows: values.length, cols: count};
}

function thresholds(grid: ObservationGrid) {
  const {min, max} = gridRange(grid.values),
    {step, start, majorEvery = 5} = grid;
  if (!Number.isFinite(step) || step <= 0) throw Error(tr('수치 간격은 0보다 큰 값이어야 합니다.'));
  if (start != null && !Number.isFinite(start)) throw Error(tr('첫 수치에 숫자를 입력하세요.'));
  if (!Number.isInteger(majorEvery) || majorEvery < 1) throw Error(tr('굵은 선 간격은 1 이상의 정수입니다.'));
  const base = start ?? 0;
  const first = Math.max(start == null ? -Infinity : 0, Math.floor((min - base) / step + 1e-10) + 1);
  const end = Math.ceil((max - base) / step - 1e-10);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(end) || end - first > 128)
    throw Error(tr('등치선 값이 128종을 넘습니다. 수치 간격을 넓혀 주세요.'));
  if (end <= first) throw Error(tr('{0}과 {1} 사이에 등치선이 없습니다. 첫 수치나 간격을 조절하세요.', min, max));
  return Array.from({length: end - first}, (_, i) => {
    const n = first + i;
    const raw = base + n * step;
    // Drop arithmetic noise (e.g. -0.3 + 3 * 0.1), but never merge levels.
    const v = Math.abs(raw) < step * 1e-12 ? 0 : Number(raw.toPrecision(14));
    if (Math.abs(v - raw) > step * 1e-6 || !(v > min && v < max))
      throw Error(tr('수치 간격에 비해 값이 너무 큽니다. 단위를 바꿔 주세요.'));
    return {v, major: n % majorEvery === 0};
  });
}

function observationLines(m: Field, grid: ObservationGrid) {
  const {values, smooth = false, unit = "", hollows} = grid;
  const levels = thresholds(grid);
  const cell = Math.sqrt(((m.width / (values[0].length - 1)) * m.height) / (values.length - 1));
  if (grid.geo) surveyProjection(m, grid.geo);
  const lines: ContourLine[] = [];
  const sw = m.strokeWidth ?? 1.25;
  let count = 0;
  const marked = new Set(m.lines.map((q) => q.id));
  let k = 0;
  for (const {v, major} of levels) {
    const value = String(v).replace(/^-/, "−") + unit;
    for (const p of levelPaths(values, v, m.width, m.height)) {
      const knots = retainPath(p.points, p.closed, cell, grid);
      if (!knots) continue;
      count += knots.length;
      if (count > 12000 || lines.length >= 500)
        throw Error(tr('선이 너무 촘촘합니다. 간격을 넓히거나 범위를 줄여 주세요.'));
      do {
        k++;
      } while (marked.has("G" + k));
      const q: ContourLine = {
        id: "G" + k,
        value,
        gridLevel: v,
        knots,
        closed: p.closed,
        smooth,
        labels: [],
        ...(major && {strokeWidth: +(sw * (grid.majorWeight ?? 1.65)).toFixed(4)}),
      };
      if (hollows && p.depression) {
        // Keep ticks inside small or narrow rings. Twice the area over
        // perimeter equals the radius for a circle.
        let twiceArea = 0,
          perimeter = 0;
        for (const [i, a] of p.points.entries()) {
          const b = p.points[(i + 1) % p.points.length];
          twiceArea += a.x * b.y - a.y * b.x;
          perimeter += Math.hypot(b.x - a.x, b.y - a.y);
        }
        const suggested = hatchDefaults(m),
          radius = Math.abs(twiceArea) / perimeter;
        if (radius > sw)
          q.hachures = {
            length: Math.min(grid.hatchLength ?? suggested.length, radius * 0.42),
            spacing: Math.min(grid.hatchSpacing ?? suggested.spacing, Math.max(sw * 3, perimeter / 5)),
          };
      }
      lines.push(q);
    }
  }
  if (!lines.length) throw Error(tr('주어진 구간에 그릴 수 있는 선이 없습니다.'));

  return lines;
}

type Area = Point & {w: number; h: number};
function placeNumbers(m: Field, lines: ContourLine[], fs: number, majorOnly: boolean) {
  const g = fieldLayout(m);
  const occupied: Area[] = g.sites.map(({x, y, radius}) => ({x, y, w: radius + fs, h: radius + fs}));
  for (const b of g.study.labels) occupied.push({x: b.x, y: b.y, w: b.width * 0.65, h: b.height * 0.8});
  for (const site of g.sites)
    if (site.s.label) {
      const b = labelBox(site.s.label, site, fs, 0, -fs * 0.9);
      occupied.push({x: b.x, y: b.y, w: b.width * 0.55, h: b.height * 0.55});
    }
  if (m.north) occupied.push({...m.north, w: m.north.height * 0.55, h: m.north.height * 0.65});
  if (m.scaleBar)
    occupied.push({
      ...m.scaleBar,
      x: m.scaleBar.x + m.scaleBar.width / 2,
      w: m.scaleBar.width * 0.5 + fs * 2,
      h: fs * 1.6,
    });
  for (const a of m.annotations ?? [])
    if ("text" in a)
      occupied.push({
        ...a,
        w: a.box ? a.box.width / 2 : printLabelWidth(a.text, a.fontSize ?? fs) * 0.5,
        h: a.box ? a.box.height / 2 : (a.fontSize ?? fs) * 0.5,
      });
  for (const q of g.lines) for (const v of q.labels) occupied.push({...v, w: v.width * 0.6, h: v.height * 0.7});
  const scene = lines.map((q) => fieldLine(m, q));
  // Give index lines priority. Suppress a number rather than printing it
  // over a neighbouring line. Its numeric value remains editable in the list.
  const all = [...scene, ...g.lines].map((line) => {
    // Cubics stay inside the convex hull of their control points.
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const v of line.knots)
      for (const off of [undefined, v.in, v.out]) {
        const x = v.x + (off?.x ?? 0),
          y = v.y + (off?.y ?? 0);
        left = Math.min(left, x - line.sw);
        right = Math.max(right, x + line.sw);
        top = Math.min(top, y - line.sw);
        bottom = Math.max(bottom, y + line.sw);
      }
    return {line, left, right, top, bottom};
  });
  const inOrder = scene
    .slice()
    .sort((a, b) => Number(!!b.q.strokeWidth) - Number(!!a.q.strokeWidth) || b.ruler.length - a.ruler.length);
  for (const line of inOrder) {
    if (majorOnly && !line.q.strokeWidth) continue;
    const width = printLabelWidth(line.text, line.fs),
      ruler = line.ruler;
    if (ruler.length < width + fs * 1.2 || (line.q.closed && ruler.length < 3.4 * (width + fs * 0.6))) continue;
    let best: (Area & {f: number; score: number}) | undefined;
    const half = width / 2 + fs * 0.22,
      r = fs * 0.59;
    for (let j = 0; j < 23; j++) {
      const f = (j + 0.5) / 23,
        p = ruler.at(f),
        a = line.follow ? (p.angle * Math.PI) / 180 : 0;
      const w = Math.abs(Math.cos(a)) * half + Math.abs(Math.sin(a)) * r,
        h = Math.abs(Math.cos(a)) * r + Math.abs(Math.sin(a)) * half;
      const gap = Math.min(p.x - w, p.y - h, m.width - p.x - w, m.height - p.y - h);
      if (gap <= 0 || occupied.some((b) => Math.abs(b.x - p.x) < b.w + w && Math.abs(b.y - p.y) < b.h + h)) continue;
      // Keep the line substantially straight across a printed number.
      const ends = [f - half / ruler.length, f + half / ruler.length];
      if (!line.q.closed && (ends[0] <= 0 || ends[1] >= 1)) continue;
      const turn = line.follow
        ? Math.max(
            ...ends.map((t) => {
              const end = ruler.at((t + 1) % 1);
              return 1 - Math.cos(((end.angle - p.angle) * Math.PI) / 180);
            }),
          )
        : 0;
      if (turn > 0.4) continue;
      const score = Math.min(gap / fs, 2.3) - 0.5 * Math.abs(Math.sin(a)) - Math.abs(f - 0.5) * 0.24 - turn;
      if (best && score <= best.score) continue;
      // Check the whole rotated label, including ends of a long unit.
      const box = {...p, angle: (a * 180) / Math.PI, width: half * 2, height: r * 2};
      if (
        all.some(({line: other, left, right, top, bottom}) => {
          if (other === line || left > p.x + w || right < p.x - w || top > p.y + h || bottom < p.y - h) return false;
          const ink = other.ruler.visible([box], other.sw);
          return ink.length !== 1 || ink[0].start !== 0 || ink[0].end !== 1;
        })
      )
        continue;
      best = {x: p.x, y: p.y, w, h, f, score};
    }
    if (best) {
      occupied.push(best);
      line.q.labels = [+best.f.toFixed(6)];
    }
  }
}

export function applyGrid(m: Field, grid: ObservationGrid, mode: GridMode = "revise") {
  const old = fieldLayout(m);
  const keep =
    mode === "replace"
      ? []
      : m.lines
          .filter((q) => mode === "add" || q.gridLevel == null)
          .map((q) => {
            if (q.gridLevel == null) return q;
            const c = {...q};
            delete c.gridLevel;
            return c;
          });
  const ids = new Set(keep.map((l) => l.id));
  const saved = old.sites.map(({s, x, y}) => {
    const p = s.position;
    if (!("line" in p) || ids.has(p.line)) return s;
    return {...s, position: {x, y}};
  });
  const draft: Field = {
    ...m,
    interval: grid.step,
    grid: structuredClone(grid),
    lines: keep,
    ...(m.stations && {stations: saved}),
  };
  delete draft.grid!.generate;
  const curves = observationLines(draft, grid);
  draft.lines = keep.concat(curves);
  if (m.stations?.length) {
    const layout = curves.map((q) => fieldLine(draft, q));
    draft.stations = old.sites.map(({s, x, y}) => {
      const p = s.position;
      if (!("line" in p) || ids.has(p.line)) return s;
      const prior = m.lines.find((l) => l.id === p.line);
      let best = Infinity,
        position: SiteLocation = {x, y};
      for (const l of layout) {
        if (prior?.gridLevel == null ? l.q.value !== prior?.value : l.q.gridLevel !== prior.gridLevel) continue;
        const hit = l.ruler.nearest({x, y});
        if (hit.distance < best) {
          best = hit.distance;
          position = {line: l.q.id, at: hit.at};
        }
      }
      return {...s, position};
    });
  }
  if (grid.labels === "tags" && grid.geo) placeSurveyTags(draft, curves, grid.geo);
  else if (grid.labels !== "none" && grid.labels !== "tags") {
    // Reserve the final positions of sites before choosing value locations.
    const pos = fieldLayout(draft).sites.map(({s, x, y}) => ({...s, position: {x, y}}));
    placeNumbers({...draft, lines: keep, stations: pos}, curves, draft.fontSize ?? 20, grid.labels === "major");
  }
  return {next: draft, curves, kept: keep.length};
}
