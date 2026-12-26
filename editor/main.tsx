import { t as tr } from '../src/i18n/index'
import { TableScope } from './charts/table/TableScope'
import { Desktop, importFiles } from './desktop/Desktop'
import { insertPaper } from '../src/workspace/paper-group'
import { useAssistant } from './ai/useAssistant'
import { AssistantPanel, ProofStage } from './ai/AssistantPanel'
import { ConnectionDialog } from './ai/ConnectionDialog'
import { initialLayer } from './science-catalog'
import type { PanelMemory } from './panel-memory'
import { ElementForm } from './assets/SavedElements'
import { loadElement, type PlaceSaved, type SaveRequest } from './assets/saved-elements'
import { placeElement } from '../src/workspace/layer-element'
import { useDocuments, type DocumentWorkspace, type FileTab, type Frame, blank } from './workspace/useDocuments'
import { QuickSearch } from './workspace/QuickSearch'
import { DocumentTabs } from './workspace/DocumentTabs'
import { useLocalDrafts, type Draft } from './workspace/local-drafts'
import { RecentDocuments } from './workspace/RecentDocuments'
import { fitPage } from '../src/workspace/artboard'
import { isPiece, clickPiece, firstPiece, type Assembly } from '../src/apparatus/piece-compose'
import { DrawingInspector } from './drawing/DrawingInspector'
import { defaults, toolKey, writingTool } from './drawing/drawing-tools'
import { isDrawTool } from './model'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { finishStartup } from './startup'
import { X } from 'lucide-react'
import { FileBar, OutputBar, Rail, ShortcutDialog } from './workspace/Workspace'
import { Button } from './components/ui/button'
import { Dialog, DialogTitle, DialogDescription, DialogContent } from './components/ui/dialog'
import { apply, download, label, markPath, node, parent, type Document, type Tool } from './model'
import { initAnalytics, useDocumentEvents, editorError, workspaceEvent } from './workspace/analytics'
import { draw, exportSVG, imageMark, moveDrawing, type Drawing } from './render'
import type { CommitChanges } from './canvas/useDropPreview'
import { useSelection } from './canvas/useSelection'
import { MultiInspector, SelectionMenu } from './canvas/SelectionTools'
import { ArrangePanels } from './workspace/ArrangePanels'
import type { GridSource } from '../src/workspace/panel-grid'
import { layerSelection, type Selection } from './canvas/selection'
import { useGestureEdit } from './canvas/useGestureEdit'
import { legendForMap } from '../src/maps/map-key'
import { MathProvider, useMathDialog } from './math/MathProvider'
import { IllustrationProvider, useIllustrationDialog } from './illustration/IllustrationProvider'
import { LabProvider, useLabDialog } from './physics/suspension/LabProvider'
import { experimentFor } from '../src/integrated/catalog'
import { MapProvider } from './maps/MapProvider'
import { createObject, type Insert } from './objects'
import { InsertDialog } from './assets/Insert'
import type { FigureMark } from '../src/types'
import { hasSciencePart } from './science-handles'
import type { CircuitMark } from '../src/circuits/circuit-types'
import { removeWireRange, type WireRange } from '../src/circuits/circuit-edit'
import { CanvasSpace, initialReference, type Reference, type ReferenceImage } from './assets/Reference'
import type { FigureFormat } from './science-catalog'
import { Library } from './assets/Library'
import { readFigure, type LibraryMode } from './assets/library-data'
import {PropertySource, createPropertyStore} from './properties/property-store'
import { Stage, type StageMemory } from './canvas/Stage'
import { Inspector } from './Inspector'
import { Layers } from './canvas/Layers'
import { syncChartEdits } from '../src/charts/plot-links'
import { developSurveys } from '../src/earth/isoline/open'
import { assertFigureSchema } from '../src/validate'
import './style.css'
import './workspace/workspace.css'

