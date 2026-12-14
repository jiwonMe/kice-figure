import type {Mark} from "vega";
import {printLabelWidth} from "../print/typography.js";
import {DiagramPainter} from "../graphics/diagram.js";
import type {TableStyle} from "./table-types.js";

type NumericCell = Required<TableStyle> & {text: string | number; x: number; y: number; w: number; h: number};
/** Set each decimal digit explicitly. The default print face is compressed for
 * running Korean text. Statistical tables need independent number spacing. */
export function setDecimalText(marks: Mark[], q: NumericCell, spacing?: number) {
  if (!spacing || !/^[-+−]?\d+(?:[.,]\d+)*%?$/.test(String(q.text))) return false;
  const letters = [...String(q.text)];
  const widths = letters.map((ch) => printLabelWidth(ch, q.fontSize, "kice:math"));
  const sum = widths.reduce((s, w) => s + w, 0) + spacing * (letters.length - 1);
  const span = Math.max(1, q.w - 2 * q.padding);
  const factor = q.fit ? Math.min(1, span / Math.max(1, sum)) : 1;
  const painter = new DiagramPainter(1);
  let x = q.x + q.dx + q.padding + (q.align === "right" ? 1 : q.align === "center" ? 0.5 : 0) * (span - sum * factor);
  letters.forEach((t, i) => {
    painter.text(x + (widths[i] * factor) / 2, q.y + q.h / 2 + q.dy, t, {
      fontSize: q.fontSize * factor,
      font: "kice:math",
    });
    x += (widths[i] + spacing) * factor;
  });
  marks.push(...painter.marks);
  return true;
}
