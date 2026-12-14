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
  ['box', '사각형'],
  ['diamond', '판단 마름모'],
  ['ellipse', '타원'],
  ['pill', '시작과 끝'],
  ['document', '결론 문서'],
  ['text', '글자만'],
  ['sperm', '정자'],
]
const sides: [FlowSide, string][] = [
  ['right', '오른쪽'],
  ['bottom', '아래쪽'],
  ['left', '왼쪽'],
  ['top', '위쪽'],
]
const routes: [FlowRoute, string][] = [
  ['straight', '직선'],
  ['pair', '서로 반대인 두 화살표'],
  ['xFirst', '가로 → 세로'],
  ['yFirst', '세로 → 가로'],
  ['viaX', '가로 → 세로 → 가로'],
  ['viaY', '세로 → 가로 → 세로'],
  ['stepX', '가로로 시작하는 계단'],
  ['stepY', '세로로 시작하는 계단'],
  ['arc', '원호'],
  ['wave', '물결선'],
]
const circular: [FlowRoute, string][] = [
  ['clockwise', '순환 · 시계 방향'],
  ['counterclockwise', '순환 · 반시계 방향'],
]
const arrows = { end: '도착점', start: '출발점', both: '양쪽', none: '없음' }

export function FlowControls(props: ScienceProps<FlowDiagramMark>) {
  const { mark: m, base, dataTab, update, focusPart, selectPart } = props,
    fields = controls(props)
  const { num, set, text, change, choose, clear } = fields
  const { frames, edges, fs, sw, headSize } = flowLayout(m)
  const key = focusPart && flowPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = flowPart(m, key)!
  const [dir, direction] = useState<FlowSide>('right')
  const options: [string, string][] = [['diagram', '전체 배치']]
  if (m.ring) options.push(['ring', '순환 경로'])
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
        '↳ ' + e.id + ' 가지 ' + (k + 1) + ' ' + (spec.label?.text ?? ''),
      ]),
    )
  })
  const apply = ({ key, next }: { key: string; next: FlowDiagramMark }) => selectPart(key, next)
  const add = (
    <Pick
      label={kind === 'nodes' ? '이어서 추가' : '도형 추가'}
      options={[['', '모양 선택…'], ...shapes]}
      value=""
      change={(v) => v && apply(addFlowNode(m, v as FlowShape, kind === 'nodes' ? i : undefined, dir))}
    />
  )
  const remove = (name: string, disabled = false) => (
    <button className="remove" disabled={disabled} onClick={() => selectPart('diagram', removeFlowPart(m, key))}>
      <Trash2 />
      {name} 삭제
    </button>
  )
  if (dataTab) {
    const sheets = flowSheets(m, base)
    return (
      <>
        <Spreadsheet title="도형과 글자" sheet={sheets.nodes} update={update} />
        {add}
        {m.links?.length ? <Spreadsheet title="연결선" sheet={sheets.links} update={update} /> : null}
        <p className="science-help">
          연결선은 두 도형의 ID로 지정합니다. 묶은 도형의 좌표는 바깥 도형 중심을 기준으로 합니다.
        </p>
      </>
    )
  }
  function dash(p: Path, old?: number[]) {
    return (
      <Toggle
        label="점선"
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
        <Pick label="도형 모양" value={shape} options={shapes} change={(v) => set([...p, 'shape'], v)} />
        {branches.length > 0 && (
          <>
            <p className="science-help">
              {branches.map((yes) => (yes ? '예 ↓ 실선' : '아니요 → 점선')).join(' · ')}에 이어질 도형을
              선택하세요.
            </p>
            <div className="science-row">
              <button onClick={() => change(addDecision(m, i, 'diamond'))}>
                <Plus />
                다음 판단
              </button>
              <button onClick={() => change(addDecision(m, i, 'document'))}>
                <Plus />
                결론 연결
              </button>
            </div>
          </>
        )}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          label="안쪽 글자"
          value={n.label}
          fs={fs}
          dy={frames[i].labelY}
          circle
        />
        <OffsetFields
          fields={fields}
          p={[...p, 'caption']}
          label="바깥 표기"
          value={n.caption}
          fs={fs}
          dy={h + fs * 0.76}
          circle
          leader
        />
        <div className="science-row">
          <button disabled={!n.label?.text} onClick={() => set(p, fitFlowNode(n, fs))}>
            <Maximize2 />
            글자에 맞춤
          </button>
          <button onClick={() => apply(addFlowNode(m, 'copy', i, dir))}>
            <Copy />
            복제
          </button>
          {remove('도형', frames.length === 1)}
        </div>
        {shape === 'ellipse' && (
          <div className="science-row">
            <button onClick={() => change(forkFlowNode(m, i))}>
              <Plus />두 갈래 분열
            </button>
          </div>
        )}
        {shape === 'document' && (
          <Numeric
            name="물결 깊이 (%)"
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
                  name={'꼬리 ' + (k === 'x' ? '가로' : '세로') + ' 이동'}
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
            label="연결할 도형"
            options={[['', '도착점 선택…'], ...targets]}
            value=""
            change={(v) => v && apply(appendFlowLink(m, n.id, v))}
          />
        )}
        <p className="science-help">
          파란 +를 누르거나 빈 곳으로 끌어 새 도형을 만듭니다. 다른 도형에 놓으면 두 도형을 연결합니다. Shift를
          누르면 직각으로 꺾입니다. 바깥쪽 흰 손잡이는 크기를 바꿉니다.
        </p>
        <Pick label="추가 방향" options={sides} value={dir} change={(v) => direction(v as FlowSide)} />
        {add}
        {num([...p, 'width'], '너비', n.width, 0.1, 1600)}
        {num([...p, 'height'], '높이', n.height, 0.1, 1200)}
        {shape === 'box' && num([...p, 'corner'], '모서리 반지름', 0, 0, Math.min(w, h))}
        {shape !== 'text' && (
          <>
            {num([...p, 'strokeWidth'], '선 굵기', sw, 0, 18, 0.05)}
            {text([...p, 'fill'], '채우기', 'white')}
            {dash(p, n.dash)}
          </>
        )}
        {m.ring && (
          <Toggle
            label="순환 경로에 고정"
            checked={n.angle !== undefined}
            onChange={(v) => change(v ? attachToRing(m, i) : releaseRing(m, i))}
          />
        )}
        {n.angle !== undefined && num([...p, 'angle'], '중심각', n.angle, -360, 360)}
        {n.angle === undefined && parents.length > 0 && (
          <Pick
            label="바깥 도형"
            options={[['', '없음'], ...names.filter(([id]) => parents.some((t) => t.id === id))]}
            value={n.parent ?? ''}
            change={(v) => change(reparentFlow(m, i, v))}
          />
        )}
        {num([...p, 'x'], n.angle != null ? '중심에서 가로 이동' : '중심 X')}
        {num([...p, 'y'], n.angle != null ? '중심에서 세로 이동' : '중심 Y')}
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
          <button onClick={() => selectPart(key)}>본선 편집</button>
          <button className="remove" onClick={() => selectPart(key, removeFlowPart(m, 'branch:' + i + ':' + j))}>
            <Trash2 />
            가지 삭제
          </button>
        </div>
        <p className="science-help">
          원을 끌어 본선 위의 분기점을 옮기세요. 가지의 끝을 도형에 붙이면 도형 이동을 따라갑니다.
        </p>
        {choose([...p, 'direction'], '가지 방향', {
          out: '본선에서 나감',
          in: '본선으로 들어옴',
          none: '화살촉 없음',
        })}
        {num([...p, 'at'], '분기점', 0.5, 0, 1, 0.01)}
        {fields.optional([...p, 'target'], '가지 끝 도형', Object.fromEntries(names), '자유 끝점')}
        {!b.target && (
          <>
            {num([...p, 'dx'], '끝점 가로 이동', fs, -500, 500)}
            {num([...p, 'dy'], '끝점 세로 이동', -fs, -500, 500)}
          </>
        )}
        {num([...p, 'bend'], '원호 높이', 0, -250, 250)}
        {num([...p, 'gap'], '끝 여백', 0, 0, 140)}
        <OffsetFields
          fields={fields}
          label="가지 표기"
          p={[...p, 'label']}
          value={b.label}
          fs={fs}
          dy={-fs * 0.72}
          circle
          leader
        />
        {b.label && num([...p, 'label', 'at'], '표기 위치', 0.5, 0, 1, 0.01)}
        {num([...p, 'strokeWidth'], '선 굵기', q.edge.strokeWidth ?? sw, 0.05, 16, 0.05)}
        {num([...p, 'headSize'], '화살촉 길이', q.headSize, 0.1, 72)}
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
        title = start ? '출발' : '도착',
        pin = start ? 'exit' : 'entry',
        offset = start ? 'exitOffset' : 'entryOffset'
      const side = e[pin],
        frame = start ? q.from : q.to
      const limit = side && sideAxis(side) === 'x' ? frame.h : frame.w
      return (
        <>
          <Pick
            label={title + ' 도형'}
            value={e[k]}
            options={names.filter(([id]) => id !== e[other(k)])}
            change={(v) => change(reconnectFlow(m, i, k, v))}
          />
          {!q.cycle && (
            <Pick
              label={title + ' 위치'}
              value={side ?? ''}
              options={[['', '경계에 자동 맞춤'], ...sides]}
              change={(v) => change(reconnectFlow(m, i, k, e[k], (v as FlowSide) || undefined))}
            />
          )}
          {!q.cycle && side && num([...p, offset], title + ' 위치 이동', 0, -limit, limit)}
          {num([...p, start ? 'startGap' : 'endGap'], title + ' 여백', 0, 0, 120)}
        </>
      )
    }
    const caption = (k: 'label' | 'caption') => {
      const v = e[k],
        path = [...p, k],
        title =
          q.pair && e.pairLabels
            ? k === 'label'
              ? e.from + ' → ' + e.to + ' 표기'
              : e.to + ' → ' + e.from + ' 표기'
            : k === 'label'
              ? '표기'
              : '보조 표기'
      const { dx, dy } = q.captionPosition(k, fs)
      return (
        <>
          <OffsetFields fields={fields} label={title} p={path} value={v} fs={fs} dx={dx} dy={dy} circle leader />
          {v && (
            <>
              {fields.optional(
                [...path, 'segment'],
                title + ' 구간',
                { first: '처음 선분', last: '마지막 선분' },
                '전체 경로',
              )}
              {num([...path, 'at'], title + ' 위치', 0.5, 0, 1, 0.01)}
            </>
          )}
        </>
      )
    }
    const reverse = () => set(p, reverseFlowLink(e, q.bend))
    return (
      <>
        <Pick
          label="경로"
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
        {q.cycle && num([...p, 'radiusScale'], '경로 반지름 비율', 1, 0.1, 2, 0.01)}
        {route === 'wave' && (
          <>
            {num([...p, 'bend'], '진폭', q.bend, -120, 120)}
            {num([...p, 'cycles'], '반복 횟수', 2, 1, 64, 1)}
          </>
        )}
        {(route === 'arc' || route === 'viaX' || route === 'viaY') &&
          num([...p, 'bend'], route === 'arc' ? '원호 높이' : '꺾임 위치', q.bend, -480, 480)}
        {q.elbow && (
          <>
            {num([...p, 'bend'], '첫 꺾임 위치', 0, -800, 800)}
            {num([...p, 'secondBend'], '다음 꺾임 위치', 0, -800, 800)}
          </>
        )}
        {['xFirst', 'yFirst', 'viaX', 'viaY', 'stepX', 'stepY'].includes(route) &&
          num([...p, 'rounding'], '모서리 반경', 0, 0, 150)}
        {route === 'pair' ? (
          <>
            {num([...p, 'separation'], '두 선의 간격', q.headSize, 0.1, 150)}
            {num([...p, 'pairOffset'], '두 선 함께 이동', 0, -500, 500)}
            <p className="science-help">
              선을 끌면 두 화살표가 함께 움직입니다. 바깥쪽 삼각형으로 간격을 조절하세요.
            </p>
            <Toggle
              label="표기가 화살표를 따라 이동"
              checked={!!e.pairLabels}
              onChange={(v) => set([...p, 'pairLabels'], v)}
            />
            {e.pairLabels && (
              <>
                {num([...p, 'labelGap'], '화살표와 글자 간격', (e.label?.fontSize ?? fs) * 0.7, 0, 200)}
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
                  두 표기 위치 초기화
                </button>
              </>
            )}
            <Toggle
              label="점선 테두리"
              checked={!!e.frame}
              onChange={(v) => (v ? set([...p, 'frame'], { margin: 3, padding: 6 }) : clear([...p, 'frame']))}
            />
            {e.frame && (
              <>
                {num([...p, 'frame', 'margin'], '양 끝 여백', 3, 0, 60)}
                {num([...p, 'frame', 'padding'], '위아래 여백', 6, 0.1, 60)}
                {num([...p, 'frame', 'strokeWidth'], '테두리 굵기', 0.92, 0.05, 8, 0.05)}
              </>
            )}
          </>
        ) : (
          choose([...p, 'arrow'], '화살촉', arrows)
        )}
        <div className="science-row">
          <button onClick={reverse}>
            <ArrowLeftRight />
            방향 반전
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
            가지 추가
          </button>
          {remove('연결선')}
        </div>
        <p className="science-help">
          끝점을 다른 도형으로 끌어 다시 연결합니다. 원래 연결을 유지하려면 Esc를 누르세요.
        </p>
        {caption('label')}
        {caption('caption')}
        {end('from')}
        {end('to')}
        {num([...p, 'strokeWidth'], '선 굵기', sw, 0.05, 14, 0.05)}
        {dash(p, e.dash)}
        {(route === 'pair' || e.arrow !== 'none') && (
          <>
            {num([...p, 'headSize'], '화살촉 길이', headSize, 0.1, 88)}
            {e.route !== 'pair' &&
              choose([...p, 'headShape'], '화살촉 모양', { notched: '홈이 있는 촉', triangle: '삼각형' })}
            {num([...p, 'headWidth'], '화살촉 너비', q.headSize * 0.68, 0.1, 88)}
            {route !== 'pair' && e.arrow !== 'start' && num([...p, 'headAt'], '방향 표시 위치', 1, 0, 1, 0.01)}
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
          원 위의 도형을 끌어 위치를 바꾸세요. 화살표를 바깥쪽으로 끌면 전체 경로가 함께 커집니다.
        </p>
        {num(['ring', 'radius'], '경로 반지름', q.radius, 1, 750)}
        {num(['ring', 'rotation'], '단계 회전', 0, -360, 360)}
        {num(['ring', 'x'], '순환 중심 X')}
        {num(['ring', 'y'], '순환 중심 Y')}
        <div className="science-row">
          <button onClick={() => selectPart('diagram', releaseRing(m))}>원형 배치 해제</button>
        </div>
      </>
    )
  }
  return (
    <Section name="순서도와 분기">
      <Pick label="편집 대상" value={key} options={options} change={(v) => selectPart(v)} />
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
            도형을 옮기면 화살표가 따라옵니다. 도형을 선택하고 +에서 다른 도형까지 끌어 연결하세요.
          </p>
          {add}
          <div className="science-row">
            <button
              disabled={!m.ring && m.nodes.filter((n) => !n.parent).length < 2}
              onClick={() => selectPart('ring', m.ring ? undefined : arrangeFlowRing(m))}
            >
              {m.ring ? '순환 경로 편집' : '원형 배치'}
            </button>
          </div>
          {m.nodes.length > 1 && (
            <Pick
              label="연결선 추가"
              value=""
              options={[['', '출발 도형 선택…'], ...names]}
              change={(v) => v && selectPart('nodes:' + v)}
            />
          )}
          {num(['fontSize'], '기본 글자 크기', fs, 0.1, 100)}
          {num(['strokeWidth'], '기본 선 굵기', sw, 0.05, 16, 0.05)}
          {num(['headSize'], '화살촉 길이', headSize, 0.1, 80)}
          {num(['x'], '기준 X')}
          {num(['y'], '기준 Y')}
        </>
      )}
    </Section>
  )
}
