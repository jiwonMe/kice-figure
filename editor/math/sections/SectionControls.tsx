import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { Check, MoveHorizontal, Square, Triangle, RotateCcw, Box } from 'lucide-react'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Section, Numeric } from '../../properties/PropertyControls'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '../../components/ui/dropdown-menu'
import { sectionExpression } from '../../../src/math/sections/expression'
import { sectionGeometry, sectionArea, sample } from '../../../src/math/sections/geometry'
import {
  labelNames,
  sectionKinds,
  sectionLabels,
  type Solid,
  type SectionKind,
  type SectionLabel,
} from '../../../src/math/sections/types'
import { sectionNames } from '../../../src/math/sections/presets'
import { sectionText } from '../../../src/math/sections/labels'
import { useProperty } from '../../properties/property-store'
import './section.css'

function ShapeIcon({ kind }: { kind: SectionKind }) {
  if (kind === 'square') return <Square />
  if (kind === 'equilateral') return <Triangle />
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M2 14a8 8 0 0 1 16 0Z" />
    </svg>
  )
}

export function SectionMenu({ m, change }: { m: Solid; change: (m: Solid) => void }) {
  return (
    <>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Box />
          {t('단면 모양')}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="selection-menu">
          {sectionKinds.map((kind) => (
            <DropdownMenuItem key={kind} onSelect={() => change({ ...m, section: kind })}>
              <ShapeIcon kind={kind} />
              {t(sectionNames[kind])}
              {m.section === kind && <Check />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem onSelect={() => change({ ...m, showSlice: true, slice: 0.5 })}>
        <MoveHorizontal />
        {t('단면을 가운데로')}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => change({ ...m, showSlice: m.showSlice === false })}>
        <Box />
        {m.showSlice === false ? t('단면 표시') : t('단면 숨기기')}
      </DropdownMenuItem>
    </>
  )
}
const value = (s: string) => {
  const v = sectionExpression(s).value(NaN, NaN)
  if (!Number.isFinite(v)) throw Error(t('구간에는 수 또는 pi/2 같은 상수식을 입력하세요.'))
  return v
}

function Formula({ m, change }: { m: Solid; change: (m: Solid) => void }) {
  const [draft, write] = useState<Partial<Record<'expression' | 'start' | 'end', string>>>({})
  const [error, report] = useState('')
  const cancel = () => {
    write({})
    report('')
  }
  function apply() {
    try {
      const next = {
        ...m,
        expression: (draft.expression ?? m.expression).trim().replace(/^y\s*=\s*/i, ''),
        start: draft.start === undefined ? m.start : value(draft.start),
        end: draft.end === undefined ? m.end : value(draft.end),
      }
      if (next.expression !== m.expression) {
        delete next.formulaLabel
        // Outside tails of an old function may be outside the new domain.
        delete next.curveMin
        delete next.curveMax
      }
      if (next.start !== m.start) delete next.startLabel
      if (next.end !== m.end) delete next.endLabel
      const g = sectionGeometry(next)
      sample(g.curveMin, g.curveMax, 128, g.base)
      change(next)
      cancel()
    } catch (e) {
      report((e as Error).message)
    }
  }
  const field = (k: 'expression' | 'start' | 'end', name: string) => (
    <input
      aria-label={name}
      value={draft[k] ?? m[k]}
      autoComplete="off"
      spellCheck={false}
      onChange={(e) => {
        write({ ...draft, [k]: e.target.value })
        report('')
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Enter') {
          e.preventDefault()
          apply()
        }
        if (e.key === 'Escape') {
          e.stopPropagation()
          cancel()
        }
      }}
    />
  )
  return (
    <div className="solid-form">
      <label className="solid-fn">
        <i>y =</i>
        {field('expression', t('밑면 함수식'))}
      </label>
      <div className="solid-interval">
        {field('start', t('구간 시작 식'))}
        <span>≤ x ≤</span>
        {field('end', t('구간 끝 식'))}
      </div>
      {error && <p role="alert">{error}</p>}
      {Object.keys(draft).length > 0 ? (
        <div className="science-row">
          <button onClick={cancel}>{t('취소')}</button>
          <button className="apply-solid" onClick={apply}>
            <Check />
            {t('함수와 구간 적용')}
          </button>
        </div>
      ) : (
        <p className="science-help">
          {t('곱셈은 *로, 거듭제곱은 ^로 씁니다. sqrt(x), ln(x), sin(x), pi/2도 쓸 수 있습니다.')}
        </p>
      )}
    </div>
  )
}

const digits = (n: number) => +n.toPrecision(5)

export function SectionControls(props: ScienceProps<Solid>) {
  const { mark: m, base, update, dataTab, focusPart } = props
  const { num, toggle, set, change, text } = controls(props)
  const g = sectionGeometry(m)
  const selected = sectionLabels.find((r) => focusPart === 'caption:' + r)
  useProperty({
    kind: 'choice',
    name: t('단면 모양'),
    choices: sectionKinds.map((k) => [k, t(sectionNames[k])]),
    value: m.section,
    change: (v) => set(['section'], v),
  })
  const percentage = (k: 'tone' | 'sliceTone' | 'slice', name: string, initial: number) => (
    <Numeric
      name={name + ' %'}
      value={digits((m[k] ?? initial) * 100)}
      bounds={[0, 100, 1]}
      change={(v, token) =>
        update([[[...base, k], Math.max(0, Math.min(v, 100)) / 100]], token ?? base.join('.') + k)
      }
    />
  )
  const tag = (r: SectionLabel) => (
    <div className="solid-label" key={r}>
      {text([r], t('{0} 라벨', labelNames[r]), sectionText(m, r))}
      {(m[r] !== undefined || m.offsets?.[r]) && (
        <button
          data-ui-hint="" aria-description={t('자동 라벨과 위치 복원')}
          aria-label={t('{0} 라벨 복원', labelNames[r])}
          onClick={() => {
            const next = { ...m, offsets: { ...m.offsets } }
            delete next[r]
            delete next.offsets[r]
            change(next)
          }}
        >
          <RotateCcw />
        </button>
      )}
    </div>
  )
  return (
    <>
      {selected && (
        <Section name={t('선택한 라벨')}>
          {tag(selected)}
          {num(['offsets', selected, 'dx'], t('가로 이동'), 0, -2000, 2000)}
          {num(['offsets', selected, 'dy'], t('세로 이동'), 0, -2000, 2000)}
        </Section>
      )}
      <Section name={t('입체도형의 단면')}>
        <div className="solid-choices" role="group" aria-label={t('단면 모양')}>
          {sectionKinds.map((k) => (
            <button key={k} aria-pressed={m.section === k} onClick={() => set(['section'], k)}>
              <ShapeIcon kind={k} />
              {t(sectionNames[k])}
            </button>
          ))}
        </div>
        {percentage('slice', t('단면 위치'), 0.5)}
        <div className="solid-metrics">
          <span>
            x <b>{digits(g.slice.x)}</b>
          </span>
          <span>
            {t('밑변 ')}<b>{digits(g.slice.side)}</b>
          </span>
          <span>
            {t('넓이 ')}<b>{digits(sectionArea(g.slice.side, m.section))}</b>
          </span>
        </div>
        {num(['start'], t('시작 x'), m.start, -1000, m.end - 0.001, 0.01)}
        {num(['end'], t('끝 x'), m.end, m.start + 0.001, 1000, 0.01)}
        {toggle(['showSlice'], t('내부 단면'), true)}
        {toggle(['showGuides'], t('경계 보조선'), true)}
      </Section>
      <Section name={t('밑면 함수와 구간')}>
        <Formula m={m} change={change} />
        {/(?:^|[^a-z])k(?:$|[^a-z])/i.test(m.expression) && num(['k'], t('계수 k'), 1, -1000, 1000, 0.01)}
        {num(['curveMin'], t('곡선 시작'), g.curveMin, -1000, m.start, 0.01)}
        {num(['curveMax'], t('곡선 끝'), g.curveMax, m.end, 1000, 0.01)}
        {(m.curveMin != null || m.curveMax != null) && (
          <div className="science-row">
            <button
              onClick={() => {
                const next = { ...m }
                delete next.curveMin
                delete next.curveMax
                change(next)
              }}
            >
              {t('구간 안쪽만 표시')}
            </button>
          </div>
        )}
      </Section>
      <Section name={t('투영 방향과 배율')}>
        {num(['xAngle'], t('밑면 기울기'), m.xAngle, Math.max(0, 5 - m.yAngle), 80, 0.1)}
        {num(['yAngle'], t('깊이 각도'), m.yAngle, Math.max(1, 5 - m.xAngle), 89, 0.1)}
        {num(['xScale'], t('가로 배율'), m.xScale, 0.1, 3000)}
        {num(['yScale'], t('깊이 배율'), m.yScale, 0.1, 3000)}
        {num(['zScale'], t('높이 배율'), m.zScale, 0.1, 3000)}
        {toggle(['showAxes'], t('좌표축'), true)}
      </Section>
      <Section name={t('선과 음영')}>
        {percentage('tone', t('입체 농도'), 0.15)}
        {percentage('sliceTone', t('단면 농도'), 0.18)}
        {num(['strokeWidth'], t('선 굵기'), 1.4, 0.1, 15)}
        {toggle(['dashedRear'], t('뒤 모서리 점선'), true)}
        {toggle(['dashedOutside'], t('구간 밖 점선'))}
      </Section>
      <Section name={t('라벨')} open={dataTab}>
        {num(['fontSize'], t('글자 크기'), 22, 4, 140)}
        <p className="science-help">
          {t('더블클릭으로 내용을 바꿉니다. 직접 편집한 라벨은 고정됩니다. 자동 표시로 돌아가려면 복원을 누르세요.')}
        </p>
        {sectionLabels.filter((r) => r !== selected).map(tag)}
      </Section>
      <Section name={t('축과 보조선 길이')} open={false}>
        {num(['xMin'], t('x축 시작'), g.xMin, -1000, 0, 0.05)}
        {num(['xMax'], t('x축 끝'), g.xMax, 0.01, 1000, 0.05)}
        {num(['yMin'], t('y축 시작'), g.yMin, -1000, 0, 0.05)}
        {num(['yMax'], t('y축 끝'), g.yMax, 0.01, 1000, 0.05)}
        {num(['startBefore'], t('시작선 아래'), 0.4, 0, 100, 0.05)}
        {num(['startAfter'], t('시작선 위'), 0.65, 0, 100, 0.05)}
        {num(['endBefore'], t('끝선 아래'), 0.4, 0, 100, 0.05)}
        {num(['endAfter'], t('끝선 위'), 0.65, 0, 100, 0.05)}
      </Section>
    </>
  )
}
