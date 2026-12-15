import type {TableMark} from "../../charts/table-types.js";
import type {FigureGroupMark, FigureMark} from "../../types.js";
import {printLabelWidth} from "../../print/typography.js";
import {categoryKey} from "../categories/key.js";
import {mapEnvelope} from "../map-envelope.js";
import {patchRows, type MapPoint} from "../map-edit.js";
import {scaleMap} from "../map-size.js";
import {
  mapItems,
  occupiedLabelBox,
  legendBox,
  scaleBox,
  changeLabels,
  arrangeLabels,
  type MapBox,
} from "../map-labels.js";
import type {MapObject} from "../map-places.js";
import {maxFields, maxRegions, sheetSymbols, sheetTitles, type MapSheet} from "./data.js";
import {sheetTable} from "./table.js";

type Path = MapPoint & {id: string};
function bounds(map: MapObject, paths: Path[]) {
  const b = map.type === "worldMap" ? mapEnvelope(map) : {x: 0, y: 0, width: map.width, height: map.height};
  let x = b.x,
    y = b.y,
    right = x + b.width,
    bottom = y + b.height;
  const include = (q?: MapBox) => {
    if (!q) return;
    x = Math.min(x, q.x);
    y = Math.min(y, q.y);
    right = Math.max(right, q.x + q.width);
    bottom = Math.max(bottom, q.y + q.height);
  };
  if (map.type === "koreaMap") {
    include(map.districtView);
    for (const q of map.lenses ?? [])
      include({x: q.x - q.radius, y: q.y - q.radius, width: 2 * q.radius, height: 2 * q.radius});
  }
  include(legendBox(map));
  include(categoryKey(map)?.box);
  include(scaleBox(map));
  for (const item of mapItems(map, paths))
    if (item.row.label || item.row.card || item.pin?.readout) include(occupiedLabelBox(item));
  return {x, y, width: right - x, height: bottom - y};
}

export function sheetMap(source: MapObject, sheet: MapSheet, symbols: string[], box: MapBox, paths: Path[] = []) {
  let styled = sheet.symbol === "existing" ? source : changeLabels(source, sheet.ids, (_, i) => ({label: symbols[i]}));
  styled = patchRows(styled, sheet.ids, (r) => ({
    ...r,
    ...(sheet.shade && {fill: "#c6c6c6"}),
    haloWidth: r.haloWidth ?? (source.fontSize ?? 18) * 0.113,
  }));
  if (paths.length && sheet.symbol !== "existing") styled = arrangeLabels(styled, mapItems(styled, paths), sheet.ids);
  const area = bounds(styled, paths);
  const k = Math.min(box.width / area.width, box.height / area.height);
  const map = scaleMap(styled, k);
  if (map.type === "koreaMap") map.symbolDescriptions = true;
  map.x = box.x + (box.width - area.width * k) / 2 - area.x * k;
  map.y = box.y + (box.height - area.height * k) / 2 - area.y * k;
  return map;
}

export interface SheetLayout {
  group: FigureGroupMark;
  map: MapObject;
  table: TableMark;
  tableBox: MapBox;
  mapBox: MapBox;
  symbols: string[];
  width: number;
  height: number;
}
export function mapSheet(source: MapObject, sheet: MapSheet, box: MapBox, paths: Path[] = []): SheetLayout {
  const {width: w, height: h} = box;
  const {ids, fields, kind, side, paper} = sheet;
  if (!ids.length || ids.length > maxRegions || new Set(ids).size !== ids.length)
    throw Error("서로 다른 지역을 1~14곳 선택하세요.");
  if (!fields.length || fields.length > maxFields) throw Error("항목을 1~8개로 맞추세요.");
  if (!(w > 0 && h > 0)) throw Error("자료를 놓을 공간이 필요합니다.");
  const symbols = sheetSymbols(source, sheet);
  const title = sheet.title.trim();
  const fs = Math.min(w / 37, h / 21);
  const margin = fs * (paper ? 0.96 : 0.4);
  const heading = title ? fs * 2.44 : 0;
  const gap = fs * 1.06;
  const content = {x: margin, y: margin + heading, width: w - 2 * margin, height: h - 2 * margin - heading};
  const vertical = side === "bottom";
  const split = Math.max(0.26, Math.min(0.74, sheet.ratio));
  const mapBox = {...content},
    tableBox = {...content};
  if (vertical) {
    tableBox.height = (content.height - gap) * split;
    tableBox.y = content.y + content.height - tableBox.height;
    mapBox.height = content.height - tableBox.height - gap;
  } else {
    tableBox.width = (content.width - gap) * split;
    mapBox.width = content.width - gap - tableBox.width;
    if (side === "left") mapBox.x += tableBox.width + gap;
    else tableBox.x += mapBox.width + gap;
  }
  const marks: FigureMark[] = [];
  if (paper)
    marks.push({
      type: "examPaper",
      name: "자료지",
      x: fs * 0.1,
      y: fs * 0.1,
      width: w - fs * 0.43,
      height: h - fs * 0.43,
      strokeWidth: fs * 0.061,
      binding: "plain",
      pages: 2,
      offset: fs * 0.19,
    });
  if (title) {
    const size = Math.min(fs * 1.21, (content.width - fs * 1.75) / Math.max(0.1, printLabelWidth(title, 1)));
    marks.push({
      type: "examCard",
      name: "자료 제목",
      text: title,
      x: w / 2,
      y: margin + fs * 0.91,
      width: Math.min(content.width, printLabelWidth(title, size) + fs * 1.74),
      height: fs * 1.9,
      fontSize: size,
      paddingY: fs * 0.16,
      paddingX: fs * 0.32,
      fill: "#e6e6e6",
      strokeWidth: fs * 0.062,
      align: "center",
      wrap: false,
    });
  }
  const map = sheetMap(source, sheet, symbols, mapBox, paths);
  const table = sheetTable(sheet, symbols, tableBox, fs);
  marks.push(map, table);
  const group: FigureGroupMark = {
    type: "group",
    name: title || sheetTitles[kind],
    encode: {update: {x: {value: box.x}, y: {value: box.y}}},
    marks,
  };
  return {group, map, table, tableBox, mapBox, symbols, width: w, height: h};
}
