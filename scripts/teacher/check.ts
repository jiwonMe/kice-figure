import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {PNG} from 'pngjs';
import {Resvg} from '@resvg/resvg-js';
import {compileFigureAsync, renderSVG} from '../../src/index.js';
import {renderPortableSVG} from '../../src/print/portable-svg.js';
import {verifyEdits} from './edits.js';
import {compareImages} from '../compare-reference.js';

const dir = 'scripts/teacher/figures';
const originals = 'test-results/teacher';
const out = join(originals, 'checks');
mkdirSync(out, {recursive: true});
const rows: {id: string; pixelLayers: number}[] = JSON.parse(readFileSync(join(originals, 'index.json'), 'utf8'));
const papers = JSON.parse(readFileSync('scripts/teacher/papers.json', 'utf8'));
const expected = papers.reduce((n: number, p: {panels: unknown[]}) => n + p.panels.length, 0);
if (!expected || rows.length !== expected || new Set(rows.map(r => r.id)).size !== expected)
  throw Error('Incomplete or duplicate teacher references. Run npm run teacher:prepare.');
const files = new Set(readdirSync(dir).filter(f => f.endsWith('.figure.json')));
if (files.size !== rows.length || rows.some(({id}) => !files.has(id + '.figure.json')))
  throw Error('The vector library must contain exactly one drawing per panel');
const counts = [];
for (const {id, pixelLayers} of rows) {
  const path = join(originals, id);
  const layers = JSON.parse(readFileSync(path + '.layers.json', 'utf8'));
  if (!pixelLayers || layers.marks.length !== pixelLayers) throw Error('Check layer count: ' + id);
  const png = PNG.sync.read(readFileSync(path + '.png'));
  const svg = await renderSVG(await compileFigureAsync(layers));
  const rendered = new Resvg(svg, {font: {loadSystemFonts: false}}).render();
  if (png.width !== rendered.width || png.height !== rendered.height || !png.data.equals(rendered.pixels)) {
    throw Error('Pixel layers differ from the source: ' + id);
  }
  counts.push({id, layers: layers.marks.length, differentPixels: 0});
}
writeFileSync(join(out, 'layers.json'), JSON.stringify(counts, null, 2));
console.log(counts.length, 'exact RGBA matches;', counts.filter(c => c.layers > 1).length, 'multi-layer');
const vectors = [];
for (const file of files) {
  const id = file.slice(0, -'.figure.json'.length);
  const input = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const png = PNG.sync.read(readFileSync(join(originals, id + '.png')));
  const svg = await renderSVG(await compileFigureAsync(input));
  if (/<image\b/.test(svg)) throw Error('Expected an editable drawing: ' + id);
  const edits = await verifyEdits(id, input, svg);
  const {svg: portable, rendered} = renderPortableSVG(svg, process.argv.slice(2), 'white');
  const bytes = rendered.asPng();
  const result = PNG.sync.read(bytes);
  const {metrics, overlay} = compareImages(png, result);
  let different = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data.readUInt32LE(i) !== result.data.readUInt32LE(i)) different++;
  }
  const path = join(out, id);
  writeFileSync(path + '.svg', portable);
  writeFileSync(path + '.png', bytes);
  if (input.marks[0]?.type === 'mathDiagram') writeFileSync(path + '.kicedraw', input.marks[0].dsl);
  writeFileSync(path + '.overlay.png', PNG.sync.write(overlay));
  writeFileSync(path + '.json', JSON.stringify({...metrics, differentPixels: different}, null, 2));
  vectors.push({id, edits, differentPixels: different, inkIoU: metrics.global.inkIoU});
  console.log(id, 'ink IoU', metrics.global.inkIoU?.toFixed(4), 'different pixels', different);
}
writeFileSync(join(out, 'vectors.json'), JSON.stringify(vectors, null, 2));
console.log(vectors.length, 'vector drawings;', vectors.reduce((n, v) => n + v.edits.length, 0), 'verified edits');
