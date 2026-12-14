import { DimensionProjection } from '../../properties/MeasurementFields'
import { Plus, Trash2, Copy, ArrowLeftRight, Unlink, Link2 } from 'lucide-react'
import { Toggle } from '../../properties/DialFields'
import type { MotionAnchor, MotionTrackMark } from '../../../src/physics/mechanics/motion-types'
import { SoundFields } from '../waves/SoundFields'
import { motionLayout } from '../../../src/physics/mechanics/motion-geometry'
import {
  addMotionPart,
  canAttach,
  intervalEdge,
  motionPart,
  placeBody,
  removeMotionPart,
} from '../../../src/physics/mechanics/motion-edit'
import { motionSheet } from '../../../src/physics/mechanics/motion-sheet'
import { scienceSheet } from '../../../src/science-edit'
import { Section, Numeric } from '../../properties/PropertyControls'
import { OffsetFields } from '../../properties/OffsetFields'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { Path } from '../../model'

type Props = ScienceProps<MotionTrackMark>
const kinds = { ticks: '눈금', intervals: '구간', walls: '벽', springs: '용수철', guides: '거리선' }
const shapes = {
  block: '사각형',
  ball: '공',
  tray: '받침대',
  cart: '수레',
  trolley: '실험용 수레',
  car: '자동차',
  cube: '입체 블록',
  stone: '컬링 스톤',
  speaker: '음원',
  soundMeter: '음파 측정기',
}
const pinned = { left: '왼쪽에 붙이기', right: '오른쪽에 붙이기', top: '위에 쌓기' }
function Data({ mark: m, base, update }: Props) {
  return (
    <>
      <Spreadsheet title="물체와 화살표" sheet={motionSheet(m, base)} update={update} />
      <p className="science-help">
        화살표 길이는 오른쪽과 위쪽이 양수입니다. 연결된 물체의 위치는 기준 물체에서 조절하세요.
      </p>
      {!!m.intervals?.length && (
        <Spreadsheet
          title="구간"
          update={update}
          sheet={scienceSheet(
            m.intervals,
            [...base, 'intervals'],
            [
              { key: 'from', name: '시작', numeric: true },
              { key: 'to', name: '끝', numeric: true },
              { key: 'thickness', name: '두께', numeric: true },
            ],
            (intervals) => motionLayout({ ...m, intervals }),
          )}
        />
      )}
      {!!m.ticks?.length && (
        <Spreadsheet
          title="눈금"
          update={update}
          sheet={scienceSheet(
            m.ticks,
            [...base, 'ticks'],
            [
              { key: 'at', name: '위치', numeric: true },
              { key: 'size', name: '크기', numeric: true, optional: true },
            ],
          )}
        />
      )}
    </>
  )
}
export function MotionControls(props: Props) {
  const { mark: m, focusPart, dataTab, selectPart } = props
  if (dataTab) return <Data {...props} />
  const fields = controls(props)
  const { num, text, set, clear, choose, toggle, change, optional } = fields
  const layout = motionLayout(m),
    { fontSize: fs, size, positions } = layout
  const key = motionPart(m, focusPart ?? '') ? focusPart! : 'bodies:' + m.bodies[0].id
  const sel = motionPart(m, key)!
  const selected = sel.kind === 'bodies' || sel.kind === 'arrows' ? sel.i : 0
  const options: [string, string][] = [['track', '수평면과 좌표축']]
  m.bodies.forEach((b) => {
    options.push(['bodies:' + b.id, '물체 ' + b.id])
    if (b.arrow) options.push(['arrows:' + b.id, b.id + ' 화살표'])
  })
  for (const k of Object.keys(kinds) as (keyof typeof kinds)[])
    m[k]?.forEach((_, i) => options.push([k + ':' + i, kinds[k] + ' ' + (i + 1)]))
  function add(k: Parameters<typeof addMotionPart>[1]) {
    const { key, next } = addMotionPart(m, k, selected)
    selectPart(key, next)
  }
  const remove = (label: string, disabled = false) => (
    <div className="science-row">
      <button className="remove" disabled={disabled} onClick={() => selectPart('', removeMotionPart(m, key))}>
        <Trash2 />
        {label} 삭제
      </button>
    </div>
  )
  function anchor(a: MotionAnchor, p: Path, name: string) {
    const point = layout.anchor(a)
    return (
      <>
        <Pick
          label={name}
          value={typeof a === 'object' && 'body' in a ? 'id:' + a.body : ''}
          options={[['', '직접 지정'], ...m.bodies.map((b): [string, string] => ['id:' + b.id, '물체 ' + b.id])]}
          change={(v) =>
            set(
              p,
              v
                ? {
                    body: v.slice(3),
                    edge: sel.kind === 'springs' ? (name === '시작' ? 'right' : 'left') : 'bottom',
                  }
                : point,
            )
          }
        />
        {typeof a === 'number' ? (
          num(p, name + ' 위치')
        ) : 'body' in a ? (
          choose([...p, 'edge'], name + ' 지점', {
            center: '가운데',
            left: '왼쪽',
            right: '오른쪽',
            top: '위',
            bottom: '아래',
            baseLeft: '왼쪽 아래',
            baseRight: '오른쪽 아래',
          })
        ) : (
          <>
            {num([...p, 'x'], name + ' X')}
            {num([...p, 'y'], name + ' Y')}
          </>
        )}
      </>
    )
  }
  function panel() {
    const { i, kind } = sel,
      p = [kind, i]
    switch (kind) {
      case 'bodies': {
        const { body: b, box } = positions[i]
        const linked = typeof b.at !== 'number' ? b.at : undefined
        const targets = m.bodies.filter((a) => canAttach(m, i, a.id))
        return (
          <Section name={'물체 ' + b.id}>
            {choose([...p, 'shape'], '모양', shapes)}
            {(b.shape === 'speaker' || b.shape === 'soundMeter') && <SoundFields {...{ b, box, p, fs, fields }} />}
            <OffsetFields fields={fields} p={[...p, 'label']} value={b.label} label="안쪽 표기" fs={fs} leader />
            <OffsetFields
              fields={fields}
              p={[...p, 'title']}
              value={b.title}
              label="위쪽 표기"
              fs={fs}
              dy={-box.height / 2 - fs * 0.6}
              leader
            />
            <div className="science-row">
              {b.arrow ? (
                <button onClick={() => selectPart('arrows:' + b.id)}>
                  <ArrowLeftRight />
                  화살표 편집
                </button>
              ) : (
                <button onClick={() => add('arrows')}>
                  <Plus />
                  화살표 추가
                </button>
              )}
              <button onClick={() => add('copy')}>
                <Copy />
                복제
              </button>
            </div>
            {!!targets.length && (
              <Pick
                label="기준 물체"
                value={linked?.body ?? ''}
                options={[['', '독립 배치'], ...targets.map((q): [string, string] => [q.id, q.id])]}
                change={(v) => change(placeBody(m, i, v ? { body: v, side: linked?.side ?? 'right' } : undefined))}
              />
            )}
            {linked ? (
              <>
                {choose([...p, 'at', 'side'], '접촉 방향', pinned)}
                {num([...p, 'at', 'offset'], linked.side === 'top' ? '가로 이동' : '간격', 0, -size, 300)}
                <div className="science-row">
                  <button onClick={() => selectPart('bodies:' + linked.body)}>
                    <Link2 />
                    기준 선택
                  </button>
                  <button onClick={() => change(placeBody(m, i))}>
                    <Unlink />
                    분리
                  </button>
                </div>
              </>
            ) : (
              num([...p, 'at'], '위치 X', 0, -size, m.length + size)
            )}
            {num([...p, 'lift'], '바닥에서 높이', 0, -100, 500)}
            {num([...p, 'width'], '너비', size, 1, 500)}
            {num([...p, 'height'], '세로 크기', box.width, 1, 400)}
            {b.shape === 'tray' && (
              <>
                {num([...p, 'floor'], '바닥 두께', box.height * 0.24, 0.1, box.height)}
                {num([...p, 'rim'], '벽 두께', box.height * 0.36, 0.1, box.width / 2)}
                {toggle([...p, 'leftEnd'], '왼쪽 벽', true)}
                {toggle([...p, 'rightEnd'], '오른쪽 벽', true)}
              </>
            )}
            {(!b.shape || b.shape === 'block') && num([...p, 'corner'], '둥근 모서리', 0, 0, box.height / 2)}
            {optional(
              [...p, 'fill'],
              '채움',
              { '#e5e5e5': '옅은 회색', '#b5b5b5': '회색', '#888': '진한 회색', white: '흰색' },
              '기본',
            )}
            <Toggle
              label="점선으로 표시"
              checked={!!b.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
            />
            {remove('물체', m.bodies.length === 1)}
          </Section>
        )
      }
      case 'arrows': {
        const b = m.bodies[i],
          q = ['bodies', i, 'arrow'],
          v = b.arrow!,
          vertical = v.axis === 'y'
        return (
          <Section name={b.id + ' 화살표'}>
            <OffsetFields
              fields={fields}
              p={[...q, 'label']}
              value={v.label}
              label="표기"
              fs={fs}
              dx={vertical ? fs * 0.8 : 0}
              dy={vertical ? 0 : -fs * 0.69}
            />
            {choose([...q, 'axis'], '축', { x: '수평', y: '수직' })}
            <div className="science-row">
              {[-1, 1].map((sign, n) => (
                <button
                  key={sign}
                  aria-pressed={sign === Math.sign(v.length)}
                  onClick={() => set([...q, 'length'], Math.abs(v.length) * sign)}
                >
                  {(vertical ? ['아래쪽', '위쪽'] : ['왼쪽', '오른쪽'])[n]}
                </button>
              ))}
              <button onClick={() => selectPart('bodies:' + b.id)}>물체 선택</button>
            </div>
            <Numeric
              name="길이"
              value={Math.abs(v.length)}
              bounds={[1, 400, 0.1]}
              change={(n) => set([...q, 'length'], n * Math.sign(v.length), true)}
            />
            {toggle([...q, 'inward'], '물체 쪽으로 향함')}
            {num([...q, 'gap'], '물체와 간격', fs * 0.14, 0, 150)}
            {num([...q, 'offset'], '중심선 이동', 0, -100, 100)}
            {num([...q, 'headSize'], '촉 길이', fs * 0.45, 1, 80)}
            {num([...q, 'strokeWidth'], '선 굵기', (m.strokeWidth ?? 1.22) * 1.44, 0.1, 12)}
            {remove('화살표')}
          </Section>
        )
      }
      case 'walls': {
        const wall = m.walls![i]
        return (
          <Section name={'벽 ' + (i + 1)}>
            {choose([...p, 'side'], '위치', { left: '왼쪽', right: '오른쪽' })}
            {num([...p, 'width'], '너비', 25, 1, 300)}
            {num([...p, 'height'], '높이', 80, 1, 300)}
            <OffsetFields fields={fields} p={[...p, 'label']} value={wall.label} label="벽 표기" fs={fs * 0.88} />
            {toggle([...p, 'shadow'], '바닥 그림자')}
            {remove('벽')}
          </Section>
        )
      }
      case 'intervals': {
        const t = m.intervals![i]
        return (
          <Section name={'구간 ' + (i + 1)}>
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              value={t.label}
              label="구간 이름"
              fs={fs * 0.86}
              dy={t.thickness / 2 + fs * 0.65}
              leader
            />
            {(['from', 'to'] as const).map((k) => (
              <Numeric
                key={k}
                name={k === 'from' ? '시작' : '끝'}
                value={t[k]}
                bounds={[0, m.length, 0.1]}
                change={(v) => set([...p, k], intervalEdge(t.from, t.to, k === 'from', v), true)}
              />
            ))}
            {num([...p, 'thickness'], '두께', 10, 0.1, 80)}
            {optional([...p, 'fill'], '채움', { '#ccc': '연회색', '#888': '진한 회색', '#444': '검정' }, '회색')}
            {remove('구간')}
          </Section>
        )
      }
      case 'ticks': {
        const t = m.ticks![i]
        return (
          <Section name={'눈금 ' + (i + 1)}>
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              value={t.label}
              label="눈금 표기"
              fs={fs}
              dy={fs * 0.9}
            />
            {choose([...p, 'kind'], '종류', { tick: '눈금선', dot: '점', gate: '기준선', none: '글자만' })}
            {num([...p, 'at'], '위치', 0, 0, m.length)}
            {num([...p, 'size'], '크기', t.kind === 'dot' ? 4.3 : t.kind === 'gate' ? 10 : 8, 0.1, 100)}
            {remove('눈금')}
          </Section>
        )
      }
      case 'springs': {
        const s = m.springs![i]
        return (
          <Section name={'용수철 ' + (i + 1)}>
            {anchor(s.from, [...p, 'from'], '시작')}
            {anchor(s.to, [...p, 'to'], '끝')}
            {num([...p, 'radius'], '반지름', 10, 0.1, 100)}
            {num([...p, 'coils'], '감은 수', 6, 1, 50, 1)}
            {num([...p, 'strokeWidth'], '선 굵기', 1, 0.1, 10)}
            {toggle([...p, 'held'], '놓기 전 손 표시')}
            {remove('용수철')}
          </Section>
        )
      }
      case 'guides': {
        const { guide: g, a, b } = layout.guides[i]
        return (
          <Section name={'보조선 ' + (i + 1)}>
            {choose([...p, 'kind'], '종류', {
              line: '연결선',
              arrow: '화살표',
              double: '양방향',
              dimension: '거리선',
            })}
            {anchor(g.from, [...p, 'from'], '시작')}
            {anchor(g.to, [...p, 'to'], '끝')}
            {g.kind === 'dimension' && (
              <>
                <DimensionProjection {...{ fields, fs, p, g, a, b }} title="측정선 위치" />
              </>
            )}
            {text([...p, 'label'], '표기')}
            {num([...p, 'dx'], '가로 이동', g.kind === 'dimension' && g.axis === 'y' ? -fs : 0)}
            {num([...p, 'dy'], '세로 이동', g.kind === 'dimension' && (g.axis ?? 'x') === 'x' ? fs * 0.85 : 0)}
            {remove('보조선')}
          </Section>
        )
      }
      case 'track':
        return null
    }
  }
  return (
    <>
      <Section name="운동과 충돌">
        <Pick label="편집 대상" options={options} value={key} change={(v) => selectPart(v)} />
        <div className="science-row">
          <button onClick={() => add('bodies')}>
            <Plus />
            물체
          </button>
          <button onClick={() => add('speaker')}>
            <Plus />
            음원
          </button>
          <button onClick={() => add('soundMeter')}>
            <Plus />
            측정기
          </button>
          {(Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => (
            <button key={k} onClick={() => add(k)}>
              <Plus />
              {kinds[k]}
            </button>
          ))}
        </div>
        <p className="science-help">
          물체를 끌어 수평으로 움직이고, 윗점을 끌어 띄우세요. 모서리가 맞닿으면 연결 표시를 눌러 함께 움직일 수
          있습니다.
        </p>
      </Section>
      {panel()}
      <Section key={sel.kind === 'track' ? 'selected' : 'base'} name="수평면과 좌표축" open={sel.kind === 'track'}>
        {num(['length'], '길이', m.length, 1, 1600)}
        {num(['size'], '기본 물체 크기', size, 1, 250)}
        <OffsetFields
          fields={fields}
          p={['surface']}
          value={m.surface}
          label="수평면 이름"
          fs={fs * 0.86}
          dx={-1.32 * fs}
          dy={fs * 0.68}
        />
        <OffsetFields fields={fields} p={['caption']} value={m.caption} label="그림 설명" fs={fs} dy={fs * 2.1} />
        <Toggle
          label="위치축"
          checked={!!m.axis}
          onChange={(v) => (v ? set(['axis'], { label: { text: '*x*' } }) : clear(['axis']))}
        />
        {m.axis && (
          <OffsetFields
            fields={fields}
            p={['axis', 'label']}
            value={m.axis.label}
            label="축 이름"
            fs={fs}
            dx={-fs * 0.3}
            dy={fs * 0.51}
          />
        )}
        <Toggle
          label="차선"
          checked={!!m.road}
          onChange={(v) => (v ? set(['road'], { height: size * 2.5 }) : clear(['road']))}
        />
        {m.road && (
          <>
            {num(['road', 'height'], '도로 폭', size * 2.5, 1, 800)}
            {num(['road', 'skew'], '기울기', 0, -2, 2, 0.01)}
            {toggle(['road', 'laneGuides'], '주행 안내선')}
          </>
        )}
        <Toggle
          label="반원으로 연결"
          checked={!!m.turnRadius}
          onChange={(v) => (v ? set(['turnRadius'], size * 1.5) : clear(['turnRadius']))}
        />
        {m.turnRadius && num(['turnRadius'], '반원 반지름', size * 1.5, 1, 500)}
        {num(['fontSize'], '글자 크기', fs, 1, 150)}
        {num(['strokeWidth'], '선 굵기', 1.22, 0.1, 10)}
        {num(['x'], '왼쪽 X')}
        {num(['y'], '바닥 Y')}
      </Section>
    </>
  )
}
