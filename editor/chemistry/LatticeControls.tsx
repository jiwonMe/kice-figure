import { localizedSheet } from '../physics/localized-sheet'
import { t as tr } from '../../src/i18n/index'
import { Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import { latticeLayout, latticeVisible } from '../../src/chemistry/lattice-geometry'
import { makeLattice, type LatticePreset } from '../../src/chemistry/lattice-presets'
import type { LatticeNetworkMark } from '../../src/chemistry/lattice-types'
import {
  addAtom,
  canLink,
  latticePart,
  latticeSheet,
  linkAtoms,
  newLayers,
  removeLatticePart,
} from '../../src/chemistry/lattice-edit'
import { nextId } from '../../src/science-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'

const tones = {
  silver: tr('은색'),
  dark: tr('짙은 회색'),
  light: tr('밝은 회색'),
  charcoal: tr('먹색'),
  black: tr('검정'),
  white: tr('흰색'),
  gray: tr('회색'),
}
export function LatticeControls(props: ScienceProps<LatticeNetworkMark>) {
  const { mark: m, base, dataTab, update, focusPart, selectPart } = props,
    fields = controls(props)
  const { num, choose, set, clear, toggle } = fields
  const { layers, k, fs, sw } = latticeLayout(m)
  const key = focusPart && latticePart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = latticePart(m, key)!
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  if (m.layers) options.push(['layers', tr('층과 간격')])
  for (const layer of layers) {
    const prefix = m.layers ? tr('{0}층 · ', layer.index + 1) : ''
    for (const s of layer.sites) options.push(['nodes:' + s.i + ':' + layer.index, prefix + s.node.id])
    for (const b of layer.bonds)
      options.push(['bonds:' + b.i + ':' + layer.index, prefix + b.e.from + ' – ' + b.e.to])
  }
  const apply = ({ key, next }: { key: string; next: LatticeNetworkMark }) => selectPart(key, next)
  const complete = (next?: LatticeNetworkMark) => selectPart('diagram', next)
  const addSite = (
    <button onClick={() => apply(addAtom(m))}>
      <Plus />
      {tr('입자 추가')}
    </button>
  )
  if (dataTab)
    return (
      <>
        <Spreadsheet title={tr('입자와 결합 위치')} sheet={localizedSheet(latticeSheet(m, base))} update={update} />
        <p className="science-help">
          {tr('좌표는 첫 층을 기준으로 합니다. 종류는 {0} 중에서 고르세요.', m.styles.map((s) => s.id).join(', '))}
        </p>
        <div className="science-row">{addSite}</div>
      </>
    )
  const remove = (label: string, disabled = false) => (
    <div className="science-row">
      <button onClick={() => complete()}>{tr('전체 배치')}</button>
      <button disabled={disabled} className="remove" onClick={() => complete(removeLatticePart(m, key))}>
        <Trash2 />
        {tr('{0} 삭제', label)}
      </button>
    </div>
  )
  function layout() {
    return (
      <>
        <p className="science-help">
          {tr('입자를 옮기면 연결선이 따라옵니다. 입자를 선택하고 +를 다른 입자까지 끌어 결합하세요.')}
        </p>
        <Pick
          label={tr('결합망 교체')}
          options={[
            ['', tr('모형 선택…')],
            ['diamond', tr('다이아몬드')],
            ['graphite', tr('흑연')],
            ['tetrahedron', tr('사면체 옆모습')],
          ]}
          value=""
          change={(v) => {
            if (!v) return
            const next = makeLattice(m.x, m.y, k, v as LatticePreset)
            if (m.name) next.name = m.name
            if (m.annotations) next.annotations = m.annotations
            if (m.rotation) next.rotation = m.rotation
            complete(next)
          }}
        />
        <div className="science-row">
          {addSite}
          <button onClick={() => selectPart('layers', m.layers ? undefined : { ...m, layers: newLayers(m) })}>
            {m.layers ? tr('층간 거리 편집') : tr('층 반복')}
          </button>
        </div>
        <OffsetFields fields={fields} label={tr('제목')} p={['caption']} value={m.caption} fs={fs} dy={fs * 0.86} />
        {num(['scale'], tr('배율'), 1, 0.01, 6, 0.01)}
        {num(['rotation'], tr('회전'), 0, -360, 360)}
        {num(['strokeWidth'], tr('기본 결합선 굵기'), sw, 0.05, 24)}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 140)}
        {num(['x'], tr('기준 X'))}
        {num(['y'], tr('기준 Y'))}
      </>
    )
  }
  function layer() {
    const l = m.layers!
    const first = m.nodes.some((n) => latticeVisible(n, 0))
    return (
      <>
        <p className="science-help">
          {tr('겹친 판 손잡이를 끌어 층 사이 거리를 정하고, 반대편 화살표로 짝수 층만 어긋나게 배치하세요.')}
        </p>
        {num(['layers', 'count'], tr('층 수'), 2, first ? 1 : 2, 32, 1)}
        {num(['layers', 'x'], tr('층간 가로 간격'), 0, -400, 400)}
        {num(['layers', 'y'], tr('층간 세로 간격'), 0, -400, 400)}
        {l.count > 1 && (
          <>
            {(['x', 'y'] as const).map((k) => (
              <div key={k}>
                {num(['layers', 'stagger', k], tr('짝수 층 {0} 이동', (k === 'x' ? tr('가로') : tr('세로'))))}
              </div>
            ))}
            {toggle(['layers', 'guides'], tr('정렬된 입자 사이 점선'))}
            {l.guides && (
              <>
                {num(['layers', 'tolerance'], tr('정렬 허용 거리'), 2, 0, 100)}
                {num(['layers', 'strokeWidth'], tr('점선 굵기'), sw * 0.55, 0.05, 16)}
              </>
            )}
          </>
        )}
        <div className="science-row">
          <button onClick={() => complete()}>{tr('전체 배치')}</button>
          <button disabled={!first} onClick={() => complete(removeLatticePart(m, 'layers'))}>
            {tr('층 반복 해제')}
          </button>
        </div>
      </>
    )
  }
  function site() {
    const node = m.nodes[i],
      p = ['nodes', i],
      s = m.styles.find((t) => t.id === node.style) ?? m.styles[0],
      path = ['styles', m.styles.indexOf(s)]
    const connected =
      m.bonds?.flatMap((e) => (e.from === node.id ? [e.to] : e.to === node.id ? [e.from] : [])) ?? []
    const parities: [string, string][] = [
      ['', tr('모든 층')],
      ['odd', tr('홀수 층')],
      ['even', tr('짝수 층')],
    ]
    const possible = parities.filter(
      ([parity]) => !parity || !m.nodes.some((n) => connected.includes(n.id) && n.parity && n.parity !== parity),
    )
    const options: [string, string][] = []
    m.nodes.forEach((n, h) => {
      if (latticeVisible(n, j) && canLink(m, i, h)) options.push([String(h), n.id])
    })
    return (
      <>
        <div className="science-row">
          <button onClick={() => apply(addAtom(m, i, j))}>
            <Plus />
            {tr('입자 이어 붙이기')}
          </button>
          <button
            onClick={() => {
              const next = structuredClone(m)
              const id = nextId(m.styles, 'S')
              next.styles.push({ ...s, id })
              next.nodes[i].style = id
              fields.change(next)
            }}
          >
            {tr('모양 분리')}
          </button>
        </div>
        {options.length > 0 && (
          <Pick
            label={tr('결합할 입자')}
            options={[['', tr('입자 선택…')], ...options]}
            value=""
            change={(v) => {
              if (!v) return
              const q = linkAtoms(m, i, +v)
              if (q) selectPart(q.key + ':' + j, q.next)
            }}
          />
        )}
        <Pick
          label={tr('입자 종류')}
          value={s.id}
          options={m.styles.map((q) => [q.id, q.id])}
          change={(v) => set([...p, 'style'], v)}
        />
        <p className="science-help">
          {tr('반지름과 명암은 {0} 종류의 모든 입자에 적용됩니다. 하나만 바꾸려면 모양을 분리하세요.', s.id)}
        </p>
        {num([...path, 'radius'], tr('반지름'), s.radius, 0.1, 95)}
        {choose([...path, 'tone'], tr('명암'), tones)}
        {num([...path, 'strokeWidth'], tr('윤곽선'), s.tone === 'black' ? 0 : 0.9, 0, 18, 0.05)}
        {num([...path, 'dot'], tr('중심점 반지름'), 0, 0, s.radius)}
        {num([...p, 'x'], tr('입자 X'))}
        {num([...p, 'y'], tr('입자 Y'))}
        <OffsetFields
          fields={fields}
          label={tr('표기')}
          value={node.label}
          p={[...p, 'label']}
          fs={fs}
          dy={-s.radius * k - fs * 0.75}
          leader
          circle
        />
        {m.layers && m.layers.count > 1 && (
          <Pick
            label={tr('표시할 층')}
            options={possible}
            value={node.parity ?? ''}
            change={(v) => {
              const next = structuredClone(m)
              if (v) next.nodes[i].parity = v as 'odd' | 'even'
              else delete next.nodes[i].parity
              selectPart('nodes:' + i + ':' + (v === 'even' ? 1 : 0), next)
            }}
          />
        )}
        {remove(tr('입자'), removeLatticePart(m, key) === m)}
      </>
    )
  }
  function bond() {
    const e = m.bonds![i],
      p = ['bonds', i]
    return (
      <>
        <div className="science-row">
          {[e.from, e.to].map((id) => (
            <button
              key={id}
              onClick={() => selectPart('nodes:' + m.nodes.findIndex((t) => t.id === id) + ':' + j)}
            >
              {tr('{0} 선택', id)}
            </button>
          ))}
        </div>
        {toggle([...p, 'hollow'], tr('속이 빈 막대'))}
        {!e.hollow && (
          <Toggle
            label={tr('점선')}
            checked={!!e.dash}
            onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
          />
        )}
        {num([...p, 'strokeWidth'], tr('결합선 굵기'), sw, 0.05, 24)}
        {remove(tr('결합'))}
      </>
    )
  }
  return (
    <Section name={tr('입자 결합망')}>
      <Pick label={tr('편집 대상')} value={key} options={options} change={(v) => selectPart(v)} />
      {kind === 'nodes' ? site() : kind === 'bonds' ? bond() : kind === 'layers' ? layer() : layout()}
    </Section>
  )
}
