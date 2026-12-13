import type {Data, EncodeEntry} from "vega";
import type {BandSlot, FigureGroupMark, FigureMark, HatchMark, StippleMark} from "../types.js";

export interface BarComponent {
  field: string;
  label?: string;
  fill?: string;
  pattern?: Omit<HatchMark, "targets" | "where" | "name"> | Omit<StippleMark, "targets" | "where" | "name">;
}
export interface BarSeriesMark {
  type: "barSeries";
  name?: string;
  from: {data: string};
  category: BandSlot | BandSlot[];
  valueScale: string;
  orient?: "horizontal" | "vertical";
  layout?: "stack" | "group";
  groupGap?: number;
  series: BarComponent[];
  stroke?: string;
  strokeWidth?: number;
  labels?: {fontSize?: number; format?: string; halo?: number; dy?: number; at?: "center" | "end"};
  legend?: {
    x: number;
    y: number;
    columns?: number;
    columnWidths?: number[];
    rowHeight?: number;
    gap?: number;
    columnGap?: number;
    padding?: number;
    paddingY?: number;
    symbolWidth?: number;
    symbolHeight?: number;
    fontSize?: number;
    frame?: boolean;
    reverse?: boolean;
    breakAfter?: string[];
  };
}
type Allocate = (purpose: string) => string;
const quote = JSON.stringify;
const val = <const T>(value: T) => ({value});
const sig = (signal: string) => ({signal});

function addPatternedRect(
  marks: FigureMark[],
  name: string,
  input: string,
  geometry: EncodeEntry,
  component: BarComponent,
  mark: BarSeriesMark
) {
  marks.push({
    type: "rect",
    name,
    from: {data: input},
    encode: {
      update: {
        ...geometry,
        fill: val(component.fill ?? "white"),
        stroke: val(mark.stroke ?? "black"),
        strokeWidth: val(mark.strokeWidth ?? 1)
      }
    }
  });
  if (component.pattern) marks.push({...component.pattern, targets: [name]});
}

function seriesLegend(mark: BarSeriesMark, allocate: Allocate, allocateMeasurement: Allocate): FigureGroupMark {
  const options = mark.legend!,
    size = options.fontSize ?? 16,
    symbolWidth = options.symbolWidth ?? size,
    symbolHeight = options.symbolHeight ?? size;
  const columns = Math.min(options.columns ?? mark.series.length, mark.series.length);
  const padding = options.padding ?? 5,
    paddingY = options.paddingY ?? padding,
    rowHeight = options.rowHeight ?? size * 1.35;
  const gap = options.gap ?? 4,
    columnGap = options.columnGap ?? 10;
  if (options.columnWidths && options.columnWidths.length !== columns)
    throw new Error("legend.columnWidths must match the number of columns");
  const flowByRow = Boolean(options.breakAfter?.length && !options.columnWidths);
  const ordered = mark.series.map((s, index) => ({index, label: s.label ?? s.field, field: s.field}));
  if (options.reverse) ordered.reverse();
  let row = 0,
    col = 0;
  const items = ordered.map((s) => {
    const entry = {...s, row, col, slot: flowByRow ? s.index : col};
    if (++col === columns || options.breakAfter?.includes(s.field)) {
      row++;
      col = 0;
    }
    return entry;
  });
  const rowCount = items.at(-1)!.row + 1;
  const rows = allocate("legendItems"),
    measure = allocateMeasurement("measuredText"),
    widths = allocate("columnWidths"),
    positions = allocate("legendPositions");
  const data: Data[] = [
    {
      name: widths,
      source: measure,
      transform: [
        {
          type: "project",
          fields: ["datum.row", "datum.col", "datum.slot", "bounds"],
          as: ["row", "col", "slot", "bounds"]
        },
        {type: "formula", as: "width", expr: "datum.bounds.x2-datum.bounds.x1"},
        {
          type: "aggregate",
          groupby: flowByRow ? ["row", "col", "slot"] : ["col", "slot"],
          fields: ["width"],
          ops: ["max"],
          as: ["width"]
        },
        {
          type: "formula",
          as: "advance",
          expr: options.columnWidths
            ? quote(options.columnWidths) + "[datum.col]"
            : `datum.width + ${symbolWidth + gap + columnGap}`
        },
        {
          type: "window",
          groupby: flowByRow ? ["row"] : [],
          sort: {field: "col", order: "ascending"},
          ops: ["sum"],
          fields: ["advance"],
          as: ["end"]
        }
      ]
    },
    {
      name: positions,
      source: rows,
      transform: [
        {
          type: "lookup",
          from: widths,
          key: "slot",
          fields: ["slot"],
          values: ["advance", "end"],
          as: ["advance", "end"]
        },
        {type: "formula", as: "x", expr: `${padding} + datum.end-datum.advance`},
        {type: "formula", as: "y", expr: `${paddingY} + (datum.row+0.5)*${rowHeight}`}
      ]
    }
  ];
  const marks: FigureMark[] = [];
  if (options.frame) {
    marks.push({
      type: "rect",
      encode: {
        update: {
          width: sig(`extent(pluck(data(${quote(widths)}),'end'))[1] + ${2 * padding - columnGap}`),
          height: val(2 * paddingY + rowCount * rowHeight),
          fill: val("white"),
          stroke: val(mark.stroke ?? "black"),
          strokeWidth: val(mark.strokeWidth ?? 1)
        }
      }
    });
  }
  for (const [index, s] of mark.series.entries()) {
    const entry = allocate("swatchRow");
    data.push({name: entry, source: positions, transform: [{type: "filter", expr: "datum.index === " + index}]});
    addPatternedRect(
      marks,
      allocate("sample"),
      entry,
      {x: {field: "x"}, y: {field: "y", offset: -symbolHeight / 2}, width: val(symbolWidth), height: val(symbolHeight)},
      s,
      mark
    );
  }
  marks.push({
    type: "text",
    from: {data: positions},
    encode: {
      update: {
        x: {field: "x", offset: symbolWidth + gap},
        y: {field: "y"},
        text: {field: "label"},
        fontSize: val(size),
        baseline: val("middle")
      }
    }
  });
  return {
    type: "group",
    encode: {update: {x: val(options.x), y: val(options.y)}},
    data: [{name: rows, values: items}],
    marks: [
      {
        type: "text",
        name: measure,
        aria: false,
        interactive: false,
        from: {data: rows},
        encode: {update: {text: {field: "label"}, fontSize: val(size), opacity: val(0)}}
      },
      {type: "group", data, marks}
    ]
  };
}

