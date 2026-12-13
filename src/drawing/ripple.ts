import {offsetPoint} from "../graphics/diagram-vector.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {xy} from "../graphics/projected.js";

/** Alternating cubic half waves. Each extremum lands exactly on the amplitude guide. */
export function rippleGeometry(
  start: Point,
  end: Point,
  angle: number,
  head: number,
  spec: {cycles: number; amplitude: number},
  invert = false,
) {
  const {cycles, amplitude} = spec;
  if (!Number.isInteger(cycles) || cycles < 1 || cycles > 128 || !(amplitude > 0))
    throw new RangeError("Invalid wave count or amplitude");
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  const length = Math.max(distance * 0.12, distance - head);
  const at = (x: number, y = 0) => offsetPoint(offsetPoint(start, angle, x), angle + 90, y);
  const period = length / cycles;
  let path = "M" + xy(start);
  for (let i = 0; i < cycles * 2; i++) {
    const x = (period * i) / 2,
      h = (((i % 2 === 1) !== invert ? -1 : 1) * amplitude * 4) / 3;
    path += "C" + [at(x + period / 6, h), at(x + period / 3, h), at(x + period / 2)].map(xy).join(" ");
  }
  const middle = Math.floor((cycles - 1) / 2);
  return {
    path,
    length,
    period,
    base: at(length),
    crest: at((middle + 0.25) * period, invert ? -amplitude : amplitude),
    periodTip: at(period),
    mid: at(length / 2),
  };
}
