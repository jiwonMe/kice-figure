import { t } from '../../src/i18n/index'
import type { ReactNode } from 'react'
import { dimensionBaseline, reprojectDimension, type DimensionAxis } from '../../src/graphics/diagram-dimension'
import type { DiagramPoint as Point, DiagramGuide, DiagramAngleGuide } from '../../src/graphics/diagram-types'
import type { CommonFields } from './OffsetFields'
import { Toggle } from './DialFields'
import { ArrowLeftRight, AlignHorizontalJustifyCenter } from 'lucide-react'
import type { Path } from '../model'
import { periodicGuide } from '../../src/drawing/guide-geometry'
import { flipArc, lengthArc, settleArc } from '../../src/drawing/length-arc'
import { Numeric } from './PropertyControls'
import { Pick } from './ScienceFields'

export function DimensionProjection({
  fields,
  fs,
  p,
  g,
  a,
  b,
  title = t('치수선 위치'),
}: {
  fields: CommonFields
  fs: number
  p: Path
  g: DiagramGuide<unknown>
  a: Point
  b: Point
  title?: string
}) {
  const { set, num } = fields
  return (
    <>
      <Pick
        label={t('치수선 방향')}
        value={g.axis ?? 'x'}
        options={[
          ['x', t('가로')],
          ['y', t('세로')],
          ['aligned', t('두 점과 평행')],
        ]}
        change={(axis) => set(p, reprojectDimension(a, b, g, axis as DimensionAxis, fs))}
      />
      {g.axis === 'aligned' && (
        <p className="science-help">{t('치수선을 끌어 간격을 조절하세요. 음수를 입력하면 반대쪽에 표시됩니다.')}</p>
      )}
      {num([...p, 'baseline'], title, dimensionBaseline(a, b, g, fs), -10000, 10000)}
    </>
  )
}
/** The height is shown without its sign. The side has its own button. */
function ArcHeight({
  fields: { set },
  fs,
  p,
  g,
  a,
  b,
}: {
  fields: CommonFields
  fs: number
  p: Path
  g: DiagramGuide<unknown>
  a: Point
  b: Point
}) {
  const { bend, side } = lengthArc(g, a, b, fs)
  return (
    <>
      <Numeric
        name={t('호 높이')}
        value={Math.round(Math.abs(bend) * 100) / 100}
        bounds={[0.5, 2000, 0.1]}
        change={(v, merge) => set([...p, 'bend'], side * v, merge ?? true)}
      />
      <div className="science-row">
        <button onClick={() => set(p, flipArc(g))}>{t('반대쪽으로')}</button>
        {!!g.bend && (
          <button
            data-ui-hint="" aria-description={t('글자 크기와 변의 길이에 맞춘 높이로 되돌리기')}
            onClick={() => set(p, settleArc(g))}
          >
            {t('높이 자동')}
          </button>
        )}
      </div>
    </>
  )
}
type Measurement<T> = DiagramGuide<T> | DiagramAngleGuide<T>
type FieldProps<T> = {
  value: Measurement<T>
  p: Path
  fs: number
  fields: CommonFields
  ids: [string, string][]
  position: (a: T) => Point
  extra?: (q: T, p: Path) => ReactNode
  anchorEditor?: (q: T, p: Path, label: string) => ReactNode
}
export function MeasurementFields<T>({
  value: g,
  p,
  fs,
  fields,
  ids,
  position,
  extra,
  anchorEditor,
}: FieldProps<T>) {
  const { set, num, text, choose, toggle, clear } = fields
  const a = position(g.from),
    b = position(g.to)
  const endpoint = (q: T, k: string, label: string) => {
    if (anchorEditor) return anchorEditor(q, [...p, k], label)
    const path = [...p, k],
      pos = position(q),
      free = typeof q === 'object' && q && 'x' in q && 'y' in q
    return (
      <>
        <Pick
          label={label}
          value={typeof q === 'string' ? '@' + q : free ? '' : 'link'}
          options={[
            ['', t('직접 배치')],
            ...(!free && typeof q !== 'string' ? [['link', t('도형에 연결됨')] as [string, string]] : []),
            ...ids.map(([id, name]): [string, string] => ['@' + id, name]),
          ]}
          change={(s) => set(path, s ? s.slice(1) : pos)}
        />
        {extra?.(q, path)}
        {free && (
          <>
            {num([...path, 'x'], label + ' X')}
            {num([...path, 'y'], label + ' Y')}
          </>
        )}
      </>
    )
  }
  return (
    <>
      {'vertex' in g ? (
        <>
          {num([...p, 'radius'], t('반지름'), g.radius, 0.5, 300)}
          {toggle([...p, 'square'], t('직각 표시'))}
          {num([...p, 'haloWidth'], t('글자 흰 테두리'), 0, 0, 16)}
          {endpoint(g.vertex, 'vertex', t('꼭짓점'))}
        </>
      ) : (
        <>
          {choose([...p, 'kind'], t('선 모양'), {
            line: t('선분'),
            arrow: t('화살표'),
            double: t('양쪽 화살표'),
            spring: t('용수철'),
            wave: t('물결선'),
            dimension: t('치수선'),
            lengthArc: t('길이 호'),
          })}
          {g.kind === 'dimension' ? (
            <>
              <DimensionProjection {...{ fields, fs, p, g, a, b }} />
              <div className="science-row">
                <button
                  data-ui-hint="" aria-description={t('치수선을 두 점 사이에 놓고 연장선 없애기')}
                  onClick={() => {
                    const axis = a.x === b.x ? 'y' : a.y === b.y ? 'x' : 'aligned'
                    set(p, {
                      ...g,
                      axis,
                      baseline: axis === 'y' ? a.x : axis === 'x' ? a.y : 0,
                      extension: 0,
                    })
                  }}
                >
                  <ArrowLeftRight />
                  {t('두 점 사이')}
                </button>
                {g.label && (
                  <button
                    data-ui-hint="" aria-description={t('표기를 치수선의 가운데로 옮기고 글자 뒤를 비우기')}
                    onClick={() => set(p, { ...g, dx: 0, dy: 0, gap: g.gap ?? g.fontSize ?? fs })}
                  >
                    <AlignHorizontalJustifyCenter />
                    {t('표기 가운데')}
                  </button>
                )}
              </div>
              {num([...p, 'extension'], t('연장 길이'), fs * 0.25, 0, 300)}
              {g.label && (
                <Toggle
                  label={t('표기 뒤 치수선 끊기')}
                  checked={!!g.gap}
                  onChange={(v) => (v ? set([...p, 'gap'], g.fontSize ?? fs) : clear([...p, 'gap']))}
                />
              )}
              {g.gap && num([...p, 'gap'], t('비울 길이'), fs, 0.1, 250)}
            </>
          ) : g.kind === 'lengthArc' ? (
            <ArcHeight {...{ fields, fs, p, g, a, b }} />
          ) : periodicGuide(g) ? (
            <>
              {num(
                [...p, 'coils'],
                g.kind === 'wave' ? t('파동 수') : t('감은 횟수'),
                g.kind === 'wave' ? 4 : 7,
                1,
                128,
                1,
              )}
              {num([...p, 'radius'], g.kind === 'wave' ? t('진폭') : t('용수철 반지름'), fs * 0.5, 0.05, 500)}
              {num([...p, 'lead'], t('양 끝 직선 길이'), g.kind === 'wave' ? 0 : (fs * 2) / 3, 0, 1000)}
              {toggle([...p, 'invert'], t('반대쪽부터 시작'))}
              <p className="science-help">
                {t('가운데 손잡이를 위아래로 끌어 폭을, 숫자를 좌우로 끌어 반복 횟수를 바꾸세요.')}
              </p>
            </>
          ) : (
            !('wave' in g && g.wave && g.kind !== 'double') && (
              <>
                {num([...p, 'bend'], t('휘어짐'), 0, -2000, 2000)}
                {!!g.bend && (
                  <div className="science-row">
                    <button onClick={() => clear([...p, 'bend'])}>{t('직선으로')}</button>
                    <button onClick={() => set([...p, 'bend'], -g.bend!)}>{t('반대로 휘기')}</button>
                  </div>
                )}
              </>
            )
          )}
          {(g.kind === 'arrow' || g.kind === 'double' || g.kind === 'dimension') &&
            num([...p, 'headSize'], t('화살촉 크기'), fs * (g.kind === 'dimension' ? 0.47 : 0.43), 0.5, 500)}
          {g.kind !== 'dimension' && text([...p, 'stroke'], t('선 색상'), '#000000')}
          <Toggle
            label={t('점선')}
            checked={!!g.dash}
            onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
          />
          {g.dash && (
            <div className="dash-pairs">
              {g.dash.map((n, i) =>
                num(
                  [...p, 'dash', i],
                  [t('선 길이'), t('공백'), t('짧은 선'), t('두 번째 공백')][i] ?? t('길이 {0}', (i + 1)),
                  n,
                  0.1,
                  500,
                ),
              )}
            </div>
          )}
          {num([...p, 'strokeWidth'], t('굵기'), 1, 0.1, 20)}
        </>
      )}
      {text([...p, 'label'], t('표기'))}
      {g.label && (
        <details className="science-detail">
          <summary>{t('표기 위치와 크기')}</summary>
          {num([...p, 'fontSize'], t('글자 크기'), fs, 1, 120)}
          {num(
            [...p, 'dx'],
            t('가로 이동'),
            'kind' in g && g.kind === 'dimension' && g.axis === 'y' ? -(g.fontSize ?? fs) : 0,
            -200,
            200,
          )}
          {num(
            [...p, 'dy'],
            t('세로 이동'),
            'kind' in g && g.kind === 'dimension' && (g.axis ?? 'x') === 'x' ? (g.fontSize ?? fs) * 0.85 : 0,
            -200,
            200,
          )}
        </details>
      )}
      {endpoint(g.from, 'from', t('시작점'))}
      {endpoint(g.to, 'to', t('끝점'))}
    </>
  )
}
