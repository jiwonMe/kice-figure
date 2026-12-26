import { t } from "../i18n/index.js";
import {pairLayout} from "./table/pairs.js";
import {tearLayout, tornTableInk} from "./table/tear.js";
import {borderInk, type BorderCell} from "./table/border-ink.js";
import {choiceInk} from "./choices/layout.js";
import {setDecimalText} from "./table-number.js";
import {formulaInk, isInlineFormula, type FormulaLoader} from "../math/inline.js";
import {mathPrimitive} from "../math/compile.js";
import {drawTableText} from "./table-inline.js";
import {drawDiagonal} from "./table-diagonal.js";
import {cellStyle, imprintStroke, originalRun} from "../print/imprints/imprint.js";
import {bindText} from "../print/text-source.js";
import {splitAccessPath, type Data, type EncodeEntry, type GroupMark, type Mark, type TextMark} from "vega";
import type {TableMark, TableStyle} from "./table-types.js";
import {compileFraction} from "../print/fraction.js";
import {plotBounds} from "./plot.js";
import {paragraphLine} from "../print/paragraph.js";

type Cell = Required<TableStyle> & BorderCell & {
  text: string | number;
  x: number;
  y: number;
  w: number;
  h: number;
  left: boolean;
  right: boolean;
};
const value = <const T>(v: T) => ({value: v});
const signal = (expr: string) => ({signal: expr});

type Allocate = (purpose: string) => string;
export function layoutColumns(mark: TableMark): (TableStyle & {width: number; field?: string})[] {
  if (mark.width === undefined) return mark.columns;
  const count = mark.pairs ? mark.rows?.length ?? 0 : mark.rows?.[0]?.cells.reduce<number>((n,c) => n + (typeof c === "object" ? c.colSpan ?? 1 : 1), 0) ?? 0;
  // Short lists describe leading columns (e.g. a fixed stub and a run of years).
  const columns: (TableStyle & {width?: number; field?: string})[] = [...(mark.columns ?? [])];
  if (!mark.from) while (columns.length < count) columns.push({});
  const fixed = columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
  const flexible = columns.filter(c => c.width === undefined).length;
  if (!columns.length || (flexible ? fixed >= mark.width : Math.abs(fixed - mark.width) > 1e-6))
    throw new Error("table width must accommodate all fixed and flexible columns");
  // Round cumulative distances, not each width, so printing on a pixel grid never loses the last pixel.
  const remaining = mark.width - fixed;
  const share = remaining / (flexible || 1);
  let index = 0;
  return columns.map(c => {
    if (c.width !== undefined) return {...c, width: c.width};
    const start = index++ * share, end = index * share;
    const width = mark.snap && share >= 1 ? (index === flexible ? remaining : Math.round(end)) - Math.round(start) : share;
    return {...c, width};
  });
}

