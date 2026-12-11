import type {Data, EncodeEntry, Mark} from "vega";
import type {PlotBounds, PlotEdge, PlotSeriesMark, SeriesLayer, SeriesPart} from "./types.js";
import {plotValueRef} from "./plot.js";

export function seriesLayers(series: PlotSeriesMark): SeriesLayer[] {
  return [...Object.values(series.projections ?? {}), series.line, series.points, series.labels]
    .filter((part): part is SeriesLayer => typeof part === "object");
}

export function plotSeries(series: PlotSeriesMark, plot: Required<PlotBounds>, allocate: (purpose: string) => string) {
  const x = plotValueRef(series.x, plot), y = plotValueRef(series.y, plot);
  const marks: Mark[] = [];
  const data: Data[] = [];
  function add(type: "rule" | "line" | "symbol" | "text", role: string, part: SeriesPart, coordinates: EncodeEntry, from = series.from) {
    const layer = part === true ? {} : part;
    marks.push({
      type, ...(layer.name && {name: layer.name}), from,
      style: [role, ...[layer.style ?? []].flat()],
      encode: {update: {...layer.encode, ...coordinates}}
    });
  }
  for (const [key, projection] of Object.entries(series.projections ?? {})) {
    const edge = key as PlotEdge;
    const limit = plotValueRef({plot: edge}, plot);
    // Draw from the axis toward the observation so dashed lines start in phase at the axis.
    add("rule", "kice:projection", projection, edge === "left" || edge === "right"
      ? {x: limit, x2: x, y} : {x, y: limit, y2: y});
  }
  if (series.line) add("line", "kice:line", series.line, {x, y});
  if (series.points) add("symbol", "kice:point", series.points, {x, y});
  if (series.labels) {
    let from = series.from;
    if (series.labels.at) {
      const rows = "data(" + JSON.stringify(from.data) + ")";
      const endpoint = series.labels.at === "first" ? rows + "[0]" : "peek(" + rows + ")";
      const name = allocate("endpoint");
      data.push({name, source: from.data, transform: [{type: "filter", expr: "datum === " + endpoint}]});
      from = {data: name};
    }
    add("text", "kice:point-label", series.labels, {x, y, text: series.labels.text}, from);
  }
  return {marks, data};
}
