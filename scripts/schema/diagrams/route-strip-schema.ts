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
import {routeRows, routeStops} from "../../../src/diagrams/route-strip/types.js";
const stop = object(
  {
    id,
    at: fraction,
    label: offsetLabel,
    caption: offsetLabel,
    distance: offsetLabel,
    radius: positive,
    fill: id,
    below: flag,
  },
  ["id"],
);
const row = object(
  {
    id,
    stops: {...list(stop, 2), maxItems: routeStops},
    dy: number,
    reverse: flag,
    stroke: id,
    spacing: {enum: ["equal", "distance"]},
    fill: id,
  },
  ["id", "stops"],
);
export const routeStrip = object(
  {
    ...layout,
    type: {const: "routeStrip"},
    width: positive,
    rows: {...list(row, 1), maxItems: routeRows},
    hub: object(
      {
        label: offsetLabel,
        reach: positive,
        dy: number,
        radius: positive,
        gap: {...number, minimum: 0},
        fill: id,
        squareStops: flag,
        lineWidth: positive,
        headLength: positive,
        headWidth: positive,
      },
      ["label"],
    ),
    line: object({
      strokeWidth: positive,
      dash: list(positive, 1),
      frame: object({
        paddingX: {...number, minimum: 0},
        paddingY: {...number, minimum: 0},
        strokeWidth: positive,
        fill: id,
      }),
    }),
    rowGap: positive,
    height: positive,
    headLength: positive,
    headWidth: positive,
    endRadius: positive,
    stopRadius: positive,
    annotations,
  },
  [...base, "width", "rows"],
);
