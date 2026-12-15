import {displayedCountries} from "./world-scope.js";
import {displayedDivisions} from "./division-index.js";
import {usedCategories} from "./categories/key.js";
import {zoneFill} from "./zones/path.js";
import {trackWidth} from "../graphics/route-stroke.js";
import {coordinateGrid} from "./coordinate-grid.js";
import {pinCircle, pinScaleEntries} from "./pin-scale.js";
import {keyLayout} from "../diagrams/key-geometry.js";
import type {SymbolEntry, SymbolLegendMark} from "../diagrams/key-types.js";
import type {MapObject} from "./map-places.js";
import {binLabel, regionFill} from "./map-regions.js";

type Sample = Omit<SymbolEntry, "id" | "text">;
function patch(fill: string, unit: number): Sample {
  return {symbol: "swatch", size: 24 * unit, height: 14 * unit, strokeWidth: 0.85 * unit, fill};
}

export function makeMapLegend(cx: number, cy: number, unit = 1, entries?: SymbolEntry[]): SymbolLegendMark {
  const legend: SymbolLegendMark = {
    type: "symbolLegend",
    name: "지도 범례",
    x: 0,
    y: 0,
    separator: "",
    indent: 20 * unit,
    fontSize: 16 * unit,
    spacing: 6 * unit,
    frame: {fill: "white", strokeWidth: 0.85 * unit},
    entries: entries?.length
      ? entries
      : [
          {id: "K1", ...patch("#969696", unit), text: "상위 지역"},
          {id: "K2", ...patch("#e4e4e4", unit), text: "하위 지역"},
        ],
  };
  const {box} = keyLayout(legend);
  return {...legend, x: cx - box.x - box.width / 2, y: cy - box.y - box.height / 2};
}

