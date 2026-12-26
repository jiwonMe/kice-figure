import { t as tr } from '../../src/i18n/index'
import { Numeric } from '../properties/PropertyControls'
import { Toggle } from '../properties/DialFields'
import type { ApparatusFrame } from '../../src/apparatus/apparatus-geometry'
import type { CommonFields } from '../properties/OffsetFields'
import { OffsetFields } from '../properties/OffsetFields'
import type { Path } from '../model'

const shades = {
  white: tr('흰색'),
  '#eee': tr('아주 밝은 회색'),
  '#d9d9d9': tr('밝은 회색'),
  '#ccc': tr('연회색'),
  '#999': tr('회색'),
  '#555': tr('진회색'),
  black: tr('검정'),
}
type Props = { frame: ApparatusFrame; p: Path; fields: CommonFields; fs: number }

export function SuspensionFields({ frame: f, p, fields, fs }: Props) {
  const { num, choose, optional } = fields,
    h = f.unit.hang
  if (!h) return null
  const path = [...p, 'hang']
  return (
    <>
      {choose([...path, 'kind'], tr('매단 방식'), { cord: tr('실'), spring: tr('용수철'), none: tr('선 없이 연결') })}
      {f.suspension && (
        <>
          {h.kind === 'spring' && (
            <>
              {num([...path, 'coils'], tr('감은 수'), f.suspension.coils, 1, 256, 1)}
              {num([...path, 'radius'], tr('코일 반지름'), f.suspension.radius, 0.1, 150)}
            </>
          )}
          {num([...path, 'offset'], tr('물체의 연결점 X'), 0, -f.unit.width / 2, f.unit.width / 2)}
          {optional([...path, 'corners'], tr('직각 기호'), { top: tr('위'), bottom: tr('아래'), both: tr('양쪽') })}
          {h.corners && num([...path, 'cornerSize'], tr('직각 기호 크기'), fs * 0.35, 0.1, 100)}
          {num([...path, 'strokeWidth'], tr('연결선 굵기'), 1, 0.1, 20)}
          <OffsetFields
            fields={fields}
            p={[...path, 'label']}
            label={tr('연결 표기')}
            value={h.label}
            fs={fs}
            dx={fs * 0.72 + (h.kind === 'spring' ? f.suspension.radius : 0)}
            leader
          />
        </>
      )}
    </>
  )
}

