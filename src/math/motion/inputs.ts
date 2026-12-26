import { t } from "../../i18n/index.js";
import {relationControls, type RelationAxis} from "../relations/controls.js";
import {place, type Positions} from "../relations/locus.js";
import {applyHolds} from "./hold.js";
import {applyDragSettings, savedCaption} from "./drag-settings.js";
import {parentsOf} from "../edit.js";
import {inputsOf, sliderValue} from "../parameters.js";
import {formatRow, pointKinds, type Source, type Declaration} from "../source.js";
import {external, localPoint, numeric, offsets, type Local} from "./local.js";
import type {Constant} from "./constants.js";

/** An edit can only change a numeric literal or an independent @let. Never
 * replace an expression, an @solve root, a construction, or a branch index. */
export type Input = {
  owner: string;
  field: string;
  /** Apply exactly the same coordinate change to a second free endpoint. */
  peer?: string;
  /** The normalized parameter on a circle wraps through zero. */
  circular?: boolean;
  relation?: RelationAxis;
  title?: string;
  value: number;
  lo?: number;
  hi?: number;
  step?: number;
};
export type Drive = {
  name: string;
  inputs: Input[];
  /** Adjust a support while holding the point's own angle, ratio, t, etc. */
  support?: boolean;
  /** Preserve these printed point positions during this single-point gesture. */
  held?: string[];
  /** Sources with nonzero motion after keeping the references fixed. */
  contributors?: string[];
  trajectory?: import("./locus.js").TraceArm[];
  saved?: boolean;
  custom?: boolean;
  inactive?: boolean;
  axis?: import("../types.js").Vec | null;
  caption?: string;
  tracks?: string[];
  locus?: import("./locus.js").Locus;
};
export type Motion = {
  id: string;
  local?: Local;
  sources: string[];
  drives: Drive[];
  fixed: boolean;
  primary?: boolean;
  constants?: Constant[];
  prospective?: Drive;
  branches?: import("../branches/edit.js").Branches;
};
export type Motions = Map<string, Motion>;
export const canChooseDrive = (m: Motion) => !m.local || m.fixed || m.drives.some((d) => d.support);
export const choice = (m: Motion, name?: string) => m.drives.find((d) => d.name === name) ?? m.drives[0];
export const keyOf = (v: Input) => (v.peer ? v.owner + "+" + v.peer : v.owner) + "." + v.field;
export const normalized = (input: Input, value: number) =>
  input.circular && (value < 0 || value > 1) ? +(value - Math.floor(value)).toPrecision(13) : value;
