import { t as tr } from "../i18n/index.js";
import {nextId} from "../science-edit.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import type {SedimentBed, SedimentBlockMark as Block, SedimentKind} from "./sediment-block-types.js";
import {structures} from "./sediment-block-types.js";
import {fix, limit, structureTitles, bedStyle} from "./sediment-block-geometry.js";

export function makeSedimentBlock(cx: number, cy: number, k = 1, kind?: SedimentKind): Block {
  const list: SedimentKind[] = kind ? [kind, kind] : ["ripples", "cross", "graded"];
  const width = 218 * k,
    depth = k * 49,
    rise = 44 * k,
    h = (k * 152) / list.length;
  return {
    type: "sedimentBlock",
    x: cx - (width + depth) / 2,
    y: cy + (rise - h * list.length) / 2,
    width,
    depth,
    rise,
    strokeWidth: 1.18 * k,
    fontSize: 20 * k,
    beds: list.map((kind, i) => ({kind, height: h, id: "B" + (i + 1), seed: 41 + i * 113})),
  };
}
export function sedimentBlockPart(m: Block, key: string) {
  if (key === "block" || (key === "caption" && m.caption)) return {kind: key, i: 0} as const;
  const p = key.indexOf(":"),
    id = key.slice(p + 1),
    kind = key.slice(0, p);
  const i = m.beds.findIndex((b) => b.id === id);
  if (i >= 0 && (kind === "bed" || kind === "seam" || (kind === "pattern" && m.beds[i].pattern)))
    return {kind, i} as const;
}
export function removeSedimentBlockPart(m: Block, key: string) {
  const part = sedimentBlockPart(m, key);
  if (!part || part.kind === "block") return m;
  const q = structuredClone(m);
  if (part.kind === "caption") delete q.caption;
  else if (part.kind === "pattern") delete q.beds[part.i].pattern;
  else if (q.beds.length > 1) {
    const [b] = q.beds.splice(part.i, 1);
    if (part.kind === "seam") q.beds[Math.min(part.i, q.beds.length - 1)].height += b.height;
  }
  return q;
}
export function changeStructure(b: SedimentBed, kind: SedimentKind): SedimentBed {
  if (kind === b.kind) return b;
  const {id, height, label, stroke, strokeWidth, pattern, fill, sideFill, seed} = b;
  return {id, height, label, stroke, strokeWidth, pattern, fill, sideFill, seed, kind};
}
export function insertBed(m: Block, i: number, where: "below" | "split" | "copy", kind?: SedimentKind) {
  if (m.beds.length >= 32) throw RangeError(tr('한 블록에는 32층까지 만들 수 있습니다.'));
  const beds = m.beds.slice(),
    src = beds[i],
    id = nextId(beds, "B");
  const height = where === "split" ? src.height / 2 : src.height;
  if (where === "split") beds[i] = {...src, height};
  const next: SedimentBed =
    where === "below"
      ? {id, kind: kind ?? src.kind, height, seed: (src.seed ?? 17) + 113}
      : {...structuredClone(src), height, id};
  if (where === "split") delete next.label;
  beds.splice(i + 1, 0, next);
  return {key: "bed:" + id, next: {...m, beds}};
}
export function swapBed(m: Block, i: number, step: number) {
  const beds = m.beds.slice(),
    j = i + step;
  if (!beds[j]) return m;
  [beds[i], beds[j]] = [beds[j], beds[i]];
  return {...m, beds};
}
/** Adjacent selected boundaries share a displacement. A layer entirely
 * between two such boundaries keeps its thickness. The outside bottom
 * edge and Alt-drag resize the block. */
export function moveSeams(m: Block, indices: number[], delta: number, independent = false) {
  const selected = new Set(indices);
  const signs = m.beds.map((_, i) => Number(selected.has(i)) - Number(!independent && selected.has(i - 1)));
  let d = delta;
  m.beds.forEach(({height}, i) => {
    const min = Math.min(4, height);
    if (signs[i] > 0) d = Math.max(d, min - height);
    if (signs[i] < 0) d = Math.min(d, height - min);
  });
  return m.beds.map((b, i) => (signs[i] ? {...b, height: b.height + d * signs[i]} : b));
}
export function setProjection(m: Block, solid: boolean) {
  const q = {...m};
  if (solid) {
    q.depth = fix(q.width * 0.23);
    q.rise = fix(q.width * 0.2);
  } else {
    delete q.depth;
    delete q.rise;
  }
  return q;
}
/** Changing the pitch of a measured set of arcs scales all its starts
 * around the selected one. A normal drag changes the phase instead. */
