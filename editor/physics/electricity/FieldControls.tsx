import { localizedSheet } from '../localized-sheet'
import { t as tr } from '../../../src/i18n/index'
import { DimensionProjection } from '../../properties/MeasurementFields'
import { Toggle } from '../../properties/DialFields'
import { Plus, Trash2 } from 'lucide-react'
import {
  resizeSymbolGrid,
  momentSheet,
  momentValues,
  addVector,
  addWire,
  fieldPart,
  removeFieldPart,
  withCharge,
} from '../../../src/physics/electricity/field-edit'
import { fieldLayout, fieldMotion, pointRadius } from '../../../src/physics/electricity/field-geometry'
import { scienceSheet } from '../../../src/science-edit'
import type { FieldAnchor, FieldDiagramMark, FieldWire } from '../../../src/physics/electricity/field-types'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { Path } from '../../model'

type Props = ScienceProps<FieldDiagramMark>
const kinds = {
  charge: tr('전하'),
  positive: tr('양전하'),
  negative: tr('음전하'),
  dot: tr('관측점'),
  into: tr('면 안쪽'),
  out: tr('면 바깥쪽'),
  hidden: tr('표기만'),
  sphere: tr('구체'),
}
const directions = {
  parallel: tr('평행 화살표'),
  moments: tr('자기 모멘트'),
  into: tr('면 안쪽 ×'),
  out: tr('면 바깥쪽 ●'),
  unknown: tr('방향 미표시'),
}

function Data({ mark, base, update }: Props) {
  return (
    <>
      {mark.points.length > 0 && (
        <Spreadsheet
          title={tr('전하와 관측점')}
          update={update}
          sheet={scienceSheet(
            mark.points,
            [...base, 'points'],
            [
              { key: 'id', name: 'ID', locked: true },
              { key: 'label', name: tr('표기'), optional: true },
              { key: 'x', name: 'X', numeric: true },
              { key: 'y', name: 'Y', numeric: true },
              { key: 'radius', name: tr('반지름'), optional: true, numeric: true },
            ],
          )}
        />
      )}
      {!!mark.vectors?.length && (
        <Spreadsheet
          title={tr('벡터')}
          update={update}
          sheet={scienceSheet(
            mark.vectors,
            [...base, 'vectors'],
            [
              { key: 'label', name: tr('표기'), optional: true },
              { key: 'angle', name: tr('방향 (°)'), numeric: true },
              { key: 'length', name: tr('길이'), numeric: true },
            ],
          )}
        />
      )}
      {(['xAxis', 'yAxis'] as const).map(
        (k) =>
          !!mark[k]?.ticks?.length && (
            <Spreadsheet
              key={k}
              title={tr('{0}축 눈금', k[0])}
              update={update}
              sheet={scienceSheet(
                mark[k]!.ticks!,
                [...base, k, 'ticks'],
                [
                  { key: 'at', name: tr('위치'), numeric: true },
                  { key: 'label', name: tr('문구'), optional: true },
                  { key: 'dx', name: tr('문구 X'), numeric: true, optional: true },
                  { key: 'dy', name: tr('문구 Y'), numeric: true, optional: true },
                ],
              )}
            />
          ),
      )}
      {!!mark.wires?.length && (
        <Spreadsheet
          title={tr('도선')}
          update={update}
          sheet={scienceSheet(
            mark.wires,
            [...base, 'wires'],
            [
              { key: 'id', name: 'ID', locked: true },
              { key: 'label', name: tr('표기'), optional: true },
              { key: 'thickness', name: tr('굵기'), optional: true, numeric: true },
            ],
          )}
        />
      )}
      {!!mark.regions?.length && (
        <Spreadsheet
          title={tr('영역')}
          update={update}
          sheet={scienceSheet(
            mark.regions,
            [...base, 'regions'],
            [
              { key: 'label', name: tr('표기'), optional: true },
              { key: 'x', name: 'X', numeric: true },
              { key: 'y', name: 'Y', numeric: true },
              { key: 'width', name: tr('폭'), numeric: true },
              { key: 'height', name: tr('높이'), numeric: true },
            ],
          )}
        />
      )}
      {mark.regions?.map(
        (r, i) =>
          r.direction === 'moments' && (
            <Spreadsheet
              key={i}
              title={tr('영역 {0} · 자기 모멘트 방향', (i + 1))}
              sheet={localizedSheet(momentSheet(r, [...base, 'regions', i]))}
              update={update}
            />
          ),
      )}
      {mark.regions?.some((r) => r.direction === 'moments') && (
        <p className="science-help px-4">
          {tr('위에서 아래로 각 행의 각도(°)를 입력하세요. 빈칸으로 지우면 원만 남습니다.')}
        </p>
      )}
      <p className="science-help px-4">
        {tr('좌표와 벡터 길이는 눈금 단위입니다. 반지름과 글자 크기는 인쇄 단위로 지정합니다.')}
      </p>
    </>
  )
}

