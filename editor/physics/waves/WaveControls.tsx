import { localizedSheet } from '../localized-sheet'
import { t as tr } from '../../../src/i18n/index'
import { Plus, Trash2, Unlink, ArrowLeftRight } from 'lucide-react'
import { Toggle } from '../../properties/DialFields'
import { waveLayout, frontMeeting } from '../../../src/physics/waves/wave-geometry'
import {
  wavePart,
  removeWavePart,
  addWaveSource,
  addWavePoint,
  addWaveAngle,
  addWaveInterface,
  waveSheet,
  waveRange,
  waveAttachment,
  replaceWaveSources,
  moveWaveSource,
} from '../../../src/physics/waves/wave-edit'
import type { WaveSource, WaveIndex, WavefrontMark, WaveAnchor } from '../../../src/physics/waves/wave-types'
import { nextId } from '../../../src/science-edit'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { MeasurementFields } from '../../properties/MeasurementFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { Spreadsheet } from '../../charts/Spreadsheet'
import { round, type Path } from '../../model'
import { formatSize } from '../../canvas/GripPrimitives'

type Props = ScienceProps<WavefrontMark>
const colors = { '#e4e4e4': tr('밝은 회색'), '#cacaca': tr('회색'), '#b2b2b2': tr('진한 회색'), white: tr('흰색') }
const indexKey = (r: WaveIndex) => JSON.stringify([r.source, r.layer ?? 0, r.front])
function indexRef(key: string): WaveIndex {
  const [source, layer, front] = JSON.parse(key)
  return { source, front, ...(layer ? { layer } : {}) }
}
function crossingFields(props: Props, q: WaveAnchor, p: Path) {
  if (typeof q === 'string' || !('crossing' in q) || !q.crossing) return
  const { num, choose, set } = controls(props)
  const s = props.mark.sources.find((s) => s.id === q.source)!
  const path = [...p, 'crossing']
  return (
    <details className="science-detail">
      <summary>
        {tr('{0} · 파면 {1} · 경계 {2}', s.id, q.front + 1, q.crossing.edge + 1)}
      </summary>
      <Numeric
        name={tr('파면 번호')}
        value={q.front + 1}
        bounds={[1, Math.max(s.count, 2), 1]}
        change={(n) => set([...p, 'front'], Math.max(0, Math.min(s.count, n) - 1), true)}
      />
      {s.refraction!.boundaries.length > 1 && (
        <Numeric
          name={tr('경계 번호')}
          value={q.crossing.edge + 1}
          bounds={[1, s.refraction!.boundaries.length, 1]}
          change={(n) => set([...path, 'edge'], n - 1, true)}
        />
      )}
      {choose([...path, 'axis'], tr('기준 방향'), {
        incident: tr('입사파'),
        transmitted: tr('굴절파'),
        normal: tr('경계면 법선'),
      })}
      {num([...path, 'step'], tr('파면 간격 이동'), 0, -5, 5, 0.01)}
      {num([...path, 'along'], tr('진행 방향 이동'), 0, -500, 500)}
      {num([...path, 'across'], tr('파면 방향 이동'), 0, -500, 500)}
    </details>
  )
}
function WavePointFields({
  props,
  i,
  layout,
}: {
  props: Props
  i: number
  layout: ReturnType<typeof waveLayout>
}) {
  const fields = controls(props),
    { num, set } = fields
  const path = ['points', i],
    target = [...path, 'at']
  const { point, p } = layout.positions[i],
    { fs } = layout
  const at = point.at,
    ref = 'source' in at ? indexRef(indexKey(at)) : undefined,
    other = 'meet' in at ? at.meet : undefined
  const choices: [string, string][] = [],
    joints: [string, string][] = []
  const front = ref ? layout.front(ref) : undefined
  for (const { source, layers } of layout.sources)
    layers.forEach(({ fronts }, layer) => {
      for (const { f } of fronts) {
        const index = { source: source.id, layer, front: f.index }
        const key = indexKey(index)
        const pair: [string, string] = [
          key,
          source.id +
            (layers.length > 1 ? tr(' · 매질 {0}', (layer + 1)) : '') +
            ' · ' +
            (f.index + 1) +
            ' ' +
            (f.crest ? tr('마루') : tr('골')),
        ]
        choices.push(pair)
        if (front && frontMeeting(front, f)) joints.push(pair)
      }
    })
  const link = (first?: WaveIndex, second?: WaveIndex) =>
    set(target, first ? waveAttachment(layout, p, first, second) : p)
  return (
    <>
      <Pick
        label={tr('파면 연결')}
        options={[['', tr('직접 배치')], ...choices]}
        value={ref ? indexKey(ref) : ''}
        change={(v) => link(v ? indexRef(v) : undefined)}
      />
      {ref && (
        <>
          <Pick
            label={tr('교차 파면')}
            options={[['', tr('한 파면 위에서 이동')], ...joints]}
            value={other ? indexKey(other) : ''}
            change={(v) => link(ref, v ? indexRef(v) : undefined)}
          />
          {'crossing' in at && at.crossing
            ? crossingFields(props, at, target)
            : other
              ? (front?.kind === 'circular' || layout.front(other).kind === 'circular') && (
                  <div className="science-row">
                    <button onClick={() => set([...target, 'meet', 'side'], other.side === -1 ? 1 : -1)}>
                      <ArrowLeftRight />
                      {tr('반대 교점')}
                    </button>
                  </div>
                )
              : front?.kind === 'circular'
                ? num([...target, 'angle'], tr('위치 각도 °'), 0, -360, 360)
                : num([...target, 'along'], tr('파면 위 거리'), 0, -700, 700)}
          <div className="science-row">
            <button onClick={() => link()}>
              <Unlink />
              {tr('현재 위치에 고정')}
            </button>
          </div>
        </>
      )}
      {!ref && (
        <>
          {num([...target, 'x'], tr('위치 X'))}
          {num([...target, 'y'], tr('위치 Y'))}
        </>
      )}
      <p className="science-help">
        {tr('{0} 연결된 점은 Shift를 누르고 끌어 분리할 수 있습니다.', other
          ? tr('두 파면을 따라갑니다. 다른 교점으로 끌어 연결을 바꾸세요.')
          : tr('자유점을 Shift와 함께 끌어 가까운 파면이나 교점에 연결하세요.'))}
      </p>
      <OffsetFields
        fields={fields}
        p={[...path, 'label']}
        label={tr('관측점 표기')}
        value={point.label}
        fs={fs}
        dy={-fs * 0.72}
        leader
      />
      {num([...path, 'dot'], tr('점 반지름'), fs * 0.16, 0, 70)}
    </>
  )
}
export function WaveControls(props: Props) {
  const { mark: m, base, update, dataTab, selectPart, focusPart } = props
  const fields = controls(props),
    { set, num, choose, clear, toggle, optional } = fields
  const layout = waveLayout(m),
    { fs, positions, regions, sources, angles, guides } = layout
  const { width: w, height: h } = m
  const add = ({ key, next }: { key: string; next: WavefrontMark }) => selectPart(key, next)
  const addSources = (
    <div className="science-row">
      <button onClick={() => add(addWaveSource(m, 'circular'))}>
        <Plus />
        {tr('원형파')}
      </button>
      <button onClick={() => add(addWaveSource(m, 'plane'))}>
        <Plus />
        {tr('평면파')}
      </button>
      <button onClick={() => add(addWavePoint(m))}>
        <Plus />
        {tr('관측점')}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {!!sources.length && <Spreadsheet title={tr('파원')} sheet={localizedSheet(waveSheet(m, base))} update={update} />}
        {addSources}
        <p className="science-help">
          {tr('위상은 첫 파면까지의 거리를 파장으로 나눈 값입니다. 파면 수를 줄여 연결이 끊기는 점은 현재 위치에 남습니다.')}
        </p>
      </>
    )
  const key = wavePart(m, focusPart ?? '') ? focusPart! : 'field'
  const part = wavePart(m, key)!,
    { kind, i } = part
  const options: [string, string][] = [['field', tr('전체 파면')]]
  const ids: [string, string][] = []
  for (const { source: s } of sources) {
    options.push(['sources:' + s.id, (s.kind === 'plane' ? tr('평면파 ') : tr('원형파 ')) + s.id])
    ids.push([s.id, tr('파원 {0}', s.id)])
    s.refraction?.boundaries.forEach((_, j) =>
      options.push(['edge:' + j + ':' + s.id, tr('{0} 매질 경계 {1}', s.id, (j + 1))]),
    )
  }
  for (const { point } of positions) {
    options.push(['points:' + point.id, tr('관측점 {0}', point.id)])
    ids.push([point.id, tr('관측점 {0}', point.id)])
  }
  for (const { area } of regions) options.push(['media:' + area.id, tr('매질 {0}', area.id)])
  if (m.grid) options.push(['grid', tr('격자')])
  if (m.legend) options.push(['legend', tr('마루와 골 범례')])
  guides.forEach(({ guide }, j) =>
    options.push(['guides:' + j, tr('보조선 {0}{1}', (j + 1), (guide.label ? ' · ' + guide.label : ''))]),
  )
  angles.forEach(({ item }, j) =>
    options.push(['angles:' + j, tr('각도 {0}{1}', (j + 1), (item.label ? ' · ' + item.label : ''))]),
  )
  const name = options.find((row) => row[0] === key)![1]
  const addArea = () => {
    const id = nextId(m.media ?? [], 'M')
    selectPart('media:' + id, {
      ...m,
      media: [
        ...(m.media ?? []),
        {
          id,
          polygon: [
            { x: 0, y: 0 },
            { x: w / 2, y: 0 },
            { x: w / 2, y: h },
            { x: 0, y: h },
          ],
          fill: '#e4e4e4',
        },
      ],
    })
  }
  const addGuide = () =>
    selectPart('guides:' + guides.length, {
      ...m,
      guides: [
        ...(m.guides ?? []),
        {
          from: ids[0]?.[0] ?? { x: w * 0.25, y: h * 0.5 },
          to: ids[1]?.[0] ?? { x: w * 0.75, y: h * 0.5 },
          kind: 'dimension',
          baseline: h + fs * 0.74,
          label: '*d*',
        },
      ],
    })
  const addAngle = () =>
    selectPart('angles:' + angles.length, {
      ...m,
      angles: [
        ...(m.angles ?? []),
        {
          vertex: { x: w / 2, y: h / 2 },
          from: { x: w * 0.75, y: h / 2 },
          to: { x: w * 0.66, y: h * 0.12 },
          radius: fs * 1.2,
          label: '*θ*',
        },
      ],
    })
  const shade = (path: Path) => optional(path, tr('채움'), colors, tr('투명'))
  const remove = () => selectPart('', removeWavePart(m, key))
  function sourceFields(s: WaveSource) {
    const p = ['sources', i],
      plane = s.kind === 'plane'
    const scalar = (
      field: 'x' | 'y' | 'angle' | 'wavelength' | 'phase',
      label: string,
      fallback: number,
      lo: number,
      hi: number,
    ) => {
      const start = s[field] ?? fallback
      return (
        <Numeric
          key={field}
          name={label}
          value={start}
          bounds={[lo, hi, 0.01]}
          change={(v) =>
            set(
              p,
              moveWaveSource(m, i, (t) => ({ ...s, [field]: round(start + (v - start) * t) })),
              true,
            )
          }
        />
      )
    }
    const replace = (proposal: WaveSource) =>
      set(
        [],
        replaceWaveSources(
          m,
          m.sources.map((v, j) => (i === j ? proposal : v)),
        ),
        true,
      )
    return (
      <>
        {scalar('wavelength', tr('파장 λ'), s.wavelength, 0.1, Math.max(w, h) * 1.5)}
        <Numeric
          name={tr('파면 수')}
          value={s.count}
          bounds={[1, Math.max(48, s.count), 1]}
          change={(v) => replace({ ...s, count: Math.max(1, Math.round(v)) })}
        />
        {choose([...p, 'first'], tr('첫 파면'), { crest: tr('마루'), trough: tr('골') })}
        <Toggle
          label={tr('마루와 골 번갈아 표시')}
          checked={s.alternate !== false}
          onChange={(v) => replace({ ...s, alternate: v })}
        />
        {scalar('phase', tr('첫 파면 거리 ÷ λ'), plane ? 0 : 0.5, plane ? -5 : 0.01, 5)}
        {plane && (
          <>
            {scalar('angle', tr('진행 방향 °'), 0, -360, 360)}
            <div className="science-row">
              <button onClick={() => add(addWaveInterface(m, i))}>
                <Plus />
                {tr('매질 경계')}
              </button>
              {s.refraction?.boundaries.map((_, j) => (
                <button key={j} onClick={() => selectPart('edge:' + j + ':' + s.id)}>
                  {tr('경계 {0}', j + 1)}
                </button>
              ))}
            </div>
            <Toggle
              label={tr('파동 발생기')}
              checked={!!s.generator}
              onChange={(v) =>
                v
                  ? set([...p, 'generator'], { length: h * 0.9, distance: w * 0.075, thickness: w * 0.024 })
                  : clear([...p, 'generator'])
              }
            />
            {s.generator && (
              <details className="science-detail">
                <summary>{tr('파동 발생기 크기')}</summary>
                {num([...p, 'generator', 'length'], tr('발생기 길이'), h, 1, 900)}
                {num([...p, 'generator', 'distance'], tr('기준점과 간격'), 0, -300, 300)}
                {num([...p, 'generator', 'thickness'], tr('두께'), 8, 0.1, 100)}
                {toggle([...p, 'generator', 'mounts'], tr('고정 장치'))}
              </details>
            )}
            <Toggle
              label={tr('파면 길이 지정')}
              checked={!!s.span}
              onChange={(v) => (v ? set([...p, 'span'], h * 0.8) : clear([...p, 'span']))}
            />
            {s.span && num([...p, 'span'], tr('파면 길이'), h, 1, 1000)}
          </>
        )}
        {regions.length > 0 && (
          <Pick
            label={tr('표시 영역')}
            value={s.medium ?? ''}
            options={[['', tr('전체')], ...regions.map(({ area }): [string, string] => [area.id, area.id])]}
            change={(v) => (v ? set([...p, 'medium'], v) : clear([...p, 'medium']))}
          />
        )}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          label={tr('파원 표기')}
          value={s.label}
          fs={fs}
          dy={fs * 0.8}
          leader
        />
        <details className="science-detail">
          <summary>{tr('파원 위치와 선 모양')}</summary>
          {scalar('x', tr('파원 X'), 0, -w, w * 2)}
          {scalar('y', tr('파원 Y'), 0, -h, h * 2)}
          <Toggle
            label={tr('파원 표시')}
            checked={!!s.dot}
            onChange={(v) => (v ? set([...p, 'dot'], fs * 0.16) : clear([...p, 'dot']))}
          />
          {s.dot && num([...p, 'dot'], tr('반지름'), fs * 0.16, 0.1, 50)}
          {num([...p, 'strokeWidth'], tr('파면 굵기'), m.strokeWidth ?? 1.24, 0.1, 12)}
          {num([...p, 'troughWidth'], tr('골 굵기'), s.strokeWidth ?? m.strokeWidth ?? 1.24, 0.1, 12)}
        </details>
        <p className="science-help">
          {tr('파면을 끌면 파장이 바뀝니다. 연결된 교점이 사라지기 직전에는 이동이 멈춥니다. 파면 수를 줄이면 사라지는 파면의 점은 그 자리에 남습니다.')}
        </p>
      </>
    )
  }
  function edgeFields(s: WaveSource, j: number) {
    const r = s.refraction!,
      q = ['sources', i, 'refraction'],
      v = r.boundaries[j]
    const [lo, hi] = waveRange(m, r.normal)
    const scalar = (key: 'angle' | 'normal', label: string, start: number) => (
      <Numeric
        name={label}
        value={start}
        bounds={[-360, 360, 0.1]}
        change={(n) => {
          const next = moveWaveSource(m, i, (t) => {
            const copy = structuredClone(s),
              angle = round(start + (n - start) * t)
            if (key === 'normal') copy.refraction!.normal = angle
            else copy.refraction!.boundaries[j].angle = angle
            return copy
          })
          set(['sources', i], next, true)
        }}
      />
    )
    return (
      <>
        <p className="science-help">
          {tr('두 매질에서 같은 순서의 파면이 경계에서 만납니다. 굴절 뒤 파장은 {0}입니다.', formatSize(sources[i].layers[j + 1].source.wavelength))}
        </p>
        {num(
          [...q, 'boundaries', j, 'at'],
          tr('경계 위치'),
          v.at,
          (r.boundaries[j - 1]?.at ?? lo) + 0.01,
          (r.boundaries[j + 1]?.at ?? hi) - 0.01,
          0.01,
        )}
        {scalar('angle', tr('굴절 뒤 방향 °'), v.angle)}
        {scalar('normal', tr('공통 법선 °'), r.normal)}
        <details className="science-detail" open>
          <summary>{tr('앞 매질')}</summary>
          {shade(j ? [...q, 'boundaries', j - 1, 'fill'] : [...q, 'fill'])}
        </details>
        <details className="science-detail" open>
          <summary>{tr('뒤 매질')}</summary>
          {shade([...q, 'boundaries', j, 'fill'])}
        </details>
        <div className="science-row">
          <button onClick={() => add(addWaveAngle(m, i, j, false))}>
            <Plus />
            {tr('입사각')}
          </button>
          <button onClick={() => add(addWaveAngle(m, i, j, true))}>
            <Plus />
            {tr('굴절각')}
          </button>
        </div>
        <div className="science-row">
          <button onClick={() => selectPart('sources:' + s.id)}>{tr('파원 {0}', s.id)}</button>
          <button onClick={() => add(addWaveInterface(m, i))}>
            <Plus />
            {tr('다음 매질')}
          </button>
        </div>
      </>
    )
  }
  return (
    <>
      <Section name={tr('파면과 간섭')}>
        <Pick label={tr('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        {addSources}
      </Section>
      {kind === 'field' ? (
        <Section key={key} name={tr('파동 표시 범위')}>
          <p className="science-help">
            {tr('파원은 중심에서, 파장은 파면에서 끌어 조절하세요. 자유점을 Shift와 함께 끌면 가까운 파면이나 교점에 붙습니다.')}
          </p>
          <div className="science-row">
            <button onClick={addArea}>
              <Plus />
              {tr('영역')}
            </button>
            <button onClick={addGuide}>
              <Plus />
              {tr('치수선')}
            </button>
            <button onClick={addAngle}>
              <Plus />
              {tr('각도')}
            </button>
          </div>
          <Toggle
            label={tr('격자 표시')}
            checked={!!m.grid}
            onChange={(v) => (v ? selectPart('grid', { ...m, grid: { rows: 4, columns: 8 } }) : clear(['grid']))}
          />
          <Toggle
            label={tr('범례 표시')}
            checked={!!m.legend}
            onChange={(v) =>
              v ? selectPart('legend', { ...m, legend: { x: w * 0.46, y: h + fs } }) : clear(['legend'])
            }
          />
          {num(['width'], tr('너비'), w, 1, 1200)}
          {num(['height'], tr('높이'), h, 1, 1200)}
          {num(['fontSize'], tr('글자 크기'), fs, 1, 160)}
          {num(['strokeWidth'], tr('파면 굵기'), 1.24, 0.1, 20)}
          {num(['x'], tr('위치 X'))}
          {num(['y'], tr('위치 Y'))}
        </Section>
      ) : (
        <Section key={key} name={name}>
          {kind === 'sources' && sourceFields(m.sources[i])}
          {part.kind === 'edge' && edgeFields(m.sources[i], part.j)}
          {kind === 'points' && <WavePointFields {...{ props, i, layout }} />}
          {kind === 'media' && (
            <>
              {shade(['media', i, 'fill'])}
              {num(['media', i, 'strokeWidth'], tr('테두리 굵기'), 0, 0, 20)}
              <OffsetFields
                fields={fields}
                p={['media', i, 'label']}
                label={tr('매질 표기')}
                value={regions[i].area.label}
                fs={fs}
                leader
              />
              <p className="science-help">
                {tr('경계의 꼭짓점을 끌어 영역을 바꾸세요. 각 파원에서 이 매질을 표시 영역으로 선택할 수 있습니다.')}
              </p>
            </>
          )}
          {kind === 'grid' && (
            <>
              {num(['grid', 'columns'], tr('가로 칸 수'), 8, 1, 128, 1)}
              {num(['grid', 'rows'], tr('세로 칸 수'), 4, 1, 128, 1)}
              {num(['grid', 'strokeWidth'], tr('선 굵기'), 0.85, 0.1, 20)}
              {num(['grid', 'width'], tr('격자 너비'), w, 1, 1000)}
              {num(['grid', 'height'], tr('격자 높이'), h, 1, 1000)}
              {num(['grid', 'x'], tr('시작 X'))}
              {num(['grid', 'y'], tr('시작 Y'))}
              {toggle(['grid', 'extend'], tr('끝까지 연장'))}
            </>
          )}
          {kind === 'legend' && (
            <>
              {toggle(['legend', 'vertical'], tr('세로 배치'))}
              {num(['legend', 'fontSize'], tr('글자 크기'), fs * 0.87, 1, 120)}
              {num(['legend', 'gap'], tr('선과 글자 간격'), (m.legend?.fontSize ?? fs * 0.87) * 0.46, 0, 200)}
              {num(['legend', 'length'], tr('선 길이'), (m.legend?.fontSize ?? fs * 0.87) * 1.3, 1, 200)}
              {num(['legend', 'x'], tr('위치 X'))}
              {num(['legend', 'y'], tr('위치 Y'))}
            </>
          )}
          {(kind === 'guides' || kind === 'angles') && (
            <MeasurementFields
              value={m[kind]![i]}
              p={[kind, i]}
              fs={fs}
              fields={fields}
              ids={ids}
              position={layout.anchor}
              extra={(a, p) => crossingFields(props, a, p)}
            />
          )}
          <div className="science-row">
            <button onClick={() => selectPart('')}>{tr('전체 파면')}</button>
            <button className="remove" onClick={remove}>
              <Trash2 />
              {tr('{0} 삭제', name)}
            </button>
          </div>
        </Section>
      )}
    </>
  )
}