export function slideStarts(b: SedimentBed, delta: number, pivot?: number, factor = 1) {
  if (!b.starts) return undefined;
  const origin = pivot ?? 0;
  return b.starts.map((v) => fix(origin + (v - origin) * factor + delta));
}
export function sedimentSheet(m: Block, base: Path): Sheet {
  return {
    headers: [tr("기호"), tr("구조"), tr("두께"), tr("무늬 간격")],
    rows: m.beds.map((b) => [
      {value: b.label?.text ?? ""},
      {value: tr(structureTitles[b.kind])},
      {value: b.height},
      {value: fix(bedStyle(b, 1).spacing)},
    ]),
    removeRow: (i) => [[base, removeSedimentBlockPart(m, "bed:" + m.beds[i].id)]],
    append: () => [[base, insertBed(m, m.beds.length - 1, "below").next]],
    write: ({row, col}, rows) => {
      let q = structuredClone(m);
      if (rows.some((r) => r.length + col > 4)) throw Error(tr('기호, 구조, 두께, 무늬 간격 순서로 붙여 넣으세요.'));
      while (q.beds.length < row + rows.length) q = insertBed(q, q.beds.length - 1, "below").next;
      rows.forEach((r, i) =>
        r.forEach((text, j) => {
          const index = row + i,
            k = col + j,
            b = q.beds[index],
            t = text.trim(),
            a = address(index, k);
          if (!k) {
            if (t) b.label = {...b.label, text: t};
            else delete b.label;
          } else if (k === 1) {
            const kind = structures.find(
              (z) => z === t || [structureTitles[z], tr(structureTitles[z])].some((v) => v.replaceAll(" ", "").toLowerCase() === t.replaceAll(" ", "").toLowerCase()),
            );
            if (!kind)
              throw Error(tr('{0}의 구조는 {1} 중에서 입력하세요.', a, Object.values(structureTitles).map((v) => tr(v)).join(", ")));
            q.beds[index] = changeStructure(b, kind);
          } else if (!t && k === 3) delete b.spacing;
          else {
            const n = Number(t);
            if (!(n > 0 && Number.isFinite(n))) throw Error(tr('{0}에는 0보다 큰 값을 입력하세요.', a));
            if (k === 2) b.height = n;
            else {
              if (b.starts) b.starts = slideStarts(b, 0, 0, n / bedStyle(b, 1).spacing);
              b.spacing = n;
            }
          }
        }),
      );
      return [[base, q]];
    },
  };
}
export function shiftProjection(m: Block, dx: number, dy: number, shift = false) {
  const a = m.depth ?? 0,
    h = m.rise ?? a;
  const k = shift ? limit(((a + dx) * a + (h - dy) * h) / (a * a + h * h || 1), 0, 1000) : 1;
  return {depth: fix(Math.max(0, shift ? a * k : a + dx)), rise: fix(Math.max(0, shift ? h * k : h - dy))};
}

export function formatBeds(m: Block, indices: number[], action: "equal" | "reverse") {
  const set = new Set(indices);
  if (!set.size) return m;
  const height = m.beds.reduce((sum, b, i) => sum + (set.has(i) ? b.height : 0), 0) / set.size;
  const beds = m.beds.map((b, i) => {
    if (!set.has(i)) return b;
    if (action === "equal") return {...b, height};
    if (b.kind !== "cross") return b;
    const {run, offset, spacing} = bedStyle(b, m.strokeWidth ?? 1.28);
    const next = {...b, run: -run, offset: fix((m.width - offset) % spacing)};
    if (b.starts) next.starts = b.starts.map((x) => fix(m.width - x)).reverse();
    return next;
  });
  return {...m, beds};
}
