import type {Clade, CladogramMark, LocusTrackMark, SarcomereMark} from "./living-types.js";

export function filamentLayout(m: SarcomereMark) {
  const {width, height, rows = 5, thin, thick, fontSize: fs = 27} = m;
  const a = width * thin,
    halfThick = (width * thick) / 2,
    spacing = height / (rows - 1);
  const gap = m.dimensionGap ?? fs * 0.46,
    separated = m.measure === "filament";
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
    upper: -gap - (separated ? fs * 1.48 : 0),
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
export type CladeSite = {key: string; value: Clade; from: number; to: number; x: number; y: number};
export function cladeLayout(m: CladogramMark) {
  const {tree, width, height, fontSize: fs = 24, stem = height * 0.45, labelGap = 6} = m;
  const tips: CladeSite[] = [],
    sites: CladeSite[] = [],
    branches: {child: CladeSite; parent: CladeSite}[] = [];
  // Equal-slope branches meet halfway between the two outermost descendants.
  function visit(value: Clade, key: string): CladeSite {
    const q = {key, value, from: tips.length, to: tips.length, x: 0, y: 0};
    sites.push(q);
    if (typeof value === "string") tips.push(q);
    else {
      const left = visit(value[0], key + "0"),
        right = visit(value[1], key + "1");
      q.to = right.to;
      branches.push({child: left, parent: q}, {child: right, parent: q});
    }
    return q;
  }
  const root = visit(tree, "");
  const intervals = tips.length - 1;
  for (const q of sites) {
    q.x = ((q.from + q.to) * width) / (2 * intervals);
    q.y = ((q.to - q.from) * height) / intervals;
  }
  return {root, sites, tips, branches, fs, stem, labelGap};
}
