import { t as tr } from "../i18n/index.js";
import {DOMParser, XMLSerializer, type Element as SvgNode} from "@xmldom/xmldom";
import {lightRegions} from "./light-svg.js";
import type {Light} from "./lighting.js";
import svgpath from "svgpath";
import type {VectorShape, Frame, Vec} from "./types.js";

// Import only graphic primitives emitted by the pinned ClassGeo exporter.
// No markup from a source document is inserted into the editor DOM.
type Matrix = [number, number, number, number, number, number];
const identity: Matrix = [1, 0, 0, 1, 0, 0];
function mul([a, b, c, d, x, y]: Matrix, [e, f, g, h, u, v]: Matrix): Matrix {
  return [a * e + c * f, b * e + d * f, a * g + c * h, b * g + d * h, x + a * u + c * v, y + b * u + d * v];
}
function point([a, b, c, d, h, v]: Matrix, x: number, y: number) {
  return {x: a * x + c * y + h, y: b * x + d * y + v};
}
const numbers = (v: string) =>
  v
    .trim()
    .split(/[,\s]+/)
    .map(Number);
const num = (e: SvgNode, k: string, d = 0) => Number(e.getAttribute(k) ?? d);
function matrix(transform: string | null) {
  let m = identity;
  if (!transform) return m;
  for (const op of transform.matchAll(/([a-zA-Z]+)\(([^()]*)\)/g)) {
    const a = numbers(op[2]);
    const [x, y] = a;
    switch (op[1]) {
      case "translate":
        m = mul(m, [1, 0, 0, 1, x, y ?? 0]);
        break;
      case "scale":
        m = mul(m, [x, 0, 0, y ?? x, 0, 0]);
        break;
      case "matrix":
        m = mul(m, a as Matrix);
        break;
      case "rotate": {
        const t = (x * Math.PI) / 180,
          c = Math.cos(t),
          s = Math.sin(t),
          u = y ?? 0,
          v = a[2] ?? 0;
        m = mul(m, [c, s, -s, c, u - c * u + s * v, v - s * u - c * v]);
        break;
      }
      default:
        throw Error(tr('처리할 수 없는 수학 도면 변환 {0}', op[1]));
    }
  }
  return m;
}

