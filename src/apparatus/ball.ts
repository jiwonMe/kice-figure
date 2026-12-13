import type {RadialGradient} from "vega";
import type {BallTone} from "../chemistry/crystal-types.js";
import type {DiagramPainter} from "../graphics/diagram.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

function shade(center: string, rim: string, x = 0.37, y = 0.34): RadialGradient {
  return {
    gradient: "radial",
    x1: x,
    y1: y,
    r1: 0,
    x2: 0.5,
    y2: 0.5,
    r2: 0.53,
    stops: [
      {offset: 0, color: center},
      {offset: 1, color: rim},
    ],
  };
}
const colors: Record<BallTone, string | RadialGradient> = {
  light: shade("#ffffff", "#b6b6b6", 0.39, 0.41),
  silver: shade("#f3f3f3", "#575757"),
  charcoal: shade("#a0a0a0", "#050505", 0.45, 0.42),
  dark: shade("#a3a3a3", "#252525"),
  white: "white",
  black: "black",
  gray: "#888",
};
export function ball(p: DiagramPainter, at: DiagramPoint, r: number, tone: BallTone = "silver", width?: number) {
  p.circle(at.x, at.y, r, width ?? (tone === "black" ? 0 : 0.9), colors[tone]);
}
