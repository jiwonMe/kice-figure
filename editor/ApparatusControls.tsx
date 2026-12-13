import { Toggle } from 'dialkit'
import { Cable, Plus, Trash2 } from 'lucide-react'
import type { ApparatusAnchor, ApparatusKind, ApparatusSceneMark, Hanger } from '../src/apparatus-types'
import { apparatusLayout } from '../src/apparatus-geometry'
import {
  apparatusPart,
  validSupports,
  mountUnit,
  addApparatusPart,
  removeApparatusPart,
  splitCable,
  storeCable,
} from '../src/apparatus-edit'
import { apparatusSheet, companionIndex, moveUnit } from '../src/apparatus-edit'
import { apparatusLabelY } from '../src/rig-geometry'
import { RigFields, SuspensionFields } from './RigFields'
import { controls, Pick, type ScienceProps } from './ScienceFields'
import { Numeric, Section } from './PropertyControls'
import { OffsetFields } from './OffsetFields'
import { MeasurementFields } from './MeasurementFields'
import { Spreadsheet } from './Spreadsheet'
import type { Path } from './model'

const devices: Record<ApparatusKind, string> = {
  bench: '실험대',
  cart: '수레',
  speaker: '스피커',
  microphone: '마이크',
  meter: '소음 측정기',
  sensor: '운동 센서',
  laptop: '노트북',
  rail: '레일',
  gate: '측정 게이트',
  block: '직육면체',
  load: '물체',
  ceiling: '천장',
  floor: '수평면',
  scale: '전자저울',
  chargingRod: '대전 막대',
  metalSphere: '도체구',
  stand: '스탠드',
  springScale: '용수철저울',
  pulley: '도르래',
  magnet: '자석',
  cylinder: '원기둥',
  solenoid: '솔레노이드',
}
const pinNames = {
  target: '측정점',
  center: '몸체 중심',
  seat: '받침면',
  base: '바닥',
  jack: '단자',
  top: '앞면 위',
  left: '왼쪽',
  right: '오른쪽',
  hook: '걸이',
  leftRope: '왼쪽 실',
  rightRope: '오른쪽 실',
  readout: '표시창',
  leadA: '첫 단자',
  leadB: '끝 단자',
}
const shades = {
  white: '흰색',
  '#eee': '아주 밝은 회색',
  '#e4e4e4': '밝은 회색',
  '#ccc': '연회색',
  '#aaa': '회색',
  '#777': '진회색',
  '#555': '짙은 회색',
}
export function ApparatusControls(props: ScienceProps<ApparatusSceneMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props
  const fields = controls(props),
    { num, choose, change, clear, set, toggle } = fields
  const layout = apparatusLayout(m),
    { units, guides, angles, cables, fs } = layout
  const key = focusPart && apparatusPart(m, focusPart) ? focusPart : 'scene'
  const { kind, i, j } = apparatusPart(m, key)!
  const ids = units.map(({ unit: u }): [string, string] => [u.id, devices[u.kind] + ' · ' + u.id])
  const options: [string, string][] = [
    ['scene', '장치 전체'],
    ...ids.map(([id, title]): [string, string] => ['units:' + id, title]),
  ]
  cables.forEach(({ cable: c, knots }, k) => {
    options.push(['cables:' + c.id, '연결선 · ' + c.id])
    knots.forEach((_, i) =>
      options.push([
        'knots:' + k + ':' + i,
        c.id + ' · ' + (!i ? '시작 단자' : i === knots.length - 1 ? '끝 단자' : i + '번 점'),
      ]),
    )
  })
  guides.forEach((_, k) => options.push(['guides:' + k, '보조선 ' + (k + 1)]))
  angles.forEach((_, k) => options.push(['angles:' + k, '각도 ' + (k + 1)]))
  const title = options.find(([s]) => s === key)![1]
  const add = (type: Parameters<typeof addApparatusPart>[1]) => {
    const { next, key } = addApparatusPart(m, type, kind === 'units' ? units[i].unit.id : undefined)
    selectPart(key, next)
  }
  const extras = (
    <>
      <Pick
        label="장치 추가"
        value=""
        options={[['', '기구 선택…'], ...(Object.entries(devices) as [string, string][])]}
        change={(v) => v && add(v as ApparatusKind)}
      />
      <div className="science-row">
        <button onClick={() => add('cables')}>
          <Cable />
          연결선
        </button>
        <button onClick={() => add('guides')}>
          <Plus />
          보조선
        </button>
        <button onClick={() => add('angles')}>
          <Plus />
          각도
        </button>
      </div>
    </>
  )
  const drop = (title: string, disabled = false) => (
    <div className="science-row">
      <button
        className="remove"
        disabled={disabled}
        onClick={() =>
          selectPart(kind === 'knots' ? 'cables:' + m.cables![i].id : 'scene', removeApparatusPart(m, key))
        }
      >
        <Trash2 />
        {title} 삭제
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {extras}
        <Spreadsheet title="장치 위치와 크기" sheet={apparatusSheet(m, base)} update={update} />
        <p className="science-help">
          받침에는 장치 ID를 입력하세요. X와 Y는 받침면 중앙 기준이며, 매단 물체는 걸이에서 물체 윗면까지의
          거리입니다. 연동된 도르래는 한쪽 Y를 바꾸면 반대쪽도 함께 바뀝니다.
        </p>
      </>
    )
  function anchorEditor(q: ApparatusAnchor, path: Path, label: string, cable = false) {
    const isObject = typeof q !== 'string',
      mid = isObject && 'between' in q
    const unit = !isObject ? q : 'unit' in q ? q.unit : ''
    return (
      <>
        <Pick
          label={label}
          options={[
            ['', '직접 배치'],
            ...ids.map(([v, n]): [string, string] => ['@' + v, n]),
            ...(ids.length > 1 ? [['mid', '두 장치 사이'] as [string, string]] : []),
          ]}
          value={unit ? '@' + unit : mid ? 'mid' : ''}
          change={(v) =>
            set(
              path,
              v === 'mid'
                ? { between: [ids[0][0], ids[1][0]] }
                : v
                  ? { unit: v.slice(1), pin: cable ? 'jack' : 'target' }
                  : layout.anchor(q),
            )
          }
        />
        {mid && (
          <>
            <Pick
              label="첫 장치"
              options={ids}
              value={q.between[0]}
              change={(v) => set([...path, 'between', 0], v)}
            />
            <Pick
              label="둘째 장치"
              options={ids}
              value={q.between[1]}
              change={(v) => set([...path, 'between', 1], v)}
            />
            {num([...path, 'at'], '두 장치 사이 비율', 0.5, 0, 1, 0.001)}
          </>
        )}
        {unit && (
          <Pick
            label={label + ' 기준점'}
            options={Object.entries(pinNames) as [string, string][]}
            value={isObject && 'unit' in q ? (q.pin ?? 'target') : 'target'}
            change={(pin) => set(path, isObject ? { ...q, pin } : { unit, pin })}
          />
        )}
        {isObject &&
          ('x' in q ? (
            <>
              {num([...path, 'x'], label + ' X')}
              {num([...path, 'y'], label + ' Y')}
            </>
          ) : (
            <details className="science-detail">
              <summary>{label} 미세 조정</summary>
              {num([...path, 'dx'], '가로 이동', 0, -500, 500)}
              {num([...path, 'dy'], '세로 이동', 0, -500, 500)}
            </details>
          ))}
      </>
    )
  }
  const split = (j: number) => {
    const { next, key } = splitCable(m, i, j)
    selectPart(key, next)
  }
  function panel() {
    const p = [kind, i]
    switch (kind) {
      case 'scene':
        return (
          <>
            <p className="science-help">
              장치를 선택하고 기구를 추가하면 받침에 놓이거나 걸이에 매달립니다. 실 끝은 세로로, 스탠드 걸이는
              가로로 움직입니다.
            </p>
            {num(['x'], '위치 X')}
            {num(['y'], '위치 Y')}
            {num(['fontSize'], '기본 글자 크기', fs, 1, 100)}
            {num(['strokeWidth'], '기본 선 굵기', 0.98, 0.1, 16)}
          </>
        )
      case 'units': {
        const { unit: u, radius, angle, tilt, rig } = units[i],
          type = u.kind
        const allowed = validSupports(m, i)
        const rotating = type === 'meter' || type === 'microphone' || type === 'chargingRod'
        const parent = u.support ? layout.frame(u.support).unit : undefined
        const peer = companionIndex(m, i)
        const maxY = peer >= 0 ? u.y + units[peer].unit.y : 1000
        const ports: [string, string][] = [
          ['', '위에 놓기'],
          ['hook', '걸이에 매달기'],
        ]
        if (parent?.kind === 'pulley')
          for (const side of ['leftRope', 'rightRope'] as const) {
            if (
              !parent.coupled ||
              !units.some((v, k) => k !== i && v.unit.support === parent.id && v.unit.hang?.at === side)
            )
              ports.push([side, side === 'leftRope' ? '왼쪽 실' : '오른쪽 실'])
          }
        const mount = (id: string, center = false, at?: Hanger) => change(mountUnit(m, i, id, center, at))
        return (
          <>
            <Pick
              label="받침"
              options={[['', '연결 안 함'], ...ids.filter(([id]) => allowed.some((s) => s.id === id))]}
              value={u.support ?? ''}
              change={(v) => mount(v)}
            />
            {u.support && (
              <>
                <Pick
                  label="연결 방식"
                  value={u.hang?.at ?? ''}
                  options={ports}
                  change={(v) => mount(u.support!, false, v ? (v as Hanger) : undefined)}
                />
                <div className="science-row">
                  {u.hang ? (
                    <button onClick={() => set([...p, 'x'], -(u.hang?.offset ?? 0))}>수직으로 맞추기</button>
                  ) : (
                    <button onClick={() => mount(u.support!, true)}>받침 중앙에 놓기</button>
                  )}
                  <button onClick={() => mount('')}>연결 해제</button>
                </div>
              </>
            )}
            <RigFields fields={fields} frame={units[i]} p={p} fs={fs} />
            {num([...p, 'x'], u.hang ? '걸이에서 X' : u.support ? '받침에서 X' : '위치 X')}
            {u.hang ? (
              <Numeric
                name="매단 거리"
                key={u.support + ':' + u.hang.at + ':' + peer}
                bounds={[0, maxY, 0.1]}
                value={u.y}
                change={(v) =>
                  update([[[...base, 'units'], moveUnit(m, i, u.x, v)]], JSON.stringify([...base, ...p, 'y']))
                }
              />
            ) : (
              num([...p, 'y'], u.support ? '받침에서 Y' : '위치 Y')
            )}
            {u.hang && <SuspensionFields fields={fields} frame={units[i]} p={p} fs={fs} />}
            {type !== 'metalSphere' &&
              num(
                [...p, 'width'],
                type === 'chargingRod'
                  ? '막대 길이'
                  : type === 'microphone'
                    ? '마이크 길이'
                    : type === 'pulley'
                      ? '바퀴 지름'
                      : type === 'stand'
                        ? '가로대 길이'
                        : '너비',
                u.width,
                0.1,
                1200,
              )}
            {type !== 'metalSphere' &&
              num(
                [...p, 'height'],
                type === 'chargingRod' ? '막대 굵기' : type === 'meter' ? '길이' : '높이',
                u.height,
                rig?.kind === 'stand' ? rig.altitude : 0.1,
                600,
              )}
            {rotating
              ? num([...p, 'angle'], '기울기 °', angle, -360, 360)
              : (!rig || rig.kind === 'load') && (
                  <>
                    <Toggle
                      label="입체 표현"
                      checked={!!u.depth}
                      onChange={(v) =>
                        v ? set([...p, 'depth'], { x: fs * 0.65, y: -fs * 0.54 }) : clear([...p, 'depth'])
                      }
                    />
                    {u.depth && (
                      <>
                        {num([...p, 'depth', 'x'], '뒷면 X', 0, -300, 300)}
                        {num([...p, 'depth', 'y'], '뒷면 Y', 0, -300, 0)}
                        {(type === 'load' || type === 'bench') && (
                          <>
                            <Toggle
                              label="원근 표현"
                              checked={!!u.backWidth}
                              onChange={(v) =>
                                v ? set([...p, 'backWidth'], u.width * 0.85) : clear([...p, 'backWidth'])
                              }
                            />
                            {u.backWidth && num([...p, 'backWidth'], '뒷변 너비', u.width, 0.1, 1200)}
                          </>
                        )}
                      </>
                    )}
                    {num([...p, 'skew'], '앞면 경사', 0, -150, 150)}
                  </>
                )}
            {type === 'bench' && (
              <>
                <Toggle
                  label="다리"
                  checked={!!u.legs}
                  onChange={(v) => (v ? set([...p, 'legs'], fs * 1.2) : clear([...p, 'legs']))}
                />
                {u.legs && num([...p, 'legs'], '다리 길이', u.legs, 0.1, 500)}
                {toggle([...p, 'openEnd'], '왼쪽 끝 생략')}
              </>
            )}
            {type === 'cart' && toggle([...p, 'stops'], '양끝 턱')}
            {['cart', 'meter', 'microphone'].includes(type) &&
              num([...p, 'radius'], type === 'cart' ? '바퀴 반지름' : '측정 부분 반지름', radius, 0.1, 100)}
            {type === 'laptop' && (
              <>
                {num([...p, 'tilt'], '화면 경사', tilt, -150, 150)}
                {num([...p, 'screenSkew'], '화면 윗변 경사', u.skew ?? 0, -100, 100)}
                {choose([...p, 'display'], '화면 표시', { wave: '파형', peak: '측정 곡선', empty: '빈 화면' })}
              </>
            )}
            {(type === 'speaker' || type === 'sensor') && (
              <>
                {u.depth && choose([...p, 'face'], '진동판 위치', { front: '앞면', side: '옆면' })}
                {type === 'speaker' && toggle([...p, 'grille'], '보호망')}
                <Toggle
                  label="음파 표시"
                  checked={!!u.waves}
                  onChange={(v) =>
                    v ? set([...p, 'waves'], { count: 4, pitch: fs * 0.34 }) : clear([...p, 'waves'])
                  }
                />
                {u.waves && (
                  <>
                    {num([...p, 'waves', 'count'], '파면 수', 4, 1, 64, 1)}
                    {num([...p, 'waves', 'pitch'], '파면 간격', 10, 0.1, 100)}
                    {num([...p, 'waves', 'spread'], '퍼짐각 °', 32, 1, 179)}
                    {num([...p, 'waves', 'gap'], '첫 파면 위치', u.height * 0.4, 0.1, 200)}
                    {num([...p, 'waves', 'radius'], '첫 파면 반지름', u.height * 0.43, 0.1, 300)}
                  </>
                )}
              </>
            )}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label="장치 표기"
              value={u.label}
              fs={fs}
              dy={apparatusLabelY(u, fs)}
              leader
            />
            <OffsetFields
              fields={fields}
              p={[...p, 'caption']}
              label="설명"
              value={u.caption}
              fs={fs}
              dy={fs * 0.81}
              leader
            />
            {fields.optional(
              [...p, 'fill'],
              '바탕색',
              type === 'floor' || type === 'ceiling' ? { ...shades, fade: '점차 흐림' } : shades,
              '기본',
            )}
            {toggle([...p, 'foreground'], '보조선 앞에 배치')}
            {num([...p, 'strokeWidth'], '선 굵기', m.strokeWidth ?? 0.98, 0.1, 20)}
            {drop('장치', m.units.length <= 1)}
          </>
        )
      }
      case 'cables': {
        const { cable: c } = cables[i]
        return (
          <>
            <p className="science-help">
              전선을 직접 끌어 휘어 보세요. 단자를 장치 가까이 끌면 연결됩니다. Shift를 누른 채 끌면 분리됩니다.
            </p>
            {anchorEditor(c.from, [...p, 'from'], '시작', true)}
            {anchorEditor(c.to, [...p, 'to'], '끝', true)}
            {num([...p, 'strokeWidth'], '굵기', m.strokeWidth ?? 0.98, 0.1, 20)}
            <Toggle
              label="점선"
              checked={!!c.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
            />
            <div className="science-row">
              <button onClick={() => split(0)}>
                <Plus />
                중간점
              </button>
            </div>
            {drop('연결선')}
          </>
        )
      }
      case 'knots': {
        const { cable: c, knots } = cables[i],
          last = j === knots.length - 1
        const path = ['cables', i]
        const straighten = () => {
          const q = { ...knots[j] }
          delete q.out
          delete q.in
          delete q.smooth
          set(
            path,
            storeCable(
              c,
              knots.map((k, t) => (t === j ? q : k)),
            ),
          )
        }
        const side = j ? 'to' : 'from'
        return (
          <>
            {!j || last ? (
              anchorEditor(c[side], [...path, side], '연결 장치', true)
            ) : (
              <>
                {num([...path, 'knots', j - 1, 'x'], '직선에서 X')}
                {num([...path, 'knots', j - 1, 'y'], '직선에서 Y')}
                {toggle([...path, 'knots', j - 1, 'smooth'], '양쪽 접선 연결')}
              </>
            )}
            <div className="science-row">
              {!last && (
                <button onClick={() => split(j)}>
                  <Plus />
                  다음 중간점
                </button>
              )}
              <button onClick={straighten}>접선 제거</button>
              <button onClick={() => selectPart('cables:' + c.id)}>연결선 전체</button>
            </div>
            {j !== 0 && !last && drop('중간점')}
          </>
        )
      }
      case 'guides':
      case 'angles':
        return (
          <>
            <MeasurementFields
              fields={fields}
              p={p}
              fs={fs}
              ids={ids}
              position={layout.anchor}
              anchorEditor={anchorEditor}
              value={m[kind]![i]}
            />
            {drop(kind === 'guides' ? '보조선' : '각도')}
          </>
        )
    }
  }
  return (
    <>
      <Section name="실험대와 측정 장치">
        <Pick label="편집할 부분" options={options} value={key} change={(v) => selectPart(v)} />
        {extras}
      </Section>
      <Section key={key} name={title}>
        {panel()}
      </Section>
    </>
  )
}
