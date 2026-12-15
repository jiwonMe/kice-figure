import {cardSides} from "../../../src/diagrams/card-dock.js";
import {imprint, annotations, base, flag, fraction, id, layout, number, object, positive, text} from "../diagram-schema.js";
const distance = {...number, minimum: 0};
const fields = {
  width: positive,
  height: positive,
  paddingX: distance,
  paddingRight: distance,
  paddingY: distance,
  leading: positive,
  titleSize: positive,
  titleGap: distance,
  titleAlign: {enum: ["left", "center", "right"]},
  titleRule: flag,
  leaderHalo: distance,
  font: {enum: ["kice:gothic", "kice:serif"]},
  wrap: flag,
  fitLines: flag,
  align: {enum: ["left", "center", "right", "justify"]},
  fill: id,
  stroke: id,
  strokeWidth: distance,
  corner: distance,
  connector: {enum: ["line", "dashed", "elbow", "wedge"]},
  tailWidth: positive,
  tailBend: number,
  attachment: object({side: {enum: cardSides}, at: fraction}, ["side", "at"]),
  badge: text,
  badgeX: number,
  badgeY: number,
  badgeRadius: positive,
  badgeFill: id,
  badgeColor: id,
  blankWidth: positive,
};
export const cardStyle = object(fields, ["width"]);
export const examCard = object(
  {
    ...layout,
    type: {const: "examCard"},
    imprint,
    ...fields,
    text,
    labelFill: id,
    pointer: object({x: number, y: number, radius: distance, strokeWidth: positive}, ["x", "y"]),
    annotations,
  },
  [...base, "text", "width"],
);
