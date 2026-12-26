import { t as tr } from "../i18n/index.js";
import {seeded} from "../graphics/seeded.js";
import {surfaceCells} from "../graphics/surface-cells.js";
import {
  type BedLayout,
  type BlockGeometry,
  type Project,
  point,
  xy,
  polygon,
  repeatAt,
} from "./sediment-block-geometry.js";

/** Contours are smooth polygons, more closely packed and coarser towards
 * the base of each graded bed. All grain sizes use the same seeded stream. */
export function gradedClasts(length: number, layer: BedLayout, at: Project, seed: number) {
  const {
    y,
    h,
    style: {size, spacing, offset, jitter, rows},
  } = layer;
  const slots = repeatAt(-spacing, length + spacing, spacing, offset);
  if (slots.length * rows > 4096) throw RangeError(tr('입자가 너무 많습니다. 줄 수를 줄이거나 간격을 넓혀 주세요.'));
  const rand = seeded(seed),
    paths: string[] = [];
  const noise = () => (rand() - 0.5) * jitter;
  for (let r = 0; r < rows; r++) {
    const scale = rows === 1 ? 1 : 0.24 + 0.76 * (r / (rows - 1)) ** 1.45;
    const v = y + (h * (r + 0.74)) / rows;
    for (const u of slots) {
      const x = u + spacing * ((r % 2) * 0.48 + noise() * 0.78),
        cy = v + ((noise() * h) / rows) * 0.95;
      const rx = size * 0.52 * scale * (1 + noise() * 0.65),
        ry = rx * (0.79 + noise() * 0.42);
      const sides = 6 + Math.floor(rand() * 3),
        phase = rand() * Math.PI;
      const pts = Array.from({length: sides}, (_, i) => {
        const angle = phase + (2 * Math.PI * i) / sides,
          k = 1 + noise() * 0.84;
        return at(x + rx * k * Math.cos(angle), cy + ry * k * Math.sin(angle));
      });
      const middle = (i: number) => {
        const p = pts[i],
          q = pts[(i + 1) % sides];
        return xy(point((p.x + q.x) * 0.5, (p.y + q.y) * 0.5));
      };
      paths.push("M" + middle(sides - 1) + pts.map((p, i) => "Q" + xy(p) + " " + middle(i)).join("") + "Z");
    }
  }
  return paths;
}

export function laminae(g: BlockGeometry, l: BedLayout) {
  const {
    style: {rows, level, rowGap},
    bed,
    h,
    y,
  } = l;
  const heights = Array.from(
    {length: rows},
    (_, i) => y + h * (bed.kind === "cracks" ? 0 : level) + rowGap * (i + (bed.kind === "cracks" ? 1 : 0)),
  ).filter((v) => v > y && v < y + h);
  return heights
    .map((v) => "M" + xy(point(0, v)) + "H" + g.width + (g.span ? "L" + xy(g.side(g.span, v)) : ""))
    .join("");
}

/** Wedges start precisely where the corresponding surface edges leave the
 * projected lid. Deeper, buried surfaces use their own independent seed. */
export function crackPattern(g: BlockGeometry, l: BedLayout) {
  const {width, span, front, top, side} = g;
  const {
    h,
    y,
    i,
    style: {seed, relief, size, jitter, spacing, offset, level},
  } = l;
  const open = i === 0 && !level && span > 0;
  const network = open ? surfaceCells(width, span, spacing, offset, jitter, seed) : undefined;
  const rand = seeded(seed + 411);
  const cap =
    network?.edges
      .map(([a, b]) => {
        const length = Math.hypot(a.x - b.x, a.y - b.y);
        const count = Math.min(10, Math.max(1, Math.ceil((length / spacing) * 7)));
        const edge = Array.from({length: count + 1}, (_, i) => {
          const t = i / count,
            d = i === 0 || i === count ? 0 : length * (rand() - 0.5) * jitter * 0.16;
          return xy(top(a.x + t * (b.x - a.x) + d, a.y + t * (b.y - a.y) - d));
        });
        return "M" + edge.join("L");
      })
      .join("") ?? "";
  function wall(positions: number[], length: number, at: Project) {
    return positions
      .map((x) => {
        const v = y + level * h;
        const radius = size * 0.5 * (1 + (rand() - 0.5) * 0.4 * jitter);
        const toe = x + size * jitter * (rand() - 0.5);
        const bottom = Math.min(y + h, v + relief * (1 + (rand() - 0.5) * 0.35 * jitter));
        return polygon([at(Math.max(0, x - radius), v), at(Math.min(length, x + radius), v), at(toe, bottom)]);
      })
      .join("");
  }
  const positions = (w: number) =>
    repeatAt(0, w, spacing, offset)
      .map((x) => x + (rand() - 0.5) * spacing * jitter * 0.5)
      .filter((x) => x > 0 && x < w);
  const mouths = network?.front ?? l.bed.starts ?? positions(width);
  const sideMouths = network?.side ?? positions(span);
  return {cap, mouths, sideMouths, face: wall(mouths, width, front), wall: span ? wall(sideMouths, span, side) : ""};
}
