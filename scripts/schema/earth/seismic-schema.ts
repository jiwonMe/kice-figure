import {
  annotations,
  base,
  flag,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel,
  position,
  positive,
  text,
} from "../diagram-schema.js";
import {cardStyle} from "../diagrams/card-schema.js";
import {stationLimit} from "../../../src/earth/seismic/types.js";

const measure = object({bend: number, label: offsetLabel});
const station = object(
  {
    id,
    ...position,
    label: offsetLabel,
    distance: positive,
    bearing: number,
    ringLabel: offsetLabel,
    measure,
    card: object({...cardStyle.properties, dx: number, dy: number, text, fontSize: positive}, [
      "width",
      "dx",
      "dy",
      "text",
    ]),
  },
  ["id", "x", "y"],
);
const construction = object(
  {
    stations: {...list(id, 2), maxItems: 3, uniqueItems: true},
    side: {enum: [1, -1]},
    chord: flag,
    baseline: flag,
    rays: flag,
    label: offsetLabel,
    foot: offsetLabel,
    lineWidth: positive,
    dash: {...list(positive, 1), maxItems: 12},
  },
  ["stations"],
);
const labels = {...list(offsetLabel), maxItems: 2};
const plate = {...layout, width: positive, height: positive, kmScale: positive, annotations};
const required = [...base, "width", "height", "kmScale"];
export const seismicMap = object(
  {
    ...plate,
    type: {const: "seismicMap"},
    stations: {...list(station, 1), maxItems: stationLimit},
    construction,
    candidates: object({station: id, distance: positive, bearing: number, labels, notes: labels, radius: positive}, [
      "station",
      "distance",
    ]),
    north: object({...position, height: positive}, ["x", "y", "height"]),
    scaleBar: object(
      {...position, km: positive, fontSize: positive, strokeWidth: positive, framed: flag, compact: flag},
      ["x", "y", "km"],
    ),
    frameWidth: positive,
    dotRadius: positive,
  },
  [...required, "stations"],
);
export const seismicSection = object(
  {
    ...plate,
    type: {const: "seismicSection"},
    stationX: number,
    distance: positive,
    angle: {...number, minimum: 0, maximum: 90},
    direction: {enum: ["left", "right"]},
    angleRadius: positive,
    measure,
    depthOffset: positive,
    angleLabel: offsetLabel,
    stationLabel: offsetLabel,
    sourceLabel: offsetLabel,
    groundLabel: offsetLabel,
    depthLabel: offsetLabel,
    houseSize: positive,
    sourceSize: positive,
    fill: id,
  },
  [...required, "stationX", "distance", "angle"],
);
