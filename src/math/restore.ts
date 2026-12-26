import { t } from "../i18n/index.js";
import {axesInfo, endpoints} from "./axes.js";
import {automaticLength, rowLabel, setAxes} from "./edit.js";
import {inputsOf, setInputs, type Parameter} from "./parameters.js";
import {relations} from "./relations/spec.js";
import {
  formatRow,
  isFree,
  pathKinds,
  pointKinds,
  setDirective,
  type Declaration,
  type Fields,
  type Source,
} from "./source.js";

export function originalInputs(current: Map<string, Parameter>, initial: Map<string, Parameter>) {
  const edited = new Map<string, number>();
  for (const [name, item] of current) {
    const before = initial.get(name)?.value;
    if (before == null || before === item.value) continue;
    if (item.slider && (before < item.slider.lo || before > item.slider.hi)) continue;
    edited.set(name, before);
  }
  return edited;
}

const groups = {
  coordinates: t("위치"),
  stroke: t("선 굵기와 점선"),
  labels: t("점과 라벨 서식"),
  fill: t("채우기와 빗금"),
};
type Group = keyof typeof groups;
export type RestoreOption = {
  name: string;
  detail: string;
  selection: boolean;
  apply: () => string;
};

// A single undo step can restore a different value for every selected object.
// Compare by declaration ID and kind, never by line number across versions.
function selectionOptions(s: Source, original: Source, ids: string[]) {
  const edits = new Map<Group, Map<number, string | null>>();
  const targets = (source: Source) => {
    if (!ids.some((id) => source.byId.get(id)?.kind === "FreePoint")) return new Set<string>();
    try {
      return new Set(relations(source).map((rule) => rule.target));
    } catch {
      // Old source can be an invalid file the author has just repaired.
      // Keep the repaired coordinates when the prior constraints are unknown.
      return new Set(ids);
    }
  };
  const bound = targets(s);
  const previous = targets(original);
  function collect(
    group: Group,
    row: Declaration | undefined,
    old: Declaration | undefined,
    names: string[],
    args?: string[],
  ) {
    if (!row) return;
    const patch: Fields = {};
    for (const key of names) {
      const a = row.fields[key],
        b = old?.fields[key];
      // A symbolic binding is part of the construction rather than its appearance.
      if (a === b || a?.includes("${") || b?.includes("${")) continue;
      patch[key] = b;
    }
    if (!Object.keys(patch).length && !args) return;
    const lines = edits.get(group) ?? new Map<number, string | null>();
    const fields = {...row.fields, ...patch};
    const redundant =
      row.kind === "Annotation" &&
      !old &&
      !row.comment &&
      Object.entries(fields).every(([key, v]) => v == null || (key === "visible" && v === "true"));
    lines.set(row.index, redundant ? null : formatRow(row, patch, args));
    edits.set(group, lines);
  }
  for (const id of ids) {
    const row = s.byId.get(id),
      before = original.byId.get(id);
    if (!row || !before || row.kind !== before.kind) continue;
    const note = s.notes.get(id),
      oldNote = original.notes.get(id);
    if (
      isFree(row) &&
      isFree(before) &&
      !bound.has(id) &&
      !previous.has(id) &&
      row.positional.some((v, i) => +v !== +before.positional[i])
    )
      collect("coordinates", row, before, [], before.positional);
    if (row.kind === "Text") {
      collect("coordinates", row, before, ["x", "y"]);
      collect("labels", row, before, ["fontSize"]);
    }
    if (row.kind === "AngleAnnotation") collect("labels", row, before, ["labelSize"]);
    if (pointKinds.has(row.kind))
      collect("labels", note, oldNote, ["pointSize", "labelPosition", "labelDistance", "labelSize"]);
    if (pathKinds.has(row.kind)) collect("stroke", note, oldNote, ["lineWidth", "lineDash"]);
    if (row.kind === "Segment" || row.kind === "Vector") {
      const keys = ["labelSize"];
      // Removing any of these placement keys would also hide a new caption.
      if (
        (rowLabel(s, row) || automaticLength(s, row)) &&
        (rowLabel(original, before) || automaticLength(original, before))
      )
        keys.push("labelAnchor", "labelOffset", "labelSide");
      collect("labels", note, oldNote, keys);
    }
    if (row.kind === "FillRegion")
      collect("fill", row, before, ["pattern", "fillOpacity", "patternAngle", "patternSpacing"]);
  }
  const options: RestoreOption[] = [];
  for (const key of Object.keys(groups) as Group[]) {
    const lines = edits.get(key);
    if (!lines) continue;
    options.push({
      name: groups[key],
      detail: t("{0}개 요소", lines.size),
      selection: true,
      apply: () =>
        s.lines
          .map((line, i) => (lines.has(i) ? lines.get(i) : line))
          .filter((line) => line !== null)
          .join("\n"),
    });
  }
  return options;
}

/** Read the baseline saved when opening this drawing or loading an example.
 * Do not reset unrelated edits, recreate removed rows or delete added ones. */
export function restoreOptions(s: Source, original: Source, ids: string[]): RestoreOption[] {
  const options: RestoreOption[] = ids.length ? selectionOptions(s, original, ids) : [];
  const dsl = () => s.lines.join("\n");
  const variables = originalInputs(inputsOf(s), inputsOf(original));
  if (variables.size)
    options.push({
      name: t("문제의 변수"),
      detail: t("{0}개 값", variables.size),
      selection: false,
      apply: () => setInputs(dsl(), Object.fromEntries(variables)),
    });
  const axes = axesInfo(s, [])?.bounds,
    old = axesInfo(original, [])?.bounds;
  if (axes && old && endpoints.some((k) => axes[k] !== old[k]))
    options.push({name: t("좌표축 범위"), detail: t("x축 · y축"), selection: false, apply: () => setAxes(dsl(), true, old)});
  const changes = (key: string) => {
    const a = s.meta.get(key)?.value;
    const b = original.meta.get(key)?.value;
    return a !== b && !a?.includes("${") && !b?.includes("${");
  };
  if (changes("frame"))
    options.push({
      name: t("작도 영역"),
      detail: t(original.frame ? "위치와 크기" : "자동 맞춤"),
      selection: false,
      apply: () => setDirective(dsl(), "frame", original.meta.get("frame")?.value),
    });
  const print = ["printWidthMm", "mathRenderer"].filter(changes);
  if (print.length)
    options.push({
      name: t("인쇄와 수식"),
      detail: print.map((key) => (key === "printWidthMm" ? original.mm + " mm" : t("수식 조판"))).join(" · "),
      selection: false,
      apply: () => print.reduce((out, key) => setDirective(out, key, original.meta.get(key)?.value), dsl()),
    });
  return options;
}
