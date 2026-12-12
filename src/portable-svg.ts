import {Resvg, type ResvgRenderOptions} from "@resvg/resvg-js";
import {DOMParser, XMLSerializer, type Element, type Node} from "@xmldom/xmldom";
import {prepareFonts} from "./export-fonts.js";

const svgNamespace = "http://www.w3.org/2000/svg";
const serialize = (node: Node) => new XMLSerializer().serializeToString(node);

function property(element: Element, name: string) {
  const style = element.getAttribute("style") ?? "";
  return style.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, "i"))?.[1].trim() ??
    element.getAttribute(name);
}

function hiddenVisibility(element: Element) {
  for (let parent: Element | null = element; parent; parent = parent.parentElement) {
    const value = property(parent, "visibility");
    if (value && value !== "inherit") return value === "hidden" || value === "collapse";
  }
  return false;
}

function unpainted(element: Element) {
  for (let parent: Element | null = element; parent; parent = parent.parentElement) {
    const opacity = property(parent, "opacity");
    if (property(parent, "display") === "none" || (opacity && Number(opacity.replace(/%$/, "")) === 0)) return true;
  }
  // A tspan can override inherited visibility (and must keep its place in the shaped line).
  return hiddenVisibility(element) &&
    !Array.from(element.getElementsByTagName("*")).some(child => property(child, "visibility") === "visible");
}

function labelContent(node: Node): string {
  if (node.nodeType === 3 || node.nodeType === 4) return node.nodeValue ?? "";
  if (node.nodeType !== 1) return "";
  const element = node as Element;
  if (element.localName === "title" || element.localName === "desc") return "";
  return Array.from(node.childNodes, labelContent).join("");
}

// resvg retains element IDs on the groups of glyph paths it shapes. Keep the rest of the
// original SVG tree so accessibility, chart geometry, clipping and paint order survive export.
function identifyLabels(source: string) {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const texts = Array.from(doc.getElementsByTagNameNS(svgNamespace, "text"));
  const labels: {text: Element; key: string; originalId: boolean; name: string}[] = [];
  let serial = 0;
  for (const text of texts) {
    const name = labelContent(text);
    if (unpainted(text) || /^[\s\p{Default_Ignorable_Code_Point}]*$/u.test(name)) {
      text.parentNode!.removeChild(text);
      continue;
    }
    let key = text.getAttribute("id") || "";
    const originalId = Boolean(key);
    if (!originalId) {
      do {
        key = "kice-outline-" + serial++;
      } while (doc.getElementById(key));
      text.setAttribute("id", key);
    }
    labels.push({text, key, originalId, name});
  }
  return {doc, labels, source: texts.length ? serialize(doc) : source};
}

const textOnlyAttribute = /^(?:x|y|dx|dy|rotate|textLength|lengthAdjust|font(?:-.*)?|text-anchor|letter-spacing|word-spacing|dominant-baseline|alignment-baseline|baseline-shift)$/;

function outlineLabels(scene: ReturnType<typeof identifyLabels>, serialized: string) {
  const outlines = new DOMParser().parseFromString(serialized, "image/svg+xml");
  for (const {text, key, originalId, name} of scene.labels) {
    const shaped = outlines.getElementById(key);
    if (!shaped?.getElementsByTagName("path").length)
      throw new Error(`resvg produced no glyph paths for label "${name}"`);
    const group = scene.doc.createElementNS(svgNamespace, "g");
    for (const attr of text.attributes) {
      if ((attr.name === "id" && !originalId) || textOnlyAttribute.test(attr.name)) continue;
      group.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
    }
    if (!group.hasAttribute("role")) group.setAttribute("role", "img");
    if (!group.hasAttribute("aria-label") && !group.hasAttribute("aria-labelledby")) group.setAttribute("aria-label", name);
    for (const el of text.children) {
      if (el.localName === "title" || el.localName === "desc") group.appendChild(el.cloneNode(true));
    }
    const overrideVisibility = hiddenVisibility(text);
    for (const child of shaped.children) {
      const glyphs = scene.doc.importNode(child, true);
      // resvg writes hidden runs explicitly. Its visible runs can override a hidden ancestor.
      if (overrideVisibility && !glyphs.hasAttribute("visibility")) glyphs.setAttribute("visibility", "visible");
      group.appendChild(glyphs);
    }
    text.parentNode!.replaceChild(group, text);
  }
  return serialize(scene.doc);
}

// Re-parsing glyph coordinates can shift coverage on a few antialiased edge pixels.
// Filters can spread those differences; require the native vector roundtrip to agree in that case.
function verifyPathRaster(original: Buffer, paths: Buffer, nativeVectorPixels: () => Buffer) {
  let changed = 0;
  const mismatch = "The exported glyph paths do not reproduce the verified text rendering";
  for (let i = 0; i < original.length; i += 4) {
    if (original.readUInt32LE(i) === paths.readUInt32LE(i)) continue;
    changed++;
    for (let channel = i; channel < i + 4; ++channel) {
      if (Math.abs(original[channel] - paths[channel]) > 64) throw new Error(mismatch);
    }
  }
  if (changed > Math.max(1, original.length / 4_000) && !paths.equals(nativeVectorPixels()))
    throw new Error(mismatch);
}

/** Render a KICE figure with its verified export fonts and produce the same figure as portable glyph paths. */
export function renderPortableSVG(source: string, fontInputs: readonly string[] = [], background?: string) {
  const scene = identifyLabels(source);
  const prepared = prepareFonts(scene.source, fontInputs);
  const options: ResvgRenderOptions = {
    background,
    font: {loadSystemFonts: false, fontFiles: prepared.files, ...prepared.genericFamilies}
  };
  const renderer = new Resvg(scene.source, options);
  let rendered = renderer.render();
  if (prepared.files.length && !rendered.pixels.equals(new Resvg(prepared.verified, options).render().pixels)) {
    throw new Error(
      "The original SVG renders differently with its verified font families named explicitly. Check the font stack and fallback coverage."
    );
  }
  let svg = scene.source;
  if (scene.labels.length) {
    const serialized = renderer.toString();
    svg = outlineLabels(scene, serialized);
    const noFonts = {background, font: {loadSystemFonts: false}};
    const portable = new Resvg(svg, noFonts).render();
    const original = rendered.pixels;
    const paths = portable.pixels;
    if (!original.equals(paths)) {
      verifyPathRaster(original, paths, () => new Resvg(serialized, noFonts).render().pixels);
    }
    rendered = portable;
  }
  return {svg, rendered, fonts: prepared.report, files: prepared.files};
}

/** Export an SVG with outlined labels. Font files or directories are used only when creating the paths. */
export function portableSVG(svg: string, fontInputs: readonly string[] = []): string {
  return renderPortableSVG(svg, fontInputs).svg;
}
