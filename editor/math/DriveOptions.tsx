import { t } from '../../src/i18n/index'
import { Check, Move, MoveHorizontal } from 'lucide-react'
import { choice, type Drive, type Motion } from '../../src/math/motion/inputs'
import { external } from '../../src/math/motion/local'
import type { Declaration } from '../../src/math/source'
import type { MathInspection } from '../../src/math/types'
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '../components/ui/dropdown-menu'

export function dimension(m: Motion, q: Declaration) {
  const f = q.fields
  const number = (n: number) => String(+n.toFixed(3))
  switch (m.local) {
    case 'free':
      return [t('자유점'), q.id]
    case 'turn':
      return [t('회전각'), number(q.kind === 'ArcEnd' ? (+f.angle * 180) / Math.PI : +f.angle) + '°']
    case 'division':
      return [external(q) ? t('외분비') : t('내분비'), number(+f.m) + ' ∶ ' + number(+f.n)]
    case 'path':
      return [t('경로 위치'), 't = ' + number(+f.t)]
    case 'dilate':
      return [t('배율'), number(+f.factor) + '×']
    case 'offset':
      return [t('거리'), number(+f.offset)]
    case 'space':
      return [t('공간 좌표'), 'X · Z']
  }
}

export type DrivePreview = { id: string; name: string }
export type InspectDrive = (preview?: DrivePreview) => void

export function Direction({ drive }: { drive: Drive }) {
  if (drive.inactive || drive.axis === undefined) return null
  if (!drive.axis) return <Move className="mc-direction" aria-hidden />
  const angle = Math.atan2(drive.axis.y, drive.axis.x)
  return <MoveHorizontal aria-hidden className="mc-direction" style={{ transform: 'rotate(' + angle + 'rad)' }} />
}

type Props = {
  inspect: InspectDrive
  m: Motion
  row: Declaration
  drive?: string
  ins: MathInspection
  choose: (name: string) => void
}
export function DriveOptions({ m, row, drive, ins, choose, inspect }: Props) {
  // Radix moves focus for pointer and arrow-key navigation. Preview a
  // guide independently of the stored selection, including in groups.
  const item = (g: Drive) => ({
    onFocus: () => inspect({ id: m.id, name: g.name }),
    onBlur: () => inspect(),
    onSelect: () => choose(g.name),
  })
  const current = choice(m, drive)
  const directValue = current && dimension(m, row)
  return (
    <>
      {directValue &&
        (m.local !== 'free' || m.drives.some((d) => d.saved || d.held)) &&
        m.drives
          .filter((g) => !g.support)
          .map((g) => (
            <DropdownMenuItem key={g.name} {...item(g)}>
              <Check aria-hidden style={{ visibility: g.name === current?.name ? 'visible' : 'hidden' }} />
              <span>{m.local === 'free' ? t('자유 이동') : t('{0} 조절', directValue[0])}</span>
              <small className="mc-variable" aria-hidden>
                {directValue[1]}
              </small>
            </DropdownMenuItem>
          ))}
      {directValue && !m.drives.some((d) => d.custom || d.held) && m.drives.some((d) => d.support) && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{t('{0} 유지', directValue.join(' '))}</DropdownMenuLabel>
        </>
      )}
      {m.drives
        .filter((g) => !directValue || g.support)
        .map((g) => (
          <DropdownMenuItem key={g.name} {...item(g)}>
            <Check aria-hidden style={{ visibility: g.name === current?.name ? 'visible' : 'hidden' }} />
            <span>
              {g.caption ?? g.name}
              {g.held
                ? ''
                : g.custom
                  ? t('만')
                  : g.inputs[0].peer
                    ? t(' 평행이동')
                    : g.support
                      ? ins.points[g.inputs[0].owner]
                        ? t(' 이동')
                        : t(' 조절')
                      : m.drives.length > 1
                        ? g.inputs.some(
                            (q) =>
                              q.owner !== g.inputs[0].owner || (q.owner === '@' && q.field !== g.inputs[0].field),
                          )
                          ? t(' 함께')
                          : t('만')
                        : ''}
            </span>
            {m.drives.length > 1 && <Direction drive={g} />}
            {g.inactive && <small className="mc-variable">{t('현재 고정')}</small>}
            {!g.inactive && !g.held && g.inputs.length === 1 && g.inputs[0].owner === '@' && (
              <small className="mc-variable" aria-hidden>
                {+g.inputs[0].value.toPrecision(5)}
              </small>
            )}
          </DropdownMenuItem>
        ))}
    </>
  )
}
