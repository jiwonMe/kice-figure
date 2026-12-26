import { t } from '../../../src/i18n/index'
import { Plus, Trash2, Spline, ArrowLeftRight, Scissors, Link2 } from 'lucide-react'
import { Toggle } from '../../properties/DialFields'
import { Section, Numeric } from '../../properties/PropertyControls'
import { Pick, controls, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { MeasurementFields } from '../../properties/MeasurementFields'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { Path } from '../../model'
import type { InclineTrackMark } from '../../../src/physics/mechanics/incline-types'
import { inclineLayout } from '../../../src/physics/mechanics/incline-geometry'
import {
  resizeInclineBody,
  slopeOf,
  removeInclinePart,
  inclinePart,
  addIncline,
  splitIncline,
  bindIncline,
  type TrackAsset,
  toggleInclineCut,
} from '../../../src/physics/mechanics/incline-edit'
import { scienceSheet } from '../../../src/science-edit'

const assets: [TrackAsset, string][] = [
  ['extend', t('경로 연장')],
  ['block', t('물체')],
  ['ball', t('공')],
  ['band', t('마찰 구간')],
  ['dot', t('위치점')],
  ['wheel', t('도르래')],
  ['load', t('매달기')],
  ['cord', t('실')],
]
export function InclineControls(props: ScienceProps<InclineTrackMark>) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const fields = controls(props),
    { num, set, clear, choose, toggle, text } = fields
  const l = inclineLayout(m),
    { fs, profile, bodies, wheels, bands, stations, cords } = l
  const key = focusPart && inclinePart(m, focusPart) ? focusPart : 'profile'
  const { kind, i } = inclinePart(m, key)!
  if (dataTab)
    return (
      <>
        <Spreadsheet
          title={t('경로의 꼭짓점')}
          update={update}
          sheet={scienceSheet(
            m.knots,
            [...base, 'knots'],
            [
              { key: 'x', name: 'X', numeric: true },
              { key: 'y', name: 'Y', numeric: true },
            ],
          )}
        />
        {!!m.bodies?.length && (
          <Spreadsheet
            title={t('물체 크기')}
            update={update}
            sheet={scienceSheet(
              m.bodies,
              [...base, 'bodies'],
              [
                { key: 'id', name: t('물체'), locked: true },
                { key: 'width', name: t('너비'), numeric: true },
                { key: 'height', name: t('높이'), numeric: true, optional: true },
              ],
              (items) => {
                if (items.some((q) => q.width <= 0 || (q.height ?? 1) <= 0))
                  throw Error(t('너비와 높이는 양수로 입력하세요.'))
              },
            )}
          />
        )}
        {!!m.bands?.length && (
          <Spreadsheet
            title={t('마찰 구간')}
            update={update}
            sheet={scienceSheet(
              m.bands,
              [...base, 'bands'],
              [
                { key: 'from', name: t('시작 위치'), numeric: true },
                { key: 'to', name: t('끝 위치'), numeric: true },
                { key: 'thickness', name: t('두께'), numeric: true },
              ],
              (bands) => {
                inclineLayout({ ...m, bands })
                if (bands.some((q) => q.thickness <= 0)) throw Error(t('두께는 양수로 입력하세요.'))
              },
            )}
          />
        )}
      </>
    )
  const options: [string, string][] = [['profile', t('전체 경로')]]
  m.knots.forEach((_, j) => options.push(['knots:' + j, t('경로 {0}번 점', (j + 1))]))
  const bodyOptions: [string, string][] = bodies.map(({ q }) => [
    q.id,
    q.id + ' · ' + (q.shape === 'ball' ? t('공') : t('물체')),
  ])
  const wheelOptions: [string, string][] = wheels.map(({ id }) => [id, t('{0} · 도르래', id)])
  for (const [id, title] of bodyOptions) options.push(['bodies:' + id, title])
  for (const [id, title] of wheelOptions) options.push(['wheels:' + id, title])
  cords.forEach(({ id }) => options.push(['cords:' + id, t('{0} · 실', id)]))
  bands.forEach((_, j) => options.push(['bands:' + j, t('마찰 구간 {0}', (j + 1))]))
  stations.forEach(({ s }, j) => options.push(['stations:' + j, t('위치점 {0}', (s.label?.text || j + 1))]))
  m.guides?.forEach((_, j) => options.push(['guides:' + j, t('보조선 {0}', (j + 1))]))
  m.angles?.forEach((_, j) => options.push(['angles:' + j, t('각도 {0}', (j + 1))]))
  const p = [kind, i]
  const title = options.find(([id]) => id === key)![1]
  const drop = (
    <button
      className="danger"
      disabled={kind === 'knots' && m.knots.length === 2}
      onClick={() => selectPart('profile', removeInclinePart(m, key))}
    >
      <Trash2 />
      {t('{0} 삭제', title)}
    </button>
  )
  const location = (field: string, name = t('경로 위치')) => num([...p, field], name, 0, 0, profile.last, 0.01)
  const position = (a: Path, name = t('위치')) => (
    <>
      {num([...a, 'x'], name + ' X')}
      {num([...a, 'y'], name + ' Y')}
    </>
  )
  const slope = (j: number) => {
    const { angle, length, at } = slopeOf(m, j)
    return (
      <div className="fields" key={j}>
        <Numeric
          name={t('{0}구간 경사각 (°)', j + 1)}
          value={angle}
          bounds={[-180, 180, 0.5]}
          change={(v) => set(['knots', j + 1], at(v), true)}
        />
        <Numeric
          name={t('{0}구간 길이', j + 1)}
          value={length}
          bounds={[0.1, 5000, 1]}
          change={(v) => set(['knots', j + 1], at(angle, v), true)}
        />
        <div className="science-row">
          <button onClick={() => set(['knots', j + 1], at(0))}>{t('수평')}</button>
          <button onClick={() => set(['knots', j + 1], at(angle >= 0 ? 90 : -90))}>{t('수직')}</button>
          <button onClick={() => selectPart('knots:' + (j + 1), splitIncline(m, j))}>
            <Plus />
            {t('중간점')}
          </button>
        </div>
      </div>
    )
  }
  function panel() {
    switch (kind) {
      case 'profile':
        return (
          <>
            <p className="science-help">
              {t('점을 끌어 모양을 바꾸고 선 위의 +로 꺾이는 점을 추가하세요. 물체가 놓일 면을 따라 왼쪽부터 그립니다.')}
            </p>
            {position([])}
            {num(['strokeWidth'], t('경로 선 굵기'), 1.12, 0.05, 14)}
            {num(['fontSize'], t('기본 글자 크기'), fs, 1, 150)}
            {profile.segments.map((_, j) =>
              j === 0 && profile.last === 1 ? (
                slope(j)
              ) : (
                <details className="science-detail" key={j}>
                  <summary>{t('{0}구간 기울기와 길이', j + 1)}</summary>
                  {slope(j)}
                </details>
              ),
            )}
          </>
        )
      case 'knots': {
        const q = m.knots[i],
          a = m.knots[Math.max(0, i - 1)],
          b = m.knots[Math.min(profile.last, i + 1)]
        const smooth = !!(q.in || q.out)
        return (
          <>
            {position(p)}
            <button
              onClick={() => {
                const v = { x: (b.x - a.x) / 6, y: (b.y - a.y) / 6 }
                set(
                  p,
                  smooth
                    ? { x: q.x, y: q.y }
                    : {
                        ...q,
                        smooth: true,
                        ...(i ? { in: { x: -v.x, y: -v.y } } : {}),
                        ...(i < profile.last ? { out: v } : {}),
                      },
                )
              }}
            >
              <Spline />
              {smooth ? t('직선 꼭짓점으로') : t('부드러운 곡선으로')}
            </button>
            {smooth && toggle([...p, 'smooth'], t('두 접선 연결'))}
            {i > 0 && slope(i - 1)}
            {i === 0 && slope(0)}
          </>
        )
      }
      case 'bodies': {
        const { q, hang, ball, width, height, angle } = bodies[i]
        const mode = hang?.side ?? (typeof q.at === 'number' ? 'profile' : 'free')
        const modes: [string, string][] = [
          ['profile', t('경로 위')],
          ['free', t('자유 배치')],
        ]
        if (wheels.length) modes.push(['left', t('왼쪽 실에 매달기')], ['right', t('오른쪽 실에 매달기')])
        return (
          <>
            <Pick
              label={t('놓는 방법')}
              value={mode}
              options={modes}
              change={(v) => set(p, bindIncline(m, i, v as typeof mode, hang?.pulley))}
            />
            {mode === 'profile' ? (
              <>
                <p className="science-help">
                  {t('물체를 끌면 경로를 따라 이동합니다. Shift를 누른 채 끌면 경로에서 분리합니다.')}
                </p>
                {location('at')}
                {!ball && (
                  <Pick
                    label={t('바닥 기준점')}
                    value={q.contact ?? 'center'}
                    options={[
                      ['left', t('왼쪽 모서리')],
                      ['center', t('가운데')],
                      ['right', t('오른쪽 모서리')],
                    ]}
                    change={(value) => set([...p, 'contact'], value)}
                  />
                )}
                {num([...p, 'lift'], t('바닥과의 간격'))}
              </>
            ) : hang ? (
              <>
                <Pick
                  label={t('매달 도르래')}
                  value={hang.pulley}
                  options={wheelOptions}
                  change={(v) => set(p, bindIncline(m, i, hang.side, v))}
                />
                {num([...p, 'at', 'length'], t('매단 거리'), hang.length, 0, 4000)}
                {num([...p, 'at', 'offset'], t('수평 이동'))}
                {toggle([...p, 'hideThread'], t('매달린 실 숨기기'))}
              </>
            ) : (
              position([...p, 'at'])
            )}
            {choose([...p, 'shape'], t('형태'), { block: t('상자'), ball: t('공') })}
            <Numeric
              name={ball ? t('지름') : t('너비')}
              value={width}
              bounds={[0.1, 1800, 0.1]}
              change={(w) => set(p, resizeInclineBody(q, 'width', w), true)}
            />
            {!ball && (
              <>
                {num([...p, 'height'], t('높이'), height, 0.1, 1800)}
                <Toggle
                  label={t('경사에 맞춰 회전')}
                  checked={q.angle === undefined}
                  onChange={(v) => (v ? clear([...p, 'angle']) : set([...p, 'angle'], angle))}
                />
                {q.angle !== undefined && num([...p, 'angle'], t('회전각 (°)'), angle, -360, 360)}
              </>
            )}
            {text([...p, 'fill'], t('채우기 색상'), '#ffffff')}
            {num([...p, 'strokeWidth'], t('윤곽선 굵기'), l.sw, 0.05, 18)}
            <Toggle
              label={t('점선 윤곽')}
              checked={!!q.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
            />
            {q.dash && (
              <>
                <div className="fields">
                  {num([...p, 'dash', 0], t('선 길이'), 4, 0.1, 200)}
                  {num([...p, 'dash', 1], t('공백'), 3, 0.1, 200)}
                </div>
              </>
            )}
            <OffsetFields fields={fields} value={q.label} p={[...p, 'label']} label={t('내부 글자')} fs={fs} />
            <OffsetFields
              fields={fields}
              value={q.caption}
              p={[...p, 'caption']}
              label={t('물체 이름')}
              fs={fs}
              dy={-height / 2 - fs * 0.68}
              leader
            />
            <Toggle
              label={t('힘·속도 화살표')}
              checked={!!q.arrow}
              onChange={(v) =>
                v ? set([...p, 'arrow'], { length: fs * 2.4, label: { text: '*v*' } }) : clear([...p, 'arrow'])
              }
            />
            {q.arrow && (
              <>
                {num([...p, 'arrow', 'length'], t('화살표 길이'), q.arrow.length, -2000, 2000)}
                <button onClick={() => set([...p, 'arrow', 'length'], -q.arrow!.length)}>
                  <ArrowLeftRight />
                  {t('방향 반전')}
                </button>
                {num([...p, 'arrow', 'angle'], t('물체 기준 각도'), 0, -360, 360)}
                {num([...p, 'arrow', 'offset'], t('중심선에서 이동'))}
                {num([...p, 'arrow', 'gap'], t('화살표 간격'), fs * 0.14)}
                {num([...p, 'arrow', 'headSize'], t('화살촉 크기'), fs * 0.54, 0.1, 200)}
                {num([...p, 'arrow', 'strokeWidth'], t('화살표 굵기'), l.sw * 1.45, 0.05, 18)}
                {toggle([...p, 'arrow', 'inward'], t('물체 쪽으로 향하기'))}
                <OffsetFields
                  fields={fields}
                  label={t('화살표 표기')}
                  p={[...p, 'arrow', 'label']}
                  value={q.arrow.label}
                  fs={fs}
                  dy={-fs * 0.7}
                />
              </>
            )}
          </>
        )
      }

      case 'wheels': {
        const { w, base: pin } = wheels[i]
        return (
          <>
            <Pick
              label={t('축 받침')}
              value={typeof w.at === 'number' ? 'fixed' : 'free'}
              options={[
                ['fixed', t('경로에 고정')],
                ['free', t('자유 배치')],
              ]}
              change={(v) => set([...p, 'at'], v === 'free' ? pin : profile.closest(pin).at)}
            />
            {typeof w.at === 'number' ? location('at') : position([...p, 'at'])}
            {num([...p, 'dx'], t('축 이동 X'))}
            {num([...p, 'dy'], t('축 이동 Y'))}
            {num([...p, 'radius'], t('반지름'), w.radius, 0.1, 300)}
            <Numeric
              name={t('실이 걸리는 반지름')}
              value={w.radius * (w.groove ?? 1)}
              bounds={[w.radius * 0.05, w.radius, 0.05]}
              change={(v) => set([...p, 'groove'], Math.min(1, v / w.radius), true)}
            />
            <div className="science-row">
              <button onClick={() => clear([...p, 'groove'])}>{t('바깥 둘레')}</button>
              <button onClick={() => set([...p, 'groove'], 0.73)}>{t('안쪽 홈')}</button>
            </div>
            {num([...p, 'armWidth'], t('지지대 굵기'), w.radius * 0.62, 0, 300)}
            {num([...p, 'pinRadius'], t('고정 핀 반지름'), 0, 0, 180)}
            {num([...p, 'strokeWidth'], t('선 굵기'), l.sw * 0.78, 0.05, 20)}
            {text([...p, 'fill'], t('바퀴 색상'), '#cccccc')}
            <OffsetFields
              fields={fields}
              value={w.label}
              p={[...p, 'label']}
              label={t('도르래 표기')}
              fs={fs}
              dy={-w.radius - fs * 0.7}
            />
          </>
        )
      }
      case 'cords': {
        const { c, paths } = cords[i]
        const via = c.via ?? []
        const route = (list: typeof via) =>
          set(p, {
            ...c,
            via: list,
            segment: Math.min(list.length, c.segment ?? 0),
            ...(c.cut ? { cut: { ...c.cut, segment: Math.min(c.cut.segment, list.length) } } : {}),
          })
        return (
          <>
            <button onClick={() => set(p, toggleInclineCut(c))}>
              {c.cut ? (
                <>
                  <Link2 />{t('실 다시 잇기')}
                </>
              ) : (
                <>
                  <Scissors />{t('실 자르기')}
                </>
              )}
            </button>
            {c.cut && (
              <>
                <p className="science-help">{t('끊어진 양쪽 끝을 끌어 빈 구간을 조절하세요.')}</p>
                {paths.length > 1 && (
                  <Pick
                    label={t('자르는 구간')}
                    options={paths.map((_, j) => [String(j), t('{0}구간', j + 1)])}
                    value={String(c.cut.segment)}
                    change={(v) => set([...p, 'cut', 'segment'], Number(v))}
                  />
                )}
                {num([...p, 'cut', 'start'], t('앞쪽 끝 위치'), 0.36, 0, c.cut.end, 0.01)}
                {num([...p, 'cut', 'end'], t('뒤쪽 끝 위치'), 0.64, c.cut.start, 1, 0.01)}
                {num([...p, 'cut', 'curl'], t('잘린 끝 휘어짐'), fs * 0.23, -200, 200)}
              </>
            )}
            {(['from', 'to'] as const).map((end, j) => {
              const q = c[end],
                peer = c[j ? 'from' : 'to']
              const a = [...p, end]
              return (
                <div key={end} className="fields">
                  <Pick
                    label={j ? t('끝 물체') : t('시작 물체')}
                    value={typeof q === 'string' ? q : ''}
                    options={[['', t('자유 지점')], ...bodyOptions.filter(([id]) => id !== peer)]}
                    change={(v) => set(a, v || l.terminal(q))}
                  />
                  {typeof q !== 'string' && position(a, j ? t('끝') : t('시작'))}
                </div>
              )
            })}
            {via.map((v, j) => (
              <div className="fields" key={j}>
                <Pick
                  label={t('통과 {0}', (j + 1))}
                  value={v.wheel}
                  options={wheelOptions}
                  change={(id) => set([...p, 'via', j, 'wheel'], id)}
                />
                {toggle([...p, 'via', j, 'reverse'], t('바퀴 반대쪽으로'))}
                <button onClick={() => route(via.filter((_, k) => k !== j))}>{t('이 바퀴 건너뛰기')}</button>
              </div>
            ))}
            {!!wheels.length && (
              <Pick
                label={t('도르래 추가')}
                value=""
                options={[['', t('경로에 추가…')], ...wheelOptions.filter(([k]) => k !== via.at(-1)?.wheel)]}
                change={(id) => id && route([...via, { wheel: id }])}
              />
            )}
            {num([...p, 'strokeWidth'], t('실 굵기'), l.sw, 0.05, 20)}
            {paths.length > 1 && (
              <Pick
                label={t('표시 구간')}
                value={String(c.segment ?? 0)}
                options={paths.map((_, i) => [String(i), t('{0}구간', i + 1)])}
                change={(v) => set([...p, 'segment'], Number(v))}
              />
            )}
            <OffsetFields
              fields={fields}
              value={c.label}
              p={[...p, 'label']}
              label={t('실 표기')}
              fs={fs}
              dy={-fs * 0.61}
            />
          </>
        )
      }
      case 'stations': {
        const { s, offset } = stations[i]
        return (
          <>
            {location('at')}
            {num([...p, 'radius'], t('점 반지름'), fs * 0.13, 0, 250)}
            <OffsetFields
              fields={fields}
              label={t('위치점 표기')}
              value={s.label}
              p={[...p, 'label']}
              fs={fs}
              dx={offset.x}
              dy={offset.y}
            />
          </>
        )
      }
      case 'bands': {
        const { band, offset } = bands[i]
        return (
          <>
            {location('from', t('시작 위치'))}
            {location('to', t('끝 위치'))}
            {num([...p, 'thickness'], t('두께'), band.thickness, 0.1, 600)}
            {toggle([...p, 'above'], t('경로 위에 표시'))}
            {(['startEdge', 'endEdge'] as const).map((k) => (
              <Pick
                key={k}
                label={k === 'startEdge' ? t('시작 단면') : t('끝 단면')}
                value={band[k] ?? 'normal'}
                options={[
                  ['normal', t('경로에 직각')],
                  ['horizontal', t('수평')],
                  ['vertical', t('수직')],
                ]}
                change={(v) => set([...p, k], v)}
              />
            ))}
            {text([...p, 'fill'], t('구간 색상'), '#aaaaaa')}
            <OffsetFields
              fields={fields}
              label={t('구간 표기')}
              value={band.label}
              p={[...p, 'label']}
              fs={fs}
              dx={offset.x}
              dy={offset.y}
              leader
            />
          </>
        )
      }
      case 'guides':
      case 'angles':
        return (
          <>
            {kind === 'guides' && m.guides![i].kind !== 'dimension' && (
              <>
                {num([...p, 'normalOffset'], t('연결선 평행 이동'), 0, -1500, 1500)}
                {(typeof m.guides![i].from === 'string' || typeof m.guides![i].to === 'string') && (
                  <p className="science-help">
                    {t('선을 끌면 연결을 유지한 채 나란히 움직입니다. Shift와 함께 끌면 연결점으로 돌아갑니다.')}
                  </p>
                )}
              </>
            )}
            <MeasurementFields
              value={m[kind]![i]}
              p={p}
              fields={fields}
              fs={fs}
              ids={l.pins.map((pin) => [pin.id, pin.name])}
              position={l.anchor}
            />
          </>
        )
    }
  }
  return (
    <>
      <Section name={t('빗면과 도르래')}>
        <Pick label={t('편집할 부분')} value={key} options={options} change={(k) => selectPart(k)} />
        <div className="science-row" style={{ flexWrap: 'wrap' }}>
          {assets.map(([k, label]) => (
            <button
              key={k}
              disabled={(k === 'load' && !wheels.length) || (k === 'cord' && bodies.length < 2)}
              onClick={() => {
                const r = addIncline(
                  m,
                  k,
                  kind === 'knots' ? i : k === 'wheel' ? profile.last : profile.last * 0.4,
                )
                selectPart(r.key, r.next)
              }}
            >
              <Plus />
              {label}
            </button>
          ))}
        </div>
      </Section>
      <Section name={title} key={key}>
        {panel()}
        {kind !== 'profile' && <div className="science-row">{drop}</div>}
      </Section>
    </>
  )
}
