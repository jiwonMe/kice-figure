import {
  isFree,
  pathKinds,
  pointKinds,
  readSource,
  setAnnotation,
  setFields,
  tidy,
  unquote,
  type Declaration,
  type Source,
  type Fields,
} from "./source.js";
import {readLights, circleFill, setLight, defaultLight, radialControl} from "./lighting.js";
import {automaticLength, rowLabel, setAxes} from "./edit.js";
import {inputsOf, setInputs} from "./parameters.js";
import {relationControls} from "./relations/controls.js";
import type {Positions} from "./relations/locus.js";
import {inputWriter, pointMotions} from "./motion/inputs.js";
type Bounds = [number, number, number];
export type Dial = {
  name: string;
  chip: string;
  value: number;
  bounds: Bounds;
  set: (value: number) => string;
  mixed?: {range: [number, number]; shift: (delta: number) => string};
};
export type Switch = {name: string; active: boolean; mixed?: boolean; set: (enabled: boolean) => string};
const both: Bounds = [-1e5, 1e5, 0.05];
const positive: Bounds = [0.0001, 1e5, 0.05];
const degrees: Bounds = [-360, 360, 1];
const variables: Record<string, [string, Bounds]> = {
  t: ["경로 위치", [-1000, 1000, 0.005]],
  xMin: ["x 시작", both],
  xMax: ["x 끝", both],
  radius: ["반지름", positive],
  angle: ["회전각", degrees],
  factor: ["배율", both],
  n: ["비율 n", both],
  m: ["비율 m", both],
  offset: ["거리", both],
  azimuth: ["방위각", degrees],
  elevation: ["고도", [-89, 89, 1]],
  width: ["폭", positive],
  height: ["높이", positive],
  fillOpacity: ["불투명도", [0, 1, 0.01]],
  tMin: ["t 시작", both],
  tMax: ["t 끝", both],
  seedX: ["음영 X", both],
  seedY: ["음영 Y", both],
};
const labelScale = (q: Declaration) => (q.kind === "Text" ? 14 : 28);
/** A response curve can shrink a label as an area gets narrower.
 * Its leading coefficient is the base size. Do not overwrite a formula
 * if the author did not expose an editable coefficient. */
function scaledFont(q: Declaration) {
  if (q.kind !== "Text") return;
  return q.fields.fontSize?.match(/^\$\{\s*(\d+(?:\.\d+)?)\s*\*\s*([A-Za-z_]\w*)\s*\}$/);
}
export function labelPt(s: Source, q: Declaration) {
  const base = labelScale(q);
  const value =
    q.kind === "Text"
      ? (scaledFont(q)?.[1] ?? q.fields.fontSize)
      : q.kind === "AngleAnnotation"
        ? q.fields.labelSize
        : s.notes.get(q.id)?.fields.labelSize;
  return tidy((9 * +(value ?? base)) / base);
}
export function resizeLabel(dsl: string, q: Declaration, pt: number) {
  const value = tidy((labelScale(q) * pt) / 9);
  if (q.kind === "Text") {
    const scale = scaledFont(q);
    if (scale) return setFields(dsl, q.id, {fontSize: "$" + "{" + value + "*" + scale[2] + "}"});
    if (q.fields.fontSize !== undefined && !Number.isFinite(+q.fields.fontSize)) return dsl;
    return setFields(dsl, q.id, {fontSize: value});
  }
  if (q.kind === "AngleAnnotation") return setFields(dsl, q.id, {labelSize: value});
  return setAnnotation(dsl, q.id, {labelSize: value});
}
export function pointSize(s: Source, q: Declaration) {
  return +(s.notes.get(q.id)?.fields.pointSize ?? (isFree(q) || q.kind === "PointOnPath" ? 3 : 0));
}
export function lineWidth(s: Source, q: Declaration) {
  return +(s.notes.get(q.id)?.fields.lineWidth ?? 1.5);
}
/** Same operations for the floating bar, artboard inspector and the math
 * studio. Only expose literal values; expressions remain linked to inputs. */
export function relationDial(s: Source, id: string, positions?: Positions): Dial | null | undefined {
  const item = relationControls(s, positions).get(id);
  if (!item) return;
  const q = item.input;
  if (!q) return null;
  const bearing = q.field === "bearing";
  return {
    name: q.title!,
    chip: bearing ? "방향각" : q.title!,
    value: tidy(q.value),
    bounds: bearing ? degrees : [q.lo ?? both[0], both[1], 0.01],
    set: (value) => inputWriter(s, [q])([value]),
  };
}

