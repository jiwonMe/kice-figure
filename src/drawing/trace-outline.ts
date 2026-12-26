import { t } from "../i18n/index.js";
import {contours} from "d3-contour";
import {fitStroke} from "../charts/digitize/fit.js";
import type {Ink} from "../charts/digitize/ink.js";
import type {CurveKnot} from "../graphics/cubic.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {ContourDrawingMark, DrawingContour} from "./contour-types.js";

type Size = {width: number; height: number};

/** Inverse of object-fit: contain. Work in image pixels until the last step. */
export function referenceBox(page: Size, image: Size) {
  const scale = Math.min(page.width / image.width, page.height / image.height);
  return {x: (page.width - image.width * scale) / 2, y: (page.height - image.height * scale) / 2, scale};
}

// Measure flat regions, so antialiased edges don't create a palette of their own.
function tones({pixels, width: w}: Ink, shaded: boolean) {
  const bins = new Uint32Array(256);
  let dark = 0;
  for (let i = 0; i < pixels.length; i++) {
    const v = pixels[i];
    dark = Math.max(dark, v);
    if (v >= 6 && i >= w && i % w && Math.abs(v - pixels[i - 1]) < 5 && Math.abs(v - pixels[i - w]) < 5) bins[v]++;
  }
  const levels = [0];
  if (dark < 12) return {levels, fine: true};
  if (shaded) {
    const peaks = Array.from(bins.keys()).sort((a, b) => bins[b] - bins[a]);
    for (const n of peaks) {
      if (levels.length >= 6 || bins[n] < Math.max(8, pixels.length / 6000)) break;
      if (n >= 12 && n < dark - 22 && levels.every((k) => !k || Math.abs(n - k) >= 23)) levels.push(n);
    }
    // A broad band of common neighbouring grays is soft shading, not
    // antialiasing. Subdivide it without disturbing a flat print palette.
    for (const n of peaks) {
      if (levels.length >= 12 || bins[n] < Math.max(20, pixels.length / 1100)) break;
      if (n >= dark - 6 || levels.some((k) => Math.abs(n - k) < 6)) continue;
      const broad = bins.slice(Math.max(n - 3, 6), n + 4).every((count) => count > pixels.length / 2500);
      // Two flat fills can straddle a third one. Cutting that middle
      // shade at the midpoint turns harmless scan noise into stripes.
      const plateau =
        bins[n] > pixels.length / 100 &&
        levels.every((k) => Math.abs(n - k) >= 12) &&
        levels.some((k) => k > n && k - n < 23) &&
        levels.some((k) => k < n && n - k < 23);
      if (broad || plateau) levels.push(n);
    }
  }
  const fine = levels.length <= 2;
  // A scan of hairlines can have no flat ink at all. Stagger thresholds
  // across its gray range instead of discarding strokes fainter than half
  // the maximum. A binary or flat-color original keeps its own palette.
  if (shaded && levels.length === 1 && dark > 64) {
    let halfTones = 0,
      solid = 0;
    for (const v of pixels) {
      if (v > dark * 0.84) solid++;
      else if (v >= dark * 0.16) halfTones++;
    }
    if (halfTones > Math.max(24, solid)) {
      for (let i = 1; i < 4; i++) levels.push(Math.round((dark * i) / 4));
    }
  }
  return {levels: [...levels.sort((a, b) => a - b), dark], fine};
}

// A scanned hairline often has very few opaque pixels and no flat dark
// tone. Restore local contrast before resampling its edges a second time.
// Avoid sharpening gradients, binary line art and solid filled lettering.
function contrast({width, pixels}: Ink, levels: number[], shaded: boolean) {
  const dark = levels.at(-1)!;
  if (shaded && levels.length >= 3 && levels.at(-2)! < dark * 0.45) {
    let lines = 0,
      solid = 0;
    for (const v of pixels) {
      if (v > dark / 2) lines++;
      if (v > dark * 0.84) solid++;
    }
    if (lines && solid < lines * 0.45) {
      levels.splice(-1, 0, Math.round(dark * 0.76));
      return Array.from(pixels, (v, i) => {
        if (!(i % width) || i % width === width - 1 || i < width || i >= pixels.length - width) return v;
        const mean = (pixels[i - 1] + pixels[i + 1] + pixels[i - width] + pixels[i + width]) / 4;
        return Math.max(0, Math.min(255, 2 * v - mean));
      });
    }
  }
  return Array.from(pixels);
}

const round = (n: number) => Math.round(n * 1000) / 1000;