function geometry(e: SvgNode) {
  const x = num(e, "x"),
    y = num(e, "y");
  switch (e.tagName) {
    case "path":
      return e.getAttribute("d") ?? "";
    case "polygon":
    case "polyline":
      return "M" + e.getAttribute("points") + (e.tagName === "polygon" ? "Z" : "");
    case "line":
      return "M" + [num(e, "x1"), num(e, "y1")] + "L" + [num(e, "x2"), num(e, "y2")];
    case "rect":
      return "M" + [x, y] + "h" + num(e, "width") + "v" + num(e, "height") + "h" + -num(e, "width") + "Z";
    case "circle":
    case "ellipse": {
      const cx = num(e, "cx"),
        cy = num(e, "cy"),
        rx = num(e, "rx", num(e, "r")),
        ry = num(e, "ry", num(e, "r"));
      return "M" + [cx - rx, cy] + "A" + [rx, ry, 0, 1, 0, cx + rx, cy] + "A" + [rx, ry, 0, 1, 0, cx - rx, cy] + "Z";
    }
  }
  throw Error(tr('수학 도면에 지원되지 않는 요소가 있습니다. {0}', e.tagName));
}
function paint(v: string | null, fallback?: string) {
  if (v === null || v === "inherit" || v === "currentColor") return fallback;
  if (v === "none" || v === "transparent") return undefined;
  if (!/^#[\da-f]{3,8}$/i.test(v) && v !== "black" && v !== "white") throw Error(tr('수학 도면의 색상 값을 확인하세요.'));
  return v;
}
type Style = {fill?: string; stroke?: string; sw: number; opacity: number};
export type SvgTargets = {
  key: (color: string) => string | undefined;
  points: Record<string, Vec>;
  paths: Record<string, string>;
  labelColors: (string | undefined)[];
};
// In ClassGeo the curve and its endpoint glyphs precede constructions that
// depend on it. A later dashed projection can then run right through ○.
// Lift just the exporter's white endpoint masks above the line work. Leave
// nested formula glyphs, hollow construction points and filled dots alone.
function liftOpenEnds(root: SvgNode) {
  const nodes = Array.from(root.childNodes).filter((n): n is SvgNode => n.nodeType === 1);
  const edge = nodes.findLastIndex((n) => ["path", "line", "polyline", "polygon"].includes(n.tagName));
  if (edge < 1) return false;
  const marks = nodes
    .slice(0, edge)
    .filter(
      (n) =>
        n.tagName === "circle" &&
        n.getAttribute("fill") === "#ffffff" &&
        n.hasAttribute("stroke-opacity") &&
        n.hasAttribute("stroke-width"),
    );
  if (!marks.length) return false;
  const closed = nodes.filter(
    (n) => n.tagName === "circle" && n.hasAttribute("fill-opacity") && n.getAttribute("fill") !== "none",
  );
  const end = nodes[edge].nextSibling;
  for (const n of marks) {
    // A closed branch meeting an open one includes the common point.
    const dot = closed.find((c) => Math.hypot(num(c, "cx") - num(n, "cx"), num(c, "cy") - num(n, "cy")) < 0.01);
    root.insertBefore(n, end);
    if (dot) root.insertBefore(dot, end);
  }
  return true;
}
export function vectors(
  svg: string,
  width: number,
  targets?: SvgTargets,
  openEnds = false,
  lights?: (Light | undefined)[],
) {
  if (svg.length > 7_500_000) throw Error(tr('수학 도면이 너무 복잡합니다. 곡선이나 음영을 분리하세요.'));
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml"),
    root = doc.documentElement!;
  const lifted = openEnds && liftOpenEnds(root);
  const gradients = lights && lightRegions(root, lights);
  if (lifted || gradients?.size) svg = new XMLSerializer().serializeToString(doc);
  const k = width / numbers(root.getAttribute("viewBox")!)[2];
  const items: VectorShape[] = [],
    labels: Frame[] = [];
  function visit(e: SvgNode, parent: Matrix, style: Style) {
    let m = mul(parent, matrix(e.getAttribute("transform")));
    const gradient = gradients?.get(e);
    const fill = gradient ? undefined : paint(e.getAttribute("fill"), style.fill);
    const stroke = paint(e.getAttribute("stroke"), style.stroke);
    const opacity = style.opacity * num(e, "opacity", 1),
      sw = num(e, "stroke-width", style.sw);
    const z = Math.hypot(m[0], m[1]);
    if (e.tagName === "g" || e.tagName === "svg") {
      if (e.tagName === "svg" && e !== root) {
        const [l, b, w, h] = numbers(e.getAttribute("viewBox")!);
        const a = num(e, "width"),
          v = num(e, "height");
        if (!(w > 0 && h > 0 && a > 0 && v > 0)) return;
        const offset = point(m, 0, 0);
        labels.push({...offset, width: a * z, height: v * z});
        if (targets) {
          const inks = Array.from(e.getElementsByTagName("g")).map((g) => targets.key(g.getAttribute("fill") ?? ""));
          targets.labelColors.push(targets.key(fill ?? "") ?? inks.find(Boolean));
          return;
        }
        // Nested MathJax SVGs have their own font-unit coordinate system.
        const scale = Math.min(a / w, v / h);
        m = mul(m, [scale, 0, 0, scale, (a - scale * w) / 2 - l * scale, (v - scale * h) / 2 - b * scale]);
      }
      for (const child of Array.from(e.childNodes))
        if (child.nodeType === 1) visit(child as SvgNode, m, {fill, stroke, sw, opacity});
      return;
    }
    if (["defs", "desc", "title", "metadata"].includes(e.tagName)) return;
    if (e.tagName === "text") {
      const {x, y} = point(m, num(e, "x"), num(e, "y"));
      const align = e.getAttribute("text-anchor"),
        base = e.getAttribute("dominant-baseline");
      const size = z * num(e, "font-size", 12),
        value = e.textContent ?? "";
      const w = Array.from(value).reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.56) * size, 0);
      labels.push({
        x: x - (align === "middle" ? w / 2 : align === "end" ? w : 0),
        y: y - (base === "hanging" ? 0 : base === "middle" ? size / 2 : size * 0.81),
        width: w,
        height: size,
      });
      if (targets) {
        targets.labelColors.push(targets.key(fill ?? ""));
        return;
      }
      items.push({
        kind: "text",
        x,
        y,
        value,
        size,
        fill,
        align: align === "middle" ? "center" : align === "end" ? "right" : "left",
        baseline:
          base === "hanging"
            ? "top"
            : base === "middle" || base === "central"
              ? "middle"
              : base === "text-after-edge"
                ? "bottom"
                : "alphabetic",
        italic: e.getAttribute("font-style") === "italic",
        angle: (Math.atan2(m[1], m[0]) * 180) / Math.PI,
      });
      return;
    }
    const key = targets && (targets.key(stroke ?? "") ?? targets.key(fill ?? ""));
    if (targets && !key) return;
    if (targets && key && e.tagName === "circle" && targets.key(fill ?? "")) {
      targets.points[key] = point(m, num(e, "cx"), num(e, "cy"));
      return;
    }
    const raw = geometry(e);
    if (!raw) return;
    const path = svgpath(raw);
    if (path.err) throw Error(tr('경로를 해석하지 못했습니다. {0}', path.err.slice(0, 70)));
    const d = path.matrix(m).round(5).toString();
    if (/NaN|Infinity/.test(d)) throw Error(tr('도형 좌표의 범위를 확인하세요.'));
    if (targets && key) {
      targets.paths[key] = (targets.paths[key] ?? "") + d;
      return;
    }
    const fillOpacity = opacity * num(e, "fill-opacity", 1),
      strokeOpacity = opacity * num(e, "stroke-opacity", 1);
    const dash = e.getAttribute("stroke-dasharray");
    items.push({
      kind: "path",
      d,
      ...(gradient && {gradient}),
      fill,
      stroke,
      sw: sw * z,
      ...(fillOpacity !== 1 && {fillOpacity}),
      ...(strokeOpacity !== 1 && {strokeOpacity}),
      ...(dash && dash !== "none" && {dash: numbers(dash).map((v) => v * z)}),
    });
  }
  visit(root, [k, 0, 0, k, 0, 0], {fill: "#000000", sw: 1, opacity: 1});
  return {items, labels, svg};
}
