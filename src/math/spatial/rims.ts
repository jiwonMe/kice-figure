import { t } from "../../i18n/index.js";
import {appendDeclarations, freeId, pointLabel, quote, readSource, setFields, tidy, type Source} from "../source.js";
import type {Vec} from "../types.js";
import type {Edit} from "../edit.js";
import {expr} from "./projection.js";

/** The first two points are diagonal corners of the straight-sided part,
 * the third is the front edge of the bottom rim. Only its Y is used. */
export function rimLayout(a: Vec, b: Vec, front?: Vec, screen = false) {
  const x = (a.x + b.x) / 2;
  const y = screen ? Math.max(a.y, b.y) : Math.min(a.y, b.y);
  const width = Math.abs(b.x - a.x) / 2;
  const height = Math.abs(b.y - a.y);
  const depth = Math.min(width, front ? Math.abs(front.y - y) : width / 3);
  return {x, y, width, height, depth};
}

function reservedNames(s: Source) {
  const names = new Set(s.byId.keys());
  for (const line of s.lines) {
    const key = line.match(/^\s*@(let|solve):\s*(\w+)/)?.[2];
    if (key) names.add(key);
  }
  return names;
}

function namespace(s: Source) {
  const names = reservedNames(s);
  for (let i = 1; ; i++) {
    const root = "cyl" + i + "_";
    if (![...names].some((k) => k.startsWith(root) || k.startsWith("ann_" + root))) return root;
  }
}

export function drawCylinder(dsl: string, [a, b, front]: Vec[]): Edit {
  const s = readSource(dsl);
  const {x, y, width, height, depth} = rimLayout(a, b, front);
  if (![x, y, width, height, depth].every(Number.isFinite) || Math.min(width, height, depth) < 1e-5)
    throw Error(t('두 모선 사이의 폭과 높이를 확보하고, 밑면 앞쪽 끝을 클릭하세요.'));
  const k = namespace(s);
  const rows: string[] = [];
  const notes: string[] = [];
  function parameter(name: string, title: string, value: number) {
    const key = k + name;
    rows.push("# " + key + ": " + title, "@let: " + key + " = " + tidy(value));
    return key;
  }
  const ox = parameter("x", "밑면 중심 X", x),
    oy = parameter("y", "밑면 중심 Y", y);
  const r = parameter("radius", "밑면 가로 반경", width),
    v = parameter("depth", "밑면 세로 반경", depth);
  const h = parameter("height", "원기둥 높이", height);
  const top = oy + "+" + h;
  function add(name: string, body: string, style: string) {
    const id = k + name;
    rows.push(id + ": " + body);
    notes.push("ann_" + id + ": Annotation(" + id + ", visible=true, " + style + ")");
  }
  function handle(name: string, u: string, w: string, control: string) {
    rows.push("# drag " + k + name + ": " + control);
    add(name, "FreePoint(" + expr(u) + ", " + expr(w) + ")", "pointSize=0");
  }
  handle("O", ox, oy, ox + ", " + oy);
  handle("U", ox, top, h);
  handle("front", ox, oy + "-" + v, v);
  for (const [side, sign] of [
    ["L", "-"],
    ["R", "+"],
  ]) {
    handle(side + "top", ox + sign + r, top, r + ", " + h);
  }
  // Keep the complete upper rim as a single path so a point can pass its
  // horizontal extremes. The hidden arc of the lower rim prints separately.
  const solid = "lineWidth=2.1";
  function rim(name: string, center: string, from: string, to: string, style: string) {
    add(
      name,
      'ParametricCurve("' +
        expr(ox) +
        "+" +
        expr(r) +
        '*cos(t)", "' +
        expr(center) +
        "+" +
        expr(v) +
        '*sin(t)", tMin=' +
        expr(from) +
        ", tMax=" +
        expr(to) +
        ")",
      style,
    );
  }
  rim("top", top, "0", "2*pi", solid);
  rim("near", oy, "pi", "2*pi", solid);
  rim("far", oy, "0", "pi", "lineDash=[4,3], lineWidth=1.1");
  for (const side of ["L", "R"]) {
    rows.push("# drag " + k + side + ": " + r);
    add(side, "PointOnPath(" + k + "near, t=" + expr(side === "L" ? "0" : "1") + ")", "pointSize=0");
    add(side + "side", "Segment(" + k + side + " -> " + k + side + "top)", solid);
  }
  return {dsl: appendDeclarations(dsl, rows, notes), ids: [k + "front"]};
}

export function cylinderRim(s: Source, path: string) {
  const match = path.match(/^(cyl\d+_)(top|near|far)$/);
  if (!match || s.byId.get(path)?.kind !== "ParametricCurve") return;
  const k = match[1];
  if (![k + "O", k + "U"].every((id) => s.byId.get(id)?.kind === "FreePoint")) return;
  return {k, upper: match[2] === "top"};
}

