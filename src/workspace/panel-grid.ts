import { t } from "../i18n/index.js";
import type {FigureMark, FigureSpec} from "../types.js";
import {child, node, parent} from "./figure-path.js";
import {printPage} from "./artboard.js";
import {layerResize, placeInFrame} from "./layer-resize.js";
import {copySiblings, hiddenLayer, sameParent} from "./layer-selection.js";
import type {LayerBounds, LayerBox} from "./layer-geometry.js";

export const maxPanels = 12;
export const panelLabels = {none: "표기 없음", numbers: "① ② ③", hangul: "(가) (나) (다)", letters: "A B C"};
export type PanelSettings = {
  count: number;
  columns: number;
  gap: number;
  margin: number;
  label: keyof typeof panelLabels;
  numberSize: number;
  area: "page" | "selection";
  fit: "same" | "each" | "shrink";
  centerEnd: boolean;
};
export type GridPanel = {doc: FigureSpec; ids: string[]; hidden: Set<string>; cells: LayerBox[]};
export type GridSource = NonNullable<ReturnType<typeof panelSource>>;

export function panelSource(doc: FigureSpec, ids: string[], hidden: Set<string>, bounds: LayerBounds) {
  if (!printPage(doc) || !doc.page || !sameParent(ids) || ids.length > maxPanels || new Set(ids).size !== ids.length)
    return;
  if (ids.some((id) => hiddenLayer(id, hidden))) return;
  const plan = layerResize(doc, ids, bounds);
  if (!plan) return;
  const scope = parent(ids[0]);
  const sources = plan.items.map((item) => ({...item, box: bounds.get(item.id)!}));
  if (sources.some(({box}) => !(box.w > 0 && box.h > 0))) return;
  const {width: w, height: h} = doc.page;
  const board = {x: 0, y: 0, w, h};
  const repeat = ids.length === 1;
  const count = repeat ? 2 : ids.length;
  const side = Math.min(plan.frame.w, plan.frame.h);
  const local = (scope || ids.length < (doc.marks?.length ?? 0)) && side >= 32;
  const base = Math.min(w, h, local ? side : Infinity);
  const px = (n: number) => Math.max(1, Math.round((n * base) / 353));
  const initial: PanelSettings = {
    count,
    columns: count < 4 ? count : Math.ceil(Math.sqrt(count)),
    label: "none",
    margin: px(15),
    gap: px(12),
    numberSize: px(18),
    fit: repeat ? "shrink" : "same",
    centerEnd: false,
    area: local ? "selection" : "page",
  };
  return {doc, sources, scope, hidden, board, selection: plan.frame, initial, repeat};
}
function panelName(style: PanelSettings["label"], i: number) {
  switch (style) {
    case "hangul":
      return "(" + "가나다라마바사아자차카타"[i] + ")";
    case "letters":
      return String.fromCharCode(65 + i);
    case "numbers":
      return String.fromCharCode(0x2460 + i);
    case "none":
      return "";
  }
}
function textLayer(text: string, x: number, y: number, size: number): FigureMark {
  return {
    type: "text",
    encode: {
      update: {
        x: {value: x},
        y: {value: y},
        text: {value: text},
        fontSize: {value: size},
        align: {value: "center"},
        baseline: {value: "middle"},
        fill: {value: "#000"},
      },
    },
  };
}

/** Build from the unchanged source frames on every preview. Existing layers
 * keep their sibling indices. New copies and their captions are independent. */
export function panelGrid(input: GridSource, s: PanelSettings): GridPanel {
  const {scope, repeat, sources} = input;
  const {count, columns, gap, margin, numberSize, label} = s;
  if (
    !Number.isInteger(count) ||
    count < 2 ||
    count > maxPanels ||
    (!repeat && count !== sources.length) ||
    !Number.isInteger(columns) ||
    columns < 1 ||
    columns > count ||
    ![gap, margin, numberSize].every(Number.isFinite) ||
    gap < 0 ||
    margin < 0 ||
    numberSize <= 0
  )
    throw new RangeError(t('배치 수와 간격을 확인해 주세요.'));
  const rows = Math.ceil(count / columns);
  const frame = s.area === "selection" ? input.selection : input.board;
  const side = label === "numbers" ? numberSize * 1.34 : 0;
  const under = label === "hangul" || label === "letters" ? numberSize * 1.64 : 0;
  const w = (frame.w - 2 * margin - (columns - 1) * gap) / columns;
  const h = (frame.h - 2 * margin - (rows - 1) * gap) / rows;
  const a = w - side,
    b = h - under;
  if (Math.min(a, b) < 4 || (side && h < numberSize) || (under && w < numberSize * 2.1))
    throw new RangeError(t('칸이 너무 작아요. 간격이나 여백, 글자 크기를 줄여 주세요.'));
  const sizes = sources.map(({box}) => Math.min(a / box.w, b / box.h));
  const common = Math.min(s.fit === "shrink" ? 1 : Infinity, ...sizes);
  const doc = structuredClone(input.doc);
  const siblings = node(doc, scope).marks as FigureMark[];
  const ids: string[] = [];
  const cells: LayerBox[] = [];
  const hidden = new Set(input.hidden);
  const used = new Set(siblings.map((m) => m.name));
  for (let i = 0; i < count; i++) {
    const j = repeat ? 0 : i;
    const {id, box, origin} = sources[j];
    const k = s.fit === "each" ? sizes[j] : common;
    const col = i % columns,
      row = Math.floor(i / columns);
    const offset = s.centerEnd && row === rows - 1 ? ((columns * rows - count) * (w + gap)) / 2 : 0;
    const x = frame.x + margin + col * (w + gap) + offset,
      y = frame.y + margin + row * (h + gap);
    const to: LayerBox = {x: x + side + (a - box.w * k) / 2, y: y + (b - box.h * k) / 2, w: box.w * k, h: box.h * k};
    const mark = placeInFrame(node(input.doc, id), box, to, origin);
    const added = repeat && i > 0;
    const index = added ? siblings.length : Number(id.split(".").at(-1));
    const dest = child(scope, index);
    const caption = panelName(label, i);
    if (caption) {
      const badge = textLayer(
        caption,
        (side ? x + numberSize * 0.53 : x + w / 2) - origin.x,
        (side ? to.y + numberSize * 0.55 : y + h - under * 0.4) - origin.y,
        numberSize,
      );
      let name = caption,
        n = 1;
      while (used.has(name)) name = caption + " " + ++n;
      used.add(name);
      siblings[index] = {type: "group", name, marks: [mark as FigureMark, badge]};
    } else if (added) siblings[index] = copySiblings([mark], siblings, 0)[0] as FigureMark;
    else siblings[index] = mark as FigureMark;
    for (const old of input.hidden)
      if (old.startsWith(id + ".")) {
        if (!added) hidden.delete(old);
        hidden.add(dest + (caption ? ".0" : "") + old.slice(id.length));
      }
    ids.push(dest);
    cells.push({x, y, w, h});
  }
  return {doc, ids, hidden, cells};
}
