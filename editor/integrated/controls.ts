import type { Control } from '../../src/integrated/catalog'

// A slider tick is a convenient increment. Direct input can use every
// value allowed by the lab, including a gravity of 9.81 or 157 coil turns.
export function boundControl({ key, min, max, step }: Control, v: number) {
  const n = key === 'ions' ? 2 * Math.round(v / 2) : Number.isInteger(step) ? Math.round(v) : +v.toFixed(6)
  return Math.min(max, Math.max(min, n))
}

export function fineStep({ key, step }: Control) {
  return key === 'ions' ? 2 : Number.isInteger(step) ? 1 : step / 10
}

export const valueLabel = (c: Control, value: number) =>
  c.options?.[value] ?? [value, c.unit].filter((v) => v !== '').join(' ')
