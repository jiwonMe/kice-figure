import { t } from '../../src/i18n/index'
import { primitiveOutline, patternOutline } from '../../src/drawing/primitive-outline'
import type { FigureMark } from '../../src/types'
import { PatternSwatches } from './PatternFields'
import { GradientEditor } from './GradientEditor'
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, type LucideIcon } from 'lucide-react'
import { type Path, type RecordNode, type Update, round } from '../model'
import { Numeric, Section, InspectorText } from '../properties/PropertyControls'
import { PaintField } from '../properties/PaintField'
import { Pick } from '../properties/ScienceFields'
import { highlight } from '../../src/graphics/diagram-guides'

const geometry = ['x', 'y', 'x2', 'y2', 'width', 'height', 'size', 'shape', 'cornerRadius', 'opacity']
const ink = [
  'fill',
  'fillOpacity',
  'stroke',
  'strokeOpacity',
  'strokeWidth',
  'strokeDash',
  'strokeDashOffset',
  'strokeCap',
  'strokeJoin',
]
const typography = [
  'text',
  'font',
  'fontStyle',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'lineBreak',
  'align',
  'baseline',
  'angle',
]
/** Only specialize self-contained marks. Keep the full encoding editor for
 * field, scale, signal and conditional channels and custom Vega settings. */
export function fixedPrimitive(m: RecordNode) {
  const enc = m.encode?.update
  if (!enc || m.from || m.anchor || Object.keys(m.encode).length !== 1) return false
  if (!['rect', 'symbol', 'text', 'rule'].includes(m.type)) return false
  if (
    !Object.keys(enc).every(
      (k) =>
        [...geometry, ...ink, ...typography].includes(k) &&
        enc[k] &&
        Object.hasOwn(enc[k], 'value') &&
        Object.keys(enc[k]).length === 1,
    )
  )
    return false
  if (['x', 'y'].some((k) => typeof enc[k]?.value !== 'number')) return false
  if (m.type === 'text')
    return typeof enc.text?.value === 'string' && typeof enc.fontSize?.value === 'number' && !enc.stroke
  if (
    m.type === 'symbol' &&
    (!(enc.size?.value > 0) ||
      ![
        'circle',
        'square',
        'diamond',
        'cross',
        'triangle',
        'triangle-up',
        'triangle-down',
        'triangle-right',
        'triangle-left',
      ].includes(enc.shape?.value ?? 'circle'))
  )
    return false
  if (m.type === 'rect' && (!enc.width || !enc.height || enc.x2 || enc.y2)) return false
  if (m.type === 'rule' && (!enc.x2 || !enc.y2)) return false
  if (
    enc.fill &&
    typeof enc.fill.value !== 'string' &&
    !(['linear', 'radial'].includes(enc.fill.value?.gradient) && enc.fill.value.stops?.length >= 2)
  )
    return false
  return !enc.stroke || typeof enc.stroke.value === 'string'
}

const segment = (buttons: [string, LucideIcon, boolean, () => void][]) => (
  <div className="format-group">
    {buttons.map(([label, Icon, pressed, run]) => (
      <button key={label} data-ui-hint="" aria-label={label} aria-pressed={pressed} onClick={run}>
        <Icon />
      </button>
    ))}
  </div>
)
const large: [number, number, number] = [-100000, 100000, 0.1]
const unit: [number, number, number] = [0, 1, 0.01]
const length: [number, number, number] = [0.1, 100000, 0.1]
const shapes: [string, string][] = [
  ['circle', t('원')],
  ['square', t('정사각형')],
  ['diamond', t('마름모')],
  ['cross', t('십자')],
  ['triangle-up', t('삼각형 위')],
  ['triangle-down', t('삼각형 아래')],
  ['triangle-left', t('삼각형 왼쪽')],
  ['triangle-right', t('삼각형 오른쪽')],
]