// Build an independent, editable key. Never put a region's answer or a place name
// in a new legend. Only the examiner's explicit class captions are copied.
function samples(m: MapObject, unit: number) {
  const rows: SymbolEntry[] = [];
  const seen = new Set<string>(),
    counts = new Map<string, number>();
  function add(item: Sample, category: string, caption?: string) {
    const key = JSON.stringify(item);
    if (!caption && seen.has(key)) return;
    seen.add(key);
    const rank = (counts.get(category) ?? 0) + 1;
    counts.set(category, rank);
    const label = item.symbol === "capital" && rank === 1 ? "수도" : category + " " + rank;
    rows.push({id: "K" + (rows.length + 1), ...item, text: caption ?? label});
  }
  const plane = m.type === "worldMap" && coordinateGrid(m);
  const classes = plane ? undefined : m.classes;
  if (classes)
    classes.colors.forEach((fill, i) =>
      add(patch(fill, unit), "지역", classes.legend?.labels?.[i] ?? binLabel(classes.breaks, i)),
    );
  const regions = plane
    ? []
    : m.type === "worldMap"
      ? [...displayedCountries(m), ...displayedDivisions(m)]
      : (m.regions ?? []);
  if (!plane && m.categories) {
    const used = usedCategories(m);
    for (const g of m.categories.groups)
      if (used.has(g.id) || m.categories.legend?.includeEmpty)
        add({...patch(g.fill, unit), pattern: structuredClone(g.pattern)}, "지역", g.text);
    if (m.categories.legend?.other) add(patch(m.landFill ?? "#ffffff", unit), "지역", m.categories.legend.other.text);
  }
  for (const r of regions) {
    if (!r.category && r.pattern)
      add(
        {...patch(regionFill(r, m.classes) ?? m.landFill ?? "#ffffff", unit), pattern: structuredClone(r.pattern)},
        "지역",
      );
    else if (!r.category && r.fill) add(patch(r.fill, unit), "지역");
    if (r.radius) add({symbol: "dot", size: r.radius * 2, fill: r.symbolFill ?? "#111111"}, "지점");
  }
  for (const z of m.zones ?? []) {
    const swatch = patch(zoneFill(z), unit);
    if (z.fillOpacity != null && z.fillOpacity < 1) swatch.fillOpacity = z.fillOpacity;
    if (z.mode !== "straight" && !z.pattern) {
      swatch.symbol = "region";
      swatch.height = 13 * unit;
      swatch.strokeWidth = z.strokeWidth ?? (z.stroke ? 1 : 0);
      if (z.stroke) swatch.stroke = z.stroke;
      if (z.dash) swatch.dash = z.dash.slice();
    }
    // The local registration offset differs between disconnected pieces of
    // the same hatch. It is not a separate class in the examiner's key.
    const pattern = z.pattern && structuredClone(z.pattern);
    if (pattern) delete pattern.phase;
    add(pattern ? {...swatch, pattern} : swatch, "영역");
  }
  if (m.pins?.length || m.routes?.length) {
    const ink = m.stroke ?? "#111111";
    if (m.pinScale)
      for (const c of pinScaleEntries(m.pinScale))
        add(
          {symbol: "circle", size: c.radius * 2, fill: c.fill, stroke: ink, strokeWidth: c.strokeWidth},
          "지점",
          c.label,
        );
    for (const p of m.pins ?? []) {
      if (pinCircle(m.pinScale, p)) continue;
      const {symbol = "dot", radius = 5, area} = p;
      if (area) {
        const edge = area.edge ?? "dashed";
        add(
          {
            symbol: "circle",
            size: 14 * unit,
            fill: p.fill ?? (edge === "soft" ? "#777777" : "transparent"),
            stroke: ink,
            strokeWidth: edge === "none" || edge === "soft" ? 0 : (p.strokeWidth ?? 1.8),
            ...(edge === "dashed" && {dash: [5 * unit, 3 * unit]}),
          },
          "분포",
        );
      } else if (symbol === "capital") {
        add(
          {
            symbol,
            size: 2 * radius,
            strokeWidth: p.strokeWidth ?? radius * 0.145,
            fill: p.fill ?? ink,
            stroke: ink,
            coreRatio: p.coreRatio ?? 0.56,
          },
          "수도",
        );
      } else if (symbol !== "none") {
        const fill = p.fill ?? (symbol === "ring" ? "white" : ink);
        const sw = p.strokeWidth ?? (symbol === "ring" ? 1.2 : 0);
        const size = 2 * radius * (symbol === "square" ? Math.SQRT1_2 : 1);
        add(
          symbol === "dot" && !sw
            ? {symbol, size, fill}
            : {
                symbol: symbol === "ring" || symbol === "dot" ? "circle" : symbol,
                size,
                fill,
                stroke: ink,
                strokeWidth: sw,
              },
          "지점",
        );
      }
    }
    for (const row of m.routes ?? []) {
      if (row.boundary) continue;
      add(
        {
          symbol: row.arrow ? "arrow" : "line",
          size: 24 * unit,
          strokeWidth: trackWidth(row),
          ...(row.arrow && {arrow: row.arrow, headSize: row.headSize ?? 8, headWidth: 0.68 * (row.headSize ?? 8)}),
          ...(row.track && {track: row.track, innerRatio: row.innerRatio, tieSpacing: row.tieSpacing}),
          stroke: row.stroke ?? ink,
          ...(row.dash?.length && {dash: [...row.dash]}),
        },
        "경로",
      );
    }
  }
  // Include only a complete, unambiguous numeric series. Never copy arbitrary
  // labels from a map to a student-facing legend.
  const labels = [...regions, ...(m.pins ?? [])].flatMap((q) => (q.card?.badge ? [q.card.badge] : []));
  if (
    labels.length >= 2 &&
    labels.length <= 99 &&
    labels
      .slice()
      .sort((a, b) => Number(a) - Number(b))
      .every((v, i) => v === String(i + 1))
  )
    add({symbol: "sequence", firstBadge: "1", lastBadge: String(labels.length), fill: "#111111"}, "순서", "순서");
  return rows;
}

type Page = {width: number; height: number};
export function legendForMap(m: MapObject, page: Page) {
  const unit = Math.min(page.width / 660, page.height / 353);
  const legend = makeMapLegend(0, 0, unit, samples(m, unit));
  const gap = 8 * unit;
  // If the map spans the page, try a single line below it before
  // falling back to the lower right inside the frame.
  const fits = (x: number, y: number, w: number, h: number) =>
    x >= 0 && y >= 0 && x + w <= page.width && y + h <= page.height;
  for (const horizontal of [false, true]) {
    const {box: b} = keyLayout({...legend, horizontal});
    const candidates = [
      [m.x + m.width + gap, m.y],
      [m.x + (m.width - b.width) / 2, m.y + m.height + gap],
      [m.x - gap - b.width, m.y],
      [m.x + (m.width - b.width) / 2, m.y - b.height - gap],
    ];
    for (const [x, y] of candidates)
      if (fits(x, y, b.width, b.height)) return {...legend, horizontal, x: x - b.x, y: y - b.y};
  }
  const {box: b} = keyLayout(legend);
  const edge = (u: number, v: number, size: number) => Math.max(0, Math.min(u, v) - gap - size);
  return {
    ...legend,
    x: edge(m.x + m.width, page.width, b.width) - b.x,
    y: edge(m.y + m.height, page.height, b.height) - b.y,
  };
}
