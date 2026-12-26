import { t as tr } from '../../src/i18n/index'
import { addDecision, missingChoices } from '../../src/diagrams/decision'
import { useState } from 'react'
import { Plus, Copy, Trash2, Maximize2, ArrowLeftRight } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { FlowShape, FlowSide, FlowDiagramMark, FlowRoute } from '../../src/diagrams/flow-types'
import { circularLink, flowLayout, sideAxis } from '../../src/diagrams/flow-geometry'
import {
  forkFlowNode,
  arrangeFlowRing,
  attachToRing,
  releaseRing,
  addFlowNode,
  appendFlowLink,
  reverseFlowLink,
  fitFlowNode,
  flowPart,
  flowSheets,
  parentChoices,
  reconnectFlow,
  removeFlowPart,
  reparentFlow,
} from '../../src/diagrams/flow-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import type { Path } from '../model'

const shapes: [FlowShape, string][] = [
  ['box', tr('사각형')],
  ['diamond', tr('판단 마름모')],
  ['ellipse', tr('타원')],
  ['pill', tr('시작과 끝')],
  ['document', tr('결론 문서')],
  ['text', tr('글자만')],
  ['sperm', tr('정자')],
]
const sides: [FlowSide, string][] = [
  ['right', tr('오른쪽')],
  ['bottom', tr('아래쪽')],
  ['left', tr('왼쪽')],
  ['top', tr('위쪽')],
]
const routes: [FlowRoute, string][] = [
  ['straight', tr('직선')],
  ['pair', tr('서로 반대인 두 화살표')],
  ['xFirst', tr('가로 → 세로')],
  ['yFirst', tr('세로 → 가로')],
  ['viaX', tr('가로 → 세로 → 가로')],
  ['viaY', tr('세로 → 가로 → 세로')],
  ['stepX', tr('가로로 시작하는 계단')],
  ['stepY', tr('세로로 시작하는 계단')],
  ['arc', tr('원호')],
  ['wave', tr('물결선')],
]
const circular: [FlowRoute, string][] = [
  ['clockwise', tr('순환 · 시계 방향')],
  ['counterclockwise', tr('순환 · 반시계 방향')],
]
const arrows = { end: tr('도착점'), start: tr('출발점'), both: tr('양쪽'), none: tr('없음') }

