import type {Element} from "@xmldom/xmldom";
import type {TextMeasurementItem} from "vega";

type Measure = (item: TextMeasurementItem, text: string, trackingPx: number) => number;
const coordinate = (n: number) => String(Number(n.toFixed(6)));

/**
 * Keep chemical indices, powers and their following baseline glyphs editable in
 * SVG readers that ignore positioning and font-size on tspan. The parent group
 * keeps Vega's anchor transform, including rotation and print compression.
 */
export function positionScriptRuns(line: Element, measure: Measure): void {
  const spans = Array.from(line.children);
  if (!spans.some(s => s.getAttribute("font-size")?.endsWith("%") && s.hasAttribute("baseline-shift"))) return;

  const doc = line.ownerDocument!;
  const ns = line.namespaceURI!;
  const size = parseFloat(line.getAttribute("font-size") || "11");
  const baseline = Number(line.getAttribute("y") || 0) + Number(line.getAttribute("dy") || 0);
  const anchorX = Number(line.getAttribute("x") || 0) + Number(line.getAttribute("dx") || 0);
  const anchor = line.getAttribute("text-anchor");
  const group = doc.createElementNS(ns, "g");
  for (const attr of Array.from(line.attributes)) {
    if (!["x", "y", "dx", "dy", "text-anchor"].includes(attr.name)) {
      group.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
    }
  }
  const runs = spans.map(span => {
    const content = span.textContent ?? "";
    const scale = parseFloat(span.getAttribute("font-size") || "100") / 100;
    const fontSize = size * scale;
    const tracking = parseFloat(span.getAttribute("letter-spacing") || "0") * fontSize;
    const font = span.getAttribute("font-family") || line.getAttribute("font-family") || "sans-serif";
    const style = span.getAttribute("font-style") || line.getAttribute("font-style");
    const weight = line.getAttribute("font-weight");
    const item: TextMeasurementItem = {font, fontSize,
      ...(style && {fontStyle: style}), ...(weight && {fontWeight: weight as TextMeasurementItem["fontWeight"]})};
    const advance = measure(item, content, tracking);
    const shift = parseFloat(span.getAttribute("baseline-shift") || "0") * fontSize;
    return {span, content, advance, fontSize, shift, tracking};
  });

  // SVG anchoring omits the tracking following the final glyph.
  const width = runs.reduce((sum, run) => sum + run.advance, 0) - runs.at(-1)!.tracking;
  let x = anchorX - (anchor === "middle" ? width / 2 : anchor === "end" ? width : 0);
  for (const {span, content, advance, fontSize, shift} of runs) {
    const text = doc.createElementNS(ns, "text");
    for (const attr of Array.from(span.attributes)) {
      if (attr.name !== "baseline-shift" && attr.name !== "font-size") text.setAttribute(attr.name, attr.value);
    }
    text.setAttribute("x", coordinate(x));
    text.setAttribute("y", coordinate(baseline - shift));
    text.setAttribute("font-size", coordinate(fontSize) + "px");
    text.setAttribute("text-anchor", "start");
    if (/^\s|\s$/u.test(content)) text.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    text.textContent = content;
    group.appendChild(text);
    x += advance;
  }
  line.parentNode!.replaceChild(group, line);
}
