import { t as tr } from "../i18n/index.js";
import type {SignalAxis, SignalPlotMark as Plot} from "./signal-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {parseClipboard} from "../workspace/sheet.js";
import {readChartNumber} from "./chart-cells.js";
import {
  addPlotSeries,
  axesDraft,
  chartDefaults,
  readCoordinates,
  type PlotMethod,
  type InkStyle,
} from "./plot-compose.js";
import {plotLabels} from "./plot-points.js";
import {signalAxes} from "./signal-scales.js";
import {niceStep} from "./numeric-axis.js";
import {compact} from "./axis-break.js";

type Row = Point & {name?: string};
export function readPlotTable(raw: string): Row[] {
  const text = raw.replace(/^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g, "");
  const first = text.split(/\r?\n/, 1)[0];
  const delimiter = first.includes("\t") ? "\t" : first.includes(";") ? ";" : first.includes(",") ? "," : undefined;
  const rows = delimiter ? parseClipboard(text, delimiter) : text.split(/\r?\n/).map((s) => s.trim().split(/\s+/));
  const fields = rows[0].map((s) => s.trim().toLowerCase());
  if (fields.length !== 3) return readCoordinates(text);
  const tests = [
    /^(?:x|가로|가로축|x좌표|가로값)$/,
    /^(?:y|세로|세로축|y좌표|세로값)$/,
    /^(?:이름|지점명?|번호|기호|라벨|표기|지역|지역명|name|label|id)$/,
  ];
  const recognized = tests.map((r) => fields.findIndex((f) => r.test(f.replaceAll(" ", ""))));
  const hasHeader =
    recognized.filter((i) => i >= 0).length >= 2 ||
    fields.every((s) => s && !Number.isFinite(Number(s.replace("−", "-"))));
  let [x, y, name] = hasHeader ? recognized : [-1, -1, -1];
  if (name < 0) {
    if (x >= 0 && y >= 0) name = 3 - x - y;
    else if (hasHeader) name = x === 0 || y === 0 ? 2 : 0;
    else {
      const isNumber = (s: string) => s.trim() && Number.isFinite(Number(s.replace("−", "-")));
      if (!isNumber(fields[0])) name = 0;
      else if (!isNumber(fields[2])) name = 2;
      else throw Error(tr('세 열을 붙여넣을 때는 첫 행에 이름, X, Y를 적어 주세요.'));
    }
  }
  if (x < 0) x = y >= 0 ? 3 - name - y : name === 0 ? 1 : 0;
  if (y < 0) y = 3 - name - x;
  if (new Set([x, y, name]).size !== 3) throw Error(tr('표의 첫 행에 이름, X, Y를 한 번씩 적어 주세요.'));
  const data: Row[] = [];
  for (const [i, cells] of rows.entries()) {
    if ((i === 0 && hasHeader) || cells.every((s) => !s.trim())) continue;
    if (cells.length !== 3) throw Error(tr('{0}행의 이름, X, Y 세 열을 확인하세요.', i + 1));
    const a = readChartNumber(cells[x], i, x),
      b = readChartNumber(cells[y], i, y);
    if (a === null || b === null) throw Error(tr('{0}행에 X와 Y를 모두 입력하세요.', i + 1));
    data.push({name: cells[name].trim(), x: a, y: b});
  }
  if (!data.length) throw Error(tr('제목 아래에 좌표를 입력하세요.'));
  return data;
}

export const onlyPoints = (m: Plot) =>
  m.series.length === 1 &&
  m.series[0].kind === "curve" &&
  m.series[0].markersOnly === true &&
  !m.series[0].xScale &&
  !m.series[0].yScale;
export const symmetricPlane = (m: Plot) =>
  !m.frame &&
  !m.aux?.length &&
  !m.bands?.length &&
  !m.guides?.length &&
  [m.xAxis, m.yAxis].every((a) => a.max > 0 && a.min === -a.max && !a.crossAt && a.breakAt === undefined) &&
  m.series.every((s) => s.kind === "curve" && s.markersOnly);

/** Keep the print bounds and the zero crossing fixed. Both sides have the
 * same interval even if every observed value falls in one quadrant. */
