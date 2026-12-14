import { DimensionProjection } from '../properties/MeasurementFields'
import { Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { Orbit, OrbitAnchor, OrbitBody, OrbitPosition, OrbitSystemMark } from '../../src/earth/orbit-types'
import { appendBody, appendOrbit, attachBody, moveBody, orbitPart, removeOrbitPart } from '../../src/earth/orbit-edit'
import { bodyOffset, bodyRadius, orbitLayout } from '../../src/earth/orbit-geometry'
import { scienceSheet } from '../../src/science-edit'
import type { Path } from '../model'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

type Props = ScienceProps<OrbitSystemMark>
const types = {
  point: '관측점',
  disk: '원',
  sun: '태양',
  globe: '구체',
  planet: '자전축과 적도',
  cross: '십자',
  hidden: '위치만 사용',
}
const bodyName = (b: OrbitBody) => b.label?.replaceAll('\n', ' ') || b.id
const pathName = (o: Orbit) => o.id + (o.ry === undefined ? ' · 원' : ' · 타원')
const pathKey = (o: Orbit) => 'path:' + o.id
const bodyKey = (b: OrbitBody) => 'body:' + b.id
const arrowKey = (o: Orbit, j: number) => 'arrow:' + j + ':' + o.id
const locationNames = [
  ['angle', '궤도 위'],
  ['center', '중심'],
  ['focus-', '음의 초점'],
  ['focus+', '양의 초점'],
] satisfies [string, string][]

function OrbitData({ mark, base, update }: Props) {
  const paths = scienceSheet(
    mark.orbits,
    [...base, 'orbits'],
    [
      { key: 'id', name: 'ID', locked: true },
      { key: 'rx', name: '가로 반경', numeric: true },
      { key: 'ry', name: '세로 반경', numeric: true, optional: true },
      { key: 'rotation', name: '기울기 (°)', numeric: true, optional: true },
      { key: 'cx', name: '중심 X', numeric: true, optional: true },
      { key: 'cy', name: '중심 Y', numeric: true, optional: true },
    ],
    (next) => orbitLayout({ ...mark, orbits: next }),
  )
  const bodies = scienceSheet(
    mark.bodies,
    [...base, 'bodies'],
    [
      { key: 'id', name: 'ID', locked: true },
      { key: 'label', name: '이름', optional: true },
      { key: 'radius', name: '반지름', numeric: true, optional: true },
      { key: 'dx', name: '이름 X', numeric: true, optional: true },
      { key: 'dy', name: '이름 Y', numeric: true, optional: true },
    ],
  )
  return (
    <>
      <Spreadsheet title="궤도" sheet={paths} update={update} />
      {mark.bodies.length > 0 && <Spreadsheet title="천체" sheet={bodies} update={update} />}
      <p className="science-help px-4">
        세로 반경을 비우면 원이 됩니다. 기울기는 수평에서 반시계 방향으로 잽니다.
      </p>
    </>
  )
}

function BodyFields({ props, i }: { props: Props; i: number }) {
  const { mark, selectPart } = props,
    { choose, num, text, toggle, optional, change } = controls(props)
  const { bodies, orbits, fontSize = 24 } = mark,
    b = bodies[i],
    p = ['bodies', i],
    { at } = b
  const { dx, dy } = bodyOffset(b, fontSize)
  return (
    <Section name={'천체 · ' + bodyName(b)}>
      {text([...p, 'label'], '이름')}
      <Pick
        label="위치 기준"
        value={'orbit' in at ? at.orbit : ''}
        options={[['', '자유 배치'], ...orbits.map((o): [string, string] => [o.id, pathName(o)])]}
        change={(id) => change(attachBody(mark, b.id, id))}
      />
      {'orbit' in at ? (
        <>
          <Pick
            label="기준점"
            options={locationNames}
            value={typeof at.angle === 'number' ? 'angle' : at.angle}
            change={(v) =>
              change(
                moveBody(mark, b.id, { ...at, angle: v === 'angle' ? 0 : (v as 'center' | 'focus-' | 'focus+') }),
              )
            }
          />
          {typeof at.angle === 'number' ? (
            num([...p, 'at', 'angle'], '위치각 (°)', 0, 0, 360)
          ) : (
            <p className="science-help">이 점을 옮기면 연결된 궤도도 이동합니다.</p>
          )}
        </>
      ) : (
        <>
          {num([...p, 'at', 'x'], 'X')}
          {num([...p, 'at', 'y'], 'Y')}
        </>
      )}
      {choose([...p, 'kind'], '모양', types)}
      {b.kind !== 'hidden' && num([...p, 'radius'], '반지름', bodyRadius(b, fontSize), 0.5, 100)}
      {(b.kind === 'planet' || b.pole) && num([...p, 'tilt'], '자전축 기울기 (°)', 0, -180, 180)}
      {b.kind === 'disk' && optional([...p, 'pole'], '극점', { north: '북극', south: '남극' })}
      {toggle([...p, 'behindOrbits'], '앞쪽 궤도 뒤에 배치')}
      {b.label && (
        <>
          {toggle([...p, 'leader'], '지시선')}
          {num([...p, 'dx'], '이름 X', dx, -200, 200)}
          {num([...p, 'dy'], '이름 Y', dy, -200, 200)}
          {num([...p, 'fontSize'], '글자 크기', fontSize, 1, 80)}
        </>
      )}
      <div className="science-row">
        {'orbit' in at && <button onClick={() => selectPart('path:' + at.orbit)}>궤도 선택</button>}
        <button
          className="remove"
          onClick={() =>
            selectPart('orbit' in at ? 'path:' + at.orbit : pathKey(orbits[0]), removeOrbitPart(mark, bodyKey(b)))
          }
        >
          <Trash2 />
          천체 삭제
        </button>
      </div>
    </Section>
  )
}

function PathFields({ props, i }: { props: Props; i: number }) {
  const { mark, selectPart } = props,
    { num, toggle, set } = controls(props)
  const o = mark.orbits[i],
    p = ['orbits', i]
  const limit = 1 + Math.max(0, ...(o.arrows ?? []).map((a) => -(a.offset ?? 0)))
  return (
    <Section name={'궤도 · ' + pathName(o)}>
      <Toggle
        label="원 궤도"
        checked={o.ry === undefined}
        onChange={(round) => {
          const next = { ...o }
          if (round) delete next.ry
          else next.ry = Math.max(limit, o.rx * 0.75)
          set(p, next)
        }}
      />
      {num([...p, 'rx'], o.ry ? '가로 반지름' : '반지름', o.rx, limit, 500)}
      {o.ry && num([...p, 'ry'], '세로 반지름', o.ry, limit, 500)}
      {num([...p, 'rotation'], '기울기 (°)', 0, 0, 360)}
      {num([...p, 'cx'], '중심 X')}
      {num([...p, 'cy'], '중심 Y')}
      {toggle([...p, 'clockwise'], '시계 방향')}
      <Toggle
        label="점선"
        checked={!!o.dash}
        onChange={(on) => {
          const next = { ...o }
          if (on) next.dash = [4, 3]
          else delete next.dash
          set(p, next)
        }}
      />
      {num([...p, 'strokeWidth'], '선 두께', mark.strokeWidth ?? 1.45, 0.1, 7)}
      <div className="science-row">
        <button
          onClick={() => {
            const next = structuredClone(mark)
            const arrows = (next.orbits[i].arrows ??= [])
            arrows.push({ angle: ((arrows.at(-1)?.angle ?? 30) + 60) % 360 })
            selectPart(arrowKey(o, arrows.length - 1), next)
          }}
        >
          <Plus />
          공전 방향
        </button>
        <button
          disabled={mark.orbits.length === 1}
          className="remove"
          onClick={() => {
            const next = removeOrbitPart(mark, pathKey(o))
            selectPart(pathKey(next.orbits[0]), next)
          }}
        >
          <Trash2 />
          궤도 삭제
        </button>
      </div>
    </Section>
  )
}

function GuideFields({
  props,
  kind,
  i,
  o,
}: {
  props: Props
  kind: 'guides' | 'angles' | 'sectors'
  i: number
  o: Orbit
}) {
  const { mark, selectPart } = props,
    { num, set, text, choose, toggle } = controls(props)
  const p = [kind, i],
    entry = mark[kind]![i],
    bodies = mark.bodies
  function anchor(key: Path, name: string, at?: OrbitAnchor) {
    const options: [string, string][] = [
      ['', '직접 지정'],
      [':center', '궤도 중심'],
      [':focus', '초점'],
      ...bodies.map((b): [string, string] => ['#' + b.id, bodyName(b)]),
    ]
    const current =
      typeof at === 'string'
        ? '#' + at
        : !at
          ? ':center'
          : 'orbit' in at && at.angle === 'center'
            ? ':center'
            : 'orbit' in at && at.angle === 'focus-'
              ? ':focus'
              : ''
    return (
      <>
        <Pick
          label={name}
          options={options}
          value={current}
          change={(id) => {
            if (id.startsWith('#')) set(key, id.slice(1))
            else if (id) set(key, { orbit: o.id, angle: id === ':center' ? 'center' : 'focus-' })
            else set(key, orbitLayout(mark).point(at ?? { orbit: o.id, angle: 'center' }))
          }}
        />
        {at &&
          typeof at === 'object' &&
          ('x' in at ? (
            <>
              {num([...key, 'x'], name + ' X')}
              {num([...key, 'y'], name + ' Y')}
            </>
          ) : typeof at.angle === 'number' ? (
            num([...key, 'angle'], name + ' (°)', 0, 0, 360)
          ) : null)}
      </>
    )
  }
  function boundary(key: 'from' | 'to', name: string) {
    const v = mark.sectors![i][key],
      choices = bodies.filter((b) => 'orbit' in b.at && b.at.orbit === o.id && typeof b.at.angle === 'number')
    return (
      <>
        <Pick
          label={name}
          options={[['', '각도 지정'], ...choices.map((b): [string, string] => [b.id, bodyName(b)])]}
          value={typeof v === 'string' ? v : ''}
          change={(id) => set([...p, key], id || orbitLayout(mark).sectors[i][key])}
        />
        {typeof v === 'number' && num([...p, key], name + ' (°)', 0, 0, 360)}
      </>
    )
  }
  return (
    <Section name={{ guides: '보조선', angles: '각도', sectors: '부채꼴' }[kind] + ' ' + (i + 1)}>
      {'orbit' in entry ? (
        <>
          {anchor([...p, 'origin'], '꼭짓점', entry.origin)}
          {text([...p, 'label'], '문구')}
          {num([...p, 'dx'], '문구 X')}
          {num([...p, 'dy'], '문구 Y')}
          {boundary('from', '시작점')}
          {boundary('to', '끝점')}
          {text([...p, 'fill'], '채움 색', '#e4e4e4')}
        </>
      ) : (
        <>
          {'vertex' in entry ? (
            <>
              {anchor([...p, 'vertex'], '꼭짓점', entry.vertex)}
              {num([...p, 'radius'], '호 반경', 24, 1, 200)}
              {toggle([...p, 'square'], '직각 표시')}
              <p className="science-help">문구에 auto를 입력하면 각도를 계산해 표시합니다.</p>
            </>
          ) : (
            <>
              {choose([...p, 'kind'], '선 모양', {
                line: '직선',
                arrow: '화살표',
                double: '양방향 화살표',
                dimension: '거리 표시',
              })}
              {entry.kind === 'dimension' && (
                <>
                  <DimensionProjection
                    fields={controls(props)}
                    fs={mark.fontSize ?? 24}
                    p={p}
                    g={entry}
                    a={orbitLayout(mark).guides[i].from}
                    b={orbitLayout(mark).guides[i].to}
                  />
                </>
              )}
              {(!entry.kind || entry.kind === 'line') && num([...p, 'bend'], '휘어짐', 0, -150, 150)}
            </>
          )}
          {anchor([...p, 'from'], '시작점', entry.from)}
          {anchor([...p, 'to'], '끝점', entry.to)}
          {text([...p, 'label'], '문구')}
          {num([...p, 'dx'], '문구 X')}
          {num([...p, 'dy'], '문구 Y')}
        </>
      )}
      <div className="science-row">
        <button className="remove" onClick={() => selectPart(pathKey(o), removeOrbitPart(mark, kind + ':' + i))}>
          <Trash2 />
          표시 삭제
        </button>
      </div>
    </Section>
  )
}

export function OrbitControls(props: Props) {
  const { mark, focusPart, selectPart, dataTab } = props
  const { num, toggle } = controls(props)
  if (dataTab) return <OrbitData {...props} />
  const { bodies, orbits, sectors = [], angles = [], guides = [] } = mark
  const part = orbitPart(mark, focusPart ?? '') ?? { kind: 'path' as const, i: 0 }
  const selected = part.kind === 'body' ? bodies[part.i].at : undefined
  const orbitId =
    selected && 'orbit' in selected ? selected.orbit : part.kind === 'sectors' ? sectors[part.i].orbit : ''
  const i =
    part.kind === 'path' || part.kind === 'arrow'
      ? part.i
      : Math.max(
          0,
          orbits.findIndex((o) => o.id === orbitId),
        )
  const o = orbits[i],
    opts: [string, string][] = []
  for (const path of orbits) {
    opts.push([pathKey(path), '궤도 ' + pathName(path)])
    path.arrows?.forEach((_, j) => opts.push([arrowKey(path, j), '　공전 방향 ' + (j + 1)]))
  }
  bodies.forEach((b) => opts.push([bodyKey(b), '천체 · ' + bodyName(b)]))
  sectors.forEach((_, k) => opts.push(['sectors:' + k, '부채꼴 ' + (k + 1)]))
  guides.forEach((_, k) => opts.push(['guides:' + k, '보조선 ' + (k + 1)]))
  angles.forEach((_, k) => opts.push(['angles:' + k, '각도 ' + (k + 1)]))
  const point = (angle: number | 'center'): OrbitPosition => ({ orbit: o.id, angle })
  const onPath = bodies.filter((b) => 'orbit' in b.at && b.at.orbit === o.id && typeof b.at.angle === 'number')
  const from = onPath[0]?.id ?? point(0),
    to = onPath[1]?.id ?? point(60)
  return (
    <>
      <Section name="천체와 공전 궤도">
        <p className="science-help">
          천체는 궤도를 따라, 궤도선은 중심과 함께 움직입니다. 공전 화살표를 눌러 방향을 바꾸거나 끌어 위치를
          조절하세요.
        </p>
        <Pick label="선택" options={opts} value={focusPart ?? pathKey(o)} change={(v) => selectPart(v)} />
        <div className="science-row">
          <button
            onClick={() => {
              const next = appendOrbit(mark, o)
              selectPart(pathKey(next.orbits.at(-1)!), next)
            }}
          >
            <Plus />
            궤도
          </button>
          <button
            onClick={() => {
              const next = appendBody(mark, o)
              selectPart(bodyKey(next.bodies.at(-1)!), next)
            }}
          >
            <Plus />
            천체
          </button>
        </div>
      </Section>
      {part.kind === 'body' && <BodyFields props={props} i={part.i} />}
      {part.kind === 'path' && <PathFields props={props} i={i} />}
      {part.kind === 'arrow' && (
        <Section name="공전 방향">
          {num(['orbits', i, 'arrows', part.j, 'angle'], '위치각 (°)', 0, 0, 360)}
          {num(['orbits', i, 'arrows', part.j, 'size'], '화살촉 크기', (mark.fontSize ?? 24) * 0.52, 1, 80)}
          {num(['orbits', i, 'arrows', part.j, 'tail'], '꼬리 길이 (°)', 0, 0.1, 180)}
          {toggle(['orbits', i, 'clockwise'], '시계 방향')}
          <div className="science-row">
            <button
              className="remove"
              onClick={() => selectPart(pathKey(o), removeOrbitPart(mark, arrowKey(o, part.j)))}
            >
              <Trash2 />
              화살표 삭제
            </button>
          </div>
        </Section>
      )}
      {(part.kind === 'angles' || part.kind === 'guides' || part.kind === 'sectors') && (
        <GuideFields props={props} kind={part.kind} i={part.i} o={o} />
      )}
      <Section name="보조 표시">
        <div className="science-row">
          <button
            onClick={() =>
              selectPart('guides:' + guides.length, {
                ...mark,
                guides: [...guides, { from: point('center'), to: from, dash: [4, 3] }],
              })
            }
          >
            <Plus />선
          </button>
          <button
            onClick={() =>
              selectPart('angles:' + angles.length, {
                ...mark,
                angles: [...angles, { vertex: point('center'), from, to, label: 'auto', radius: o.rx * 0.28 }],
              })
            }
          >
            <Plus />
            각도
          </button>
          <button
            onClick={() =>
              selectPart('sectors:' + sectors.length, {
                ...mark,
                sectors: [...sectors, { orbit: o.id, from: 0, to: 60 }],
              })
            }
          >
            <Plus />
            부채꼴
          </button>
        </div>
      </Section>
      <Section name="배치와 인쇄" open={false}>
        {num(['x'], '전체 X')}
        {num(['y'], '전체 Y')}
        {num(['fontSize'], '글자 크기', 24, 1, 100)}
        {num(['strokeWidth'], '선 두께', 1.45, 0.1, 8)}
      </Section>
    </>
  )
}
