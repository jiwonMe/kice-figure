import { useLocalDrafts, type Draft } from './local-drafts'
import { RecentDocuments } from './RecentDocuments'
import { fitPage } from '../src/artboard'
import { isPiece, clickPiece, firstPiece, type Assembly } from '../src/piece-compose'
import { DrawingInspector } from './DrawingInspector'
import { defaults, toolKey, writingTool } from './drawing-tools'
import { isDrawTool } from './model'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { X } from 'lucide-react'
import { FileBar, OutputBar, Rail, ShortcutDialog } from './Workspace'
import { Button } from './components/ui/button'
import { Dialog, DialogTitle, DialogDescription, DialogContent } from './components/ui/dialog'
import { apply, download, markPath, node, parent, type Document, type Tool, type Update } from './model'
import { draw, exportSVG, imageMark, type Drawing } from './render'
import { useSelection } from './useSelection'
import { MultiInspector, SelectionMenu } from './SelectionTools'
import { type Selection } from './selection'
import { useMapEdit } from './useMapEdit'
import { createObject, type Insert } from './objects'
import { InsertDialog } from './Insert'
import type { FigureMark } from '../src/types'
import { scienceKind } from './science-catalog'
import { hasSciencePart } from './science-handles'
import type { CircuitMark } from '../src/circuit-types'
import { removeWireRange, type WireRange } from '../src/circuit-edit'
import { CanvasSpace, initialReference, type Reference, type ReferenceImage } from './Reference'
import { caption, Library, type LibraryMode, type Entry } from './Library'
import { Stage } from './Stage'
import { Inspector } from './Inspector'
import { Layers } from './Layers'
import { assertFigureSchema } from '../src/validate'
import './style.css'
import './workspace.css'

