import type {GroupMark, Mark} from "vega";

type Allocate = (purpose: string) => string;
const value = <const T>(v: T) => ({value: v});
const signal = (expr: string) => ({signal: expr});

// In a narrow column the exam keeps Hangul close to its natural height by
// reducing word spaces as well as the point size. Measure both in Vega so an
// edited sentence and a different print face get their own typesetting.
export function paragraphLine(text: string, x: number, y: number, width: number, size: number, justify: boolean, allocateMeasurement: Allocate, font?: string): GroupMark {
  const face = font ? {font: value(font)} : {};
  const words = text.trim().split(/\s+/u);
  const spaces = words.length - 1;
  const fullWidth = "datum.bounds.x2 - datum.bounds.x1";
  const naturalLine = allocateMeasurement("naturalLine");
  const line = `data('${naturalLine}')[0]`;
  const natural = `${line}.bounds.x2 - ${line}.bounds.x1`;
  const marks: Mark[] = [
    {type: "text", name: naturalLine, interactive: false, aria: false, encode: {update: {
      ...face, text: value(text), fontSize: value(size), opacity: value(0)
    }}}
  ];
  const mark: GroupMark = {type: "group", encode: {update: {x: value(x), y: value(y)}}, marks};
  const whole: Mark = {type: "text", from: {data: "whole"}, encode: {update: {
    ...face, text: {field: "text"}, fontSize: signal(`${size} * min(1, ${width} / max(1, ${fullWidth}))`)
  }}};
  marks.push({type: "group", data: [{name: "whole", source: naturalLine, transform:
    spaces ? [{type: "filter", expr: justify ? "false" : `${fullWidth} <= ${width}`}] : []
  }], marks: [whole]});
  if (!spaces) return mark;

  const proportionalSpace = `${width} * (1 - datum.total / max(1, datum.full))`;
  const condensedSpace = `datum.full - datum.total - 0.35 * (datum.full - ${width})`;
  mark.data = [{name: "tokens", values: words.map(word => ({word}))}];
  const measuredWords = allocateMeasurement("measuredWords");
  marks.push({type: "text", name: measuredWords, from: {data: "tokens"}, interactive: false, aria: false,
    encode: {update: {...face, text: {field: "word"}, fontSize: value(size), opacity: value(0)}}},
  {type: "group", data: [{name: "positions", source: measuredWords, transform: [
    {type: "formula", expr: natural, as: "full"},
    {type: "filter", expr: justify ? "true" : `datum.full > ${width}`},
    {type: "formula", expr: fullWidth, as: "advance"},
    {type: "joinaggregate", ops: ["sum"], fields: ["advance"], as: ["total"]},
    {type: "window", ops: ["sum","row_number"], fields: ["advance",null], as: ["end","index"]},
    {type: "formula", as: "gap", expr: justify ? `max(0, (${width} - datum.total) / ${spaces})` :
      `max(0, min(${proportionalSpace}, ${condensedSpace})) / ${spaces}`},
    {type: "formula", as: "factor", expr: `min(1, (${width} - ${spaces} * datum.gap) / max(1, datum.total))`}
  ]}], marks: [{type: "text", from: {data: "positions"}, encode: {update: {
    ...face, text: {field: "datum.word"}, fontSize: signal(`${size} * datum.factor`),
    x: signal("(datum.end - datum.advance) * datum.factor + (datum.index - 1) * datum.gap"),
    y: signal(`(datum.factor - 1) * ${size * .65}`)
  }}}]});
  return mark;
}