export function PrimitiveControls({
  mark: m,
  base,
  update,
  selectPart,
}: {
  mark: RecordNode
  base: Path
  update: Update
  selectPart: (key: string, next?: FigureMark) => void
}) {
  const outline = primitiveOutline(m)
  const enc = m.encode.update
  const v = (k: string, fallback: any = 0) => enc[k]?.value ?? fallback
  const key = (k: string) => [...base, 'encode', 'update', k, 'value']
  const set = (k: string, val: unknown, merge?: string) => update([[key(k), val]], merge)
  const num = (k: string, name: string, fallback = 0, bounds = large) => (
    <Numeric
      name={name}
      value={v(k, fallback)}
      bounds={bounds}
      change={(value, merge) => set(k, value, merge ?? JSON.stringify(key(k)))}
    />
  )
  const paint = (k: string, name: string, color: string) => (
    <PaintField
      name={name}
      value={v(k, color)}
      change={(value, merge) => set(k, value, merge ?? JSON.stringify(key(k)))}
    />
  )
  const text = m.type === 'text',
    symbol = m.type === 'symbol',
    box = m.type === 'rect',
    line = m.type === 'rule'
  const r = Math.sqrt(v('size')) / 2
  const dash: number[] = v('strokeDash', [])
  const fill = v('fill', 'transparent')
  const radial = fill?.gradient === 'radial'
  const opacity = v('fillOpacity', 1)
  const fillMode = opacity === 0 || fill === 'transparent' || fill === 'none' ? 'none' : (fill.gradient ?? 'solid')
  const style = (mode: string) => {
    if (mode === fillMode) return
    const colors = fill.stops
    const color =
      mode === 'linear'
        ? {
            gradient: 'linear',
            x1: 0,
            y1: 0.5,
            x2: 1,
            y2: 0.5,
            stops: colors ?? [
              { offset: 0, color: '#ffffff' },
              { offset: 1, color: fill === 'transparent' || fill === 'none' ? '#555555' : fill },
            ],
          }
        : mode === 'radial'
          ? { ...highlight, ...(colors && { stops: colors }) }
          : mode === 'solid' && (colors || fill === 'transparent' || fill === 'none')
            ? '#d9d9d9'
            : fill
    update([
      [key('fill'), color],
      [key('fillOpacity'), mode === 'none' ? 0 : opacity || 1],
    ])
  }
  const direction = (horizontal: boolean) =>
    set('fill', {
      ...fill,
      x1: horizontal ? 0 : 0.5,
      y1: horizontal ? 0.5 : 0,
      x2: horizontal ? 1 : 0.5,
      y2: horizontal ? 0.5 : 1,
    })
  const face = v('font', 'kice:gothic')
  const align = v('align', 'left')
  const bold = [600, 700, 800, 900, 'bold', 'bolder'].includes(v('fontWeight', 'normal'))
  const italic = v('fontStyle') === 'italic'
  const size = v('fontSize', 18)
  const cap = v('strokeCap', 'butt')
  return (
    <>
      <Section
        name={box ? t('위치와 크기') : line ? t('선의 양 끝점') : t('위치')}
        summary={
          box ? round(v('width', 80)) + ' × ' + round(v('height', 50)) : 'X ' + round(v('x')) + '  Y ' + round(v('y'))
        }
      >
        {num('x', line ? t('시작 X') : 'X')}
        {num('y', line ? t('시작 Y') : 'Y')}
        {box && (
          <>
            {num('width', t('너비'), 80, length)}
            {num('height', t('높이'), 50, length)}
            {num('cornerRadius', t('모서리 반경'), 0, [0, Math.min(v('width'), v('height')) / 2, 0.1])}
          </>
        )}
        {symbol && (
          <>
            <Pick
              label={t('모양')}
              value={v('shape', 'circle') === 'triangle' ? 'triangle-up' : v('shape', 'circle')}
              options={shapes}
              change={(s) => set('shape', s)}
            />
            <Numeric
              name={v('shape', 'circle') === 'circle' ? t('반지름') : t('반쪽 크기')}
              value={r}
              bounds={length}
              change={(n, k) => set('size', round(4 * n * n), k)}
            />
          </>
        )}
        {line && (
          <>
            {num('x2', t('끝 X'))}
            {num('y2', t('끝 Y'))}
          </>
        )}
        {text && num('angle', t('회전'), 0, [-360, 360, 0.1])}
        {num('opacity', t('불투명도'), 1, unit)}
      </Section>
      {text && (
        <Section name={t('텍스트')} summary={t('크기 {0}', round(size))}>
          <InspectorText
            name={t('내용')}
            value={v('text', '')}
            change={(s) => {
              const edits: import('../model').Change[] = [[key('text'), s]]
              if (s.includes('\n') && !enc.lineBreak) edits.push([key('lineBreak'), '\n'])
              update(edits, JSON.stringify(key('text')))
            }}
          />
          <Pick
            label={t('글꼴')}
            value={face}
            options={[
              ...(!['kice:gothic', 'kice:gothic-native', 'kice:serif', 'kice:math'].includes(face)
                ? [[face, face] as [string, string]]
                : []),
              ['kice:gothic', t('고딕')],
              ['kice:gothic-native', t('고딕 · 원폭')],
              ['kice:serif', t('명조')],
              ['kice:math', t('수식')],
            ]}
            change={(s) => set('font', s)}
          />
          {num('fontSize', t('글자 크기'), 18, [0.5, 1000, 0.1])}
          {num('lineHeight', t('줄 높이'), Math.round(size * 1.2), length)}
          <div className="format-sets">
            {segment([
              [t('굵게'), Bold, bold, () => set('fontWeight', bold ? 'normal' : 'bold')],
              [t('기울임꼴'), Italic, italic, () => set('fontStyle', italic ? 'normal' : 'italic')],
            ])}
            {segment([
              [t('왼쪽 정렬'), AlignLeft, align === 'left', () => set('align', 'left')],
              [t('가운데 정렬'), AlignCenter, align === 'center', () => set('align', 'center')],
              [t('오른쪽 정렬'), AlignRight, align === 'right', () => set('align', 'right')],
            ])}
          </div>
          <Pick
            label={t('기준선')}
            value={v('baseline', 'alphabetic')}
            options={[
              ['top', t('위쪽')],
              ['middle', t('가운데')],
              ['alphabetic', t('글자 기준선')],
              ['bottom', t('아래쪽')],
            ]}
            change={(s) => set('baseline', s)}
          />
          {paint('fill', t('글자 색상'), '#222222')}
          <p className="science-help">
            {face === 'kice:gothic-native'
              ? t('원폭은 입력한 글자를 그대로 표시합니다. 첨자를 넣으려면 고딕을 선택하세요.')
              : t('글자를 더블클릭해 기호와 첨자를 넣을 수 있습니다.')}
          </p>
        </Section>
      )}
      {(box || symbol) && (
        <Section
          name={t('채우기')}
          summary={fillMode === 'none' ? t('없음') : fillMode === 'solid' ? fill : radial ? t('구형 명암') : t('선형')}
        >
          <div className="format-group fill-kinds">
            {(
              [
                ['none', t('없음')],
                ['solid', t('단색')],
                ['linear', t('선형')],
                ['radial', t('구형 명암')],
              ] as const
            ).map(([mode, name]) => (
              <button key={mode} aria-label={name} aria-pressed={fillMode === mode} onClick={() => style(mode)}>
                <i className={'fill-sample ' + mode} />
                {name}
              </button>
            ))}
          </div>
          {fillMode !== 'none' &&
            (fill.stops ? (
              <>
                <GradientEditor
                  value={fill.stops}
                  change={(stops, merge) => set('fill', { ...fill, stops }, merge)}
                />
                {radial ? (
                  <>
                    {(['x1', 'y1', 'r2'] as const).map((a) => (
                      <Numeric
                        key={a}
                        name={a === 'x1' ? t('광원 X') : a === 'y1' ? t('광원 Y') : t('명암 반경')}
                        value={fill[a] ?? 0.5}
                        bounds={a === 'r2' ? [0.01, 2, 0.01] : unit}
                        change={(val, merge) => update([[[...key('fill'), a], val]], merge)}
                      />
                    ))}
                  </>
                ) : (
                  <div className="gradient-direction">
                    <button onClick={() => direction(true)}>{t('가로 방향')}</button>
                    <button onClick={() => direction(false)}>{t('세로 방향')}</button>
                  </div>
                )}
              </>
            ) : (
              paint('fill', t('채우기'), '#d9d9d9')
            ))}
          {fillMode !== 'none' && num('fillOpacity', t('채움 불투명도'), 1, unit)}
          {outline?.shapes[0].closed && (
            <>
              <p className="science-help">{t('무늬를 선택하면 윤곽선과 무늬를 따로 편집할 수 있습니다.')}</p>
              <PatternSwatches
                onPick={(kind) => kind && selectPart('pattern:S1', patternOutline(outline, kind))}
              />
            </>
          )}
        </Section>
      )}
      {!text && (
        <Section
          name={t('선')}
          summary={
            v('stroke', 'none') === 'none'
              ? t('없음')
              : (dash.length ? t('점선') : t('실선')) + ' · ' + round(v('strokeWidth', 1))
          }
        >
          {outline && (
            <div className="science-row">
              <button
                onClick={() => selectPart('shapes:S1', outline)}
                data-ui-hint="" aria-description={t('점을 추가하거나 접선을 끌어 모양을 바꿉니다')}
              >
                {t('윤곽선으로 변환')}
              </button>
            </div>
          )}
          {paint('stroke', t('선 색상'), '#000000')}
          {num('strokeWidth', t('선 두께'), 1, [0, 100, 0.05])}
          <div className="format-group strokes">
            {(
              [
                [t('실선'), []],
                [t('점선'), [5, 4]],
                [t('짧은 점선'), [2, 2]],
                [t('일점쇄선'), [8, 3, 2, 3]],
              ] as [string, number[]][]
            ).map(([name, pattern]) => {
              const active = !pattern.length
                ? !dash.length
                : pattern.length === 4
                  ? dash.length > 2
                  : dash.length === 2 && (pattern[0] > 2 ? dash[0] > 2 : dash[0] <= 2)
              return (
                <button
                  key={name}
                  aria-pressed={active}
                  aria-label={name}
                  data-ui-hint=""
                  onClick={() => set('strokeDash', pattern)}
                >
                  <svg width="34" height="20">
                    <path
                      d="M0,10H34"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeDasharray={pattern.join(' ') || undefined}
                    />
                  </svg>
                </button>
              )
            })}
          </div>
          {dash.length > 0 && (
            <div className="dash-pairs">
              {dash.map((n, i) => (
                <Numeric
                  key={i}
                  name={[t('선 길이'), t('공백'), t('짧은 선'), t('두 번째 공백')][i] ?? t('간격 {0}', (i + 1))}
                  value={n}
                  bounds={[0.1, 500, 0.1]}
                  change={(next, k) =>
                    set(
                      'strokeDash',
                      dash.map((v, j) => (i === j ? next : v)),
                      k,
                    )
                  }
                />
              ))}
            </div>
          )}
          {dash.length > 0 && num('strokeDashOffset', t('점선 시작 위치'), 0, [-10000, 10000, 0.1])}
          {(line || dash.length > 0) && (
            <Pick
              label={t('끝 모양')}
              value={cap}
              options={[
                ['butt', t('평평하게')],
                ['round', t('둥글게')],
                ['square', t('네모로 연장')],
              ]}
              change={(v) => set('strokeCap', v)}
            />
          )}
          {num('strokeOpacity', t('선 불투명도'), 1, unit)}
        </Section>
      )}
    </>
  )
}
