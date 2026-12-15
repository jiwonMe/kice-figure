import { SearchSelect } from '@/components/ui/search-select'
import { PointSlot } from './PointInspector'
import { BranchField } from './branches/BranchField'
import { ParameterRange } from './ParameterRange'
import { referencePoints } from './usePointMotions'
import { describeRelation, hasRelations, relations } from '../../src/math/relations/spec'
import { labelPt, resizeLabel, relationDial } from '../../src/math/dials'
import { inputsOf, setInputs, setSlider } from '../../src/math/parameters'
import { useRef, useEffect, useState, type ChangeEvent } from 'react'
import {
  Crosshair,
  Plus,
  Trash2,
  ChevronRight,
  ChevronDown,
  Eye,
  EyeOff,
  Settings2,
  WandSparkles,
  CodeXml,
  CornerDownLeft,
} from 'lucide-react'
import {
  pointKinds,
  pathKinds,
  isFree,
  quote,
  unquote,
  setFields,
  setAnnotation,
  setDirective,
  splitArguments,
  tidy,
  type Declaration,
  type Fields,
} from '../../src/math/source'
import {
  kindTitle,
  rowLabel,
  displayLabel,
  updateLabel,
  parentsOf,
  makeFunction,
  setFrame,
  setAxes,
} from '../../src/math/edit'
import { toggleIds } from '../../src/math/manipulate'
import type { MathDraft } from './useMathDraft'

