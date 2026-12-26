import { t as tr } from '../../../src/i18n/index'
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
        {tr('분포점 추가')}
      </button>
      <button disabled={(m.targets?.length ?? 0) >= maxGridDots} onClick={() => point(true)}>
        <Focus />
        {tr('기준점 추가')}
      </button>
    </div>
  )
  const road = m.road
  const roadBox = (
    <Section name={tr('공통 도로')} open={!!road || part?.kind === 'cell'}>
      <Pick
        label={tr('도로 방향')}
        value={road?.axis ?? ''}
        options={[
          ['', tr('없음')],
          ...(m.columns > 1 ? [['x', tr('세로 도로')] as [string, string]] : []),
          ...(m.rows > 1 ? [['y', tr('가로 도로')] as [string, string]] : []),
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
            road.axis === 'x' ? tr('몇 열 뒤') : tr('몇 행 뒤'),
            road.at,
            1,
            (road.axis === 'x' ? m.columns : m.rows) - 1,
            1,
          )}
          {num(['road', 'width'], tr('도로 너비'), g.roadWidth, 0.1, 100)}
          <p className="grid-map-note">{tr('도로를 다른 경계로 끌면 모든 지도가 함께 바뀝니다.')}</p>
        </>
      )}
    </Section>
  )
  const scaleBox = (
    <Section name={tr('한 칸 축척')} open={part?.kind === 'scale'}>
      {!m.scale ? (
        <div className="science-row">
          <button onClick={() => selectPart('gScale', { ...m, scale: { text: '1 km', side: 'right' } })}>
            <Ruler />
            {tr('축척 추가')}
          </button>
        </div>
      ) : (
        <>
          {text(['scale', 'text'], tr('거리 표기'))}
          {choose(['scale', 'side'], tr('표시 방향'), { left: tr('왼쪽 아래'), right: tr('오른쪽 아래') }, 'left')}
          <Pick
            label={tr('축척 지도')}
            value={m.scale.panel == null ? '' : String(m.scale.panel)}
            options={[['', tr('바깥쪽 자동')], ...panelNames(m)]}
            change={(v) => (v ? set(['scale', 'panel'], Number(v)) : clear(['scale', 'panel']))}
          />
          {num(['scale', 'offset'], tr('축척 간격'), g.scale!.offset, 0.1, 500)}
          {num(['scale', 'fontSize'], tr('축척 글자'), g.scale!.size, 1, 120)}
          {toggle(['scale', 'arrows'], tr('양방향 화살표'))}
          <div className="science-row">
            <button className="remove" onClick={() => selectPart('', removeGridPart(m, 'gScale')!)}>
              <Trash2 />
              {tr('축척 삭제')}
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
    <Section name={tr('등고선 · {0}', items.length)} open={!!line}>
      {!!items.length && (
        <Pick
          label={tr('등고선')}
          value={activeLine ? String(activeLine.j) : ''}
          options={[['', tr('선택')], ...items.map((q, j) => [String(j), q.value || q.id] as [string, string])]}
          change={(v) => selectPart(v ? contourKey(i, Number(v)) : 'gPanel:' + i)}
        />
      )}
      {line && activeLine && (
        <>
          {text([...path, 'value'], tr('등고선 수치'))}
          {num([...path, 'strokeWidth'], tr('등고선 굵기'), g.sw * 1.35, 0.1, 16)}
          {num([...path, 'fontSize'], tr('수치 크기'), g.fs * 0.91, 1, 120)}
          {(line.labels ?? [0.5]).map((at, k) => (
            <Numeric
              key={k}
              value={at * 100}
              name={k ? tr('숫자 {0} 위치 %', (k + 1)) : tr('숫자 위치 %')}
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
          {toggle([...path, 'follow'], tr('선을 따라 회전'), line.angle == null)}
          {!(line.follow ?? line.angle == null) && num([...path, 'angle'], tr('수치 각도'), 0, -180, 180, 1)}
          {toggle([...path, 'smooth'], tr('부드러운 곡선'), true)}
          {line.knots.length >= 3 && toggle([...path, 'closed'], tr('고리로 닫기'))}
          {activeLine.kind === 'knot' && (
            <>
              {num([...path, 'knots', activeLine.k, 'x'], tr('제어점 X'), 0, -24, 48, 0.01)}
              {num([...path, 'knots', activeLine.k, 'y'], tr('제어점 Y'), 0, -24, 48, 0.01)}
            </>
          )}
          <div className="science-row">
            {line.labels?.length === 0 && (
              <button onClick={() => change(changeLine(m, i, activeLine.j, { labels: [0.5] }))}>{tr('수치 표시')}</button>
            )}
            <button
              className="remove"
              onClick={() => selectPart('gPanel:' + i, removeGridPart(m, contourKey(i, activeLine.j))!)}
            >
              <Trash2 />
              {tr('등고선 삭제')}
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
          {tr('기본 곡선 추가')}
        </button>
      </div>
      <p className="grid-map-note">
        {tr('복잡한 모양은 캔버스 위 등고선 도구로 점을 차례로 찍으세요. 곡선을 누르면 제어점이 나타납니다.')}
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
        <Section name={tr('{0}행 {1}열 · {2}번 지도', part.r + 1, (part.c + 1), (i + 1))}>
          <InspectorText
            name={tr('칸 값')}
            value={String(t.values?.[part.r]?.[part.c] ?? '')}
            change={(value) => update([[base, paintCells(m, [part], { value })]], focusPart + '-value')}
          />
          <GridPalette
            fill={t.fills?.[part.r]?.[part.c] ?? ''}
            set={(fill) => change(paintCells(m, [part], { fill }))}
          />
          {addons}
          <p className="grid-map-note">
            {tr('끌어 범위를 잡거나 Shift·Ctrl/⌘로 더 고르세요. Tab으로 다음 칸을 입력합니다.')}
          </p>
        </Section>
      )}
      {(part?.kind === 'target' || part?.kind === 'dot') && (
        <Section name={(part.kind === 'target' ? tr('공통 기준점 ') : tr('분포점 ')) + (part.j + 1)}>
          {num([...pointPath, 'c'], tr('열 위치'), 0, 0, m.columns, 0.01)}
          {num([...pointPath, 'r'], tr('행 위치'), 0, 0, m.rows, 0.01)}
          {part.kind === 'target'
            ? num(['targetRadius'], tr('점 반지름'), g.target, 0.3, 100)
            : num(['dotRadius'], tr('점 반지름'), g.dot, 0.3, 100)}
          <p className="grid-map-note">
            {tr('왼쪽 위가 (0, 0), 첫 칸의 중심은 (0.5, 0.5)입니다. {0}', part.kind === 'target' ? tr('모든 지도에서 같은 위치를 가리킵니다.') : tr('이 지도에만 표시합니다.'))}
          </p>
          <div className="science-row">
            <button className="remove" onClick={remove}>
              <Trash2 />{tr('점 삭제')}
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
      <Section name={tr('글자와 선')} open={false}>
        {num(['titleSize'], tr('제목 크기'), g.titleSize, 1, 120)}
        {num(['unitSize'], tr('단위 크기'), g.unitSize, 1, 120)}
        {num(['titleGap'], tr('제목 간격'), g.titleGap, 0.1, 250)}
        {num(['keySize'], tr('범례 크기'), g.keySize, 1, 120)}
        {num(['strokeWidth'], tr('외곽선 굵기'), g.sw, 0.05, 10)}
        {num(['gridWidth'], tr('격자선 굵기'), g.gw, 0.05, 10)}
        {num(['hatchSpacing'], tr('무늬 간격'), g.spacing, 0.5, 150)}
      </Section>
    </>
  )
}
