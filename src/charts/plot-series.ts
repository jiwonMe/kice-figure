import {splitAccessPath, type Data, type EncodeEntry, type Mark, type Transforms} from "vega";
import type {PlotBounds, PlotEdge, PlotSeriesMark, SeriesLayer, SeriesPart} from "../types.js";
import {plotValueRef} from "./plot.js";

export function seriesLayers(series: PlotSeriesMark): SeriesLayer[] {
  return [...Object.values(series.projections ?? {}), series.line, series.points, series.labels]
    .filter((part): part is SeriesLayer => typeof part === "object");
}

export function plotSeries(series: PlotSeriesMark, plot: Required<PlotBounds>, allocate: (purpose: string) => string) {
  const position = (v: PlotSeriesMark["x"]) => typeof v === "string" ? {scale: v, field: v} : plotValueRef(v, plot);
  const x = position(series.x), y = position(series.y);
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
    const horizontal = edge === "left" || edge === "right";
    let from = series.from;
    if (projection !== true && (projection.values || projection.reduce)) {
      // Select in data units before scaling. A window retains the winning row's
      // other fields, e.g. a dashed/solid style or a category-dependent color.
      const field = (v: PlotSeriesMark["x"]) => {
        if (typeof v === "string") return v;
        if (typeof v === "object" && "field" in v && typeof v.field === "string") return v.field;
        throw new TypeError("plotSeries projection selection requires a field coordinate");
      };
      const key = field(horizontal ? series.y : series.x);
      const transform: Transforms[] = [];
      if (projection.values) {
        const accessor = "datum" + splitAccessPath(key).map(k => "[" + JSON.stringify(k) + "]").join("");
        transform.push({type:"filter", expr:"indexof(" + JSON.stringify(projection.values) + ", " + accessor + ") >= 0"});
      }
      if (projection.reduce) {
        const other = field(horizontal ? series.x : series.y), rank = allocate("projectionRank");
        transform.push({type:"window", groupby:[key], sort:{field:other, order:projection.reduce === "max" ? "descending" : "ascending"},
          ops:["row_number"], as:[rank]}, {type:"filter", expr:"datum[" + JSON.stringify(rank) + "] === 1"});
      }
      const name = allocate("projectionRows");
      data.push({name, source: from.data, transform});
      from = {data:name};
    }
    // Draw from the axis toward the observation so dashed lines start in phase at the axis.
    add("rule", "kice:projection", projection, horizontal
      ? {x: limit, x2: x, y} : {x, y: limit, y2: y}, from);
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
