import { DimensionProjection } from '../../properties/MeasurementFields'
import { ArrowLeftRight, Plus, Trash2, Unlink } from 'lucide-react'
import { Toggle } from '../../properties/DialFields'
import type { RayDiagramMark, RayHeading, RayGuideAnchor } from '../../../src/physics/waves/ray-types'
import { rayLayout } from '../../../src/physics/waves/ray-geometry'
import {
  addRayPart,
  dropRayPoint,
  insertRayPoint,
  placeRayNode,
  rayHeads,
  rayPart,
  removeRayPart,
  resizeRayArc,
  reverseRay,
  validRayEdit,
} from '../../../src/physics/waves/ray-edit'
import { rayLegSheet, rayNodeSheet } from '../../../src/physics/waves/ray-sheet'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { Path } from '../../model'

type Props = ScienceProps<RayDiagramMark>
const items = {
  objects: '관찰 대상',
  nodes: '지점',
  rays: '광선',
  boundaries: '경계면',
  media: '매질',
  angles: '각도 표시',
  guides: '보조선',
}
const kinds = {
  nodes: '지점',
  rays: '광선',
  line: '직선 경계',
  arc: '원형 경계',
  media: '다각형',
  sector: '원형 매질',
  angles: '각도',
  guides: '보조선',
  eye: '관찰자 눈',
  pencil: '물속 연필',
}
function Data({ mark, base, update }: Props) {
  return (
    <>
      {!!mark.nodes.length && <Spreadsheet title="광학점" sheet={rayNodeSheet(mark, base)} update={update} />}
      <p className="science-help">
        자유점은 X와 Y를, 경계점은 선분 위 비율(0~1) 또는 원에서의 각도(°)를 바꿀 수 있습니다.
      </p>
      {!!mark.rays.length && <Spreadsheet title="광선 구간" sheet={rayLegSheet(mark, base)} update={update} />}
      <p className="science-help">화살촉은 구간 길이에 대한 비율입니다. 0은 숨김, 1은 구간 끝입니다.</p>
    </>
  )
}

