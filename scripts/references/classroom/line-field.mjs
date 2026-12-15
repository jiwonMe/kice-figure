/** Convert soft print to an ink boundary. A threshold on a pale thin line
 * cuts it into unrelated dots. The first two transverse moments of a solid
 * stroke survive blur: the integral is its width, the centroid its centre.
 * Only do this where the structure tensor gives a reliable tangent. */
export function recover(
  gray,
  w,
  h,
  {reach = 2.8, weight = 1, threshold = 128, zoom = 3, coherence = 0.32, denoise = 0.03} = {},
) {
  const field = Float32Array.from(gray, (v) => Math.max(0, ((255 - v) / 255 - denoise) / (1 - denoise)));
  const size = w * h;
  function sample(src, x, y) {
    if (x < 0 || x >= w - 1 || y < 0 || y >= h - 1) return 0;
    const i = x | 0,
      j = y | 0,
      ax = x - i,
      ay = y - j,
      k = j * w + i;
    return (1 - ay) * (src[k] * (1 - ax) + src[k + 1] * ax) + ay * (src[k + w] * (1 - ax) + src[k + w + 1] * ax);
  }
  function blur(src) {
    const rows = new Float32Array(size),
      dest = new Float32Array(size);
    for (let i = 2; i < size - 2; i++)
      rows[i] = (src[i - 2] + 4 * src[i - 1] + 6 * src[i] + 4 * src[i + 1] + src[i + 2]) / 16;
    for (let i = w * 2; i < size - 2 * w; i++)
      dest[i] = (rows[i - 2 * w] + 4 * rows[i - w] + 6 * rows[i] + 4 * rows[i + w] + rows[i + 2 * w]) / 16;
    return dest;
  }
  const aa = new Float32Array(size),
    ab = new Float32Array(size),
    bb = new Float32Array(size);
  for (let i = w + 1; i < size - w - 1; i++) {
    const a = field[i + 1] - field[i - 1],
      b = field[i + w] - field[i - w];
    aa[i] = a * a;
    ab[i] = a * b;
    bb[i] = b * b;
  }
  const X = blur(aa),
    Y = blur(bb),
    Z = blur(ab);
  const dst = new Uint8Array(w * zoom * h * zoom).fill(255);
  const steps = Math.round(reach * 2),
    step = reach / steps;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (field[k] < 0.02 && X[k] + Y[k] < 0.001) continue;
      if (field[k] < 0.08 && X[k] + Y[k] < 0.003) continue;
      const q = X[k] - Y[k],
        d = 2 * Z[k],
        a = 0.5 * Math.atan2(d, q);
      const confidence = Math.sqrt(q * q + d * d) / (X[k] + Y[k] + 0.001);
      const mix = Math.min(1, Math.max(0, (confidence - coherence) / 0.39));
      const dx = Math.cos(a),
        dy = Math.sin(a);
      for (let v = 0; v < zoom; v++)
        for (let u = 0; u < zoom; u++) {
          const x = i + (u + 0.5) / zoom - 0.5,
            y = j + (v + 0.5) / zoom - 0.5;
          const val = sample(field, x, y);
          const ink = val * weight - (255 - threshold) / 255;
          const index = (j * zoom + v) * w * zoom + i * zoom + u;
          if (!mix || val > 0.91 || val < 0.043) {
            if (ink > 0) dst[index] = 0;
            continue;
          }
          let dark = val,
            moment = 0;
          for (const side of [-1, 1]) {
            let last = val;
            for (let n = 1; n <= steps; n++) {
              const t = step * n * side;
              const value = sample(field, x + dx * t, y + dy * t);
              if ((value < 0.02 && last < 0.12) || (last < 0.21 && value > last + 0.07 && n > 1)) break;
              const coverage = value * (n === steps ? 0.5 : 1);
              dark += coverage;
              moment += coverage * t;
              last = value;
            }
          }
          const distance = dark * step * weight * 0.5 - Math.abs(moment / dark);
          if (distance * mix + ink * (1 - mix) * 1.2 > 0) dst[index] = 0;
        }
    }
  return dst;
}
