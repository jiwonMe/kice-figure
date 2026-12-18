import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {FigureSpec} from '../../src/types.js';
import {compileFigureAsync, renderSVG} from '../../src/index.js';
import {figureParameters} from '../../src/workspace/figure-parameters.js';
import {apply} from '../../src/workspace/apply.js';

test('parameter editing targets scalar inputs, not initializers, events or calculated expressions', () => {
  const doc: FigureSpec = {figureVersion: 1, page: {width: 80, height: 80}, signals: [
    {name: 'half', update: 'size / 2'},
    {name: 'size', value: 12, description: '너비', bind: {input: 'range', min: 3, max: 20, step: 0.5}},
    {name: 'cached', value: 4, update: 'size * 2'},
    {name: 'selection', value: [1, 2]},
    {name: 'auto', init: 'size'},
    {name: 'active', value: false, on: [{events: 'click', update: '!active'}]},
    {name: 'metal', value: 'Cu', bind: {input: 'select', options: ['Cu', 'Ag'], labels: ['구리', '은']}},
  ]};
  const inputs = figureParameters(doc);
  assert.deepEqual(inputs.map(x => x.label), ['너비', 'metal']);
  assert.deepEqual(inputs[0].bounds, [3, 20, 0.5]);
  assert.deepEqual(inputs[1].options?.[1], {label: '은', value: 'Ag'});
  const next = apply(doc, [[inputs[0].path, 14]]);
  assert.equal(figureParameters(next)[0].value, 14);
  assert.equal(figureParameters(doc)[0].value, 12);
  assert.equal(next.signals![0], doc.signals![0]);
});

test('changing volume updates the cycle vertex and printed multiplier together', async () => {
  const doc: FigureSpec = JSON.parse(readFileSync('scripts/teacher/figures/2027-TEACHA-physics-Q09-F01.figure.json', 'utf8'));
  const input = figureParameters(doc).find(s => s.key === 'volumeRatio')!;
  const svg = await renderSVG(await compileFigureAsync(apply(doc, [[input.path, 5]])));
  assert.match(svg, /M636\.2\d*,1228\.2L278\.18,1228\.2L278\.18,291\.65/);
  assert.match(svg, />5</);
  assert.doesNotMatch(svg, />8<|<image|NaN|Infinity/);
});
