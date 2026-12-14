import type {FormulaLoader} from "../math/inline.js";
import {printLabelWidth} from "../print/typography.js";
import {DiagramPainter} from "../graphics/diagram.js";
import type {Kit} from "./types.js";
import {kitLayout} from "./layout.js";
import {drawBag, drawBin} from "./containers.js";
import {drawCard, drawBall} from "./tokens.js";
import {drawCoin, drawDie, drawChair} from "./pieces.js";

export function probabilityKit(m: Kit, formulas?: FormulaLoader) {
  const l = kitLayout(m);
  const {width, indexSize, sw, cells, label, labelSize, captionGap} = l;
  const p = new DiagramPainter(sw);
  if (m.container === "bag") drawBag(p, l);
  if (m.container === "box") drawBin(p, l);
  if (m.container === "table") p.circle(0, 0, width / 2, sw, "white");
  if (m.kind === "chair" && m.layout === "ring")
    p.path(
      "M" +
        [-l.radius * 1.26, 0] +
        "a" +
        [l.radius * 1.26, l.radius * 0.9, 0, 1, 0, l.radius * 2.52, 0] +
        "a" +
        [l.radius * 1.26, l.radius * 0.9, 0, 1, 0, -l.radius * 2.52, 0],
      0,
      {
        gradient: "radial",
        x1: 0.5,
        y1: 0.5,
        r1: 0,
        x2: 0.5,
        y2: 0.5,
        r2: 0.5,
        stops: [
          {offset: 0, color: "#eee"},
          {offset: 0.82, color: "#eee"},
          {offset: 1, color: "#fff"},
        ],
      },
    );
  const draw = {
    card: drawCard,
    tile: drawCard,
    ball: drawBall,
    seat: drawBall,
    coin: drawCoin,
    die: drawDie,
    chair: drawChair,
  }[m.kind];
  const ordered = m.layout === "ring" ? [...cells].sort((a, b) => a.y - b.y) : cells;
  for (const c of ordered) {
    draw(p, m, l, c, formulas);
    if (c.item.caption)
      p.text(
        c.x,
        c.y + c.height / 2 + captionGap + indexSize / 2,
        c.item.caption,
        {fontSize: indexSize},
        c.item,
        "caption",
      );
  }
  if (m.container === "box") drawBin(p, l, true);
  if (m.label) p.text(label.x, label.y, m.label, {fontSize: labelSize}, m, "label");
  if (m.flip && cells.length === 2) {
    const a = cells[0],
      b = cells[1],
      r = (b.x - a.x - (a.width + b.width) / 2) * 0.39,
      x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2;
    if (r > 0) {
      const pt = (u: number, v: number) => [x + r * u, y + r * v].join(",");
      p.path(
        "M" +
          pt(-0.72, -0.23) +
          "C" +
          [pt(-1.55, 0.28), pt(0.75, 0.68), pt(0.84, 0.03)].join(" ") +
          "Q" +
          pt(0.81, -0.26) +
          " " +
          pt(0, -0.27) +
          "L" +
          pt(0, -0.14) +
          " " +
          pt(-0.35, -0.35) +
          " " +
          pt(0, -0.56) +
          " " +
          pt(0, -0.44) +
          "C" +
          [pt(1.45, -0.43), pt(1.29, 0.53), pt(0.01, 0.5)].join(" ") +
          "Q" +
          pt(-1.55, 0.48) +
          " " +
          pt(-0.72, -0.23) +
          "Z",
        0,
        "black",
      );
    }
  }
  for (const {axis, label: q, from, to, x, y} of l.indexes) {
    if (l.arrowLength > 0) p.arrow(from, to, indexSize * 0.065, indexSize * 0.55, indexSize * 0.45);
    p.label(q, "text", () =>
      q.text.split("\n").forEach((t, i) => {
        const runs = t
          .split(/(\d+)/)
          .filter(Boolean)
          .map((run) => {
            const digit = /^\d+$/.test(run);
            const font = digit ? "kice:math" : "kice:gothic";
            const fontSize = digit ? 1.23 * indexSize : indexSize;
            return {run, font, fontSize, width: printLabelWidth(run, fontSize, font)};
          });
        let u = x - runs.reduce((s, a) => s + a.width, 0) * (axis === "rowLabels" ? 1 : 0.5);
        for (const run of runs) {
          p.text(u + run.width / 2, y + i * l.leading, run.run, {font: run.font, fontSize: run.fontSize});
          u += run.width;
        }
      }),
    );
  }
  p.annotate(m.annotations);
  return p.group(m);
}
