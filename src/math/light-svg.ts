import type {Element as SvgNode} from "@xmldom/xmldom";
import type {RadialGradient} from "vega";
import type {Light} from "./lighting.js";

const ns = "http://www.w3.org/2000/svg";

/** DOM and Vega receive identical numeric stops. The only paint read
 * from the engine is an RGB hex fill, never a URL or authored markup. */
export function lightRegions(root: SvgNode, lights: (Light | undefined)[]) {
  const regions = Array.from(root.childNodes).filter(
    (c): c is SvgNode =>
      c.nodeType === 1 && (c as SvgNode).tagName === "path" && (c as SvgNode).getAttribute("fill-rule") === "evenodd",
  );
  const paints = new Map<SvgNode, RadialGradient>();
  // Unknown exporter version or layout: preserve the flat print ink.
  if (regions.length !== lights.length) return paints;
  const doc = root.ownerDocument!;
  const defs = doc.createElementNS(ns, "defs");
  for (const [i, path] of regions.entries()) {
    const light = lights[i];
    const color = path.getAttribute("fill");
    if (!light || !color || !/^#[0-9a-f]{6}$/i.test(color)) continue;
    const {x, y, radius} = light;
    const stops = [
      {offset: 0, color: "#ffffff"},
      {offset: 1, color},
    ];
    const id = "mathLight" + i;
    const gradient = doc.createElementNS(ns, "radialGradient");
    for (const [key, value] of Object.entries({id, cx: x, cy: y, r: radius})) gradient.setAttribute(key, String(value));
    for (const stop of stops) {
      const node = doc.createElementNS(ns, "stop");
      node.setAttribute("offset", String(stop.offset));
      node.setAttribute("stop-color", stop.color);
      gradient.appendChild(node);
    }
    defs.appendChild(gradient);
    paints.set(path, {gradient: "radial", x1: x, y1: y, r1: 0, x2: x, y2: y, r2: radius, stops});
    path.setAttribute("fill", "url(#" + id + ")");
  }
  if (paints.size) root.insertBefore(defs, root.firstChild);
  return paints;
}
