import {Resvg} from "@resvg/resvg-js";

// Recover the opacity of a pen stroke on this particular printing. Only
// the few ink opacities change. The paper, scale and paths stay fixed.
export function calibrateInk(scan, box, shades, strokes) {
  if (strokes.length < 2) return;
  const {x0, y0, w, h, sx, sy, gray} = scan;
  const view = [x0 - box[0], y0 - box[1], w / sx, h / sy].join(" ");
  function raster(body) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}" preserveAspectRatio="none">${body}</svg>`;
    return new Resvg(svg, {background: "white", font: {loadSystemFonts: false}}).render().pixels;
  }
  const paper = raster(
    shades.map(({opacity, d, fill}) => `<path opacity="${opacity ?? 1}" d="${d}" fill="${fill}"/>`).join(""),
  );
  const masks = strokes.map(({d}) => raster(`<path d="${d}"/>`));
  const ink = parseInt(strokes[0].fill.slice(1, 3), 16);
  // The innermost strokes lie inside the penumbra. Compact the samples
  // once so fitting a small face does not revisit blank margins.
  const active = [];
  for (let k = 0; k < gray.length; k++) {
    if (masks[0][k * 4] < 255 || masks[1][k * 4] < 255) active.push(k);
  }
  const n = active.length;
  if (!n) return;
  const base = new Float32Array(n);
  const target = new Float32Array(n);
  const coverage = masks.map(() => new Float32Array(n));
  for (let j = 0; j < n; j++) {
    const k = active[j];
    base[j] = Math.max(0, paper[4 * k] - ink);
    target[j] = Math.max(0, gray[k] - ink);
    for (let i = 0; i < strokes.length; i++) coverage[i][j] = 1 - masks[i][4 * k] / 255;
  }
  // For a single plate the compositing equation is linear. Solve it with
  // the other opacities held fixed. Reduce the influence of noise and
  // unmodelled highlights, and keep the solid centre of the pen dark.
  const prior = strokes.map((p) => p.opacity ?? 1);
  const alpha = prior.slice();
  for (let pass = 0; pass < 10; pass++) {
    for (let p = 0; p < coverage.length; p++) {
      let energy = n * 2,
        correlation = n * 2 * prior[p];
      for (let j = 0; j < n; j++) {
        if (!coverage[p][j]) continue;
        let ground = base[j];
        for (let i = 0; i < coverage.length; i++) if (i !== p) ground *= 1 - coverage[i][j] * alpha[i];
        const gain = coverage[p][j] * ground;
        const diff = Math.abs(ground - gain * alpha[p] - target[j]);
        const weight = 1 / (1 + diff / 26);
        energy += weight * gain * gain;
        correlation += weight * (ground - target[j]) * gain;
      }
      const minimum = p === coverage.length - 1 ? 0.82 : 0.05;
      alpha[p] = Math.max(minimum, Math.min(1, correlation / energy));
    }
  }
  strokes.forEach((layer, i) => {
    if (alpha[i] > 0.9999) delete layer.opacity;
    else layer.opacity = +alpha[i].toFixed(4);
  });
}