export function barSeries(mark: BarSeriesMark, allocate: Allocate, allocateMeasurement: Allocate): FigureGroupMark {
  const fields = mark.series.map((s) => s.field);
  if (new Set(fields).size !== fields.length) throw new Error("barSeries series fields must be distinct");
  const stacked = mark.layout !== "group",
    vertical = mark.orient !== "horizontal";
  const records = allocate("barValues"),
    key = allocate("series"),
    amount = allocate("amount");
  const index = allocate("index"),
    low = allocate("lower"),
    high = allocate("upper");
  const slots = [mark.category].flat();
  const categories = slots.map(() => allocate("category"));
  const aliases = fields.map((_, i) => amount + "_" + i);
  const data: Data[] = [
    {
      name: records,
      source: mark.from.data,
      transform: [
        // Project paths first: fold normalizes escaped field names, which otherwise
        // makes a literal "a.b" indistinguishable from the nested path a.b.
        {type: "project", fields: [...slots.map((slot) => slot.field), ...fields], as: [...categories, ...aliases]},
        {type: "fold", fields: aliases, as: [key, amount]},
        {type: "formula", as: index, expr: `indexof(${quote(aliases)},datum[${quote(key)}])`},
        {type: "filter", expr: `isValid(datum[${quote(amount)}]) && isFinite(datum[${quote(amount)}])`},
        ...(stacked
          ? [
              {
                type: "stack" as const,
                groupby: categories,
                field: amount,
                sort: {field: index, order: "ascending" as const},
                as: [low, high] as [string, string]
              }
            ]
          : [])
      ]
    }
  ];
  const scale = quote(slots.at(-1)!.scale),
    bandwidth = `bandwidth(${scale})`;
  const gap = `min(${mark.groupGap ?? 0}, ${bandwidth} / ${fields.length})`;
  const thickness = stacked ? bandwidth : `((${bandwidth} - ${fields.length - 1} * ${gap}) / ${fields.length})`;
  const offsets = slots.map((s, i) => `scale(${quote(s.scale)}, datum[${quote(categories[i])}])`);
  const band = offsets.join(" + ") + (stacked ? "" : ` + datum[${quote(index)}]*(${thickness} + ${gap})`);
  const valueScale = quote(mark.valueScale),
    start = `scale(${valueScale},${stacked ? "datum[" + quote(low) + "]" : "0"})`;
  const end = `scale(${valueScale}, datum[${quote(stacked ? high : amount)}])`;
  const marks: FigureMark[] = [];
  for (const [i, s] of mark.series.entries()) {
    const source = allocate("component");
    data.push({
      name: source,
      source: records,
      transform: [{type: "filter", expr: `datum[${quote(index)}] === ${i} && datum[${quote(amount)}] !== 0`}]
    });
    const geometry = vertical
      ? {x: sig(band), width: sig(thickness), y: sig(end), y2: sig(start)}
      : {y: sig(band), height: sig(thickness), x: sig(start), x2: sig(end)};
    addPatternedRect(marks, allocate("bars"), source, geometry, s, mark);
  }
  if (mark.labels) {
    const labels = mark.labels,
      along = labels.at === "end" ? end : `(${start} + ${end}) / 2`,
      across = `${band} + ${thickness} / 2`;
    const labelRows = allocate("barLabels");
    data.push({name: labelRows, source: records, transform: [{type: "filter", expr: `datum[${quote(amount)}] !== 0`}]});
    const update = {
      x: sig(vertical ? across : along),
      y: sig(vertical ? along : across),
      dy: val(labels.dy ?? 0),
      align: val("center"),
      baseline: val("middle"),
      fontSize: val(labels.fontSize ?? 16),
      text: sig(`format(datum[${quote(amount)}],${quote(labels.format ?? "~g")})`)
    };
    if (labels.halo)
      marks.push({
        type: "text",
        from: {data: labelRows},
        encode: {update: {...update, stroke: val("white"), strokeWidth: val(labels.halo * 2), strokeJoin: val("round")}}
      });
    marks.push({type: "text", from: {data: labelRows}, encode: {update}});
  }
  if (mark.legend) marks.push(seriesLegend(mark, allocate, allocateMeasurement));
  return {type: "group", ...(mark.name && {name: mark.name}), data, marks};
}
