import {DiagramPainter} from "../graphics/diagram.js";
import {inkPattern, type InkPattern} from "../graphics/diagram-pattern.js";
import {minTileStep} from "../drawing/pattern-tile.js";
import {hasColumns, type InkKind} from "../drawing/pattern-motifs.js";

export function minimumMapPitch(kind: InkKind, radius: number, p?: InkPattern) {
  if (kind === "tile") return minTileStep(p ?? {kind, spacing: 24}, radius);
  return Math.max(0.1, Math.ceil((100 * radius) / (kind === "hatch" ? 4090 : 177)) / 100);
}

// Matching regions share one clipped vector layer. This keeps hatching
// continuous across district borders, and avoids repeating a full dot cloud for
// every small island. Include cubic control points for custom regions.
export class MapPatterns {
  private groups = new Map<string, {style: InkPattern; paths: string[]}>();
  add(d: string, style?: InkPattern) {
    if (!style || !d) return;
    const key = JSON.stringify(style, Object.keys(style).sort());
    // Custom tile stamps have properties independent of the pattern's fields.
    const hash = style.symbols ? key + JSON.stringify(style.symbols) : key;
    let group = this.groups.get(hash);
    if (!group) this.groups.set(hash, (group = {style, paths: []}));
    group.paths.push(d);
  }
  marks() {
    if (!this.groups.size) return [];
    const p = new DiagramPainter(1);
    for (const {style, paths} of this.groups.values()) {
      const d = paths.join("");
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      for (const match of d.matchAll(/[MLC ](-?[\d.]+(?:e[+-]?\d+)?),(-?[\d.]+(?:e[+-]?\d+)?)/gi)) {
        const x = Number(match[1]),
          y = Number(match[2]);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      if (!Number.isFinite(x0 + y0 + x1 + y1)) continue;
      const center = {x: (x0 + x1) / 2, y: (y0 + y1) / 2};
      const radius = Math.hypot(x1 - x0, y1 - y0) / 2;
      const min = minimumMapPitch(style.kind, radius, style);
      // A tight crop can be enlarged later without blowing the print budget.
      const local = {...style, spacing: Math.max(min, style.spacing)};
      if (hasColumns(local.kind) && local.pitch !== undefined) local.pitch = Math.max(local.pitch, min);
      inkPattern(p, d, local, center, radius);
    }
    return p.marks;
  }
}