export function dialsFor(dsl: string, ids: string[], positions?: Positions, variablesInUse?: readonly string[]) {
  const s = readSource(dsl);
  const rows = ids.flatMap((id) => s.byId.get(id) ?? []);
  const q = rows[0];
  const numbers: Dial[] = [],
    switches: Switch[] = [];
  function add(name: string, value: number, bounds: Bounds, set: Dial["set"], chip = name) {
    if (Number.isFinite(value)) numbers.push({name, chip, value, bounds, set});
  }
  // Relative gestures move the whole range together. An explicit entry
  // unifies the values. Never erase a formula to edit a numeric neighbour.
  function shared(
    name: string,
    bounds: Bounds,
    read: (row: Declaration) => number,
    write: (out: string, row: Declaration, n: number) => string,
    chip = name,
  ) {
    const values = rows.map(read);
    if (!values.every(Number.isFinite)) return;
    const min = Math.min(...values),
      max = Math.max(...values);
    const apply = (at: (index: number) => number) => rows.reduce((out, row, i) => write(out, row, tidy(at(i))), dsl);
    const dial: Dial = {name, chip, value: values[0], bounds, set: (n) => apply(() => n)};
    if (min !== max)
      dial.mixed = {
        range: [min, max],
        shift: (delta) => {
          const by = Math.min(Math.max(0, bounds[1] - max), Math.max(Math.min(0, bounds[0] - min), delta));
          return by === 0 ? dsl : apply((i) => values[i] + by);
        },
      };
    numbers.push(dial);
  }
  const annotate = (fields: Fields) => rows.reduce((out, r) => setAnnotation(out, r.id, fields), dsl);
  const same = (kind: string) => rows.every((r) => r.kind === kind);
  if (q) {
    const f = q.fields;
    const note = s.notes.get(q.id)?.fields ?? {};
    if (rows.length === 1) {
      const free = q.kind === "FreePoint";
      const fill = q.kind === "Circle" ? circleFill(s, q.id) : q.kind === "FillRegion" ? q : undefined;
      if (fill && unquote(fill.fields.pattern) !== "hatch") {
        const light = readLights(s).get(fill.id);
        switches.push({
          name: "구형 명암",
          active: !!light,
          set: (on) => setLight(s, fill.id, on ? defaultLight : undefined),
        });
        if (light) {
          for (const [k, title] of [
            ["x", "명암 X"],
            ["y", "명암 Y"],
            ["radius", "명암 반경"],
          ] as const)
            add(title + " %", tidy(light[k] * 100), k === "radius" ? [3, 200, 1] : [0, 100, 1], (n) =>
              setLight(s, fill.id, {...light, [k]: n / 100}),
            );
        }
      }
      const bound = free ? relationDial(s, q.id, positions) : undefined;
      if (bound) numbers.push(bound);
      if ((free && bound === undefined) || q.kind === "Text")
        for (const [i, key] of ["x", "y"].entries()) {
          add(
            (free ? "점 " : "글자 ") + key.toUpperCase(),
            +(free ? q.positional[i] : f[key]),
            both,
            (v) =>
              free
                ? setFields(
                    dsl,
                    q.id,
                    {},
                    q.positional.map((a, j) => (i === j ? String(tidy(v)) : a)),
                  )
                : setFields(dsl, q.id, {[key]: tidy(v)}),
            key.toUpperCase(),
          );
        }
      if (q.kind === "Point3D" || q.kind === "VectorOffset") {
        const controls =
          q.kind === "Point3D"
            ? [
                ["x", "공간 X"],
                ["y", "깊이 Y"],
                ["z", "높이 Z"],
              ]
            : [
                ["ux", "방향 X"],
                ["uy", "방향 Y"],
              ];
        for (const [k, name] of controls) add(name, +f[k], both, (v) => setFields(dsl, q.id, {[k]: tidy(v)}));
      }
      for (const [key, [name, bounds]] of Object.entries(variables)) {
        if (f[key] == null || (key === "fillOpacity" && q.kind === "FillRegion")) continue;
        if (key === "angle" && q.kind === "ArcEnd") {
          add(
            "회전각 °",
            tidy((+f.angle * 180) / Math.PI),
            degrees,
            (v) => setFields(dsl, q.id, {angle: tidy((v * Math.PI) / 180)}),
            "각도 °",
          );
          continue;
        }
        const angle = key === "radius" && q.kind === "AngleAnnotation";
        const b: Bounds = angle ? [4, 500, 1] : bounds;
        add(
          angle ? "각 표시 크기" : name,
          +f[key],
          b,
          (v) => setFields(dsl, q.id, {[key]: tidy(v)}),
          angle ? "각 크기" : name,
        );
      }
    }
    if (rows.every((r) => pointKinds.has(r.kind))) {
      shared(
        "점 크기",
        [0, 30, 0.1],
        (r) => pointSize(s, r),
        (out, r, pointSize) => setAnnotation(out, r.id, {pointSize}),
      );
      if (rows.some((r) => rowLabel(s, r)))
        shared(
          "라벨 간격",
          [0, 400, 0.5],
          (r) => +(s.notes.get(r.id)?.fields.labelDistance ?? 10),
          (out, r, labelDistance) => setAnnotation(out, r.id, {labelDistance}),
        );
    }
    if (rows.every((r) => pathKinds.has(r.kind))) {
      shared(
        "선 굵기",
        [0.05, 50, 0.05],
        (r) => lineWidth(s, r),
        (out, r, lineWidth) => setAnnotation(out, r.id, {lineWidth}),
      );
      switches.push({
        name: "점선",
        active: !!note.lineDash,
        mixed: rows.some((r) => !!s.notes.get(r.id)?.fields.lineDash !== !!note.lineDash),
        set: (on) => annotate({lineDash: on ? "[4,3]" : undefined}),
      });
    }
    if (rows.every((r) => !!rowLabel(s, r) || automaticLength(s, r)))
      shared("글자 크기 pt", [2, 100, 0.1], (r) => labelPt(s, r), resizeLabel, "글자 pt");
    if (same("FillRegion")) {
      shared(
        "불투명도",
        [0, 1, 0.01],
        (r) => +(r.fields.fillOpacity ?? (unquote(r.fields.pattern) === "hatch" ? 1 : 0.3)),
        (out, r, fillOpacity) => setFields(out, r.id, {fillOpacity}),
      );
      if (rows.every((r) => unquote(r.fields.pattern) === "hatch")) {
        shared(
          "빗금 간격",
          [2, 100, 0.25],
          (r) => +(r.fields.patternSpacing ?? 6),
          (out, r, patternSpacing) => setFields(out, r.id, {patternSpacing}),
        );
        shared(
          "빗금 각도",
          degrees,
          (r) => +(r.fields.patternAngle ?? 45),
          (out, r, patternAngle) => setFields(out, r.id, {patternAngle}),
        );
      }
      switches.push({
        name: "빗금",
        active: unquote(f.pattern) === "hatch",
        mixed: rows.some((r) => (unquote(r.fields.pattern) === "hatch") !== (unquote(f.pattern) === "hatch")),
        set: (on) =>
          rows.reduce(
            (out, r) =>
              setFields(out, r.id, {
                pattern: on ? '"hatch"' : '"solid"',
                ...((r.fields.fillOpacity == null || Number.isFinite(+r.fields.fillOpacity)) && {
                  fillOpacity: on ? 1 : 0.16,
                }),
              }),
            dsl,
          ),
      });
    }
    if (same("Function"))
      for (const [k, name] of [
        ["startMark", "시작점 열기"],
        ["endMark", "끝점 열기"],
      ]) {
        switches.push({
          name,
          active: unquote(f[k]) === "open",
          set: (on) => rows.reduce((out, r) => setFields(out, r.id, {[k]: on ? '"open"' : '"closed"'}), dsl),
        });
      }
  }
  const count = numbers.length;
  for (const [name, p] of inputsOf(s)) {
    const step = Math.pow(10, Math.floor(Math.log10(Math.abs(p.value) || 1)) - 2);
    add(
      "변수 " + name,
      p.value,
      p.slider ? [p.slider.lo, p.slider.hi, p.slider.step] : [-1e9, 1e9, Math.min(1, Math.max(1e-5, step))],
      (v) => setInputs(dsl, {[name]: tidy(v)}),
      p.title,
    );
  }
  // Put the dimensions of the selected point in reach before appearance
  // controls or unrelated parameters, including on narrow artboards.
  if (rows.length === 1 && pointKinds.has(q.kind) && numbers.length > count) {
    const active =
      variablesInUse ??
      (pointMotions(s).get(q.id)?.drives[0]?.inputs ?? []).filter((v) => v.owner === "@").map((v) => v.field);
    const names = new Set(active.map((name) => "변수 " + name));
    if (names.size) numbers.sort((a, b) => Number(names.has(b.name)) - Number(names.has(a.name)));
  }
  if (rows.length === 1 && q.kind === "Circle") {
    const radius = radialControl(s, q);
    if (radius?.variable)
      numbers.sort(
        (a, b) => Number(b.name === "변수 " + radius.variable) - Number(a.name === "변수 " + radius.variable),
      );
  }
  if (!q) switches.push({name: "좌표축", active: s.meta.has("axes"), set: (v) => setAxes(dsl, v)});
  return {numbers, switches, count};
}
