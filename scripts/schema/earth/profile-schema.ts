import {
  annotations,
  base,
  flag,
  fraction,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel,
  positive,
} from "../diagram-schema.js";
import {maxSites, maxLevels, maxArrows} from "../../../src/earth/profile/types.js";

const nonnegative = {...number, minimum: 0};
const handle = object({run: fraction, rise: fraction}, ["run", "rise"]);
const arrow = object({start: fraction, end: fraction, endSite: id, gap: nonnegative}, ["start", "end"]);
const measure = object({kind: {enum: ["drop", "dimension"]}, square: flag, label: offsetLabel, strokeWidth: positive}, [
  "kind",
]);
const site = object(
  {
    id,
    at: fraction,
    elevation: number,
    incoming: handle,
    outgoing: handle,
    dot: flag,
    label: offsetLabel,
    note: offsetLabel,
    measure,
    arrows: {...list(arrow), maxItems: maxArrows},
  },
  ["id", "at", "elevation"],
);
const level = {
  reach: {enum: ["first", "last", "edge"]},
  label: offsetLabel,
  dash: {...list(positive), maxItems: 8},
  strokeWidth: positive,
};
const guide = {oneOf: [object({...level, elevation: number}, ["elevation"]), object({...level, site: id}, ["site"])]};

export const terrainProfile = object(
  {
    ...layout,
    type: {const: "terrainProfile"},
    width: positive,
    height: positive,
    ceiling: number,
    labelDigits: {type: "integer", minimum: 0, maximum: 6},
    datum: number,
    strokeWidth: nonnegative,
    guideWidth: positive,
    dotRadius: positive,
    points: {...list(site, 2), maxItems: maxSites},
    levels: {...list(guide), maxItems: maxLevels},
    axis: object({title: offsetLabel, zero: offsetLabel}),
    ground: flag,
    groundDash: {...list(positive, 1), maxItems: 8},
    groundLabel: offsetLabel,
    wind: object(
      {direction: {enum: ["left", "right"]}, gap: nonnegative, headSize: positive, strokeWidth: positive, divide: flag},
      ["direction"],
    ),
    fill: id,
    shade: flag,
    annotations,
  },
  [...base, "width", "height", "ceiling", "points"],
);
