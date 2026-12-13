import type {DiagramPainter} from "./diagram.js";
import type {DiagramPoint} from "./diagram-types.js";

/** A small print landmark for shorelines and terrain sections. */
export function tree(p: DiagramPainter, at: DiagramPoint, height: number, width = height * 0.82) {
  const xy = (x: number, y: number) => [at.x + x * width, at.y - y * height].join(",");
  const trunk =
    "M" +
    xy(-0.032, 0) +
    "L" +
    xy(-0.017, 0.39) +
    "L" +
    xy(-0.034, 0.69) +
    "L" +
    xy(0.015, 0.61) +
    "L" +
    xy(0.02, 0.3) +
    "L" +
    xy(0.035, 0) +
    "Z";
  p.path(trunk, 0, "#373737");
  const crown = (x: number, y: number, r: number, k: number) => {
    let d = "";
    for (let j = 0; j < 34; j++) {
      const t = (j * Math.PI) / 17;
      const a = r * (0.92 + 0.12 * Math.sin(11 * t + k) + 0.08 * Math.cos(7 * t - k) + 0.055 * Math.sin(j * 21));
      d += (j ? "L" : "M") + xy(x + a * Math.cos(t), y + a * 0.55 * Math.sin(t));
    }
    return d + "Z";
  };
  for (let i = 0; i < 5; i++) {
    const y = 0.3 + i * 0.145,
      w = 0.35 - i * 0.042;
    for (const sign of [-1, 1]) {
      const a = w * sign;
      p.path(crown(a * 0.73, y + 0.052, w * 0.7, i + sign), 0, i % 2 ? "#bbb" : "#999");
      p.path(
        "M" + xy(0, y - 0.073) + "Q" + xy(a * 0.3, y - 0.018) + " " + xy(a, y + 0.03),
        height * 0.009,
        undefined,
        "#444",
      );
      p.path("M" + xy(a * 0.48, y - 0.012) + "L" + xy(a * 0.54, y + 0.09), height * 0.007, undefined, "#555");
    }
    p.path(crown(0, y + 0.115, w * 0.57, i), 0, "#aaa");
  }
}