function WireFields({ props, i }: { props: Props; i: number }) {
  const { mark, selectPart } = props,
    { text, num, set, toggle, optional, choose } = controls(props)
  const w = mark.wires![i],
    p = ['wires', i],
    ring = w.kind === 'loop',
    c = [...p, 'current']
  const fs = mark.fontSize ?? 26
  return (
    <Section name={tr('{0} 도선 {1}', (ring ? tr('원형') : tr('직선')), w.id)}>
      {text([...p, 'label'], tr('표기'))}
      {num([...p, 'thickness'], tr('굵기'), 5, 0.6, 20)}
      {choose([...p, 'surface'], tr('표면'), { tube: tr('외곽선'), metal: tr('금속 음영'), solid: tr('단색') })}
      {(!w.surface || w.surface === 'tube') && num([...p, 'rimWidth'], tr('외곽선 굵기'), 0.825, 0.1, 5)}
      {w.surface !== 'metal' &&
        optional(
          [...p, 'fill'],
          tr('도선 색'),
          { '#fff': tr('흰색'), '#ccc': tr('회색'), '#777': tr('진회색'), '#000': tr('검정') },
          tr('기본'),
        )}
      {ring ? (
        <>
          {num([...p, 'center', 'x'], tr('중심 X'), 0, -5, 5, 0.01)}
          {num([...p, 'center', 'y'], tr('중심 Y'), 0, -5, 5, 0.01)}
          {num([...p, 'radius'], tr('반지름'), 1, 0.01, 6, 0.01)}
          <Toggle
            label={tr('타원으로 투영')}
            checked={w.radiusY !== undefined}
            onChange={(on) => {
              const next = { ...w }
              if (on) next.radiusY = w.radius * 0.55
              else {
                delete next.radiusY
                delete next.rotation
              }
              set(p, next)
            }}
          />
          {w.radiusY !== undefined && (
            <>
              {num([...p, 'radiusY'], tr('세로 반지름'), 1, 0.01, 6, 0.01)}
              {num([...p, 'rotation'], tr('기울기 (°)'), 0, -180, 360)}
            </>
          )}
          {toggle([...p, 'half'], tr('뒤쪽 점선'))}
          {w.half && num([...p, 'halfStart'], tr('앞면 시작각 (°)'), 0, -180, 360)}
        </>
      ) : (
        <>
          {num([...p, 'from', 'x'], tr('시작 X'), 0, -5, 5, 0.01)}
          {num([...p, 'from', 'y'], tr('시작 Y'), 0, -5, 5, 0.01)}
          {num([...p, 'to', 'x'], tr('끝 X'), 0, -5, 5, 0.01)}
          {num([...p, 'to', 'y'], tr('끝 Y'), 0, -5, 5, 0.01)}
        </>
      )}
      <Toggle
        label={tr('전류 표시')}
        checked={!!w.current}
        onChange={(show) => {
          const next = { ...w }
          if (show) next.current = { label: '*I*_0' }
          else delete next.current
          set(p, next)
        }}
      />
      {w.current && (
        <>
          {text([...c, 'label'], tr('전류 표기'))}
          {toggle([...c, 'reverse'], tr('전류 반전'))}
          {num([...c, 'at'], ring ? tr('위치각 (°)') : tr('위치'), ring ? 60 : 0.5, 0, ring ? 360 : 1, ring ? 0.1 : 0.01)}
          {num([...c, 'offset'], tr('도선과 간격'), 12, -80, 80)}
          {num([...c, 'length'], tr('화살표 길이'), fs * 1.8, 2, 150)}
        </>
      )}
      <div className="science-row">
        <button className="remove" onClick={() => selectPart('', removeFieldPart(mark, 'wire:' + w.id))}>
          <Trash2 />
          {tr('도선 삭제')}
        </button>
      </div>
    </Section>
  )
}

