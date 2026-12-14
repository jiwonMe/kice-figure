import {isInlineFormula, formulaInk, type FormulaLoader} from "../math/inline.js";
import {mathPrimitive} from "../math/compile.js";
import type {DiagramPainter} from "../graphics/diagram.js";
import {printLabelWidth} from "../print/typography.js";
import type {Cell, KitLayout} from "./layout.js";
import type {Kit, Shade} from "./types.js";

export const shades: Record<Shade, string> = {
  white: "#ffffff",
  pale: "#e9e9e9",
  silver: "#c7c7c7",
  gray: "#888888",
  ink: "#333333",
};
export function label(p: DiagramPainter, m: Kit, c: Cell, fs: number, fill: string, formulas?: FormulaLoader) {
  const {item, x, y, angle, width, height} = c;
  if (!item.text) return;
  if (isInlineFormula(item.text) && m.kind !== "chair") {
    const inset = m.kind === "ball" ? 0.68 : 0.77;
    const ink = formulaInk(
      item.text,
      {x, y, width: width * inset, height: height * inset, angle, fontSize: item.fontSize ?? fs, color: fill},
      formulas,
    );
    p.marks.push(...ink.map(mathPrimitive));
    return;
  }
  const frac = item.text.match(/^\s*(?:\\(?:d?frac)\{([^{}]*)\}\{([^{}]*)\}|(-?\d+)\/(\d+))\s*$/);
  const rad = (angle * Math.PI) / 180,
    co = Math.cos(rad),
    si = Math.sin(rad);
  const at = (t: string, size: number, v = 0) => p.text(x - v * si, y + v * co, t, {angle, fontSize: size, fill}, item);
  const adjust = (text: string, limit: number) =>
    Math.min(item.fontSize ?? fs, limit / Math.max(0.2, printLabelWidth(text, 1, "kice:math")));
  if (frac) {
    const top = frac[1] ?? frac[3],
      bottom = frac[2] ?? frac[4];
    const f = Math.min(height * 0.405, adjust(top, width * 0.76), adjust(bottom, width * 0.76));
    const span = Math.max(printLabelWidth(top, f, "kice:math"), printLabelWidth(bottom, f, "kice:math")) * 0.58;
    p.label(item, "text", () => {
      at(top, f, -0.219 * height);
      at(bottom, f, 0.219 * height);
      p.line(x - span * co, y - span * si, x + span * co, y + span * si, m.tokenStroke ?? m.strokeWidth ?? 1.15, fill);
    });
  } else at(item.text, adjust(item.text, width * (m.kind === "ball" ? 0.78 : 0.84)));
}
export function drawCard(p: DiagramPainter, m: Kit, l: KitLayout, c: Cell, formulas?: FormulaLoader) {
  const {angle, x, y, width: w, height: h, item} = c;
  const rad = (angle * Math.PI) / 180,
    co = Math.cos(rad),
    si = Math.sin(rad);
  const pos = (u: number, v: number) => [x + co * u - si * v, y + si * u + co * v].map((a) => +a.toFixed(3)).join(",");
  const pen = m.tokenStroke ?? l.sw;
  const style = m.border ?? (m.kind === "tile" ? "plain" : "frame");
  const corner = Math.min(m.corner ?? w * (m.kind === "tile" ? 0.012 : 0.05), w / 2, h / 2);
  const face = item.back ? "#666" : item.shade ? shades[item.shade] : "white";
  const rim = m.frameFill ?? "#d2d2d2";
  function rect(a: number, b: number, r: number) {
    const u = a / 2,
      v = b / 2;
    return (
      "M" +
      pos(-u + r, -v) +
      "L" +
      pos(u - r, -v) +
      "Q" +
      pos(u, -v) +
      " " +
      pos(u, -v + r) +
      "L" +
      pos(u, v - r) +
      "Q" +
      pos(u, v) +
      " " +
      pos(u - r, v) +
      "L" +
      pos(-u + r, v) +
      "Q" +
      pos(-u, v) +
      " " +
      pos(-u, v - r) +
      "L" +
      pos(-u, -v + r) +
      "Q" +
      pos(-u, -v) +
      " " +
      pos(-u + r, -v) +
      "Z"
    );
  }
  const front = rect(w, h, corner);
  if (m.shadow) {
    const dx = m.shadow * (co - si),
      dy = m.shadow * (co + si);
    xShift(dx, dy);
  }
  function xShift(u: number, v: number) {
    p.path(
      front.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, a, b) => [+a + u, +b + v].join(",")),
      0,
      "#b4b4b4",
    );
  }
  if (style === "frame" || style === "stud") {
    p.path(front, pen, style === "stud" ? "#e5e5e5" : rim);
    if (style === "stud") {
      const a = w / 2,
        b = h / 2;
      p.path(
        "M" +
          pos(-a, 0) +
          "L" +
          pos(a, 0) +
          " " +
          pos(a, b - corner) +
          "Q" +
          pos(a, b) +
          " " +
          pos(a - corner, b) +
          "L" +
          pos(-a + corner, b) +
          "Q" +
          pos(-a, b) +
          " " +
          pos(-a, b - corner) +
          "Z",
        0,
        "#7e7e7e",
      );
      p.path(front, pen);
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          const u = sx * w * 0.38,
            v = sy * h * 0.415;
          p.circle(x + u * co - v * si, y + u * si + v * co, w * 0.036, 0, sy < 0 ? "black" : "white");
        }
    }
    p.path(rect(w * 0.815, h * 0.822, Math.min(w * 0.06, corner)), style === "stud" ? pen * 0.34 : 0, face);
  } else {
    p.path(front, pen, face);
    if (style === "wave" && !item.back) {
      let d = "";
      const r = w / 12;
      for (let i = 0; i < 6; i++) {
        const a = (i * 2 - 5) * r;
        for (let j = 0; j < 5; j++) {
          const s = r * (1 - j * 0.2),
            b = h / 2 - pen * 0.5;
          d += "M" + pos(a - s, b) + "A" + [s, s, angle, 0, 1].join(" ") + " " + pos(a + s, b);
          if (i < 5)
            d +=
              "M" +
              pos(a + r - s, b - 0.79 * r) +
              "A" +
              [s, s, angle, 0, 1].join(" ") +
              " " +
              pos(a + r + s, b - 0.79 * r);
        }
      }
      p.path(d, Math.min(0.24 * pen, 0.006 * w), undefined, "#686868");
    }
  }
  label(p, m, c, l.fs, item.back || ["ink", "gray"].includes(item.shade ?? "white") ? "white" : "black", formulas);
}
export function drawBall(p: DiagramPainter, m: Kit, l: KitLayout, c: Cell, formulas?: FormulaLoader) {
  const {item, x, y, width: w} = c;
  const shade = item.shade ?? (item.back ? "ink" : "silver");
  const [light, edge] =
    shade === "ink"
      ? ["#797979", "#141414"]
      : shade === "gray"
        ? ["#aaaaaa", "#383838"]
        : shade === "pale"
          ? ["white", "#e3e3e3"]
          : ["#ffffff", "#b9b9b9"];
  const seat = m.kind === "seat";
  p.circle(
    x,
    y,
    w / 2,
    m.tokenStroke ?? l.sw,
    seat
      ? item.shade
        ? "#b6b6b6"
        : "#d8d8d8"
      : shade === "white"
        ? "white"
        : {
            gradient: "radial",
            x1: 0.34,
            y1: 0.3,
            r1: 0,
            x2: 0.5,
            y2: 0.5,
            r2: 0.51,
            stops: [
              {offset: 0, color: light},
              {offset: 1, color: edge},
            ],
          },
  );
  if (seat) p.circle(x, y, 0.39 * w, 0, item.shade === "silver" ? "#d8d8d8" : shades[item.shade ?? "pale"]);
  label(p, m, c, l.fs, ["ink", "gray"].includes(shade) ? "white" : "black", formulas);
}
