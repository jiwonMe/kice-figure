import { Check } from 'lucide-react'
import { choice, type Motion } from '../../src/math/motion/inputs'
import { external } from '../../src/math/motion/local'
import type { Declaration } from '../../src/math/source'
import type { MathInspection } from '../../src/math/types'
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '../components/ui/dropdown-menu'

export function dimension(m: Motion, q: Declaration) {
  const f = q.fields
  const number = (n: number) => String(+n.toFixed(3))
  switch (m.local) {
    case 'free':
      return ['자유점', q.id]
    case 'turn':
      return ['회전각', number(q.kind === 'ArcEnd' ? (+f.angle * 180) / Math.PI : +f.angle) + '°']
    case 'division':
      return [external(q) ? '외분비' : '내분비', number(+f.m) + ' ∶ ' + number(+f.n)]
    case 'path':
      return ['경로 위치', 't = ' + number(+f.t)]
    case 'dilate':
      return ['배율', number(+f.factor) + '×']
    case 'offset':
      return ['거리', number(+f.offset)]
    case 'space':
      return ['공간 좌표', 'X · Z']
  }
}

type Props = {
  m: Motion
  row: Declaration
  drive?: string
  ins: MathInspection
  choose: (name: string) => void
}
export function DriveOptions({ m, row, drive, ins, choose }: Props) {
  const current = choice(m, drive)
  const directValue = current && dimension(m, row)
  return (
    <>
      {directValue &&
        (m.local !== 'free' || m.drives.some((d) => d.saved)) &&
        m.drives
          .filter((g) => !g.support)
          .map((g) => (
            <DropdownMenuItem key={g.name} onSelect={() => choose(g.name)}>
              <Check aria-hidden style={{ visibility: g.name === current?.name ? 'visible' : 'hidden' }} />
              <span>{m.local === 'free' ? '자유 이동' : directValue[0] + ' 조절'}</span>
              <small className="mc-variable" aria-hidden>
                {directValue[1]}
              </small>
            </DropdownMenuItem>
          ))}
      {directValue && !m.drives.some((d) => d.custom) && m.drives.some((d) => d.support) && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{directValue.join(' ')} 유지</DropdownMenuLabel>
        </>
      )}
      {m.drives
        .filter((g) => !directValue || g.support)
        .map((g) => (
          <DropdownMenuItem key={g.name} onSelect={() => choose(g.name)}>
            <Check aria-hidden style={{ visibility: g.name === current?.name ? 'visible' : 'hidden' }} />
            <span>
              {g.caption ?? g.name}
              {g.custom
                ? '만'
                : g.inputs[0].peer
                  ? ' 평행이동'
                  : g.support
                    ? ins.points[g.inputs[0].owner]
                      ? ' 이동'
                      : ' 조절'
                    : m.drives.length > 1
                      ? g.inputs.some(
                          (q) =>
                            q.owner !== g.inputs[0].owner || (q.owner === '@' && q.field !== g.inputs[0].field),
                        )
                        ? ' 함께'
                        : '만'
                      : ''}
            </span>
            {g.inactive && <small className="mc-variable">현재 고정</small>}
            {!g.inactive && g.inputs.length === 1 && g.inputs[0].owner === '@' && (
              <small className="mc-variable" aria-hidden>
                {+g.inputs[0].value.toPrecision(5)}
              </small>
            )}
          </DropdownMenuItem>
        ))}
    </>
  )
}
