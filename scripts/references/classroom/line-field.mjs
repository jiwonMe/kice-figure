/** Correct the slight additional softening introduced by interpolation
 * between the PDF samples and SVG edge antialiasing. This is applied only
 * to the separated line work. Keep unrelated rows and the white margins
 * independent, even for an open shirt contour at the edge of the crop. */
export function recover(ink, w, h) {
  const sharp = new Uint8Array(ink);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      const avg = 0.25 * (ink[k - 1] + ink[k + 1] + ink[k - w] + ink[k + w]);
      sharp[k] = Math.round(Math.max(0, Math.min(255, ink[k] + (ink[k] - avg) * 0.49)));
    }
  }
  return sharp;
}
