import { localizedSheet } from '../localized-sheet'
import { t as tr } from '../../../src/i18n/index'
import { DimensionProjection } from '../../properties/MeasurementFields'
import { Plus, Copy, Trash2, ArrowUpDown } from 'lucide-react'
import { Toggle } from '../../properties/DialFields'
import type { BenchAnchor, BenchKind, OpticalBenchMark } from '../../../src/physics/waves/bench-types'
import { benchLayout } from '../../../src/physics/waves/bench-geometry'
import { addBenchPart, benchPart, benchSheet, removeBenchPart } from '../../../src/physics/waves/bench-edit'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { Section } from '../../properties/PropertyControls'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { Path } from '../../model'
import { StripFields } from './FringeControls'
import { benchKinds } from './bench-handles'
import { formatSize } from '../../canvas/GripPrimitives'

type Props = ScienceProps<OpticalBenchMark>
export function BenchControls(props: Props) {
  const { mark: m, base, update, dataTab, selectPart, focusPart } = props
  if (dataTab)
    return (
      <>
        <Spreadsheet title={tr('광축과 부품')} sheet={localizedSheet(benchSheet(m, base))} update={update} />
        <p className="science-help">
          {tr('물체와 상의 높이는 위쪽이 양수입니다. 부품을 옮기면 연결된 치수와 광선도 이동합니다.')}
        </p>
      </>
    )
  const fields = controls(props)
  const { num, set, clear, text, toggle, choose, optional } = fields
  const layout = benchLayout(m),
    { parts, fs, construction: solution } = layout
  const c = m.construction
  const targets = (kind: BenchKind) =>
    m.parts.filter((t) => t.kind === kind).map((t): [string, string] => [t.id, t.id])
  const lenses = targets('lens'),
    objects = targets('object')
  const key = benchPart(m, focusPart ?? '') ? focusPart! : m.parts[0] ? 'parts:' + m.parts[0].id : 'axis'
  const { i, kind } = benchPart(m, key)!
  const options: [string, string][] = [['axis', tr('광축과 레일')]]
  for (const t of m.parts) options.push(['parts:' + t.id, benchKinds[t.kind] + ' ' + t.id])
  m.guides?.forEach((g, j) =>
    options.push(['guides:' + j, (g.kind === 'dimension' ? tr('거리선 ') : tr('광선 ')) + (j + 1)]),
  )
  if (c) options.push(['construction', tr('얇은 렌즈 작도')])
  const add = (k: Parameters<typeof addBenchPart>[1]) => {
    const { key, next } = addBenchPart(m, k, kind === 'parts' ? i : 0)
    selectPart(key, next)
  }
  const remove = (id: string, label: string) => (
    <button className="remove" onClick={() => selectPart('', removeBenchPart(m, id))}>
      <Trash2 />
      {tr('{0} 삭제', label)}
    </button>
  )
  function anchor(a: BenchAnchor, p: Path, name: string) {
    const link = typeof a === 'string' ? { part: a } : typeof a === 'object' && 'part' in a ? a : undefined
    return (
      <>
        <Pick
          label={name}
          value={link?.part ?? ''}
          options={[
            ['', tr('직접 지정')],
            ...m.parts.map((t): [string, string] => [t.id, benchKinds[t.kind] + ' ' + t.id]),
          ]}
          change={(v) => set(p, v ? { ...link, part: v } : layout.anchor(a))}
        />
        {typeof a === 'number' ? (
          num(p, tr('{0} 위치', name), 0, -200, m.length + 200)
        ) : link ? (
          <>
            <Pick
              label={tr('{0} 기준', name)}
              value={link.end ?? 'base'}
              options={[
                ['base', tr('광축·중심')],
                ['tip', tr('화살촉')],
                ['top', tr('위쪽')],
                ['bottom', tr('아래쪽')],
                ['upperSlit', tr('위 슬릿')],
                ['lowerSlit', tr('아래 슬릿')],
              ]}
              change={(end) => set(p, { ...link, end })}
            />
            {typeof a !== 'string' && (
              <>
                {num([...p, 'dx'], tr('{0} 가로 이동', name))}
                {num([...p, 'dy'], tr('{0} 세로 이동', name))}
              </>
            )}
          </>
        ) : (
          <>
            {num([...p, 'x'], name + ' X')}
            {num([...p, 'y'], name + ' Y')}
          </>
        )}
      </>
    )
  }
  const p = [kind, i]
  function part() {
    const b = parts[i],
      t = b.part
    const name = benchKinds[t.kind]
    const slit = t.kind === 'slit',
      maxGap = Math.min(b.height - b.separation, b.separation || b.height)
    return (
      <Section name={name + ' ' + t.id}>
        <div className="science-row">
          <button onClick={() => add('copy')}>
            <Copy />
            {tr('복제')}
          </button>
          {b.arrow && (
            <button onClick={() => set([...p, 'height'], -b.height)}>
              <ArrowUpDown />
              {tr('상하 반전')}
            </button>
          )}
          {remove(key, name)}
        </div>
        {num([...p, 'at'], tr('광축 위 위치'), 0, 0, m.length)}
        {t.kind === 'lens' && !m.rail && (
          <>
            <Pick
              label={tr('렌즈 종류')}
              value={t.profile ?? 'convex'}
              options={[
                ['convex', tr('볼록 렌즈')],
                ['concave', tr('오목 렌즈')],
              ]}
              change={(profile) => {
                const label =
                  t.label && ['볼록 렌즈', '오목 렌즈'].includes(t.label.text)
                    ? { ...t.label, text: profile === 'convex' ? '볼록 렌즈' : '오목 렌즈' }
                    : t.label
                set(p, { ...t, profile, label })
              }}
            />
            {optional([...p, 'centerLine'], tr('중심선'), { both: tr('전체'), above: tr('위쪽'), below: tr('아래쪽') })}
          </>
        )}
        {slit && (
          <>
            <Toggle
              label={tr('이중 슬릿')}
              checked={!!t.separation}
              onChange={(v) =>
                v
                  ? set(p, { ...t, separation: b.height * 0.38, aperture: Math.min(b.aperture, b.height * 0.25) })
                  : clear([...p, 'separation'])
              }
            />
            {t.separation &&
              num([...p, 'separation'], tr('슬릿 간격'), b.separation, b.aperture, b.height - b.aperture)}
            {num([...p, 'aperture'], tr('틈의 폭'), b.aperture, 0.1, maxGap)}
          </>
        )}
        {t.kind === 'screen' && (
          <>
            <Toggle
              label={tr('간섭무늬')}
              checked={!!t.pattern}
              onChange={(v) =>
                v
                  ? set([...p, 'pattern'], { width: fs * 1.4, height: b.height, period: b.height / 5 })
                  : clear([...p, 'pattern'])
              }
            />
            {t.pattern && (
              <>
                <StripFields m={t.pattern} vertical fields={fields} p={[...p, 'pattern']} fs={fs} />
                {num([...p, 'patternGap'], tr('스크린과 간격'), 5, -100, 200)}
              </>
            )}
          </>
        )}
        {t.kind === 'illumination' && num([...p, 'count'], tr('광선 수'), 3, 1, 64, 1)}
        {t.kind !== 'point' && (
          <>
            {num(
              [...p, 'height'],
              b.arrow ? tr('높이와 방향') : tr('높이'),
              b.height,
              b.arrow ? -300 : slit ? b.separation + b.aperture : 0.1,
              500,
            )}
            {num(
              [...p, 'width'],
              t.kind === 'lens' ? tr('렌즈 두께') : b.arrow ? tr('화살대 굵기') : tr('너비'),
              b.width,
              0.1,
              200,
            )}
          </>
        )}
        {num([...p, 'offset'], tr('축에서 세로 이동'), 0, -300, 300)}
        {b.arrow && (
          <>
            {num([...p, 'headWidth'], tr('화살촉 너비'), b.headWidth, 0.1, 100)}
            {num([...p, 'headLength'], tr('화살촉 길이'), b.headLength, 0.1, 100)}
            {choose(
              [...p, 'fill'],
              tr('채우기'),
              { white: tr('흰색'), '#505050': tr('진한 회색'), '#808080': tr('회색'), black: tr('검은색'), none: tr('없음') },
              t.kind === 'object' ? '#505050' : 'white',
            )}
          </>
        )}
        {m.rail && ['lamp', 'lens', 'target', 'screen', 'laser', 'slit'].includes(t.kind) && (
          <>
            {toggle([...p, 'free'], tr('받침대 분리'))}
            {!t.free && num([...p, 'carriage'], tr('받침대 너비'), fs * 1.45, 1, 200)}
            {['laser', 'slit', 'screen'].includes(t.kind) &&
              num(
                [...p, 'slant'],
                tr('원근 기울기'),
                t.kind === 'laser' ? b.width * 0.23 : (m.rail.skew < 0 ? -1 : 1) * b.height * 0.4,
                -200,
                200,
              )}
          </>
        )}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          value={t.label}
          label={tr('부품 이름')}
          dy={b.bottom - b.y + fs * 0.68}
          fs={fs}
          leader
        />
        <OffsetFields
          fields={fields}
          p={[...p, 'axisLabel']}
          value={t.axisLabel}
          label={tr('축 표기')}
          dy={fs * 0.72}
          fs={fs}
        />
        <Toggle
          label={tr('지점 표시')}
          checked={!!t.dot}
          onChange={(v) => (v ? set([...p, 'dot'], fs * 0.145) : clear([...p, 'dot']))}
        />
        {t.dot && num([...p, 'dot'], tr('점 반지름'), 4, 0.1, 40)}
        <Toggle
          label={tr('눈금 표시')}
          checked={!!t.tick}
          onChange={(v) => (v ? set([...p, 'tick'], fs * 0.37) : clear([...p, 'tick']))}
        />
        {t.tick && num([...p, 'tick'], tr('눈금 길이'), 10, 0.1, 100)}
        {(t.kind === 'lens' || b.arrow) &&
          num([...p, 'strokeWidth'], tr('외곽선'), t.kind === 'object' ? 0 : t.kind === 'image' ? 1.12 : 1, 0, 12)}
      </Section>
    )
  }
  function guide() {
    const { guide: g, a, b } = layout.guides[i],
      vertical = g.axis === 'y'
    return (
      <Section name={tr('보조선 {0}', (i + 1))}>
        {choose([...p, 'kind'], tr('종류'), { line: tr('선분'), arrow: tr('광선'), double: tr('양방향'), dimension: tr('거리선') })}
        {anchor(g.from, [...p, 'from'], tr('시작 부품'))}
        {anchor(g.to, [...p, 'to'], tr('끝 부품'))}
        {g.kind === 'dimension' && (
          <>
            <DimensionProjection {...{ fields, fs, p, g, a, b }} title={tr('치수 위치')} />
            {num([...p, 'extension'], tr('연장 길이'), fs * 0.25, 0, 100)}
          </>
        )}
        {text([...p, 'label'], tr('거리 표기'))}
        {g.label && (
          <>
            {num([...p, 'dx'], tr('가로 이동'), vertical ? -fs : 0)}
            {num([...p, 'dy'], tr('세로 이동'), vertical || g.axis === 'aligned' ? 0 : fs * 0.85)}
          </>
        )}
        {num([...p, 'strokeWidth'], tr('선 굵기'), 0.95, 0.1, 10)}
        <Toggle
          label={tr('점선')}
          checked={!!g.dash}
          onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
        />
        <div className="science-row">{remove(key, tr('보조선'))}</div>
      </Section>
    )
  }
  return (
    <>
      <Section name={tr('렌즈와 광학대')}>
        <Pick label={tr('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        <div className="science-row">
          {(['lens', 'object', 'image', 'point'] as const).map((k) => (
            <button key={k} onClick={() => add(k)}>
              <Plus />
              {benchKinds[k]}
            </button>
          ))}
          <button onClick={() => add('distance')}>
            <Plus />
            {tr('거리선')}
          </button>
          <button onClick={() => add('light')}>
            <Plus />
            {tr('광선')}
          </button>
        </div>
        <details className="science-detail" open={!!m.rail}>
          <summary>{tr('실험 장치')}</summary>
          <div className="science-row">
            {(
              ['lamp', 'target', 'screen', 'slit', 'laser', 'illumination', 'sensor', 'eye', 'magnifier'] as const
            ).map((k) => (
              <button key={k} onClick={() => add(k)}>
                <Plus />
                {benchKinds[k]}
              </button>
            ))}
          </div>
          <Toggle
            label={tr('광학대 레일')}
            checked={!!m.rail}
            onChange={(v) =>
              v
                ? set(['rail'], { top: fs * 3.7, depth: fs, skew: fs * 0.55, thickness: fs * 0.58 })
                : clear(['rail'])
            }
          />
        </details>
        <p className="science-help">
          {tr('부품을 끌어 광축을 따라 옮기세요. 렌즈의 양 끝에서 크기를 조절하고 화살표 끝에서 높이와 방향을 바꿀 수 있습니다.')}
        </p>
      </Section>
      {kind === 'parts' && part()}
      {kind === 'guides' && guide()}
      {!!lenses.length && !!objects.length && (
        <Section name={tr('얇은 렌즈 작도')} open={kind === 'construction' || !c}>
          <Toggle
            label={tr('상 위치 계산')}
            checked={!!c}
            onChange={(on) =>
              on
                ? selectPart('construction', {
                    ...m,
                    construction: {
                      object: objects[0][0],
                      lens: lenses[0][0],
                      focalLength: m.length * 0.14,
                      imageLabel: { text: '상' },
                    },
                  })
                : selectPart('', removeBenchPart(m, 'construction'))
            }
          />
          {c && solution && (
            <>
              <Pick
                label={tr('기준 렌즈')}
                options={lenses}
                value={c.lens}
                change={(v) => set(['construction', 'lens'], v)}
              />
              <Pick
                label={tr('물체')}
                options={objects}
                value={c.object}
                change={(v) => set(['construction', 'object'], v)}
              />
              {num(['construction', 'focalLength'], tr('초점거리'), c.focalLength, 0.1, m.length)}
              <p className="science-help">
                {
                  {
                    coincident: tr('물체와 렌즈를 서로 다른 위치에 놓으세요.'),
                    infinity: tr('초점에 놓인 물체에서 시작한 광선은 렌즈를 지나 서로 나란합니다.'),
                    virtual: tr('허상'),
                    real: tr('실상'),
                  }[solution.status]
                }
                {solution.image && (
                  <>
                    {tr(' · 배율 {0} · 위치 {1}', formatSize(solution.magnification), formatSize(solution.image.x))}
                    {!solution.visible && tr(' (광축 밖)')}
                  </>
                )}
              </p>
              {toggle(['construction', 'showImage'], tr('상 표시'), true)}
              {toggle(['construction', 'showRays'], tr('대표 광선'), true)}
              {toggle(['construction', 'showFoci'], tr('초점 표시'), true)}
              {c.showImage !== false && (
                <OffsetFields
                  fields={fields}
                  p={['construction', 'imageLabel']}
                  value={c.imageLabel}
                  label={tr('계산된 상 표기')}
                  fs={fs}
                  dy={-Math.sign(solution.image?.height ?? 1) * fs * 0.7}
                />
              )}
            </>
          )}
        </Section>
      )}
      <Section name={tr('광축과 레일')} open={kind === 'axis'}>
        {num(['length'], tr('광축 길이'), m.length, 1, 1600)}
        {toggle(['axis', 'hidden'], tr('광축 숨김'), !!m.rail)}
        <Toggle
          label={tr('축 화살표')}
          checked={!!m.axis?.head}
          onChange={(v) => (v ? set(['axis', 'head'], fs * 0.54) : clear(['axis', 'head']))}
        />
        <OffsetFields
          fields={fields}
          p={['axis', 'label']}
          value={m.axis?.label}
          label={tr('축 이름')}
          fs={fs * 0.87}
          dx={-fs * 1.04}
        />
        <Toggle
          label={tr('레일 표시')}
          checked={!!m.rail}
          onChange={(v) =>
            v
              ? set(['rail'], { top: fs * 3.7, depth: fs, skew: fs * 0.55, thickness: fs * 0.58 })
              : clear(['rail'])
          }
        />
        {m.rail && (
          <>
            {num(['rail', 'top'], tr('레일 위치'))}
            {num(['rail', 'depth'], tr('깊이'), fs, 1, 100)}
            {num(['rail', 'skew'], tr('원근 방향'), 0, -100, 100)}
            {num(['rail', 'thickness'], tr('두께'), fs * 0.6, 1, 100)}
            {num(['rail', 'spacing'], tr('눈금 간격'), fs * 0.35, 1, 100)}
            {toggle(['rail', 'openEnd'], tr('열린 끝'))}
            {toggle(['rail', 'plain'], tr('눈금 없는 받침대'))}
          </>
        )}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 110)}
        {num(['strokeWidth'], tr('광축 굵기'), 1.12, 0.1, 12)}
        {num(['x'], tr('시작 X'))}
        {num(['y'], tr('광축 Y'))}
      </Section>
    </>
  )
}