function Editor({ desk, tab, active }: { desk: DocumentWorkspace; tab: FileTab; active: boolean }) {
  const { seed } = tab
  const usage = useDocumentEvents(
    seed.entry ?? (seed.empty ? 'blank' : seed.resume ? 'restore' : seed.reference ? 'reference' : 'file'),
    active,
  )
  const [propertyStore] = useState(createPropertyStore)
  const { rows } = desk
  const [file, name] = useState(seed.title),
    [state, set] = useState<Frame>(seed.frame)
  const panels = useRef<PanelMemory>({ catalog: {} }).current
  const memory = useRef<StageMemory>({ ...seed.view }).current
  const loading = useRef<Promise<Drawing> | undefined>(undefined)
  const [tool, setTool] = useState<Tool>('select'),
    [preview, view] = useState(false)
  const [style, setStyle] = useState(defaults)
  const illustrations = useIllustrationDialog(state)
  const lab = useLabDialog(state.drawing, seed.labs, desk.autosave.changed)
  const [arranging, arrange] = useState<GridSource>()
  const [searching, showSearch] = useState(false)
  const [inserting, showInsert] = useState(false)
  const [savingElement, askStore] = useState<SaveRequest>()
  const [savedElement, showSaved] = useState<string>()
  const [help, showHelp] = useState(false)
  const [clean, hidePanels] = useState(false)
  const [zoomHost, attachZoom] = useState<HTMLDivElement | null>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const [reference, refer] = useState<Reference | undefined>(seed.reference)
  const math = useMathDialog(state.drawing, state.id, reference, !state.doc.marks?.length)
  const drafts = useLocalDrafts(state, file, reference)
  useLayoutEffect(() => {
    drafts.start(seed.frame, seed.title, seed.reference, seed.resume)
    if (!seed.empty && !seed.resume) void drafts.save()
  }, [seed])
  const [recents, showRecent] = useState<Promise<void>>()
  const recent = () => showRecent(desk.ready())
  const diskToken = useRef(seed.diskToken)
  const writeJSON = async (overwrite: boolean) => {
    try {
      const text = JSON.stringify(state.doc, null, 2)
      if (window.figureStudio) {
        const saved = await window.figureStudio.save({ title: file, text, format: 'json', token: overwrite ? diskToken.current : undefined })
        if (!saved) return
        diskToken.current = saved.token
        name(saved.name.replace(/(\.figure)?\.json$/i, ''))
      } else download(file + '.figure.json', text, 'application/json')
      usage.exported('json')
      drafts.backedUp()
    } catch (e) {
      editorError('export')
      warn(String(e))
    }
  }
  const saveJSON = () => void writeJSON(false)
  const saveFile = () => window.figureStudio ? void writeJSON(true) : void drafts.save()
  const [library, setLibrary] = useState<false | LibraryMode>(seed.library ? 'open' : false),
    [librarySearch, startSearch] = useState<{ query: string; preview?: number } | undefined>(seed.library),
    [code, edit] = useState<string>(),
    [error, warn] = useState('')
  useEffect(() => {
    if (drafts.status === 'failure') editorError('autosave')
    if (library) workspaceEvent('library')
    if (preview) workspaceEvent('preview')
    if (reference && active) workspaceEvent('reference')
  }, [drafts.status, library, preview, reference, active])
  const browse = (mode: false | LibraryMode, initial?: { query: string; preview?: number }) => {
    startSearch(initial)
    setLibrary(mode)
  }
  const [left, toggleLeft] = useState(innerWidth >= 760),
    [right, toggleRight] = useState(innerWidth >= 950)
  const input = useRef<HTMLInputElement>(null),
    version = useRef(0)
  const undo = useRef<Frame[]>([]),
    redo = useRef<Frame[]>([]),
    merge = useRef({ key: '', time: 0 })
  const display =
    reference?.caption && file === reference.name + tr('-재현') ? tr('{0} · 재현', reference.caption) : desk.title(file)
  useEffect(() => {
    const mobile = matchMedia('(max-width: 759px)')
    const wide = matchMedia('(min-width: 950px)')
    const layout = () => {
      toggleLeft(!mobile.matches)
      toggleRight(wide.matches)
    }
    mobile.addEventListener('change', layout)
    wide.addEventListener('change', layout)
    return () => {
      mobile.removeEventListener('change', layout)
      wide.removeEventListener('change', layout)
    }
  }, [])
  useEffect(() => {
    const src = reference?.src
    return () => {
      if (src?.startsWith('blob:')) URL.revokeObjectURL(src)
    }
  }, [reference?.src])
  function showReference(image: ReferenceImage, fresh: boolean) {
    const next = initialReference(image)
    if (fresh) {
      const page = { width: image.width, height: image.height }
      void open(tr('{0}-재현', image.name), Promise.resolve({ ...blank, page }), next)
    } else {
      refer(next)
      browse(false)
      warn('')
      if (innerWidth < 760) {
        toggleLeft(false)
        toggleRight(false)
      }
    }
  }
  async function open(
    file: string,
    content: Promise<unknown>,
    source?: Reference,
    resume?: Draft,
    preferred?: FigureFormat,
  ) {
    try {
      await desk.open(file, content, source, resume, preferred)
      browse(false)
      warn('')
    } catch (e) {
      editorError('open')
      browse(false)
      warn(String(e))
    }
  }
  function step(back: boolean) {
    const src = back ? undo : redo,
      dst = back ? redo : undo
    if (!state || !src.current.length) return
    version.current++
    merge.current.key = ''
    dst.current.push(state)
    const frame = src.current.pop()!
    set(frame)
    if (tool === 'wire' || frame.focusWire) setTool('select')
    warn('')
  }
  async function change(
    doc: Document,
    id = state!.id,
    key = '',
    hidden = state!.hidden,
    placed?: Drawing,
    focusPart = id === state?.id ? state.focusPart : undefined,
    pick?: Selection,
    validEdit?: () => boolean,
  ) {
    if (!state) return false
    const token = ++version.current
    try {
      const prepared = developSurveys(syncChartEdits(state.doc, doc))
      if (prepared !== doc) {
        doc = prepared
        placed = undefined
      }
      const drawing = placed ?? (doc === state.doc ? state.drawing : await (loading.current = draw(doc)))
      if (token !== version.current || (validEdit && !validEdit())) return false
      if (
        !key ||
        key !== merge.current.key ||
        (!key.startsWith('drag') && Date.now() - merge.current.time > 650)
      ) {
        undo.current.push(state)
        if (undo.current.length > 60) undo.current.shift()
      }
      merge.current = { key, time: Date.now() }
      redo.current = []
      const mark = node(doc, id)
      if (doc !== state.doc) {
        const added = (doc.marks?.length ?? 0) > (state.doc.marks?.length ?? 0)
        usage.edit(added ? mark?.type ?? doc.marks?.at(-1)?.type : undefined)
      }
      const focused =
        focusPart &&
        mark &&
        (mark.type === 'circuit'
          ? (mark as CircuitMark).components.some((c) => c.id === focusPart)
          : hasSciencePart(mark, focusPart))
      const layers = pick?.layers ?? (!pick && id === state.id ? state.layers : undefined)
      const parts =
        pick?.parts ?? (!pick && id === state.id && focusPart === state.focusPart ? state.parts : undefined)
      const valid = focused && parts?.filter((q) => hasSciencePart(mark, q.focus))
      set({
        doc,
        drawing,
        id,
        hidden,
        layers,
        focusPart: focused ? focusPart : undefined,
        parts: valid && valid.length ? valid : undefined,
        focusWire: pick?.focusWire,
      })
      warn('')
      edit(undefined)
      return true
    } catch (e) {
      if (token === version.current) {
        editorError('render')
        warn(String(e))
      }
      return false
    } finally {
      if (token === version.current) loading.current = undefined
    }
  }
  function placeMap(id: string, x: number, y: number, key: string) {
    if (!state || !Number.isFinite(x) || !Number.isFinite(y)) return
    const mark = node(state.doc, id)
    if (!mark || (mark.type !== 'worldMap' && mark.type !== 'koreaMap') || (mark.x === x && mark.y === y)) return
    const path = markPath(id)
    const doc = apply(state.doc, [
      [[...path, 'x'], x],
      [[...path, 'y'], y],
    ])
    // Nested layout, auto-sizing, or named dependencies may move other marks.
    if (!state.doc.page || id.includes('.') || mark.name || state.doc.layout || state.doc.autosize) {
      return change(doc, id, key)
    }
    const positions = new Map(state.drawing.positions)
    positions.set(id, { x, y })
    return change(doc, id, key, state.hidden, { ...state.drawing, positions })
  }
  const commit: CommitChanges = (changes, key) => {
    if (!state || !changes.length) return
    const placed = key ? undefined : moveDrawing(state.doc, state.drawing, changes)
    return change(apply(state.doc, changes), state.id, key, state.hidden, placed)
  }
  const { update, store, discard } = useGestureEdit(state.doc, state.id, commit, active)
  function editCircuit(id: string, mark: CircuitMark, part?: string) {
    if (part) setTool('select')
    if (state) void change(apply(state.doc, [[markPath(id), mark]]), id, '', state.hidden, undefined, part ?? '')
  }
  function cutWire(id: string, range: WireRange) {
    if (!state) return
    try {
      const circuit = node(state.doc, id)
      if (circuit?.type !== 'circuit') return
      const mark = removeWireRange(circuit as CircuitMark, range)
      // A second Delete must never remove the parent of the span just cut.
      void change(apply(state.doc, [[markPath(id), mark]]), tool === 'wire' ? id : '')
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
  }
  function add(mark: FigureMark, drawn = false, part?: string) {
    if (!state) return
    const marks = [...(state.doc.marks ?? []), mark]
    const focus =
      part ??
      (drawn && mark.type === 'flowDiagram'
        ? 'nodes:' + mark.nodes[0].id
        : drawn && mark.type === 'contourDrawing'
          ? 'shapes:' + mark.shapes[0].id
          : drawn && mark.type === 'columnChart'
            ? 'paint'
            : drawn && mark.type === 'strata'
              ? 'beds:' + mark.beds[0].id
              : drawn && mark.type === 'trajectory'
                ? 'arcs:' + mark.arcs[0].id
                : drawn && mark.type === 'inclineTrack'
                  ? 'profile'
                  : undefined)
    const paper = mark.type === 'examPaper' && insertPaper(state.doc, mark, state.hidden)
    const committed = paper
      ? change(paper.doc, '0', '', paper.hidden)
      : change({ ...state.doc, marks }, String(marks.length - 1), '', state.hidden, undefined, focus)
    if (
      !drawn ||
      !style.repeat ||
      mark.type === 'table' ||
      mark.type === 'numberLine' ||
      mark.type === 'signalPlot' ||
      mark.type === 'trajectory' ||
      mark.type === 'pendulum' ||
      mark.type === 'strata' ||
      mark.type === 'inclineTrack' ||
      mark.type === 'columnChart' ||
      writingTool(tool)
    )
      setTool(mark.type === 'circuit' ? 'wire' : 'select')
    if (innerWidth < 760) {
      toggleLeft(false)
      toggleRight(false)
    }
    return committed
  }
  const insert: Insert = (kind, at, separate, pose) => {
    if (!state) return
    showInsert(false)
    const experiment = experimentFor(kind)
    if (kind === 'mathBlank') math.actions.start(at)
    else if (experiment && !at) lab.actions.science(experiment)
    else if (kind === 'suspensionLab' && !at) lab.actions.start()
    else if (kind === 'bitmapPlate') illustrations.actions.start({ at })
    else if (kind === 'image') imageInput.current?.click()
    else {
      if (
        isPiece(kind) &&
        !at &&
        !separate &&
        state.id &&
        !state.layers &&
        !state.parts &&
        !state.hidden.has(state.id)
      ) {
        const m = node(state.doc, state.id)
        if (m?.type === 'apparatusScene' || m?.type === 'glassware') {
          const result = clickPiece(m as Assembly, kind, state.focusPart)
          if (result) {
            setTool('select')
            void change(
              apply(state.doc, [[markPath(state.id), result.next]]),
              state.id,
              '',
              state.hidden,
              undefined,
              result.key,
            )
            if (innerWidth < 760) toggleLeft(false)
            return
          }
        }
      }
      const mark = createObject(kind, state.drawing, state.doc.marks?.length ?? 0, at, pose)
      add(mark, false, isPiece(kind) || kind === 'calorimeter' ? firstPiece(mark as Assembly) : undefined)
    }
  }
  function select(id: string, focus?: string | WireRange) {
    if (state) {
      const focusPart = typeof focus === 'string' ? focus : undefined
      const focusWire = typeof focus === 'object' ? focus : undefined
      pick({ id, focusPart, focusWire })
    }
  }
  function pick({ id, layers, parts, focusPart, focusWire }: Selection) {
    if (!state || selectionTools.owner(id)) return
    merge.current.key = ''
    set((current) =>
      current?.doc === state.doc ? { ...current, id, layers, parts, focusPart, focusWire } : current,
    )
    setTool('select')
    warn('')
  }
  const placeSaved: PlaceSaved = async (entry, point) => {
    showInsert(false)
    if (innerWidth < 760) toggleLeft(false)
    setTool('select')
    const current = version.current
    try {
      const source = await loadElement(entry)
      if (current !== version.current) return
      const result = placeElement(
        state.doc,
        source,
        point ?? { x: state.drawing.width / 2, y: state.drawing.height / 2 },
      )
      const id = result.ids[0]
      workspaceEvent('reuse')
      void change(result.doc, id, '', state.hidden, undefined, '', { id })
    } catch (e) {
      warn(e instanceof Error ? e.message : tr('요소를 불러오지 못했습니다.'))
    }
  }
  const selectionTools = useSelection({
    arrange,
    place: placeSaved,
    store: (ids) => {
      const name = ids.length > 1 ? tr('새 그룹') : label(node(state.doc, ids[0]), Number(ids[0].split('.').at(-1)))
      askStore({ doc: state.doc, ids, hidden: state.hidden, title: name })
    },
    copied: desk.clipboard,
    doc: state?.doc ?? blank,
    state: state ?? { id: '' },
    hidden: state?.hidden ?? new Set(),
    select: pick,
    save: (next, selected, hidden) =>
      change(next, selected.id, '', hidden, undefined, selected.focusPart ?? '', selected),
    update,
    warn,
    activatePen: () => setTool('pen'),
    cutWire,
  })
  function fitContent(margin: number, extend = false) {
    if (!state) return
    try {
      const changes = fitPage(state.doc, selectionTools.bounds.current, margin, extend)
      commit(changes)
    } catch (error) {
      warn((error as Error).message)
    }
  }
  function chooseTool(next: Tool) {
    if (next === 'wire' && state) {
      const visible = (id: string) =>
        !selectionTools.owner(id) && ![...state.hidden].some((h) => id === h || id.startsWith(h + '.'))
      if (node(state.doc, state.id)?.type !== 'circuit' || !visible(state.id)) {
        const marks = state.doc.marks ?? []
        const i = marks.findLastIndex((m, i) => m.type === 'circuit' && visible(String(i)))
        if (i < 0) return insert('circuit')
        select(String(i))
      } else if (state.focusPart || state.focusWire || state.layers) select(state.id)
    } else if (next !== 'select' && state?.focusWire) {
      select(state.id)
    }
    if (selectionTools.framing) selectionTools.toggleFrame()
    setTool(next)
  }
  const ai = useAssistant({
    mathIds: math.actions.selected,
    mathDrives: math.actions.choices.drivers,
    active,
    present: desk.deck.open.some((v) => v.id === tab.id),
    frame: state,
    rows,
    reference,
    reveal: () => {
      chooseTool('select')
      selectionTools.close()
      hidePanels(false)
      view(false)
      toggleRight(true)
      if (innerWidth < 760) toggleLeft(false)
    },
    close: () => {
      if (innerWidth < 950) toggleRight(false)
    },
    openExample: (id) => void open(id, readFigure(id)),
    commit: (v, original) => {
      if (state.doc !== original.doc || state.hidden !== original.hidden) return
      const first = v.changes[0]?.path.match(/^\/marks\/(\d+)/)?.[1]
      const id =
        first && v.doc.marks?.[Number(first)]
          ? first
          : initialLayer(v.doc.marks ?? []) || (v.doc.marks?.length ? '0' : '')
      void change(v.doc, id, '', original.hidden, v.drawing, undefined, { id })
      setTool('select')
    },
    separate: async (v, source) =>
      desk.addProposal(tab, {
        doc: v.doc,
        drawing: v.drawing,
        id: initialLayer(v.doc.marks ?? []),
        hidden: new Set(source.hidden),
      }),
  })
  const assistant = () => {
    if (ai.open && right) ai.hide()
    else ai.launch()
  }
  const comparing = ai.open && ai.focus && !!ai.job && !!(ai.busy || ai.current) && !preview && !clean
  function action(cmd: string) {
    if (!state) return
    if (cmd === 'json') {
      edit(JSON.stringify(state.doc, null, 2))
      return
    }
    if (cmd === 'delete' && (state.focusWire || state.focusPart)) selectionTools.run('partDelete')
    else if (cmd === 'copy') selectionTools.run('duplicate')
    else if (cmd === 'delete' || cmd === 'up' || cmd === 'down') selectionTools.run(cmd)
  }
  useEffect(() => {
    if (!active) return
    function keyboard(e: KeyboardEvent) {
      if (e.defaultPrevented || (e.target as Element).closest('.document-tabs input')) return
      const target = e.target as Element
      if (target.closest('.sheet,.sheet-dialog')) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.defaultPrevented) {
          e.preventDefault()
          step(!e.shiftKey)
        }
        return
      }
      if (
        e.defaultPrevented ||
        !state ||
        help ||
        searching ||
        inserting ||
        library ||
        code !== undefined ||
        document.querySelector('[role=menu]:not([data-state=closed]),[role=dialog]:not([data-state=closed])') ||
        (e.target as Element).closest('input,textarea,select,[role=combobox],[contenteditable=true],[role=slider]')
      )
        return
      const k = e.key.toLowerCase(),
        mod = e.metaKey || e.ctrlKey
      if (mod && e.code === 'KeyK' && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        if (!e.repeat) assistant()
        return
      }
      if (comparing) {
        if (k === 'escape') {
          e.preventDefault()
          ai.inspect(false)
        }
        return
      }
      if (
        !e.altKey && !e.isComposing && e.keyCode !== 229 &&
        ((!mod && !e.shiftKey && e.code === 'Slash') || (mod && e.shiftKey && e.code === 'KeyP'))
      ) {
        e.preventDefault()
        if (!e.repeat) {
          view(false)
          showSearch(true)
        }
        return
      }
      if (k === 'escape') {
        if (preview) {
          view(false)
          return
        }
        if (clean) {
          hidePanels(false)
          return
        }
        if (selectionTools.framing) {
          selectionTools.toggleFrame()
          return
        }
        if (tool === 'wire' || state.focusPart || state.focusWire) select(state.id)
        else if (!state.layers && parent(state.id)) select(parent(state.id))
        else select('')
        view(false)
        return
      }
      if (preview) return
      if (!mod && !e.altKey && e.shiftKey && e.code === 'KeyR') {
        e.preventDefault()
        if (reference) refer({ ...reference, hidden: !reference.hidden })
        else browse('reference')
        return
      }
      if (
        !mod &&
        !e.altKey &&
        e.key === 'Tab' &&
        !e.shiftKey &&
        !(e.target as Element).closest('button:focus-visible,[role=button]:focus-visible,[role=separator]')
      ) {
        e.preventDefault()
        hidePanels(!clean)
        return
      }
      if (e.code === 'Slash' && (e.shiftKey || mod)) {
        e.preventDefault()
        if (mod) showInsert(true)
        else showHelp(true)
        return
      }
      if (mod && e.code === 'KeyS' && !e.altKey) {
        e.preventDefault()
        if (!e.repeat) {
          if (e.shiftKey) saveJSON()
          else saveFile()
        }
        return
      }
      if (mod && k === 'z') {
        e.preventDefault()
        step(!e.shiftKey)
        return
      }
      if (mod && k === 'y') {
        e.preventDefault()
        step(false)
        return
      }
      if (!isDrawTool(tool) && tool !== 'wire' && selectionTools.shortcut(e)) return
      if (mod || e.altKey) return
      if (k === 'i' || e.code === 'KeyI') {
        e.preventDefault()
        showInsert(true)
        return
      }
      if (k === 'delete' || k === 'backspace') {
        e.preventDefault()
        if (tool === 'wire' || isDrawTool(tool) || e.repeat) return
        action('delete')
        return
      }
      const next = toolKey(e)
      if (next) {
        e.preventDefault()
        chooseTool(next)
        return
      }
      if (tool === 'polygon' && (k === 'arrowup' || k === 'arrowdown')) {
        e.preventDefault()
        setStyle((s) => ({ ...s, sides: Math.min(32, Math.max(3, s.sides + (k === 'arrowup' ? 1 : -1))) }))
        return
      }
      if (isDrawTool(tool)) return
      if (k.startsWith('arrow') && !state.focusWire) {
        const n = e.shiftKey ? 10 : 1
        if (
          selectionTools.nudge(
            k === 'arrowleft' ? -n : k === 'arrowright' ? n : 0,
            k === 'arrowup' ? -n : k === 'arrowdown' ? n : 0,
          )
        )
          e.preventDefault()
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  const saveSVG = async () => {
    try {
      const text = exportSVG(state.drawing, state.hidden)
      if (window.figureStudio) {
        if (!await window.figureStudio.save({ title: file, text, format: 'svg' })) return
      } else download(file + '.svg', text, 'image/svg+xml')
      usage.exported('svg')
    } catch (e) {
      editorError('export')
      warn(String(e))
    }
  }
  const upload = () => {
    if (!window.figureStudio) return input.current?.click()
    void window.figureStudio.open().then(files => {
      if (files.length) browse(false)
      return importFiles(desk, files)
    }).catch(e => warn(String(e)))
  }
  const pristine =
    !!tab.starter &&
    !lab.actions.pending.size &&
    !ai.job &&
    !ai.prompt &&
    !ai.files.items.length &&
    state.doc === seed.frame.doc &&
    !reference &&
    file === seed.title &&
    tool === 'select' &&
    drafts.status === 'empty' &&
    !undo.current.length &&
    !redo.current.length
  useLayoutEffect(() => {
    desk.report(tab.id, {
      title: file,
      display,
      status: drafts.status,
      savedAt: drafts.savedAt,
      current: drafts.current,
      pristine,
      ai: ai.tracking,
    })
  }, [tab.id, file, display, drafts.status, drafts.savedAt, drafts.current, pristine, ai.tracking])
  useImperativeHandle(tab.control, () => ({
    rename: name,
    saveFile,
    exportSVG: saveSVG,
    exportJSON: saveJSON,
    canvasEdit: (doc, valid) => {
      if (loading.current || comparing || lab.actions.pending.size || !valid()) return Promise.resolve(false)
      const id = initialLayer(doc.marks ?? [])
      return change(doc, id, '', state.hidden, undefined, '', { id }, valid)
    },
    snapshot: () => ({
      title: file,
      frame: state,
      reference,
      labs: lab.snapshot(),
      view: { pan: memory.pan, zoom: memory.zoom, grid: memory.grid, rulers: memory.rulers },
    }),
    persist: async () => {
      const id = await drafts.persist()
      if (id) return { id, view: { pan: memory.pan, zoom: memory.zoom, grid: memory.grid, rulers: memory.rulers } }
    },
    canClose: () => drafts.status !== 'failure' && drafts.status !== 'writing',
    ready: async () => {
      if (loading.current) await loading.current.catch(() => {})
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      await drafts.ready()
    },
    openJSON: upload,
    recent,
    library: () => browse('open'),
    search: () => {
      if (comparing) ai.inspect(false)
      view(false)
      showSearch(true)
    },
    forget: drafts.forget,
  }))
  useLayoutEffect(() => {
    if (active) desk.autosave.changed()
  }, [active, state.id, state.layers, desk.autosave.changed])
  useEffect(() => {
    if (!active) {
      merge.current.key = ''
      selectionTools.highlight(undefined)
      selectionTools.close()
      browse(false)
      showRecent(undefined)
      showInsert(false)
      askStore(undefined)
      showHelp(false)
      showSearch(false)
      arrange(undefined)
    }
  }, [active])
  if (!active) return null
  const message = error && (
    <div className="alert" role="alert">
      {error}
      <button onClick={() => warn('')}>
        <X />
      </button>
    </div>
  )
  return (
    <MathProvider dialog={math} page={state.drawing} add={add} commit={commit} assistant={(hasSheet) => ai.launch(hasSheet, true)}>
    <IllustrationProvider dialog={illustrations} page={state.drawing} add={add} commit={commit}>
    <LabProvider dialog={lab} add={add} commit={commit}>
    <MapProvider
      page={state.drawing}
      legend={(map) => {
        if (state) add(legendForMap(map, state.drawing))
      }}
      create={(kind) => {
        if (!state) return
        const mark = createObject(kind, state.drawing, state.doc.marks?.length ?? 0)
        return mark.type === 'worldMap' || mark.type === 'koreaMap' ? mark : undefined
      }}
      add={add}
    >
      <input
        hidden
        ref={input}
        type="file"
        accept=".json,.kicedraw,.dsl"
        multiple
        aria-label={tr('JSON 파일 열기')}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) {
            browse(false)
            void desk.upload(files)
          }
        }}
      />
      <input
        hidden
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f || !state) return
          const token = version.current
          try {
            const mark = await imageMark(f, state.drawing)
            if (token === version.current) add(mark)
          } catch {
            warn(tr('PNG, JPEG 또는 WebP 이미지를 열 수 없습니다.'))
          }
        }}
      />
      <main
        id={'panel-' + tab.id}
        aria-labelledby={'tab-' + tab.id}
        className={clean && !preview ? 'hide-ui' : ''}
        onPointerDownCapture={(e) => {
          if (comparing && (e.target as Element).closest('.rail-left')) ai.inspect(false)
        }}
      >
        {state && (
          <>
            {!preview && (left || right) && (
              <div
                className="rail-dismiss"
                onPointerDown={() => {
                  toggleLeft(false)
                  toggleRight(false)
                }}
              />
            )}
            {!preview && (
              <Rail
                side="left"
                open={left}
                bar={
                  <FileBar
                    assistant={() => ai.launch()}
                    local={{
                      title: file,
                      rename: name,
                      recent,
                      save: saveFile,
                      status: drafts.status,
                    }}
                    name={display}
                    open={left}
                    toggle={() => {
                      toggleLeft(!left)
                      if (innerWidth < 760) toggleRight(false)
                    }}
                    create={desk.create}
                    load={upload}
                    library={() => browse('open')}
                    reference={() => browse('reference')}
                    help={() => showHelp(true)}
                    undo={undo.current.length ? () => step(true) : undefined}
                    redo={redo.current.length ? () => step(false) : undefined}
                  />
                }
              >
                <Layers
                  {...state}
                  select={select}
                  tools={selectionTools}
                  key={savedElement}
                  memory={panels}
                  tool={tool}
                  draw={(t) => {
                    chooseTool(t)
                    if (innerWidth < 760) toggleLeft(false)
                  }}
                  insert={insert}
                  library={() => browse('open')}
                  more={() => showInsert(true)}
                  toggle={(id) => {
                    const s = new Set(state.hidden)
                    if (s.has(id)) s.delete(id)
                    else s.add(id)
                    void change(state.doc, state.id, '', s)
                  }}
                />
              </Rail>
            )}
            <CanvasSpace
              reference={preview ? undefined : reference}
              page={state.drawing}
              insert={(m) => add(m, true, 'origin')}
              change={refer}
              replace={() => browse('reference')}
            >
              <Stage
                propertyStore={clean||ai.open?undefined:propertyStore}
                memory={memory}
                saveView={desk.autosave.changed}
                fitPage={fitContent}
                reference={reference}
                traceBlank={() => browse('blank')}
                assistant={assistant}
                aiState={ai.tracking}
                {...state}
                {...{ select, update, tool, preview, editCircuit, cutWire, warn }}
                zoomHost={zoomHost}
                help={() => showHelp(true)}
                selectionTools={selectionTools}
                batchUpdate={commit}
                discardEdit={discard}
                editPart={(part, next, owner = state.id) =>
                  void change(
                    apply(state.doc, [[markPath(owner), next]]),
                    owner,
                    '',
                    state.hidden,
                    undefined,
                    part,
                  )
                }
                setTool={chooseTool}
                previews={store}
                placeMap={placeMap}
                style={style}
                add={(m) => add(m, true)}
                insert={insert}
                more={() => showInsert(true)}
              />
              {comparing && <ProofStage key={ai.job?.started} ai={ai} reopen={() => toggleRight(true)} />}
            </CanvasSpace>
            {!preview && selectionTools.menu && (
              <SelectionMenu
                update={commit}
                assist={(v) => ai.launch(v)}
                fitPage={fitContent}
                tools={selectionTools}
                doc={state.doc}
                hidden={state.hidden}
              />
            )}
            <Rail
              side="right"
              keep={!!state.id&&!preview&&!clean&&!ai.open&&tool==='select'}
              open={right && !preview}
              bar={
                <OutputBar
                  open={right && !preview}
                  preview={preview}
                  view={() => view(!preview)}
                  toggle={() => {
                    toggleRight(!right)
                    if (innerWidth < 760) toggleLeft(false)
                  }}
                  enabled={!!state}
                  zoom={attachZoom}
                  saveJson={saveJSON}
                  saveSvg={saveSVG}
                />
              }
            >
              {ai.open && (
                <AssistantPanel ai={ai} blank={!state.doc.marks?.length} fold={() => toggleRight(false)} />
              )}
              {!ai.open && isDrawTool(tool) && (
                <DrawingInspector {...{ tool, style }} change={setStyle} cancel={() => chooseTool('select')} />
              )}
              <PropertySource.Provider value={propertyStore}>
              {!ai.open && !isDrawTool(tool) && selectionTools.multi && (
                <MultiInspector
                  tools={selectionTools}
                  doc={state.doc}
                  previews={store}
                  update={update}
                  json={() => action('json')}
                />
              )}
              {!ai.open && !isDrawTool(tool) && !selectionTools.multi && (
                <Inspector
                  arrange={selectionTools.canArrange ? () => selectionTools.run('arrange') : undefined}
                  fitDialogue={selectionTools.canFitDialogue ? () => selectionTools.run('fitDialogue') : undefined}
                  sizing={selectionTools.sizing}
                  toggleFrame={selectionTools.canFrame ? selectionTools.toggleFrame : undefined}
                  memory={panels}
                  fitPage={fitContent}
                  {...state}
                  previews={store}
                  action={action}
                  selectPart={(part, next) => {
                    if (next)
                      void change(
                        apply(state.doc, [[markPath(state.id), next]]),
                        state.id,
                        '',
                        state.hidden,
                        undefined,
                        part,
                      )
                    else select(state.id, part)
                  }}
                  update={update}
                  drawWire={() => chooseTool('wire')}
                />
              )}
              </PropertySource.Provider>
            </Rail>
          </>
        )}
      </main>
      {recents && (
        <RecentDocuments
          ready={recents}
          current={drafts.current}
          forget={desk.forget}
          close={() => showRecent(undefined)}
          restore={(saved) => open(saved.title, Promise.resolve(saved.doc), saved.reference, saved)}
        />
      )}
      {arranging && (
        <ArrangePanels
          source={arranging}
          close={() => arrange(undefined)}
          apply={async ({ doc, ids, hidden }, drawing) => {
            if (state.doc !== arranging.doc) return false
            const pick = layerSelection(doc, ids)
            return change(doc, pick.id, '', hidden, drawing, '', pick)
          }}
        />
      )}
      {searching && (
        <QuickSearch
          close={() => showSearch(false)}
          context={{
            desk,
            frame: state,
            selection: selectionTools,
            select,
            insert,
            tool: chooseTool,
            library: (query, preview) => browse('open', {query, preview}),
            assets: () => showInsert(true),
            recreate: () => browse('blank'),
            reference: () => browse('reference'),
            assistant: () => ai.launch(),
            help: () => showHelp(true),
            load: upload,
            recent,
            save: saveFile,
            json: saveJSON,
            svg: saveSVG,
            edit: () => action('json'),
            preview: () => view(!preview),
            panels: () => hidePanels(!clean),
            undo: undo.current.length ? () => step(true) : undefined,
            redo: redo.current.length ? () => step(false) : undefined,
          }}
        />
      )}
      {help && <ShortcutDialog close={() => showHelp(false)} />}
      {ai.settings && !ai.connection.loading && (
        <ConnectionDialog
          value={ai.connection}
          close={() => ai.setup(false)}
          saved={() => {
            ai.setup(false)
            requestAnimationFrame(() => ai.textRef.current?.focus())
          }}
        />
      )}
      {inserting && <InsertDialog insert={insert} place={placeSaved} close={() => showInsert(false)} />}
      {savingElement && (
        <ElementForm
          request={savingElement}
          close={() => askStore(undefined)}
          saved={(info) => {
            panels.assets = true
            panels.catalog = {}
            showSaved(info.id)
            toggleLeft(true)
            if (innerWidth < 760) toggleRight(false)
          }}
        />
      )}
      {library && (
        <Library
          {...{ rows, upload }}
          open={(id, content, preferred) => open(id, content, undefined, undefined, preferred)}
          initialMode={library}
          initialSearch={librarySearch}
          refer={showReference}
          close={() => browse(false)}
        />
      )}
      {code !== undefined && (
        <Dialog
          open
          onOpenChange={() => {
            edit(undefined)
            warn('')
          }}
        >
          <DialogContent className="sm:max-w-3xl">
            <DialogTitle>{tr('Figure JSON 편집')}</DialogTitle>
            <DialogDescription>{tr('전체 도판 · {0}', file)}</DialogDescription>
            <textarea className="code" spellCheck={false} value={code} onChange={(e) => edit(e.target.value)} />
            <Button
              onClick={() => {
                try {
                  void change(assertFigureSchema(JSON.parse(code)), '', '', new Set())
                } catch (e) {
                  warn(String(e))
                }
              }}
            >
              {tr('적용')}
            </Button>
            {message}
          </DialogContent>
        </Dialog>
      )}
      {code === undefined && message}
      {drafts.status === 'failure' && !error && code === undefined && !preview && (
        <div className="alert save-warning" role="alert">
          <span>{tr('자동 저장에 실패했습니다. 이 탭을 닫기 전에 도판을 파일로 보관하세요.')}</span>
          <button onClick={saveJSON}>{tr('JSON 받기')}</button>
          <button onClick={() => void drafts.save()}>{tr('다시 저장')}</button>
        </div>
      )}
    </MapProvider>
    </LabProvider>
    </IllustrationProvider>
    </MathProvider>
  )
}
function App() {
  const desk = useDocuments()
  const ready = !!desk.current
  useLayoutEffect(() => {
    if (ready) finishStartup()
  }, [ready])
  if (!ready) return null
  return (
    <>
      <DocumentTabs desk={desk} />
      {window.figureStudio && <Desktop desk={desk} />}
      {desk.all.map((tab) => (
        <TableScope key={tab.id}>
          <Editor active={tab.id === desk.deck.active} desk={desk} tab={tab} />
        </TableScope>
      ))}
      {desk.error && (
        <div className="alert" role="alert">
          {desk.error}
          <button aria-label={tr('오류 닫기')} onClick={() => desk.warn('')}>
            <X />
          </button>
        </div>
      )}
    </>
  )
}
initAnalytics()
createRoot(document.getElementById('root')!).render(<App />)