const unique = (values: Input[]) => [...new Map(values.map((v) => [keyOf(v), v])).values()];
const tokenNames = (v: string) => v.match(/\b[A-Za-z_]\w*\b(?!\s*\()/g) ?? [];
const expressions = (text: string) => [...text.matchAll(/\$\{([^{}]+)\}/g)].flatMap((m) => tokenNames(m[1]));

/** Follow @let and @solve references back to the independent numeric inputs.
 * The inspector and point dragging must expose the same controls. */
export function parameterInputs(s: Source) {
  const values = inputsOf(s);
  const refs = new Map<string, string[]>();
  for (const line of s.lines) {
    const m = line.match(/^\s*@(let|solve)\s*:\s*([a-zA-Z_]\w*)\s*=\s*([^#]+)/);
    if (m) refs.set(m[2], tokenNames(m[3]));
  }
  return (parts: string[]) => {
    const controls: Input[] = [];
    const seen = new Set<string>();
    const visit = (name: string) => {
      if (seen.has(name)) return;
      seen.add(name);
      const item = values.get(name);
      if (item)
        controls.push({
          owner: "@",
          field: name,
          value: item.value,
          ...item.slider,
          ...(item.title !== name && {title: item.title}),
        });
      else refs.get(name)?.forEach(visit);
    };
    for (const part of parts) expressions(part).forEach(visit);
    return controls;
  };
}

function ownFields(s: Source, q: Declaration, variables: ReturnType<typeof parameterInputs>): Input[] {
  const {id: owner, fields: f, positional: p} = q;
  function number(field: string, raw: string | undefined, lo?: number, hi?: number): Input[] {
    if (numeric(raw)) return [{owner, field, value: +raw!, lo, hi}];
    return raw ? variables([raw]) : [];
  }
  const field = (key: string, lo?: number, hi?: number) => number(key, f[key], lo, hi);
  if (offsets.has(q.kind)) {
    // Named components can rotate the direction independently of its
    // length. A literal (ux, uy) pair has a separate rotation handle.
    return [...field("offset"), ...variables([f.ux ?? "", f.uy ?? ""])];
  }
  switch (q.kind) {
    case "FreePoint":
      return [...number("x", p[0]), ...number("y", p[1])];
    case "Point3D":
      return ["x", "z", "y"].flatMap((k) => field(k));
    case "RotatePoint":
    case "ArcEnd":
      return field("angle");
    case "DilatePoint":
      return field("factor");
    case "Division": {
      // One ratio has only one degree of freedom. Prefer the editable
      // numerator; on an extension preserve its side of the denominator.
      const m = field("m", 0.00001),
        n = field("n", 0.00001);
      const symbols = [...m, ...n].filter((v) => v.owner === "@");
      if (symbols.length) return symbols;
      if (!m.length) return n;
      if (external(q) && numeric(f.n)) {
        if (+f.m > +f.n) m[0].lo = +f.n + 0.0001;
        else m[0].hi = +f.n - 0.0001;
      }
      return m;
    }
    case "PointOnPath": {
      const path = s.byId.get(p[0]);
      if (path?.kind === "Circle" && numeric(f.t)) return [{owner, field: "t", value: +f.t, circular: true}];
      // A symbolic t=${0} or t=${1} fixes the endpoint to its branch.
      // Its coordinates depend on both the interval limit and the
      // formula, even when a constant function only names its height.
      if (path && ["Function", "FunctionGraph"].includes(path.kind) && /^\$\{\s*[01]\s*\}$/.test(f.t)) {
        const limit = path.fields[f.t.includes("1") ? "xMax" : "xMin"];
        return variables([limit ?? "", ...path.positional]);
      }
      // When two functions share a named endpoint, a point at t=0/1
      // typically owns the tangent or a fill boundary. Move that input,
      // so both branches continue to meet at the selected point.
      if (path && ["Function", "FunctionGraph"].includes(path.kind) && (+f.t === 0 || +f.t === 1)) {
        const key = +f.t === 0 ? "xMin" : "xMax";
        const edge = path.fields[key];
        if (
          edge &&
          /^\$\{[A-Za-z_]\w*\}$/.test(edge) &&
          s.rows.some((r) => r.id !== path.id && r.fields[key === "xMin" ? "xMax" : "xMin"] === edge)
        ) {
          const vars = variables([edge]);
          if (vars.length === 1) return vars;
        }
      }
      const unlimited = path && ["Line", "Ray"].includes(path.kind);
      const t = field("t", path?.kind === "Line" ? undefined : 0, unlimited ? undefined : 1);
      // In t=(a-L)/(U-L), the graph limits L and U cancel. Changing
      // them would rescale a graph when the user meant to move a point.
      if (!path || t.every((v) => v.owner !== "@")) return t;
      const limits = new Set(variables(["xMin", "xMax", "tMin", "tMax"].map((k) => path.fields[k] ?? "")).map(keyOf));
      const independent = t.filter((v) => !limits.has(keyOf(v)));
      return independent.length ? independent : t;
    }
    case "Circle":
      return field("radius", 0.0001);
    case "Function":
    case "FunctionGraph":
    case "ParametricCurve":
    case "Parametric":
      return variables(p);
    case "Ellipse":
    case "Hyperbola":
      return field("a", 0.0001);
  }
  return [];
}

export function driveCaption(d: Drive) {
  if (d.held) return d.caption ?? d.name;
  if (d.custom) return savedCaption(d.inputs);
  const first = d.inputs[0];
  if (first?.peer) return first.owner + " · " + first.peer;
  if (d.support && d.inputs.length === 1 && first.owner !== "@" && first.field === "radius")
    return t("{0} 반지름", first.owner);
  const linked = [...new Set(d.inputs.map((q) => (q.owner === "@" ? (q.title ?? q.field) : q.owner)))];
  return linked.length > 1 ? linked.join(" · ") : (d.inputs[0]?.title ?? d.name);
}
function groupInputs(raw: Input[]): Drive[] {
  const groups = new Map<string, Input[]>();
  for (const q of unique(raw)) {
    const name = q.owner === "@" ? "변수 " + q.field : q.owner;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(q);
  }
  const drives = [...groups].map(([name, inputs]) => ({name, inputs}));
  return drives;
}

function lineTranslation(s: Source, path: Declaration, inputs: Input[]): Drive | undefined {
  if (!["Line", "Segment", "Ray"].includes(path.kind)) return;
  const [a, b] = parentsOf(s, path);
  if (!a || !b || ![a, b].every((id) => s.byId.get(id)?.kind === "FreePoint")) return;
  // Linking the two X coordinates leaves their numeric Y pair available
  // to an existing translation grip, and conversely.
  const controls = inputs
    .filter(
      (v) =>
        (v.field === "x" || v.field === "y") &&
        v.owner === a &&
        inputs.some((w) => w.owner === b && v.field === w.field),
    )
    .map((v) => ({...v, peer: b}));
  if (controls.length) return {name: a + " · " + b, inputs: controls};
}

/** Stop traversal at the closest independent controls. The default
 * projection moves its source, leaving its supporting line intact.
 * The user may switch the driving point without altering the DSL. */
export function pointMotions(s: Source, positions?: Positions): Motions {
  const variables = parameterInputs(s);
  const bound = relationControls(s, positions);
  // A free origin may share its two coordinates with a curve or a fill
  // seed. Keep those controls selectable without translating the entire
  // construction when the user resizes its attached dimensions.
  const coordinates = new Set<string>();
  for (const q of s.rows) {
    if (q.kind !== "FreePoint" || q.positional.length !== 2) continue;
    const names = q.positional.map((v) => v.match(/^\$\{([a-zA-Z_]\w*)\}$/)?.[1]);
    if (!names.every(Boolean)) continue;
    const pair = variables(q.positional);
    if (pair.length === 2 && pair.every((v, i) => v.field === names[i]))
      for (const v of pair) coordinates.add(keyOf(v));
  }
  const result: Motions = new Map();
  const known = new Map<string, Input[]>();
  const visiting = new Set<string>();
  function visit(id: string): Input[] {
    const q = s.byId.get(id);
    if (!q || visiting.has(id)) return [];
    if (known.has(id)) return known.get(id)!;
    visiting.add(id);
    const binding = bound.get(id);
    const own = binding?.input ? [binding.input] : unique(ownFields(s, q, variables));
    const local = binding || own.some((v) => v.owner === "@") ? undefined : localPoint(q);
    const sources = parentsOf(s, q).filter((k) => s.byId.get(k)?.section === "objects");
    const anchor = [
      "Projection",
      "ReflectPoint",
      "TranslatePoint",
      "Tangent",
      "ConicTangent",
      "ClosestPointOnPath",
      "QuadTangent",
      "QuadFDTangent",
      "PolyTangent",
      "FuncTangent",
    ].includes(q.kind);
    let values = own,
      other: Input[] = [];
    if (!values.length && q.kind !== "FreePoint") {
      const links = sources.map(visit);
      if (anchor && links[0]?.length) {
        values = links[0];
        other = links.slice(1).flat();
      } else values = unique(links.flat());
    }
    // A translated corner or an offset from another computed vertex
    // can carry independent dimensions through different parents. Use
    // them together by default, and offer each dimension separately.
    // A point on a path still slides without reshaping its support.
    if (!local && (q.kind === "TranslatePoint" || offsets.has(q.kind))) {
      const symbols = unique([...values, ...sources.flatMap(visit)]).filter((v) => v.owner === "@");
      if (symbols.length && (!own.length || own.every((v) => v.owner === "@"))) {
        other = unique([...values, ...other]).filter((v) => v.owner !== "@");
        values = symbols;
      }
    }
    if (pointKinds.has(q.kind)) {
      if (binding) {
        // The target can be a midpoint which shares one of its ancestors
        // with the reference segment. Keep the reference handles available
        // in the menu, but leave them out of the default gesture.
        const fixed = new Set(binding.sources);
        const independent = values.filter((v) => !fixed.has(v.owner));
        if (independent.length) values = independent;
      }
      const dimensions = values.filter((v) => !coordinates.has(keyOf(v)));
      if (!local && dimensions.length && dimensions.length < values.length) {
        other = unique([...other, ...values.filter((v) => coordinates.has(keyOf(v)))]);
        values = dimensions;
      }
      // Cabinet depth has a separate grip. The front face moves in X,Z.
      if (local === "space") values = values.filter((v) => v.field !== "y");
      const groups = groupInputs(values);
      const together = {name: groups.map((q) => q.name.replace(/^변수 /, "")).join(" · "), inputs: values};
      const drives: Drive[] = groups.length > 1 && values.length <= 12 ? [together, ...groups] : groups;
      if (other.length) {
        const used = new Set(drives.map((d) => d.name));
        drives.push(...groupInputs(other).filter((d) => !used.has(d.name)));
      }
      for (const drive of drives) drive.caption = driveCaption(drive);
      const links = binding ? [...new Set([...sources, ...binding.sources])] : sources;
      result.set(id, {id, local, sources: links, drives, fixed: !local && !drives.length});
      values = drives[0]?.inputs ?? [];
    }
    visiting.delete(id);
    known.set(id, values);
    return values;
  }
  for (const q of s.rows) if (pointKinds.has(q.kind)) visit(q.id);
  // Keep supports out of the default drag of a descendant. A projection
  // of a sliding point can be invariant to t, yet move if the segment
  // moves. For a chord midpoint the radius cancels but its centre remains.
  // Follow every branch to its origin. An intermediate division ratio,
  // path slider or offset does not exhaust the degrees of freedom of its
  // support. Keep nearer controls first and only test their actual effect
  // on demand for the selected point.
  // A nested construction can carry independent inputs of its own, as
  // in Intersect(Circle(center=A, radius=${u}), ...). Also keep named
  // origin coordinates omitted from an ancestor's default dimensions.
  const symbols = new Map<string, Input[]>();
  const options = (id: string) => {
    let found = symbols.get(id);
    if (!found) {
      const row = s.byId.get(id)!;
      // Domain bounds and normalized path slots have their own rules in
      // ownFields. Do not resurrect variables which cancel out there.
      found = variables(row.positional);
      symbols.set(id, found);
    }
    return found;
  };
  for (const m of result.values()) {
    if (m.local === "free") continue;
    const used = new Set(m.drives.flatMap((d) => d.inputs.map(keyOf)));
    const candidates: Input[] = [];
    const pending = new Set(m.sources);
    const pairs: Drive[] = [];
    for (const id of pending) {
      const q = s.byId.get(id);
      if (!q) continue;
      const extra = visit(id).filter((v) => !used.has(keyOf(v)));
      candidates.push(...extra);
      // Move a supporting line without changing its slope. Keep the two
      // individual endpoints selectable, including when one is inert.
      const together = lineTranslation(s, q, extra);
      if (together) pairs.push(together);
      for (const parent of result.get(id)?.sources ?? parentsOf(s, q))
        if (s.byId.get(parent)?.section === "objects") pending.add(parent);
    }
    for (const key of [m.id, ...pending]) {
      for (const v of options(key)) if (!used.has(keyOf(v))) candidates.push(v);
    }
    const append = (drive: Drive) => {
      if (m.drives.some((d) => d.name === drive.name)) return;
      const option = {...drive, support: true};
      m.drives.push({...option, caption: driveCaption(option)});
    };
    for (const pair of pairs) append(pair);
    for (const drive of groupInputs(candidates)) append(drive);
    m.fixed = !m.local && !m.drives.length;
  }
  // Optional author hint for a projected construction. Select an existing
  // input only AFTER traversal so dependent points retain all their drives.
  // A stale comment can neither unlock a fixed point nor create a variable.
  for (const line of s.lines) {
    const hint = line.match(/^\s*#\s*drag\s+([\w\s]+):\s*(\w+(?:\s*,\s*\w+)*)(?:\s+along\s+([\w\s]+))?\s*$/);
    if (!hint) continue;
    const tracks = hint[3]
      ?.trim()
      .split(/\s+/)
      .filter((k) => s.byId.has(k));
    for (const id of hint[1].trim().split(/\s+/)) {
      const m = result.get(id);
      if (!m) continue;
      // Some points have their own spacing grip as well as an editable
      // parent. Authors may put the parent first, retaining the local grip
      // as an explicit choice (for example, a tangent construction).
      // A group describes a single gesture. Do not silently use just
      // half of it if a dimension has been deleted or is unavailable.
      const names = hint[2].split(/\s*,\s*/);
      const parts = names
        .map((name) => m.drives.find((d) => (!m.local || d.support) && d.name === "변수 " + name))
        .filter((d): d is Drive => !!d);
      if (parts.length !== names.length || new Set(names).size !== names.length) continue;
      const inputs = parts.flatMap((d) => d.inputs);
      const index = m.drives.findIndex(
        (d) => d.inputs.length === inputs.length && d.inputs.every((v) => inputs.includes(v)),
      );
      const drive: Drive =
        index >= 0
          ? m.drives.splice(index, 1)[0]
          : {name: names.join(" · "), inputs, ...(parts.some((d) => d.support) && {support: true})};
      drive.caption = driveCaption(drive);
      if (tracks?.length) drive.tracks = tracks;
      m.primary = true;
      m.drives.unshift(drive);
    }
  }
  return applyHolds(s, applyDragSettings(s, result));
}

export function snapSliders(inputs: Input[], values: number[]) {
  if (!inputs.some((q) => q.step)) return values;
  return values.map((v, i) => {
    const {lo, hi, step, value} = inputs[i];
    if (!step || lo == null || hi == null || v === value) return v;
    const next = sliderValue(v, {lo, hi, step});
    // Never jump back across a manually entered off-grid value.
    return Math.abs(v - value) < Math.abs(v - next) ? value : next;
  });
}

/** Patch all changes to one row in a single pass, retaining comments,
 * constraints, field expressions and annotation identities. */
export function inputWriter(s: Source, inputs: Input[]) {
  const symbols = inputsOf(s);
  return (values: number[]) => {
    const lines = s.lines.slice();
    const touched = new Map<string, {fields: Record<string, number>; p: string[]}>();
    const row = (id: string) => {
      let change = touched.get(id);
      if (!change) {
        change = {fields: {}, p: s.byId.get(id)!.positional.slice()};
        touched.set(id, change);
      }
      return change;
    };
    for (const [i, {owner, field, value, peer}] of inputs.entries()) {
      if (values[i] === value) continue;
      if (owner === "@") {
        const decl = symbols.get(field)!;
        lines[decl.index] = decl.head + values[i] + decl.end;
        continue;
      }
      const q = s.byId.get(owner)!;
      const patch = row(owner);
      if (inputs[i].relation) {
        const p = place(inputs[i].relation!.track, values[i]);
        patch.p = [p.x, p.y].map((n) => String(Math.abs(n) < 1e-12 ? 0 : Number(n.toPrecision(14))));
      } else if (q.kind === "FreePoint") {
        const j = field === "x" ? 0 : 1;
        patch.p[j] = String(values[i]);
        if (peer) {
          const p = row(peer).p;
          p[j] = String(+(+p[j] + (values[i] - value)).toPrecision(14));
        }
      } else patch.fields[field] = normalized(inputs[i], values[i]);
    }
    for (const [id, change] of touched) {
      const q = s.byId.get(id)!;
      lines[q.index] = formatRow(q, change.fields, change.p);
    }
    return lines.join("\n");
  };
}
