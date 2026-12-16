import { useMemo } from 'react'
import { Axis3D, Crop, Move, Plus, Printer, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Section } from '../../properties/PropertyControls'
import { Pick } from '../../properties/DialFields'
import { StudioSwitch as Toggle } from './StudioSwitch'
import { inputsOf, setInputs, setSlider } from '../../../src/math/parameters'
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
  const edited = [...items].flatMap(([name, item]) => {
    const v = original.get(name)?.value
    return v === undefined || v === item.value || (item.slider && (v < item.slider.lo || v > item.slider.hi))
      ? []
      : [[name, v] as const]
  })
  const reset = (values: Record<string, number>) => void d.edit(() => ({ dsl: setInputs(dsl, values), ids }))
  return (
    <Section name="문제의 변수" icon={SlidersHorizontal} summary={items.size + '개'} keepMounted>
      {[...items].map(([name, item]) => {
        const slider = item.slider
        const step = 10 ** (Math.floor(Math.log10(Math.abs(item.value) || 1)) - 2)
        const before = edited.find(([k]) => k === name)?.[1]
        return (
          <div className="ms-variable" key={name} data-related={active?.includes(name) || undefined}>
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
                data-ui-hint={item.title + ' 복원 · ' + before}
                aria-label={item.title + ' 초기화'}
                onClick={() => reset({ [name]: before })}
              >
                <RotateCcw />
              </button>
            )}
          </div>
        )
      })}
      {edited.length > 1 && (
        <div data-property-actions="" className="ms-quick">
          <button onClick={() => reset(Object.fromEntries(edited))}>
            <RotateCcw />
            변수 {edited.length}개 초기화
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
      <Section name="인쇄와 좌표축" icon={Printer} summary={s.mm + ' mm · 축 ' + (enabled ? '표시' : '숨김')}>
        <StudioNumber
          name="인쇄 폭 mm"
          value={s.mm}
          bounds={[10, 300, 1]}
          set={(v) => setDirective(dsl, 'printWidthMm', v)}
        />
        <Toggle
          label="좌표축"
          checked={enabled}
          onChange={(on) =>
            change(() => setAxes(dsl, on, axesFields.visible === 'false' ? { visible: true } : {}), true)
          }
        />
      </Section>
      {enabled && (
        <Section
          name="좌표축 범위와 이름"
          icon={Axis3D}
          open={false}
          summary={limits ? 'x ' + limits.xMin + ' – ' + limits.xMax : undefined}
        >
          {limits ? (
            <div className="ms-pair">
              {endpoints.map((key, i) => (
                <StudioNumber
                  key={key}
                  name={['x 시작', 'x 끝', 'y 시작', 'y 끝'][i]}
                  value={limits[key]}
                  bounds={[-1e5, 1e5, 0.1]}
                  set={(v) => stretchAxis(dsl, key, v, 0)}
                />
              ))}
            </div>
          ) : (
            <p>원문에 연결된 축 범위입니다. 변수나 원문에서 조절하세요.</p>
          )}
          <Toggle
            label="원점과 축 이름"
            checked={axesFields.showLabels !== 'false'}
            onChange={(v) => change(() => setAxes(dsl, true, { showLabels: v }))}
          />
          {axesFields.showLabels !== 'false' &&
            axisNames(s).map(({ key, value, id }, i) => {
              const title = ['가로축 이름', '세로축 이름', '원점 이름'][i]
              return (
                <div key={key} className="ms-caption">
                  <TextField
                    name={title}
                    value={value}
                    hint="표시 안 함"
                    save={(v) => change(() => setAxisName(dsl, key, v, d.result))}
                  />
                  {id && (
                    <button
                      aria-label={title + ' 위치 편집'}
                      data-ui-hint="직접 배치한 글자 · 위치와 크기 편집"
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
        name="작도 영역과 수식"
        icon={Crop}
        open={!s.frame}
        summary={renderer === 'mathjax' ? 'MathJax' : 'Upmath'}
      >
        <div className="ms-pair">
          {(['x', 'y', 'width', 'height'] as const).map((key, i) => (
            <StudioNumber
              key={key}
              name={['왼쪽', '아래', '폭', '높이'][i]}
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
              현재 영역 고정
            </button>
          </div>
        )}
        <Pick
          label="수식 조판"
          value={renderer}
          change={(v) => {
            if (v !== renderer) change(() => setDirective(dsl, 'mathRenderer', quote(v)))
          }}
          options={[
            ['upmath', 'Upmath 우선'],
            ['mathjax', 'MathJax · 로컬'],
          ]}
        />
        <p>
          {renderer === 'mathjax'
            ? '이 기기에서 수식을 조판합니다.'
            : '캐시에 없는 수식만 Upmath에 보냅니다. 연결이 끊기면 이 기기에서 MathJax로 조판합니다.'}
        </p>
      </Section>
    </>
  )
}
