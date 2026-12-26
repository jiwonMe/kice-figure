import { t } from '../../src/i18n/index'
import type { Control, ExperimentId } from '../../src/integrated/catalog'
import { definition } from '../../src/integrated/catalog'
import { formatPosition } from '../../src/integrated/model'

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
  c.options ? t(c.options[value]) : [value, t(c.unit)].filter((v) => v !== '').join(' ')

/** formatPosition also draws into figures, so only its on-screen unit is translated. */
export function positionLabel(id: ExperimentId, x: number) {
  const { unit } = definition(id).axis,
    text = formatPosition(id, x)
  return unit && text.endsWith(' ' + unit) ? text.slice(0, -unit.length) + t(unit) : text
}