type RimAction = {title: string; create: () => Edit};
/** Construct ordinary editable children, never an overlay or a flattened graphic. */
export function rimActions(s: Source, id: string): RimAction[] {
  const q = s.byId.get(id);
  if (q?.kind !== "PointOnPath") return [];
  const rim = cylinderRim(s, q.positional[0]);
  if (!rim) return [];
  const {k, upper} = rim,
    center = k + (upper ? "U" : "O"),
    other = k + (upper ? "O" : "U");
  const dsl = s.lines.join("\n");
  const actions: RimAction[] = [];
  const freePoint = (preferred?: string) =>
    preferred && !s.byId.has(preferred)
      ? preferred
      : ([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].find((x) => !s.byId.has(x)) ?? freeId(s, "P"));
  function join(base: string, endpoint: string, expression: string, position: string, hidden = false) {
    const label = !!s.notes.get(id)?.fields.label;
    const line = freeId(s, id + endpoint);
    const rows = [endpoint + ": " + expression, line + ": Segment(" + id + " -> " + endpoint + ")"];
    const notes = [
      freeId(s, "ann_" + endpoint) +
        ": Annotation(" +
        endpoint +
        ", visible=true, pointSize=0" +
        (label
          ? ", label=" +
            quote(pointLabel(endpoint)) +
            ", labelPosition=" +
            quote(position) +
            ", labelDistance=9, labelSize=34"
          : "") +
        ")",
      freeId(s, "ann_" + line) +
        ": Annotation(" +
        line +
        ", visible=true, " +
        (hidden ? "lineDash=[4,3], lineWidth=1.1" : "lineWidth=2.1") +
        ")",
    ];
    return {dsl: appendDeclarations(base, rows, notes), ids: [endpoint]};
  }
  const exists = (kind: string, body: string) => s.rows.some((v) => v.kind === kind && v.positional[0] === body);
  const opposite = id + " about " + center;
  if (!exists("ReflectPoint", opposite))
    actions.push({
      title: "지름 그리기",
      create: () => join(dsl, freePoint(), "ReflectPoint(" + opposite + ")", "bottom-right"),
    });
  if (upper && Number.isFinite(+q.fields.t)) {
    for (const end of s.rows) {
      if (end.kind !== "ReflectPoint") continue;
      const [a, o] = end.positional[0].split(/\s+about\s+/);
      if (o !== other || !exists("Segment", a + " -> " + end.id)) continue;
      const start = s.byId.get(a);
      if (start?.kind !== "PointOnPath" || ![k + "near", k + "far"].includes(start.positional[0])) continue;
      // Deleting a rim point can leave its angle in use by other chords.
      // A new point that reuses its letter needs an independent parameter.
      const names = reservedNames(s);
      function freshAngle(p: string) {
        const stem = k + "turn_" + p;
        let name = stem;
        for (let i = 2; names.has(name); i++) name = stem + "_" + i;
        names.add(name);
        return name;
      }
      const fresh = Number.isFinite(+start.fields.t);
      const anchor = fresh ? freshAngle(a) : start.fields.t?.match(/^\$\{(\w+)\}$/)?.[1];
      if (!anchor || !anchor.startsWith(k + "turn_")) continue;
      const sweep = freshAngle(id);
      // On the circle before projection the two endpoint angles of a chord
      // parallel to direction alpha sum to 2*alpha+pi. A half-turn of the
      // lower rim is one full turn in that sum. Wrap to the unit interval.
      actions.push({
        title: t("{0}와 평행한 현", a + end.id),
        create: () => {
          let base = dsl;
          const vars: string[] = [];
          function promote(p: string, name: string, value: string, tracks: string) {
            vars.push(
              "# " + name + ": " + p + "의 밑면 위치",
              "@let: " + name + " = " + value,
              "# drag " + p + ": " + name + " along " + tracks,
            );
            base = setFields(base, p, {t: expr(name)});
          }
          if (fresh) promote(a, anchor, start.fields.t, start.positional[0]);
          promote(id, sweep, q.fields.t, q.positional[0]);
          const endpoint = freePoint();
          vars.push("# drag " + endpoint + ": " + sweep + " along " + q.positional[0]);
          // Place the two symbols before their first use, leaving document
          // directives and the other objects in their original order.
          const lines = base.split("\n");
          lines.splice(Math.min(q.index, start.index), 0, ...vars);
          base = lines.join("\n");
          const value = "pi*(" + anchor + "-" + sweep + ")";
          return join(
            base,
            endpoint,
            "PointOnPath(" + q.positional[0] + ", t=" + expr("0.5+atan(tan(" + value + "))/pi") + ")",
            "top",
          );
        },
      });
    }
  }
  const projection = id + " by " + center + " -> " + other;
  if (!exists("TranslatePoint", projection))
    actions.push({
      title: t(upper ? "아래 밑면에 투영" : "윗면에 투영"),
      create: () => join(dsl, freePoint("H"), "TranslatePoint(" + projection + ")", "top-right", true),
    });
  return actions;
}
