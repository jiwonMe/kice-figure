import { t as tr } from "../i18n/index.js";
import type {Vessel, VesselDivider, VesselSystemMark} from "./vessel-types.js";
import {axisLength, chambers, dividerThickness, vesselHeight} from "./vessel-geometry.js";
import type {Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import {nextId, removeVessel, scienceSheet} from "../science-edit.js";

export function beakerSheet(m: VesselSystemMark, base: Path): Sheet | undefined {
  const rows = m.vessels.flatMap((v, i) => {
    const d = v.dividers?.[0];
    if (v.open !== "top" || v.dividers?.length !== 1 || d?.kind !== "surface") return [];
    return [{index: i, id: v.id, height: Number((100 * (1 - d.at)).toFixed(4)), text: v.chambers[1].text}];
  });
  if (!rows.length) return;
  const sheet = scienceSheet(rows, base, [
    {key: "id", name: "비커", locked: true},
    {key: "height", name: "채운 높이 (%)", numeric: true},
    {key: "text", name: "용액 표기"},
  ]);
  return {
    ...sheet,
    write(at, matrix) {
      const next = structuredClone(m.vessels);
      const values = sheet.write(at, matrix)[0][1] as typeof rows;
      for (const [j, row] of values.entries()) {
        const v = next[row.index];
        if (row.height !== rows[j].height) v.dividers![0].at = 1 - row.height / 100;
        v.chambers[1].text = row.text;
        try {
          chambers(v);
        } catch {
          throw Error(tr('{0}의 액면이 용기 안에 오도록 높이를 입력하세요.', row.id));
        }
      }
      return [[[...base, "vessels"], next]];
    },
  };
}

export function addVessel(mark: VesselSystemMark, source: Vessel, shape: Vessel["shape"] | "copy") {
  const id = nextId(mark.vessels, "V");
  const x = source.x + source.width + 3 * (mark.fontSize ?? 28);
  const y = source.y;
  const v: Vessel =
    shape === "copy"
      ? {...structuredClone(source), id, x}
      : {id, x, y, shape, width: source.width, chambers: [{text: ""}]};
  if (shape === "box") v.height = vesselHeight(source);
  return {...mark, vessels: [...mark.vessels, v]};
}

export function withShape(v: Vessel, shape: Vessel["shape"]): Vessel {
  if (shape === "box") return {...v, shape, height: vesselHeight(v)};
  if (v.dividers?.length) throw Error(tr('칸을 모두 합치면 둥근 용기로 바꿀 수 있습니다.'));
  const {height, open, radius, lip, axis, ...rest} = v;
  return {...rest, shape};
}

export function withAxis(v: Vessel, axis: "x" | "y"): Vessel {
  if ((v.axis ?? "y") === axis) return v;
  const next = structuredClone(v);
  next.axis = axis;
  next.width = vesselHeight(v);
  next.height = v.width;
  if (v.open) next.open = axis === "x" ? "left" : "top";
  if (axis === "x") delete next.lip;
  if (axis === "x") for (const d of next.dividers ?? []) delete d.load;
  return next;
}

// References to untouched dividers survive insert, merge, and deletion.
function remapTargets(mark: VesselSystemMark, id: string, index: number, delta: 1 | -1) {
  if (!mark.callouts) return;
  for (const c of mark.callouts) {
    c.targets = c.targets.filter((t) => {
      if (t.vessel !== id || t.divider === undefined || t.divider < index) return true;
      if (delta < 0 && t.divider === index) return false;
      t.divider += delta;
      return true;
    });
  }
  mark.callouts = mark.callouts.filter((c) => c.targets.length);
}

export function splitChamber(
  mark: VesselSystemMark,
  i: number,
  j: number,
  kind: VesselDivider["kind"],
): VesselSystemMark {
  const next = structuredClone(mark);
  const v = next.vessels[i];
  if (v.shape !== "box" || !v.chambers[j]) throw Error(tr('분할할 칸을 선택하세요.'));
  const ds = (v.dividers ??= []);
  const extent = axisLength(v);
  const start = j === 0 ? 0 : ds[j - 1].at + dividerThickness(v, ds[j - 1]) / (2 * extent);
  const end = j === ds.length ? 1 : ds[j].at - dividerThickness(v, ds[j]) / (2 * extent);
  const divider: VesselDivider = {kind, at: (start + end) / 2};
  if (dividerThickness(v, divider) >= (end - start) * extent) divider.thickness = ((end - start) * extent) / 3;
  ds.splice(j, 0, divider);
  // A liquid stays at the bottom after inserting the free surface above it.
  const emptyFirst = kind === "surface" || !!v.chambers[j].solid;
  v.chambers.splice(j + Number(!emptyFirst), 0, {text: ""});
  if (kind === "surface") v.chambers[j + 1].fill ??= "#e6e6e6";
  remapTargets(next, v.id, j, 1);
  return next;
}

export function mergeChambers(mark: VesselSystemMark, i: number, j: number) {
  const next = structuredClone(mark),
    v = next.vessels[i];
  if (!v.dividers?.[j]) return mark;
  const [a, b] = v.chambers.splice(j, 2);
  const text = [a.text, b.text].filter(Boolean).join("\n");
  v.chambers.splice(j, 0, {...a, ...b, text});
  v.dividers.splice(j, 1);
  remapTargets(next, v.id, j, -1);
  return next;
}

export type VesselSelection =
  | {kind: "vessel"; i: number}
  | {kind: "divider"; i: number; j: number}
  | {kind: "link" | "callout"; i: number};

export function vesselPart(mark: VesselSystemMark, key: string): VesselSelection | undefined {
  for (const [i, v] of mark.vessels.entries()) {
    if (key === "v:" + v.id) return {kind: "vessel", i};
    const j = v.dividers?.findIndex((_, k) => key === "d:" + k + ":" + v.id) ?? -1;
    if (j >= 0) return {kind: "divider", i, j};
  }
  for (const kind of ["link", "callout"] as const) {
    const i = mark[kind === "link" ? "links" : "callouts"]?.findIndex((_, k) => key === kind + ":" + k) ?? -1;
    if (i >= 0) return {kind, i};
  }
}

export function removeVesselPart(mark: VesselSystemMark, key: string) {
  const part = vesselPart(mark, key);
  if (!part) return mark;
  switch (part.kind) {
    case "vessel":
      return removeVessel(mark, mark.vessels[part.i].id);
    case "divider":
      return mergeChambers(mark, part.i, part.j);
    case "link":
      return {...mark, links: mark.links!.filter((_, i) => i !== part.i)};
    case "callout":
      return {...mark, callouts: mark.callouts!.filter((_, i) => i !== part.i)};
  }
}