export function MathField({
  name,
  value,
  save,
  min,
  max,
  step = 0.1,
  hint,
}: {
  name: string
  value: number | string
  save: (v: string) => void
  min?: number
  max?: number
  step?: number
  hint?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const number = typeof value === 'number'
  useEffect(() => {
    if (ref.current) ref.current.value = String(value)
  }, [value])
  function submit(input: HTMLInputElement) {
    let v = input.value.trim()
    if (number && (!v || !Number.isFinite(+v) || !input.validity.valid)) {
      input.value = String(value)
      return
    }
    if (number) v = String(tidy(+v))
    if (v !== String(value)) save(v)
  }
  return (
    <label className="km-field">
      <span>{name}</span>
      <input
        ref={ref}
        aria-label={name}
        type={number ? 'number' : 'text'}
        min={min}
        max={max}
        step={number ? 'any' : undefined}
        title={hint}
        placeholder={hint}
        defaultValue={value}
        onBlur={(e) => submit(e.currentTarget)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          const el = e.currentTarget
          if (e.key === 'Enter') {
            e.preventDefault()
            el.blur()
          } else if (e.key === 'Escape') {
            el.value = String(value)
            el.blur()
            e.stopPropagation()
          } else if (number && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
            e.preventDefault()
            const n = (+el.value || 0) + step * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowDown' ? -1 : 1)
            el.value = String(tidy(Math.max(min ?? -Infinity, Math.min(max ?? Infinity, n))))
            submit(el)
          }
        }}
      />
    </label>
  )
}
export function FunctionForm({ draft: d, close, q }: { draft: MathDraft; close: () => void; q?: Declaration }) {
  const f = d.source.frame
  const [expr, write] = useState(q ? unquote(q.positional[0]) : '')
  const range = [
    q?.fields.xMin ?? (f ? tidy(f.x + f.width * 0.15) : -4),
    q?.fields.xMax ?? (f ? tidy(f.x + f.width * 0.85) : 4),
  ]
  const [lo, left] = useState(String(range[0])),
    [hi, right] = useState(String(range[1]))
  const symbolic = q && (!Number.isFinite(+range[0]) || !Number.isFinite(+range[1]))
  return (
    <form
      className="km-section ms-function"
      onSubmit={(e) => {
        e.preventDefault()
        if (!expr.trim()) return
        void d
          .edit(
            () => {
              const dsl = d.mark.dsl
              if (symbolic) return { dsl: setFields(dsl, q.id, {}, [quote(expr)]), ids: [q.id] }
              return makeFunction(
                q || d.source.meta.has('axes') ? dsl : setAxes(dsl, true),
                expr,
                [+lo, +hi],
                q?.id,
              )
            },
            { origin: true },
          )
          .then((r) => {
            if (r) close()
          })
      }}
    >
      <h3>{q ? '함수 ' + q.id : '함수 그리기'}</h3>
      <label className="km-field">
        <span>y =</span>
        <input
          aria-label="함수식"
          autoFocus={!q}
          required
          placeholder="x^2 - 2"
          value={expr}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="ms-quick">
        {['x^2', 'sin(x)', '2^x', 'log(x)', 'sqrt(x)'].map((s) => (
          <button type="button" key={s} onClick={() => write(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="ms-pair">
        <label className="km-field">
          <span>시작</span>
          <input aria-label="정의역 시작" disabled={symbolic} value={lo} onChange={(e) => left(e.target.value)} />
        </label>
        <label className="km-field">
          <span>끝</span>
          <input aria-label="정의역 끝" disabled={symbolic} value={hi} onChange={(e) => right(e.target.value)} />
        </label>
      </div>
      {symbolic && <p>정의역은 원문의 변수에 연결되어 있습니다.</p>}
      <div className="km-actions">
        {!q && (
          <button type="button" onClick={close}>
            취소
          </button>
        )}
        <button className="km-primary" type="submit" disabled={d.busy || !expr.trim()}>
          {' '}
          {q ? '함수 수정' : '함수 그리기'} <CornerDownLeft />
        </button>
      </div>
    </form>
  )
}

type Actions = {
  draft: MathDraft
  remove: () => void
  source: (line: number) => void
  choose: (ids: string[]) => void
}
const props: Record<string, string> = {
  angle: '회전각 °',
  t: '경로 위치',
  radius: '반지름',
  azimuth: '방위각 °',
  elevation: '고도 °',
  offset: '거리',
  ux: '방향 X',
  uy: '방향 Y',
  factor: '배율',
  n: '비율 n',
  m: '비율 m',
  width: '폭',
  height: '높이',
  seedX: '음영 X',
  seedY: '음영 Y',
  patternSpacing: '빗금 간격',
  patternAngle: '빗금 각도',
  fillOpacity: '불투명도',
  tMin: 't 시작',
  tMax: 't 끝',
}
export function SelectionPanel({ draft: d, remove, source, choose }: Actions) {
  const {
    selected: ids,
    source: s,
    mark: { dsl },
  } = d
  const q = s.byId.get(ids[0])
  if (!q) return null
  const { id, kind, fields: f } = q
  const bound = kind === 'FreePoint' ? relationDial(s, id, referencePoints(s, d.result)) : undefined
  const note = s.notes.get(id)?.fields ?? {}
  const point = pointKinds.has(kind),
    path = pathKinds.has(kind)
  const text = kind === 'Text',
    angle = kind === 'AngleAnnotation'
  const raw = displayLabel(rowLabel(s, q))
  function edit(next: () => string, k?: string) {
    void d.edit(() => ({ dsl: next(), ids }), { merge: k && id + '-' + k })
  }
  const field = (key: string, value: string | number | boolean | undefined) =>
    edit(() => setFields(dsl, id, { [key]: value }), key)
  const annotate = (fields: Fields) => edit(() => setAnnotation(dsl, id, fields), Object.keys(fields)[0])
  const parents = parentsOf(s, q)
  return (
    <section className="km-section ms-inspect">
      <h3>
        <Crosshair />{' '}
        {ids.length === 1
          ? id + ' · ' + (bound !== undefined ? '조건이 있는 점' : kindTitle(q))
          : ids.length + '개 선택'}
        <span className="ms-space" />
        <button title="선택한 원문 보기" onClick={() => source(q.index)}>
          <CodeXml />
        </button>
        <button title="선택한 요소 삭제" onClick={remove}>
          <Trash2 />
        </button>
      </h3>
      {ids.length > 1 ? (
        <>
          <div className="ms-quick">
            {ids.map((id) => (
              <button key={id} onClick={() => choose([id])}>
                {id}
              </button>
            ))}
          </div>
          <p>우클릭으로 선택한 점을 잇거나 중점과 원 등을 만들 수 있어요.</p>
        </>
      ) : (
        <>
          <PointSlot ids={ids} />
          <BranchField ids={ids} />
          {parents.length > 0 && (
            <div className="ms-quick">
              <span>연결</span>
              {parents.map((k) => (
                <button key={k} onClick={() => choose([k])}>
                  {k}
                </button>
              ))}
            </div>
          )}
          {bound && (
            <MathField
              name={bound.name}
              value={bound.value}
              step={bound.bounds[2]}
              min={bound.bounds[0]}
              max={bound.bounds[1]}
              save={(n) => edit(() => bound.set(+n), bound.name)}
            />
          )}
          {kind === 'FreePoint' && bound === undefined && q.positional.some((v) => Number.isFinite(+v)) && (
            <div className="ms-pair">
              {q.positional.map(
                (v, i) =>
                  Number.isFinite(+v) && (
                    <MathField
                      key={i}
                      name={i ? 'Y' : 'X'}
                      value={+v}
                      save={(a) =>
                        edit(
                          () =>
                            setFields(
                              dsl,
                              id,
                              {},
                              q.positional.map((t, j) => (i === j ? a : t)),
                            ),
                          String(i),
                        )
                      }
                    />
                  ),
              )}
            </div>
          )}
          {kind === 'Point3D' && (
            <div className="ms-pair">
              {['x', 'y', 'z'].map(
                (key, i) =>
                  Number.isFinite(+f[key]) && (
                    <MathField
                      key={key}
                      name={['공간 X', '깊이 Y', '높이 Z'][i]}
                      value={+f[key]}
                      save={(v) => field(key, +v)}
                    />
                  ),
              )}
            </div>
          )}
          {text && (
            <div className="ms-pair">
              {['x', 'y'].map(
                (k) =>
                  isFinite(+f[k]) && (
                    <MathField key={k} name={k.toUpperCase()} value={+f[k]} save={(a) => field(k, +a)} />
                  ),
              )}
            </div>
          )}
          {(point || text || angle || ['Segment', 'Vector'].includes(kind)) && (
            <>
              <MathField
                name={text ? '내용' : '라벨'}
                value={raw}
                hint="A 또는 $x^2$"
                save={(v) => edit(() => updateLabel(dsl, id, v))}
              />
              {raw && Number.isFinite(labelPt(s, q)) && (
                <MathField
                  name={text && f.fontSize?.includes('$') ? '기본 크기 pt' : '글자 크기 pt'}
                  value={labelPt(s, q)}
                  min={2}
                  max={84}
                  step={0.5}
                  save={(v) => edit(() => resizeLabel(dsl, q, +v))}
                />
              )}
            </>
          )}
          {point && (
            <>
              <MathField
                name="점 크기"
                value={Number(note.pointSize ?? (isFree(q) || q.kind === 'PointOnPath' ? 3 : 0))}
                min={0}
                max={30}
                step={1}
                save={(v) => annotate({ pointSize: +v })}
              />
              {raw && (
                <MathField
                  name="라벨 간격"
                  value={+(note.labelDistance ?? 10)}
                  min={0}
                  step={1}
                  save={(v) => annotate({ labelDistance: +v })}
                />
              )}
            </>
          )}
          {Object.entries(f)
            .filter(([k, v]) => Object.hasOwn(props, k) && Number.isFinite(+v))
            .map(([k, v]) => (
              <MathField
                key={k}
                name={angle && k === 'radius' ? '각 표시 크기' : props[k]}
                value={kind === 'ArcEnd' && k === 'angle' ? tidy((+v * 180) / Math.PI) : +v}
                step={['azimuth', 'elevation', 'angle'].includes(k) ? 1 : 0.1}
                save={(n) => field(k, kind === 'ArcEnd' && k === 'angle' ? tidy((+n * Math.PI) / 180) : +n)}
              />
            ))}
          {kind === 'FillRegion' && (
            <div className="ms-quick">
              {['solid', 'hatch'].map((k) => (
                <button
                  key={k}
                  aria-pressed={unquote(f.pattern || 'solid') === k}
                  onClick={() =>
                    edit(() => setFields(dsl, id, { pattern: quote(k), fillOpacity: k === 'solid' ? 0.16 : 1 }))
                  }
                >
                  {k === 'solid' ? '회색' : '빗금'}
                </button>
              ))}
            </div>
          )}
          {path && (
            <>
              <div className="ms-quick">
                <button aria-pressed={!note.lineDash} onClick={() => annotate({ lineDash: undefined })}>
                  실선
                </button>
                <button aria-pressed={!!note.lineDash} onClick={() => annotate({ lineDash: '[4,3]' })}>
                  점선
                </button>
                <button
                  aria-pressed={note.visible === 'false'}
                  onClick={() => annotate({ visible: note.visible === 'false' })}
                >
                  {note.visible === 'false' ? <EyeOff /> : <Eye />}{' '}
                  {note.visible === 'false' ? '보이기' : '숨기기'}
                </button>
              </div>
              <MathField
                name="선 굵기"
                value={+(note.lineWidth ?? 1.5)}
                min={0.1}
                save={(v) => annotate({ lineWidth: +v })}
              />
            </>
          )}
          {kind === 'Function' && (
            <>
              <FunctionForm key={dsl} q={q} draft={d} close={() => {}} />
              <div className="ms-pair">
                {['startMark', 'endMark'].map((k, i) => (
                  <label key={k} className="km-field">
                    <span>{i ? '끝점' : '시작점'}</span>
                    <SearchSelect
                      aria-label={i ? '함수 끝점' : '함수 시작점'}
                      value={unquote(f[k])}
                      onValueChange={(next) => field(k, next ? quote(next) : undefined)}
                    >
                      <option value="">없음</option>
                      <option value="open">○</option>
                      <option value="closed">●</option>
                    </SearchSelect>
                  </label>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
export function ElementList({ draft: d, choose, source }: Omit<Actions, 'remove'>) {
  const ref = useRef<HTMLDivElement>(null)
  const conditions = hasRelations(d.source) ? relations(d.source) : []
  const linked = new Set(conditions.map((r) => r.target))
  const labels = new Map(conditions.map((r) => [r.row.id, describeRelation(r)]))
  const rows = d.source.rows.filter((q) => q.kind !== 'Annotation')
  useEffect(() => {
    ref.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [d.selected])
  return (
    <div className="km-section">
      <h3>
        요소 <span className="ms-sub">{rows.length}</span>
        <span className="ms-space" />
        <button
          disabled={d.busy || !rows.length}
          onClick={() => void d.edit({ dsl: d.mark.dsl, ids: d.selected }, { arrange: true })}
        >
          <WandSparkles />
          라벨 정리
        </button>
      </h3>
      {!rows.length ? (
        <p>왼쪽 도구를 선택하고 작도판을 클릭하세요. 만든 요소가 여기에 표시됩니다.</p>
      ) : (
        <div ref={ref} className="ms-elements">
          {rows.map((q) => (
            <button
              key={q.id}
              aria-pressed={d.selected.includes(q.id)}
              title={d.source.lines[q.index]}
              onClick={(e) => choose(toggleIds(d.selected, q.id, e.shiftKey || e.metaKey || e.ctrlKey))}
              onDoubleClick={() => source(q.index)}
            >
              <span
                className={
                  isFree(q) && !linked.has(q.id) ? 'ms-dot' : pointKinds.has(q.kind) ? 'ms-link' : 'ms-dash'
                }
              />
              <b>{labels.get(q.id) ?? q.id}</b>
              <span>{isFree(q) && linked.has(q.id) ? '조건이 있는 점' : kindTitle(q)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function ScenePanel({ draft: d, source }: { draft: MathDraft; source: (i: number) => void }) {
  const {
    source: s,
    mark: { dsl },
    selected: ids,
  } = d
  const [open, expand] = useState(false)
  const frame = s.frame ?? d.result?.inspection.frame ?? { x: -5, y: -3.5, width: 10, height: 7 }
  const axes = s.meta.get('axes')
  const fields = splitArguments(axes?.value ?? '').fields
  const constants = Array.from(inputsOf(s))
  const edit = (next: () => string, key?: string) => void d.edit(() => ({ dsl: next(), ids }), { merge: key })
  const set = (k: string, v: string | number) => edit(() => setDirective(dsl, k, v), k)
  function toggleAxes(e: ChangeEvent<HTMLInputElement>) {
    const enable = e.target.checked
    edit(() => setAxes(dsl, enable))
  }
  return (
    <div className="km-section">
      <h3>
        <Settings2 /> 작도 설정
      </h3>
      <label className="km-toggle">
        좌표축 <input type="checkbox" checked={!!axes} onChange={toggleAxes} />
      </label>
      <MathField
        name="인쇄 폭 mm"
        value={s.mm}
        min={10}
        max={300}
        step={1}
        save={(v) => set('printWidthMm', +v)}
      />
      {constants.length > 0 && (
        <details open={constants.length <= 4}>
          <summary>문제의 변수 · {constants.length}</summary>
          {constants.map(([name, item]) => (
            <ParameterRange key={name} item={item} save={(range) => edit(() => setSlider(dsl, name, range))}>
              <MathField
                name={item.title}
                value={item.value}
                min={item.slider?.lo}
                max={item.slider?.hi}
                step={item.slider?.step}
                save={(v) => edit(() => setInputs(dsl, { [name]: +v }), 'let' + item.index)}
              />
            </ParameterRange>
          ))}
        </details>
      )}
      <button className="ms-section-open" onClick={() => expand(!open)}>
        {open ? <ChevronDown /> : <ChevronRight />} 작도 영역과 수식
      </button>
      {(open || !s.frame) && (
        <>
          <div className="ms-pair">
            {(['x', 'y', 'width', 'height'] as const).map((k, i) => (
              <MathField
                key={k}
                name={['왼쪽', '아래', '폭', '높이'][i]}
                value={frame[k]}
                save={(v) => edit(() => setFrame(dsl, { ...frame, [k]: +v }), k)}
              />
            ))}
          </div>
          {!s.frame && (
            <button onClick={() => edit(() => setFrame(dsl, frame))}>
              <Plus /> 현재 영역 고정
            </button>
          )}
          {axes && (
            <>
              <label className="km-toggle">
                원점과 축 이름
                <input
                  type="checkbox"
                  checked={fields.showLabels !== 'false'}
                  onChange={(e) => edit(() => setAxes(dsl, true, { showLabels: e.target.checked }))}
                />
              </label>
              <div className="ms-pair">
                {['xMin', 'xMax', 'yMin', 'yMax'].map(
                  (k, i) =>
                    Number.isFinite(+fields[k]) && (
                      <MathField
                        key={k}
                        name={['x 시작', 'x 끝', 'y 시작', 'y 끝'][i]}
                        value={+fields[k]}
                        save={(v) => edit(() => setAxes(dsl, true, { [k]: +v }), k)}
                      />
                    ),
                )}
              </div>
            </>
          )}
          <label className="km-field">
            <span>수식 조판</span>
            <SearchSelect
              aria-label="수식 조판"
              value={unquote(s.meta.get('mathRenderer')?.value) || 'upmath'}
              onValueChange={(next) => set('mathRenderer', quote(next))}
            >
              <option value="upmath">Upmath 우선</option>
              <option value="mathjax">MathJax · 로컬</option>
            </SearchSelect>
          </label>
          <p>기본 설정은 캐시에 없는 수식만 Upmath에 보냅니다. 연결이 안 되면 이 기기에서 MathJax로 조판합니다.</p>
          <button onClick={() => source(0)}>
            <CodeXml /> 전체 원문 편집
          </button>
        </>
      )}
    </div>
  )
}