// Keep long straight edges and fit short stretches of each turn. A single
// global cubic fit can cut across the inside of a long, narrow stroke.
function loop(ring: number[][], sx: number, sy: number, soft = false): CurveKnot[] {
  const points = ring.map(([x, y]) => ({x, y}));
  const step = Math.min(72, Math.ceil((points.length - 1) / 4));
  const knots: CurveKnot[] = [];
  for (let i = 0; i < points.length - 1;) {
    let j = i + 1;
    if (soft) j = Math.min(i + step, points.length - 1);
    else
      for (; j < Math.min(i + step, points.length - 1); j++) {
        const a = points[j - 1],
          b = points[j],
          c = points[j + 1];
        if ((c.x - b.x) * (b.x - a.x) + (c.y - b.y) * (b.y - a.y) <= 0) break;
      }
    const segment = fitStroke(points.slice(i, j + 1), soft ? 0.86 : 0.36);
    if (knots.length) segment[0] = {...knots.pop(), ...segment[0]};
    knots.push(...segment);
    i = j;
  }
  if (knots.length < 4) return [];
  const scale = (p: Point) => ({x: round(p.x * sx), y: round(p.y * sy)});
  return knots.map((p) => ({...scale(p), ...(p.in && {in: scale(p.in)}), ...(p.out && {out: scale(p.out)})}));
}

/** Islands and their holes have opposite winding. Walk the short connecting
 * segment in both directions. With an un-stroked fill it contributes zero ink,
 * leaving the actual paper visible, even on a coloured background. */
function joinHole(boundary: CurveKnot[], hole: CurveKnot[]) {
  let best = Infinity,
    at = 0;
  for (let i = 0; i < boundary.length - 1; i++) {
    const d = (boundary[i].x - hole[0].x) ** 2 + (boundary[i].y - hole[0].y) ** 2;
    if (d < best) {
      at = i;
      best = d;
    }
  }
  const {x, y, in: incoming, out: outgoing} = boundary[at];
  boundary.splice(at, 1, {x, y, in: incoming}, ...hole, {x, y, out: outgoing});
}

/** No source image, dimensions or tracing settings survive insertion. The
 * individual closed paths use the same knots and fills as the pen. */
export function traceOutline(ink: Ink, box: Size & Point, shaded = false): ContourDrawingMark {
  const {width, height, pixels} = ink;
  const sx = box.width / width,
    sy = box.height / height;
  const {levels, fine} = tones(ink, shaded);
  const values = contrast(ink, levels, shaded);
  // Sparse ink needs small strokes. Continuous tones create tiny halftone
  // islands which can safely be omitted from the lighter layers.
  const shapes: DrawingContour[] = [];
  const isolines = contours().size([width, height]);
  let count = 0;
  const tooBusy = () => Error(t('윤곽이 너무 많습니다. 영역을 나누거나 선화로 바꿔 보세요.'));
  const small = pixels.length < 256 * 256;
  for (let i = 1; i < levels.length; i++) {
    const tone = levels[i],
      next = levels[i + 1],
      threshold = (levels[i - 1] + tone) / 2;
    const fill = "#" + (255 - tone).toString(16).padStart(2, "0").repeat(3);
    const soft = !small && next != null && tone - levels[i - 1] <= 18 && (i > 1 || next - tone <= 18);
    const cutoff = fine && next ? threshold * 0.85 : threshold;
    // Bound work before marching squares builds a path for every speck of noise.
    let horizontal = 0,
      vertical = 0;
    for (let j = 1; j < pixels.length; j++) {
      const on = values[j] >= cutoff;
      if (j % width && on !== values[j - 1] >= cutoff) horizontal++;
      if (j >= width && on !== values[j - width] >= cutoff) vertical++;
      if (horizontal > 90000 || vertical > 90000) throw tooBusy();
    }
    const polygons = isolines.contour(values, cutoff).coordinates;
    if (polygons.length > 6000) throw tooBusy();
    const detail = fine || small;
    const minEdge = soft ? 24 : detail ? 7 : next ? 21 : 15;
    const minHole = soft ? 23 : detail ? 7 : next ? 15 : 10;
    for (const [outside, ...holes] of polygons) {
      if (outside.length < minEdge) continue;
      const knots = loop(outside, sx, sy, soft);
      if (!knots.length) continue;
      for (const ring of holes) {
        if (ring.length < minHole) continue;
        const hole = loop(ring, sx, sy, soft);
        if (count + knots.length + hole.length > 14000) throw tooBusy();
        if (hole.length) joinHole(knots, hole);
      }
      const end = knots.pop()!;
      if (end.in) knots[0].in = end.in;
      count += knots.length;
      if (count > 14000 || shapes.length >= 900) throw tooBusy();
      const n = shapes.length + 1;
      shapes.push({id: "S" + n, title: t("윤곽 {0}", n), knots, closed: true, fill, strokeWidth: 0});
    }
  }
  if (!shapes.length) throw Error(t('선이 보이는 영역을 드래그해 주세요.'));
  return {type: "contourDrawing", name: t("윤곽선"), x: round(box.x), y: round(box.y), shapes};
}