export function fitPlane(m: Plot, data: Point[]): Plot {
  if (!symmetricPlane(m)) return m;
  const fs = m.fontSize ?? 26;
  const points = data.concat(m.series.flatMap((s) => (s.kind === "curve" ? s.knots : [])));
  function fitted(a: SignalAxis, h: boolean): SignalAxis {
    const peak = points.reduce((n, p) => Math.max(n, Math.abs(h ? p.x : p.y)), 0);
    if (!peak) return a;
    const step = niceStep(peak * 1.4),
      count = Math.ceil((peak * 1.025) / step);
    const max = compact(step * count);
    if (!(max >= peak && Number.isFinite(max) && count > 0 && count <= 12))
      throw Error(tr('축을 맞출 수 없습니다. 좌표의 단위를 확인하세요.'));
    const unit = compact((a.unit * a.max) / max);
    if (!(unit > 0 && Number.isFinite(unit))) throw Error(tr('좌표의 단위를 확인하세요.'));
    const digits = String(-max).length;
    const skip = Math.max(1, Math.ceil(((h ? Math.max(1.55, 0.52 * digits + 0.3) : 1.26) * fs) / (unit * step)));
    const ticks = Array.from({length: 2 * count + 1}, (_, i) => i - count)
      .filter((i) => i !== 0 && (a.arrow === false || i < count))
      .map((i) => {
        const at = compact(i * step),
          text = String(at).replace("-", "−");
        return {
          at,
          label:
            i % skip
              ? undefined
              : {
                  text,
                  dx: h ? 0 : compact(-fs * (0.47 + 0.232 * text.length)),
                  dy: h ? compact(fs * 0.91) : 0,
                  fontSize: compact(fs * 0.92),
                },
        };
      });
    return {...a, min: -max, max, unit, ticks};
  }
  const xAxis = fitted(m.xAxis, true),
    yAxis = fitted(m.yAxis, false);
  const lines = (a: SignalAxis) => a.ticks?.map((t) => t.at).filter((v) => Math.abs(v) < a.max && v !== 0) ?? [];
  return {
    ...m,
    xAxis,
    yAxis,
    ...(m.grid
      ? {
          grid: {
            ...m.grid,
            left: -xAxis.max,
            right: xAxis.max,
            bottom: -yAxis.max,
            top: yAxis.max,
            columns: lines(xAxis),
            rows: lines(yAxis),
          },
        }
      : {}),
  };
}

export function pastePlot(
  m: Plot,
  raw: string,
  kind: PlotMethod,
  style: InkStyle,
  options: {fit?: boolean; replace?: boolean} = {},
) {
  const points = readPlotTable(raw);
  const replace = options.replace && onlyPoints(m);
  const plot = replace ? {...m, series: []} : m;
  const source = options.fit ? fitPlane(plot, points) : plot;
  const result = addPlotSeries(source, points, kind, style);
  const trace = result.mark.series.at(-1)!;
  if (trace.kind === "curve") {
    if (replace) {
      const prior = m.series[0];
      if (prior.kind === "curve" && trace.markersOnly) {
        trace.stroke = prior.stroke ?? trace.stroke;
        trace.dot = prior.dot || trace.dot;
        trace.label = prior.label;
        trace.labelAt = prior.labelAt;
      }
      trace.id = prior.id;
      result.part = "series:" + trace.id;
    }
    if (style.names === undefined && points.some((p) => p.name)) {
      const labels = plotLabels(
        points,
        signalAxes(source).view().map,
        m.fontSize ?? 26,
        points.map((p) => p.name ?? ""),
      );
      labels.forEach((label, i) => {
        if (label.text) trace.knots[i].label = label;
      });
    }
  }
  return result;
}

export function makeQuadrantPlot(cx: number, cy: number, k = 1): Plot {
  const m = axesDraft("plotPlane", cx - 128 * k, cy - 106 * k, 256 * k, 212 * k, 15 * k, k, {
    ...chartDefaults,
    axisTitles: false,
  });
  m.name = "사분면 산점도";
  m.origin = {text: "0", dx: -8 * k, dy: 13.5 * k};
  m.xAxis.arrow = false;
  m.yAxis.arrow = false;
  m.xAxis.title = {text: "(℃)", dx: 19 * k, dy: 13 * k};
  m.yAxis.title = {text: "(mm)", dx: -16 * k, dy: -16 * k};
  return pastePlot(
    m,
    "지점,X,Y\nA,-2,37\nB,-0.9,49\nC,1.4,63\nD,-0.8,-73",
    "points",
    {stroke: "#111111", width: k, radius: 3.4 * k, dot: true, dashed: false},
    {fit: true},
  ).mark;
}
