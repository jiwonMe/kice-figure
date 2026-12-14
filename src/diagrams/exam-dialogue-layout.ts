import {textLines} from "./card-layout.js";
import {printLabelWidth} from "../print/typography.js";
import type {ExamDialogueMark as Dialogue} from "./exam-dialogue-types.js";

export function dialogueLayout(m: Dialogue) {
  const fs = m.fontSize ?? 18,
    font = m.font ?? "kice:serif";
  const px = m.paddingX ?? fs * 0.86,
    py = m.paddingY ?? fs * 0.78;
  const leading = m.leading ?? fs * 1.54,
    gap = m.turnGap ?? fs * 0.24;
  const hasColon = m.separator !== "none";
  const speakers = m.turns.map((t) => t.speaker?.trim() || "");
  const speakerWidth = speakers.reduce((w, s) => Math.max(w, s ? printLabelWidth(s, fs, font) : 0), 0);
  const gutter = speakerWidth + fs * (hasColon ? 0.86 : 0.42);
  const indent = speakerWidth ? Math.max(gutter, m.indent ?? fs * 2) : 0;
  const slotGap = m.slot ? (m.slot.gap ?? fs * 0.74) : 0;
  const reserved = (m.slot?.width ?? 0) + slotGap;
  // Ensure that even a long answer, an unbreakable word or a renamed speaker
  // can never run through the right frame or the picture.
  const firstIndent = speakers.includes("") ? (m.firstIndent ?? 0) : 0;
  const minWidth = 2 * px + Math.max(indent, firstIndent) + reserved + fs * 2;
  const layoutWidth = Math.max(m.width, minWidth);
  const beside = (y: number) => !!m.slot && y - fs * 0.655 < py + m.slot.height + Math.min(slotGap, fs * 0.3);
  let top = py + fs * 0.655,
    width = layoutWidth;
  const blocks = m.turns.map((t, i) => {
    const speaker = speakers[i];
    const start = top,
      left = speaker ? indent : 0;
    let extra = 0;
    const baseline = (line: number) => start + line * leading + extra;
    const clearance = (line: number) => (beside(baseline(line)) ? reserved : 0);
    const startAt = (line: number) => left + (!speaker && line === 0 ? firstIndent : 0);
    const room = (line: number) => layoutWidth - 2 * px - startAt(line) - clearance(line);
    const {lines} = textLines(
      t.text,
      fs,
      {width: layoutWidth, align: m.align ?? "justify", font, blankWidth: m.blankWidth, wrap: m.wrap},
      room,
      fs * 0.145,
    );
    const rows = lines.map((row, j) => {
      const blank = row.runs.some((run) => run.blank);
      if (blank && (i || j)) extra += m.blankGap ?? 0;
      const reserve = clearance(j);
      const x = px + startAt(j) + (m.slot?.side === "left" ? reserve : 0);
      width = Math.max(width, startAt(j) + row.width + 2 * px + reserve);
      return {...row, x, y: baseline(j), available: room(j), blank};
    });
    top = baseline(lines.length) + gap;
    const last = rows.at(-1)!;
    return {
      t,
      i,
      speaker,
      rows,
      x: rows[0].x - startAt(0),
      y: rows[0].y,
      bottom: last.y + fs * (last.blank ? 0.655 : 0.5),
    };
  });
  const height = Math.max(m.height ?? 0, (blocks.at(-1)?.bottom ?? py) + py, 2 * py + (m.slot?.height ?? 0));
  const slot = m.slot && {...m.slot, x: m.slot.side === "left" ? px : width - px - m.slot.width, y: py, gap: slotGap};
  return {
    fs,
    font,
    px,
    py,
    leading,
    gap,
    indent,
    firstIndent,
    hasColon,
    speakerWidth,
    blocks,
    slot,
    minWidth,
    width,
    height,
  };
}
