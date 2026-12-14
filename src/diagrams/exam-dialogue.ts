import {DiagramPainter} from "../graphics/diagram.js";
import {bindText} from "../print/text-source.js";
import {paintCardLine} from "./card.js";
import {dialogueLayout} from "./exam-dialogue-layout.js";
import type {ExamDialogueMark} from "./exam-dialogue-types.js";

export function examDialogue(m: ExamDialogueMark) {
  const {fs, font, hasColon, indent, width, height, blocks} = dialogueLayout(m);
  const sw = m.strokeWidth ?? 1,
    ink = m.stroke ?? "#111111",
    color = m.labelFill ?? ink;
  const p = new DiagramPainter(sw);
  p.rect(0, 0, width, height, m.frame === false ? 0 : sw, m.fill ?? (m.frame === false ? "transparent" : "white"), ink);
  for (const {t, speaker, x, y, rows} of blocks) {
    if (speaker) {
      p.text(x, y, speaker, {fontSize: fs, font, align: "left", fill: color}, t, "speaker");
      if (hasColon) p.text(x + indent - fs * 0.61, y, ":", {fontSize: fs, font, fill: color}, t, "speaker");
    }
    const start = p.marks.length;
    for (const row of rows) paintCardLine(p, row, row.x, row.y, fs, sw, ink, color, font);
    bindText(p.marks, start, t, "text", "block");
  }
  p.annotate(m.annotations);
  return p.group(m);
}
