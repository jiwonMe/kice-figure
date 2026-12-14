import {DiagramPainter} from "../../graphics/diagram.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {formulaInk, isInlineFormula, type FormulaLoader} from "../inline.js";
import {mathPrimitive} from "../compile.js";
import {bindText} from "../../print/text-source.js";
import {sectionGeometry, sample, type Cut} from "./geometry.js";
import {chain, sweptBody, roundRoof, bodyCuts} from "./surface.js";
import {sectionCaptions} from "./labels.js";
import type {Solid} from "./types.js";

export function sectionSolid(m: Solid, formulas?: FormulaLoader) {
  const g = sectionGeometry(m);
  const {a, b, start, end, slice, curveMin, curveMax} = g;
  const sw = m.strokeWidth ?? 1.4,
    fs = m.fontSize ?? 22,
    p = new DiagramPainter(sw);
  const dash = [sw * 2.1, sw * 1.4];
  const stroke = (points: Point[], width = sw, hidden = false) => {
    if (points.length > 1) p.path(chain(points), width, undefined, "black", "butt", hidden ? dash : undefined);
  };
  const cuts = bodyCuts(g);
  if ((m.tone ?? 0.15) > 0) p.path(sweptBody(cuts), 0, "black", "black", undefined, undefined, m.tone ?? 0.15);
  if (m.showSlice !== false) {
    const alpha = m.sliceTone ?? 0.18;
    if (alpha > 0) p.path(chain(slice.outline) + "Z", 0, "black", "black", undefined, undefined, alpha);
  }
  if (m.showAxes !== false)
    for (const [from, to] of [g.axisX, g.axisY]) p.arrow(from, to, sw * 0.5, sw * 6.2, sw * 4.1);
  const guide = (q: Cut, left: boolean) => {
    if (q.x === 0 && m.showAxes !== false) return;
    const [from, to] = g.guide(left);
    stroke([from, q.front]);
    stroke([q.back, to]);
  };
  if (m.showGuides !== false) {
    guide(start, true);
    guide(end, false);
  }
  if (curveMin < a) stroke(sample(curveMin, a, 100, g.limit), sw, m.dashedOutside);
  if (curveMax > b) stroke(sample(b, curveMax, 100, g.limit), sw, m.dashedOutside);

  stroke([start.front, end.front]);
  stroke(cuts.map((q) => q.back));
  const hidden = m.dashedRear !== false;
  if (m.section === "square") {
    stroke(cuts.map((q) => q.top));
    stroke(cuts.map((q) => q.far));
    stroke([start.front, start.top, start.far]);
    stroke([start.far, start.back], sw * 0.8, hidden);
  } else if (m.section === "equilateral") {
    stroke(cuts.map((q) => q.peak));
    stroke([start.front, start.peak]);
    stroke([start.peak, start.back], sw * 0.8, hidden);
  } else {
    const ridge = roundRoof(g, cuts);
    stroke(ridge.map((q) => q.point));
    stroke(sample(0, ridge[0].t, 42, start.arc));
    stroke(sample(ridge[0].t, Math.PI, 42, start.arc), sw * 0.86, hidden);
  }
  stroke([start.front, start.back], sw * 0.76, hidden && a === 0);
  stroke([...end.outline, end.front]);
  if (m.showSlice !== false) stroke([...slice.outline, slice.front]);
  for (const label of sectionCaptions(m, g)) {
    const first = p.marks.length;
    const {text, x, y, role} = label;
    if (isInlineFormula(text)) {
      p.marks.push(
        ...formulaInk(text, {x, y, width: fs * 26, height: fs * 4, fontSize: fs}, formulas).map(mathPrimitive),
      );
    } else {
      const auto = m[role] === undefined;
      p.text(x, y, auto ? text.replace(/^x /, "*x* ") : text, {fontSize: fs}, m, role);
    }
    bindText(p.marks, first, m, role, undefined, text);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