export function table(mark: TableMark, allocate: Allocate, allocateMeasurement: Allocate, formulas?: FormulaLoader): GroupMark {
  const columns = layoutColumns(mark), {rows = []} = mark;
  const size = mark.fontSize ?? 18,
    step = mark.rowHeight ?? size * 1.6;
  const starts = [0],
    tops = [0];
  for (const column of columns) starts.push(starts.at(-1)! + column.width);
  for (const row of rows) tops.push(tops.at(-1)! + (row.height ?? step));
  if (mark.snap && step >= 1 && rows.every(r => (r.height ?? step) >= 1)) {
    for (let i = 1; i < tops.length; i++) tops[i] = Math.round(tops[i]);
  }
  const fixedHeight = tops.at(-1)!;
  const pairs = pairLayout(mark, starts, tops);
  if (mark.tear && (mark.from || mark.choices)) throw Error(t('고정 자료표에서만 모서리를 가릴 수 있습니다.'));
  const tear = mark.tear && tearLayout(mark.tear, starts, tops);
  const totalHeight = mark.from
    ? `${fixedHeight} + ${step} * length(data(${JSON.stringify(mark.from.data)}))`
    : String(fixedHeight);
  const base: Required<TableStyle> = {
    fit: mark.fit ?? false,
    align: mark.align ?? "center",
    padding: mark.padding ?? 4,
    dx: mark.dx ?? 0,
    dy: mark.dy ?? 0,
    font: mark.font ?? "",
    fontSize: size,
    fill: mark.fill ?? "white",
    lineHeight: mark.lineHeight ?? size * 1.15
  };
  const cells: Cell[] = [];
  const answers: Mark[] = [];
  const occupied = rows.map(() => new Set<number>());
  for (const [r, row] of rows.entries()) {
    let c = pairs?.offset(r) ?? 0;
    const {cells: contents, height: _height, ...rowStyle} = row;
    for (const [index, content] of contents.entries()) {
      while (occupied[r].has(c)) c++;
      const cell = typeof content === "object" ? content : {text: content};
      const last = c + (cell.colSpan ?? 1),
        bottom = r + (cell.rowSpan ?? 1);
      if (last > columns.length || bottom > rows.length)
        throw new Error("table cell span exceeds the row or column count");
      for (let y = r; y < bottom; y++)
        for (let x = c; x < last; x++) {
          if (occupied[y].has(x)) throw new Error("table cells overlap");
          occupied[y].add(x);
        }
      cells.push({
        ...base,
        ...columns[c],
        ...rowStyle,
        ...pairs?.fill(r,c),
        ...cell,
        text: "text" in cell ? cell.text : "",
        x: starts[c],
        y: tops[r],
        w: starts[last] - starts[c],
        h: tops[bottom] - tops[r],
        ...pairs?.box(r,c),
        left: c === 0,
        right: last === columns.length
      });
      if (tear?.covered(r, c, last-c)) {
        // Keep a box for hit testing and clipped border slivers, but emit
        // no answer glyphs, fraction operands, labels, or formula paths.
        const box = cells.at(-1)!;
        box.text="";
        box.fit=false;
        c=last;
        continue;
      }
      if (mark.imprint && !mark.from && "text" in cell && !cell.answerLine) {
        const box = cells.at(-1)!;
        const text = String(cell.text);
        const d = originalRun(mark.imprint, r+"."+index, text, cellStyle(box,mark.digitSpacing));
        if (d) {
          const start = answers.length;
          answers.push({type:"path", encode:{update:{
            x:value(box.x), y:value(box.y), path:value(d), fill:value("#050505"),
            stroke:value("#050505"),strokeWidth:value(imprintStroke),strokeJoin:value("round")
          }}});
          if (typeof content === "object") bindText(answers,start,content,"text","block",text);
          else bindText(answers,start,contents,index,"block",text);
          box.text = "";
          box.fit = false;
          c = last;
          continue;
        }
      }
      if ("text" in cell && isInlineFormula(cell.text)) {
        const b = cells.at(-1)!;
        const ink=formulaInk(cell.text,{x:b.x+b.w/2+b.dx,y:b.y+b.h/2+b.dy,width:Math.max(1,b.w-2*b.padding),
          height:b.h*.92,fontSize:b.fontSize,align:b.align},formulas);
        answers.push(...ink.map(mathPrimitive));
        b.text="";
        b.fit=false;
      } else if ("text" in cell && setDecimalText(answers,cells.at(-1)!,mark.digitSpacing)) {
        cells.at(-1)!.text="";
        cells.at(-1)!.fit=false;
      } else if ("text" in cell && drawTableText(answers, cells.at(-1)!, contents, index, mark.stroke, mark.strokeWidth)) {
        const box = cells.at(-1)!;
        box.text = "";
        box.fit = false;
      } else if ("justify" in cell && cell.justify) {
        const box = cells.at(-1)!;
        const {x,y,w,h,fontSize,font,lineHeight,padding,dx,dy} = box;
        const lines = String(cell.text).split("\n");
        const available = w - 2 * padding;
        if (available <= 0) throw new Error("table paragraph needs room between the cell margins");
        box.text = "";
        box.fit = false;
        for (const [i,line] of lines.entries()) {
          if (!line.trim()) continue;
          const baseline = y + h/2 + (i - (lines.length-1)/2) * lineHeight + fontSize * .3 + dy;
          answers.push(paragraphLine(line, x+padding+dx, baseline, available, fontSize,
            i < lines.length-1, allocateMeasurement, font));
        }
      }
      if ("diagonal" in cell) {
        const box = cells.at(-1)!;
        box.fit = false;
        drawDiagonal(answers, box, cell.diagonal, mark.stroke, mark.strokeWidth);
      }
      if ("fraction" in cell) {
        const {x,y,w,h,fontSize,font,dx,dy} = cells.at(-1)!;
        answers.push(compileFraction({type: "fraction", align: "center", x: x + w/2 + dx, y: y + h/2 + dy,
          numerator: String(cell.fraction[0]), denominator: String(cell.fraction[1]), fontSize, font,
          padding: fontSize * .35, strokeWidth: mark.strokeWidth}, allocate, plotBounds()));
        const fraction=answers.at(-1) as GroupMark;
        const grid=fraction.marks![0] as GroupMark;
        grid.marks!.forEach((operand,i)=>bindText((operand as GroupMark).marks!,0,cell.fraction,i));
      }
      if ("answerLine" in cell && cell.answerLine) {
        const opt = cell.answerLine === true ? {} : cell.answerLine;
        const {x, y, w, h, fontSize} = cells.at(-1)!;
        const inset = opt.inset ?? w * 0.07,
          at = y + h / 2 + (opt.dy ?? fontSize * 0.85);
        answers.push({
          type: "rule",
          encode: {
            update: {
              x: value(x + inset),
              x2: value(x + w - inset),
              y: value(at),
              stroke: value(mark.stroke ?? "black"),
              strokeWidth: value(opt.strokeWidth ?? mark.strokeWidth ?? 1)
            }
          }
        });
      }
      c = last;
    }
    if (!pairs && occupied[r].size !== columns.length) throw new Error("table row needs a cell for each unoccupied column");
  }
  const body = allocate("tableCells");
  const data: Data[] = [{name: body, values: cells}];
  if (mark.from) {
    const styles = allocate("columnStyles"),
      dataCells = allocate("dataCells");
    const rowIndex = allocate("rowIndex"),
      values = allocate("values");
    const columnStyles = columns.map((column, i) => {
      if (!column.field) throw new Error("a table with from requires a field for every column");
      return {
        ...base,
        ...column,
        x: starts[i],
        w: column.width,
        h: step,
        left: i === 0,
        right: i === columns.length - 1,
        index: i
      };
    });
    const channels = [...Object.keys(base), "x", "w", "h", "left", "right"];
    const fields = columns.map((column) => {
      let accessor = "datum";
      const guards: string[] = [];
      for (const key of splitAccessPath(column.field!)) {
        if (accessor !== "datum") guards.push("isValid(" + accessor + ")");
        accessor += "[" + JSON.stringify(key) + "]";
      }
      return guards.length ? guards.join(" && ") + " ? " + accessor + " : null" : accessor;
    });
    // A single flatten emits a row's cells together, retaining their shared row
    // number when a changeset removes and inserts rows in the same pulse.
    data.push(
      {name: styles, values: columnStyles},
      {
        name: dataCells,
        source: mark.from.data,
        transform: [
          {type: "formula", as: values, expr: "[" + fields.join(",") + "]"},
          {type: "window", ops: ["row_number"], as: [rowIndex]},
          {type: "project", fields: [values, rowIndex], as: ["values", "row"]},
          {type: "flatten", fields: ["values"], as: ["text"], index: "column"},
          {type: "lookup", from: styles, key: "index", fields: ["column"], values: channels, as: channels},
          {type: "formula", expr: `${fixedHeight} + ${step} * (datum.row - 1)`, as: "y"}
        ]
      },
      {name: allocate("allCells"), source: [body, dataCells]}
    );
  }
  const from = {data: data.at(-1)!.name};
  const radius = mark.cornerRadius ?? 0;
  const corners: EncodeEntry = {};
  if (radius) {
    for (const side of ["Left", "Right"] as const) {
      corners["cornerRadiusTop" + side] = signal(`datum.${side.toLowerCase()} && datum.y === 0 ? ${radius} : 0`);
      corners["cornerRadiusBottom" + side] = signal(
        `datum.${side.toLowerCase()} && abs(datum.y + datum.h - (${totalHeight})) < 1e-6 ? ${radius} : 0`
      );
    }
  }
  const fit = cells.some((c) => c.fit) || (mark.from && columns.some((c) => c.fit ?? base.fit));
  const plain = fit ? allocate("plainCells") : from.data;
  if (fit) data.push({name: plain, source: from.data, transform: [{type: "filter", expr: "!datum.fit"}]});
  const x =
    "datum.x + (datum.align === 'center' ? datum.w / 2 : datum.align === 'right' ? datum.w - datum.padding : datum.padding) + datum.dx";
  const fonts = new Set([
    ...cells.map((cell) => cell.font),
    ...(mark.from ? columns.map((column) => column.font ?? base.font) : [])
  ]);
  // A text layer without an explicit font inherits Vega's configured typeface.
  // Separate overrides so that print aliases are resolved for both measuring and painting.
  function textLayers(source: string, update: EncodeEntry, measure = false): TextMark[] {
    return [...fonts].map(font => {
      let input = source;
      if (fonts.size > 1) {
        input = allocate("fontRows");
        data.push({name: input, source, transform: [{type: "filter", expr: "datum.font === " + JSON.stringify(font)}]});
      }
      return {
        type: "text",
        from: {data: input},
        ...(measure && {name: allocateMeasurement("measuredLines"), aria: false, interactive: false}),
        encode: {update: {...update, ...(font && {font: value(font)})}}
      };
    });
  }
  const styled = !mark.choices && !mark.from && cells.some((cell) => cell.borders);
  const marks: Mark[] = [
    {
      type: "rect",
      from,
      encode: {
        update: {
          x: {field: "x"},
          y: {field: "y"},
          width: {field: "w"},
          height: {field: "h"},
          fill: {field: "fill"},
          stroke: value(mark.stroke ?? "black"),
          strokeWidth: value(mark.choices || styled ? 0 : mark.strokeWidth ?? 1),
          ...corners
        }
      }
    },
    ...(styled ? borderInk(mark, cells, pairs?.xs ?? starts, pairs?.ys ?? tops) : []),
    ...textLayers(plain, {
      x: signal(x),
      y: signal(
        "datum.y + datum.h / 2 - (length(split(toString(datum.text) || '', '\\n')) - 1) * datum.lineHeight / 2 + datum.dy"
      ),
      text: signal("isValid(datum.text) ? toString(datum.text) : ''"),
      lineBreak: value("\n"),
      lineHeight: {field: "lineHeight"},
      align: {field: "align"},
      baseline: value("middle"),
      fontSize: {field: "fontSize"}
    })
  ];
  if (fit) {
    const lines = allocate("cellLines");
    data.push({
      name: lines,
      source: from.data,
      transform: [
        {type: "filter", expr: "datum.fit"},
        {type: "formula", as: "lines", expr: "split(toString(datum.text) || '', '\\n')"},
        {type: "flatten", fields: ["lines"], as: ["line"], index: "lineNumber"},
        {type: "formula", as: "labelX", expr: x},
        {
          type: "formula",
          as: "labelY",
          expr: "datum.y + datum.h/2 + (datum.lineNumber - (length(datum.lines)-1)/2)*datum.lineHeight + datum.dy"
        }
      ]
    });
    const measuring = textLayers(
      lines,
      {text: {field: "line"}, fontSize: {field: "fontSize"}, opacity: value(0)},
      true
    );
    for (const layer of measuring) {
      marks.push(layer, {
        type: "text",
        from: {data: layer.name!},
        encode: {
          update: {
            x: {field: "datum.labelX"},
            y: {field: "datum.labelY"},
            text: {field: "text"},
            align: {field: "datum.align"},
            baseline: value("middle"),
            fontSize: signal(
              "datum.fontSize * min(1, max(0,datum.datum.w-2*datum.datum.padding)/max(1,datum.bounds.x2-datum.bounds.x1))"
            ),
            font: {field: "font"}
          }
        }
      });
    }
  }
  for (const divider of mark.doubleRules ?? []) {
    const horizontal = divider.afterRow !== undefined;
    const index = divider.afterRow ?? divider.afterColumn;
    const boundaries = horizontal ? tops : starts;
    if (index >= boundaries.length - 1 && !(horizontal && mark.from && index === rows.length))
      throw new Error("table doubleRules must reference an internal row or column boundary");
    const at = value(boundaries[index] + (divider.offset ?? 2));
    marks.push({type:"rule", encode:{update:{
      ...(horizontal ? {x:value(0), x2:value(starts.at(-1)!), y:at} : {x:at, y:value(0), y2:signal(totalHeight)}),
      stroke:value(mark.stroke ?? "black"), strokeWidth:value(mark.strokeWidth ?? 1)
    }}});
  }
  marks.push(...answers);
  if (tear) {
    const contents = marks.splice(0);
    marks.push(...tornTableInk(mark, tear, contents));
  }
  if (mark.choices) marks.push(...choiceInk(mark, starts, tops));
  if (mark.caption) {
    const {text, align = "right", fontSize = size, gap = fontSize * .3, font = mark.font} = mark.caption;
    const width = starts.at(-1)!;
    marks.push({type: "text", encode: {update: {
      x: value(align === "left" ? 0 : align === "right" ? width : width/2), y: value(-gap),
      text: value(text), fontSize: value(fontSize), align: value(align), baseline: value("bottom"),
      ...(font && {font: value(font)})
    }}});
  }
  return {
    type: "group",
    ...(mark.name && {name: mark.name}),
    data,
    marks,
    encode: {update: {x: value(mark.x), y: value(mark.y)}}
  };
}
