import { t } from '../../src/i18n/index'
import { memo, useId } from 'react'
import { ArrowLeftRight, Bookmark, BookOpen, ChevronDown, GitCompare, SlidersHorizontal } from 'lucide-react'
import { SearchSelect } from '../components/ui/search-select'
import { Section } from '../properties/PropertyControls'
import { ControlPanel, LabComparison } from '../lab/ControlPanel'
import type { PropertyPage } from '../panel-memory'
import { LabDial } from '../lab/LabDial'
import { definition, initialSettings, type Control, type LabState } from '../../src/integrated/catalog'
import { boundControl, fineStep, valueLabel } from './controls'
import type { Tune } from './Paper'

function Parameter({
  control: c,
  value,
  reference,
  tune,
}: {
  control: Control
  value: number
  reference?: number
  tune: Tune
}) {
  const id = useId()
  if (c.options)
    return (
      <div
        data-field={c.key}
        className="science-choice"
        data-property-name={c.label}
        data-property-kind="choice"
        data-property-value={valueLabel(c, value)}
      >
        <label htmlFor={id} data-ui-hint={c.label}>
          {c.label}
        </label>
        <SearchSelect
          id={id}
          aria-label={c.label}
          value={value}
          onValueChange={(v) => tune(c.key, +v)}
          className="lab-select"
        >
          {c.options.map((text, i) => (
            <option key={text} value={i}>
              {text}
            </option>
          ))}
        </SearchSelect>
      </div>
    )
  return (
    <LabDial
      field={c.key}
      name={c.label}
      unit={c.unit}
      min={c.min}
      max={c.max}
      step={c.step}
      fineStep={fineStep(c)}
      initial={c.initial}
      value={value}
      reference={reference}
      sliderLabel={t('{0} 슬라이더', c.label)}
      bound={(n) => boundControl(c, n)}
      change={(n, key) => tune(c.key, n, key)}
    />
  )
}

export type Change = (patch: Partial<LabState>, gesture?: string) => void
export const Conditions = memo(function Conditions({
  lab,
  page,
  change,
  tune,
}: {
  lab: LabState
  page: PropertyPage
  change: Change
  tune: Tune
}) {
  const id = lab.experiment,
    { controls, assumptions, comparison, tryIt } = definition(id)
  const { settings, baseline } = lab
  const differences = baseline ? controls.filter((c) => baseline[c.key] !== settings[c.key]) : []
  const changed = controls.filter((c) => settings[c.key] !== c.initial)
  return (
    <ControlPanel
      className="science-controls"
      page={page}
      description={t('실험 조건과 비교 기준을 기본 상태로 복원')}
      reset={() => change({ settings: initialSettings(id), baseline: undefined })}
      options={[
        {
          name: t('장치와 변수만'),
          detail: t('비교 기준과 기록 유지'),
          disabled: !changed.length,
          apply: () => change({ settings: initialSettings(id) }),
        },
        {
          name: t('비교 기준만'),
          detail: t('기준선 숨기고 비교 해제'),
          disabled: !baseline,
          apply: () => change({ baseline: undefined }),
        },
        {
          name: t('측정 기록만'),
          detail: t('자동 측정표로 복원'),
          disabled: !lab.readings?.length,
          apply: () => change({ readings: undefined }),
        },
        {
          name: t('전체 설정 초기화'),
          detail: t('기록과 도판 구성 포함'),
          disabled: !changed.length && !baseline && !lab.readings?.length && lab.output === 'all',
          apply: () =>
            change({ settings: initialSettings(id), baseline: undefined, readings: undefined, output: 'all' }),
        },
      ]}
    >
      <Section
        name={t('장치와 변수')}
        icon={SlidersHorizontal}
        summary={changed.length ? t('{0}개 변경', changed.length) : t('기본값')}
        keepMounted
      >
        <div className="lab-stack">
          {controls.map((c) => (
            <Parameter key={c.key} control={c} value={settings[c.key]} reference={baseline?.[c.key]} tune={tune} />
          ))}
        </div>
      </Section>
      <Section
        name={t('조건 비교')}
        icon={GitCompare}
        summary={!baseline ? t('꺼짐') : differences.length ? t('{0}개 다름', differences.length) : t('일치')}
        keepMounted
      >
        {!baseline ? (
          <>
            <p>{t('기준을 저장한 뒤 조건을 바꾸면 그래프에서 차이를 확인할 수 있습니다.')}</p>
            <div className="lab-buttons" data-property-actions="">
              <button onClick={() => change({ baseline: settings })}>
                <Bookmark />
                {t('기준 저장')}
              </button>
              <button onClick={() => change({ baseline: { ...settings, ...comparison } })}>{t('예시 비교')}</button>
            </div>
          </>
        ) : (
          <>
            {differences.length ? (
              <LabComparison
                rows={differences.map((c) => ({
                  name: t(c.label),
                  reference: valueLabel(c, baseline[c.key]),
                  current: valueLabel(c, settings[c.key]),
                  restore: () => tune(c.key, baseline[c.key]),
                }))}
              />
            ) : (
              <p>{t('기준과 같습니다. 조건을 바꾸면 두 그래프에 기준선이 남습니다.')}</p>
            )}
            <div className="lab-buttons" data-property-actions="">
              <button disabled={!differences.length} onClick={() => change({ baseline: settings })}>
                <Bookmark />
                {t('기준 갱신')}
              </button>
              <button
                disabled={!differences.length}
                onClick={() => change({ settings: baseline, baseline: settings })}
              >
                <ArrowLeftRight />
                {t('맞바꾸기')}
              </button>
            </div>
            <button
              className="lab-quiet"
              data-property-name={t('비교 해제')}
              onClick={() => change({ baseline: undefined })}
            >
              {t('비교 해제')}
            </button>
          </>
        )}
      </Section>
      <Section name={t('탐구 안내')} icon={BookOpen}>
        <p>{t(tryIt)}</p>
        <details className="science-guide">
          <summary>
            {t('계산 가정')}
            <ChevronDown />
          </summary>
          <p>{t(assumptions)}</p>
        </details>
      </Section>
    </ControlPanel>
  )
})
