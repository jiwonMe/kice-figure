import { t } from '../../src/i18n/index'
import { GradientEditor } from './GradientEditor'
import { PaintField } from '../properties/PaintField'
import { PatternFields } from './PatternFields'
import { contourColors, setContourColors } from '../../src/drawing/gradient'
import { Toggle } from '../properties/DialFields'
import { Copy, Plus, Trash2 } from 'lucide-react'
import type { ContourDrawingMark } from '../../src/drawing/contour-types'
import { contourLayout } from '../../src/drawing/contour-geometry'
import {
  addContour,
  contourPart,
  contourSheet,
  editContourKnot,
  insertContourPoint,
  removeContourPart,
  transformContour,
} from '../../src/drawing/contour-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { InspectorText, Numeric, Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'
import type { Path } from '../model'

const palette: Record<string, string> = {
  white: t('흰색'),
  '#eee': t('아주 밝은 회색'),
  '#ddd': t('밝은 회색'),
  '#bdbdbd': t('연회색'),
  '#999': t('회색'),
  '#777': t('진회색'),
  '#555': t('짙은 회색'),
  black: t('검정'),
}
export function ContourControls(props: ScienceProps<ContourDrawingMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props
  const fields = controls(props),
    { num, set, change, choose, toggle, clear } = fields
  const { shapes, fs } = contourLayout(m)
  const key = focusPart && contourPart(m, focusPart) ? focusPart : 'drawing'
  const { kind, i, j } = contourPart(m, key)!
  const { shape: s, center, width, height } = shapes[i]
  const p = ['shapes', i],
    focus = 'shapes:' + s.id,
    k = s.knots[j],
    at = [...p, 'knots', j]
  const options = shapes.map(({ shape: r }): [string, string] => [
    'shapes:' + r.id,
    r.title ? r.title + ' · ' + r.id : r.id,
  ])
  const points = s.knots.map((_, n): [string, string] => ['knots:' + i + ':' + n, t('{0}번 점', n + 1)])
  const add = (mode: Parameters<typeof addContour>[1]) => {
    const { next, key } = addContour(m, mode, i)
    selectPart(key, next)
  }
  const pattern = s.closed && (
    <PatternFields
      fields={fields}
      path={[...p, 'pattern']}
      value={s.pattern}
      radius={Math.hypot(width, height) / 2}
      editing={kind === 'pattern'}
      onEdit={() => selectPart('pattern:' + s.id)}
      onDone={() => selectPart(focus)}
      onPattern={(next) => {
        if (!next) return s.pattern && selectPart(focus, removeContourPart(m, 'pattern:' + s.id))
        set([...p, 'pattern'], next)
      }}
    />
  )
  const picker = (
    <Pick
      label={t('윤곽')}
      value={kind === 'drawing' && !dataTab ? 'drawing' : focus}
      options={dataTab ? options : [['drawing', t('삽화 전체')], ...options]}
      change={(v) => selectPart(v)}
    />
  )
  const extras = (
    <div className="science-row">
      <button onClick={() => add('line')}>
        <Plus />
        {t('곡선')}
      </button>
      <button onClick={() => add('box')}>
        <Plus />{t('면')}
      </button>
      <button onClick={() => add('ellipse')}>
        <Plus />
        {t('타원')}
      </button>
      {kind !== 'drawing' && (
        <button onClick={() => add('copy')}>
          <Copy />
          {t('복제')}
        </button>
      )}
    </div>
  )
  if (dataTab)
    return (
      <>
        {picker}
        {extras}
        <Spreadsheet title={s.title ?? s.id} sheet={contourSheet(s, [...base, ...p, 'knots'])} update={update} />
        <p className="science-help">
          {t('X와 Y는 점 위치입니다. 진입·출발 접선은 점에서 끝까지의 상대 거리입니다. 두 칸을 모두 비우면 해당 접선이 사라집니다.')}
        </p>
      </>
    )
  const pointPicker = (
    <Pick
      label={t('편집할 점')}
      value={kind === 'knots' ? key : focus}
      options={[[focus, t('윤곽 전체')], ...points]}
      change={(v) => selectPart(v)}
    />
  )
  function order(step: number) {
    const next = m.shapes.slice()
    next.splice(i + step, 0, ...next.splice(i, 1))
    change({ ...m, shapes: next })
  }
  function color(name: string, field: 'stroke' | 'fill' | 'endFill') {
    const value = s[field] ?? (field === 'stroke' ? 'black' : '')
    const options = Object.entries(palette)
    if (field !== 'stroke') options.unshift(['', t('없음')])
    if (value && !palette[value]) options.push([value, value])
    return (
      <Pick
        label={name}
        value={value}
        options={options}
        change={(v) => {
          if (v) return set([...p, field], v)
          if ((field === 'fill' || field === 'endFill') && s.endFill) {
            const next = removeContourPart(m, 'gradient:' + s.id)
            if (field === 'fill') delete next.shapes[i].fill
            return selectPart(focus, next)
          }
          clear([...p, field])
        }}
      />
    )
  }
  const optional = (path: Path, name: string, value?: string) => (
    <InspectorText
      key={path.join('/')}
      name={name}
      value={value ?? ''}
      change={(v) => (v.trim() ? set(path, v, true) : clear(path))}
    />
  )
  const transform = (sx: number, sy: number) => set(p, transformContour(s, center, sx, sy), true)
  function insert() {
    const next = m.shapes.slice()
    next[i] = insertContourPoint(s, j)
    selectPart('knots:' + i + ':' + (j + 1), { ...m, shapes: next })
  }
  return (
    <>
      <Section name={t('과학 삽화와 윤곽선')}>
        {picker}
        {extras}
      </Section>
      {kind === 'drawing' ? (
        <Section name={t('삽화 전체')}>
          <p className="science-help">
            {t('윤곽을 선택한 뒤 점과 접선을 끌어 형태를 바꾸세요. 선 위의 +를 누르면 형태를 유지하면서 새 점이 생깁니다.')}
          </p>
          {num(['x'], t('기준 X'))}
          {num(['y'], t('기준 Y'))}
          {num(['strokeWidth'], t('기본 굵기'), 1.1, 0, 20)}
          {num(['fontSize'], t('기본 글자 크기'), fs, 1, 100)}
        </Section>
      ) : kind === 'pattern' ? (
        <Section name={t('무늬 편집')} key={key}>
          {pattern}
        </Section>
      ) : kind === 'gradient' ? (
        <Section name={t('그라데이션')} key={key}>
          <p className="science-help">
            {t('선 끝을 돌려 색이 흐르는 방향을 바꿉니다. 방사형에서는 마름모를 끌어 가운데 색의 범위를 정합니다.')}
          </p>
          <Pick
            label={t('채우기 방식')}
            value={s.radialStart === undefined ? 'linear' : 'radial'}
            options={[
              ['linear', t('선형')],
              ['radial', t('방사형')],
            ]}
            change={(v) => (v === 'linear' ? clear([...p, 'radialStart']) : set([...p, 'radialStart'], 0.55))}
          />
          {s.radialStart !== undefined && s.closed && (
            <>
              {toggle([...p, 'followContour'], t('윤곽을 따라 채우기'))}
              {s.followContour && !shapes[i].follows && (
                <p className="science-help">
                  {t('가운데에서 한 방향으로 윤곽이 여러 번 만나는 형태라 타원형 음영을 사용합니다.')}
                </p>
              )}
            </>
          )}
          <GradientEditor
            value={contourColors(s)}
            change={(stops, merge) => update([[[...base, ...p], setContourColors(s, stops)]], merge)}
          />
          {s.radialStart !== undefined
            ? num([...p, 'radialStart'], t('가운데 색 범위'), 0.5, 0, 1, 0.001)
            : num([...p, 'angle'], t('그라데이션 각도 °'), -90, -360, 360)}
          <div className="science-row">
            <button onClick={() => selectPart(focus)}>{t('윤곽 편집')}</button>
            <button className="remove" onClick={() => selectPart(focus, removeContourPart(m, key))}>
              <Trash2 />
              {t('그라데이션 삭제')}
            </button>
          </div>
        </Section>
      ) : kind === 'knots' ? (
        <Section name={t('{0} · {1}번 점', (s.title ?? s.id), (j + 1))} key={key}>
          {pointPicker}
          {num([...at, 'x'], t('위치 X'))}
          {num([...at, 'y'], t('위치 Y'))}
          <div className="science-row">
            <button onClick={() => set(p, editContourKnot(s, j, 'smooth'))}>{t('곡선으로')}</button>
            <button onClick={() => set(p, editContourKnot(s, j, 'corner'))}>{t('접선 제거')}</button>
            {(s.closed || j < s.knots.length - 1) && (
              <button onClick={insert}>
                <Plus />
                {t('다음 중간점')}
              </button>
            )}
          </div>
          {k.in && k.out && (
            <Toggle
              label={t('양쪽 접선 연결')}
              checked={!!k.smooth}
              onChange={(v) => set(p, editContourKnot(s, j, v ? 'smooth' : 'free'))}
            />
          )}
          {(['in', 'out'] as const).map(
            (side) =>
              k[side] && (
                <details key={side} className="science-detail">
                  <summary>{t('{0} 접선', side === 'in' ? t('진입') : t('출발'))}</summary>
                  {num([...at, side, 'x'], t('상대 X'), 0, -500, 500)}
                  {num([...at, side, 'y'], t('상대 Y'), 0, -500, 500)}
                </details>
              ),
          )}
          <p className="science-help">{t('접선의 끝을 끌어 곡선을 바꾸세요. Shift를 누르면 15°씩 회전합니다.')}</p>
          <div className="science-row">
            <button
              className="remove"
              disabled={s.knots.length <= 2}
              onClick={() => selectPart(focus, removeContourPart(m, key))}
            >
              <Trash2 />{t('점 삭제')}
            </button>
          </div>
        </Section>
      ) : (
        <Section name={s.title ?? s.id} key={key}>
          {pointPicker}
          {optional([...p, 'title'], t('이름'), s.title)}
          {optional([...p, 'group'], t('그룹'), s.group)}
          {s.group && (
            <p className="science-help">
              {t('같은 그룹 이름을 가진 윤곽이 함께 움직입니다. 가운데 십자 손잡이는 이 윤곽만 옮깁니다.')}
            </p>
          )}
          {toggle([...p, 'closed'], t('닫힌 윤곽'))}
          {width > 0.01 && (
            <Numeric
              name={t('너비')}
              value={width}
              bounds={[0.01, 1800, 0.01]}
              change={(v) => transform(v / width, 1)}
            />
          )}
          {height > 0.01 && (
            <Numeric
              name={t('높이')}
              value={height}
              bounds={[0.01, 1200, 0.01]}
              change={(v) => transform(1, v / height)}
            />
          )}
          <div className="science-row">
            <button onClick={() => transform(-1, 1)}>{t('좌우 반전')}</button>
            <button onClick={() => transform(1, -1)}>{t('상하 반전')}</button>
            <button disabled={i >= m.shapes.length - 1} onClick={() => order(1)}>
              {t('앞으로')}
            </button>
            <button disabled={!i} onClick={() => order(-1)}>
              {t('뒤로')}
            </button>
          </div>
          {color(t('선 색'), 'stroke')}
          {num([...p, 'strokeWidth'], t('선 굵기'), m.strokeWidth ?? 1.1, 0, 20)}
          <Toggle
            label={t('점선')}
            checked={!!s.dash}
            onChange={(v) => (v ? set([...p, 'dash'], [5, 3]) : clear([...p, 'dash']))}
          />
          {s.dash && (
            <>
              {num([...p, 'dash', 0], t('점선 길이'), 5, 0.05, 120)}
              {s.dash.length > 1 && num([...p, 'dash', 1], t('점선 간격'), 3, 0.05, 120)}
              {num([...p, 'dashOffset'], t('점선 시작 위치'), 0, -200, 200)}
            </>
          )}
          {(!s.closed || s.dash) &&
            choose([...p, 'strokeCap'], t('선 끝 모양'), { round: t('둥글게'), butt: t('평평하게'), square: t('사각형') })}
          {s.knots.length >= 3 &&
            choose([...p, 'strokeJoin'], t('모서리 모양'), { round: t('둥글게'), miter: t('각지게'), bevel: t('깎기') })}
          {s.strokeOpacity !== undefined && num([...p, 'strokeOpacity'], t('선 불투명도'), 1, 0, 1, 0.01)}
          {color(t('채우기'), 'fill')}
          {s.fill && s.fillOpacity !== undefined && num([...p, 'fillOpacity'], t('채움 불투명도'), 1, 0, 1, 0.01)}
          {s.fill && (
            <PaintField
              name={t('면 색상')}
              value={s.fill}
              change={(fill, merge) => update([[[...base, ...p, 'fill'], fill]], merge)}
            />
          )}
          {s.fill && color(t('그라데이션 끝'), 'endFill')}
          {pattern}
          {s.closed && (!s.fill || !s.endFill) && (
            <div className="science-row">
              <button
                onClick={() =>
                  selectPart('gradient:' + s.id, {
                    ...m,
                    shapes: m.shapes.map((v, j) =>
                      i === j
                        ? { ...v, fill: v.fill ?? '#ffffff', endFill: v.endFill ?? '#777777', angle: v.angle ?? 0 }
                        : v,
                    ),
                  })
                }
              >
                {t('그라데이션 추가')}
              </button>
            </div>
          )}
          {s.fill && s.endFill && (
            <div className="science-row">
              <button onClick={() => selectPart('gradient:' + s.id)}>{t('그라데이션 편집')}</button>
            </div>
          )}
          {num([...p, 'opacity'], t('불투명도'), 1, 0, 1, 0.01)}
          <OffsetFields fields={fields} value={s.label} label={t('설명')} p={[...p, 'label']} fs={fs} leader />
          <div className="science-row">
            <button
              className="remove"
              disabled={m.shapes.length <= 1}
              onClick={() => selectPart('drawing', removeContourPart(m, key))}
            >
              <Trash2 />
              {t('윤곽 삭제')}
            </button>
          </div>
        </Section>
      )}
    </>
  )
}
