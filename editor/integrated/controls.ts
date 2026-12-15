import type { Control } from '../../src/integrated/catalog'

export const boundControl = ({ min, max, step }: Control, v: number) =>
  Math.min(max, Math.max(min, +(min + step * Math.round((v - min) / step)).toFixed(6)))

export const valueLabel = (c: Control, value: number) =>
  c.options?.[value] ?? [value, c.unit].filter((v) => v !== '').join(' ')
