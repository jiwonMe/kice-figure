import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync, readdirSync, statSync} from "node:fs";
import {basename, join, resolve} from "node:path";
import {DOMParser, XMLSerializer, type CharacterData, type Element, type Node} from "@xmldom/xmldom";
import {Resvg, type ResvgRenderOptions} from "@resvg/resvg-js";

interface FontFace {
  file: string;
  index: number;
  names: string[];
  style: string;
  weight: number;
  slant: number;
  charset: string;
  ranges?: number[][];
}
interface FontStyle {
  "font-family": string;
  "font-weight": string;
  "font-style": string;
}
interface TextRun extends FontStyle {
  node: CharacterData;
}

const svgNamespace = "http://www.w3.org/2000/svg";

function fontconfig(command: string, args: string[]) {
  try {
    return execFileSync(command, args, {encoding: "utf8", maxBuffer: 96 * 1024 * 1024});
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "ENOENT")
      throw new Error(
        `Install fontconfig (${command}) to verify the font families and glyph coverage for SVG text`
      );
    throw err;
  }
}

const fontExtension = /\.(?:ttf|otf|ttc|otc)$/i;
function fontFiles(input: string): string[] {
  if (!statSync(input).isDirectory()) {
    if (!fontExtension.test(input)) throw new Error(`Expected an OTF, TTF, TTC or OTC font: ${input}`);
    return [resolve(input)];
  }
  return readdirSync(input, {withFileTypes: true})
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .filter((entry) => entry.isDirectory() || fontExtension.test(entry.name))
    .flatMap((entry) => fontFiles(join(input, entry.name)));
}

const normalizeName = (name: string) => name.trim().normalize("NFC").toLowerCase();
const fontFormat = "%{file}\t%{index}\t%{family}\t%{style}\t%{weight}\t%{slant}\t%{charset}\n";
function getFonts(inputs: readonly string[]) {
  const files = [...new Set(inputs.flatMap(fontFiles))];
  if (inputs.length && !files.length) throw new Error("Supplied directories contain no OTF/TTF/TTC/OTC fonts");
  const inventory = files.length
    ? files.map((file) => fontconfig("fc-scan", ["--format", fontFormat, file])).join("")
    : fontconfig("fc-list", ["--format", fontFormat]);
  const faces: FontFace[] = inventory
    .trimEnd()
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [file, index, names, style, weight, slant, charset] = line.split("\t");
      return {
        file,
        index: Number(index),
        names: names.split(","),
        style,
        weight: parseFloat(weight),
        slant: Number(slant),
        charset
      };
    })
    .filter((face) => face.index < 0x10000 && fontExtension.test(face.file));
  // Fontconfig's system list has no defined ordering. Static faces precede variable defaults with an unspecified weight.
  faces.sort((a, b) => a.file.localeCompare(b.file, "en") || a.index - b.index);
  const byFamily = new Map<string, FontFace[]>();
  for (const face of faces)
    for (const name of face.names) {
      const key = normalizeName(name);
      const family = byFamily.get(key);
      if (family) family.push(face);
      else byFamily.set(key, [face]);
    }
  return {faces, byFamily};
}

function covers(face: FontFace, grapheme: string) {
  const ranges = face.ranges ??= face.charset.split(" ").map((range) => range.split("-").map((s) => parseInt(s, 16)));
  return [...grapheme].every((char) => {
    if (/[\s\p{Default_Ignorable_Code_Point}]/u.test(char)) return true;
    const cp = char.codePointAt(0)!;
    return ranges.some(([start, end = start]) => cp >= start && cp <= end);
  });
}

const generic = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui"]);
const fcWeights = [0, 40, 50, 80, 100, 180, 200, 205, 210];
function styleDistance(face: FontFace, weight: string, style: string) {
  const css = weight === "bold" ? 700 : Number(weight) || 400;
  const wantedWeight = fcWeights[Math.max(0, Math.min(8, Math.round(css / 100) - 1))];
  return (
    Number((face.slant !== 0) !== (style === "italic" || style === "oblique")) * 1000 +
    Math.abs((Number.isFinite(face.weight) ? face.weight : 80) - wantedWeight)
  );
}

function textRuns(node: Node, inherited: FontStyle, runs: TextRun[], inText = false): void {
  if (node.nodeType === 3 || node.nodeType === 4) {
    const text = node as CharacterData;
    if (inText && text.data.trim()) runs.push({node: text, ...inherited});
    return;
  }
  if (node.nodeType !== 1) return;
  const element = node as Element;
  if (element.localName === "title" || element.localName === "desc") return;
  const props = {...inherited};
  const inline = Object.fromEntries(
    (element.getAttribute("style") || "")
      .split(";")
      .filter(Boolean)
      .map((part) => {
        const at = part.indexOf(":");
        return [part.slice(0, at).trim(), part.slice(at + 1).trim()] as const;
      })
  );
  for (const key of ["font-family", "font-weight", "font-style"] as const) {
    const value = inline[key] || element.getAttribute(key);
    if (value && value !== "inherit") props[key] = value;
  }
  for (const child of element.childNodes) textRuns(child, props, runs, inText || element.localName === "text");
}

