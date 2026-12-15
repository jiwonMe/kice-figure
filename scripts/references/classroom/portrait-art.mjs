import {calibrateInk} from "./calibrate-ink.mjs";
import {separateFabric} from "./fabric.mjs";
import {lectern} from "./lecterns.mjs";
import {clearDetails, retouch} from "./details.mjs";
import {fair} from "./fair.mjs";
import {recover} from "./line-field.mjs";
import {separateWash, washLayers} from "./wash.mjs";
import {woven} from "./woven.mjs";
import {inside} from "./source.mjs";
import {contour, expand, mono} from "./curves.mjs";
import {cutout, palette as paperTones} from "./cutout.mjs";
import {poses} from "./poses.mjs";

const tones = {
  lecture: [153, 175, 205, 228],
  seminar: [153, 177, 205, 230],
  discussion: [153, 176, 205, 225, 239],
  talk: [139, 158, 177, 202],
  spin: [132, 162, 190, 206, 228],
  pupilA: [177, 202],
  pupilB: [153, 177],
  pupilC: [160, 185],
  pupilD: [132, 157],
};

export function outline(scan, pose) {
  const {w, h, gray, xs, ys} = scan;
  const insideBody = new Uint8Array(w * h),
    stack = new Int32Array(w * h);
  let count = 0;
  const visit = (k) => {
    if (insideBody[k] !== 1) return;
    insideBody[k] = 0;
    stack[count++] = k;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!inside(pose.outline, xs[x], ys[y]) || pose.holes?.some((poly) => inside(poly, xs[x], ys[y]))) {
        stack[count++] = k;
        continue;
      }
      const paper = gray[k] >= 230 && !pose.solid?.some((poly) => inside(poly, xs[x], ys[y]));
      insideBody[k] = paper ? 1 : 2;
      if (paper && (!x || !y || x === w - 1 || y === h - 1)) visit(k);
    }
  while (count) {
    const i = stack[--count];
    if (i >= w) visit(i - w);
    if (i + w < w * h) visit(i + w);
    if (i % w) visit(i - 1);
    if (i % w !== w - 1) visit(i + 1);
  }
  return insideBody;
}

const scenePen = [
  [202, 0.34],
  [129, 0.573],
  [63, 1],
];
const sharpScenePen = [
  [177, 0.155],
  [122, 0.68],
  [87, 1],
];
const softPen = [
  [228, 0.14],
  [184, 0.227],
  [127, 0.51],
  [62, 1],
];
const finePen = [
  [219, 0.14],
  [174, 0.227],
  [133, 0.51],
  [75, 1],
];
const sharpPen = [
  [185, 0.155],
  [122, 0.68],
  [82, 1],
];
const fineSharpPen = [
  [178, 0.155],
  [137, 0.68],
  [94, 1],
];

// The nine full scenes have registered paper tones and manually protected
// highlights around glasses, hands and the pattern of the skirt.
function fixedTones(key, scan, pose, base, body) {
  const {gray, w, h, xs, ys} = scan;
  const interior = expand(
    Uint8Array.from(body, (v) => (v ? 0 : 255)),
    w,
    h,
    1,
  );
  const ink = new Uint8Array(gray.length).fill(255);
  const shade = new Uint8Array(gray.length).fill(255);
  for (let k = 0; k < gray.length; k++) {
    const y = ys[Math.floor(k / w)];
    if (!body[k] || clearDetails(key, xs[k % w], y)) continue;
    ink[k] = Math.min(255, Math.round((255 * gray[k]) / Math.max(base[k], 144)));
    shade[k] = interior[k] && gray[k] > 151 ? 255 : base[k];
    if (key === "discussion" && shade[k] >= 215 && y >= 242 && y < 442) shade[k] = 255;
  }
  const layers = [],
    palette = tones[key];
  for (let i = palette.length - 1; i >= 0; i--) {
    const tone = palette[i],
      level = (tone + (palette[i + 1] ?? 255)) / 2;
    const d = paperContour(scan, pose.box, shade, {level, turd: 13, fit: 0.68, alpha: 1.24});
    if (d) layers.push({part: "shade", fill: mono(tone), d});
  }
  if (key === "discussion") layers.push(...woven(scan, body, pose.box));
  return {ink, layers};
}

function paperContour(scan, [x, y], field, settings) {
  const raw = contour(scan, field, {x, y, ...settings});
  return raw && fair(raw, {sigma: 0.46, tolerance: 0.098, dust: 0.42});
}

