import type {Clade, CladogramMark, LocusTrackMark, SarcomereMark} from "./living-types.js";

export function filamentLayout(m: SarcomereMark) {
  const {width, height, rows = 5, thin, thick, fontSize: fs = 27} = m;
  const a = width * thin,
    halfThick = (width * thick) / 2,
    spacing = height / (rows - 1);
  const gap = m.dimensionGap ?? fs * 0.46,
    separated = m.measure === "filament",
    bands = m.measure === "bands",
    // The H zone is the portion of the A band without any thin filaments.
    hWidth = Math.max(0, Math.min(width - 2 * a, 2 * halfThick));
  return {
    fs,
    width,
    height,
    rows,
    spacing,
    thinEnd: a,
    halfThick,
    thickStart: width / 2 - halfThick,
    thickEnd: width / 2 + halfThick,
    gap,
    separated,
    bands,
    hWidth,
    upper: -gap - (separated || (bands && hWidth > 0) ? fs * 1.48 : 0),
    lower: height + gap,
  };
}

export function locusLayout(m: LocusTrackMark) {
  const {x, y, width, rowHeight: h, rowGap: gap = h * 0.26, fontSize: fs = h * 0.72, siteLayout: l, promoter} = m;
  const columns = new Map(m.sites.map((name, i) => [name, l.start + i * l.pitch]));
  if (columns.size !== m.sites.length) throw new TypeError("locusTrack site names must be distinct");
  if (
    l.width <= 0 ||
    (columns.size > 1 && l.pitch < l.width) ||
    l.start + (columns.size - 1) * l.pitch + l.width > promoter.start + 1e-12 ||
    promoter.end <= promoter.start
  )
    throw new RangeError("locusTrack sites must be disjoint and precede the promoter");
  if (promoter.end >= 1) throw new RangeError("locusTrack needs room for the gene after the promoter");
  const height = h * m.rows.length + gap * (m.rows.length - 1);
  const rows = m.rows.map((q, i) => {
    const top = i * (h + gap);
    const sites = q.sites.map((key) => {
      const at = columns.get(key);
      if (at === undefined) throw TypeError("locusTrack references an unknown site: " + key);
      return {key, start: at, end: at + l.width};
    });
    return {q, top, mid: top + h / 2, sites};
  });
  return {x, y, fs, h, width, height, gap, columns, rows};
}
export type CladeSite = {
  key: string; path: number[]; value: Clade; from: number; to: number; x: number; y: number; level: number;
};

// Retain the original binary keys (e.g. "010"). Brackets distinguish a single
// two-digit child index from nested indices. Editors use path for JSON updates.
export function cladeKey(path: number[]) {
  return path.map(i => i < 10 ? String(i) : "[" + i + "]").join("");
}

export function cladeLayout(m: CladogramMark) {
  const {tree, width, height, fontSize: fs = 24, stem = height * 0.45, labelGap = 6} = m;
  const tips: CladeSite[] = [],
    sites: CladeSite[] = [],
    branches: {child: CladeSite; parent: CladeSite}[] = [];
  const horizontal = m.layout === "horizontal";
  function visit(value: Clade, path: number[]): CladeSite {
    const q = {key: cladeKey(path), path, value, from: tips.length, to: tips.length, x: 0, y: tips.length, level: 0};
    sites.push(q);
    if (typeof value === "string") tips.push(q);
    else {
      if (value.length < 2) throw new RangeError("cladogram needs at least two descendants for each split");
      const children = value.map((v, i) => visit(v, [...path, i]));
      for (const child of children) {
        q.level = Math.max(q.level, child.level + 1);
        branches.push({child, parent: q});
      }
      const last = children[children.length - 1];
      q.to = last.to;
      q.y = (children[0].y + last.y) / 2;
    }
    return q;
  }
  const root = visit(tree, []);
  const intervals = tips.length - 1;
  for (const q of sites) {
    if (horizontal) {
      // Lay out by topology only, not by divergence time. A multifurcation
      // gets a single shared vertical junction, without extra ancestors.
      q.x = width * (root.level - q.level) / root.level;
      q.y = q.y * height / intervals;
    } else {
      q.x = ((q.from + q.to) * width) / (2 * intervals);
      q.y = ((q.to - q.from) * height) / intervals;
    }
  }
  return {root, sites, tips, branches, fs, stem, labelGap, horizontal};
}
