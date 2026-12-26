import { t } from "../i18n/index.js";
import {decodeAnswer} from "../assistant/decode.js";
import {onPage} from "./bitmap-geometry.js";
import {insertNote, type Size} from "./bitmap-edit.js";
import {plateTools, type BitmapPlateMark as Plate, type PlateNote, type PlateTool} from "./bitmap-types.js";
import {maxProposals, type NoteRequest} from "./note-protocol.js";
import {fitCallouts} from "./callout-layout.js";
import type {Pixels} from "./pixels.js";

export function noteRequest(m: Plate, image: string, task: string): NoteRequest {
  const limit = Math.min(maxProposals, 512 - m.notes.length);
  if (limit < 1) throw Error(t('이 삽화에 주석을 더 넣으려면 불필요한 주석을 먼저 삭제하세요.'));
  const existing = m.notes
    .flatMap((n) => (!n.hidden && "text" in n && n.text ? [n.text.slice(0, 80)] : []))
    .slice(0, 40);
  return {stage: "image-notes", image, task: task.trim(), existing, limit};
}
type Row = Record<string, unknown>;
const record = (v: unknown): Row => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {});
function coordinate(n: unknown) {
  if (typeof n === "string" && /^(?:\d+\.?\d*|\.\d+)$/.test(n)) n = Number(n);
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1000 ? n : NaN;
}
function read(m: Plate, o: Row): PlateNote | undefined {
  const kind = o.kind as PlateTool;
  if (!plateTools.includes(kind)) return;
  const single = kind === "point" || kind === "label";
  const words = kind === "label" || kind === "leader" || kind === "dimension";
  const text = words && typeof o.text === "string" ? o.text.trim().replace(/\r\n?/g, "\n") : "";
  if (
    (words && kind !== "dimension" && !text) ||
    text.length > 80 ||
    text.split("\n").length > 3 ||
    /[\u0000-\u0009\u000b-\u001f]|(?:https?:|data:|javascript:)|<\w+\b[^>]*>/i.test(text)
  )
    return;
  const a = record(o.a),
    b = record(o.b);
  const x = coordinate(o.x ?? a.x),
    y = coordinate(o.y ?? a.y);
  const x2 = single ? x : coordinate(o.x2 ?? b.x),
    y2 = single ? y : coordinate(o.y2 ?? b.y);
  const coords = [x, y, x2, y2];
  if (!coords.every(Number.isFinite)) return;
  // Some text-only response modes supply native fractions. Accept them only
  // when the entire row is consistent, never mix coordinate units per axis.
  const scale = coords.every((c) => c <= 1) && coords.some((c) => c > 0 && c < 1) ? 1 : 1000;
  const start = onPage(m, {x: x / scale, y: y / scale}),
    end = onPage(m, {x: x2 / scale, y: y2 / scale});
  if (!single && kind !== "leader" && Math.hypot(start.x - end.x, start.y - end.y) < 0.1) return;
  if ((kind === "box" || kind === "ellipse") && (Math.abs(start.x - end.x) < 0.1 || Math.abs(start.y - end.y) < 0.1))
    return;
  return insertNote(m, kind, start, end, text);
}
export function noteSuggestions(m: Plate, page: Size, response: string, pixels?: Pixels, snap = true) {
  const result = decodeAnswer(response);
  const list = Array.isArray(result) ? result : record(result).notes;
  if (!Array.isArray(list)) throw Error(t('주석 목록을 읽지 못했습니다. 기존 그림은 유지했습니다.'));
  const seen = new Set(m.notes.filter((n) => !n.hidden).map((n) => JSON.stringify(n)));
  const notes: PlateNote[] = [];
  const count = Math.max(0, Math.min(maxProposals, 512 - m.notes.length));
  for (const value of list.slice(0, maxProposals)) {
    if (notes.length >= count) break;
    const note = read(m, record(value));
    if (!note) continue;
    const key = JSON.stringify(note);
    if (seen.has(key)) continue;
    seen.add(key);
    notes.push(note);
  }
  return {notes: fitCallouts(m, page, notes, pixels, snap), skipped: list.length - notes.length};
}
