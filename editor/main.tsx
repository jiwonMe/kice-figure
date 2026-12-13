import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChevronDown,
  Undo2,
  Redo2,
  Download,
  FileJson,
  FileImage,
  Eye,
  X,
  PanelLeft,
  PanelRight,
  Upload,
  FolderOpen,
  Frame as FrameIcon,
} from 'lucide-react'
import { Button } from './components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu'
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
import { caption, Library, type Entry } from './Library'
import { Stage } from './Stage'
import { Inspector } from './Inspector'
import { Layers } from './Layers'
import { assertFigureSchema } from '../src/validate'
import './style.css'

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
  const [inserting, showInsert] = useState(false)
  const imageInput = useRef<HTMLInputElement>(null)
  const [library, browse] = useState(false),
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
  async function open(file: string, content: Promise<unknown>) {
    const token = ++version.current
    try {
      const doc = assertFigureSchema(await content),
        drawing = await draw(doc)
      if (token !== version.current) return
      undo.current = []
      redo.current = []
      merge.current.key = ''
      session.current++
      name(file)
      set({
        doc,
        drawing,
        id:
          scienceKind(doc.marks?.[0]?.type) ||
          ['worldMap', 'koreaMap', 'circuit'].includes(doc.marks?.[0]?.type ?? '')
            ? '0'
            : '',
        hidden: new Set(),
      })
      edit(undefined)
      browse(false)
      warn('')
      setTool('select')
      view(false)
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
  function add(mark: FigureMark) {
    if (!state) return
    const marks = [...(state.doc.marks ?? []), mark]
    void change({ ...state.doc, marks }, String(marks.length - 1))
    setTool(mark.type === 'circuit' ? 'wire' : 'select')
    if (innerWidth < 760) {
      toggleLeft(false)
      toggleRight(false)
    }
  }
  const insert: Insert = (kind) => {
    if (!state) return
    showInsert(false)
    if (kind === 'image') imageInput.current?.click()
    else add(createObject(kind, state.drawing, state.doc.marks?.length ?? 0))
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
    cutWire,
  })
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
        inserting ||
        library ||
        code !== undefined ||
        document.querySelector('[role=menu]') ||
        (e.target as Element).closest('input,textarea,select,[contenteditable=true],[role=slider]')
      )
        return
      const k = e.key.toLowerCase(),
        mod = e.metaKey || e.ctrlKey
      if (k === 'escape') {
        if (tool === 'wire' || state.focusPart || state.focusWire) select(state.id)
        else if (!state.layers && parent(state.id)) select(parent(state.id))
        else select('')
        view(false)
        return
      }
      if (preview) return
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
      if (tool !== 'wire' && selectionTools.shortcut(e)) return
      if (mod || e.altKey) return
      if (k === 'i' || e.code === 'KeyI') {
        e.preventDefault()
        showInsert(true)
        return
      }
      if (k === 'delete' || k === 'backspace') {
        e.preventDefault()
        if (tool === 'wire' || e.repeat) return
        action('delete')
        return
      }
      const keys: Record<string, Tool> = {
        v: 'select',
        h: 'pan',
        r: 'rect',
        o: 'circle',
        t: 'text',
        l: 'rule',
        w: 'wire',
      }
      if (e.code === 'KeyW' || keys[k]) chooseTool(e.code === 'KeyW' ? 'wire' : keys[k])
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
      <header className="top">
        <DropdownMenu>
          <DropdownMenuTrigger className="brand">
            <svg viewBox="0 0 28 28" fill="none">
              <path fill="currentColor" d="M3 6a3 3 0 0 1 3-3h19l-4.2 6H9v12l-6 5zM11 11h9l-4 6h-5z" />
            </svg>
            <b>Figure Studio</b>
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => open('새 아트보드', Promise.resolve(blank))}>
              <FrameIcon /> 새 아트보드
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => browse(true)}>
              <FolderOpen /> 기출 라이브러리
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={upload}>
              <Upload /> JSON 열기
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <i />
        <button title="실행 취소" disabled={!undo.current.length} onClick={() => step(true)}>
          <Undo2 />
        </button>
        <button title="다시 실행" disabled={!redo.current.length} onClick={() => step(false)}>
          <Redo2 />
        </button>
        <button className="filename" title={file} onClick={() => browse(true)}>
          {entry ? caption(entry) : file}
          <ChevronDown />
        </button>
        <div className="spacer" />
        {!preview && (
          <>
            <button
              className="compact"
              title="레이어 패널"
              onClick={() => {
                toggleLeft(!left)
                if (innerWidth < 760) toggleRight(false)
              }}
            >
              <PanelLeft />
            </button>
            <button
              className="compact"
              title="속성 패널"
              onClick={() => {
                toggleRight(!right)
                if (innerWidth < 760) toggleLeft(false)
              }}
            >
              <PanelRight />
            </button>
          </>
        )}
        <button className="preview" onClick={() => view(!preview)} title="미리보기">
          {preview ? (
            <>
              <X />
              닫기
            </>
          ) : (
            <>
              <Eye />
              <span>미리보기</span>
            </>
          )}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="export" disabled={!state} size="sm">
              <Download />
              <span>내보내기</span>
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() =>
                download(file + '.figure.json', JSON.stringify(state!.doc, null, 2), 'application/json')
              }
            >
              <FileJson />
              Figure JSON · 전체 레이어
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => download(file + '.svg', exportSVG(state!.drawing, state!.hidden), 'image/svg+xml')}
            >
              <FileImage />
              SVG · 보이는 레이어
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <main key={session.current}>
        {state && (
          <>
            {!preview && left && (
              <Layers
                {...state}
                select={select}
                tools={selectionTools}
                library={() => browse(true)}
                more={() => showInsert(true)}
                toggle={(id) => {
                  const s = new Set(state.hidden)
                  if (s.has(id)) s.delete(id)
                  else s.add(id)
                  void change(state.doc, state.id, '', s)
                }}
              />
            )}
            <Stage
              {...state}
              {...{ select, update, tool, preview, editCircuit, cutWire, warn }}
              selectionTools={selectionTools}
              batchUpdate={commit}
              editPart={(part, next) =>
                void change(
                  apply(state.doc, [[markPath(state.id), next]]),
                  state.id,
                  '',
                  state.hidden,
                  undefined,
                  part,
                )
              }
              setTool={chooseTool}
              mapDraft={draft}
              placeMap={placeMap}
              add={add}
              insert={insert}
              more={() => showInsert(true)}
            />
            {!preview && selectionTools.menu && (
              <SelectionMenu tools={selectionTools} doc={state.doc} hidden={state.hidden} />
            )}
            {!preview && right && selectionTools.multi && (
              <MultiInspector tools={selectionTools} doc={state.doc} update={commit} json={() => action('json')} />
            )}
            {!preview && right && !selectionTools.multi && (
              <Inspector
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
          </>
        )}
      </main>
      {inserting && <InsertDialog insert={insert} close={() => showInsert(false)} />}
      {library && <Library {...{ rows, open, upload }} close={() => browse(false)} />}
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
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
