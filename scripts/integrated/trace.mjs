// Offline only. Requires Potrace 1.16, pngjs and svgpath. The checked-in
// results use native contours and can be opened without any of these tools.
import {execFileSync} from "node:child_process";
import fs from "node:fs";
import {PNG} from "pngjs";
import svgpath from "svgpath";
import {sheets} from "./sheets.mjs";

const dir = "examples/illustrations/integrated/";
const palette = ["#181818", "#777", "#aaa", "#ccc", "#e7e7e7", "white"];

// One fill per bounded face, including the white interiors. With holes
// painted in nesting order each path is a single editable closed Bézier loop.
// No bitmap masks, compound paths or self-intersecting joins between parts.
function traceFace(face, stride, x0, y0) {
  const {top, left, w, h, pixels} = face;
  const mask = Buffer.alloc(w * h, 255);
  for (const i of pixels) mask[(Math.floor(i / stride) - top) * w + i % stride - left] = 0;
  const svg = execFileSync("potrace", ["--svg", "-t", "2", "-O", "0.75", "-a", "0.88", "-o", "-", "-"], {
    input: Buffer.concat([Buffer.from("P5\n" + w + " " + h + "\n255\n"), mask]),
  }).toString();
  const paths = [];
  for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) {
    // The outer contour is followed by opposite-winding holes.
    const outer = d.split(/[zZ]/)[0];
    paths.push(svgpath(outer + "Z").scale(0.1, -0.1).translate(left - x0, top + h - y0).round(1).toString());
  }
  return paths.map(d => [face.color, d]);
}

function cut(image, [left, top, right, bottom], threshold = 134) {
  const {data, width, height} = image;
  const w = right - left, h = bottom - top;
  if (right > width || bottom > height || left < 0 || top < 0) throw Error("Crop outside sheet");
  const gray = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    gray[y * w + x] = data[((y + top) * width + left + x) * 4 + 1];
  const visited = new Uint8Array(gray.length);
  const faces = [];
  for (let i = 0; i < gray.length; i++) {
    if (visited[i]) continue;
    const dark = gray[i] <= threshold;
    const pixels = [i], values = new Uint32Array(256);
    visited[i] = 1;
    const push = k => {
      if (!visited[k] && (gray[k] <= threshold) === dark) { visited[k] = 1; pixels.push(k); }
    };
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let j = 0; j < pixels.length; j++) {
      const k = pixels[j], x = k % w, y = Math.floor(k / w);
      values[gray[k]]++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x) push(k - 1); if (x < w - 1) push(k + 1);
      if (y) push(k - w); if (y < h - 1) push(k + w);
    }
    if (pixels.length < (dark ? 14 : 22)) continue;
    if (!x0 || !y0 || x1 === w - 1 || y1 === h - 1) {
      if (dark && pixels.length > 50) throw Error("Ink intersects crop edge at " + [x0 + left, y0 + top]);
      continue;
    }
    let n = 0, median = 0;
    for (; median < 255; median++) if ((n += values[median]) >= pixels.length * 0.55) break;
    const color = dark ? median < 95 ? 0 : 1 : median < 187 ? 2 : median < 218 ? 3 : median < 240 ? 4 : 5;
    faces.push({left: x0, top: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, pixels, color});
  }
  faces.sort((a, b) => b.w * b.h - a.w * a.h);
  const x = Math.min(...faces.map(f => f.left)), y = Math.min(...faces.map(f => f.top));
  const a = Math.max(...faces.map(f => f.left + f.w)), b = Math.max(...faces.map(f => f.top + f.h));
  if (a - x < 30 || b - y < 30) throw Error("No object in crop");
  return {x: x + left, y: y + top, w: a - x, h: b - y, paths: faces.flatMap(f => traceFace(f, w, x, y))};
}

const drawings = {};
const originals = {};
for (const [name, boxes] of Object.entries(sheets)) {
  const image = PNG.sync.read(fs.readFileSync(dir + name + ".png"));
  if (name === "scale-line") {
    const [display] = JSON.parse(fs.readFileSync(dir + "scale-line.detected.json")).labels;
    const [l, t, r, b] = display.cleanup_bbox_px;
    for (let y = t; y < b; y++) image.data.fill(255, 4 * (image.width * y + l), 4 * (image.width * y + r));
    originals.mass = display.center_px;
  }
  for (const [id, ...bounds] of boxes) {
    if (id === "launcher") {
      // The support and two release rods continue into the table. Split
      // them at their joints with the replacement backboard and balls.
      const [left, , right, bottom] = bounds;
      const offset = (bottom - 1) * image.width;
      image.data.fill(255, (offset + left) * 4, (offset + right) * 4);
    }
    const {x, y, w, h, paths} = cut(image, bounds, bounds[4]);
    drawings[id] = {w, h, paths};
    if (id === "scale") drawings[id].display = [(originals.mass[0] - x) / w, (originals.mass[1] - y) / h];
    originals[id] = {sheet: name + ".png", x, y, w, h};
    console.log(id, x, y, w, h, paths.length, "contours");
  }
}
fs.writeFileSync(dir + "source-bounds.json", JSON.stringify(originals, null, 2) + "\n");
fs.writeFileSync("src/integrated/traces.json", JSON.stringify({palette, drawings}, null, 2) + "\n");
