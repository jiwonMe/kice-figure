import { t } from "../i18n/index.js";
import {hasRelations, relations} from "./relations/spec.js";
import {formatRow, readSource, type Source} from "./source.js";
import {linkedPoints} from "./dependencies.js";
import {inputsOf, type Parameter} from "./parameters.js";
import {remapDragSetting} from "./motion/drag-settings.js";

type Axis = "x" | "y";
export type LinkAxis = Axis | "xy";
export type CoordinateLink = {
  axis: Axis;
  name: string;
  index: number;
  parameter: Parameter;
  offsets: Map<string, number>;
};
const marker = /^\s*#\s*link\s+([XY]):\s*([a-zA-Z_]\w*)\s*$/;
const axes = ["x", "y"] as const;
const column = (key: Axis) => (key === "x" ? 0 : 1);
const finite = (n?: string) => !!n?.trim() && Number.isFinite(Number(n));
const title = (keys: string[], axis: Axis) => {
  const names = keys.join("·");
  return (names.length <= 10 ? names : "점 " + keys.length + "개") + " " + (axis === "x" ? "가로" : "세로") + " 이동";
};

// The math file is completely portable. Points use an ordinary numeric
// @let and a signed offset. Only metadata we wrote is reversible here.
// Never collapse another author's expression or an @solve into a literal.
export function coordinateLinks(s: Source): CoordinateLink[] {
  const links: CoordinateLink[] = [];
  if (!s.lines.some((line) => marker.test(line))) return links;
  const params = inputsOf(s);
  for (const [index, line] of s.lines.entries()) {
    const m = line.match(marker);
    if (!m) continue;
    const axis = m[1].toLowerCase() as Axis,
      name = m[2];
    const parameter = params.get(name);
    if (!parameter || links.some((l) => l.name === name)) continue;
    const offsets = new Map<string, number>();
    const prefix = "${" + name;
    for (const q of s.rows) {
      if (q.kind !== "FreePoint") continue;
      const arg = q.positional[column(axis)];
      if (!arg?.startsWith(prefix) || !arg.endsWith("}")) continue;
      const base = arg.slice(prefix.length, -1);
      if (/^[+-]/.test(base) && finite(base)) offsets.set(q.id, Number(base));
    }
    links.push({axis, name, parameter, index, offsets});
  }
  return links;
}

export function linkableAxes(s: Source, ids: string[]) {
  if (ids.length < 2 || ids.length > 24 || new Set(ids).size !== ids.length) return [];
  if (hasRelations(s) && relations(s).some((r) => r.target && ids.includes(r.target))) return [];
  return axes.filter((key) =>
    ids.every((id) => {
      const q = s.byId.get(id);
      return q?.kind === "FreePoint" && q.positional.length === 2 && finite(q.positional[column(key)]);
    }),
  );
}

export function linkCoordinates(s: Source, ids: string[], axis: LinkAxis, align = false) {
  const eligible = linkableAxes(s, ids);
  if (!["x", "y", "xy"].includes(axis) || ![...axis].every((key) => eligible.includes(key as Axis)))
    throw Error(t('선택한 점마다 숫자로 지정한 좌표만 연결할 수 있습니다.'));
  if (align && axis === "xy") throw Error(t('정렬할 축을 하나만 고르세요.'));
  const rows = ids.map((id) => s.byId.get(id)!);
  const reserved = new Set(s.lines.join("\n").match(/[a-zA-Z_]\w*/g));
  const lines = s.lines.slice();
  const vars: string[] = [];
  const names = new Map<Axis, string>();
  for (const key of axes) {
    if (!axis.includes(key)) continue;
    const base = "shift" + key.toUpperCase();
    let name = base,
      i = 1;
    while (reserved.has(name)) name = base + ++i;
    names.set(key, name);
    vars.push(
      "# link " + key.toUpperCase() + ": " + name,
      "# " + name + ": " + title(ids, key),
      "@let: " + name + " = 0",
    );
  }
  if (align) {
    const other = axis === "x" ? 1 : 0;
    const values = rows.map((q) => q.positional[other]).map((v) => (finite(v) ? String(Number(v)) : v));
    if (new Set(values).size !== values.length)
      throw Error(t('정렬하면 두 점이 겹칩니다. 간격을 유지하거나 다른 축을 선택하세요.'));
  }
  for (const q of rows) {
    const p = q.positional.slice();
    for (const [key, name] of names) {
      const j = column(key);
      const value = Number((align ? rows[0] : q).positional[j]);
      p[j] = "${" + name + (value >= 0 ? "+" : "") + value + "}";
    }
    lines[q.index] = formatRow(q, {}, p);
  }
  const next = lines.map((line) =>
    remapDragSetting(line, (_, token) => {
      const [points, key] = token.split(".");
      const variable = names.get(key as Axis);
      if (!variable) return [token];
      const owners = points.split("+");
      if (!owners.some((id) => ids.includes(id))) return [token];
      return owners.map((id) => (ids.includes(id) ? "@" + variable : id + "." + key));
    }),
  );
  next.splice(s.rows[0].index, 0, ...vars);
  return next.join("\n");
}

function release(s: Source, link: CoordinateLink) {
  const {name, index, axis, offsets, parameter} = link;
  const lines = s.lines.slice();
  const j = column(axis);
  for (const [id, base] of offsets) {
    const row = s.byId.get(id)!;
    const p = row.positional.slice();
    const value = base + parameter.value;
    if (!Number.isFinite(value)) throw Error(t('{0}의 좌표를 확인하세요.', id));
    p[j] = String(value);
    lines[row.index] = formatRow(row, {}, p);
  }
  // Another expression or a label can subsequently use the same variable.
  // Preserve its current value and slider when releasing the points.
  const token = new RegExp("\\b" + name + "\\b");
  const external = lines.some((line, i) => i !== parameter.index && !/^\s*#/.test(line) && token.test(line));
  const removed = new Set([index]);
  if (!external) {
    removed.add(parameter.index);
    for (const [i, line] of lines.entries())
      if (line.match(/^\s*#\s*(?:slider\s+)?(\w+)\s*:/)?.[1] === name) removed.add(i);
  }
  return lines
    .filter((_, i) => !removed.has(i))
    .map((line) =>
      remapDragSetting(line, (id, key) => {
        if (key !== "@" + name) return [key];
        const fields = linkedPoints(s, [id])
          .filter((k) => offsets.has(k))
          .map((k) => k + "." + axis);
        return fields.length || !external ? fields : [key];
      }),
    )
    .join("\n");
}

export function releaseCoordinates(s: Source, name: string) {
  const link = coordinateLinks(s).find((l) => l.name === name);
  if (!link) throw Error(t('좌표 연결을 다시 선택하세요.'));
  return release(s, link);
}

export function pruneCoordinateLinks(dsl: string) {
  if (!dsl.includes("# link ")) return dsl;
  const s = readSource(dsl);
  for (const link of coordinateLinks(s)) {
    const ids = [...link.offsets.keys()];
    if (ids.length < 2) {
      dsl = releaseCoordinates(readSource(dsl), link.name);
    } else {
      const source = readSource(dsl);
      const p = inputsOf(source).get(link.name)!;
      const caption = source.lines[p.index - 1];
      if (
        caption?.startsWith("# " + link.name + ": ") &&
        caption.endsWith(link.axis === "x" ? " 가로 이동" : " 세로 이동")
      ) {
        source.lines[p.index - 1] = "# " + link.name + ": " + title(ids, link.axis);
        dsl = source.lines.join("\n");
      }
    }
  }
  return dsl;
}
