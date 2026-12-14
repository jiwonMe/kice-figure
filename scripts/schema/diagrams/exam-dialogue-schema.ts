import {annotations, base, layout, flag, object, id, text, number, positive, list} from "../diagram-schema.js";
const distance = {...number, minimum: 0};
export const examDialogue = object(
  {
    ...layout,
    annotations,
    type: {const: "examDialogue"},
    width: positive,
    height: positive,
    paddingX: distance,
    paddingY: distance,
    font: {enum: ["kice:serif", "kice:gothic"]},
    leading: positive,
    turnGap: distance,
    firstIndent: distance,
    indent: distance,
    blankWidth: positive,
    blankGap: distance,
    wrap: flag,
    align: {enum: ["left", "justify"]},
    stroke: id,
    fill: id,
    labelFill: id,
    frame: flag,
    separator: {enum: ["colon", "none"]},
    slot: object({side: {enum: ["left", "right"]}, width: positive, height: positive, gap: distance}, [
      "width",
      "height",
    ]),
    turns: list(object({speaker: text, text}, ["text"]), 1),
  },
  [...base, "width", "turns"],
);
