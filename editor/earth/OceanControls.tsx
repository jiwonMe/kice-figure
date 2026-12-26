import { t as tr } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2, ArrowLeftRight } from 'lucide-react'
import type { OceanWaveMark, OceanAnchor } from '../../src/earth/ocean-types'
import { oceanLayout } from '../../src/earth/ocean-geometry'
import {
  oceanPart,
  addOceanPart,
  removeOceanPart,
  editOceanCurve,
  resizeOcean,
  setOceanProfile,
  particleSheet,
  oceanCurveSheet,
} from '../../src/earth/ocean-edit'
import { scienceSheet } from '../../src/science-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { MeasurementFields } from '../properties/MeasurementFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'
import { formatSize } from '../canvas/GripPrimitives'
import type { Path } from '../model'

type Props = ScienceProps<OceanWaveMark>
export function OceanControls(props: Props) {
  const { mark: m, focusPart, selectPart, update, dataTab, base } = props
  const fields = controls(props),
    { num, set, clear, choose, toggle, change, optional } = fields
  const layout = oceanLayout(m),
    { particles, stations, fs } = layout
  const { width: w, depth: d, wavelength: L, amplitude: r } = m
  const key = oceanPart(m, focusPart ?? '') ? focusPart! : 'surface'
  const { kind, i } = oceanPart(m, key)!
  const options: [string, string][] = [
    ['surface', tr('해수면')],
    ['depth', tr('수심과 단면')],
  ]
  const ids: [string, string][] = []
  for (const { item: s } of particles) {
    options.push(['particles:' + s.id, tr('물 입자 {0}', s.id)])
    ids.push([s.id, tr('물 입자 {0}', s.id)])
  }
  for (const { item: s } of stations) {
    const label = (s.tree ? tr('나무 ') : tr('지점 ')) + s.id
    options.push(['stations:' + s.id, label])
    ids.push([s.id, label])
  }
  if (m.bottom) options.push(['bottom', tr('해저면')])
  if (m.travel) options.push(['travel', tr('진행 방향')])
  m.guides?.forEach((g, j) =>
    options.push(['guides:' + j, tr('보조선 {0}{1}', (j + 1), (g.label ? ' · ' + g.label : ''))]),
  )
  for (const field of ['bottom', 'profile'] as const)
    m[field]?.forEach((_, j) =>
      options.push([field + ':' + j, tr('{0} {1}번 점', (field === 'bottom' ? tr('해저') : tr('수면')), (j + 1))]),
    )
  const name = options.find((row) => row[0] === key)![1]
  function add(k: Parameters<typeof addOceanPart>[1]) {
    const { key, next } = addOceanPart(m, k)
    selectPart(key, next)
  }
  const extras = (
    <div className="science-row">
      <button onClick={() => add('particles')}>
        <Plus />{tr('물 입자')}
      </button>
      <button onClick={() => add('stations')}>
        <Plus />
        {tr('지점')}
      </button>
      <button onClick={() => add('guides')}>
        <Plus />
        {tr('치수선')}
      </button>
      {!m.bottom && (
        <button onClick={() => add('bottom')}>
          <Plus />
          {tr('해저면')}
        </button>
      )}
      {!m.travel && (
        <button onClick={() => add('travel')}>
          <Plus />
          {tr('진행 방향')}
        </button>
      )}
      {m.bottom && (
        <button onClick={() => add('tree')}>
          <Plus />
          {tr('나무')}
        </button>
      )}
    </div>
  )
  if (dataTab)
    return (
      <>
        {extras}
        {particles.length > 0 && (
          <Spreadsheet title={tr('물 입자 위치와 타원')} sheet={particleSheet(m, base)} update={update} />
        )}
        {stations.length > 0 && (
          <Spreadsheet
            title={tr('관측 지점')}
            sheet={scienceSheet(
              m.stations!,
              [...base, 'stations'],
              [
                { key: 'id', name: tr('지점'), locked: true },
                { key: 'at', name: tr('가로 위치'), numeric: true },
              ],
            )}
            update={update}
          />
        )}
        {m.bottom && (
          <Spreadsheet title={tr('해저면')} sheet={oceanCurveSheet(m.bottom, [...base, 'bottom'])} update={update} />
        )}
        {m.profile && (
          <Spreadsheet title={tr('해수면')} sheet={oceanCurveSheet(m.profile, [...base, 'profile'])} update={update} />
        )}
        <p className="science-help">{tr('평균 해수면에서 아래쪽이 양수입니다. 위상은 파장 단위로 입력하세요.')}</p>
      </>
    )
  const shades = {
    '#ececec': tr('아주 밝은 회색'),
    '#e4e4e4': tr('밝은 회색'),
    '#d8d8d8': tr('연회색'),
    '#b3b3b3': tr('회색'),
    '#999': tr('진한 회색'),
    '#828282': tr('짙은 회색'),
    '#fff': tr('흰색'),
  }
  const drop = (label: string, disabled = false) => (
    <div className="science-row">
      <button
        className="remove"
        disabled={disabled}
        onClick={() => selectPart('surface', removeOceanPart(m, key))}
      >
        <Trash2 />
        {tr('{0} 삭제', label)}
      </button>
    </div>
  )
  function anchorFields(a: OceanAnchor, p: Path) {
    if (typeof a === 'string' || !('on' in a)) return
    return (
      <>
        {choose([...p, 'on'], tr('기준 선'), {
          surface: tr('해수면'),
          bed: tr('해저면'),
          bottom: tr('단면 하단'),
          mean: tr('평균 해수면'),
          crest: tr('마루 높이'),
          trough: tr('골 높이'),
        })}
        {num([...p, 'at'], tr('가로 위치'), a.at, -w, w * 2)}
        {num([...p, 'dy'], tr('세로 이동'), 0, -d, d)}
      </>
    )
  }
  function panel() {
    const p = [kind, i]
    switch (kind) {
      case 'surface':
        return (
          <>
            <Toggle label={tr('자유 곡선')} checked={!!m.profile} onChange={(v) => change(setOceanProfile(m, v))} />
            {m.profile ? (
              <p className="science-help">
                {tr('수면의 점을 끌어 옮기세요. 한 점을 선택하면 곡률을 조절하는 접선이 보입니다. 자유 곡선을 끄면 주기파로 돌아갑니다.')}
              </p>
            ) : (
              <>
                {num(
                  ['wavelength'],
                  tr('파장 λ'),
                  L,
                  Math.max(w / 256, 2 * Math.PI * Math.abs(m.drift ?? 0) + 0.05, 0.1),
                  Math.max(1000, w * 2),
                )}
                {num(['amplitude'], tr('진폭'), r, 0.1, 300)}
                <p className="science-help">
                  {tr('파고는 {0}입니다. 수면을 좌우로 끌어 위상을 바꾸고 마루나 골의 손잡이를 끌어 높이를 바꾸세요.', formatSize(2 * r))}
                </p>
                {num(['crest'], tr('마루 위치'), m.crest, -w, 2 * w)}
                {num(['drift'], tr('마루 쏠림'), 0, -L * 0.158, L * 0.158)}
                {num(['harmonic'], tr('마루와 골의 평탄도'), 0, -0.24, 0.125, 0.001)}
                <Toggle
                  label={tr('잔잔한 구간')}
                  checked={m.stop !== undefined}
                  onChange={(v) => (v ? set(['stop'], w * 0.74) : clear(['stop']))}
                />
                {m.stop && num(['stop'], tr('파동이 멈추는 위치'), m.stop, 1, w)}
              </>
            )}
            {num(['surfaceWidth'], tr('수면선 굵기'), m.strokeWidth ?? 1.1, 0.1, 20)}
            <Toggle
              label={tr('평균 해수면')}
              checked={!!m.mean}
              onChange={(v) => (v ? set(['mean'], {}) : clear(['mean']))}
            />
            {m.mean && (
              <>
                <Toggle
                  label={tr('점선')}
                  checked={!!m.mean.dash}
                  onChange={(v) => (v ? set(['mean', 'dash'], [5, 3]) : clear(['mean', 'dash']))}
                />
                {m.mean.dash && num(['mean', 'solidFrom'], tr('실선 시작 위치'), w, 0, w)}
              </>
            )}
          </>
        )
      case 'depth':
        return (
          <>
            <Numeric
              name={tr('단면 깊이')}
              value={d}
              bounds={[1, 800, 0.1]}
              change={(v) => set([], resizeOcean(m, w, v), true)}
            />
            <Numeric
              name={tr('너비')}
              value={w}
              bounds={[1, Math.min(1800, L * 256), 0.1]}
              change={(v) => set([], resizeOcean(m, v, d), true)}
            />
            {optional(['frame'], tr('테두리'), { sides: tr('측면과 아래'), full: tr('사면 모두') })}
            {m.frame === 'full' && num(['sky'], tr('수면 위 여백'), r * 2, 1, 500)}
            {choose(['water'], tr('바다색'), shades, '#d8d8d8')}
            {optional(['waterEnd'], tr('깊은 곳의 색'), shades, tr('단색'))}
            {num(['fontSize'], tr('기본 글자 크기'), fs, 1, 120)}
            {num(['strokeWidth'], tr('기본 선 굵기'), 1.1, 0.1, 20)}
            {num(['x'], tr('위치 X'))}
            {num(['y'], tr('평균 해수면 Y'))}
          </>
        )
      case 'particles': {
        const { item: s } = particles[i]
        return (
          <>
            {num([...p, 'phase'], tr('위상 (파장 단위)'), s.phase, -5, 5, 0.001)}
            <div className="science-row">
              {[tr('마루'), tr('내림'), tr('골'), tr('오름')].map((v, j) => (
                <button key={v} onClick={() => set([...p, 'phase'], Math.round(s.phase - j * 0.25) + j * 0.25)}>
                  {v}
                </button>
              ))}
            </div>
            {num([...p, 'rx'], tr('가로 반지름'), s.rx, 0.1, 300)}
            <Toggle
              label={tr('세로 반지름을 진폭에 맞추기')}
              checked={s.ry === undefined}
              onChange={(v) => (v ? clear([...p, 'ry']) : set([...p, 'ry'], r))}
            />
            {s.ry && num([...p, 'ry'], tr('세로 반지름'), s.ry, 0.1, 300)}
            {num([...p, 'depth'], tr('수면 아래 거리'), 0, -d, d)}
            {num([...p, 'dot'], tr('입자 반지름'), fs * 0.17, 0, 80)}
            <Toggle
              label={tr('궤도 방향')}
              checked={!!s.arrow}
              onChange={(v) => (v ? set([...p, 'arrow'], { angle: 135, sweep: -80 }) : clear([...p, 'arrow']))}
            />
            {s.arrow && (
              <>
                {num([...p, 'arrow', 'angle'], tr('시작 각도 °'), s.arrow.angle, -720, 720)}
                <Numeric
                  name={tr('호의 크기 °')}
                  value={Math.abs(s.arrow.sweep)}
                  bounds={[1, 359, 0.5]}
                  change={(v) => set([...p, 'arrow', 'sweep'], Math.sign(s.arrow!.sweep) * v, true)}
                />
                {num([...p, 'arrow', 'gap'], tr('궤도와 간격'), fs * 0.56, 0, 100)}
                <div className="science-row">
                  <button
                    onClick={() =>
                      set([...p, 'arrow'], {
                        ...s.arrow,
                        angle: s.arrow!.angle + s.arrow!.sweep,
                        sweep: -s.arrow!.sweep,
                      })
                    }
                  >
                    <ArrowLeftRight />
                    {tr('회전 방향 전환')}
                  </button>
                </div>
              </>
            )}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label={tr('입자 표기')}
              value={s.label}
              fs={fs}
              dy={-fs * 1.15}
              leader
            />
            <OffsetFields
              fields={fields}
              p={[...p, 'trackLabel']}
              label={tr('궤적 표기')}
              value={s.trackLabel}
              fs={fs}
              dy={-(s.ry ?? r) - fs}
              leader
            />
            {drop(tr('입자'))}
          </>
        )
      }
      case 'stations': {
        const { item: s, end, p: at } = stations[i]
        return (
          <>
            {num([...p, 'at'], tr('가로 위치'), s.at, 0, w)}
            {choose([...p, 'on'], tr('기준 면'), { mean: tr('평균 해수면'), surface: tr('해수면'), bed: tr('해저면') })}
            {num([...p, 'dot'], tr('점 반지름'), fs * 0.17, 0, 80)}
            {s.tree && (
              <>
                {num([...p, 'tree', 'height'], tr('나무 높이'), s.tree.height, 1, 320)}
                {num([...p, 'tree', 'width'], tr('나무 폭'), s.tree.height * 0.82, 1, 250)}
              </>
            )}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label={tr('지점 표기')}
              value={s.label}
              fs={fs}
              dy={-fs}
              leader
            />
            <Toggle
              label={tr('수심 표시')}
              checked={!!s.depth}
              onChange={(v) => (v ? set([...p, 'depth'], { label: { text: '*h*' } }) : clear([...p, 'depth']))}
            />
            {s.depth && (
              <>
                <p className="science-help">
                  {tr('도판에서 잰 깊이는 {0}입니다. 단위가 있는 기출의 수심 표기는 직접 지정합니다.', formatSize(end.y - at.y))}
                </p>
                <Toggle
                  label={tr('점선')}
                  checked={!!s.depth.dash}
                  onChange={(v) => (v ? set([...p, 'depth', 'dash'], [4, 3]) : clear([...p, 'depth', 'dash']))}
                />
                {num([...p, 'depth', 'gap'], tr('끝 여백'), 0, 0, 70)}
                <OffsetFields
                  fields={fields}
                  p={[...p, 'depth', 'label']}
                  value={s.depth.label}
                  label={tr('수심 표기')}
                  fs={fs}
                  dx={-fs * 1.5}
                />
              </>
            )}
            {drop(tr('지점'))}
          </>
        )
      }
      case 'travel': {
        const t = m.travel!
        return (
          <>
            <Numeric
              name={tr('화살표 길이')}
              value={Math.abs(t.length)}
              bounds={[1, 1200, 0.1]}
              change={(v) => set(['travel', 'length'], Math.sign(t.length) * v, true)}
            />
            <div className="science-row">
              <button onClick={() => set(['travel'], { ...t, x: t.x + t.length, length: -t.length })}>
                <ArrowLeftRight />
                {tr('진행 방향 전환')}
              </button>
            </div>
            {toggle(['travel', 'shade'], tr('명암 화살표'))}
            {num(['travel', 'headSize'], tr('화살촉 크기'), fs * 0.54, 1, 60)}
            <OffsetFields
              fields={fields}
              p={['travel', 'label']}
              label={tr('방향 표기')}
              value={t.label}
              fs={fs}
              dy={-fs * 0.72}
            />
            {drop(tr('진행 방향'))}
          </>
        )
      }
      case 'bottom':
      case 'profile': {
        const knots = m[kind]!
        if (key === 'bottom')
          return (
            <>
              {choose(['land'], tr('해저 색'), shades, '#b3b3b3')}
              {optional(['landEnd'], tr('아래쪽 색'), shades, tr('단색'))}
              <p className="science-help">
                {tr('해저면을 끌면 전체가 움직입니다. 해저면 위의 점을 선택해 경사와 곡률을 바꾸세요.')}
              </p>
              {drop(tr('해저면'))}
            </>
          )
        const k = knots[i],
          last = i === knots.length - 1
        const action = (mode: 'split' | 'smooth' | 'straight') =>
          selectPart(kind + ':' + (mode === 'split' ? i + 1 : i), editOceanCurve(m, kind, i, mode))
        return (
          <>
            {i > 0 &&
              !last &&
              num([...p, 'x'], tr('가로 위치'), k.x, knots[i - 1].x + 0.001, knots[i + 1].x - 0.001, 0.001)}
            {num([...p, 'y'], tr('깊이'), k.y, -d, 2 * d)}
            <div className="science-row">
              <button onClick={() => action('smooth')}>{tr('곡선으로')}</button>
              <button onClick={() => action('straight')}>{tr('접선 제거')}</button>
              {!last && (
                <button onClick={() => action('split')}>
                  <Plus />
                  {tr('중간점')}
                </button>
              )}
            </div>
            {k.in && k.out && toggle([...p, 'smooth'], tr('양쪽 접선 연결'))}
            <p className="science-help">
              {tr('접선 끝을 끌면 휘어짐이 달라집니다. Shift를 누르면 15° 단위로 회전합니다.')}
            </p>
            {drop(tr('점'), !i || last)}
          </>
        )
      }
      case 'guides':
        return (
          <>
            <MeasurementFields
              p={p}
              value={m.guides![i]}
              fields={fields}
              ids={ids}
              position={layout.anchor}
              extra={anchorFields}
              fs={fs}
            />
            {drop(tr('보조선'))}
          </>
        )
    }
  }
  return (
    <>
      <Section name={tr('해파와 수심')}>
        <Pick label={tr('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        {extras}
      </Section>
      <Section name={name} key={key}>
        {panel()}
      </Section>
    </>
  )
}
