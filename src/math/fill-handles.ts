import type {MathInspection, MathScene, Vec} from "./types.js";

/** An on-canvas grab target is distinct from the seed used by the fill
 * algorithm. Keep a short constant leader clear of the author's labels,
 * point tools and other fills. Compute once at the start of a gesture. */
export function fillOffsets(ins: MathInspection, scene: Pick<MathScene, "width" | "height">, z: number) {
  const shifts = new Map<string, Vec>();
  if (!ins.seeds || !(z > 0)) return shifts;
  const points = Object.values(ins.points);
  const labels = Object.values(ins.labels);
  const w = scene.width * z,
    h = scene.height * z;
  const free = (x: number, y: number) => {
    if (x < 12 || x > w - 12 || y < 12 || y > h - 12) return false;
    for (const p of points) if (Math.hypot(x - p.x * z, y - p.y * z) < 24) return false;
    for (const b of labels)
      if (x > b.x * z - 14 && x < (b.x + b.width) * z + 14 && y > b.y * z - 14 && y < (b.y + b.height) * z + 14)
        return false;
    return true;
  };
  for (const [id, p] of Object.entries(ins.seeds)) {
    const ox = p.x * z,
      oy = p.y * z;
    if (free(ox, oy)) {
      points.push(p);
      continue;
    }
    search: for (const r of [25, 32, 41, 53, 68, 88]) {
      for (let i = 0; i < 16; i++) {
        // Test cardinal and diagonal directions before intermediate angles.
        const angle = ((i % 8) * Math.PI) / 4 + (i >= 8 ? Math.PI / 8 : 0) - Math.PI / 2;
        const dx = r * Math.cos(angle),
          dy = r * Math.sin(angle);
        if (!free(ox + dx, oy + dy)) continue;
        const shift = {x: dx / z, y: dy / z};
        shifts.set(id, shift);
        points.push({x: p.x + shift.x, y: p.y + shift.y});
        break search;
      }
    }
  }
  return shifts;
}
