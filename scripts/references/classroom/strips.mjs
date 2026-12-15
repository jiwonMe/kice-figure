import {readFileSync} from "node:fs";
import {join} from "node:path";
import {PNG} from "pngjs";

/** Native PDF coordinates are continuous. A printed pixel averaged up to four
 * samples in either direction, with the stops at integer source indices.
 * Fit each strip separately so the next strip can start a line early. */
export function readSheet(folder, id) {
  const json = JSON.parse(readFileSync(join(folder, id + "-strips.json")));
  const strips = json.map(({path, registered}) => {
    const {width, height, data} = PNG.sync.read(readFileSync(join(folder, path)));
    const [left, top, right, bottom] = registered;
    const sx = width / (right - left),
      sy = height / (bottom - top);
    return {width, height, data, left, top, right, bottom, sx, sy};
  });
  const byY = (y) => strips.findLast((s) => y >= s.top && y < s.bottom);
  const value = (s, x, y) => s.data[(y * s.width + x) * 4];
  return {
    strips,
    // Work on a local lattice at the source resolution. Do not sample the
    // small exam thumbnail or aggregate the full sheet into a single path.
    scan([left, top, right, bottom]) {
      const s0 = byY((top + bottom) / 2) ?? strips[0];
      const {sx, sy} = s0;
      const w = Math.ceil((right - left) * sx),
        h = Math.ceil((bottom - top) * sy);
      const x0 = (Math.round((left - s0.left) * sx - 0.5) + 0.5) / sx + s0.left;
      const y0 = (Math.round((top - s0.top) * sy - 0.5) + 0.5) / sy + s0.top;
      const xs = Float64Array.from({length: w}, (_, i) => x0 + (i + 0.5) / sx);
      const ys = Float64Array.from({length: h}, (_, j) => y0 + (j + 0.5) / sy);
      const gray = new Uint8Array(w * h).fill(255);
      for (let j = 0; j < h; j++) {
        const s = byY(ys[j]);
        if (!s) continue;
        const v = Math.max(0, Math.floor((ys[j] - s.top) * s.sy - 0.5));
        if (v < 0 || v >= s.height) continue;
        for (let i = 0; i < w; i++) {
          const u = Math.floor((xs[i] - s.left) * s.sx - 0.5);
          if (u >= 0 && u < s.width) gray[j * w + i] = value(s, u, v);
        }
      }
      return {w, h, sx, sy, x0, y0, xs, ys, gray};
    },
  };
}