type Frame = Selection & {
  doc: Document
  drawing: Drawing
  hidden: Set<string>
}
const blank: Document = { figureVersion: 1, page: { width: 660, height: 353 }, marks: [] }
function App() {
  const [rows, catalog] = useState<Entry[]>([]),
    [file, name] = useState('새 아트보드'),
    [state, set] = useState<Frame>()
  const [tool, setTool] = useState<Tool>('select'),
    [preview, view] = useState(false)
  const [style, setStyle] = useState(defaults)
  const [inserting, showInsert] = useState(false)
  const [help, showHelp] = useState(false)
  const [clean, hidePanels] = useState(false)
  const [zoomHost, attachZoom] = useState<HTMLDivElement | null>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const [reference, refer] = useState<Reference>()
  const drafts = useLocalDrafts(state, file, reference)
  const [recents, showRecent] = useState<Promise<void>>()
  const recent = () => showRecent(drafts.ready())
  const saveJSON = () => {
    if (state) {
      download(file + '.figure.json', JSON.stringify(state.doc, null, 2), 'application/json')
      drafts.backedUp()
    }
  }
  const [library, browse] = useState<false | LibraryMode>(false),
    [code, edit] = useState<string>(),
    [error, warn] = useState('')
  const [left, toggleLeft] = useState(innerWidth >= 760),
    [right, toggleRight] = useState(innerWidth >= 950)
  const input = useRef<HTMLInputElement>(null),
    version = useRef(0),
    session = useRef(0)
  const undo = useRef<Frame[]>([]),
    redo = useRef<Frame[]>([]),
    merge = useRef({ key: '', time: 0 })
  const entry = rows.find((r) => r.id === file)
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
    fetch('/library/index.json')
      .then((r) => r.json())
      .then(catalog)
      .catch(() => warn('기출 목록을 불러올 수 없습니다.'))
    void open('새 아트보드', Promise.resolve(blank))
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
      void open(image.name + '-재현', Promise.resolve({ ...blank, page }), next)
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
  async function open(file: string, content: Promise<unknown>, source?: Reference, resume?: Draft) {
    const token = ++version.current
    try {
      const doc = assertFigureSchema(await content),
        drawing = await draw(doc)
      if (token !== version.current) return
      undo.current = []
      redo.current = []
      merge.current.key = ''
      session.current++
      refer(source)
      name(file)
      const initial: Frame = {
        doc,
        drawing,
        id:
          scienceKind(doc.marks?.[0]?.type) ||
          ['worldMap', 'koreaMap', 'circuit'].includes(doc.marks?.[0]?.type ?? '')
            ? '0'
            : '',
        hidden: new Set(resume?.hidden),
      }
      drafts.start(initial, file, source, resume)
      set(initial)
      edit(undefined)
      browse(false)
      warn('')
      setTool('select')
      view(false)
      hidePanels(false)
      if (innerWidth < 760) {
        toggleLeft(false)
        toggleRight(false)
      }
    } catch (e) {
      if (token === version.current) warn(String(e))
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
  ) {
    if (!state) return
    const token = ++version.current
    try {
      const drawing = placed ?? (doc === state.doc ? state.drawing : await draw(doc))
      if (token !== version.current) return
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
    } catch (e) {
      if (token === version.current) warn(String(e))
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
      void change(doc, id, key)
      return
    }
    const positions = new Map(state.drawing.positions)
    positions.set(id, { x, y })
    void change(doc, id, key, state.hidden, { ...state.drawing, positions })
  }
  const commit: Update = (changes, key) => {
    if (state && changes.length) void change(apply(state.doc, changes), state.id, key)
  }
  const { update, draft } = useMapEdit(state?.doc, state?.id ?? '', commit)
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
            : drawn && mark.type === 'trajectory'
              ? 'arcs:' + mark.arcs[0].id
              : drawn && mark.type === 'inclineTrack'
                ? 'profile'
                : undefined)
    void change({ ...state.doc, marks }, String(marks.length - 1), '', state.hidden, undefined, focus)
    if (
      !drawn ||
      !style.repeat ||
      mark.type === 'table' ||
      mark.type === 'numberLine' ||
      mark.type === 'signalPlot' ||
      mark.type === 'trajectory' ||
      mark.type === 'inclineTrack' ||
      mark.type === 'columnChart' ||
      writingTool(tool)
    )
      setTool(mark.type === 'circuit' ? 'wire' : 'select')
    if (innerWidth < 760) {
      toggleLeft(false)
      toggleRight(false)
    }
  }
  const insert: Insert = (kind, at, separate) => {
    if (!state) return
    showInsert(false)
    if (kind === 'image') imageInput.current?.click()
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
      const mark = createObject(kind, state.drawing, state.doc.marks?.length ?? 0, at)
      add(mark, false, isPiece(kind) ? firstPiece(mark as Assembly) : undefined)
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
    if (!state) return
    merge.current.key = ''
    set((current) =>
      current?.doc === state.doc ? { ...current, id, layers, parts, focusPart, focusWire } : current,
    )
    setTool('select')
    warn('')
  }
  const selectionTools = useSelection({
    doc: state?.doc ?? blank,
    state: state ?? { id: '' },
    hidden: state?.hidden ?? new Set(),
    select: pick,
    save: (next, selected, hidden) =>
      void change(next, selected.id, '', hidden, undefined, selected.focusPart ?? '', selected),
    update: commit,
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
      const visible = (id: string) => ![...state.hidden].some((h) => id === h || id.startsWith(h + '.'))
      if (node(state.doc, state.id)?.type !== 'circuit' || !visible(state.id)) {
        const marks = state.doc.marks ?? []
        const i = marks.findLastIndex((m, i) => m.type === 'circuit' && visible(String(i)))
        if (i < 0) return insert('circuit')
        select(String(i))
      } else if (state.focusPart || state.focusWire || state.layers) select(state.id)
    } else if (next !== 'select' && state?.focusWire) {
      select(state.id)
    }
    setTool(next)
  }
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
    function keyboard(e: KeyboardEvent) {
      if (e.defaultPrevented) return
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
        inserting ||
        library ||
        code !== undefined ||
        document.querySelector('[role=menu]:not([data-state=closed]),[role=dialog]:not([data-state=closed])') ||
        (e.target as Element).closest('input,textarea,select,[contenteditable=true],[role=slider]')
      )
        return
      const k = e.key.toLowerCase(),
        mod = e.metaKey || e.ctrlKey
      if (k === 'escape') {
        if (preview) {
          view(false)
          return
        }
        if (clean) {
          hidePanels(false)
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
          else void drafts.save()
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
  const upload = () => input.current?.click()
  const message = error && (
    <div className="alert" role="alert">
      {error}
      <button onClick={() => warn('')}>
        <X />
      </button>
    </div>
  )
  return (
    <>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void open(f.name.replace(/(\.figure)?\.json$/, ''), f.text().then(JSON.parse))
          e.target.value = ''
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
            warn('PNG, JPEG 또는 WebP 이미지를 열 수 없습니다.')
          }
        }}
      />
      <main key={session.current} className={clean && !preview ? 'hide-ui' : ''}>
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
                    local={{
                      title: file,
                      rename: name,
                      recent,
                      save: () => void drafts.save(),
                      status: drafts.status,
                    }}
                    name={
                      entry
                        ? caption(entry)
                        : reference?.caption && file === reference.name + '-재현'
                          ? reference.caption + ' · 재현'
                          : file
                    }
                    open={left}
                    toggle={() => {
                      toggleLeft(!left)
                      if (innerWidth < 760) toggleRight(false)
                    }}
                    create={() => void open('새 아트보드', Promise.resolve(blank))}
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
              change={refer}
              replace={() => browse('reference')}
            >
              <Stage
                fitPage={fitContent}
                reference={reference}
                traceBlank={() => browse('blank')}
                {...state}
                {...{ select, update, tool, preview, editCircuit, cutWire, warn }}
                zoomHost={zoomHost}
                help={() => showHelp(true)}
                selectionTools={selectionTools}
                batchUpdate={commit}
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
                mapDraft={draft}
                placeMap={placeMap}
                style={style}
                add={(m) => add(m, true)}
                insert={insert}
                more={() => showInsert(true)}
              />
            </CanvasSpace>
            {!preview && selectionTools.menu && (
              <SelectionMenu fitPage={fitContent} tools={selectionTools} doc={state.doc} hidden={state.hidden} />
            )}
            <Rail
              side="right"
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
                  saveSvg={() => download(file + '.svg', exportSVG(state.drawing, state.hidden), 'image/svg+xml')}
                />
              }
            >
              {isDrawTool(tool) && (
                <DrawingInspector {...{ tool, style }} change={setStyle} cancel={() => chooseTool('select')} />
              )}
              {!isDrawTool(tool) && selectionTools.multi && (
                <MultiInspector
                  tools={selectionTools}
                  doc={state.doc}
                  update={commit}
                  json={() => action('json')}
                />
              )}
              {!isDrawTool(tool) && !selectionTools.multi && (
                <Inspector
                  fitPage={fitContent}
                  {...state}
                  doc={draft?.doc ?? state.doc}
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
            </Rail>
          </>
        )}
      </main>
      {recents && (
        <RecentDocuments
          ready={recents}
          current={drafts.current}
          forget={drafts.forget}
          close={() => showRecent(undefined)}
          restore={(saved) => open(saved.title, Promise.resolve(saved.doc), saved.reference, saved)}
        />
      )}
      {help && <ShortcutDialog close={() => showHelp(false)} />}
      {inserting && <InsertDialog insert={insert} close={() => showInsert(false)} />}
      {library && (
        <Library
          {...{ rows, open, upload }}
          initialMode={library}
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
            <DialogTitle>Figure JSON 편집</DialogTitle>
            <DialogDescription>전체 도판 · {file}</DialogDescription>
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
              적용
            </Button>
            {message}
          </DialogContent>
        </Dialog>
      )}
      {code === undefined && message}
      {drafts.status === 'failure' && !error && code === undefined && !preview && (
        <div className="alert save-warning" role="alert">
          <span>자동 저장에 실패했습니다. 이 탭을 닫기 전에 도판을 파일로 보관하세요.</span>
          <button onClick={saveJSON}>JSON 받기</button>
          <button onClick={() => void drafts.save()}>다시 저장</button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