function AxisFields({ props, axis }: { props: Props; axis: 'xAxis' | 'yAxis' }) {
  const { mark } = props,
    { text, num, set } = controls(props)
  const a = mark[axis]!,
    ticks = a.ticks ?? [],
    name = axis[0]
  return (
    <Section name={tr('{0}축', name)}>
      {text([axis, 'label'], tr('축 이름'), '*' + name + '*')}
      {num([axis, 'min'], tr('시작 좌표'), 0, -20, a.max - 0.05, 0.05)}
      {num([axis, 'max'], tr('끝 좌표'), 0, a.min + 0.05, 20, 0.05)}
      {num([axis, 'angle'], tr('축 방향 (°)'), axis === 'xAxis' ? 0 : 90, -180, 180)}
      <div className="science-row">
        <button
          onClick={() => set([axis, 'ticks'], [...ticks, { at: (ticks.at(-1)?.at ?? -1) + 1, label: '*d*' }])}
        >
          <Plus />
          {tr('눈금 추가')}
        </button>
      </div>
      {ticks.map((t, j) => (
        <Section key={j} name={t.at + ' · ' + (t.label || tr('눈금'))} open={false}>
          {num([axis, 'ticks', j, 'at'], tr('위치'), 0, -10, 10, 0.01)}
          {text([axis, 'ticks', j, 'label'], tr('문구'))}
          {num([axis, 'ticks', j, 'length'], tr('길이'), a.tickLength ?? 9, 0, 40)}
          <div className="science-row">
            <button
              className="remove"
              onClick={() =>
                set(
                  [axis, 'ticks'],
                  ticks.filter((_, k) => j !== k),
                )
              }
            >
              {tr('눈금 삭제')}
            </button>
          </div>
        </Section>
      ))}
    </Section>
  )
}

