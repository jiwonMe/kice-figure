import { t } from '../../../src/i18n/index'
import { useMemo } from 'react'
import { Axis3D, Crop, Move, Plus, Printer, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Section } from '../../properties/PropertyControls'
import { Pick } from '../../properties/DialFields'
import { StudioSwitch as Toggle } from './StudioSwitch'
import { inputsOf, setInputs, setSlider } from '../../../src/math/parameters'
import { originalInputs } from '../../../src/math/restore'
import { axesInfo, axisNames, endpoints, setAxisName, stretchAxis } from '../../../src/math/axes'
import { quote, readSource, setDirective, splitArguments, tidy, unquote } from '../../../src/math/source'
import { setAxes, setFrame } from '../../../src/math/edit'
import { useActiveVariables } from '../PointInspector'
import { ParameterRange } from '../ParameterRange'
import type { MathDraft } from '../useMathDraft'
import { StudioNumber } from './StudioNumber'
import { TextField } from './TextField'

function Parameters({ draft: d, initial }: { draft: MathDraft; initial: string }) {
  const items = useMemo(() => inputsOf(d.source), [d.source])
  const original = useMemo(() => inputsOf(readSource(initial)), [initial])
  const active = useActiveVariables(d.selected)
  if (!items.size) return null
  const ids = d.selected
  const dsl = d.mark.dsl
  const edited = originalInputs(items, original)
  const reset = (values: Record<string, number>) => void d.edit(() => ({ dsl: setInputs(dsl, values), ids }))
  return (
    <Section name={t('문제의 변수')} icon={SlidersHorizontal} summary={t('{0}개', items.size)} keepMounted>
      {[...items].map(([name, item]) => {
        const slider = item.slider
        const step = 10 ** (Math.floor(Math.log10(Math.abs(item.value) || 1)) - 2)
        const before = edited.get(name)
        return (
          <div
            className="ms-variable"
            key={name}
            data-variable={name}
            data-related={active?.includes(name) || undefined}
          >
            <ParameterRange
              item={item}
              save={(range) => void d.edit(() => ({ dsl: setSlider(dsl, name, range), ids }))}
            >
              <StudioNumber
                name={item.title}
                value={item.value}
                bounds={
                  slider ? [slider.lo, slider.hi, slider.step] : [-1e9, 1e9, Math.min(1, Math.max(1e-5, step))]
                }
                dial="plain"
                track={!!slider}
                set={(n) => setInputs(dsl, { [name]: n })}
              />
            </ParameterRange>
            {before !== undefined && (
              <button
                className="ms-reset-value"
                data-ui-hint={t('{0} 복원 · {1}', item.title, before)}
                aria-label={t('{0} 초기화', item.title)}
                onClick={() => reset({ [name]: before })}
              >
                <RotateCcw />
              </button>
            )}
          </div>
        )
      })}
      {edited.size > 1 && (
        <div data-property-actions="" className="ms-quick">
          <button onClick={() => reset(Object.fromEntries(edited))}>
            <RotateCcw />
            {t('변수 {0}개 초기화', edited.size)}
          </button>
        </div>
      )}
    </Section>
  )
}

