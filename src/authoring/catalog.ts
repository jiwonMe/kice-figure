import {observations} from "./science/observations.js";
import {experimentTools} from "./science/experiments.js";
import {roadTool} from "./science/road.js";
import {meterDevice, thermometerDevice} from "../integrated/apparatus.js";
import {scaleDevice} from "../integrated/measurement.js";
import {collision} from "./science/collision.js";
import {wave} from "./science/wave.js";
import {lens, pendulum} from "./science/physics.js";
import {parabolaTangent, projection} from "./math/calculus.js";
import {normal, discrete} from "./math/distribution.js";
import {section, box} from "./math/spatial.js";
import {functions, piecewise} from "./math/graphs.js";
import {tangents, commonChord} from "./math/circles.js";
import {triangle} from "./math/triangle.js";
import {tokens} from "./math/probability.js";
import {motion} from "./science/motion.js";
import {market} from "./social/market.js";
import type {Subject, Tool} from "./model.js";

export const catalog: readonly Tool[] = [
  tokens,
  parabolaTangent,
  projection,
  normal,
  discrete,
  section,
  box,
  functions,
  piecewise,
  tangents,
  commonChord,
  triangle,
  motion,
  observations,
  collision,
  wave,
  lens,
  pendulum,
  market,
];
const deviceTools = [meterDevice.tool, thermometerDevice.tool, scaleDevice.tool];
const index = new Map([...catalog, ...experimentTools, ...deviceTools, roadTool].map((t) => [t.id, t]));
export const authorTool = (id: string) => index.get(id);
export function candidates(text: string, subject?: Subject) {
  const q = text
    .normalize("NFKC")
    .replace(/[\s,·–—~_-]+/g, "")
    .toLowerCase();
  return catalog.filter(
    (t) =>
      (!subject || subject === t.subject) &&
      (q.includes(t.id.toLowerCase()) || t.match.test(q) || q.includes(t.title.replace(/\s/g, ""))),
  );
}
