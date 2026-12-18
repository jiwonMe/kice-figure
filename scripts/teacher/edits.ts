import {compileFigureAsync, renderSVG, type FigureSpec} from '../../src/index.js';
import {figureParameters, type FigureParameter} from '../../src/workspace/figure-parameters.js';
import {apply} from '../../src/workspace/apply.js';
import type {Change} from '../../src/workspace/figure-path.js';

function changeParameter({path, key, value, bounds}: FigureParameter): Change {
  if (typeof value === 'string') return [path, 'Zn'];
  if (typeof value === 'boolean') return [path, !value];
  const [low, high, step] = bounds ?? [-Infinity, Infinity, Math.abs(value) < 2 ? 0.05 : 1];
  const next = value + step <= high ? value + step : value - step;
  if (next < low) throw Error('No alternative value for ' + key);
  return [path, next];
}

// The other sheets expose a data grid or a domain-specific editor rather than signals.
function changeModel(input: FigureSpec): Change {
  for (const [i, mark] of (input.marks ?? []).entries()) {
    const base = ['marks', i];
    switch (mark.type) {
      case 'mathDiagram': return [[...base, 'dsl'], mark.dsl.replace('FreePoint(0, 2.618)', 'FreePoint(0, 2.4)')];
      case 'orbitSystem': return [[...base, 'orbits', 0, 'rx'], mark.orbits[0].rx * 0.95];
      case 'worldMap': return [[...base, 'centralMeridian'], (mark.centralMeridian ?? 0) + 1];
      case 'circuit': return [[...base, 'nodes', 2, 'x'], mark.nodes[2].x + 40];
      case 'flowDiagram': return [[...base, 'nodes', 1, 'x'], mark.nodes[1].x + 40];
      case 'table': return [[...base, 'rows', 0, 'cells', 0, 'text'], '자료'];
    }
  }
  const source = input.data?.[0];
  const first = source && 'values' in source && Array.isArray(source.values) ? source.values[0] : undefined;
  if (first && typeof first === 'object') {
    for (const [key, value] of Object.entries(first)) {
      if (typeof value === 'number' && !['month', 'percentile', 'time', 'start'].includes(key))
        return [['data', 0, 'values', 0, key], value + (key === 'weight' ? 0.04 : 1)];
    }
  }
  throw Error('No editable model found');
}

// Vega allocates new gradient and clip IDs on every print. They are not geometry changes.
const stable = (svg: string) => svg.replace(/(clip|gradient)\d+/g, '$1');
export async function verifyEdits(id: string, input: FigureSpec, original: string) {
  const changes = figureParameters(input).map(changeParameter);
  if (!changes.length) changes.push(changeModel(input));
  for (const change of changes) {
    const edited = apply(input, [change]);
    const svg = await renderSVG(await compileFigureAsync(edited));
    if (/NaN|Infinity|<image\b/.test(svg) || stable(svg) === stable(original))
      throw Error(`Invalid or ineffective edit: ${id} ${change[0].join('.')}`);
  }
  return changes.map(([path]) => path.join('.'));
}
