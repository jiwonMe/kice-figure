import { localizedSheet } from '../physics/localized-sheet'
import { t as tr } from '../../src/i18n/index'
import { Plus, Trash2, Copy } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { CellPoint, CrystalCellMark, CrystalSection, CellFamily, CrystalSite } from '../../src/chemistry/crystal-types'
import { cellAxes, cellPoints, crystalLayout, siteVector } from '../../src/chemistry/crystal-geometry'
import {
  cellSheet,
  crystalPart,
  crystalSites,
  setCrystalPoint,
  setCrystalVector,
  removeCrystalPart,
  type CellKind,
} from '../../src/chemistry/crystal-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import type { Path } from '../model'

const families: Record<CellFamily, string> = {
  corners: tr('꼭짓점'),
  edges: tr('모서리 중심'),
  faces: tr('면 중심'),
  body: tr('체심'),
  fcc: tr('꼭짓점과 면 중심'),
  bcc: tr('꼭짓점과 체심'),
  octahedral: tr('모서리 중심과 체심'),
}
const tones = {
  silver: tr('은색'),
  dark: tr('짙은 회색'),
  charcoal: tr('먹색'),
  light: tr('밝은 회색'),
  black: tr('검정'),
  white: tr('흰색'),
  gray: tr('회색'),
}
const presets: [CellKind, string][] = [
  ['simple', tr('단순 입방')],
  ['body', tr('체심 입방')],
  ['face', tr('면심 입방')],
  ['ionic', tr('염화 나트륨형')],
  ['linear', tr('직선형 세 원자 분자')],
  ['pair', tr('두 원자 분자')],
  ['empty', tr('입자 비우기')],
]
const cuts: { [name: string]: CellPoint[] } = {
  대각선: [
    [0, 0, 0],
    [1, 1, 1],
  ],
  '사각 단면': [
    [0, 0, 0],
    [1, 0, 1],
    [1, 1, 1],
    [0, 1, 0],
  ],
  '삼각 단면': [
    [0, 0, 0],
    [1, 1, 0],
    [0, 1, 1],
  ],
  앞면: [
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
    [0, 1, 0],
  ],
}
const groupName = (s: CrystalSite, i: number) =>
  i + 1 + ' · ' + (Array.isArray(s.at) ? tr('직접 배치') : families[s.at])
