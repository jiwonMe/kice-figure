import { CircleDot, Focus, Trash2, Plus, Ruler } from 'lucide-react'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { InspectorText, Numeric, Section } from '../../properties/PropertyControls'
import { type GridMapMark as Grid, maxGridDots } from '../../../src/maps/grid/types'
import { gridLayout } from '../../../src/maps/grid/layout'
import {
  gridPart,
  addGridPoint,
  removeGridPart,
  paintCells,
  setRoad,
  contourKey,
  addGridLine,
  changeLine,
} from '../../../src/maps/grid/edit'
import { GridPalette } from './GridPalette'
import { GridKeys, GridSize, GridPanels, panelNames } from './GridPanels'
import type { Path } from '../../model'

export function GridControls(props: ScienceProps<Grid>) {
  const { mark: m, focusPart, selectPart, dataTab, base, update } = props
  const { num, text, change, set, toggle, choose, clear } = controls(props)
  const part = gridPart(m, focusPart),
    i = part?.i ?? 0,
    t = m.panels[i]
  const g = gridLayout(m)
  const open = ({ key, next }: { key: string; next: Grid }) => selectPart(key, next)
  const point = (shared: boolean) => {
    const q = part?.kind === 'cell' ? { c: part.c + 0.5, r: part.r + 0.5 } : { c: m.columns / 2, r: m.rows / 2 }
    open(addGridPoint(m, i, q, shared))
  }
  const remove = () => {
    const next = focusPart && removeGridPart(m, focusPart)
    if (next) selectPart('', next)
  }
  const addons = (
    <div className="science-row">
      <button disabled={(t.dots?.length ?? 0) >= maxGridDots} onClick={() => point(false)}>
        <CircleDot />
        분포점 추가
      </button>
      <button disabled={(m.targets?.length ?? 0) >= maxGridDots} onClick={() => point(true)}>
        <Focus />
        기준점 추가
      </button>
    </div>
  )
  const road = m.road
  const roadBox = (
    <Section name="공통 도로" open={!!road || part?.kind === 'cell'}>
      <Pick
        label="도로 방향"
        value={road?.axis ?? ''}
        options={[
          ['', '없음'],
          ...(m.columns > 1 ? [['x', '세로 도로'] as [string, string]] : []),
          ...(m.rows > 1 ? [['y', '가로 도로'] as [string, string]] : []),
        ]}
        change={(axis) => {
          const n = axis === 'x' ? m.columns : m.rows
          const at = part?.kind === 'cell' ? Math.min(n - 1, (axis === 'x' ? part.c : part.r) + 1) : undefined
          selectPart(axis ? 'gRoad' : '', setRoad(m, axis ? (axis as 'x' | 'y') : undefined, at))
        }}
      />
      {road && (
        <>
          {num(
            ['road', 'at'],
            road.axis === 'x' ? '몇 열 뒤' : '몇 행 뒤',
            road.at,
            1,
            (road.axis === 'x' ? m.columns : m.rows) - 1,
            1,
          )}
          {num(['road', 'width'], '도로 너비', g.roadWidth, 0.1, 100)}
          <p className="grid-map-note">도로를 다른 경계로 끌면 모든 지도가 함께 바뀝니다.</p>
        </>
      )}
    </Section>
  )
  const scaleBox = (
    <Section name="한 칸 축척" open={part?.kind === 'scale'}>
      {!m.scale ? (
        <div className="science-row">
          <button onClick={() => selectPart('gScale', { ...m, scale: { text: '1 km', side: 'right' } })}>
            <Ruler />
            축척 추가
          </button>
        </div>
      ) : (
        <>
          {text(['scale', 'text'], '거리 표기')}
          {choose(['scale', 'side'], '표시 방향', { left: '왼쪽 아래', right: '오른쪽 아래' }, 'left')}
          <Pick
            label="축척 지도"
            value={m.scale.panel == null ? '' : String(m.scale.panel)}
            options={[['', '바깥쪽 자동'], ...panelNames(m)]}
            change={(v) => (v ? set(['scale', 'panel'], Number(v)) : clear(['scale', 'panel']))}
          />
          {num(['scale', 'offset'], '축척 간격', g.scale!.offset, 0.1, 500)}
          {num(['scale', 'fontSize'], '축척 글자', g.scale!.size, 1, 120)}
          {toggle(['scale', 'arrows'], '양방향 화살표')}
          <div className="science-row">
            <button className="remove" onClick={() => selectPart('', removeGridPart(m, 'gScale')!)}>
              <Trash2 />
              축척 삭제
            </button>
          </div>
        </>
      )}
    </Section>
  )
  const activeLine = part?.kind === 'line' || part?.kind === 'knot' || part?.kind === 'label' ? part : undefined
  const line = activeLine && t.contours?.[activeLine.j]
  const path: Path = ['panels', i, 'contours', activeLine?.j ?? 0]
  const pointPath: Path = part?.kind === 'dot' ? ['panels', i, 'dots', part.j] : ['targets', part?.j ?? 0]
  const items = t.contours ?? []
  const contours = (
    <Section name={'등고선 · ' + items.length} open={!!line}>
      {!!items.length && (
        <Pick
          label="등고선"
          value={activeLine ? String(activeLine.j) : ''}
          options={[['', '선택'], ...items.map((q, j) => [String(j), q.value || q.id] as [string, string])]}
          change={(v) => selectPart(v ? contourKey(i, Number(v)) : 'gPanel:' + i)}
        />
      )}
      {line && activeLine && (
        <>
          {text([...path, 'value'], '등고선 수치')}
          {num([...path, 'strokeWidth'], '등고선 굵기', g.sw * 1.35, 0.1, 16)}
          {num([...path, 'fontSize'], '수치 크기', g.fs * 0.91, 1, 120)}
          {(line.labels ?? [0.5]).map((at, k) => (
            <Numeric
              key={k}
              value={at * 100}
              name={k ? '숫자 ' + (k + 1) + ' 위치 %' : '숫자 위치 %'}
              bounds={[0, 100, 0.1]}
              change={(v, key) =>
                update(
                  [
                    [
                      [...base, ...path, 'labels'],
                      (line.labels ?? [0.5]).map((old, j) => (j === k ? v / 100 : old)),
                    ],
                  ],
                  key,
                )
              }
            />
          ))}
          {toggle([...path, 'follow'], '선을 따라 회전', line.angle == null)}
          {!(line.follow ?? line.angle == null) && num([...path, 'angle'], '수치 각도', 0, -180, 180, 1)}
          {toggle([...path, 'smooth'], '부드러운 곡선', true)}
          {line.knots.length >= 3 && toggle([...path, 'closed'], '고리로 닫기')}
          {activeLine.kind === 'knot' && (
            <>
              {num([...path, 'knots', activeLine.k, 'x'], '제어점 X', 0, -24, 48, 0.01)}
              {num([...path, 'knots', activeLine.k, 'y'], '제어점 Y', 0, -24, 48, 0.01)}
            </>
          )}
          <div className="science-row">
            {line.labels?.length === 0 && (
              <button onClick={() => change(changeLine(m, i, activeLine.j, { labels: [0.5] }))}>수치 표시</button>
            )}
            <button
              className="remove"
              onClick={() => selectPart('gPanel:' + i, removeGridPart(m, contourKey(i, activeLine.j))!)}
            >
              <Trash2 />
              등고선 삭제
            </button>
          </div>
        </>
      )}
      <div className="science-row">
        <button
          disabled={items.length >= 64}
          onClick={() =>
            open(
              addGridLine(m, i, [
                { c: 0, r: m.rows * 0.75 },
                { c: m.columns * 0.46, r: m.rows * 0.43 },
                { c: m.columns, r: m.rows * 0.25 },
              ]),
            )
          }
        >
          <Plus />
          기본 곡선 추가
        </button>
      </div>
      <p className="grid-map-note">
        복잡한 모양은 캔버스 위 등고선 도구로 점을 차례로 찍으세요. 곡선을 누르면 제어점이 나타납니다.
      </p>
    </Section>
  )
  if (dataTab)
    return (
      <>
        <GridPanels {...props} />
        <GridSize {...props} />
        <GridKeys props={props} shared={false} />
        <GridKeys props={props} shared />
      </>
    )
  return (
    <>
      {part?.kind === 'cell' && (
        <Section name={part.r + 1 + '행 ' + (part.c + 1) + '열 · ' + (i + 1) + '번 지도'}>
          <InspectorText
            name="칸 값"
            value={String(t.values?.[part.r]?.[part.c] ?? '')}
            change={(value) => update([[base, paintCells(m, [part], { value })]], focusPart + '-value')}
          />
          <GridPalette
            fill={t.fills?.[part.r]?.[part.c] ?? ''}
            set={(fill) => change(paintCells(m, [part], { fill }))}
          />
          {addons}
          <p className="grid-map-note">
            끌어 범위를 잡거나 Shift·Ctrl/⌘로 더 고르세요. Tab으로 다음 칸을 입력합니다.
          </p>
        </Section>
      )}
      {(part?.kind === 'target' || part?.kind === 'dot') && (
        <Section name={(part.kind === 'target' ? '공통 기준점 ' : '분포점 ') + (part.j + 1)}>
          {num([...pointPath, 'c'], '열 위치', 0, 0, m.columns, 0.01)}
          {num([...pointPath, 'r'], '행 위치', 0, 0, m.rows, 0.01)}
          {part.kind === 'target'
            ? num(['targetRadius'], '점 반지름', g.target, 0.3, 100)
            : num(['dotRadius'], '점 반지름', g.dot, 0.3, 100)}
          <p className="grid-map-note">
            왼쪽 위가 (0, 0), 첫 칸의 중심은 (0.5, 0.5)입니다.{' '}
            {part.kind === 'target' ? '모든 지도에서 같은 위치를 가리킵니다.' : '이 지도에만 표시합니다.'}
          </p>
          <div className="science-row">
            <button className="remove" onClick={remove}>
              <Trash2 />점 삭제
            </button>
          </div>
        </Section>
      )}
      {part?.kind === 'road' && roadBox}
      {part?.kind === 'scale' && scaleBox}
      {line && contours}
      <GridPanels {...props} />
      <GridSize {...props} />
      {part?.kind !== 'road' && roadBox}
      {part?.kind !== 'scale' && scaleBox}
      {!line && contours}
      <GridKeys props={props} shared={false} />
      <GridKeys props={props} shared />
      <Section name="글자와 선" open={false}>
        {num(['titleSize'], '제목 크기', g.titleSize, 1, 120)}
        {num(['unitSize'], '단위 크기', g.unitSize, 1, 120)}
        {num(['titleGap'], '제목 간격', g.titleGap, 0.1, 250)}
        {num(['keySize'], '범례 크기', g.keySize, 1, 120)}
        {num(['strokeWidth'], '외곽선 굵기', g.sw, 0.05, 10)}
        {num(['gridWidth'], '격자선 굵기', g.gw, 0.05, 10)}
        {num(['hatchSpacing'], '무늬 간격', g.spacing, 0.5, 150)}
      </Section>
    </>
  )
}
