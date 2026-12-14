import type {Kit, KitIndex, Token, P} from "./types.js";

export type Cell = P & {i: number; item: Token; angle: number; width: number; height: number; theta: number};
export type IndexLabel = P & {i: number; axis: "rowLabels" | "columnLabels"; label: KitIndex; from: P; to: P};
export const round = (x: number) => Math.round(x * 1000) / 1000;
export function kitLayout(m: Kit) {
  const {items, size, container = "none", layout = "grid", strokeWidth: sw = 1.15} = m;
  const n = items.length;
  const card = m.kind === "card",
    ring = layout === "ring",
    box = container === "box",
    bag = container === "bag";
  const cols = Math.max(1, Math.min(n || 1, m.columns ?? (bag ? Math.ceil(Math.sqrt(n)) : n)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const aspect = m.aspect ?? (card ? 1.31 : m.kind === "die" ? 1.2 : m.kind === "chair" ? 1.42 : 1);
  const gx = m.gapX ?? size * 0.2,
    gy = m.gapY ?? size * 0.2,
    skew = m.skew ?? 0;
  const pitch = size + gx,
    step = size * aspect + gy;
  const gridW = cols * size + (cols - 1) * gx,
    gridH = rows * size * aspect + (rows - 1) * gy;
  const width = m.width ?? (bag ? Math.max(gridW * 1.34, gridH * 1.96) : box ? size * 3.5 : 4 * size);
  const height = m.height ?? width * (bag ? 1.04 : box ? 1.1 : 1);
  const depthX = m.depthX ?? width * 0.85,
    depthY = m.depthY ?? height * 1.1;
  const radius =
    m.radius ??
    (container === "table" ? width / 2 + size * 0.9 : Math.max(1.4 * size, ((size + gx) * n) / Math.PI / 2));
  const ox = m.offsetX ?? 0,
    oy = m.offsetY ?? (bag ? height * 0.16 : 0);
  const left = ox - gridW / 2,
    top = oy - gridH / 2;
  const fs = m.fontSize ?? size * (card ? 0.55 : 0.63);
  const indexSize = m.indexSize ?? size * 0.34,
    leading = m.leading ?? indexSize * 1.23;
  const labelSize = m.labelSize ?? fs;
  const arrowGap = m.arrowGap ?? indexSize * 0.36,
    arrowLength = m.arrowLength ?? indexSize * 1.28;
  const captionGap = m.captionGap ?? indexSize * 0.42;
  const label = {
    x: m.labelX ?? 0,
    y: m.labelY ?? (box ? 0 : container === "none" ? top + gridH + labelSize : height / 2 + labelSize * 0.8),
  };
  const cells = items.map((item, i): Cell => {
    let x = ox,
      y = oy;
    const r = Math.floor(i / cols),
      c = i % cols;
    const theta = (((m.start ?? -90) + (360 * i) / n) * Math.PI) / 180;
    if (ring) {
      x += radius * Math.cos(theta);
      y += radius * Math.sin(theta) * (m.squash ?? 1);
    } else if (layout === "grid") {
      const count = m.centerLast && r === rows - 1 ? n - r * cols : cols;
      x += (c - (count - 1) / 2) * pitch + (r - (rows - 1) / 2) * skew;
      y += (r - (rows - 1) / 2) * step;
    }
    const width = item.size ?? size;
    return {
      item,
      i,
      theta,
      x: x + (item.dx ?? 0),
      y: y + (item.dy ?? 0),
      width,
      height: width * aspect,
      angle: item.angle ?? 0,
    };
  });
  const captionHeight = items.some((q) => q.caption) ? captionGap + indexSize : 0;
  const indexes: IndexLabel[] = [];
  if (layout === "grid") {
    for (const [i, q] of (m.rowLabels ?? []).slice(0, rows).entries()) {
      const x = left - arrowGap + (i - (rows - 1) / 2) * skew,
        y = top + (size * aspect) / 2 + i * step;
      indexes.push({
        axis: "rowLabels",
        i,
        label: q,
        x: x - arrowLength - indexSize * 0.4 + (q.dx ?? 0),
        y: y + (q.dy ?? 0),
        to: {x, y},
        from: {x: x - arrowLength, y},
      });
    }
    for (const [i, q] of (m.columnLabels ?? []).slice(0, cols).entries()) {
      const x = left + size / 2 + i * pitch + ((rows - 1) / 2) * skew,
        y = top + gridH + captionHeight + arrowGap;
      indexes.push({
        axis: "columnLabels",
        i,
        label: q,
        x: x + (q.dx ?? 0),
        y: y + arrowLength + indexSize * 0.88 + (q.dy ?? 0),
        to: {x, y},
        from: {x, y: y + arrowLength},
      });
    }
  }
  return {
    width,
    height,
    radius,
    step,
    pitch,
    fs,
    sw,
    label,
    labelSize,
    cols,
    rows,
    gx,
    gy,
    ox,
    oy,
    gridW,
    gridH,
    left,
    top,
    indexSize,
    leading,
    arrowGap,
    arrowLength,
    captionGap,
    cells,
    indexes,
    aspect,
    depthX,
    depthY,
  };
}
export type KitLayout = ReturnType<typeof kitLayout>;