export function RigFields({ frame: f, p, fields }: Props) {
  const { num, choose, optional, toggle, set, clear } = fields
  const { rig: r, unit: u } = f
  if (!r) return null
  switch (r.kind) {
    case 'metalSphere':
    case 'chargingRod': {
      const sphere = r.kind === 'metalSphere',
        t = [...p, 'charge'],
        q = [...p, 'pedestal']
      return (
        <>
          {sphere ? (
            <>
              <Numeric
                name={tr('구 지름')}
                value={u.width}
                bounds={[0.1, 500, 0.1]}
                change={(width) => set(p, { ...u, width, height: width + r.stand }, true)}
              />
              <Toggle
                label={tr('절연 받침')}
                checked={r.stand > 0}
                onChange={(v) => set([...p, 'height'], u.width * (v ? 2.65 : 1))}
              />
              {r.stand > 0 && (
                <>
                  <Numeric
                    name={tr('받침 높이')}
                    value={r.stand}
                    bounds={[0, 800, 0.1]}
                    change={(v) => set([...p, 'height'], u.width + v, true)}
                  />
                  {num([...q, 'foot'], tr('발판 너비'), r.foot, 0.1, 400)}
                  {num([...q, 'stem'], tr('기둥 두께'), r.stem, 0.1, 40)}
                  {num([...q, 'collar'], tr('받침 고리'), r.collar, 0, 60)}
                </>
              )}
            </>
          ) : (
            toggle([...p, 'openBack'], tr('밑면 생략'))
          )}
          <Toggle
            label={tr('전하 기호')}
            checked={!!u.charge}
            onChange={(v) =>
              v ? set(t, { sign: sphere ? 'positive' : 'negative', count: sphere ? 5 : 10 }) : clear(t)
            }
          />
          {u.charge && (
            <>
              {!sphere && toggle([...t, 'tip'], tr('끝부분에도 표시'))}
              {choose([...t, 'sign'], tr('부호'), { positive: tr('양전하 ＋'), negative: tr('음전하 −') })}
              {num([...t, 'count'], tr('기호 수'), 5, 1, 256, 1)}
              {num([...t, 'size'], tr('기호 크기'), r.size, 0.1, 100)}
              {num([...t, 'spacing'], tr('표면과 간격'), r.spacing, 0, 200)}
              {num([...t, 'strokeWidth'], tr('기호 굵기'), u.strokeWidth ?? 1, 0.1, 14)}
              {sphere && (
                <>
                  {num([...t, 'start'], tr('첫 기호 각도'), r.start, -360, 360)}
                  {num([...t, 'sweep'], tr('분포 각도'), r.sweep, -360, 360)}
                </>
              )}
            </>
          )}
        </>
      )
    }
    case 'load':
      return !u.depth ? num([...p, 'corner'], tr('모서리 반지름'), 0, 0, Math.min(u.width, u.height) / 2) : null
    case 'scale': {
      const t = [...p, 'scale']
      return (
        <>
          {choose([...t, 'style'], tr('저울 모양'), { digital: tr('전자저울'), pan: tr('접시형'), column: tr('기둥형') })}
          <OffsetFields
            fields={fields}
            p={[...t, 'reading']}
            value={u.scale?.reading}
            label={tr('표시값')}
            fs={r.displayHeight * 0.815}
          />
          {toggle([...t, 'segments'], tr('디지털 숫자'))}
          {r.style !== 'pan' && num([...t, 'plate'], tr('저울판 너비 비율'), r.plate, 0.01, 1, 0.001)}
          {r.style === 'digital' && num([...t, 'plateHeight'], tr('저울판 두께'), r.ledge, 0.1, u.height * 0.65)}
          {num([...t, 'screen'], tr('표시창 너비 비율'), r.screen, 0.01, 1, 0.001)}
          {r.style === 'column' ? (
            <>
              {num([...t, 'columnX'], tr('기둥 위치'), r.columnX)}
              {num([...t, 'columnHeight'], tr('기둥 높이'), r.columnHeight, 0.1, 700)}
            </>
          ) : (
            <>
              {num([...t, 'buttons'], tr('버튼 수'), r.buttons, 0, r.style === 'pan' ? 1 : 3, 1)}
              {r.style === 'digital' && r.buttons > 1 && toggle([...t, 'stacked'], tr('버튼 세로 배치'))}
            </>
          )}
        </>
      )
    }
    case 'solenoid': {
      const t = [...p, 'coil']
      return (
        <>
          {toggle([...t, 'vertical'], tr('세로형 코일'))}
          {num([...t, 'turns'], tr('감은 수'), r.turns, 1, 400, 1)}
          {num([...t, 'depth'], tr('고리 깊이'), r.depth, 0.1, Math.min(u.width * 0.465, r.rim ? u.height * 0.35 : Infinity))}
          {num([...t, 'startLead'], tr('왼쪽 단자 길이'), r.startLead, 0, 500)}
          {num([...t, 'endLead'], tr('오른쪽 단자 길이'), r.endLead, 0, 500)}
          {toggle([...t, 'reverse'], tr('감는 방향 반전'))}
        </>
      )
    }
    case 'springScale': {
      const t = [...p, 'gauge']
      return (
        <>
          {num([...t, 'extension'], tr('늘어난 길이'), r.extension, 0, 600)}
          {num([...t, 'ticks'], tr('눈금 수'), r.ticks, 1, 256, 1)}
          <Toggle
            label={tr('눈금 숫자')}
            checked={!!r.max}
            onChange={(v) => (v ? set([...t, 'max'], r.ticks) : clear([...t, 'max']))}
          />
          {r.max && (
            <>
              {num([...t, 'max'], tr('최대 눈금값'), r.ticks, 0.01, 10000)}
              {num([...t, 'fontSize'], tr('숫자 크기'), r.fontSize, 1, 100)}
            </>
          )}
        </>
      )
    }
    case 'stand': {
      const t = [...p, 'stand']
      return (
        <>
          {num([...t, 'altitude'], tr('고정쇠 높이'), r.altitude, r.bar, u.height)}
          {num([...t, 'reach'], tr('걸이 위치'), r.reach, f.base.x - r.end, f.base.x - r.start)}
          {num([...t, 'overhang'], tr('가로대 오른쪽 길이'), r.end - f.base.x, 0, u.width)}
          {num([...t, 'foot'], tr('받침 너비'), r.foot, 0.1, 600)}
          {toggle([...t, 'round'], tr('원형 받침'))}
        </>
      )
    }
    case 'pulley':
      return (
        <>
          {toggle([...p, 'coupled'], tr('양쪽 실 길이 연동'))}
          {toggle([...p, 'spokes'], tr('바퀴살'))}
          <p className="science-help">
            {tr('물체를 추가하면 왼쪽, 오른쪽 순서로 매달립니다. 연동한 두 추는 한쪽을 위로 끌면 반대쪽이 내려갑니다.')}
          </p>
        </>
      )
    case 'magnet':
    case 'cylinder': {
      const t = [...p, 'magnet'],
        q = [...p, 'cylinder']
      return (
        <>
          {r.magnet && (
            <>
              {choose([...t, 'first'], r.horizontal ? tr('왼쪽 극') : tr('위쪽 극'), { N: tr('N극'), S: tr('S극') })}
              {num([...t, 'split'], tr('두 극의 경계'), 0.5, 0.01, 0.99, 0.001)}
              {toggle([...t, 'symbols'], tr('극 기호'), true)}
              {u.magnet?.symbols !== false && (
                <>
                  {num([...t, 'fontSize'], tr('기호 크기'), r.fontSize, 1, 100)}
                  {toggle([...t, 'relief'], tr('기호 흰 테두리'))}
                </>
              )}
              <Toggle label={tr('원통형 자석')} checked={r.cyl} onChange={(v) => (v ? set(q, {}) : clear(q))} />
            </>
          )}
          <Toggle
            label={tr('가로 방향')}
            checked={r.horizontal}
            onChange={(horizontal) => {
              const size = { width: u.height, height: u.width }
              set(p, {
                ...u,
                ...size,
                ...(r.magnet && { magnet: { ...u.magnet, horizontal } }),
                ...(r.cyl && { cylinder: { ...u.cylinder, horizontal } }),
              })
            }}
          />
          {r.cyl && (
            <>
              {num([...q, 'arc'], tr('단면 깊이'), r.arc, 0.1, 300)}
              {choose(
                [...q, 'face'],
                tr('보이는 면'),
                { first: r.horizontal ? tr('왼쪽') : tr('위쪽'), last: r.horizontal ? tr('오른쪽') : tr('아래쪽'), both: tr('양쪽') },
                r.horizontal ? 'last' : 'first',
              )}
              {!r.magnet && (
                <>
                  {optional([...q, 'first'], r.horizontal ? tr('왼쪽 면') : tr('윗면'), shades, tr('기본'))}
                  {optional([...q, 'last'], r.horizontal ? tr('오른쪽 면') : tr('밑면'), shades, tr('기본'))}
                  {toggle([...q, 'hidden'], tr('숨은 모서리'))}
                  {toggle([...q, 'shaded'], tr('옆면 명암'))}
                </>
              )}
            </>
          )}
        </>
      )
    }
    default:
      return null
  }
}