export function FieldControls(props: Props) {
  const { mark, dataTab, focusPart, selectPart } = props
  const { text, num, choose, set, change, toggle, optional, clear } = controls(props)
  if (dataTab) return <Data {...props} />
  const { points, vectors = [], regions = [], wires = [], guides = [], angles = [], fontSize = 26 } = mark
  const options: [string, string][] = []
  points.forEach((q) => options.push(['point:' + q.id, q.id + ' · ' + kinds[q.kind ?? 'charge']]))
  vectors.forEach((v, i) => options.push(['vectors:' + i, tr('벡터 {0} {1}', (i + 1), (v.label ?? ''))]))
  wires.forEach((w) => {
    options.push(['wire:' + w.id, tr('도선 {0}', w.id)])
    if (w.current) options.push(['current:' + w.id, tr('전류 {0}', w.id)])
  })
  regions.forEach((r, i) => options.push(['regions:' + i, tr('영역 {0} {1}', (i + 1), (r.label ?? ''))]))
  if (mark.xAxis) options.push(['xAxis', tr('x축')])
  if (mark.yAxis) options.push(['yAxis', tr('y축')])
  guides.forEach((_, i) => options.push(['guides:' + i, tr('보조선 {0}', (i + 1))]))
  angles.forEach((_, i) => options.push(['angles:' + i, tr('각도 {0}', (i + 1))]))
  const focus = focusPart ?? options[0]?.[0] ?? ''
  const sel = fieldPart(mark, focus)
  const q = sel?.kind === 'point' ? points[sel.i] : undefined
  function addPoint(dot: boolean) {
    const next = withCharge(mark, dot ? 'dot' : 'charge')
    selectPart('point:' + next.points.at(-1)!.id, next)
  }
  function conductor(kind: FieldWire['kind']) {
    const next = addWire(mark, kind)
    selectPart('wire:' + next.wires.at(-1)!.id, next)
  }
  function anchor(k: Path, name: string, a: FieldAnchor) {
    const ids = points.map((p): [string, string] => [p.id, p.label ?? p.id])
    return (
      <>
        <Pick
          label={name}
          options={[['', tr('좌표 지정')], ...ids]}
          value={typeof a === 'string' ? a : ''}
          change={(id) => {
            if (id) set(k, id)
            else {
              const { x, y } = fieldLayout(mark).plane.invert(fieldLayout(mark).resolve(a))
              set(k, { x, y })
            }
          }}
        />
        {typeof a !== 'string' && (
          <>
            {num([...k, 'x'], name + ' X', 0, -8, 8, 0.01)}
            {num([...k, 'y'], name + ' Y', 0, -8, 8, 0.01)}
          </>
        )}
      </>
    )
  }
  function remove(name: string) {
    return (
      <div className="science-row">
        <button className="remove" onClick={() => selectPart('', removeFieldPart(mark, focus))}>
          <Trash2 />
          {tr('{0} 삭제', name)}
        </button>
      </div>
    )
  }
  function detail() {
    if (!sel) return null
    const i = sel.i ?? 0
    switch (sel.kind) {
      case 'wire':
      case 'current':
        return <WireFields props={props} i={i} />
      case 'xAxis':
      case 'yAxis':
        return <AxisFields props={props} axis={sel.kind} />
      case 'point': {
        const p = points[i],
          k = ['points', i]
        const r = pointRadius(mark, p)
        return (
          <Section name={tr('지점 {0}', p.id)}>
            {text([...k, 'label'], tr('표기'))}
            {choose([...k, 'kind'], tr('기호'), kinds)}
            {choose(
              [...k, 'motion'],
              tr('이동 범위'),
              { free: tr('평면'), x: tr('x축 방향'), y: tr('y축 방향') },
              fieldMotion(mark, p),
            )}
            {num([...k, 'x'], 'X', 0, -10, 10, 0.01)}
            {num([...k, 'y'], 'Y', 0, -10, 10, 0.01)}
            {num([...k, 'radius'], tr('반지름'), r, 0.5, 80)}
            <Toggle
              label={tr('점선 테두리')}
              checked={!!p.dash}
              onChange={(on) => {
                const next = { ...p }
                if (on) next.dash = [4, 2]
                else delete next.dash
                set(k, next)
              }}
            />
            <Section name={tr('글자 배치')} open={false}>
              {num([...k, 'dx'], tr('가로 보정'), 0, -100, 100)}
              {num([...k, 'dy'], tr('세로 보정'), -r - fontSize * 0.63, -100, 100)}
              <Toggle
                label={tr('글자 뒤 선 가리기')}
                checked={!!p.haloWidth}
                onChange={(on) => {
                  const next = { ...p }
                  if (on) next.haloWidth = 4
                  else delete next.haloWidth
                  set(k, next)
                }}
              />
              {text([...k, 'second', 'label'], tr('추가 표기'))}
              {p.second && (
                <>
                  {num([...k, 'second', 'dx'], tr('추가 X'))}
                  {num([...k, 'second', 'dy'], tr('추가 Y'), r + fontSize * 0.63)}
                </>
              )}
            </Section>
            {remove(tr('지점'))}
          </Section>
        )
      }
      case 'vectors': {
        const v = vectors[i],
          k = ['vectors', i]
        return (
          <Section name={tr('벡터 {0}', (i + 1))}>
            {anchor([...k, 'from'], tr('시작점'), v.from)}
            {text([...k, 'label'], tr('표기'))}
            {num([...k, 'angle'], tr('방향 (°)'), 0, 0, 360)}
            {num([...k, 'length'], tr('길이'), 1, 0.02, 10, 0.01)}
            {num([...k, 'strokeWidth'], tr('두께'), v.ripple ? 1 : 2.2, 0.2, 10)}
            {num([...k, 'headSize'], tr('화살촉 크기'), fontSize * 0.47, 0.1, 110)}
            <Toggle
              label={tr('빛의 물결 표시')}
              checked={!!v.ripple}
              onChange={(on) =>
                on ? set([...k, 'ripple'], { cycles: 4, amplitude: fontSize * 0.14 }) : clear([...k, 'ripple'])
              }
            />
            {v.ripple && (
              <>
                {num([...k, 'ripple', 'cycles'], tr('물결 수'), 4, 1, 128, 1)}
                {num([...k, 'ripple', 'amplitude'], tr('진폭'), fontSize * 0.14, 0.1, 120)}
              </>
            )}
            <Toggle
              label={tr('입자 경로')}
              checked={!!v.trail}
              onChange={(on) =>
                on ? set([...k, 'trail'], { back: v.length, forward: v.length * 2 }) : clear([...k, 'trail'])
              }
            />
            {v.trail && (
              <>
                {num([...k, 'trail', 'back'], tr('뒤쪽 거리'), v.length, 0, 20, 0.01)}
                {num([...k, 'trail', 'forward'], tr('앞쪽 거리'), v.length * 2, 0, 20, 0.01)}
                {num([...k, 'trail', 'strokeWidth'], tr('경로 굵기'), 1.48, 0.1, 10)}
              </>
            )}
            <Toggle
              label={tr('각도 표시')}
              checked={v.reference !== undefined}
              onChange={(on) => {
                const next = { ...v }
                if (on) {
                  next.reference = 0
                  next.angleLabel ??= 'auto'
                } else delete next.reference
                set(k, next)
              }}
            />
            {v.reference !== undefined && (
              <>
                {num([...k, 'reference'], tr('기준 방향 (°)'), 0, 0, 360)}
                {text([...k, 'angleLabel'], tr('각도 문구'))}
                {num([...k, 'angleRadius'], tr('호 반경'), fontSize * 1.15, 1, 150)}
              </>
            )}
            {remove(tr('벡터'))}
          </Section>
        )
      }
      case 'regions': {
        const k = ['regions', i],
          r = regions[i],
          mode = r.direction
        const w = r.columns ?? 3,
          h = r.rows ?? 3
        const grid = (columns: number, rows: number) =>
          set(k, { ...r, columns, rows, moments: momentValues(r, columns, rows) }, true)
        const angle = r.angle ?? 90
        return (
          <Section name={tr('자기장 영역 {0}', (i + 1))}>
            {text([...k, 'label'], tr('표기'))}
            {choose([...k, 'direction'], tr('방향'), directions, 'unknown')}
            <Pick
              label={tr('영역 모양')}
              value={!r.sector ? 'frame' : (r.sector.sweep ?? 360) === 360 ? 'circle' : 'sector'}
              options={[
                ['frame', tr('사각형')],
                ['circle', tr('원·타원')],
                ['sector', tr('부채꼴')],
              ]}
              change={(v) =>
                v === 'frame'
                  ? clear([...k, 'sector'])
                  : set([...k, 'sector'], { start: r.sector?.start ?? 0, sweep: v === 'circle' ? 360 : 90 })
              }
            />
            {r.sector && (r.sector.sweep ?? 360) < 360 && (
              <>
                {num([...k, 'sector', 'start'], tr('시작 방향'), 0, -360, 360)}
                {num([...k, 'sector', 'sweep'], tr('중심각'), 90, 0.1, 359.9)}
              </>
            )}
            {choose([...k, 'border'], tr('테두리'), {
              dash: tr('긴 점선'),
              dot: tr('짧은 점선'),
              solid: tr('실선'),
              none: tr('없음'),
            })}
            {optional([...k, 'fill'], tr('영역 색'), { '#eee': tr('옅은 회색'), '#ccc': tr('회색'), '#b3b3b3': tr('진한 회색') })}
            {mode === 'parallel' && (
              <>
                <p className="science-help">{tr('화살촉을 끌어 모든 화살표를 돌리세요. 클릭하면 방향이 반전됩니다.')}</p>
                {num([...k, 'columns'], tr('화살표 수'), 4, 1, 40, 1)}
                {num([...k, 'angle'], tr('방향 °'), 90, -360, 360, 1)}
                {num([...k, 'symbolSize'], tr('화살촉 크기'), fontSize * 0.46, 0.5, 90)}
                {num([...k, 'symbolStrokeWidth'], tr('화살표 굵기'), 1.6, 0.1, 20)}
              </>
            )}
            {mode === 'moments' && (
              <>
                <p className="science-help">
                  {tr('원 안을 끌어 방향을 정하고 클릭해서 화살표를 숨기거나 표시하세요. 데이터 탭에서 각도를 붙여넣을 수 있습니다.')}
                </p>
                <Numeric name={tr('열 수')} bounds={[1, 40, 1]} value={w} change={(n) => grid(n, h)} />
                <Numeric name={tr('행 수')} bounds={[1, 40, 1]} value={h} change={(n) => grid(w, n)} />
                {num([...k, 'angle'], tr('기준 방향 °'), 90, -360, 360, 1)}
                <div className="science-row">
                  <button onClick={() => set([...k, 'moments'], Array(w * h).fill(angle))}>{tr('모두 정렬')}</button>
                  <button
                    onClick={() =>
                      set(
                        [...k, 'moments'],
                        momentValues(r).map((v) => (v == null ? v : (v + 180) % 360)),
                      )
                    }
                  >
                    {tr('모두 반전')}
                  </button>
                  <button onClick={() => set([...k, 'moments'], Array(w * h).fill(null))}>{tr('비우기')}</button>
                </div>
                {optional(
                  [...k, 'momentFill'],
                  tr('원 내부'),
                  { white: tr('흰색'), '#eee': tr('옅은 회색'), '#ccc': tr('회색'), '#999': tr('진한 회색') },
                  tr('기본'),
                )}
                {num([...k, 'symbolSize'], tr('원 지름'), fontSize * 0.91, 1, 120)}
                {num([...k, 'symbolStrokeWidth'], tr('원과 화살표 굵기'), 1.3, 0.1, 12)}
              </>
            )}
            {num([...k, 'x'], tr('영역 X'), 0, -12, 12, 0.01)}
            {num([...k, 'y'], tr('영역 Y'), 0, -12, 12, 0.01)}
            {num([...k, 'width'], tr('폭'), 2, 0.01, 12, 0.01)}
            {num([...k, 'height'], tr('높이'), 2, 0.01, 12, 0.01)}
            {(mode === 'into' || mode === 'out') && (
              <>
                <Numeric
                  name={tr('기호 열')}
                  value={r.columns ?? 2}
                  bounds={[1, 40, 1]}
                  change={(n) => set(k, resizeSymbolGrid(r, n, r.rows ?? 2), true)}
                />
                <Numeric
                  name={tr('기호 행')}
                  value={r.rows ?? 2}
                  bounds={[1, 40, 1]}
                  change={(n) => set(k, resizeSymbolGrid(r, r.columns ?? 2, n), true)}
                />
                <p className="science-help">
                  {tr('기호를 클릭하면 해당 칸을 비웁니다. 빈 점선을 클릭하면 다시 표시합니다.')}
                </p>
                {!!r.hiddenSymbols?.length && (
                  <div className="science-row">
                    <button onClick={() => set([...k, 'hiddenSymbols'], [])}>
                      {tr('숨긴 기호 {0}개 복원', r.hiddenSymbols.length)}
                    </button>
                  </div>
                )}
                {num([...k, 'topInset'], tr('위쪽 여백'), r.insetY ?? 0.25, 0, 0.95, 0.001)}
                {num([...k, 'symbolSize'], tr('기호 크기'), fontSize * 0.41, 1, 40)}
              </>
            )}
            {mode && mode !== 'unknown' && (
              <>
                {num(
                  [...k, 'insetX'],
                  mode === 'parallel' ? tr('양 끝 여백') : tr('좌우 여백'),
                  mode === 'parallel' ? 0.125 : mode === 'moments' ? 0.16 : 0.25,
                  0,
                  0.49,
                  0.001,
                )}
                {mode !== 'parallel' &&
                  num([...k, 'insetY'], tr('상하 여백'), mode === 'moments' ? 0.16 : 0.25, 0, 0.49, 0.001)}
              </>
            )}
            {remove(tr('영역'))}
          </Section>
        )
      }
      case 'angles':
      case 'guides': {
        const a = mark[sel.kind]![i],
          k = [sel.kind, i]
        return (
          <Section name={tr('보조 표시 {0}', (i + 1))}>
            {'vertex' in a ? (
              <>
                {anchor([...k, 'vertex'], tr('꼭짓점'), a.vertex)}
                {num([...k, 'radius'], tr('호 반경'), 20, 1, 200)}
                {toggle([...k, 'square'], tr('직각'))}
              </>
            ) : (
              <>
                {choose([...k, 'kind'], tr('종류'), {
                  line: tr('직선'),
                  arrow: tr('화살표'),
                  double: tr('양방향'),
                  dimension: tr('치수선'),
                })}
                {a.kind === 'dimension' ? (
                  <>
                    <DimensionProjection
                      fields={controls(props)}
                      fs={fontSize}
                      p={k}
                      g={a}
                      a={fieldLayout(mark).resolve(a.from)}
                      b={fieldLayout(mark).resolve(a.to)}
                    />
                  </>
                ) : (
                  num([...k, 'bend'], tr('휘어짐'), 0, -80, 80)
                )}
              </>
            )}
            {anchor([...k, 'from'], tr('시작점'), a.from)}
            {anchor([...k, 'to'], tr('끝점'), a.to)}
            {text([...k, 'label'], tr('표기'))}
            {remove(tr('보조 표시'))}
          </Section>
        )
      }
    }
  }
  const start = q?.id ?? points[0]?.id ?? { x: 0, y: 0 }
  const end = points.find((p) => p.id !== start)?.id ?? { x: 1, y: 0 }
  function display(key: 'xAxis' | 'yAxis' | 'grid' | 'snap', name: string, value: unknown) {
    return (
      <Toggle
        label={name}
        checked={mark[key] !== undefined}
        onChange={(on) => {
          if (on) set([key], value)
          else {
            const next = { ...mark }
            delete next[key]
            change(next)
          }
        }}
      />
    )
  }
  return (
    <>
      <Section name={tr('전기장과 자기장')}>
        <p className="science-help">
          {tr('전하와 관측점을 끌어 위치를 바꾸세요. 화살촉으로 벡터의 길이와 방향을, 도선 양 끝으로 기울기를 조절합니다.')}
        </p>
        {!!options.length && (
          <Pick label={tr('선택')} value={focus} options={options} change={(key) => selectPart(key)} />
        )}
        <div className="science-row">
          <button onClick={() => addPoint(false)}>
            <Plus />
            {tr('전하')}
          </button>
          <button onClick={() => addPoint(true)}>
            <Plus />
            {tr('관측점')}
          </button>
          <button onClick={() => selectPart('vectors:' + vectors.length, addVector(mark, start))}>
            <Plus />
            {tr('벡터')}
          </button>
        </div>
      </Section>
      {detail()}
      <Section name={tr('도선과 영역')}>
        <div className="science-row">
          <button onClick={() => conductor('straight')}>
            <Plus />
            {tr('직선 도선')}
          </button>
          <button onClick={() => conductor('loop')}>
            <Plus />
            {tr('원형 도선')}
          </button>
          <button
            onClick={() =>
              selectPart('regions:' + regions.length, {
                ...mark,
                regions: [...regions, { x: -1, y: -1, width: 2, height: 2, direction: 'into' }],
              })
            }
          >
            <Plus />
            {tr('자기장 영역')}
          </button>
        </div>
        <div className="science-row">
          <button
            onClick={() =>
              selectPart('regions:' + regions.length, {
                ...mark,
                regions: [
                  ...regions,
                  { x: -1.5, y: -1, width: 3, height: 2, direction: 'parallel', border: 'none', columns: 5 },
                ],
              })
            }
          >
            <Plus />
            {tr('균일한 장')}
          </button>
          <button
            onClick={() =>
              selectPart('regions:' + regions.length, {
                ...mark,
                regions: [
                  ...regions,
                  { x: -1, y: -1, width: 2, height: 2, direction: 'moments', border: 'none', fill: '#eee' },
                ],
              })
            }
          >
            <Plus />
            {tr('자기 모멘트')}
          </button>
        </div>
      </Section>
      <Section name={tr('좌표와 보조선')}>
        {num(['unit'], tr('눈금 간격'), 60, 5, 300)}
        {display('snap', tr('눈금 맞춤'), 0.25)}
        {mark.snap && num(['snap'], tr('이동 간격'), 0.25, 0.01, 2, 0.01)}
        {display('xAxis', tr('x축'), { min: -2.5, max: 2.5 })}
        {display('yAxis', tr('y축'), { min: -1.5, max: 2.5 })}
        {display('grid', tr('격자'), { left: -2.2, right: 2.2, top: 2.2, bottom: -1.2 })}
        {mark.grid && (
          <>
            {num(['grid', 'left'], tr('왼쪽'), -2, -10, mark.grid.right - 0.1)}
            {num(['grid', 'right'], tr('오른쪽'), 2, mark.grid.left + 0.1, 10)}
            {num(['grid', 'bottom'], tr('아래'), -2, -10, mark.grid.top - 0.1)}
            {num(['grid', 'top'], tr('위'), 2, mark.grid.bottom + 0.1, 10)}
          </>
        )}
        <div className="science-row">
          <button
            onClick={() =>
              selectPart('guides:' + guides.length, {
                ...mark,
                guides: [...guides, { from: start, to: end, dash: [4, 3] }],
              })
            }
          >
            <Plus />
            {tr('보조선')}
          </button>
          <button
            onClick={() =>
              selectPart('angles:' + angles.length, {
                ...mark,
                angles: [...angles, { vertex: start, from: end, to: { x: 1, y: 1 }, radius: 24, label: 'auto' }],
              })
            }
          >
            <Plus />
            {tr('각도')}
          </button>
        </div>
      </Section>
      <Section name={tr('배치와 인쇄')} open={false}>
        {num(['x'], tr('원점 X'))}
        {num(['y'], tr('원점 Y'))}
        {num(['fontSize'], tr('글자 크기'), 26, 1, 80)}
        {num(['strokeWidth'], tr('선 두께'), 1.2, 0.1, 8)}
      </Section>
    </>
  )
}
