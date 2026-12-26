import {t} from "../i18n/index.js";
import type {FigureSpec} from "../types.js";
import type {ExamDialogueMark} from "../diagrams/exam-dialogue-types.js";
import {dialogueLayout} from "../diagrams/exam-dialogue-layout.js";
import {editLayers, hiddenLayer, sameParent, layersIn} from "./layer-selection.js";
import {parentOrigin} from "./layer-resize.js";
import {unionBounds, type LayerBounds} from "./layer-geometry.js";
import {node, parent} from "./figure-path.js";

/** The frame reserves the selected artwork's measured bounds, including
 * outboard labels. Nudge only the wrapper if the combined plate would clip. */
export function dialogueAround(doc: FigureSpec, ids: string[], hidden: Set<string>, bounds: LayerBounds) {
  if (
    !sameParent(ids) ||
    ids.some(
      (id) =>
        hiddenLayer(id, hidden) || !bounds.has(id) || node(doc, id)?.locked || node(doc, id)?.type === "examDialogue",
    )
  )
    return;
  const origin = parentOrigin(doc, ids[0]);
  if (!origin) return;
  const box = unionBounds(ids.map((id) => bounds.get(id)!));
  const page = doc.page,
    scale = page ? Math.min(page.width / 660, page.height / 353) : 1;
  const margin = 6 * scale;
  const roomX = (page?.width ?? Infinity) - box.w - 2 * margin,
    roomY = (page?.height ?? Infinity) - box.h - 2 * margin;
  const fs = Math.min(17 * scale, roomX / 14, roomY / 1.55);
  if (fs < 10 * scale || box.w <= 0 || box.h <= 0) return;
  return () => {
    const px = fs * 0.8,
      py = fs * 0.75;
    const width = box.w + Math.min(20 * fs, roomX);
    const side = page && box.x + box.w / 2 < page.width / 2 - 1 ? "left" : "right";
    const start = side === "left" ? box.x - px : box.x + box.w + px - width;
    const top = box.y - py;
    const backdrop: ExamDialogueMark = {
      type: "examDialogue",
      name: t("자료 대화문"),
      x: start - origin.x,
      y: top - origin.y,
      width,
      paddingX: px,
      paddingY: py,
      fontSize: fs,
      strokeWidth: scale,
      slot: {side, width: box.w, height: box.h, gap: fs * 0.78},
      turns: [
        {speaker: "갑", text: "자료에서 [[(가)]]에 해당하는 곳을 찾아보자."},
        {speaker: "을", text: "나는 __두 지역의 차이__를 비교해 봤어."},
      ],
    };
    const result = editLayers(doc, ids, hidden, "group", 0, backdrop);
    if (!result || !page) return result;
    const layout = dialogueLayout(backdrop);
    const offset = (pos: number, length: number, max: number) =>
      Math.max(margin, Math.min(pos, max - margin - length)) - pos;
    const group = node(result.doc, parent(result.ids[0]));
    const at = group.encode.update;
    at.x.value = offset(start, layout.width, page.width);
    at.y.value = offset(top, layout.height, page.height);
    return result;
  };
}

/** Re-measure siblings on demand. Never move or resize a user's artwork. */
export function refitDialogue(doc: FigureSpec, id: string, hidden: Set<string>, bounds: LayerBounds) {
  if (!id || hiddenLayer(id, hidden)) return;
  const selected = node(doc, id);
  if (selected?.type !== "group" && selected?.type !== "examDialogue") return;
  const scope = selected.type === "group" ? id : parent(id);
  if (!scope) return;
  const siblings = layersIn(doc, scope, hidden);
  const frames = siblings.filter((key) => node(doc, key)?.type === "examDialogue");
  if (frames.length !== 1 || siblings.length < 2) return;
  const frame = frames[0];
  const origin = parentOrigin(doc, frame);
  const m = node(doc, frame) as ExamDialogueMark;
  if (!origin || node(doc, frame)?.locked) return;
  const art = siblings.filter((key) => key !== frame);
  if (art.some((key) => !bounds.has(key))) return;
  return () => {
    const box = unionBounds(art.map((key) => bounds.get(key)!));
    if (box.w <= 0 || box.h <= 0) return;
    const {px, py, width} = dialogueLayout(m);
    const side = m.slot?.side ?? (box.x + box.w / 2 < origin.x + m.x + width / 2 ? "left" : "right");
    const next = {...m, slot: {...m.slot, side, width: box.w, height: box.h}};
    const layout = dialogueLayout(next);
    next.x = box.x - origin.x - (side === "left" ? px : layout.width - px - box.w);
    next.y = box.y - origin.y - py;
    return {id: frame, mark: next};
  };
}
