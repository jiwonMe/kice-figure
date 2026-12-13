import {DiagramPainter} from "../graphics/diagram.js";
import type {BitmapPlateMark} from "./bitmap-types.js";
import {plateGeometry} from "./bitmap-geometry.js";

export function bitmapPlate(mark: BitmapPlateMark) {
  const p = new DiagramPainter(mark.strokeWidth ?? 1.2);
  p.marks.push({
    type: "image",
    encode: {
      update: {
        x: {value: 0},
        y: {value: 0},
        url: {value: mark.url},
        width: {value: mark.width},
        height: {value: mark.height},
        aspect: {value: false},
        opacity: {value: mark.opacity ?? 1},
      },
    },
  });
  for (const note of mark.notes) {
    if (note.hidden) continue;
    const {ink, label} = plateGeometry(mark, note);
    for (const s of ink) p.path(s.d, s.width, s.fill, s.stroke, "round", s.dash);
    if (!label) continue;
    const {x, y, size, lines, lineHeight, font, italic, color, halo} = label;
    p.label(note, "text", () =>
      lines.forEach((line, i) =>
        p.text(
          x,
          y + (i - (lines.length - 1) / 2) * lineHeight,
          line,
          {font, fontSize: size, italic, fill: color, haloWidth: halo * 2},
          note,
        ),
      ),
    );
  }
  p.annotate(mark.annotations);
  return p.group(mark);
}
