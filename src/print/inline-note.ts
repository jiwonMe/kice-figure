import type {Data, GroupMark, Mark, TextEncodeEntry, TextMark} from "vega";
import type {FootnoteLine, FootnotesMark, PlotBounds} from "../types.js";
import {plotValueRef} from "../charts/plot.js";

function bodyLine(line: FootnoteLine, y: number, block: FootnotesMark, allocate: (purpose: string) => string): Mark {
  const {text, indent = 0, fontSize = block.fontSize ?? 16, wordGap = block.wordGap} =
    typeof line === "string" ? {text: line} : line;
  const face: TextEncodeEntry = {
    align: {value: "left"}, baseline: {value: "alphabetic"},
    fontSize: {value: fontSize}, ...(block.font && {font: {value: block.font}})
  };
  if (wordGap === undefined) {
    return {type: "text", encode: {update: {
      x: {value: indent}, y: {value: y}, text: typeof text === "string" ? {value: text} : text, ...face
    }}};
  }

  // With an explicit inter-word gap, Vega measures each printed word and
  // reflows the row if a signal changes its text. Ordinary lines use the
  // typeface's own space advances and stay in one editable SVG text element.
  const name = allocate("noteWords");
  const words: Data = typeof text === "string"
    ? {name, values: text.trim().split(/\s+/u).map(word => ({word}))}
    : {name, values: [{}], transform: [
      {type: "formula", expr: "split(trim(" + text.signal + "), regexp('\\\\s+'))", as: "words"},
      {type: "flatten", fields: ["words"], as: ["word"]}
    ]};
  const wordText: TextMark = {type: "text", encode: {update: {text: {signal: "parent.word"}, ...face}}};
  return {
    type: "group", encode: {update: {x: {value: indent}, y: {value: y}}},
    data: [words],
    layout: {align: "none", bounds: "full", padding: {column: wordGap, row: 0}},
    marks: [{type: "group", from: {data: name}, marks: [wordText]}]
  };
}

export function compileFootnotes(block: FootnotesMark, allocate: (purpose: string) => string,
  plot: Required<PlotBounds>): GroupMark {
  const size = block.fontSize ?? 16;
  const leading = block.lineHeight ?? size * 1.35;
  // The six-point text asterisk sits high on the font's baseline.
  const {font = "STIX Two Text, STIX Two Math, Times New Roman, serif",
    fontSize = size * 1.55, gap = size / 2, step = fontSize * 0.6, dy = fontSize * 0.3} = block.marker ?? {};
  const stars = allocate("noteMarkers");
  const markers: {x: number; y: number}[] = [];
  const marks: Mark[] = [];
  let row = 0;
  for (const [index, entry] of block.entries.entries()) {
    for (let star = 0; star <= index; star++) {
      markers.push({x: -gap - star * step, y: row * leading + dy});
    }
    for (const line of Array.isArray(entry) ? entry : [entry]) {
      marks.push(bodyLine(line, row * leading, block, allocate));
      row++;
    }
  }
  marks.push({
    type: "text", from: {data: stars}, encode: {update: {
      x: {field: "x"}, y: {field: "y"}, text: {value: "*"}, align: {value: "center"}, baseline: {value: "alphabetic"},
      fontSize: {value: fontSize}, font: {value: font}
    }}
  });
  return {
    type: "group", ...(block.name && {name: block.name}),
    encode: {update: {x: plotValueRef(block.x, plot), y: plotValueRef(block.y, plot)}},
    data: [{name: stars, values: markers}], marks
  };
}
