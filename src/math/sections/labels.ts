import {sectionExpression} from "./expression.js";
import type {SectionLabel, Solid} from "./types.js";
import {sectionLabels} from "./types.js";
import type {Geometry} from "./geometry.js";
import {along} from "./geometry.js";

/** Numeric bounds stay numeric in JSON and after a drag. Recognize small
 * exact constants only at machine precision, never round a nearby value
 * to a multiple of pi. The set is bounded to avoid new remote requests
 * for every decimal traversed by a drag. */
function exact(value: number) {
  const n = Math.abs(value);
  if (Number.isInteger(n) && n <= 12) return String(n);
  if (n === Math.E) return "e";
  if (n < 0.001 || n > 20) return;
  const same = (a: number, b: number) => Math.abs(a - b) <= 8 * Number.EPSILON * Math.max(a, b);
  for (const denominator of [1, 2, 3, 4, 6, 8, 12]) {
    for (const radicand of [false, true]) {
      const v = radicand ? n * n : n;
      const units = Math.round((v / Math.PI) * denominator);
      if (units <= 0 || units > 12 || !same(v, (Math.PI * units) / denominator)) continue;
      // KICE prints a non-unit rational coefficient before π (e.g. 3/4 π).
      const angle =
        denominator === 1
          ? (units === 1 ? "" : units) + "\\pi"
          : units === 1
            ? "\\frac{\\pi}{" + denominator + "}"
            : "\\frac{" + units + "}{" + denominator + "}\\pi";
      return radicand ? "\\sqrt{" + angle + "}" : angle;
    }
  }
  if (n * n <= 12 && same(n * n, Math.round(n * n))) return "\\sqrt{" + Math.round(n * n) + "}";
}

/** Plain decimal coordinates change on each pointer move. Keep these composed
 * locally with the print font. Exact TeX labels and the function use Upmath. */
export function sectionText(m: Solid, role: SectionLabel, tex?: string) {
  if (m[role] != null) return m[role];
  switch (role) {
    case "formulaLabel":
      return tex ?? sectionExpression(m.expression).tex;
    case "startLabel":
    case "endLabel": {
      const value = role === "startLabel" ? m.start : m.end;
      const display = exact(value);
      return display === undefined
        ? "x = " + Number(value.toPrecision(5))
        : "$x=" + (value < 0 ? "-" : "") + display + "$";
    }
    case "originLabel":
      return "$\\mathrm{O}$";
    case "xLabel":
      return "$x$";
    case "yLabel":
      return "$y$";
  }
}

export const visibleRoles = (m: Solid) =>
  sectionLabels.filter((role) => {
    if (role === "formulaLabel") return true;
    if (role === "startLabel" || role === "endLabel")
      return m.showGuides !== false && (role === "startLabel" ? m.start : m.end) !== 0;
    return m.showAxes !== false;
  });

export function sectionCaptions(m: Solid, g: Geometry) {
  const fs = m.fontSize ?? 22;
  const formula = g.limit(g.curveMax);
  const limits = (["startLabel", "endLabel"] as const).map((role) => {
    const label = sectionText(m, role);
    return along(g.guide(role === "startLabel")[0], {x: -0.3, y: 1}, (label.includes("\\frac") ? 1.45 : 0.95) * fs);
  });
  if (m.start !== 0 && m.end !== 0) {
    const gap = Math.max(0, 4.7 * fs - Math.abs(limits[1].x - limits[0].x));
    limits[0].x -= gap / 2;
    limits[1].x += gap / 2;
  }
  // Keep the formula beside the last guide, clear of the x-axis, even
  // without a curve extension. The caller can still fine-tune each offset.
  const tail = sectionText(m, "formulaLabel", g.tex);
  const chars = tail.replace(/\\(?:sqrt|frac|left|right)\b|[{}\s$]/g, "").replace(/\\[a-z]+/g, "x").length;
  const half = Math.min(8, Math.max(2, 0.31 * chars + 0.45)) * fs;
  const fx = Math.max(
    formula.x + 1.55 * fs,
    (m.showGuides !== false ? g.guide(false)[1] : g.end.back).x + half + 0.7 * fs,
  );
  const origins = {
    formulaLabel: {x: fx, y: Math.min(formula.y + 1.42 * fs, ((fx - half) * g.X.y) / g.X.x - 1.6 * fs)},
    startLabel: limits[0],
    endLabel: limits[1],
    xLabel: along(g.axisX[1], {x: -0.23, y: 0.64}, fs),
    yLabel: along(g.axisY[1], {x: -0.76, y: 0.04}, fs),
    originLabel: {x: 0.08 * fs, y: 0.72 * fs},
  };
  return visibleRoles(m).flatMap((role) => {
    const text = sectionText(m, role, g.tex);
    if (!text) return [];
    const off = m.offsets?.[role];
    const {x, y} = origins[role];
    return [{role, text, x: x + (off?.dx ?? 0), y: y + (off?.dy ?? 0)}];
  });
}