export function prepareFonts(source: string, inputs: readonly string[]) {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const runs: TextRun[] = [];
  if (!doc.documentElement) throw new Error("SVG document has no root element");
  textRuns(doc.documentElement, {"font-family": "sans-serif", "font-weight": "400", "font-style": "normal"}, runs);
  if (!runs.length) return {source, verified: source, files: [], report: [], genericFamilies: {}};
  // Input is an exported figure with presentation attributes or inline font properties.
  for (const style of doc.getElementsByTagName("style")) {
    if (/\bfont(?:-family|-weight|-style)?\s*:/i.test((style.textContent ?? "").replace(/@font-face\s*\{[^}]*\}/gi, ""))) {
      throw new Error(
        "Put SVG font declarations on the text elements or their parents before comparing a stylesheet-driven figure"
      );
    }
  }
  const {faces, byFamily} = getFonts(inputs);
  const selected = new Map<FontFace, {requests: Set<string>; glyphs: Set<string>}>();
  const lists = new Map<string, FontFace[]>();
  const generics = new Map<string, string>();
  const genericFamilies: NonNullable<ResvgRenderOptions["font"]> = {};
  const genericOptions: Record<string, "sansSerifFamily" | "serifFamily" | "monospaceFamily" | "fantasyFamily" | "cursiveFamily" | "defaultFontFamily"> = {
    "sans-serif": "sansSerifFamily",
    serif: "serifFamily",
    monospace: "monospaceFamily",
    fantasy: "fantasyFamily",
    cursive: "cursiveFamily",
    "system-ui": "defaultFontFamily"
  };
  const segmenter = new Intl.Segmenter("ko", {granularity: "grapheme"});
  for (const run of runs) {
    const family = run["font-family"],
      weight = run["font-weight"],
      style = run["font-style"];
    const key = JSON.stringify([family, weight, style]);
    let candidates = lists.get(key);
    if (!candidates) {
      const stack = family.split(",").map((s) => normalizeName(s.replace(/["']/g, "")));
      const named = stack.filter((name) => !generic.has(name));
      candidates = named.flatMap((name) =>
        [...(byFamily.get(name) || [])].sort(
          (a, b) => styleDistance(a, weight, style) - styleDistance(b, weight, style)
        )
      );
      if (!named.length) {
        if (inputs.length) candidates = [...faces];
        else {
          const name = stack[0];
          if (!generics.has(name))
            generics.set(name, normalizeName(fontconfig("fc-match", ["-f", "%{family[0]}", name + ":lang=ko"])));
          candidates = [...(byFamily.get(generics.get(name)!) || [])];
        }
        candidates.sort((a, b) => styleDistance(a, weight, style) - styleDistance(b, weight, style));
      }
      if (!candidates.length)
        throw new Error(
          `No matching named font for "${family}". Supply a font file/directory containing a declared face.`
        );
      if (!named.length) genericFamilies[genericOptions[stack[0]]] = candidates[0].names[0];
      lists.set(key, candidates);
    }
    const chunks: {face: FontFace; text: string}[] = [];
    for (const {segment} of segmenter.segment(run.node.data)) {
      const face = candidates.find((f) => covers(f, segment));
      if (!face)
        throw new Error(
          `No declared face covers "${segment}" (${[...segment].map((s) => "U+" + s.codePointAt(0)!.toString(16)).join(" ")}) in "${family}"`
        );
      const last = chunks.at(-1);
      if (last?.face === face) last.text += segment;
      else chunks.push({face, text: segment});
    }
    // Pin the family selected for each shaped run; resvg receives only the reported font files.
    const parent = run.node.parentNode!;
    for (const {face, text} of chunks) {
      const span = doc.createElementNS(svgNamespace, "tspan");
      span.setAttribute("font-family", face.names[0]);
      span.appendChild(doc.createTextNode(text));
      parent.insertBefore(span, run.node);
      let usage = selected.get(face);
      if (!usage) {
        usage = {requests: new Set(), glyphs: new Set()};
        selected.set(face, usage);
      }
      usage.requests.add(family);
      for (const {segment} of segmenter.segment(text)) {
        if (!/^[\s\p{Default_Ignorable_Code_Point}]+$/u.test(segment)) usage.glyphs.add(segment);
      }
    }
    parent.removeChild(run.node);
  }
  const files = [...new Set([...selected.keys()].map((f) => f.file))];
  const hashes = new Map(
    files.map((file) => [file, createHash("sha256").update(readFileSync(file)).digest("hex")])
  );
  const report = [...selected].map(([f, {requests, glyphs}]) => {
    verifyOutlines(f, glyphs);
    return {
      family: f.names[0],
      style: f.style,
      faceIndex: f.index,
      verifiedGraphemes: glyphs.size,
      file: basename(f.file).normalize("NFC"),
      sha256: hashes.get(f.file),
      requested: [...requests].sort()
    };
  });
  return {source, verified: new XMLSerializer().serializeToString(doc), files, report, genericFamilies};
}

function verifyOutlines(face: FontFace, glyphs: Set<string>) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"/>',
    "image/svg+xml"
  );
  const chars = [...glyphs];
  chars.forEach((text, index) => {
    const mark = doc.createElementNS(svgNamespace, "text");
    mark.setAttribute("id", "probe" + index);
    mark.setAttribute("x", "16");
    mark.setAttribute("y", "64");
    mark.setAttribute("font-size", "36");
    mark.setAttribute("font-family", face.names[0]);
    mark.appendChild(doc.createTextNode(text));
    doc.documentElement!.appendChild(mark);
  });
  const options = {font: {loadSystemFonts: false, fontFiles: [face.file]}};
  const paths = new Resvg(new XMLSerializer().serializeToString(doc), options).toString();
  const outlines = parser.parseFromString(paths, "image/svg+xml");
  chars.forEach((text, index) => {
    if (!outlines.getElementById("probe" + index)?.getElementsByTagName("path").length) {
      throw new Error(`resvg produced no outline for "${text}" with ${face.names[0]} (${basename(face.file)})`);
    }
  });
}
