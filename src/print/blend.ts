import {DOMParser, XMLSerializer, type Element} from "@xmldom/xmldom";

/** The source-over default and the separable and non-separable CSS blend modes. */
export const blendModes = [
  "normal", "multiply", "screen", "overlay", "darken", "lighten",
  "color-dodge", "color-burn", "hard-light", "soft-light", "difference",
  "exclusion", "hue", "saturation", "color", "luminosity",
] as const;

export type BlendMode = typeof blendModes[number];
export const isBlendMode = (s: unknown): s is BlendMode =>
  typeof s === "string" && (blendModes as readonly string[]).includes(s);

// Vega paints a group's blend on its background and sometimes the outline.
// A clip on the outer mark container also isolates the backdrop. Apply the
// mode to that container once, so a layer blends as a single painted object.
// Leave data-driven, non-uniform per-item blend encodings alone.
export function promoteGroupBlends(svg: string): string {
  if (!svg.includes("mix-blend-mode:")) return svg;
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  for (const scope of Array.from(doc.getElementsByTagName("g"))) {
    const cls = scope.getAttribute("class");
    if (!cls?.startsWith("mark-")) continue;
    const group = cls.startsWith("mark-group ");
    const items = Array.from(scope.children);
    if (!items.length) continue;
    const painted = (item: Element) => group ? item.children[0] : item;
    const style = painted(items[0])?.getAttribute("style");
    const mode = style?.match(/^mix-blend-mode: ([a-z-]+);$/)?.[1];
    if (!style || !isBlendMode(mode) || items.some(item => painted(item)?.getAttribute("style") !== style)) continue;
    scope.setAttribute("style", style);
    for (const item of items) {
      painted(item).removeAttribute("style");
      if (group) {
        const outline = item.children[item.children.length - 1];
        if (outline?.getAttribute("class") === "foreground" && outline.getAttribute("style") === style)
          outline.removeAttribute("style");
      }
    }
  }
  return new XMLSerializer().serializeToString(doc);
}

// Keep arbitrary CSS forbidden in the editor. Pass only the enumerated
// single-property declarations through the SVG sanitizer as inert values.
export function sanitizeLayerSVG(svg: string, sanitize: (value: string) => string): string {
  const tagged = svg.replace(/ style="mix-blend-mode: ([a-z-]+);"/g,
    (all, mode) => isBlendMode(mode) ? ' data-kice-blend="' + mode + '"' : all);
  return sanitize(tagged).replace(/ data-kice-blend="([a-z-]+)"/g,
    (_, mode) => isBlendMode(mode) ? ' style="mix-blend-mode: ' + mode + ';"' : "");
}
