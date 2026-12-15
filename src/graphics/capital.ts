import {DiagramPainter} from "./diagram.js";

/** The white disc must knock out coastlines and hatches under the central dot. */
export function capitalGlyph(
  x: number,
  y: number,
  radius: number,
  style: {
    fill?: string;
    strokeWidth?: number;
    coreRatio?: number;
    stroke?: string;
  },
  ink = "black",
) {
  const p = new DiagramPainter(1);
  p.circle(x, y, radius, style.strokeWidth ?? radius * 0.145, "white", style.stroke ?? ink);
  const core = radius * (style.coreRatio ?? 0.56);
  if (core > 0) p.circle(x, y, core, 0, style.fill ?? ink);
  return p.marks;
}
