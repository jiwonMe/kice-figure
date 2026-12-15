import {displayedDivisions} from "../division-index.js";
import type {MapObject} from "../map-places.js";
import type {SymbolEntry, SymbolLegendMark} from "../../diagrams/key-types.js";
import {keyLayout} from "../../diagrams/key-geometry.js";
import {symbolLegend} from "../../diagrams/key.js";
import {withTextOrigin} from "../../print/text-source.js";
import type {CategoryLegend, MapCategory} from "./model.js";

export const categoryFont = (m: MapObject) =>
  m.categories?.legend?.fontSize ?? (m.fontSize ?? (m.type === "koreaMap" ? 18 : 24)) * 0.8;
export function usedCategories(m: MapObject) {
  const visible =
    m.type === "koreaMap"
      ? [
          ...(m.regions ?? []).filter(
            (r) =>
              (!m.include || m.include.includes(r.id)) &&
              (!m.province || r.id.startsWith(m.province)) &&
              (!m.provinces?.length || m.provinces.includes(r.id.slice(0, 2))),
          ),
          ...(m.districtView?.regions ?? []),
        ]
      : [
          ...(m.divisions?.isolate ? [] : (m.countries ?? []).filter((r) => !m.include || m.include.includes(r.id))),
          ...displayedDivisions(m),
        ];
  return new Set(visible.flatMap((r) => (r.category ? [r.category] : [])));
}
export function categoryEntry(g: MapCategory, style: CategoryLegend, size: number): SymbolEntry {
  return withTextOrigin(g, {
    symbol: "swatch",
    id: g.id,
    text: g.text,
    fill: g.fill,
    pattern: g.pattern,
    size: style.swatchWidth ?? size * 1.35,
    height: style.swatchHeight ?? size * 0.85,
    strokeWidth: size * 0.057,
  });
}
/** Use the same swatch renderer and text paths for a connected map key and
 * for a standalone key. Only explicit captions reach the printed page. */
export function categoryKey(m: MapObject) {
  const set = m.categories,
    style = set?.legend;
  if (!style) return;
  const used = usedCategories(m),
    fs = categoryFont(m);
  const entries = set.groups
    .filter((g) => style.includeEmpty || used.has(g.id))
    .map((g) => categoryEntry(g, style, fs));
  if (style.other) {
    let id = "_other";
    while (set.groups.some((g) => g.id === id)) id += "_";
    entries.push(
      categoryEntry(
        withTextOrigin(style.other, {id, text: style.other.text, fill: m.landFill ?? "#ffffff"}),
        style,
        fs,
      ),
    );
  }
  if (!entries.length) return;
  const key: SymbolLegendMark = withTextOrigin(style, {
    type: "symbolLegend",
    x: 0,
    y: 0,
    entries,
    fontSize: fs,
    title: style.title,
    horizontal: style.horizontal,
    spacing: style.spacing ?? fs * (style.horizontal ? 0.96 : 0.36),
    separator: "",
    indent: (style.swatchWidth ?? fs * 1.35) / 2 + fs * 0.36,
    frame: style.frame ? {strokeWidth: fs * 0.06, paddingX: fs * 0.62, paddingY: fs * 0.45, fill: "white"} : undefined,
  });
  const layout = keyLayout(key);
  key.x = style.x - layout.box.x;
  key.y = style.y - layout.box.y;
  return {key, layout, box: {...layout.box, x: style.x, y: style.y}};
}
export function categoryMarks(m: MapObject) {
  const view = categoryKey(m);
  return view ? [symbolLegend(view.key)] : [];
}
