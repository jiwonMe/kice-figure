import { parse, View, type Loader, type Spec } from 'vega'

export function figureView(spec: Spec, loader: Loader) {
  return new View(parse(spec), { renderer: 'none', loader })
}