export function CrystalControls(props: ScienceProps<CrystalCellMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props,
    fields = controls(props)
  const { set, choose, num, text, clear, toggle } = fields
  const { fs, sw, dimensions } = crystalLayout(m)
  const key = focusPart && crystalPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = crystalPart(m, key)!
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  cellAxes.forEach((k, n) => options.push(['axis:' + n, tr('{0}축 투영', k)]))
  const groups: [string, string][] = []
  m.sites?.forEach((s, n) => {
    groups.push(['sites:' + n + ':0', groupName(s, n)])
    cellPoints(s).forEach((a, k) =>
      options.push(['sites:' + n + ':' + k, tr('입자 {0}-{1} · {2}', (n + 1), (k + 1), a.join(', '))]),
    )
  })
  m.sections?.forEach((s, n) =>
    options.push(['sections:' + n, (s.points.length === 2 ? tr('선 ') : tr('단면 ')) + (n + 1)]),
  )
  m.dimensions?.forEach((d, n) =>
    options.push(['dimensions:' + n, tr('길이 표시 {0} {1}', (n + 1), (d.label?.text ?? ''))]),
  )
  m.labels?.forEach((d, n) => options.push(['labels:' + n, tr('글자 {0} · {1}', (n + 1), d.text)]))
  const complete = (next?: CrystalCellMark) => selectPart('diagram', next)
  const addGroup = (
    <Pick
      label={tr('입자 그룹 추가')}
      value=""
      options={[['', tr('위치 선택…')], ...(Object.entries(families) as [string, string][])]}
      change={(v) => {
        if (!v) return
        const sites = [...(m.sites ?? []), { at: v as CellFamily, radius: fs * 0.36 }]
        selectPart('sites:' + (sites.length - 1) + ':0', { ...m, sites })
      }}
    />
  )
  if (dataTab) {
    const n = kind === 'sites' ? i : 0
    return (
      <>
        {groups.length > 0 && (
          <>
            <Pick label={tr('입자 그룹')} value={'sites:' + n + ':0'} options={groups} change={(v) => selectPart(v)} />
            <Spreadsheet title={tr('분수 좌표와 분자 방향')} sheet={localizedSheet(cellSheet(m, base, n))} update={update} />
            <p className="science-help">
              {tr('각 축의 시작점은 0, 끝점은 1입니다. 앞면은 c = 0, 뒷면은 c = 1입니다. 분자 방향은 중심에서 한쪽 원자까지의 화면 거리입니다.')}
            </p>
          </>
        )}
        {addGroup}
      </>
    )
  }
  const remove = (label: string) => (
    <div className="science-row">
      <button onClick={() => complete()}>{tr('전체 배치')}</button>
      <button className="remove" onClick={() => complete(removeCrystalPart(m, key))}>
        <Trash2 />
        {tr('{0} 삭제', label)}
      </button>
    </div>
  )
  const coeff = (title: string, t: CellPoint, change: (p: CellPoint) => void) => (
    <details className="science-detail">
      <summary>
        {title} · {t.join(', ')}
      </summary>
      {cellAxes.map((k, l) => (
        <Numeric
          key={k}
          name={title + ' ' + k}
          value={t[l]}
          bounds={[-1, 2, 0.01]}
          change={(v) => {
            const coordinate: CellPoint = [...t]
            coordinate[l] = v
            change(coordinate)
          }}
        />
      ))}
    </details>
  )
  const at = (title: string, path: Path, t: CellPoint) => coeff(title, t, (q) => set(path, q, true))
  function axis(n: number) {
    const k = cellAxes[n]
    return (
      <div key={k}>
        {num([k, 'x'], tr('{0}축 가로 이동', k), 0, -600, 600)}
        {num([k, 'y'], tr('{0}축 세로 이동', k), 0, -600, 600)}
      </div>
    )
  }
  function layout() {
    return (
      <>
        <p className="science-help">
          {tr('파란 화살촉을 끌어 단위 세포를 기울이세요. Shift를 누르면 방향이 고정됩니다. 입자를 클릭하면 반지름과 분자 방향을 편집할 수 있습니다.')}
        </p>
        <Pick
          label={tr('입자 배치 교체')}
          value=""
          options={[['', tr('구조 선택…')], ...presets]}
          change={(v) => {
            if (v) complete({ ...m, sites: crystalSites(v as CellKind, fs * 0.42), grid: v === 'ionic' })
          }}
        />
        {addGroup}
        <Pick
          label={tr('단면 추가')}
          value=""
          options={[['', tr('모양 선택…')], ...Object.keys(cuts).map((v): [string, string] => [v, tr(v)])]}
          change={(v) => {
            if (!v) return
            const points = cuts[v],
              cut: CrystalSection =
                points.length === 2 ? { points, strokeWidth: sw * 2 } : { points, fill: '#cccccc' }
            const sections = [...(m.sections ?? []), cut]
            selectPart('sections:' + (sections.length - 1), { ...m, sections })
          }}
        />
        <div className="science-row">
          <button
            onClick={() => {
              const n = m.dimensions?.length ?? 0
              selectPart('dimensions:' + n, {
                ...m,
                dimensions: [
                  ...(m.dimensions ?? []),
                  { from: [0, 1, 0], to: [1, 1, 0], offset: fs, label: { text: '*a*' } },
                ],
              })
            }}
          >
            <Plus />
            {tr('길이 표시')}
          </button>
          <button
            onClick={() => {
              const n = m.labels?.length ?? 0
              selectPart('labels:' + n, {
                ...m,
                labels: [...(m.labels ?? []), { at: [1, 0.5, 0], text: 'A', dx: fs * 2, leader: true }],
              })
            }}
          >
            <Plus />
            {tr('글자')}
          </button>
        </div>
        {choose(['frame'], tr('테두리'), { cell: tr('단위 세포'), face: tr('앞면만'), none: tr('없음') })}
        {m.frame !== 'none' && toggle(['grid'], tr('가운데 격자'))}
        {m.frame !== 'none' &&
          m.frame !== 'face' &&
          choose(['hidden'], tr('숨은 모서리'), { dashed: tr('점선'), solid: tr('실선'), omit: tr('숨김') })}
        {num(['strokeWidth'], tr('선 굵기'), sw, 0.05, 15, 0.05)}
        {num(['hiddenWidth'], tr('점선 굵기'), sw * 0.73, 0.05, 15, 0.05)}
        {num(['fontSize'], tr('글자 크기'), fs, 0.1, 130)}
        <details className="science-detail">
          <summary>{tr('세 축과 원점')}</summary>
          {cellAxes.map((_, n) => axis(n))}
          {num(['x'], tr('원점 X'))}
          {num(['y'], tr('원점 Y'))}
        </details>
      </>
    )
  }
  function site() {
    const s = m.sites![i],
      pts = cellPoints(s),
      p = ['sites', i],
      v = siteVector(s, j)
    const edit = (next: CrystalSite, merge = false) => set(p, next, merge)
    const group = (n: number, entries: CrystalSite[]) => selectPart('sites:' + n + ':0', { ...m, sites: entries })
    return (
      <>
        <p className="science-help">
          {tr('{0} 그룹의 입자 {1}개가 크기와 색을 공유합니다. 위치와 방향은 하나씩 편집할 수 있습니다.', groupName(s, i), pts.length)}
        </p>
        <Pick
          label={tr('그룹 배치')}
          value={Array.isArray(s.at) ? '' : s.at}
          options={[['', tr('직접 배치')], ...(Object.entries(families) as [string, string][])]}
          change={(k) => {
            const sites = m.sites!.slice()
            const next = { ...s, at: k ? (k as CellFamily) : pts }
            if (k) delete next.vectors
            sites[i] = next
            group(i, sites)
          }}
        />
        {fields.optional(
          [...p, 'molecule'],
          tr('입자 모양'),
          { pair: tr('두 원자 분자'), linear: tr('직선형 세 원자 분자') },
          tr('원자'),
        )}
        {num([...p, 'radius'], tr('반지름'), s.radius, 0.1, 100)}
        {choose([...p, 'tone'], tr('명암'), tones)}
        {num([...p, 'strokeWidth'], tr('윤곽선'), s.tone === 'black' ? 0 : 0.9, 0, 12, 0.05)}
        {s.molecule === 'linear' && (
          <>
            {toggle([...p, 'planar'], tr('중심 원자가 맨 앞'))}
            {num([...p, 'outerRadius'], tr('바깥 원자 반지름'), s.radius * 0.86, 0.1, 100)}
            {choose([...p, 'outerTone'], tr('바깥 원자 명암'), tones, 'light')}
          </>
        )}
        {coeff(tr('분수 좌표'), pts[j], (q) => edit(setCrystalPoint(s, j, q), true))}
        {s.molecule && (
          <>
            {(['x', 'y'] as const).map((k) => (
              <Numeric
                key={k}
                name={tr('분자 방향 {0}', k.toUpperCase())}
                value={v[k]}
                bounds={[-100, 100, 0.1]}
                change={(value) => edit(setCrystalVector(s, j, { ...v, [k]: value }), true)}
              />
            ))}
            <div className="science-row">
              <button onClick={() => edit({ ...s, vector: v, vectors: [] })}>{tr('그룹 방향 통일')}</button>
            </div>
          </>
        )}
        <div className="science-row">
          <button
            onClick={() => {
              const next = structuredClone(m),
                q = next.sites![i],
                point: CellPoint = [...pts[j]]
              point[0] += 0.25
              q.at = [...pts, point]
              if (q.molecule) next.sites![i] = setCrystalVector(q, pts.length, v)
              selectPart('sites:' + i + ':' + pts.length, next)
            }}
          >
            <Copy />
            {tr('입자 복제')}
          </button>
          <button onClick={() => complete({ ...m, sites: m.sites!.filter((_, k) => k !== i) })} className="remove">
            <Trash2 />
            {tr('그룹 삭제')}
          </button>
        </div>
        {remove(tr('입자'))}
      </>
    )
  }
  function section() {
    const q = m.sections![i],
      p = ['sections', i]
    const n = q.points.length
    return (
      <>
        <p className="science-help">
          {tr('전체를 끌어 옮기거나 원형 손잡이로 꼭짓점을 움직이세요. Shift를 누르면 반 격자 간격에 맞춰집니다.')}
        </p>
        {n > 2 && text([...p, 'fill'], tr('채우기'), 'none')}
        {num([...p, 'strokeWidth'], tr('선 굵기'), sw, 0, 15, 0.05)}
        <Toggle
          label={tr('점선')}
          checked={!!q.dash}
          onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
        />
        {n === 4 && (
          <Toggle
            label={tr('원자 단면')}
            checked={!!q.disks}
            onChange={(v) =>
              v ? set([...p, 'disks'], { at: 'cornersAndCenter', radius: 0.35 }) : clear([...p, 'disks'])
            }
          />
        )}
        {q.disks && (
          <>
            {choose([...p, 'disks', 'at'], tr('단면 위치'), {
              corners: tr('꼭짓점'),
              cornersAndCenter: tr('꼭짓점과 중심'),
              midpoints: tr('변의 중점'),
              cornersAndMidpoints: tr('꼭짓점과 변의 중점'),
              cornersAndHorizontal: tr('꼭짓점과 위아래 중점'),
            })}
            {num([...p, 'disks', 'radius'], tr('반지름 비율'), 0.35, 0.01, 0.5, 0.005)}
            {q.disks.at === 'cornersAndCenter' &&
              num([...p, 'disks', 'centerRadius'], tr('중심 반지름 비율'), q.disks.radius, 0.01, 0.5, 0.005)}
            {text([...p, 'disks', 'fill'], tr('단면 색'), '#b1b1b1')}
          </>
        )}
        {q.points.map((pt, j) => (
          <div key={j}>{at(tr('꼭짓점 {0}', (j + 1)), [...p, 'points', j], pt)}</div>
        ))}
        {remove(n === 2 ? tr('선') : tr('단면'))}
      </>
    )
  }
  function measure() {
    const d = m.dimensions![i],
      p = ['dimensions', i],
      { label } = dimensions[i]
    return (
      <>
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          value={d.label}
          label={tr('길이')}
          fs={fs}
          dx={label.x}
          dy={label.y}
        />
        {num([...p, 'offset'], tr('평행 거리'), 0, -250, 250)}
        {num([...p, 'gap'], tr('보조선 여백'), 0, 0, 100)}
        {num([...p, 'extension'], tr('보조선 연장'), 7, 0, 100)}
        {num([...p, 'headSize'], tr('화살촉 길이'), fs * 0.42, 0.1, 70)}
        {num([...p, 'strokeWidth'], tr('선 굵기'), 0.94, 0.05, 20)}
        {at(tr('시작점'), [...p, 'from'], d.from)}
        {at(tr('끝점'), [...p, 'to'], d.to)}
        {remove(tr('길이 표시'))}
      </>
    )
  }
  function tag() {
    const d = m.labels![i],
      p = ['labels', i]
    return (
      <>
        {fields.optional(
          [...p, 'font'],
          tr('서체'),
          { 'kice:gothic': tr('고딕'), 'kice:serif': tr('명조'), 'kice:math': tr('수식') },
          tr('자동'),
        )}
        {text([...p, 'text'], tr('글자'))}
        {toggle([...p, 'leader'], tr('지시선'))}
        {num([...p, 'dx'], tr('가로 이동'))}
        {num([...p, 'dy'], tr('세로 이동'))}
        {num([...p, 'fontSize'], tr('글자 크기'), fs, 0.1, 130)}
        {at(tr('기준점'), [...p, 'at'], d.at)}
        {remove(tr('글자'))}
      </>
    )
  }
  return (
    <Section name={tr('결정 단위 세포')}>
      <Pick label={tr('편집 대상')} value={key} options={options} change={(v) => selectPart(v)} />
      {kind === 'axis' ? (
        <>
          {axis(i)}
          <div className="science-row">
            <button onClick={() => complete()}>{tr('전체 배치')}</button>
          </div>
        </>
      ) : kind === 'sites' ? (
        site()
      ) : kind === 'sections' ? (
        section()
      ) : kind === 'dimensions' ? (
        measure()
      ) : kind === 'labels' ? (
        tag()
      ) : (
        layout()
      )}
    </Section>
  )
}
