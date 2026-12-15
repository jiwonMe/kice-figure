import { fixed, type Experiment, type Series } from '../../../src/physics/suspension/model'
import { limits, type SuspensionLabMark } from '../../../src/physics/suspension/types'

export type Parameter = keyof typeof limits
export const fields = {
  mass: ['차체 질량', 'kg', 1],
  stiffness: ['스프링 강성', 'kN/m', 0.1],
  dampingRatio: ['감쇠비', '', 0.01],
  speed: ['차속', 'km/h', 1],
  heightMm: ['높이', 'mm', 1],
  lengthM: ['길이', 'm', 0.05],
  gapM: ['방지턱 사이 간격', 'm', 0.1],
} as const

export function fieldLabel(key: Parameter, m: SuspensionLabMark) {
  if (key === 'heightMm' && m.road === 'dip') return '깊이'
  if (key === 'lengthM' && m.road === 'wave') return '파장'
  return fields[key][0]
}

export function measurements(m: SuspensionLabMark, { current, reference }: Experiment) {
  const continuous = m.road === 'flat' || m.road === 'wave'
  function value(key: keyof Pick<Series, 'peak' | 'rms' | 'travel' | 'naturalHz' | 'damping'>,
    label: string, unit: string, digits = 3) {
    const format = (s: Series) => s[key] == null ? '—' : fixed(s[key], digits)
    return { key, label, unit, value: format(current), reference: reference && format(reference) }
  }
  return [
    value('peak', '최대 차체 가속도', 'm/s²'),
    value('rms', continuous ? '전체 구간 RMS' : '통과 후 3초 RMS', 'm/s²'),
    value('travel', '최대 상대 변위', 'mm'),
    value('naturalHz', '고유 진동수', 'Hz', 2),
    value('damping', '감쇠 계수', 'kN·s/m', 3),
  ]
}
