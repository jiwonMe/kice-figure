import type {FigureSpec} from '../types.js'
import type {Path} from './figure-path.js'

export type FigureParameter = {
  path: Path
  key: string
  label: string
  value: number | string | boolean
  bounds?: [number, number, number]
  options?: { value: string; label: string }[]
}

/** Edit the literal input, never the Vega expression or a derived signal's cached default. */
export function figureParameters(doc: FigureSpec): FigureParameter[] {
  const parameters: FigureParameter[] = []
  doc.signals?.forEach((signal, index) => {
    if (!('value' in signal) || 'init' in signal || 'update' in signal || signal.on?.length) return
    const {name, value, bind} = signal
    if (bind && !('input' in bind)) return
    if (!(typeof value === 'number' && Number.isFinite(value)) && typeof value !== 'boolean' && typeof value !== 'string') return
    const parameter: FigureParameter = {
      path: ['signals', index, 'value'], key: name, label: bind?.name || signal.description || name, value,
    }
    if (bind && 'options' in bind) {
      // Only string choices can safely round-trip through the editor's text select.
      if (typeof value !== 'string' || !bind.options.every((v) => typeof v === 'string')) return
      parameter.options = bind.options.map((v, i) => ({value: v, label: bind.labels?.[i] ?? v}))
    } else if (typeof value === 'number' && bind?.input === 'range') {
      const {min = Math.min(0, value), max = Math.max(100, value), step = 1} = bind as import('vega').BindRange
      if (max > min && step > 0) parameter.bounds = [min, max, step]
    }
    parameters.push(parameter)
  })
  return parameters
}
