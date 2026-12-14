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
  corners: '꼭짓점',
  edges: '모서리 중심',
  faces: '면 중심',
  body: '체심',
  fcc: '꼭짓점과 면 중심',
  bcc: '꼭짓점과 체심',
  octahedral: '모서리 중심과 체심',
}
const tones = {
  silver: '은색',
  dark: '짙은 회색',
  charcoal: '먹색',
  light: '밝은 회색',
  black: '검정',
  white: '흰색',
  gray: '회색',
}
const presets: [CellKind, string][] = [
  ['simple', '단순 입방'],
  ['body', '체심 입방'],
  ['face', '면심 입방'],
  ['ionic', '염화 나트륨형'],
  ['linear', '직선형 세 원자 분자'],
  ['pair', '두 원자 분자'],
  ['empty', '입자 비우기'],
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
  i + 1 + ' · ' + (Array.isArray(s.at) ? '직접 배치' : families[s.at])
export function CrystalControls(props: ScienceProps<CrystalCellMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props,
    fields = controls(props)
  const { set, choose, num, text, clear, toggle } = fields
  const { fs, sw, dimensions } = crystalLayout(m)
  const key = focusPart && crystalPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = crystalPart(m, key)!
  const options: [string, string][] = [['diagram', '전체 배치']]
  cellAxes.forEach((k, n) => options.push(['axis:' + n, k + '축 투영']))
  const groups: [string, string][] = []
  m.sites?.forEach((s, n) => {
    groups.push(['sites:' + n + ':0', groupName(s, n)])
    cellPoints(s).forEach((a, k) =>
      options.push(['sites:' + n + ':' + k, '입자 ' + (n + 1) + '-' + (k + 1) + ' · ' + a.join(', ')]),
    )
  })
  m.sections?.forEach((s, n) =>
    options.push(['sections:' + n, (s.points.length === 2 ? '선 ' : '단면 ') + (n + 1)]),
  )
  m.dimensions?.forEach((d, n) =>
    options.push(['dimensions:' + n, '길이 표시 ' + (n + 1) + ' ' + (d.label?.text ?? '')]),
  )
  m.labels?.forEach((d, n) => options.push(['labels:' + n, '글자 ' + (n + 1) + ' · ' + d.text]))
  const complete = (next?: CrystalCellMark) => selectPart('diagram', next)
  const addGroup = (
    <Pick
      label="입자 그룹 추가"
      value=""
      options={[['', '위치 선택…'], ...(Object.entries(families) as [string, string][])]}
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
            <Pick label="입자 그룹" value={'sites:' + n + ':0'} options={groups} change={(v) => selectPart(v)} />
            <Spreadsheet title="분수 좌표와 분자 방향" sheet={cellSheet(m, base, n)} update={update} />
            <p className="science-help">
              각 축의 시작점은 0, 끝점은 1입니다. 앞면은 c = 0, 뒷면은 c = 1입니다. 분자 방향은 중심에서 한쪽
              원자까지의 화면 거리입니다.
            </p>
          </>
        )}
        {addGroup}
      </>
    )
  }
  const remove = (label: string) => (
    <div className="science-row">
      <button onClick={() => complete()}>전체 배치</button>
      <button className="remove" onClick={() => complete(removeCrystalPart(m, key))}>
        <Trash2 />
        {label} 삭제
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
        {num([k, 'x'], k + '축 가로 이동', 0, -600, 600)}
        {num([k, 'y'], k + '축 세로 이동', 0, -600, 600)}
      </div>
    )
  }
  function layout() {
    return (
      <>
        <p className="science-help">
          파란 화살촉을 끌어 단위 세포를 기울이세요. Shift를 누르면 방향이 고정됩니다. 입자를 클릭하면 반지름과
          분자 방향을 편집할 수 있습니다.
        </p>
        <Pick
          label="입자 배치 교체"
          value=""
          options={[['', '구조 선택…'], ...presets]}
          change={(v) => {
            if (v) complete({ ...m, sites: crystalSites(v as CellKind, fs * 0.42), grid: v === 'ionic' })
          }}
        />
        {addGroup}
        <Pick
          label="단면 추가"
          value=""
          options={[['', '모양 선택…'], ...Object.keys(cuts).map((v): [string, string] => [v, v])]}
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
            길이 표시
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
            글자
          </button>
        </div>
        {choose(['frame'], '테두리', { cell: '단위 세포', face: '앞면만', none: '없음' })}
        {m.frame !== 'none' && toggle(['grid'], '가운데 격자')}
        {m.frame !== 'none' &&
          m.frame !== 'face' &&
          choose(['hidden'], '숨은 모서리', { dashed: '점선', solid: '실선', omit: '숨김' })}
        {num(['strokeWidth'], '선 굵기', sw, 0.05, 15, 0.05)}
        {num(['hiddenWidth'], '점선 굵기', sw * 0.73, 0.05, 15, 0.05)}
        {num(['fontSize'], '글자 크기', fs, 0.1, 130)}
        <details className="science-detail">
          <summary>세 축과 원점</summary>
          {cellAxes.map((_, n) => axis(n))}
          {num(['x'], '원점 X')}
          {num(['y'], '원점 Y')}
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
          {groupName(s, i)} 그룹의 입자 {pts.length}개가 크기와 색을 공유합니다. 위치와 방향은 하나씩 편집할 수
          있습니다.
        </p>
        <Pick
          label="그룹 배치"
          value={Array.isArray(s.at) ? '' : s.at}
          options={[['', '직접 배치'], ...(Object.entries(families) as [string, string][])]}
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
          '입자 모양',
          { pair: '두 원자 분자', linear: '직선형 세 원자 분자' },
          '원자',
        )}
        {num([...p, 'radius'], '반지름', s.radius, 0.1, 100)}
        {choose([...p, 'tone'], '명암', tones)}
        {num([...p, 'strokeWidth'], '윤곽선', s.tone === 'black' ? 0 : 0.9, 0, 12, 0.05)}
        {s.molecule === 'linear' && (
          <>
            {toggle([...p, 'planar'], '중심 원자가 맨 앞')}
            {num([...p, 'outerRadius'], '바깥 원자 반지름', s.radius * 0.86, 0.1, 100)}
            {choose([...p, 'outerTone'], '바깥 원자 명암', tones, 'light')}
          </>
        )}
        {coeff('분수 좌표', pts[j], (q) => edit(setCrystalPoint(s, j, q), true))}
        {s.molecule && (
          <>
            {(['x', 'y'] as const).map((k) => (
              <Numeric
                key={k}
                name={'분자 방향 ' + k.toUpperCase()}
                value={v[k]}
                bounds={[-100, 100, 0.1]}
                change={(value) => edit(setCrystalVector(s, j, { ...v, [k]: value }), true)}
              />
            ))}
            <div className="science-row">
              <button onClick={() => edit({ ...s, vector: v, vectors: [] })}>그룹 방향 통일</button>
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
            입자 복제
          </button>
          <button onClick={() => complete({ ...m, sites: m.sites!.filter((_, k) => k !== i) })} className="remove">
            <Trash2 />
            그룹 삭제
          </button>
        </div>
        {remove('입자')}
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
          전체를 끌어 옮기거나 원형 손잡이로 꼭짓점을 움직이세요. Shift를 누르면 반 격자 간격에 맞춰집니다.
        </p>
        {n > 2 && text([...p, 'fill'], '채우기', 'none')}
        {num([...p, 'strokeWidth'], '선 굵기', sw, 0, 15, 0.05)}
        <Toggle
          label="점선"
          checked={!!q.dash}
          onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
        />
        {n === 4 && (
          <Toggle
            label="원자 단면"
            checked={!!q.disks}
            onChange={(v) =>
              v ? set([...p, 'disks'], { at: 'cornersAndCenter', radius: 0.35 }) : clear([...p, 'disks'])
            }
          />
        )}
        {q.disks && (
          <>
            {choose([...p, 'disks', 'at'], '단면 위치', {
              corners: '꼭짓점',
              cornersAndCenter: '꼭짓점과 중심',
              midpoints: '변의 중점',
              cornersAndMidpoints: '꼭짓점과 변의 중점',
              cornersAndHorizontal: '꼭짓점과 위아래 중점',
            })}
            {num([...p, 'disks', 'radius'], '반지름 비율', 0.35, 0.01, 0.5, 0.005)}
            {q.disks.at === 'cornersAndCenter' &&
              num([...p, 'disks', 'centerRadius'], '중심 반지름 비율', q.disks.radius, 0.01, 0.5, 0.005)}
            {text([...p, 'disks', 'fill'], '단면 색', '#b1b1b1')}
          </>
        )}
        {q.points.map((pt, j) => (
          <div key={j}>{at('꼭짓점 ' + (j + 1), [...p, 'points', j], pt)}</div>
        ))}
        {remove(n === 2 ? '선' : '단면')}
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
          label="길이"
          fs={fs}
          dx={label.x}
          dy={label.y}
        />
        {num([...p, 'offset'], '평행 거리', 0, -250, 250)}
        {num([...p, 'gap'], '보조선 여백', 0, 0, 100)}
        {num([...p, 'extension'], '보조선 연장', 7, 0, 100)}
        {num([...p, 'headSize'], '화살촉 길이', fs * 0.42, 0.1, 70)}
        {num([...p, 'strokeWidth'], '선 굵기', 0.94, 0.05, 20)}
        {at('시작점', [...p, 'from'], d.from)}
        {at('끝점', [...p, 'to'], d.to)}
        {remove('길이 표시')}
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
          '서체',
          { 'kice:gothic': '고딕', 'kice:serif': '명조', 'kice:math': '수식' },
          '자동',
        )}
        {text([...p, 'text'], '글자')}
        {toggle([...p, 'leader'], '지시선')}
        {num([...p, 'dx'], '가로 이동')}
        {num([...p, 'dy'], '세로 이동')}
        {num([...p, 'fontSize'], '글자 크기', fs, 0.1, 130)}
        {at('기준점', [...p, 'at'], d.at)}
        {remove('글자')}
      </>
    )
  }
  return (
    <Section name="결정 단위 세포">
      <Pick label="편집 대상" value={key} options={options} change={(v) => selectPart(v)} />
      {kind === 'axis' ? (
        <>
          {axis(i)}
          <div className="science-row">
            <button onClick={() => complete()}>전체 배치</button>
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
