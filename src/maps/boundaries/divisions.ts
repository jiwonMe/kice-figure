import { t } from "../../i18n/index.js";
import {mesh} from "topojson-client";
import type {Mark} from "vega";
import neighbours from "../data/divisions/neighbours.json" with {type: "json"};
import {divisionSource} from "../division-geometry.js";
import {
  divisionKey,
  divisionKeys,
  divisionRows,
  subdivisionCode,
  divisionParent,
  displayedDivisions,
} from "../division-index.js";
import {regionFill, type MapRegion} from "../map-regions.js";
import {resolveCategory} from "../categories/model.js";
import type {mapPath} from "../map-path.js";
import type {WorldMapMark, BorderOverride, MapDivisions} from "../world-types.js";
import {boundaryMarks, worldInk, type BoundaryInk} from "./lines.js";
import {pairId, pairLine, sharedNetwork, type SharedEdge, type ProjectedEdge} from "./network.js";

const links = (key: string) => sharedNetwork(divisionSource(key).units, subdivisionCode);
/** The compact neighbour list is also available on a blank page, before
 * any of the geographic shape packs needed for projection are fetched. */
const pairs = new Map<string, Map<string, SharedEdge>>();
function pairIndex(code: string) {
  const saved = pairs.get(code);
  if (saved) return saved;
  const units = divisionRows(code);
  const indices = (neighbours as Record<string, number[]>)[code];
  const edges = new Map<string, SharedEdge>();
  for (let i = 0; i < indices.length; i += 2) {
    const a = units[indices[i]][0],
      b = units[indices[i + 1]][0];
    const id = pairId(a, b);
    edges.set(id, {id, ids: a < b ? [a, b] : [b, a]});
  }
  pairs.set(code, edges);
  return edges;
}
/** Never join across national borders. Those arcs belong to the country layer. */
export function divisionPairs(m: WorldMapMark, ids?: string[]): SharedEdge[] {
  const d = m.divisions;
  if (!d) return [];
  const requested = d.country === "world" && ids ? new Set(ids.map(divisionParent)) : undefined;
  return divisionKeys(divisionKey(d)).flatMap((code) =>
    requested && !requested.has(code) ? [] : Array.from(pairIndex(code).values()),
  );
}

/** The list, selection overlay and printed layer all compare the same effective
 * shade and motif, including rows coloured by a class break or category. */
export function divisionPaint(m: WorldMapMark, rows?: Iterable<MapRegion>) {
  const styles = new Map<string, string>(),
    base = m.landFill ?? "#ffffff";
  for (const row of rows ?? displayedDivisions(m).map((q) => resolveCategory(q, m.categories))) {
    const fill = regionFill(row, m.classes) ?? base;
    if (row.pattern || fill !== base) styles.set(row.id, JSON.stringify([fill, row.pattern]));
  }
  return styles;
}
export const contrasting = (styles: Map<string, string> | undefined, a: string, b: string) =>
  !styles || styles.get(a) !== styles.get(b);

function editsByCountry(opts: MapDivisions, countries: Map<string, string>) {
  const byCode = new Map<string, Map<string, BorderOverride>>();
  for (const edit of opts.borderOverrides ?? []) {
    const [a, b] = edit.ids,
      id = pairId(a, b);
    const code = opts.country === "world" ? divisionParent(a) : divisionKey(opts);
    if (!code || a === b || edit.ids.length !== 2 || (opts.country === "world" && divisionParent(b) !== code))
      throw new TypeError(t('주·도 경계는 같은 국가의 서로 다른 두 지역으로 지정하세요. {0}', id));
    // Validate off-sheet settings without loading an excluded country.
    if (!pairIndex(code).has(id) || (countries.has(code) && !links(code).has(id)))
      throw new TypeError(t('맞닿은 두 지역만 경계를 설정할 수 있습니다. {0}', id));
    let pairs = byCode.get(code);
    if (!pairs) byCode.set(code, (pairs = new Map()));
    if (pairs.has(id)) throw new TypeError(t('같은 주·도 경계가 두 번 지정되었습니다. {0}', id));
    pairs.set(id, edit);
  }
  return byCode;
}

/** Cached with the map's projection. Only materialize pairs that are actually
 * edited or hit-tested. Untouched countries keep their original joint mesh. */
export class DivisionBorders {
  private paths = new Map<string, string>();
  private all?: ProjectedEdge[];
  constructor(
    private readonly countries: Map<string, string>,
    private readonly path: ReturnType<typeof mapPath>,
  ) {}
  private edge(country: string, id: string) {
    const cached = this.paths.get(id);
    if (cached !== undefined) return cached;
    const link = links(country).get(id)!;
    const d = this.path(pairLine(divisionSource(country).topology, link)) ?? "";
    this.paths.set(id, d);
    return d;
  }
  projected() {
    if (this.all) return this.all;
    const result: ProjectedEdge[] = [];
    for (const country of this.countries.keys()) {
      for (const {id, ids} of links(country).values()) {
        const d = this.edge(country, id);
        if (d) result.push({id, ids, d});
      }
    }
    return (this.all = result);
  }
  draw(m: WorldMapMark, styles?: Map<string, string>) {
    const opts = m.divisions!;
    const edits = editsByCountry(opts, this.countries);
    if (opts.boundaries === "none") return [];
    const base: string[] = [],
      groups = new Map<string, {ink: BoundaryInk; paths: string[]}>();
    const affected =
      styles && opts.country === "world" ? new Set(Array.from(styles.keys(), divisionParent)) : undefined;
    for (const [code, all] of this.countries) {
      const local = edits.get(code);
      if (!opts.borderOverridesOnly && (!affected || affected.has(code))) {
        if (!styles && !local) base.push(all);
        else {
          // Remove each custom edge from the base mesh so the spaces of
          // a dash and a hidden segment are truly transparent in print.
          const {topology, units} = divisionSource(code);
          const lines = mesh(topology, units, (a, b) => {
            if (a === b) return false;
            const from = String(a.id),
              to = String(b.id);
            return !local?.has(pairId(from, to)) && contrasting(styles, from, to);
          });
          base.push(this.path(lines) ?? "");
        }
      }
      if (!local) continue;
      for (const [id, style] of local) {
        if (style.hidden) continue;
        const d = this.edge(code, id);
        if (!d) continue;
        const ink = worldInk(m, "divisions", style),
          key = JSON.stringify(ink);
        let group = groups.get(key);
        if (!group) groups.set(key, (group = {ink, paths: []}));
        group.paths.push(d);
      }
    }
    const out: Mark[] = boundaryMarks(base.join(""), worldInk(m, "divisions"));
    for (const {ink, paths} of groups.values()) out.push(...boundaryMarks(paths.join(""), ink));
    return out;
  }
}