export function FlowControls(props: ScienceProps<FlowDiagramMark>) {
  const { mark: m, base, dataTab, update, focusPart, selectPart } = props,
    fields = controls(props)
  const { num, set, text, change, choose, clear } = fields
  const { frames, edges, fs, sw, headSize } = flowLayout(m)
  const key = focusPart && flowPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = flowPart(m, key)!
  const [dir, direction] = useState<FlowSide>('right')
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  if (m.ring) options.push(['ring', tr('순환 경로')])
  const names: [string, string][] = m.nodes.map((n) => [
    n.id,
    n.id + (n.label?.text ? ' · ' + n.label.text.replaceAll('\n', ' ') : ''),
  ])
  names.forEach(([id, title]) => options.push(['nodes:' + id, title]))
  edges.forEach(({ edge: e, branches }, index) => {
    options.push(['links:' + e.id, e.from + ' → ' + e.to + (e.label ? ' · ' + e.label.text : '')])
    branches.forEach(({ spec }, k) =>
      options.push([
        'branch:' + index + ':' + k,
        tr('↳ {0} 가지 {1} {2}', e.id, (k + 1), (spec.label?.text ?? '')),
      ]),
    )
  })
  const apply = ({ key, next }: { key: string; next: FlowDiagramMark }) => selectPart(key, next)
  const add = (
    <Pick
      label={kind === 'nodes' ? tr('이어서 추가') : tr('도형 추가')}
      options={[['', tr('모양 선택…')], ...shapes]}
      value=""
      change={(v) => v && apply(addFlowNode(m, v as FlowShape, kind === 'nodes' ? i : undefined, dir))}
    />
  )
  const remove = (name: string, disabled = false) => (
    <button className="remove" disabled={disabled} onClick={() => selectPart('diagram', removeFlowPart(m, key))}>
      <Trash2 />
      {tr('{0} 삭제', name)}
    </button>
  )
  if (dataTab) {
    const sheets = flowSheets(m, base)
    return (
      <>
        <Spreadsheet title={tr('도형과 글자')} sheet={sheets.nodes} update={update} />
        {add}
        {m.links?.length ? <Spreadsheet title={tr('연결선')} sheet={sheets.links} update={update} /> : null}
        <p className="science-help">
          {tr('연결선은 두 도형의 ID로 지정합니다. 묶은 도형의 좌표는 바깥 도형 중심을 기준으로 합니다.')}
        </p>
      </>
    )
  }
  function dash(p: Path, old?: number[]) {
    return (
      <Toggle
        label={tr('점선')}
        checked={!!old}
        onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
      />
    )
  }
  function node() {
    const { n, shape, w, h } = frames[i],
      p = ['nodes', i]
    const branches = shape === 'diamond' ? missingChoices(m, i) : []
    const parents = parentChoices(m, n.id)
    const targets = names.filter(([id]) => id !== n.id)
    return (
      <>
        <Pick label={tr('도형 모양')} value={shape} options={shapes} change={(v) => set([...p, 'shape'], v)} />
        {branches.length > 0 && (
          <>
            <p className="science-help">
              {tr('{0}에 이어질 도형을 선택하세요.', branches.map((yes) => (yes ? tr('예 ↓ 실선') : tr('아니요 → 점선'))).join(' · '))}
            </p>
            <div className="science-row">
              <button onClick={() => change(addDecision(m, i, 'diamond'))}>
                <Plus />
                {tr('다음 판단')}
              </button>
              <button onClick={() => change(addDecision(m, i, 'document'))}>
                <Plus />
                {tr('결론 연결')}
              </button>
            </div>
          </>
        )}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          label={tr('안쪽 글자')}
          value={n.label}
          fs={fs}
          dy={frames[i].labelY}
          circle
        />
        <OffsetFields
          fields={fields}
          p={[...p, 'caption']}
          label={tr('바깥 표기')}
          value={n.caption}
          fs={fs}
          dy={h + fs * 0.76}
          circle
          leader
        />
        <div className="science-row">
          <button disabled={!n.label?.text} onClick={() => set(p, fitFlowNode(n, fs))}>
            <Maximize2 />
            {tr('글자에 맞춤')}
          </button>
          <button onClick={() => apply(addFlowNode(m, 'copy', i, dir))}>
            <Copy />
            {tr('복제')}
          </button>
          {remove(tr('도형'), frames.length === 1)}
        </div>
        {shape === 'ellipse' && (
          <div className="science-row">
            <button onClick={() => change(forkFlowNode(m, i))}>
              <Plus />{tr('두 갈래 분열')}
            </button>
          </div>
        )}
        {shape === 'document' && (
          <Numeric
            name={tr('물결 깊이 (%)')}
            value={(n.waveDepth ?? 0.145) * 100}
            bounds={[0, 40, 0.5]}
            change={(v) => set([...p, 'waveDepth'], v / 100, true)}
          />
        )}
        {shape === 'sperm' && (
          <>
            {(['x', 'y'] as const).map((k) => {
              const tail = n.tail ?? { x: w * 2.84, y: h * 3.31 }
              return (
                <Numeric
                  key={k}
                  name={tr('꼬리 {0} 이동', (k === 'x' ? tr('가로') : tr('세로')))}
                  value={tail[k]}
                  bounds={[-80, 80, 0.1]}
                  change={(v) => set([...p, 'tail'], { ...tail, [k]: v }, true)}
                />
              )
            })}
          </>
        )}
        {targets.length > 0 && (
          <Pick
            label={tr('연결할 도형')}
            options={[['', tr('도착점 선택…')], ...targets]}
            value=""
            change={(v) => v && apply(appendFlowLink(m, n.id, v))}
          />
        )}
        <p className="science-help">
          {tr('파란 +를 누르거나 빈 곳으로 끌어 새 도형을 만듭니다. 다른 도형에 놓으면 두 도형을 연결합니다. Shift를 누르면 직각으로 꺾입니다. 바깥쪽 흰 손잡이는 크기를 바꿉니다.')}
        </p>
        <Pick label={tr('추가 방향')} options={sides} value={dir} change={(v) => direction(v as FlowSide)} />
        {add}
        {num([...p, 'width'], tr('너비'), n.width, 0.1, 1600)}
        {num([...p, 'height'], tr('높이'), n.height, 0.1, 1200)}
        {shape === 'box' && num([...p, 'corner'], tr('모서리 반지름'), 0, 0, Math.min(w, h))}
        {shape !== 'text' && (
          <>
            {num([...p, 'strokeWidth'], tr('선 굵기'), sw, 0, 18, 0.05)}
            {text([...p, 'fill'], tr('채우기'), 'white')}
            {dash(p, n.dash)}
          </>
        )}
        {m.ring && (
          <Toggle
            label={tr('순환 경로에 고정')}
            checked={n.angle !== undefined}
            onChange={(v) => change(v ? attachToRing(m, i) : releaseRing(m, i))}
          />
        )}
        {n.angle !== undefined && num([...p, 'angle'], tr('중심각'), n.angle, -360, 360)}
        {n.angle === undefined && parents.length > 0 && (
          <Pick
            label={tr('바깥 도형')}
            options={[['', tr('없음')], ...names.filter(([id]) => parents.some((t) => t.id === id))]}
            value={n.parent ?? ''}
            change={(v) => change(reparentFlow(m, i, v))}
          />
        )}
        {num([...p, 'x'], n.angle != null ? tr('중심에서 가로 이동') : tr('중심 X'))}
        {num([...p, 'y'], n.angle != null ? tr('중심에서 세로 이동') : tr('중심 Y'))}
      </>
    )
  }
  function branch() {
    const q = edges[i],
      { spec: b } = q.branches[j],
      p = ['links', i, 'branches', j],
      key = 'links:' + q.edge.id
    return (
      <>
        <div className="science-row">
          <button onClick={() => selectPart(key)}>{tr('본선 편집')}</button>
          <button className="remove" onClick={() => selectPart(key, removeFlowPart(m, 'branch:' + i + ':' + j))}>
            <Trash2 />
            {tr('가지 삭제')}
          </button>
        </div>
        <p className="science-help">
          {tr('원을 끌어 본선 위의 분기점을 옮기세요. 가지의 끝을 도형에 붙이면 도형 이동을 따라갑니다.')}
        </p>
        {choose([...p, 'direction'], tr('가지 방향'), {
          out: tr('본선에서 나감'),
          in: tr('본선으로 들어옴'),
          none: tr('화살촉 없음'),
        })}
        {num([...p, 'at'], tr('분기점'), 0.5, 0, 1, 0.01)}
        {fields.optional([...p, 'target'], tr('가지 끝 도형'), Object.fromEntries(names), tr('자유 끝점'))}
        {!b.target && (
          <>
            {num([...p, 'dx'], tr('끝점 가로 이동'), fs, -500, 500)}
            {num([...p, 'dy'], tr('끝점 세로 이동'), -fs, -500, 500)}
          </>
        )}
        {num([...p, 'bend'], tr('원호 높이'), 0, -250, 250)}
        {num([...p, 'gap'], tr('끝 여백'), 0, 0, 140)}
        <OffsetFields
          fields={fields}
          label={tr('가지 표기')}
          p={[...p, 'label']}
          value={b.label}
          fs={fs}
          dy={-fs * 0.72}
          circle
          leader
        />
        {b.label && num([...p, 'label', 'at'], tr('표기 위치'), 0.5, 0, 1, 0.01)}
        {num([...p, 'strokeWidth'], tr('선 굵기'), q.edge.strokeWidth ?? sw, 0.05, 16, 0.05)}
        {num([...p, 'headSize'], tr('화살촉 길이'), q.headSize, 0.1, 72)}
      </>
    )
  }
  function link() {
    const q = edges[i],
      { edge: e, route } = q,
      p = ['links', i]
    const other = (k: 'from' | 'to') => (k === 'from' ? 'to' : 'from')
    const end = (k: 'from' | 'to') => {
      const start = k === 'from',
        title = start ? tr('출발') : tr('도착'),
        pin = start ? 'exit' : 'entry',
        offset = start ? 'exitOffset' : 'entryOffset'
      const side = e[pin],
        frame = start ? q.from : q.to
      const limit = side && sideAxis(side) === 'x' ? frame.h : frame.w
      return (
        <>
          <Pick
            label={tr('{0} 도형', title)}
            value={e[k]}
            options={names.filter(([id]) => id !== e[other(k)])}
            change={(v) => change(reconnectFlow(m, i, k, v))}
          />
          {!q.cycle && (
            <Pick
              label={tr('{0} 위치', title)}
              value={side ?? ''}
              options={[['', tr('경계에 자동 맞춤')], ...sides]}
              change={(v) => change(reconnectFlow(m, i, k, e[k], (v as FlowSide) || undefined))}
            />
          )}
          {!q.cycle && side && num([...p, offset], tr('{0} 위치 이동', title), 0, -limit, limit)}
          {num([...p, start ? 'startGap' : 'endGap'], tr('{0} 여백', title), 0, 0, 120)}
        </>
      )
    }
    const caption = (k: 'label' | 'caption') => {
      const v = e[k],
        path = [...p, k],
        title =
          q.pair && e.pairLabels
            ? k === 'label'
              ? tr('{0} → {1} 표기', e.from, e.to)
              : tr('{0} → {1} 표기', e.to, e.from)
            : k === 'label'
              ? tr('표기')
              : tr('보조 표기')
      const { dx, dy } = q.captionPosition(k, fs)
      return (
        <>
          <OffsetFields fields={fields} label={title} p={path} value={v} fs={fs} dx={dx} dy={dy} circle leader />
          {v && (
            <>
              {fields.optional(
                [...path, 'segment'],
                tr('{0} 구간', title),
                { first: tr('처음 선분'), last: tr('마지막 선분') },
                tr('전체 경로'),
              )}
              {num([...path, 'at'], tr('{0} 위치', title), 0.5, 0, 1, 0.01)}
            </>
          )}
        </>
      )
    }
    const reverse = () => set(p, reverseFlowLink(e, q.bend))
    return (
      <>
        <Pick
          label={tr('경로')}
          options={q.from.polar && q.to.polar ? [...circular, ...routes] : routes}
          value={route}
          change={(v) => {
            const next = { ...e, route: v as FlowRoute }
            delete next.bend
            delete next.secondBend
            if (circularLink(v)) {
              delete next.entry
              delete next.exit
              delete next.entryOffset
              delete next.exitOffset
            }
            set(p, next)
          }}
        />
        {q.cycle && num([...p, 'radiusScale'], tr('경로 반지름 비율'), 1, 0.1, 2, 0.01)}
        {route === 'wave' && (
          <>
            {num([...p, 'bend'], tr('진폭'), q.bend, -120, 120)}
            {num([...p, 'cycles'], tr('반복 횟수'), 2, 1, 64, 1)}
          </>
        )}
        {(route === 'arc' || route === 'viaX' || route === 'viaY') &&
          num([...p, 'bend'], route === 'arc' ? tr('원호 높이') : tr('꺾임 위치'), q.bend, -480, 480)}
        {q.elbow && (
          <>
            {num([...p, 'bend'], tr('첫 꺾임 위치'), 0, -800, 800)}
            {num([...p, 'secondBend'], tr('다음 꺾임 위치'), 0, -800, 800)}
          </>
        )}
        {['xFirst', 'yFirst', 'viaX', 'viaY', 'stepX', 'stepY'].includes(route) &&
          num([...p, 'rounding'], tr('모서리 반경'), 0, 0, 150)}
        {route === 'pair' ? (
          <>
            {num([...p, 'separation'], tr('두 선의 간격'), q.headSize, 0.1, 150)}
            {num([...p, 'pairOffset'], tr('두 선 함께 이동'), 0, -500, 500)}
            <p className="science-help">
              {tr('선을 끌면 두 화살표가 함께 움직입니다. 바깥쪽 삼각형으로 간격을 조절하세요.')}
            </p>
            <Toggle
              label={tr('표기가 화살표를 따라 이동')}
              checked={!!e.pairLabels}
              onChange={(v) => set([...p, 'pairLabels'], v)}
            />
            {e.pairLabels && (
              <>
                {num([...p, 'labelGap'], tr('화살표와 글자 간격'), (e.label?.fontSize ?? fs) * 0.7, 0, 200)}
                <button
                  onClick={() => {
                    const next = { ...e }
                    for (const key of ['label', 'caption'] as const)
                      if (next[key]) {
                        const label = { ...next[key]! }
                        delete label.dx
                        delete label.dy
                        next[key] = label
                      }
                    delete next.labelGap
                    set(p, next)
                  }}
                >
                  {tr('두 표기 위치 초기화')}
                </button>
              </>
            )}
            <Toggle
              label={tr('점선 테두리')}
              checked={!!e.frame}
              onChange={(v) => (v ? set([...p, 'frame'], { margin: 3, padding: 6 }) : clear([...p, 'frame']))}
            />
            {e.frame && (
              <>
                {num([...p, 'frame', 'margin'], tr('양 끝 여백'), 3, 0, 60)}
                {num([...p, 'frame', 'padding'], tr('위아래 여백'), 6, 0.1, 60)}
                {num([...p, 'frame', 'strokeWidth'], tr('테두리 굵기'), 0.92, 0.05, 8, 0.05)}
              </>
            )}
          </>
        ) : (
          choose([...p, 'arrow'], tr('화살촉'), arrows)
        )}
        <div className="science-row">
          <button onClick={reverse}>
            <ArrowLeftRight />
            {tr('방향 반전')}
          </button>
          <button
            onClick={() => {
              const next = structuredClone(m),
                branches = (next.links![i].branches ??= [])
              branches.push({ at: 0.42, dx: fs * 1.26, dy: -fs * 1.51, bend: fs * 0.36 })
              selectPart('branch:' + i + ':' + (branches.length - 1), next)
            }}
          >
            <Plus />
            {tr('가지 추가')}
          </button>
          {remove(tr('연결선'))}
        </div>
        <p className="science-help">
          {tr('끝점을 다른 도형으로 끌어 다시 연결합니다. 원래 연결을 유지하려면 Esc를 누르세요.')}
        </p>
        {caption('label')}
        {caption('caption')}
        {end('from')}
        {end('to')}
        {num([...p, 'strokeWidth'], tr('선 굵기'), sw, 0.05, 14, 0.05)}
        {dash(p, e.dash)}
        {(route === 'pair' || e.arrow !== 'none') && (
          <>
            {num([...p, 'headSize'], tr('화살촉 길이'), headSize, 0.1, 88)}
            {e.route !== 'pair' &&
              choose([...p, 'headShape'], tr('화살촉 모양'), { notched: tr('홈이 있는 촉'), triangle: tr('삼각형') })}
            {num([...p, 'headWidth'], tr('화살촉 너비'), q.headSize * 0.68, 0.1, 88)}
            {route !== 'pair' && e.arrow !== 'start' && num([...p, 'headAt'], tr('방향 표시 위치'), 1, 0, 1, 0.01)}
          </>
        )}
      </>
    )
  }
  function circle() {
    const q = m.ring!
    return (
      <>
        <p className="science-help">
          {tr('원 위의 도형을 끌어 위치를 바꾸세요. 화살표를 바깥쪽으로 끌면 전체 경로가 함께 커집니다.')}
        </p>
        {num(['ring', 'radius'], tr('경로 반지름'), q.radius, 1, 750)}
        {num(['ring', 'rotation'], tr('단계 회전'), 0, -360, 360)}
        {num(['ring', 'x'], tr('순환 중심 X'))}
        {num(['ring', 'y'], tr('순환 중심 Y'))}
        <div className="science-row">
          <button onClick={() => selectPart('diagram', releaseRing(m))}>{tr('원형 배치 해제')}</button>
        </div>
      </>
    )
  }
  return (
    <Section name={tr('순서도와 분기')}>
      <Pick label={tr('편집 대상')} value={key} options={options} change={(v) => selectPart(v)} />
      {kind === 'ring' ? (
        circle()
      ) : kind === 'nodes' ? (
        node()
      ) : kind === 'links' ? (
        link()
      ) : kind === 'branch' ? (
        branch()
      ) : (
        <>
          <p className="science-help">
            {tr('도형을 옮기면 화살표가 따라옵니다. 도형을 선택하고 +에서 다른 도형까지 끌어 연결하세요.')}
          </p>
          {add}
          <div className="science-row">
            <button
              disabled={!m.ring && m.nodes.filter((n) => !n.parent).length < 2}
              onClick={() => selectPart('ring', m.ring ? undefined : arrangeFlowRing(m))}
            >
              {m.ring ? tr('순환 경로 편집') : tr('원형 배치')}
            </button>
          </div>
          {m.nodes.length > 1 && (
            <Pick
              label={tr('연결선 추가')}
              value=""
              options={[['', tr('출발 도형 선택…')], ...names]}
              change={(v) => v && selectPart('nodes:' + v)}
            />
          )}
          {num(['fontSize'], tr('기본 글자 크기'), fs, 0.1, 100)}
          {num(['strokeWidth'], tr('기본 선 굵기'), sw, 0.05, 16, 0.05)}
          {num(['headSize'], tr('화살촉 길이'), headSize, 0.1, 80)}
          {num(['x'], tr('기준 X'))}
          {num(['y'], tr('기준 Y'))}
        </>
      )}
    </Section>
  )
}
