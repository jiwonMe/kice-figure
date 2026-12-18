import {PNG} from 'pngjs';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

// Retain every non-white sample, including faint antialiasing. An opaque
// grayscale sample belongs to exactly one layer; holes are transparent.
export function splitInk({width, height, data}) {
  const ids = new Uint32Array(width * height);
  const queue = new Uint32Array(ids.length);
  const parts = [];
  let serial = 0;
  for (let i = 0; i < ids.length; i++) {
    if (ids[i] || data[i * 4] === 255) continue;
    const id = ++serial;
    ids[i] = id;
    queue[0] = i;
    let tail = 1, left = width, top = height, right = 0, bottom = 0;
    for (let head = 0; head < tail; head++) {
      const n = queue[head], x = n % width, y = Math.floor(n / width);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
          const j = v * width + u;
          if (!ids[j] && data[j * 4] !== 255) {
            ids[j] = id;
            queue[tail++] = j;
          }
        }
      }
    }
    if (tail >= 16) parts.push({id, left, top, right, bottom, count: tail});
  }
  // Bound the number of editor layers and decoded pixels even on photos.
  parts.sort((a, b) => b.count - a.count);
  const selected = new Set();
  const marks = [];
  function add({id, left, top, right, bottom}) {
    const w = right - left + 1, h = bottom - top + 1;
    const tile = new PNG({width: w, height: h, fill: true});
    let ink = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (top + y) * width + left + x;
      if (id ? ids[i] !== id : !ids[i] || selected.has(ids[i])) continue;
      const offset = (y * w + x) * 4;
      tile.data.writeUInt32LE(data.readUInt32LE(i * 4), offset);
      ink = true;
    }
    if (!ink) return;
    const url = 'data:image/png;base64,' + PNG.sync.write(tile).toString('base64');
    const update = {x: {value: left}, y: {value: top}, width: {value: w}, height: {value: h}, url: {value: url}};
    marks.push({type: 'image', encode: {update}});
  }
  let budget = 3 * ids.length;
  for (const part of parts.slice(0, 63)) {
    const area = (part.right - part.left + 1) * (part.bottom - part.top + 1);
    if (area > budget) continue;
    budget -= area;
    selected.add(part.id);
    add(part);
  }
  if (selected.size < serial) {
    add({id: 0, left: 0, top: 0, right: width - 1, bottom: height - 1});
    marks.unshift(marks.pop()); // keep the full-page remainder behind smaller pieces
  }
  return {figureVersion: 1, page: {width, height}, background: 'white', marks};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = 'test-results/teacher';
  const rows = JSON.parse(readFileSync(join(dir, 'panels.json'), 'utf8'));
  for (const row of rows) {
    const path = join(dir, row.id);
    const figure = splitInk(PNG.sync.read(readFileSync(path + '.png')));
    writeFileSync(path + '.layers.json', JSON.stringify(figure));
    row.pixelLayers = figure.marks.length;
  }
  writeFileSync(join(dir, 'index.json'), JSON.stringify(rows, null, 2));
  console.log(`Prepared ${rows.length} native-resolution layer documents`);
}