// The white underlay must reach the inside of a light cuff, while staying
// behind the outer ink edge. A full 3x3 erosion removes too much at diagonal
// edges. Interpolate a fractional inset along the exposed boundary instead.
function paperUnderlay(scan, [x, y], body) {
  const {w} = scan;
  const mask = new Uint8Array(body.length).fill(255);
  for (let k = 0; k < body.length; k++) {
    if (!body[k]) continue;
    const inside = k % w && k % w !== w - 1 && body[k - w] && body[k + w] && body[k - 1] && body[k + 1];
    mask[k] = inside ? 0 : 182;
  }
  const raw = contour(scan, mask, {x, y, turd: 6, fit: 0.41, alpha: 1.22, zoom: 3});
  return raw && fair(raw, {sigma: 0.25, tolerance: 0.076, dust: 0.25});
}

function printTones(scan, pose, base, body) {
  const palette = pose.tones ?? paperTones(scan.gray);
  const floor = pose.floor ?? Math.max(84, Math.min(144, palette[0]));
  const {tone, ink} = separateWash(scan, base, body, floor);
  return {ink, layers: washLayers(scan, tone, pose)};
}

// Crisp plates have very little penumbra. Keep the calibrated classroom
// scenes unchanged and use a smaller speck cutoff for fine hairlines.
function penProfile(classic, {crisp, fine}, {w, h}) {
  if (classic) {
    return crisp
      ? {pen: sharpScenePen, sigma: 0.103, tolerance: 0.038, turd: 0.69, fit: 0.143}
      : {pen: scenePen, sigma: 0.176, tolerance: 0.068, turd: 0.69, fit: 0.28};
  }
  if (fine ?? (!crisp && w * h <= 192000)) {
    return crisp
      ? {pen: fineSharpPen, sigma: 0.094, tolerance: 0.033, turd: 0.11, fit: 0.143, fine: true}
      : {pen: finePen, sigma: 0.134, tolerance: 0.054, turd: 0.11, fit: 0.156, fine: true};
  }
  return crisp
    ? {pen: sharpPen, sigma: 0.103, tolerance: 0.038, turd: 0.45, fit: 0.143}
    : {pen: softPen, sigma: 0.17, tolerance: 0.077, turd: 0.45, fit: 0.212};
}

function linework(scan, pose, ink, classic) {
  const {w, h} = scan;
  const sharp = recover(ink, w, h);
  const [x, y] = pose.box;
  const profile = penProfile(classic, pose, scan);
  const settings = {
    step: 0.126,
    sigma: profile.sigma,
    tolerance: profile.tolerance,
    dust: profile.fine ? 0.012 : 0.054,
  };
  const strokes = [];
  for (const [level, opacity] of profile.pen) {
    const fringe = level > 212;
    const turd = fringe ? (profile.fine ? 0.72 : 1.45) : profile.turd;
    const fit = fringe ? (profile.fine ? 0.25 : 0.32) : profile.fit;
    const raw = contour(scan, sharp, {x, y, level, zoom: 4, alpha: 1.1, turd, fit});
    if (!raw) continue;
    const d = fair(raw, settings);
    if (d) strokes.push({part: "ink", fill: mono(pose.ink ?? 5), ...(opacity < 1 ? {opacity} : {}), d});
  }
  return strokes;
}

export function portrait(sheet, key, pose = poses[key]) {
  const [left, top, right, bottom] = pose.box;
  const scan = sheet.scan(pose.box);
  const {w, h, gray} = scan;
  const classic = Object.hasOwn(tones, key);
  const body = classic ? outline(scan, pose) : cutout(scan, pose);
  const fabric = separateFabric(key, scan, pose.box);
  const d = paperUnderlay(scan, pose.box, body);
  const paper = d ? [{part: "paper", fill: mono(255), d}] : [];
  const nib = pose.nib ?? 2;
  const base = expand(expand(gray, w, h, nib), w, h, nib, Math.min);
  const {ink, layers} = classic ? fixedTones(key, scan, pose, base, body) : printTones(scan, pose, base, body);
  const strokes = linework(scan, pose, ink, classic);
  if (!classic) calibrateInk(scan, pose.box, layers, strokes);
  const paths = [...paper, ...layers, ...lectern(key, scan, pose.box), ...fabric, ...strokes, ...retouch(key, pose)];
  const hand = pose.hand ? {x: pose.hand[0] - left, y: pose.hand[1] - top} : null;
  return {
    source: pose.id,
    title: pose.title,
    group: pose.group,
    keywords: pose.keywords,
    subject: pose.subject,
    width: right - left,
    height: bottom - top,
    left,
    top,
    facing: pose.facing,
    hand,
    paths,
  };
}
