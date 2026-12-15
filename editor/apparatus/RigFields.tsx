import { Numeric } from '../properties/PropertyControls'
import { Toggle } from '../properties/DialFields'
import type { ApparatusFrame } from '../../src/apparatus/apparatus-geometry'
import type { CommonFields } from '../properties/OffsetFields'
import { OffsetFields } from '../properties/OffsetFields'
import type { Path } from '../model'

const shades = {
  white: '흰색',
  '#eee': '아주 밝은 회색',
  '#d9d9d9': '밝은 회색',
  '#ccc': '연회색',
  '#999': '회색',
  '#555': '진회색',
  black: '검정',
}
type Props = { frame: ApparatusFrame; p: Path; fields: CommonFields; fs: number }

export function SuspensionFields({ frame: f, p, fields, fs }: Props) {
  const { num, choose, optional } = fields,
    h = f.unit.hang
  if (!h) return null
  const path = [...p, 'hang']
  return (
    <>
      {choose([...path, 'kind'], '매단 방식', { cord: '실', spring: '용수철', none: '선 없이 연결' })}
      {f.suspension && (
        <>
          {h.kind === 'spring' && (
            <>
              {num([...path, 'coils'], '감은 수', f.suspension.coils, 1, 256, 1)}
              {num([...path, 'radius'], '코일 반지름', f.suspension.radius, 0.1, 150)}
            </>
          )}
          {num([...path, 'offset'], '물체의 연결점 X', 0, -f.unit.width / 2, f.unit.width / 2)}
          {optional([...path, 'corners'], '직각 기호', { top: '위', bottom: '아래', both: '양쪽' })}
          {h.corners && num([...path, 'cornerSize'], '직각 기호 크기', fs * 0.35, 0.1, 100)}
          {num([...path, 'strokeWidth'], '연결선 굵기', 1, 0.1, 20)}
          <OffsetFields
            fields={fields}
            p={[...path, 'label']}
            label="연결 표기"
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
                name="구 지름"
                value={u.width}
                bounds={[0.1, 500, 0.1]}
                change={(width) => set(p, { ...u, width, height: width + r.stand }, true)}
              />
              <Toggle
                label="절연 받침"
                checked={r.stand > 0}
                onChange={(v) => set([...p, 'height'], u.width * (v ? 2.65 : 1))}
              />
              {r.stand > 0 && (
                <>
                  <Numeric
                    name="받침 높이"
                    value={r.stand}
                    bounds={[0, 800, 0.1]}
                    change={(v) => set([...p, 'height'], u.width + v, true)}
                  />
                  {num([...q, 'foot'], '발판 너비', r.foot, 0.1, 400)}
                  {num([...q, 'stem'], '기둥 두께', r.stem, 0.1, 40)}
                  {num([...q, 'collar'], '받침 고리', r.collar, 0, 60)}
                </>
              )}
            </>
          ) : (
            toggle([...p, 'openBack'], '밑면 생략')
          )}
          <Toggle
            label="전하 기호"
            checked={!!u.charge}
            onChange={(v) =>
              v ? set(t, { sign: sphere ? 'positive' : 'negative', count: sphere ? 5 : 10 }) : clear(t)
            }
          />
          {u.charge && (
            <>
              {!sphere && toggle([...t, 'tip'], '끝부분에도 표시')}
              {choose([...t, 'sign'], '부호', { positive: '양전하 ＋', negative: '음전하 −' })}
              {num([...t, 'count'], '기호 수', 5, 1, 256, 1)}
              {num([...t, 'size'], '기호 크기', r.size, 0.1, 100)}
              {num([...t, 'spacing'], '표면과 간격', r.spacing, 0, 200)}
              {num([...t, 'strokeWidth'], '기호 굵기', u.strokeWidth ?? 1, 0.1, 14)}
              {sphere && (
                <>
                  {num([...t, 'start'], '첫 기호 각도', r.start, -360, 360)}
                  {num([...t, 'sweep'], '분포 각도', r.sweep, -360, 360)}
                </>
              )}
            </>
          )}
        </>
      )
    }
    case 'load':
      return !u.depth ? num([...p, 'corner'], '모서리 반지름', 0, 0, Math.min(u.width, u.height) / 2) : null
    case 'scale': {
      const t = [...p, 'scale']
      return (
        <>
          {choose([...t, 'style'], '저울 모양', { digital: '전자저울', pan: '접시형', column: '기둥형' })}
          <OffsetFields
            fields={fields}
            p={[...t, 'reading']}
            value={u.scale?.reading}
            label="표시값"
            fs={r.displayHeight * 0.815}
          />
          {toggle([...t, 'segments'], '디지털 숫자')}
          {r.style !== 'pan' && num([...t, 'plate'], '저울판 너비 비율', r.plate, 0.01, 1, 0.001)}
          {r.style === 'digital' && num([...t, 'plateHeight'], '저울판 두께', r.ledge, 0.1, u.height * 0.65)}
          {num([...t, 'screen'], '표시창 너비 비율', r.screen, 0.01, 1, 0.001)}
          {r.style === 'column' ? (
            <>
              {num([...t, 'columnX'], '기둥 위치', r.columnX)}
              {num([...t, 'columnHeight'], '기둥 높이', r.columnHeight, 0.1, 700)}
            </>
          ) : (
            <>
              {num([...t, 'buttons'], '버튼 수', r.buttons, 0, r.style === 'pan' ? 1 : 3, 1)}
              {r.style === 'digital' && r.buttons > 1 && toggle([...t, 'stacked'], '버튼 세로 배치')}
            </>
          )}
        </>
      )
    }
    case 'solenoid': {
      const t = [...p, 'coil']
      return (
        <>
          {toggle([...t, 'vertical'], '세로형 코일')}
          {num([...t, 'turns'], '감은 수', r.turns, 1, 400, 1)}
          {num([...t, 'depth'], '고리 깊이', r.depth, 0.1, Math.min(u.width * 0.465, r.rim ? u.height * 0.35 : Infinity))}
          {num([...t, 'startLead'], '왼쪽 단자 길이', r.startLead, 0, 500)}
          {num([...t, 'endLead'], '오른쪽 단자 길이', r.endLead, 0, 500)}
          {toggle([...t, 'reverse'], '감는 방향 반전')}
        </>
      )
    }
    case 'springScale': {
      const t = [...p, 'gauge']
      return (
        <>
          {num([...t, 'extension'], '늘어난 길이', r.extension, 0, 600)}
          {num([...t, 'ticks'], '눈금 수', r.ticks, 1, 256, 1)}
          <Toggle
            label="눈금 숫자"
            checked={!!r.max}
            onChange={(v) => (v ? set([...t, 'max'], r.ticks) : clear([...t, 'max']))}
          />
          {r.max && (
            <>
              {num([...t, 'max'], '최대 눈금값', r.ticks, 0.01, 10000)}
              {num([...t, 'fontSize'], '숫자 크기', r.fontSize, 1, 100)}
            </>
          )}
        </>
      )
    }
    case 'stand': {
      const t = [...p, 'stand']
      return (
        <>
          {num([...t, 'altitude'], '고정쇠 높이', r.altitude, r.bar, u.height)}
          {num([...t, 'reach'], '걸이 위치', r.reach, f.base.x - r.end, f.base.x - r.start)}
          {num([...t, 'overhang'], '가로대 오른쪽 길이', r.end - f.base.x, 0, u.width)}
          {num([...t, 'foot'], '받침 너비', r.foot, 0.1, 600)}
          {toggle([...t, 'round'], '원형 받침')}
        </>
      )
    }
    case 'pulley':
      return (
        <>
          {toggle([...p, 'coupled'], '양쪽 실 길이 연동')}
          {toggle([...p, 'spokes'], '바퀴살')}
          <p className="science-help">
            물체를 추가하면 왼쪽, 오른쪽 순서로 매달립니다. 연동한 두 추는 한쪽을 위로 끌면 반대쪽이 내려갑니다.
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
              {choose([...t, 'first'], r.horizontal ? '왼쪽 극' : '위쪽 극', { N: 'N극', S: 'S극' })}
              {num([...t, 'split'], '두 극의 경계', 0.5, 0.01, 0.99, 0.001)}
              {toggle([...t, 'symbols'], '극 기호', true)}
              {u.magnet?.symbols !== false && (
                <>
                  {num([...t, 'fontSize'], '기호 크기', r.fontSize, 1, 100)}
                  {toggle([...t, 'relief'], '기호 흰 테두리')}
                </>
              )}
              <Toggle label="원통형 자석" checked={r.cyl} onChange={(v) => (v ? set(q, {}) : clear(q))} />
            </>
          )}
          <Toggle
            label="가로 방향"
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
              {num([...q, 'arc'], '단면 깊이', r.arc, 0.1, 300)}
              {choose(
                [...q, 'face'],
                '보이는 면',
                { first: r.horizontal ? '왼쪽' : '위쪽', last: r.horizontal ? '오른쪽' : '아래쪽', both: '양쪽' },
                r.horizontal ? 'last' : 'first',
              )}
              {!r.magnet && (
                <>
                  {optional([...q, 'first'], r.horizontal ? '왼쪽 면' : '윗면', shades, '기본')}
                  {optional([...q, 'last'], r.horizontal ? '오른쪽 면' : '밑면', shades, '기본')}
                  {toggle([...q, 'hidden'], '숨은 모서리')}
                  {toggle([...q, 'shaded'], '옆면 명암')}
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