export function RayControls(props: Props) {
  const { mark: m, focusPart, dataTab, selectPart } = props
  if (dataTab) return <Data {...props} />
  const fields = controls(props)
  const { num, text, set, toggle, clear, choose, change } = fields
  const layout = rayLayout(m),
    { fs, positions, boundaries } = layout
  const list: [string, string][] = []
  for (const k of Object.keys(items) as (keyof typeof items)[])
    m[k]?.forEach((r, i) => {
      const id = 'id' in r ? r.id : String(i)
      list.push([k + ':' + id, items[k] + ' ' + ('id' in r ? r.id : i + 1)])
    })
  const key = rayPart(m, focusPart ?? '') ? focusPart! : (list[0]?.[0] ?? '')
  const sel = rayPart(m, key)
  const points = m.nodes.map((n): [string, string] => [n.id, n.id])
  const circles = boundaries
    .filter((e) => e.s.kind === 'arc')
    .map(({ edge }): [string, string] => [edge.id, edge.id])
  const add = (k: keyof typeof kinds) => {
    const { next, key: id } = addRayPart(m, k, focusPart)
    selectPart(id, next)
  }
  const remove = (name: string) => (
    <div className="science-row">
      <button className="remove" onClick={() => selectPart('', removeRayPart(m, key))}>
        <Trash2 />
        {name} 삭제
      </button>
    </div>
  )
  function heading(h: RayHeading, p: Path, name: string) {
    const value =
      typeof h === 'number'
        ? 'degree'
        : typeof h === 'string'
          ? 'node:' + h
          : 'normal' in h
            ? 'normal:' + h.normal
            : 'back:' + h.reverse
    return (
      <>
        <Pick
          label={name}
          value={value}
          options={[
            ['degree', '각도 직접 지정'],
            ['normal:1', '법선 앞쪽'],
            ['normal:-1', '법선 뒤쪽'],
            ...points.map(([id]): [string, string] => ['node:' + id, id + ' 방향']),
            ...points.map(([id]): [string, string] => ['back:' + id, id + ' 반대 방향']),
          ]}
          change={(v) =>
            set(
              p,
              v === 'degree'
                ? 0
                : v.startsWith('normal:')
                  ? { normal: v === 'normal:1' ? 1 : -1 }
                  : v.startsWith('back:')
                    ? { reverse: v.slice(5) }
                    : v.slice(5),
            )
          }
        />
        {typeof h === 'number' && num(p, name + ' (°)', 0, -360, 360)}
      </>
    )
  }
  function anchor(ref: RayGuideAnchor, p: Path, name: string, available = points) {
    const direct = typeof ref === 'object' && 'node' in ref
    return (
      <>
        <Pick
          label={name}
          value={typeof ref === 'string' ? 'p:' + ref : direct ? 'projection' : ''}
          options={[
            ['', '직접 지정'],
            ...available.map(([id]): [string, string] => ['p:' + id, id]),
            ...(direct ? [['projection', '연장선'] as [string, string]] : []),
          ]}
          change={(v) => {
            if (v !== 'projection') set(p, v ? v.slice(2) : layout.anchor(ref))
          }}
        />
        {typeof ref === 'object' &&
          (direct ? (
            <>
              {heading(ref.direction, [...p, 'direction'], name + ' 방향')}
              {num([...p, 'distance'], name + ' 거리')}
            </>
          ) : (
            <>
              {num([...p, 'x'], name + ' X')}
              {num([...p, 'y'], name + ' Y')}
            </>
          ))}
      </>
    )
  }
  function panel() {
    if (!sel) return null
    const { kind, i } = sel,
      p = [kind, i]
    switch (kind) {
      case 'objects': {
        const obj = m.objects![i]
        return (
          <Section name={(obj.kind === 'eye' ? '관찰자 ' : obj.kind === 'rod' ? '막대 ' : '연필 ') + obj.id}>
            {anchor(obj.at, [...p, 'at'], obj.kind === 'eye' ? '눈 위치' : '경계점')}
            {obj.kind === 'eye' ? (
              <>
                {num([...p, 'size'], '크기', obj.size, 1, 250)}
                {num([...p, 'angle'], '회전 °', 0, -360, 360)}
              </>
            ) : (
              <>
                {choose([...p, 'kind'], '물체 모양', { pencil: '연필', rod: '막대' })}
                {anchor(obj.end, [...p, 'end'], '위쪽 끝')}
                {anchor(obj.image, [...p, 'image'], '겉보기 끝')}
                {num([...p, 'width'], '물체 두께', obj.width, 0.1, 80)}
                {obj.kind === 'pencil' && (
                  <>
                    {num([...p, 'tipLength'], '심 길이', obj.width * 1.46, 0.1, 100)}
                    {num([...p, 'capLength'], '윗마개 길이', obj.width * 0.86, 0.1, 100)}
                  </>
                )}
                <Toggle
                  label="원래 방향 연장선"
                  checked={!!obj.extension}
                  onChange={(v) => (v ? set([...p, 'extension'], fs * 4) : clear([...p, 'extension']))}
                />
                {obj.extension && num([...p, 'extension'], '연장선 길이', obj.extension, 0.1, 600)}
                {num([...p, 'strokeWidth'], '선 굵기', 1, 0.1, 16)}
                <p className="science-help">
                  겉보기 끝점을 끌어 꺾인 부분을 바꾸세요. 점선은 윗부분의 방향을 따라갑니다.
                </p>
              </>
            )}
            {remove(obj.kind === 'eye' ? '눈' : '물체')}
          </Section>
        )
      }
      case 'nodes': {
        const { node: n, p: pos, angle } = positions[i]
        const attached = 'on' in n
        const surface = attached ? layout.surface(n.on) : null
        const choices = boundaries.filter(
          ({ edge }) => validRayEdit(m, () => placeRayNode(m, i, pos, edge.id)) !== m,
        )
        return (
          <Section name={'지점 ' + n.id}>
            <Pick
              label="붙일 경계면"
              options={[
                ['', '자유 이동'],
                ...choices.map(({ edge }): [string, string] => [
                  edge.id,
                  edge.id + (edge.kind === 'arc' ? ' · 원형' : ' · 직선'),
                ]),
              ]}
              value={attached ? n.on : ''}
              change={(id) => change(placeRayNode(m, i, pos, id))}
            />
            {attached && surface ? (
              <>
                {surface.kind === 'line'
                  ? num([...p, 'at'], '경계 위 비율', 0.5, 0, 1, 0.001)
                  : num([...p, 'at'], '중심각 (°)', 0, surface.start, surface.start + surface.sweep)}
                <div className="science-row">
                  <button onClick={() => selectPart('boundaries:' + n.on)}>경계면 편집</button>
                  <button onClick={() => change(placeRayNode(m, i, pos))}>
                    <Unlink />
                    분리
                  </button>
                </div>
              </>
            ) : (
              <>
                {num([...p, 'x'], '지점 X')}
                {num([...p, 'y'], '지점 Y')}
              </>
            )}
            <OffsetFields
              p={[...p, 'label']}
              value={n.label}
              label="지점 표기"
              fields={fields}
              fs={fs}
              dy={-fs * 0.68}
              leader
            />
            <Toggle
              label="검은 점"
              checked={!!n.dot}
              onChange={(v) => (v ? set([...p, 'dot'], fs * 0.165) : clear([...p, 'dot']))}
            />
            {n.dot && num([...p, 'dot'], '점 반지름', 4, 0.1, 50)}
            <Toggle
              label="법선 표시"
              checked={!!n.normal}
              onChange={(v) => (v ? set([...p, 'normal'], {}) : clear([...p, 'normal']))}
            />
            {n.normal && (
              <>
                <Toggle
                  label="법선 방향 직접 지정"
                  checked={n.normal.angle !== undefined}
                  onChange={(v) => (v ? set([...p, 'normal', 'angle'], angle) : clear([...p, 'normal', 'angle']))}
                />
                {n.normal.angle !== undefined && num([...p, 'normal', 'angle'], '법선 각도', angle, -360, 360)}
                {num([...p, 'normal', 'forward'], '법선 앞쪽', fs * 1.4, 0, 400)}
                {num([...p, 'normal', 'backward'], '법선 뒤쪽', fs * 1.4, 0, 400)}
              </>
            )}
            <div className="science-row">
              <button onClick={() => add('rays')}>
                <Plus />
                여기서 광선 시작
              </button>
              <button onClick={() => add('angles')}>
                <Plus />
                각도 표시
              </button>
            </div>
            {remove('지점')}
          </Section>
        )
      }
      case 'rays': {
        const ray = m.rays[i],
          heads = rayHeads(ray)
        return (
          <Section name={'광선 ' + ray.id}>
            <div className="science-row">
              <button onClick={() => set(p, reverseRay(ray))}>
                <ArrowLeftRight />
                진행 방향 반전
              </button>
              <button onClick={() => change(insertRayPoint(m, i, ray.via.length - 1))}>
                <Plus />끝 연장
              </button>
            </div>
            {ray.via.map((id, j) => (
              <div key={j}>
                <Pick
                  label={'경유점 ' + (j + 1)}
                  value={id}
                  options={points.filter(([name]) => name !== ray.via[j - 1] && name !== ray.via[j + 1])}
                  change={(v) => set([...p, 'via', j], v)}
                />
                <div className="science-row">
                  <button onClick={() => selectPart('nodes:' + id)}>점 편집</button>
                  {j < heads.length && (
                    <button onClick={() => change(insertRayPoint(m, i, j))}>
                      <Plus />
                      사이에 삽입
                    </button>
                  )}
                  <button
                    className="remove"
                    disabled={dropRayPoint(ray, j).via.length < 2}
                    onClick={() => set(p, dropRayPoint(ray, j))}
                  >
                    경로에서 제외
                  </button>
                </div>
                {j < heads.length && (
                  <Numeric
                    name={'화살촉 ' + (j + 1)}
                    bounds={[0, 1, 0.01]}
                    value={heads[j]}
                    change={(v) =>
                      set(
                        [...p, 'heads'],
                        heads.map((a, k) => (k === j ? v : a)),
                        true,
                      )
                    }
                  />
                )}
              </div>
            ))}
            {num([...p, 'strokeWidth'], '광선 굵기', 2.25, 0.1, 15)}
            {num([...p, 'headSize'], '화살촉 크기', fs * 0.5, 1, 60)}
            <Toggle
              label="광원 표시"
              checked={!!ray.emitter}
              onChange={(v) =>
                v ? set([...p, 'emitter'], { width: fs * 0.52, length: fs * 1.8 }) : clear([...p, 'emitter'])
              }
            />
            {ray.emitter && (
              <>
                {num([...p, 'emitter', 'length'], '광원 길이', fs * 1.8, 1, 200)}
                {num([...p, 'emitter', 'width'], '광원 너비', fs * 0.52, 1, 100)}
                {choose([...p, 'emitter', 'fill'], '광원 색', { white: '흰색', '#303030': '검은색' })}
              </>
            )}
            {remove('광선')}
          </Section>
        )
      }
      case 'boundaries': {
        const { edge: e, s } = boundaries[i]
        const options = (k: 'from' | 'to' | 'center') =>
          points.filter(
            ([id]) =>
              validRayEdit(m, () => {
                const next = structuredClone(m)
                Object.assign(next.boundaries![i], { [k]: id })
                return next
              }) !== m,
          )
        return (
          <Section name={'경계면 ' + e.id}>
            <div className="science-row">
              <button onClick={() => add('nodes')}>
                <Plus />
                경계점
              </button>
              {e.kind === 'arc' && (
                <button onClick={() => add('sector')}>
                  <Plus />
                  원형 매질
                </button>
              )}
            </div>
            {e.kind === 'line' ? (
              <>
                {anchor(e.from, [...p, 'from'], '시작', options('from'))}
                {anchor(e.to, [...p, 'to'], '끝', options('to'))}
              </>
            ) : (
              s.kind === 'arc' && (
                <>
                  {anchor(e.center, [...p, 'center'], '중심', options('center'))}
                  {num([...p, 'radius'], '곡률 반지름', 80, 0.1, 800)}
                  <Numeric
                    name="시작각"
                    bounds={[-360, 360, 0.1]}
                    value={s.start}
                    change={(v) => change(resizeRayArc(m, i, v, s.sweep))}
                  />
                  <Numeric
                    name="중심각"
                    bounds={[0.1, 360, 0.1]}
                    value={s.sweep}
                    change={(v) => change(resizeRayArc(m, i, s.start, v))}
                  />
                </>
              )
            )}
            {toggle([...p, 'hidden'], '보조 경계면으로 숨김')}
            {num([...p, 'strokeWidth'], '선 굵기', m.strokeWidth ?? 1.14, 0.1, 12)}
            {remove('경계면')}
          </Section>
        )
      }
      case 'angles': {
        const a = m.angles![i]
        return (
          <Section name={'각도 표시 ' + (i + 1)}>
            <Pick label="꼭짓점" options={points} value={a.at} change={(v) => set([...p, 'at'], v)} />
            {heading(a.from, [...p, 'from'], '시작 방향')}
            {heading(a.to, [...p, 'to'], '끝 방향')}
            {num([...p, 'radius'], '호 반지름', 26, 0.1, 300)}
            {toggle([...p, 'square'], '직각 기호')}
            <Toggle
              label="각도 자동 표기"
              checked={a.label === 'auto'}
              onChange={(v) => set([...p, 'label'], v ? 'auto' : '*θ*')}
            />
            {a.label !== 'auto' && text([...p, 'label'], '각도 기호')}
            {a.label && (
              <>
                {num([...p, 'fontSize'], '글자 크기', fs, 1, 100)}
                {num([...p, 'dx'], '가로 이동')}
                {num([...p, 'dy'], '세로 이동')}
                {toggle([...p, 'leader'], '지시선')}
              </>
            )}
            {remove('각도')}
          </Section>
        )
      }
      case 'media': {
        const a = m.media![i]
        return (
          <Section name={'매질 ' + a.id}>
            <OffsetFields p={[...p, 'label']} value={a.label} label="매질 표기" fields={fields} fs={fs} leader />
            {choose([...p, 'fill'], '채우기', {
              white: '흰색',
              '#e4e4e4': '밝은 회색',
              '#cacaca': '회색',
              '#b2b2b2': '진한 회색',
              none: '투명',
            })}
            {num([...p, 'strokeWidth'], '외곽선', 0, 0, 12)}
            {'polygon' in a ? (
              <>
                {a.polygon.map((r, j) => (
                  <details className="science-detail" key={j}>
                    <summary>꼭짓점 {j + 1}</summary>
                    {anchor(r, [...p, 'polygon', j], '연결')}
                    <div className="science-row">
                      <button
                        onClick={() => {
                          const polygon = a.polygon.slice(),
                            pt = layout.point(r),
                            q = layout.point(polygon[(j + 1) % polygon.length])
                          polygon.splice(j + 1, 0, { x: (pt.x + q.x) / 2, y: (pt.y + q.y) / 2 })
                          set([...p, 'polygon'], polygon)
                        }}
                      >
                        사이에 삽입
                      </button>
                      <button
                        disabled={a.polygon.length <= 3}
                        onClick={() =>
                          set(
                            [...p, 'polygon'],
                            a.polygon.filter((_, k) => k !== j),
                          )
                        }
                      >
                        꼭짓점 삭제
                      </button>
                    </div>
                  </details>
                ))}
              </>
            ) : (
              <>
                <Pick
                  label="바깥 경계"
                  options={circles.filter(([id]) => id !== a.inner)}
                  value={a.rim}
                  change={(v) => set([...p, 'rim'], v)}
                />
                <Pick
                  label="안쪽 경계"
                  options={[['', '없음'], ...circles.filter(([id]) => id !== a.rim)]}
                  value={a.inner ?? ''}
                  change={(v) => (v ? set([...p, 'inner'], v) : clear([...p, 'inner']))}
                />
                <Toggle
                  label="부채꼴 직접 지정"
                  checked={a.start !== undefined || a.sweep !== undefined}
                  onChange={(v) => {
                    const { start, sweep, ...rest } = a
                    const edge = layout.surface(a.rim)
                    if (edge.kind === 'arc') set(p, v ? { ...rest, start: edge.start, sweep: edge.sweep } : rest)
                  }}
                />
                {(a.start !== undefined || a.sweep !== undefined) && (
                  <>
                    {num([...p, 'start'], '시작각', 0, -360, 360)}
                    {num([...p, 'sweep'], '중심각', 360, 0.1, 360)}
                  </>
                )}
              </>
            )}
            {remove('매질')}
          </Section>
        )
      }
      case 'guides': {
        const g = m.guides![i]
        return (
          <Section name={'보조선 ' + (i + 1)}>
            {choose([...p, 'kind'], '종류', {
              line: '선분',
              arrow: '화살표',
              double: '양방향',
              dimension: '거리선',
            })}
            {anchor(g.from, [...p, 'from'], '시작')}
            {anchor(g.to, [...p, 'to'], '끝')}
            {g.kind === 'dimension' && (
              <>
                <DimensionProjection
                  {...{ fields, fs, p, g }}
                  a={layout.guides[i].a}
                  b={layout.guides[i].b}
                  title="기준선 위치"
                />
              </>
            )}
            {text([...p, 'label'], '표기')}
            {num([...p, 'strokeWidth'], '선 굵기', 0.95, 0.1, 12)}
            {remove('보조선')}
          </Section>
        )
      }
    }
  }
  return (
    <>
      <Section name="빛의 굴절과 반사">
        {!!list.length && <Pick label="편집할 부분" options={list} value={key} change={(v) => selectPart(v)} />}
        <div className="science-row">
          {(Object.keys(kinds) as (keyof typeof kinds)[])
            .filter((k) => k !== 'sector' || circles.length)
            .map((k) => (
              <button key={k} onClick={() => add(k)}>
                <Plus />
                {kinds[k]}
              </button>
            ))}
        </div>
        <p className="science-help">
          마름모는 경계면을 따라 움직입니다. 화살촉은 끌어서 위치를 바꾸고 눌러서 방향을 뒤집으세요. 각도 호를 끌면
          표시 크기를 조절할 수 있습니다.
        </p>
      </Section>
      {panel()}
      <Section name="공통 모양" open={false}>
        {num(['x'], '기준 X')}
        {num(['y'], '기준 Y')}
        {num(['fontSize'], '글자 크기', fs, 1, 100)}
        {num(['strokeWidth'], '선 굵기', 1.14, 0.1, 12)}
      </Section>
    </>
  )
}