export function SceneControls({
  draft: d,
  initial,
  choose,
}: {
  draft: MathDraft
  initial: string
  choose: (ids: string[]) => void
}) {
  const {
    source: s,
    mark: { dsl },
    selected: ids,
  } = d
  const frame = s.frame ?? d.result?.inspection.frame ?? { x: -5, y: -3.5, width: 10, height: 7 }
  const axes = s.meta.get('axes')
  const axesFields = splitArguments(axes?.value ?? '').fields
  const limits = axesInfo(s, [])?.bounds
  const renderer = unquote(s.meta.get('mathRenderer')?.value) || 'upmath'
  const change = (next: () => string, origin = false) => void d.edit(() => ({ dsl: next(), ids }), { origin })
  const enabled = !!axes && axesFields.visible !== 'false'
  return (
    <>
      <Parameters draft={d} initial={initial} />
      <Section name={t('인쇄와 좌표축')} icon={Printer} summary={t('{0} mm · 축 {1}', s.mm, (enabled ? t('표시') : t('숨김')))}>
        <StudioNumber
          name={t('인쇄 폭 mm')}
          value={s.mm}
          bounds={[10, 300, 1]}
          set={(v) => setDirective(dsl, 'printWidthMm', v)}
        />
        <Toggle
          label={t('좌표축')}
          checked={enabled}
          onChange={(on) =>
            change(() => setAxes(dsl, on, axesFields.visible === 'false' ? { visible: true } : {}), true)
          }
        />
      </Section>
      {enabled && (
        <Section
          name={t('좌표축 범위와 이름')}
          icon={Axis3D}
          open={false}
          summary={limits ? 'x ' + limits.xMin + ' – ' + limits.xMax : undefined}
        >
          {limits ? (
            <div className="ms-pair">
              {endpoints.map((key, i) => (
                <StudioNumber
                  key={key}
                  name={[t('x 시작'), t('x 끝'), t('y 시작'), t('y 끝')][i]}
                  value={limits[key]}
                  bounds={[-1e5, 1e5, 0.1]}
                  set={(v) => stretchAxis(dsl, key, v, 0)}
                />
              ))}
            </div>
          ) : (
            <p>{t('원문에 연결된 축 범위입니다. 변수나 원문에서 조절하세요.')}</p>
          )}
          <Toggle
            label={t('원점과 축 이름')}
            checked={axesFields.showLabels !== 'false'}
            onChange={(v) => change(() => setAxes(dsl, true, { showLabels: v }))}
          />
          {axesFields.showLabels !== 'false' &&
            axisNames(s).map(({ key, value, id }, i) => {
              const title = [t('가로축 이름'), t('세로축 이름'), t('원점 이름')][i]
              return (
                <div key={key} className="ms-caption">
                  <TextField
                    name={title}
                    value={value}
                    hint={t('표시 안 함')}
                    save={(v) => change(() => setAxisName(dsl, key, v, d.result))}
                  />
                  {id && (
                    <button
                      aria-label={t('{0} 위치 편집', title)}
                      data-ui-hint={t('직접 배치한 글자 · 위치와 크기 편집')}
                      onClick={() => choose([id])}
                    >
                      <Move />
                    </button>
                  )}
                </div>
              )
            })}
        </Section>
      )}
      <Section
        name={t('작도 영역과 수식')}
        icon={Crop}
        open={!s.frame}
        summary={renderer === 'mathjax' ? 'MathJax' : 'Upmath'}
      >
        <div className="ms-pair">
          {(['x', 'y', 'width', 'height'] as const).map((key, i) => (
            <StudioNumber
              key={key}
              name={[t('왼쪽'), t('아래'), t('폭'), t('높이')][i]}
              value={tidy(frame[key])}
              bounds={[i < 2 ? -1e5 : 0.001, 1e5, 0.1]}
              set={(v) => setFrame(dsl, { ...frame, [key]: v })}
            />
          ))}
        </div>
        {!s.frame && (
          <div data-property-actions="" className="ms-quick">
            <button onClick={() => change(() => setFrame(dsl, frame))}>
              <Plus />
              {t('현재 영역 고정')}
            </button>
          </div>
        )}
        <Pick
          label={t('수식 조판')}
          value={renderer}
          change={(v) => {
            if (v !== renderer) change(() => setDirective(dsl, 'mathRenderer', quote(v)))
          }}
          options={[
            ['upmath', t('Upmath 우선')],
            ['mathjax', t('MathJax · 로컬')],
          ]}
        />
        <p>
          {renderer === 'mathjax'
            ? t('이 기기에서 수식을 조판합니다.')
            : t('캐시에 없는 수식만 Upmath에 보냅니다. 연결이 끊기면 이 기기에서 MathJax로 조판합니다.')}
        </p>
      </Section>
    </>
  )
}
