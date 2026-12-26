import { t } from "../i18n/index.js";
import {describeLocation} from "./math-branches.js";
import {describeConditions} from "./math-relations.js";
import type {Positions} from "../math/relations/locus.js";
import {parentsOf} from "../math/dependencies.js";
import {pointKinds} from "../math/source.js";
import {coordinateLinks} from "../math/coordinate-links.js";
import {controlValues, writeControlValues, type ControlValue} from "../math/motion/control-values.js";
import {choice, keyOf, pointMotions, type Input, type Motion} from "../math/motion/inputs.js";
import {readSource, type Source} from "../math/source.js";
import type {Vec} from "../math/types.js";

export const controlKey = (input: Input) => (input.owner === "@" ? input.field : keyOf(input));
type Hint = {
  label: string;
  value: number;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
};
export type MathGrip = {
  id: string;
  kind: string;
  world?: [number, number];
  endpoints?: string[];
  relations?: ReturnType<typeof describeConditions>;
  location?: ReturnType<typeof describeLocation>;
  fixed?: true;
  saved?: true;
  held?: string[];
  degrees?: 0 | 1 | 2;
  linkedAxes?: Record<string, {axis: string; points: string[]}>;
  via?: string;
  inputs?: Record<string, Hint>;
};

/** Only expose degrees of freedom measured by the same construction
 * worker as the canvas. Never infer editable coordinates from the SVG. */
export function describeMathGrip(
  source: Source,
  id: string,
  point?: Vec,
  motion?: Motion,
  preferred?: string,
): MathGrip | undefined {
  const row = source.byId.get(id);
  if (!row) return;
  const info: MathGrip = {id, kind: row.kind};
  if (["Segment", "Line", "Ray", "Vector"].includes(row.kind)) {
    const ends = parentsOf(source, row);
    if (ends.length === 2 && ends.every((k) => pointKinds.has(source.byId.get(k)!.kind))) info.endpoints = ends;
  }
  const related = describeConditions(source, info.endpoints ?? [id]);
  if (related.length) info.relations = related.slice(0, 6);
  if (point) info.world = [point.x, point.y];
  if (!motion || motion.id !== id) return info;
  if (motion.branches) info.location = describeLocation(motion.branches);
  const stopped = (): MathGrip => ((info.location?.options.length ?? 0) > 1 ? info : {...info, fixed: true});
  if (motion.fixed) return stopped();
  const drive = choice(motion, preferred);
  if (!drive) return info;
  if (drive.held) {
    info.saved = true;
    info.via = drive.name;
    info.held = drive.held;
    info.degrees = drive.inactive ? 0 : drive.axis ? 1 : 2;
    return drive.inactive ? stopped() : info;
  }
  if (drive.saved) info.saved = true;
  if (drive.inactive) return stopped();
  const links = coordinateLinks(source).filter((l) => l.offsets.has(id));
  if (links.length)
    info.linkedAxes = Object.fromEntries(links.map((l) => [l.name, {axis: l.axis, points: [...l.offsets.keys()]}]));
  const fields = controlValues(source, id, drive);
  info.via = (drive.caption ?? drive.name).slice(0, 96);
  info.inputs = Object.fromEntries(
    fields.slice(0, 12).map(({input, name, value, unit, kind}) => [
      controlKey(input),
      {
        label: name,
        value: +value.toPrecision(12),
        ...((kind === "delta" || unit) && {unit: kind === "delta" ? "delta" : unit}),
        ...(input.lo != null && {min: input.lo}),
        ...(input.hi != null && {max: input.hi}),
        ...(input.step != null && {step: input.step}),
      },
    ]),
  );
  return info;
}

type Change = {value: ControlValue; raw?: string};
const object = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Resolve controls again against the current DSL. Keys in the model's
 * reply are names from the editor, never direct paths into source rows.
 * Multiple selected points can share an input. Apply that input once. */
export function editMathGrips(dsl: string, changes: [string, unknown][], positions?: Positions) {
  if (!changes.length) return dsl;
  const source = readSource(dsl),
    motions = pointMotions(source, positions);
  const collected = new Map<string, Change>();
  const owners = new Map<string, string>();
  for (const [id, patch] of changes) {
    const fields = object(patch) ? Object.keys(patch) : [];
    const motion = motions.get(id);
    if (!motion || !object(patch) || !fields.length || fields.length > 32)
      throw Error(t('{0}의 연결값을 항목과 숫자로 지정하세요.', id));
    const group = motion.drives
      .map((d) => controlValues(source, id, d))
      .find((group) => fields.every((field) => group.some((c) => controlKey(c.input) === field)));
    if (!group) throw Error(t('{0}의 이동 기준에 없는 연결값입니다. 해당 점의 입력 항목을 확인하세요.', id));
    for (const v of group) {
      const token = controlKey(v.input);
      // Include an unmodified second ratio term for the external-division check.
      const selected = Object.hasOwn(patch, token);
      if (!selected && source.byId.get(v.input.owner)?.kind !== "Division") continue;
      const number = patch[token];
      if (selected && (typeof number !== "number" || !Number.isFinite(number)))
        throw Error(t('{0}에 유한한 숫자를 입력하세요.', token));
      const prev = collected.get(token);
      const raw = selected ? String(number) : undefined;
      if (prev?.raw != null && raw != null && prev.raw !== raw) throw Error(t('{0}에 여러 값을 지정할 수 없습니다.', token));
      for (const owner of [v.input.owner, v.input.peer]) {
        if (!owner) continue;
        const k = owner + "." + v.input.field;
        if (owners.has(k) && owners.get(k) !== token)
          throw Error(t('같은 점의 좌표와 이동량을 동시에 변경할 수 없습니다.'));
        owners.set(k, token);
      }
      collected.set(token, {value: v, raw: raw ?? prev?.raw});
    }
  }
  const updates = [...collected.values()];
  return (
    writeControlValues(
      source,
      updates.map((c) => c.value),
      updates.map((c) => c.raw),
    ) ?? dsl
  );
}

/** Selection metadata can come from the previous turn of a review.
 * Re-resolve the same input names in this version of the source. */
export function mathSelection(info?: string, path?: string) {
  if (info)
    try {
      const data = JSON.parse(info);
      const layer =
        Array.isArray(data?.layers) &&
        data.layers.find((q: unknown) => object(q) && typeof q.editPath === "string" && (!path || q.editPath === path));
      if (Array.isArray(layer?.mathObjectIds))
        return {
          ids: layer.mathObjectIds.filter((id: unknown): id is string => typeof id === "string") as string[],
          grips: (Array.isArray(layer.mathControls) ? layer.mathControls : []).filter(
            (g: unknown) => object(g) && typeof g.id === "string" && (!g.inputs || object(g.inputs)),
          ) as MathGrip[],
        };
    } catch {
      /* A plain focus caption still works without a structured selection. */
    }
  return {ids: [] as string[], grips: [] as MathGrip[]};
}
