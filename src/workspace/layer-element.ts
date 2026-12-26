import { t } from "../i18n/index.js";
import type {FigureMark, FigureSpec} from "../types.js";
import {child, node} from "./figure-path.js";
import {markTranslation, type LayerBox} from "./layer-geometry.js";
import {canUngroup, layerClipboard, layersIn, pasteLayers, selectLayers, translatable} from "./layer-selection.js";

type Point = {x: number; y: number};
export type ElementSpec = FigureSpec & {page: {width: number; height: number}};

/** Keep selected branches together in their original paint order. Preserve
 * translated parents if the selection crosses several group coordinate systems. */
export function elementDraft(doc: FigureSpec, ids: string[], hidden: Set<string>): ElementSpec {
  const selected = new Set(selectLayers(doc, ids));
  const branches = (marks: FigureMark[], scope = "", inside = false): FigureMark[] => {
    const result: FigureMark[] = [];
    for (const [i, mark] of marks.entries()) {
      const id = child(scope, i);
      if (hidden.has(id)) continue;
      const keep = inside || selected.has(id);
      if (mark.type === "group") {
        const children = branches(mark.marks ?? [], id, keep);
        if (keep || children.length) {
          const group = {...mark, marks: children};
          // Saving only part of a group must never bring hidden siblings back later.
          if (group.parameters && (!keep || [...hidden].some((k) => k.startsWith(id + ".")))) delete group.parameters;
          result.push(group);
        }
      } else if (keep) result.push(mark);
    }
    return result;
  };
  // A single deep selection should retain its own science handles.
  const visible = (id: string) => ![...hidden].some((k) => id === k || id.startsWith(k + "."));
  const key = selected.size === 1 ? [...selected][0] : "";
  const marks =
    key && visible(key) && node(doc, key).type !== "group" ? [node(doc, key) as FigureMark] : branches(doc.marks ?? []);
  if (!marks.length) throw Error(t('저장할 레이어가 보이도록 표시해 주세요.'));
  const item: FigureMark =
    marks.length === 1 && markTranslation(marks[0], [], true)
      ? marks[0]
      : {type: "group", encode: {update: {x: {value: 0}, y: {value: 0}}}, marks};
  return {
    figureVersion: 1,
    ...(doc.typography && {typography: doc.typography}),
    page: doc.page ?? {width: 660, height: 353},
    marks: [structuredClone(item)],
  };
}

/** Normalize the origin once. The same figure can be placed on a board,
 * shown as an SVG preview, or downloaded and opened as an ordinary file. */
export function cropElement(draft: ElementSpec, bounds: LayerBox, padding = 6): ElementSpec {
  const page = {width: Math.ceil(bounds.w + padding * 2), height: Math.ceil(bounds.h + padding * 2)};
  const delta = {x: (page.width - bounds.w) / 2 - bounds.x, y: (page.height - bounds.h) / 2 - bounds.y};
  // For ordinary authored groups put the origin at the artwork's top left.
  // This keeps X and Y useful when placing a group taken from a large page.
  const group = draft.marks?.[0];
  if (group?.type === "group" && !group.parameters && group.marks && canUngroup(group) && translatable(group.marks)) {
    const scope = {...draft, marks: group.marks};
    const clip = layerClipboard(scope, layersIn(scope));
    const origin = node(draft, "0").encode?.update;
    const dx = (origin?.x?.value ?? 0) - bounds.x;
    const dy = (origin?.y?.value ?? 0) - bounds.y;
    const {doc: inner} = pasteLayers({...draft, marks: []}, clip, "", {x: dx, y: dy});
    const update = {x: {value: (page.width - bounds.w) / 2}, y: {value: (page.height - bounds.h) / 2}};
    return {...draft, page, marks: [{...group, encode: {update}, marks: inner.marks}]};
  }
  const result = pasteLayers({...draft, marks: [], page}, layerClipboard(draft, ["0"]), "", delta);
  return {...draft, marks: result.doc.marks, page};
}
export function placeElement(target: FigureSpec, source: ElementSpec, center: Point) {
  const clip = layerClipboard(source, ["0"]);
  return pasteLayers(target, clip, "", {x: center.x - source.page.width / 2, y: center.y - source.page.height / 2});
}
