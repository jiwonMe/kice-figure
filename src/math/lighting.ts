import type {Vec} from "./types.js";
import {inputsOf} from "./parameters.js";
import {readSource, tidy, unquote, type Declaration, type Source} from "./source.js";

export type Light = {x: number; y: number; radius: number};
export const defaultLight: Light = {x: 0.35, y: 0.4, radius: 0.51};
const bound = (v: number, a: number, b: number) => tidy(Math.max(a, Math.min(b, v)));
export function lightLine(id: string, l: Light) {
  return "# light " + id + ": " + [bound(l.x, 0, 1), bound(l.y, 0, 1), bound(l.radius, 0.03, 2)].join(" ");
}

export function readLights(s: Source) {
  const lights = new Map<string, Light & {index: number}>();
  for (const [index, line] of s.lines.entries()) {
    const m = line.trim().match(/^#\s*light\s+(\w+):\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)$/);
    if (!m || s.byId.get(m[1])?.kind !== "FillRegion") continue;
    const [x, y, radius] = m.slice(2).map(Number);
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1 && radius >= 0.03 && radius <= 2) lights.set(m[1], {x, y, radius, index});
  }
  return lights;
}
export function setLight(s: Source, id: string, next: Light | undefined) {
  const row = s.byId.get(id);
  if (row?.kind !== "FillRegion") return s.lines.join("\n");
  const prior = readLights(s).get(id);
  const out = s.lines.slice();
  if (!next) {
    if (prior) out.splice(prior.index, 1);
  } else if (prior) out[prior.index] = lightLine(id, next);
  else out.splice(row.index, 0, lightLine(id, next));
  return out.join("\n");
}
export function circleFill(s: Source, id: string) {
  return s.rows.find(
    (r) => r.kind === "FillRegion" && r.fields.visible !== "false" && unquote(r.fields.boundaries) === id,
  );
}

// The public exporter emits one top-level even-odd path per visible,
// solid FillRegion, in source order. Keep its actual print color at the
// outside of each gradient and ignore patterns and formula subtrees.
export function regionLights(dsl: string) {
  if (!/^\s*#\s*light\s+\w+:/m.test(dsl)) return;
  const s = readSource(dsl);
  const lights = readLights(s);
  if (lights.size)
    return s.rows
      .filter((r) => r.kind === "FillRegion" && r.fields.visible !== "false" && unquote(r.fields.pattern) !== "hatch")
      .map((r) => lights.get(r.id));
}
export function radialControl(s: Source, q: Declaration) {
  if (q.kind !== "Circle" || !q.fields.radius) return;
  const value = +q.fields.radius;
  if (value > 0 && Number.isFinite(value)) return {value, variable: undefined};
  const name = q.fields.radius.match(/^\$\{(\w+)\}$/)?.[1];
  if (!name) return;
  const param = inputsOf(s).get(name);
  if (param && param.value > 0) return {value: param.value, variable: name, slider: param.slider};
}

export function lightHandles(s: Source, q: Declaration, points: Record<string, Vec>, scale: number) {
  const a = points[q.fields.center],
    r = radialControl(s, q);
  if (!a || !r) return;
  const fill = circleFill(s, q.id);
  if (!fill || unquote(fill.fields.pattern) === "hatch") return;
  const light = readLights(s).get(fill.id);
  if (!light) return;
  const size = 2 * r.value * scale;
  const focus = {x: a.x + size * (light.x - 0.5), y: a.y + size * (light.y - 0.5)};
  const sign = light.x > 0.5 ? -1 : 1;
  const reach = {x: focus.x + sign * light.radius * size, y: focus.y};
  return {focus, reach, size, fill, light};
}

export function moveLight(
  s: Source,
  q: Declaration,
  points: Record<string, Vec>,
  scale: number,
  part: "lightFocus" | "lightRadius",
  delta: Vec,
  shift: boolean,
) {
  const g = lightHandles(s, q, points, scale);
  if (!g || !g.size) return s.lines.join("\n");
  const {light, focus, reach, size} = g;
  const step = (v: number) => (shift ? Math.round(v * 20) / 20 : v);
  const next =
    part === "lightFocus"
      ? {...light, x: step(light.x + delta.x / size), y: step(light.y + delta.y / size)}
      : {...light, radius: step(Math.hypot(reach.x - focus.x + delta.x, delta.y) / size)};
  return setLight(s, g.fill.id, next);
}
