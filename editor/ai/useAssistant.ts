import { metric } from '../workspace/analytics'
import { aiMedium, usageGroup, type Dimensions } from '../../src/workspace/product-events'
import type { CompositionDraft } from './create/useComposition'
import { creativeIntent, type Creation } from '../../src/assistant/creation'
import { finnoKoreanSource } from '../../src/maps/finno-korean'
import { hyperwarId, isHyperwar } from '../../src/assistant/territories'
import { parseResult, applyResolvedResult, isEmpty, type EditScope } from '../../src/assistant/patch'
import { useImageSearch } from './useImageSearch'
import { useImageInputs, type Attachment } from './useImageInputs'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DraftError,
  generateFigure,
  type RenderCheck,
  type ProgressEvent,
  type Version,
} from '../../src/assistant/engine'
import { ProviderError } from '../../src/assistant/wire'
import { currentSelection } from './selectionContext'
import type { FocusContext } from '../../src/assistant/protocol'
import { node } from '../model'
import type { Entry } from '../assets/library-data'
import type { Frame } from '../workspace/useDocuments'
import type { Reference } from '../assets/Reference'
import { draw, type Drawing } from '../render'
import { useConnection, modelName } from './connection'
import { complete } from './transport'
import { mathAttachments } from './mathAttachments'
import { mathPositions, mathBranches, motionSolver } from './mathFocus'
import { inspectRender, mathWarnings, resolveProposedMath, sampleSelection } from './proof'
import { factory, guidance, prepareExamples, relevant, type Source } from './sources'
export type Option = Version<Drawing>
export type Status = 'search' | 'snapshot' | ProgressEvent['stage'] | 'finished' | 'stopped' | 'error'
type Job = {
  creation?: Creation
  step: Status
  task: string
  model: string
  channel: 'api' | 'chatgpt'
  started: number
  source: Frame
  before?: RenderCheck<Drawing>
  versions: Option[]
  items: Source[]
  queries: string[]
  lookupIssue?: string
  images: Attachment[]
  context?: FocusContext
  subject?: string
  only: string[]
  review: number
  reviews: number
  attempt: number
  characters?: number
  tokens?: number
  report?: string
  issue?: string
  rejected?: string
  recovery?: { hints: string; run: (value: string, signal: AbortSignal) => Promise<Option> }
  missing?: number
  errorKind?: ProviderError['kind']
}
const working = (job?: Job) => !!job && !['error', 'finished', 'stopped'].includes(job.step)
export type Assistant = ReturnType<typeof useAssistant>
type Props = {
  mathIds: string[]
  mathDrives: ReadonlyMap<string, string>
  active: boolean
  present: boolean
  frame: Frame
  rows: Entry[]
  reference?: Reference
  reveal: () => void
  close: () => void
  openExample: (id: string) => void
  commit: (version: Option, original: Frame) => void
  separate: (v: Option, source: Frame) => Promise<void>
}
export function useAssistant({
  mathIds,
  mathDrives,
  frame,
  rows,
  reference,
  active,
  present,
  reveal,
  close,
  openExample,
  commit,
  separate,
}: Props) {
  const connection = useConnection()
  const [open, show] = useState(false)
  const creationDraft = useRef<CompositionDraft | undefined>(undefined)
  const [studio, openStudio] = useState(false)
  const [design, chooseDesign] = useState<Creation>()
  const [mathIntent, setMathIntent] = useState(false)
  const [settings, setup] = useState(false)
  const [prompt, type] = useState('')
  const [only, limit] = useState(false)
  const [original, include] = useState(false)
  const [pins, pin] = useState<string[]>([])
  const [excluded, exclude] = useState<string[]>([])
  const [once, single] = useState(false)
  const [auto, chooseAuto] = useState(true)
  const [job, update] = useState<Job>()
  const [index, select] = useState(0)
  const [focus, inspect] = useState(true)
  const [receipt, message] = useState('')
  const [last, remember] = useState<string[]>([])
  const [again, restart] = useState(0)
  const control = useRef<AbortController | undefined>(undefined)
  const [confirm, ask] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const busy = working(job)
  const files = useImageInputs(busy)
  const current = job?.versions[index]
  const stale = !!job && (job.source.doc !== frame.doc || job.source.hidden !== frame.hidden)
  const [dismissed, omit] = useState('')
  const [preview, picture] = useState<{ frame: Frame; key: string; value: FocusContext }>()
  const basis = useMemo(() => {
    if (!current || !job) return frame
    return mathIds.length ? { ...job.source, doc: current.doc, drawing: current.drawing } : job.source
  }, [current, job?.source, frame, mathIds.length])
  const context = useMemo(
    () => (active && open ? currentSelection(basis, mathIds, mathDrives) : undefined),
    [active, open, basis, mathIds, mathDrives],
  )
  const mathMode = mathIntent || context?.ids.some((id) => node(basis.doc, id)?.type === 'mathDiagram')
  const selected = context?.editable ?? []
  const contextual = !!context && (only || context.key !== dismissed)
  const sample = contextual && preview?.frame === basis && preview.key === context?.key ? preview.value : undefined
  useEffect(() => {
    if (!context || !contextual || sample || busy) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      void sampleSelection(basis, context, abort.signal)
        .then((value) => {
          if (!abort.signal.aborted) picture({ frame: basis, key: context.key, value })
        })
        .catch(() => {
          /* The submit path retries and reports failures. */
        })
    }, 130)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [context, contextual, sample, busy, basis])
  useEffect(() => {
    if (context?.key && dismissed && context.key !== dismissed) omit('')
  }, [context?.key, dismissed])
  function referSelection(on: boolean) {
    if (!on) limit(false)
    omit(on ? '' : (context?.key ?? ''))
  }
  const picked = only ? selected : []
  const panel = open && active
  const query = prompt.trim()
  const activeDoc = current?.doc ?? frame.doc
  const imageTask = activeDoc.marks?.length
    ? '현재 도판의 요소를 첨부 이미지에 맞게 수정해 줘. 요청과 관련 없는 요소는 유지해 줘.'
    : '첨부 이미지를 보고 도형, 글자, 배치가 잘 맞도록 편집 가능한 도판으로 재현해 줘.'
  const request = query || (files.images.length ? imageTask : '')
  const creation =
    isEmpty(activeDoc) && !picked.length
      ? creativeIntent(query, design, !!files.images.length || !!pins.length || original)
      : undefined
  const amount = auto ? connection.examples : 0
  const look = useImageSearch({
    active: panel && !settings,
    enabled: amount > pins.length,
    files: files.images,
    pending: files.pending,
    busy,
    connection,
    present,
  })
  const tracking: 'ready' | 'running' | undefined =
    busy || look.running ? 'running' : current ? 'ready' : undefined
  const items = useMemo(
    () =>
      panel && (query || pins.length || files.images.length)
        ? relevant(rows, query, activeDoc, amount, pins, excluded, look.result)
        : [],
    [panel, query, rows, activeDoc, amount, pins, excluded, files.images, look.result],
  )
  const sendOriginal = !!reference && original
  useEffect(() => {
    include(false)
  }, [reference?.src])
  useEffect(() => {
    if (!active) { setup(false); openStudio(false) }
  }, [active])
  useEffect(() => {
    if (!present) control.current?.abort()
  }, [present])
  useEffect(() => () => control.current?.abort(), [])
  function launch(selectedOnly?: boolean, math = false) {
    setMathIntent(math)
    if (selectedOnly !== undefined) {
      omit('')
      limit(selectedOnly)
    }
    show(true)
    inspect(true)
    reveal()
    restart((n) => n + 1)
  }
  function hide() {
    show(false)
    setup(false)
    close()
  }
  function stop() {
    control.current?.abort()
  }
  function decision(action: Dimensions<'AI Decision'>['action']) {
    if (job) metric('AI Decision', { action, medium: aiMedium(!!job.images.length, !!job.context) })
  }
  function reset(restore = false, applied = false) {
    if (!applied && !restore && current) decision('discard')
    stop()
    control.current = undefined
    if (restore && job) type(job.task)
    if (!restore) {
      files.clear()
      chooseDesign(undefined)
    }
    update(undefined)
    select(0)
    inspect(true)
    message('')
    ask(false)
  }
  const addPin = (id: string) => {
    if (pins.length < 3 && !pins.includes(id)) pin([...pins, id])
    exclude(excluded.filter((x) => x !== id))
  }
  const remove = (id: string) => {
    pin(pins.filter((x) => x !== id))
    exclude([...excluded, id])
  }
  function begin(text = request, retry = false) {
    const task = text.trim()
    if (!task || busy || files.pending || settings || connection.loading || control.current || !present) return
    if (!connection.configured || !modelName(connection)) {
      setup(true)
      return
    }
    if (!current && only && !selected.length) {
      message('수정할 레이어를 선택하거나 전체 도판으로 바꿔 주세요.')
      return
    }
    const signalControl = new AbortController()
    control.current = signalControl
    const signal = signalControl.signal
    const start = current ?? undefined
    const source = start && job ? job.source : frame
    const input = start?.doc ?? source.doc
    const scoped = start && job ? job.only : picked
    const prior = job && start ? job.versions.slice(0, index + 1).slice(-7) : []
    const reviews = retry || once ? 0 : connection.reviews
    const correction =
      retry && job?.rejected
        ? 'Validation failure: ' +
          job.issue +
          '\nDo not repeat the failed step. Only patch the current valid figure.'
        : undefined
    const initial: Job = {
      source,
      creation: retry
        ? job?.creation
        : isEmpty(input) && !scoped.length
          ? creativeIntent(task, design, !!files.images.length || !!pins.length || sendOriginal)
          : undefined,
      task,
      items: retry && job ? job.items : items,
      queries: look.result.queries,
      images: files.images,
      subject: contextual ? context?.caption : undefined,
      versions: prior,
      only: scoped,
      channel: connection.channel,
      model: modelName(connection),
      started: Date.now(),
      step: 'search',
      reviews,
      review: 0,
      attempt: 0,
      before: start ? job?.before : undefined,
    }
    metric('AI Start', {
      mode: retry
        ? 'retry'
        : start
          ? 'follow-up'
          : scoped.length
            ? 'selection'
            : input.marks?.length
              ? 'edit'
              : 'blank',
      medium: aiMedium(!!files.images.length, contextual),
    })
    let stageOfFailure: Dimensions<'AI Result'>['outcome'] = 'reference'
    let pass: Dimensions<'AI Invalid'>['phase'] = 'compose'
    let consumed = 0,
      passes = 0
    function resultEvent(outcome: Dimensions<'AI Result'>['outcome']) {
      metric('AI Result', { channel: initial.channel, outcome })
      metric('AI Usage', usageGroup(consumed, passes))
    }
    select(Math.max(0, prior.length - 1))
    update(initial)
    type('')
    inspect(true)
    message('')
    ask(false)
    remember((items) => [task, ...items.filter((s) => s !== task)].slice(0, 8))
    const patch = (value: Partial<Job>) => {
      if (control.current === signalControl) update((j) => (j ? { ...j, ...value } : j))
    }
    const run = async () => {
      const lookup = await look.ready(signal)
      signal.throwIfAborted()
      const examples =
        retry && job
          ? job.items
          : relevant(rows, task === imageTask ? '' : task, input, amount, pins, excluded, lookup)
      patch({ items: examples, queries: lookup.queries, lookupIssue: lookup.problem })
      const refs = await prepareExamples(examples, signal, sendOriginal ? reference : undefined)
      if (initial.creation) {
        refs.editable.clear()
        for (const row of refs.examples) delete row.spec
      }
      if (!initial.creation && !scoped.length && isEmpty(input) && isHyperwar(task))
        refs.editable.set(hyperwarId, finnoKoreanSource())
      signal.throwIfAborted()
      stageOfFailure = 'snapshot'
      patch({ step: 'snapshot', missing: refs.missing.length })
      let selectedArea: FocusContext | undefined
      const scope: EditScope = {
        selected: scoped,
        creation: initial.creation,
        hidden: source.hidden,
        mathPositions,
        mathAttachments: await mathAttachments(basis, contextual ? context : undefined, task, signal),
        mathMotion: motionSolver(() => selectedArea, signal),
        mathBranches: (mark, path) => mathBranches(selectedArea, mark, path),
      }
      const before = start ?? (await inspectRender(source.drawing, source.hidden, signal))
      if (!start) before.notes.push(...mathWarnings(input, scope))
      signal.throwIfAborted()
      selectedArea =
        context && contextual ? (sample ?? (await sampleSelection(basis, context, signal))) : undefined
      signal.throwIfAborted()
      patch({ before: initial.before ?? before, context: selectedArea })
      let versions = prior
      let tick = 0
      const create = factory(before.drawing, refs.editable)
      const render = async (doc: Frame['doc'], signal: AbortSignal) => {
        const drawing = await draw(doc)
        signal.throwIfAborted()
        const proof = await inspectRender(drawing, source.hidden, signal)
        if (doc.marks?.length && proof.notes.includes('표시되는 요소가 없습니다.'))
          throw Error('아트보드 안에 보이는 도형이 없습니다. 좌표와 크기를 확인해 주세요.')
        resolveProposedMath(doc, versions.at(-1)?.doc ?? input, scope)
        proof.notes.push(...mathWarnings(doc, scope))
        return proof
      }
      let hints = ''
      stageOfFailure = 'unknown'
      const result = await generateFigure({
        task,
        source: input,
        before,
        scope,
        focus: async (doc, proof) => {
          if (context && contextual && context.math.length && doc !== input) {
            const scene = { ...source, doc, drawing: proof.drawing }
            const next = currentSelection(scene, context.math, context.drives)
            selectedArea = next?.math.length ? await sampleSelection(scene, next, signal) : undefined
            scope.mathAttachments = await mathAttachments(scene, next, task, signal)
          }
          return selectedArea
        },
        attachments: files.images.map((f) => f.src),
        examples: refs.examples,
        editable: refs.editable,
        create,
        guidance: (doc, stage) =>
          (hints = guidance(
            [task, ...lookup.queries, ...(mathMode ? ['수학 작도'] : [])].join(' '),
            doc,
            examples,
            before.drawing,
            scope,
            stage,
            selectedArea?.info,
            refs.editable,
          )),
        reviews,
        correction,
        signal,
        generate: (request, progress) => complete(connection, request, progress, signal),
        progress: ({ stage, characters, review, attempt, tokens }) => {
          if (stage === 'compose' || stage === 'review' || stage === 'repair') pass = stage
          if (tokens !== undefined) consumed = tokens
          passes = attempt
          if (characters !== undefined && Date.now() - tick < 90) return
          tick = Date.now()
          patch({ step: stage, characters, review, attempt, tokens })
        },
        render: (doc) => render(doc, signal),
        propose: (v) => {
          versions = [...versions, v]
          patch({ versions })
          select(versions.length - 1)
        },
      }).catch((e) => {
        if (e instanceof DraftError && !signal.aborted) {
          const base = versions.at(-1)?.doc ?? input
          patch({
            recovery: {
              hints,
              run: async (value, signal) => {
                signal.throwIfAborted()
                const next = await applyResolvedResult(
                  base,
                  parseResult(value),
                  { ...scope, mathMotion: motionSolver(() => selectedArea, signal) },
                  refs.editable,
                  create,
                )
                const proof = await render(next.doc, signal)
                return {
                  ...next,
                  ...proof,
                  review: versions.at(-1)?.review ?? 0,
                  summary: next.summary || '브라우저에서 직접 수정했습니다.',
                }
              },
            },
          })
        }
        throw e
      })
      resultEvent(result.valid ? 'generated' : 'no-change')
      patch({ step: 'finished', characters: undefined, ...result })
    }
    void run()
      .catch((e) => {
        resultEvent(
          signal.aborted
            ? 'cancelled'
            : e instanceof DraftError
              ? e.category
              : e instanceof ProviderError
                ? e.kind
                : stageOfFailure,
        )
        if (!signal.aborted && e instanceof DraftError) metric('AI Invalid', { cause: e.category, phase: pass })
        if (signal.aborted) patch({ step: 'stopped' })
        else
          patch({
            step: 'error',
            issue: e instanceof Error ? e.message.slice(0, 360) : '작업이 중단되었습니다.',
            rejected: e instanceof DraftError ? e.answer : undefined,
            errorKind: e instanceof ProviderError ? e.kind : undefined,
          })
      })
      .finally(() => {
        if (control.current === signalControl) control.current = undefined
      })
  }
  function addLocal(version: Option) {
    if (!job || busy || !job.recovery) return
    decision('local-fix')
    select(job.versions.length)
    inspect(true)
    update({
      ...job,
      step: 'finished',
      issue: undefined,
      recovery: undefined,
      rejected: undefined,
      report: version.summary,
      versions: [...job.versions, version],
    })
  }
  function apply() {
    if (!job || !current || stale || busy) return
    commit(current, job.source)
    decision('apply')
    reset(false, true)
    message('변경안을 적용했습니다. 실행 취소로 되돌릴 수 있습니다.')
  }
  async function toTab() {
    if (current && job && !busy) {
      try {
        await separate(current, job.source)
        decision('new-tab')
      } catch (e) {
        message(e instanceof Error ? e.message : '새 탭을 열 수 없습니다.')
      }
    }
  }
  async function acceptDesign(value: Option, tab: boolean) {
    if (busy || !present || stale) throw Error('도판이 바뀌었습니다. 열어 둔 문서를 확인하세요.')
    if (tab) {
      await separate(value, { ...frame, hidden: new Set<string>() })
    } else {
      if (!isEmpty(frame.doc)) throw Error('작성 중인 도판이 있습니다. 새 탭으로 열어 주세요.')
      commit(value, frame)
      reset(false,true)
      message('창작 도판을 적용했습니다. 글자를 더블클릭하거나 요소의 손잡이를 움직여 다듬으세요.')
    }
    openStudio(false)
  }
  return {
    open,
    studio,
    openStudio,
    creationDraft,
    acceptDesign,
    empty: isEmpty(frame.doc),
    look,
    openExample,
    files,
    context,
    sample,
    artworkSource: contextual && !stale ? basis : null,
    contextual,
    referSelection,
    request,
    imageTask,
    launch,
    hide,
    prompt,
    mathMode,
    design,
    chooseDesign,
    creation,
    type,
    connection,
    settings,
    setup,
    job,
    busy,
    current,
    stale,
    index,
    select,
    apply,
    addLocal,
    toTab,
    tracking,
    once,
    single,
    begin,
    reset,
    stop,
    receipt,
    only,
    limit,
    selected,
    pins,
    addPin,
    remove,
    excluded,
    restore: () => exclude([]),
    auto,
    chooseAuto,
    items,
    original: sendOriginal,
    include,
    reference,
    rows,
    focus,
    inspect,
    last,
    again,
    confirm,
    ask,
    textRef,
  }
}
