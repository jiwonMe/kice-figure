import { ArrowDown, ArrowUp, ArrowLeftRight, Box, CopyPlus, Plus, RefreshCw, Scissors, Trash2 } from 'lucide-react'
import {
  structures,
  type SedimentBlockMark as Block,
  type SedimentKind,
} from '../../src/earth/sediment-block-types'
import { blockGeometry, structureTitles, foresets } from '../../src/earth/sediment-block-geometry'
import {
  sedimentSheet,
  setProjection,
  sedimentBlockPart,
  removeSedimentBlockPart,
  insertBed,
  changeStructure,
  formatBeds,
  swapBed,
} from '../../src/earth/sediment-block-edit'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { PatternFields } from '../drawing/PatternFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import './sediment.css'

const icons: Record<SedimentKind, string> = {
  cross: 'M-6,1Q-3,14 14,17M2,1Q5,14 22,17M10,1Q13,14 30,17M18,1Q21,14 38,17M26,1Q29,14 46,17',
  ripples: 'M0,2q6,12 12,0q6,12 12,0q6,12 12,0M0,10q6,12 12,0q6,12 12,0q6,12 12,0',
  graded:
    'M4,3h.5M12,3h.5M20,3h.5M28,3h.5M3,8a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M14,8a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M25,8a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M1,15q3,-6 7,0q-3,5 -7,0M11,15q3,-6 7,0q-3,5 -7,0M21,15q3,-6 7,0q-3,5 -7,0M31,15q3,-6 7,0q-3,5 -7,0',
  cracks: 'M0,3H3L6,15L9,3H16L18,12L21,3H26L29,15L32,3H36',
  lamination: 'M0,3H36M0,7H36M0,11H36M0,15H36',
  plain: 'M2,2H34V16H2Z',
}
function BedPreview({ kind }: { kind: SedimentKind }) {
  return (
    <svg viewBox="0 0 36 18" width={36} height={18} fill="none" aria-hidden="true">
      <path d={icons[kind]} stroke="currentColor" strokeLinecap="round" strokeWidth={1.18} />
    </svg>
  )
}

