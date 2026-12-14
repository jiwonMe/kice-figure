import {annotations, base, flag, id, layout, list, number, object, positive} from "../diagram-schema.js";
import {contourLine} from "../earth/isoline-schema.js";
import {gridFills, maxGridSide, maxPanels, maxGridDots} from "../../../src/maps/grid/types.js";
const text = {type: "string"};
const size = {type: "integer", minimum: 1, maximum: maxGridSide};
const coordinate = {...number, minimum: 0, maximum: maxGridSide};
const dots = {...list(object({c: coordinate, r: coordinate}, ["c", "r"])), maxItems: maxGridDots};
const key = {
  ...list(
    object({symbol: {enum: [...gridFills.slice(1), "white", "dot", "target", "road"]}, text}, ["symbol", "text"]),
  ),
  maxItems: 24,
};
const cells = (item: unknown) => ({...list(item), maxItems: maxGridSide});
const panel = object({
  title: text,
  gap: {...number, minimum: 0},
  unit: text,
  values: cells(cells({anyOf: [number, text]})),
  fills: cells(cells({enum: [...gridFills]})),
  dots,
  contours: {...list(contourLine), maxItems: 64},
  key,
  keyX: number,
  keyGap: number,
});
export const gridMap = object(
  {
    ...layout,
    type: {const: "gridMap"},
    rows: size,
    columns: size,
    cellWidth: positive,
    cellHeight: positive,
    panels: {...list(panel, 1), maxItems: maxPanels},
    gap: {...number, minimum: 0},
    targets: dots,
    road: object({axis: {enum: ["x", "y"]}, at: size, width: positive}, ["axis", "at"]),
    scale: object(
      {
        text: id,
        panel: {type: "integer", minimum: 0, maximum: maxPanels - 1},
        side: {enum: ["left", "right"]},
        arrows: flag,
        offset: positive,
        fontSize: positive,
      },
      ["text"],
    ),
    legend: key,
    legendGap: number,
    titleSize: positive,
    titleGap: positive,
    unitSize: positive,
    keySize: positive,
    dotRadius: positive,
    targetRadius: positive,
    hatchSpacing: positive,
    gridWidth: positive,
    annotations,
  },
  [...base, "rows", "columns", "cellWidth", "panels"],
);
