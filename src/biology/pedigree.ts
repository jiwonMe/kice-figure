import {DiagramPainter} from "../graphics/diagram.js";
import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";

export interface PedigreeSymbol {
  id: string;
  shape: "square" | "circle";
  pattern: "plain" | "hatch" | "grid" | "gray";
  title: string;
  /** Number of divisions across the symbol. */
  divisions?: number;
}
export interface PedigreeMember {
  id: string;
  x: number;
  /** Zero-based row index into generations. */
  generation: number;
  symbol?: string;
  /** Printed below a known symbol, or on the row for unknown members. */
  label: string;
}
export interface PedigreeFamily {
  parents: [string, string];
  children: string[];
  /** Branch height as a fraction of the distance to the children's row. */
  branch?: number;
}
export interface PedigreeMark extends DiagramPoint {
  type: "pedigree";
  annotations?: DiagramAnnotation[];
  name?: string;
  size: number;
  generations: number[];
  members: PedigreeMember[];
  families: PedigreeFamily[];
  symbols: PedigreeSymbol[];
  legend?: DiagramPoint & {size?: number; fontSize?: number; rowHeight?: number; gap?: number};
  fontSize?: number;
  labelGap?: number;
  strokeWidth?: number;
  gray?: string;
}

export function pedigreeLayout(mark: PedigreeMark) {
  const {generations} = mark;
  if (generations.some((v, i) => i && v <= generations[i - 1]))
    throw new RangeError("pedigree generations must run from top to bottom");
  const symbols = new Map(mark.symbols.map((s) => [s.id, s]));
  const members = new Map(mark.members.map((m) => [m.id, m]));
  if (symbols.size !== mark.symbols.length || members.size !== mark.members.length)
    throw new TypeError("Duplicate pedigree member or symbol ID");
  for (const m of mark.members) {
    if (m.symbol && !symbols.has(m.symbol)) throw new TypeError("Unknown pedigree symbol: " + m.symbol);
    if (!m.symbol && !m.label.trim()) throw new TypeError("A pedigree member needs a symbol or label: " + m.id);
    if (generations[m.generation] === undefined) throw new RangeError("Unknown pedigree generation for " + m.id);
  }
  function find(id: string) {
    const m = members.get(id);
    if (!m) throw new TypeError("Unknown pedigree member: " + id);
    return m;
  }
  const hasParents = new Set<string>();
  const pairs = new Set<string>();
  return mark.families.map(({parents, children, branch = 0.6}) => {
    const [a, b] = parents.map(find);
    const key = JSON.stringify([...parents].sort());
    if (a === b || a.generation !== b.generation || pairs.has(key))
      throw new TypeError("Each pedigree couple must be distinct and in one generation");
    pairs.add(key);
    const row = a.generation + 1;
    const xs = children.map((id) => {
      const child = find(id);
      if (child.generation !== row || hasParents.has(id))
        throw new TypeError("A pedigree child must belong to one family in the next generation: " + id);
      hasParents.add(id);
      return child.x;
    });
    const y = generations[a.generation],
      nextY = generations[row] ?? y;
    // A lone child can attach directly anywhere in the clear span between parents.
    const clear = mark.size / 2;
    const x =
      xs.length === 1 && xs[0] > Math.min(a.x, b.x) + clear && xs[0] < Math.max(a.x, b.x) - clear
        ? xs[0]
        : (a.x + b.x) / 2;
    return {x, y, left: a.x, right: b.x, xs, nextY, branchY: y + (nextY - y) * branch};
  });
}

// Clip pattern strokes analytically at the square or disk, including small legend keys.
function drawSymbol(p: DiagramPainter, s: PedigreeSymbol, x: number, y: number, size: number, gray: string) {
  const r = size / 2,
    round = s.shape === "circle";
  const fill = s.pattern === "gray" ? gray : "white";
  if (round) p.circle(x, y, r, p.strokeWidth, fill);
  else p.rect(x - r, y - r, size, size, p.strokeWidth, fill);
  const n = s.divisions ?? 4;
  const weight = Math.min(p.strokeWidth * 0.8, (size / n) * 0.18);
  let d = "";
  if (s.pattern === "grid") {
    for (let i = 1; i < n; i++) {
      const a = r * ((2 * i) / n - 1);
      const half = round ? Math.sqrt(r * r - a * a) : r;
      d += `M${x + a},${y - half}v${2 * half}M${x - half},${y + a}h${2 * half}`;
    }
  } else if (s.pattern === "hatch") {
    for (let i = 1 - n; i < n; i++) {
      const a = (r * i) / n;
      if (round && a * a * 2 >= r * r) continue;
      const half = round ? Math.sqrt((r * r) / 2 - a * a) : r - Math.abs(a);
      d += `M${x + a - half},${y + a + half}l${2 * half},${-2 * half}`;
    }
  }
  if (d) p.path(d, weight);
}

export function pedigree(mark: PedigreeMark) {
  const {size, fontSize = size * 0.7, gray = "#d6d6d6"} = mark;
  const p = new DiagramPainter(mark.strokeWidth ?? size * 0.03);
  for (const {left, right, x, y, branchY, nextY, xs} of pedigreeLayout(mark)) {
    p.line(left, y, right, y);
    if (!xs.length) continue;
    p.line(x, y, x, branchY);
    p.line(Math.min(x, ...xs), branchY, Math.max(x, ...xs), branchY);
    for (const cx of xs) p.line(cx, branchY, cx, nextY);
  }
  const symbols = new Map(mark.symbols.map((s) => [s.id, s]));
  for (const m of mark.members) {
    const y = mark.generations[m.generation];
    if (m.symbol) {
      drawSymbol(p, symbols.get(m.symbol)!, m.x, y, size, gray);
      p.text(m.x, y + size / 2 + (mark.labelGap ?? fontSize * 0.6), m.label, {fontSize}, m, "label");
    } else {
      // Keep an unknown person's sex and phenotype unspecified.
      const code = m.label.codePointAt(0)!;
      p.circle(m.x, y, fontSize * 0.57, 0, "white");
      if (m.label.length === 1 && code >= 0x24d0 && code <= 0x24e9) {
        p.circle(m.x, y, fontSize * 0.45, p.strokeWidth * 0.88, "white");
        p.text(m.x, y - fontSize * 0.07, String.fromCharCode(97 + code - 0x24d0), {fontSize}, m, "label");
      } else p.text(m.x, y, m.label, {fontSize}, m, "label");
    }
  }
  if (mark.legend) {
    const {
      x,
      y,
      size: key = size * 0.67,
      fontSize: fs = key * 0.8,
      rowHeight = key * 1.4,
      gap = key * 0.28,
    } = mark.legend;
    mark.symbols
      .filter((s) => s.title)
      .forEach((s, i) => {
        drawSymbol(p, s, x, y + i * rowHeight, key, gray);
        p.text(x + key / 2 + gap, y + i * rowHeight, s.title, {fontSize: fs, align: "left"}, s, "title");
      });
  }
  p.annotate(mark.annotations, 1);
  return p.group(mark);
}