export function SedimentBlockControls(props: ScienceProps<Block>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const fields = controls(props)
  const { num, text, toggle, set, change, clear } = fields
  const g = blockGeometry(m)
  const { fs, sw, depth, rise, span, layers } = g
  const active = sedimentBlockPart(m, focusPart ?? '')
  const i =
    active && (active.kind === 'seam' || active.kind === 'bed' || active.kind === 'pattern')
      ? active.i
      : m.beds.length - 1
  const { bed, style: s, h } = layers[i]
  const { kind } = bed
  const path = ['beds', i]
  const focus = 'bed:' + bed.id
  const hasRoom = m.beds.length < 32
  const insert = (where: 'below' | 'split' | 'copy') => {
    const { next, key } = insertBed(m, i, where)
    selectPart(key, next)
  }
  const place = (shape: SedimentKind) => {
    const beds = m.beds.slice()
    beds[i] = changeStructure(bed, shape)
    selectPart(focus, { ...m, beds })
  }
  const open = active && ['bed', 'seam', 'pattern'].includes(active.kind)
  const panel = (
    <Section name="퇴적 구조 블록">
      <div className="science-row">
        <button
          aria-pressed={!span}
          onClick={() => {
            if (span) change(setProjection(m, false))
          }}
        >
          평면 단면
        </button>
        <button
          aria-pressed={!!span}
          onClick={() => {
            if (!span) change(setProjection(m, true))
          }}
        >
          <Box />
          입체 블록
        </button>
        <button onClick={() => selectPart('block')} aria-pressed={!open}>
          전체
        </button>
      </div>
      <div className="bed-stack" role="group" aria-label="위에서 아래로 층 선택">
        {layers.map(({ bed: b, i: k }) => (
          <button
            key={b.id}
            aria-label={k + 1 + '층 · ' + structureTitles[b.kind]}
            aria-pressed={!!open && k === i}
            onClick={() => selectPart('bed:' + b.id)}
          >
            <BedPreview kind={b.kind} />
            <span>
              {k + 1}층 · {structureTitles[b.kind]}
            </span>
            <span>{b.label?.text || Number(b.height.toFixed(1))}</span>
          </button>
        ))}
      </div>
      <div className="science-row">
        <button disabled={!hasRoom} onClick={() => insert('below')}>
          <Plus />
          아래층 추가
        </button>
        <button disabled={!hasRoom} onClick={() => insert('split')}>
          <Scissors />
          둘로 나누기
        </button>
      </div>
    </Section>
  )
  if (dataTab)
    return (
      <Section name="층별 자료">
        <p className="science-help">
          위에서 아래 순서로 기호, 구조 이름, 두께, 무늬 간격을 붙여 넣으세요. 구조 이름은{' '}
          {Object.values(structureTitles).join(', ')} 중에서 고릅니다.
        </p>
        <Spreadsheet title="퇴적층 자료" sheet={sedimentSheet(m, base)} update={update} />
      </Section>
    )
  const size = (key: string, label: string, initial: number, min = 0.1, max = 2000, step = 0.1) =>
    num([...path, key], label, initial, min, max, step)
  const separate = kind === 'cross' && !bed.starts ? foresets(g, layers[i]).map((t) => t.x) : []
  const shape = (
    <Section name={i + 1 + '층 · ' + structureTitles[kind]}>
      <div className="bed-presets" role="group" aria-label="층의 퇴적 구조">
        {structures.map((name) => (
          <button key={name} aria-pressed={name === kind} onClick={() => place(name)}>
            <BedPreview kind={name} />
            {structureTitles[name]}
          </button>
        ))}
      </div>
      <div className="science-row">
        <button
          data-ui-hint=""
          aria-label="위로 한 층"
          disabled={i === 0}
          onClick={() => change(swapBed(m, i, -1))}
        >
          <ArrowUp />
        </button>
        <button
          data-ui-hint=""
          aria-label="아래로 한 층"
          disabled={i === layers.length - 1}
          onClick={() => change(swapBed(m, i, 1))}
        >
          <ArrowDown />
        </button>
        <button disabled={!hasRoom} onClick={() => insert('copy')}>
          <CopyPlus />층 복제
        </button>
        <button
          aria-label="이 층 삭제"
          className="remove"
          disabled={m.beds.length === 1}
          onClick={() => selectPart('block', removeSedimentBlockPart(m, focus))}
        >
          <Trash2 />
        </button>
      </div>
      {size('height', '층 두께', h, 0.5)}
      <OffsetFields
        fields={fields}
        p={[...path, 'label']}
        label="층 기호"
        value={bed.label}
        fs={fs}
        leader
        circle
      />
      {kind !== 'plain' &&
        kind !== 'lamination' &&
        (!bed.starts ? (
          <>
            {size('spacing', '무늬 간격', s.spacing, Math.max(0.2, (m.width + span) / 200))}
            {size('offset', '시작점', s.offset, -2000)}
            {kind === 'cross' && (
              <div className="science-row">
                <button
                  disabled={!separate.length || separate.length > 256}
                  data-ui-hint="" aria-description={
                    separate.length > 256
                      ? '무늬 간격을 넓혀 선을 256개 이하로 줄이세요'
                      : '윗면에서 선마다 시작 위치를 옮길 수 있습니다'
                  }
                  onClick={() => set([...path, 'starts'], separate)}
                >
                  시작점 개별 조절
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="science-help">
              시작점 {bed.starts.length}곳을 개별 지정했습니다.{' '}
              {kind === 'cross' ? '시작점을 끌어 한 선을 옮기거나 Shift와 함께 끌어 모두 옮깁니다.' : ''}
            </p>
            <div className="science-row">
              <button onClick={() => clear([...path, 'starts'])}>일정한 간격으로</button>
            </div>
          </>
        ))}
      {kind === 'cross' && (
        <>
          {size('run', '가로 이동', s.run, -2000)}
          {size('curvature', '휘어짐', s.curvature, 0, 1, 0.01)}
          <div className="science-row">
            <button onClick={() => change(formatBeds(m, [i], 'reverse'))}>
              <ArrowLeftRight />
              사층리 방향 뒤집기
            </button>
          </div>
          <p className="science-help">
            아래쪽 삼각형으로 기울기를 바꾸고 곡선 위 점을 위아래로 끌어 휘어짐을 조절하세요.
          </p>
        </>
      )}
      {kind === 'graded' && size('size', '아래 입자 크기', s.size)}
      {(kind === 'cracks' || kind === 'ripples') && (
        <>
          {size('level', kind === 'cracks' ? '갈라지는 높이' : '첫 마루 위치', s.level, 0, 1, 0.01)}
          {size('relief', kind === 'cracks' ? '갈라진 깊이' : '골 깊이', s.relief, 0, h)}
          {kind === 'cracks' && size('size', '갈라진 너비', s.size)}
        </>
      )}
      {kind !== 'plain' && kind !== 'cross' && (
        <>
          {kind === 'ripples' && depth > 0 && size('sideRate', '옆면의 물결 비율', 0.32, 0, 1, 0.01)}
          {kind === 'cracks' && (
            <div className="science-row">
              <button
                aria-pressed={!!s.rows}
                onClick={() => (s.rows ? clear([...path, 'rows']) : set([...path, 'rows'], 6))}
              >
                수평선 함께 그리기
              </button>
            </div>
          )}
          {s.rows > 0 && size('rows', kind === 'cracks' ? '수평선 수' : '줄 수', s.rows, 1, 48, 1)}
          {s.rows > 0 && kind !== 'graded' && size('rowGap', '줄 간격', s.rowGap)}
        </>
      )}
      {(kind === 'cracks' || kind === 'graded') && (
        <>
          {size('jitter', '불규칙한 정도', s.jitter, 0, 1, 0.01)}
          <div className="science-row">
            <button onClick={() => set([...path, 'seed'], s.seed + 1)}>
              <RefreshCw />
              다른 배열
            </button>
          </div>
          {text([...path, 'featureFill'], kind === 'cracks' ? '틈 색' : '입자 색', s.featureFill)}
        </>
      )}
      {kind !== 'plain' && size('strokeWidth', '무늬 선 굵기', s.sw, 0.05, 20, 0.05)}
      {text([...path, 'fill'], '앞면 채우기', s.fill)}
      {depth > 0 && text([...path, 'sideFill'], '옆면 채우기', s.sideFill)}
      {text([...path, 'stroke'], '구조선 색', m.stroke ?? '#191919')}
      <PatternFields
        fields={fields}
        path={[...path, 'pattern']}
        value={bed.pattern}
        radius={Math.hypot(m.width, h) / 2}
        onEdit={() => selectPart('pattern:' + bed.id)}
        editing={active?.kind === 'pattern'}
        onDone={() => selectPart(focus)}
      />
    </Section>
  )
  return (
    <>
      {panel}
      {open ? (
        shape
      ) : (
        <p className="science-help">
          층을 선택하면 해당 구조에 맞는 조절점이 나타납니다. 경계를 끌면 위아래 두께가 바뀝니다. Alt로 아래층을
          밀거나 Shift로 여러 경계를 선택하세요.
        </p>
      )}
      <Section name="블록 모양과 기호" open={!open} key={open ? 'closed' : 'open'}>
        {num(['width'], '앞면 너비', m.width, 1, 4000)}
        {span > 0 && (
          <>
            {num(['depth'], '뒤쪽 모서리 가로 이동', depth, 0, 2000)}
            {num(['rise'], '뒤쪽 모서리 높이', rise, 0, 2000)}
            {num(['taper'], '뒤쪽 너비 줄이기', 0, 0, 0.95, 0.01)}
            {text(['topFill'], '윗면 채우기', layers[0].style.fill)}
            {toggle(['surfacePattern'], '윗면에 구조 표시', true)}
          </>
        )}
        {num(['strokeWidth'], '테두리 굵기', sw, 0.05, 30, 0.05)}
        {text(['stroke'], '테두리 색', '#191919')}
        {num(['fontSize'], '글자 크기', fs, 1, 180, 0.5)}
        <OffsetFields fields={fields} p={['caption']} value={m.caption} label="블록 아래 기호" fs={fs} />
      </Section>
    </>
  )
}
