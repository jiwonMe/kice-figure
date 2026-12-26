import { t as tr } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { Cable, Plus, Trash2 } from 'lucide-react'
import type { ApparatusAnchor, ApparatusKind, ApparatusSceneMark, Hanger } from '../../src/apparatus/apparatus-types'
import { apparatusLayout } from '../../src/apparatus/apparatus-geometry'
import {
  deviceNames as devices,
  apparatusPart,
  validSupports,
  mountUnit,
  addApparatusPart,
  removeApparatusPart,
  splitCable,
  storeCable,
} from '../../src/apparatus/apparatus-edit'
import { apparatusSheet, companionIndex, moveUnit } from '../../src/apparatus/apparatus-edit'
import { apparatusLabelY } from '../../src/apparatus/rig-geometry'
import { RigFields, SuspensionFields } from './RigFields'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { MeasurementFields } from '../properties/MeasurementFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import type { Path } from '../model'

const pinNames = {
  target: tr('측정점'),
  center: tr('몸체 중심'),
  seat: tr('받침면'),
  base: tr('바닥'),
  jack: tr('단자'),
  top: tr('앞면 위'),
  left: tr('왼쪽'),
  right: tr('오른쪽'),
  hook: tr('걸이'),
  leftRope: tr('왼쪽 실'),
  rightRope: tr('오른쪽 실'),
  readout: tr('표시창'),
  leadA: tr('첫 단자'),
  leadB: tr('끝 단자'),
}
const shades = {
  white: tr('흰색'),
  '#eee': tr('아주 밝은 회색'),
  '#e4e4e4': tr('밝은 회색'),
  '#ccc': tr('연회색'),
  '#aaa': tr('회색'),
  '#777': tr('진회색'),
  '#555': tr('짙은 회색'),
}
export function ApparatusControls(props: ScienceProps<ApparatusSceneMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props
  const fields = controls(props),
    { num, choose, change, clear, set, toggle } = fields
  const layout = apparatusLayout(m),
    { units, guides, angles, cables, fs } = layout
  const key = focusPart && apparatusPart(m, focusPart) ? focusPart : 'scene'
  const { kind, i, j } = apparatusPart(m, key)!
  const ids = units.map(({ unit: u }): [string, string] => [u.id, tr(devices[u.kind]) + ' · ' + u.id])
  const options: [string, string][] = [
    ['scene', tr('장치 전체')],
    ...ids.map(([id, title]): [string, string] => ['units:' + id, title]),
  ]
  cables.forEach(({ cable: c, knots }, k) => {
    options.push(['cables:' + c.id, tr('연결선 · {0}', c.id)])
    knots.forEach((_, i) =>
      options.push([
        'knots:' + k + ':' + i,
        c.id + ' · ' + (!i ? tr('시작 단자') : i === knots.length - 1 ? tr('끝 단자') : tr('{0}번 점', i)),
      ]),
    )
  })
  guides.forEach((_, k) => options.push(['guides:' + k, tr('보조선 {0}', (k + 1))]))
  angles.forEach((_, k) => options.push(['angles:' + k, tr('각도 {0}', (k + 1))]))
  const title = options.find(([s]) => s === key)![1]
  const add = (type: Parameters<typeof addApparatusPart>[1]) => {
    const { next, key } = addApparatusPart(m, type, kind === 'units' ? units[i].unit.id : undefined)
    selectPart(key, next)
  }
  const extras = (
    <>
      <Pick
        label={tr('장치 추가')}
        value=""
        options={[['', tr('기구 선택…')], ...Object.entries(devices).map(([k, name]): [string, string] => [k, tr(name)])]}
        change={(v) => v && add(v as ApparatusKind)}
      />
      <div className="science-row">
        <button onClick={() => add('cables')}>
          <Cable />
          {tr('연결선')}
        </button>
        <button onClick={() => add('guides')}>
          <Plus />
          {tr('보조선')}
        </button>
        <button onClick={() => add('angles')}>
          <Plus />
          {tr('각도')}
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
        {tr('{0} 삭제', title)}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {extras}
        <Spreadsheet title={tr('장치 위치와 크기')} sheet={apparatusSheet(m, base)} update={update} />
        <p className="science-help">
          {tr('받침에는 장치 ID를 입력하세요. X와 Y는 받침면 중앙 기준이며, 매단 물체는 걸이에서 물체 윗면까지의 거리입니다. 연동된 도르래는 한쪽 Y를 바꾸면 반대쪽도 함께 바뀝니다.')}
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
            ['', tr('직접 배치')],
            ...ids.map(([v, n]): [string, string] => ['@' + v, n]),
            ...(ids.length > 1 ? [['mid', tr('두 장치 사이')] as [string, string]] : []),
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
              label={tr('첫 장치')}
              options={ids}
              value={q.between[0]}
              change={(v) => set([...path, 'between', 0], v)}
            />
            <Pick
              label={tr('둘째 장치')}
              options={ids}
              value={q.between[1]}
              change={(v) => set([...path, 'between', 1], v)}
            />
            {num([...path, 'at'], tr('두 장치 사이 비율'), 0.5, 0, 1, 0.001)}
          </>
        )}
        {unit && (
          <Pick
            label={tr('{0} 기준점', label)}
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
              <summary>{tr('{0} 미세 조정', label)}</summary>
              {num([...path, 'dx'], tr('가로 이동'), 0, -500, 500)}
              {num([...path, 'dy'], tr('세로 이동'), 0, -500, 500)}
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
              {tr('장치를 선택하고 기구를 추가하면 받침에 놓이거나 걸이에 매달립니다. 실 끝은 세로로, 스탠드 걸이는 가로로 움직입니다.')}
            </p>
            {num(['x'], tr('위치 X'))}
            {num(['y'], tr('위치 Y'))}
            {num(['fontSize'], tr('기본 글자 크기'), fs, 1, 100)}
            {num(['strokeWidth'], tr('기본 선 굵기'), 0.98, 0.1, 16)}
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
          ['', tr('위에 놓기')],
          ['hook', tr('걸이에 매달기')],
        ]
        if (parent?.kind === 'pulley')
          for (const side of ['leftRope', 'rightRope'] as const) {
            if (
              !parent.coupled ||
              !units.some((v, k) => k !== i && v.unit.support === parent.id && v.unit.hang?.at === side)
            )
              ports.push([side, side === 'leftRope' ? tr('왼쪽 실') : tr('오른쪽 실')])
          }
        const mount = (id: string, center = false, at?: Hanger) => change(mountUnit(m, i, id, center, at))
        return (
          <>
            <Pick
              label={tr('받침')}
              options={[['', tr('연결 안 함')], ...ids.filter(([id]) => allowed.some((s) => s.id === id))]}
              value={u.support ?? ''}
              change={(v) => mount(v)}
            />
            {u.support && (
              <>
                <Pick
                  label={tr('연결 방식')}
                  value={u.hang?.at ?? ''}
                  options={ports}
                  change={(v) => mount(u.support!, false, v ? (v as Hanger) : undefined)}
                />
                <div className="science-row">
                  {u.hang ? (
                    <button onClick={() => set([...p, 'x'], -(u.hang?.offset ?? 0))}>{tr('수직으로 맞추기')}</button>
                  ) : (
                    <button onClick={() => mount(u.support!, true)}>{tr('받침 중앙에 놓기')}</button>
                  )}
                  <button onClick={() => mount('')}>{tr('연결 해제')}</button>
                </div>
              </>
            )}
            <RigFields fields={fields} frame={units[i]} p={p} fs={fs} />
            {num([...p, 'x'], u.hang ? tr('걸이에서 X') : u.support ? tr('받침에서 X') : tr('위치 X'))}
            {u.hang ? (
              <Numeric
                name={tr('매단 거리')}
                key={u.support + ':' + u.hang.at + ':' + peer}
                bounds={[0, maxY, 0.1]}
                value={u.y}
                change={(v) =>
                  update([[[...base, 'units'], moveUnit(m, i, u.x, v)]], JSON.stringify([...base, ...p, 'y']))
                }
              />
            ) : (
              num([...p, 'y'], u.support ? tr('받침에서 Y') : tr('위치 Y'))
            )}
            {u.hang && <SuspensionFields fields={fields} frame={units[i]} p={p} fs={fs} />}
            {type !== 'metalSphere' &&
              num(
                [...p, 'width'],
                type === 'chargingRod'
                  ? tr('막대 길이')
                  : type === 'microphone'
                    ? tr('마이크 길이')
                    : type === 'pulley'
                      ? tr('바퀴 지름')
                      : type === 'stand'
                        ? tr('가로대 길이')
                        : tr('너비'),
                u.width,
                0.1,
                1200,
              )}
            {type !== 'metalSphere' &&
              num(
                [...p, 'height'],
                type === 'chargingRod' ? tr('막대 굵기') : type === 'meter' ? tr('길이') : tr('높이'),
                u.height,
                rig?.kind === 'stand' ? rig.altitude : 0.1,
                600,
              )}
            {rotating
              ? num([...p, 'angle'], tr('기울기 °'), angle, -360, 360)
              : (!rig || rig.kind === 'load') && (
                  <>
                    <Toggle
                      label={tr('입체 표현')}
                      checked={!!u.depth}
                      onChange={(v) =>
                        v ? set([...p, 'depth'], { x: fs * 0.65, y: -fs * 0.54 }) : clear([...p, 'depth'])
                      }
                    />
                    {u.depth && (
                      <>
                        {num([...p, 'depth', 'x'], tr('뒷면 X'), 0, -300, 300)}
                        {num([...p, 'depth', 'y'], tr('뒷면 Y'), 0, -300, 0)}
                        {(type === 'load' || type === 'bench') && (
                          <>
                            <Toggle
                              label={tr('원근 표현')}
                              checked={!!u.backWidth}
                              onChange={(v) =>
                                v ? set([...p, 'backWidth'], u.width * 0.85) : clear([...p, 'backWidth'])
                              }
                            />
                            {u.backWidth && num([...p, 'backWidth'], tr('뒷변 너비'), u.width, 0.1, 1200)}
                          </>
                        )}
                      </>
                    )}
                    {num([...p, 'skew'], tr('앞면 경사'), 0, -150, 150)}
                  </>
                )}
            {type === 'bench' && (
              <>
                <Toggle
                  label={tr('다리')}
                  checked={!!u.legs}
                  onChange={(v) => (v ? set([...p, 'legs'], fs * 1.2) : clear([...p, 'legs']))}
                />
                {u.legs && num([...p, 'legs'], tr('다리 길이'), u.legs, 0.1, 500)}
                {toggle([...p, 'openEnd'], tr('왼쪽 끝 생략'))}
              </>
            )}
            {type === 'cart' && toggle([...p, 'stops'], tr('양끝 턱'))}
            {['cart', 'meter', 'microphone'].includes(type) &&
              num([...p, 'radius'], type === 'cart' ? tr('바퀴 반지름') : tr('측정 부분 반지름'), radius, 0.1, 100)}
            {type === 'laptop' && (
              <>
                {num([...p, 'tilt'], tr('화면 경사'), tilt, -150, 150)}
                {num([...p, 'screenSkew'], tr('화면 윗변 경사'), u.skew ?? 0, -100, 100)}
                {choose([...p, 'display'], tr('화면 표시'), { wave: tr('파형'), peak: tr('측정 곡선'), empty: tr('빈 화면') })}
              </>
            )}
            {(type === 'speaker' || type === 'sensor') && (
              <>
                {u.depth && choose([...p, 'face'], tr('진동판 위치'), { front: tr('앞면'), side: tr('옆면') })}
                {type === 'speaker' && toggle([...p, 'grille'], tr('보호망'))}
                <Toggle
                  label={tr('음파 표시')}
                  checked={!!u.waves}
                  onChange={(v) =>
                    v ? set([...p, 'waves'], { count: 4, pitch: fs * 0.34 }) : clear([...p, 'waves'])
                  }
                />
                {u.waves && (
                  <>
                    {num([...p, 'waves', 'count'], tr('파면 수'), 4, 1, 64, 1)}
                    {num([...p, 'waves', 'pitch'], tr('파면 간격'), 10, 0.1, 100)}
                    {num([...p, 'waves', 'spread'], tr('퍼짐각 °'), 32, 1, 179)}
                    {num([...p, 'waves', 'gap'], tr('첫 파면 위치'), u.height * 0.4, 0.1, 200)}
                    {num([...p, 'waves', 'radius'], tr('첫 파면 반지름'), u.height * 0.43, 0.1, 300)}
                  </>
                )}
              </>
            )}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label={tr('장치 표기')}
              value={u.label}
              fs={fs}
              dy={apparatusLabelY(u, fs)}
              leader
            />
            <OffsetFields
              fields={fields}
              p={[...p, 'caption']}
              label={tr('설명')}
              value={u.caption}
              fs={fs}
              dy={fs * 0.81}
              leader
            />
            {fields.optional(
              [...p, 'fill'],
              tr('바탕색'),
              type === 'floor' || type === 'ceiling' ? { ...shades, fade: tr('점차 흐림') } : shades,
              tr('기본'),
            )}
            {toggle([...p, 'foreground'], tr('보조선 앞에 배치'))}
            {num([...p, 'strokeWidth'], tr('선 굵기'), m.strokeWidth ?? 0.98, 0.1, 20)}
            {drop(tr('장치'), m.units.length <= 1)}
          </>
        )
      }
      case 'cables': {
        const { cable: c } = cables[i]
        return (
          <>
            <p className="science-help">
              {tr('전선을 직접 끌어 휘어 보세요. 단자를 장치 가까이 끌면 연결됩니다. Shift를 누른 채 끌면 분리됩니다.')}
            </p>
            {anchorEditor(c.from, [...p, 'from'], tr('시작'), true)}
            {anchorEditor(c.to, [...p, 'to'], tr('끝'), true)}
            {num([...p, 'strokeWidth'], tr('굵기'), m.strokeWidth ?? 0.98, 0.1, 20)}
            <Toggle
              label={tr('점선')}
              checked={!!c.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
            />
            <div className="science-row">
              <button onClick={() => split(0)}>
                <Plus />
                {tr('중간점')}
              </button>
            </div>
            {drop(tr('연결선'))}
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
              anchorEditor(c[side], [...path, side], tr('연결 장치'), true)
            ) : (
              <>
                {num([...path, 'knots', j - 1, 'x'], tr('직선에서 X'))}
                {num([...path, 'knots', j - 1, 'y'], tr('직선에서 Y'))}
                {toggle([...path, 'knots', j - 1, 'smooth'], tr('양쪽 접선 연결'))}
              </>
            )}
            <div className="science-row">
              {!last && (
                <button onClick={() => split(j)}>
                  <Plus />
                  {tr('다음 중간점')}
                </button>
              )}
              <button onClick={straighten}>{tr('접선 제거')}</button>
              <button onClick={() => selectPart('cables:' + c.id)}>{tr('연결선 전체')}</button>
            </div>
            {j !== 0 && !last && drop(tr('중간점'))}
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
            {drop(kind === 'guides' ? tr('보조선') : tr('각도'))}
          </>
        )
    }
  }
  return (
    <>
      <Section name={tr('실험대와 측정 장치')}>
        <Pick label={tr('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        {extras}
      </Section>
      <Section key={key} name={title}>
        {panel()}
      </Section>
    </>
  )
}
