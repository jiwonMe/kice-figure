import type {Vec} from "./types.js";

/** Functions may be clipped by the sampler far past the edge of the paper.
 * Keep handles on the first/last visible sample instead of losing them off
 * screen. Do not infer an endpoint by connecting across a discontinuity. */
export function domainGrip(
  path: string,
  start: boolean,
  targetX: number,
  paper: {width: number; height: number},
): Vec | undefined {
  const parts = path.split(/[Mm]/).filter(Boolean);
  const part = start ? parts[0] : parts.at(-1);
  if (!part || /[AaCcQqSsTtHhVvZz]/.test(part)) return;
  const values = part.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)?.map(Number);
  if (!values || values.length < 4 || values.length % 2) return;
  for (let k = 0; k < values.length; k += 2) {
    const i = start ? k : values.length - k - 2;
    const x = values[i],
      y = values[i + 1];
    if (x < 0 || x > paper.width || y < 0 || y > paper.height) continue;
    if (k || Math.abs(x - targetX) < 0.45) return {x, y};
    return;
  }
}
