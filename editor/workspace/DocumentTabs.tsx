import { t as tr, localeTag } from '../../src/i18n/index'
import { ControlHints } from '@/components/ui/control-hints'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKey,
  type MouseEvent,
  type DragEvent,
} from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  Sparkles,
  CopyPlus,
  FileDown,
  FilePlus2,
  Files,
  FolderOpen,
  Frame,
  History,
  LoaderCircle,
  PenLine,
  Search,
  Plus,
  RotateCcw,
  SaveAll,
  HardDrive,
  Save,
  PanelsTopLeft,
  Upload,
  X,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { fileName, storageLabel as storage } from './RecentDocuments'
import type { DocumentWorkspace, FileTab } from './useDocuments'
import './document-tabs.css'

const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘⌥' : 'Ctrl+Alt+'
const mime = 'application/x-figure-tab'
type Menu = { id: string; x: number; y: number }
const label = (tab: FileTab, index: number) =>
  tab.display + (tab.display !== tab.title ? '\n' + tab.title : '') + (index < 9 ? '\nAlt+' + (index + 1) : '')
function LocalStatus({ desk }: { desk: DocumentWorkspace }) {
  const {
    autosave,
    current,
    deck: { open },
  } = desk
  const failed = open.find((t) => t.status === 'failure'),
    writing = open.some((t) => t.status === 'writing')
  const fork = current?.status === 'fork'
  const missing = autosave.problem
  const recent = current?.savedAt
    ? new Date(current.savedAt).toLocaleTimeString(localeTag(), {
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      })
    : ''
  const Icon =
    failed || missing
      ? CircleAlert
      : writing
        ? LoaderCircle
        : fork
          ? CopyPlus
          : current?.current
            ? Check
            : HardDrive
  const text = failed
    ? tr('저장 실패')
    : missing
      ? tr('탭 복원 확인')
      : writing
        ? tr('저장 중')
        : fork
          ? tr('사본 저장됨')
          : autosave.restored
            ? tr('탭 {0}개 복원됨', autosave.restored)
            : current?.current
              ? tr('자동 저장됨')
              : tr('자동 저장')
  const caption = failed
    ? tr('이 파일을 닫기 전에 저장을 다시 시도하거나 JSON을 내려받으세요.')
    : missing
      ? tr('도판과 별개로 열린 탭 구성을 기록할 수 없습니다. 브라우저의 사이트 저장소 설정을 확인하세요.')
      : writing
        ? tr('변경 사항을 {0}에 저장하고 있습니다.', storage)
        : fork
          ? tr('다른 창에서 먼저 편집해 별도의 사본으로 보관했습니다.')
          : current?.current
            ? tr('{0}에 저장됨{1}', storage, (recent ? ' · ' + recent : ''))
            : tr('도판을 수정하면 {0}에 저장합니다.', storage)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="workspace-save"
        aria-label={tr('자동 저장 상태')}
        data-alert={!!failed || missing}
        data-ui-hint={caption}
      >
        <Icon className={writing && !failed ? 'tab-spin' : ''} />
        <span role="status">{text}</span>
        <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="studio-menu workspace-save-menu" aria-label={tr('자동 저장')}>
        <DropdownMenuLabel>
          <HardDrive />
          {window.figureStudio ? tr('앱 자동 저장') : tr('브라우저 자동 저장')}
        </DropdownMenuLabel>
        <p>{caption}</p>
        {failed && (
          <DropdownMenuItem onSelect={() => desk.activate(failed.id)}>
            <CircleAlert />
            {tr('저장 실패한 탭으로 이동')}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          disabled={writing || !current}
          onSelect={() => {
            void current?.control.current?.persist().then(() => autosave.flush())
          }}
        >
          <Save />
          {window.figureStudio ? tr('앱에 지금 저장') : tr('지금 저장')}
          {!window.figureStudio && (
            <DropdownMenuShortcut>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘S' : 'Ctrl S'}</DropdownMenuShortcut>
          )}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => current?.control.current?.recent()}>
          <History />
          {tr('최근 문서 열기')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={autosave.reopen} onCheckedChange={(v) => autosave.toggle(v === true)}>
          {tr('시작할 때 이전 탭 복원')}
        </DropdownMenuCheckboxItem>
        <p>
          {tr('탭 순서와 확대 위치, 안내선도 함께 기억합니다. {0}의 데이터를 지우면 사라지므로 중요한 도판은 파일로 보관하세요.', storage)}
        </p>
        <DropdownMenuItem onSelect={() => current?.control.current?.exportJSON()}>
          <FileDown />
          {tr('JSON 파일로 내보내기')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
export function DocumentTabs({ desk }: { desk: DocumentWorkspace }) {
  const {
    deck: { open, active, closed },
    current,
    activate,
  } = desk
  const row = useRef<HTMLDivElement>(null)
  const [editing, rename] = useState('')
  const [site, context] = useState<Menu>()
  const [drag, moving] = useState('')
  const [over, dropAt] = useState<number>()
  const stop = useRef(false)
  const tabAt = (id: string) => row.current?.querySelector<HTMLButtonElement>('#tab-' + id)
  const target = open.find((t) => t.id === site?.id)
  const at = target ? open.indexOf(target) : -1
  function changeTitle(id: string) {
    stop.current = false
    rename(id)
  }
  function focus(id: string) {
    activate(id)
    tabAt(id)?.focus({ preventScroll: true })
  }
  const step = (n: number) => open[(open.findIndex((t) => t.id === active) + n + open.length) % open.length]
  useLayoutEffect(() => {
    const el = tabAt(active)?.parentElement
    if (!el) return
    const reveal = () => el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    reveal()
    if (!window.figureStudio || !row.current) return
    const observer = new ResizeObserver(reveal)
    observer.observe(row.current)
    return () => observer.disconnect()
  }, [active, open.length, open.findIndex((t) => t.id === active)])
  useEffect(() => {
    const wheel = (e: WheelEvent) => {
      const el = row.current!
      if (el.scrollWidth <= el.clientWidth || e.ctrlKey || e.metaKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY))
        return
      el.scrollLeft += e.deltaY
      e.preventDefault()
    }
    const el = row.current
    el?.addEventListener('wheel', wheel, { passive: false })
    return () => el?.removeEventListener('wheel', wheel)
  }, [])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        e.isComposing ||
        !current ||
        e.defaultPrevented ||
        editing ||
        document.querySelector('[role=dialog]:not([data-state=closed]),[role=menu]:not([data-state=closed])')
      )
        return
      const mod = e.metaKey || e.ctrlKey
      const chord = mod && e.altKey
      const onInput = (e.target as Element).closest(
        'textarea,input,select,[role=combobox],[contenteditable=true],[role=slider]',
      )
      if (onInput && !onInput.closest('.left .search, .asset-category, .ai-input')) return
      let command: (() => void) | undefined
      if (chord && e.code === 'KeyT') command = e.shiftKey ? () => desk.restore() : desk.create
      if (chord && !e.shiftKey) {
        if (e.code === 'KeyS') command = desk.saveSet
        if (e.code === 'KeyW') command = () => desk.close([active])
        if (e.code === 'KeyO') command = () => current.control.current?.openJSON()
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
          command = () => activate(step(e.code === 'ArrowLeft' ? -1 : 1).id)
      }
      if (e.altKey && !mod && !e.shiftKey && /^Digit[1-9]$/.test(e.code)) {
        const tab = open[+e.code.slice(-1) - 1]
        if (tab) command = () => activate(tab.id)
      }
      if (mod && !e.altKey && e.code === 'Tab') command = () => activate(step(e.shiftKey ? -1 : 1).id)
      if (!command) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!e.repeat) command()
    }
    window.addEventListener('keydown', keys, true)
    return () => window.removeEventListener('keydown', keys, true)
  })
  function menu(e: MouseEvent, tab: FileTab) {
    e.preventDefault()
    if (editing) return
    const b = e.currentTarget.getBoundingClientRect()
    context({ id: tab.id, x: e.clientX || b.left + 6, y: e.clientY || b.bottom })
  }
  function key(e: ReactKey<HTMLButtonElement>, tab: FileTab) {
    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        const n = e.key === 'ArrowLeft' ? -1 : 1
        if (e.shiftKey) desk.move(tab.id, open.indexOf(tab) + n)
        else focus(step(n).id)
        break
      }
      case 'Home':
        focus(open[0].id)
        break
      case 'End':
        focus(open.at(-1)!.id)
        break
      case 'Delete':
      case 'Backspace':
        void desk.close([tab.id])
        break
      case 'F2':
        changeTitle(tab.id)
        break
      case 'Escape':
        e.currentTarget.blur()
        break
      default:
        return
    }
    e.preventDefault()
    e.stopPropagation()
  }
  function cancelDrag() {
    moving('')
    dropAt(undefined)
  }
  function dragOver(e: DragEvent<HTMLDivElement>) {
    if (!drag && !e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = drag ? 'move' : 'copy'
    const el = e.currentTarget,
      b = el.getBoundingClientRect()
    if (e.clientX < b.left + 26) el.scrollLeft -= 18
    if (e.clientX > b.right - 26) el.scrollLeft += 18
    if (!drag) return
    const i = Array.from(el.children).findIndex((c) => {
      const box = c.getBoundingClientRect()
      return e.clientX < box.left + box.width / 2
    })
    dropAt(i < 0 ? open.length : i)
  }
  function dropped(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    const id = e.dataTransfer.getData(mime)
    if (id && drag === id && over !== undefined) {
      const i = open.findIndex((t) => t.id === id)
      desk.move(id, over - Number(i < over))
    } else if (e.dataTransfer.files.length) {
      void desk.upload(Array.from(e.dataTransfer.files).filter((f) => /\.(json|kicedraw|dsl)$/i.test(f.name)))
    }
    cancelDrag()
  }
  return (
    <div className="document-tabs">
      <ControlHints />
      <DropdownMenu>
        <DropdownMenuTrigger className="tab-action tab-list" data-ui-hint={tr('열린 파일과 최근 탭')} aria-label={tr('탭 목록')}>
          {desk.pending ? <LoaderCircle className="tab-spin" /> : <Files />}
          <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="studio-menu all-tabs" aria-label={tr('열린 파일')}>
          <DropdownMenuItem onSelect={desk.create}>
            <FilePlus2 />{tr('새 탭')}<DropdownMenuShortcut>{mod}T</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => current?.control.current?.openJSON()}>
            <Upload />
            {tr('JSON 파일 열기 · 수학 원본')}<DropdownMenuShortcut>{mod}O</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => current?.control.current?.library()}>
            <FolderOpen />
            {tr('기출 라이브러리')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => current?.control.current?.recent()}>
            <History />
            {tr('최근 문서')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={desk.saveSet}
            disabled={!!desk.pending}
            data-ui-hint={tr('현재 열린 파일과 탭 순서를 함께 저장합니다.')}
          >
            <SaveAll />
            {tr('열린 탭 구성 저장')}<DropdownMenuShortcut>{mod}S</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!desk.tabSet.saved || !!desk.pending} onSelect={desk.openSet}>
            <PanelsTopLeft />
            {tr('저장한 탭 열기{0}', desk.tabSet.saved ? tr(' · {0}개', desk.tabSet.saved.files.length) : '')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{tr('열린 파일 {0}', open.length)}</DropdownMenuLabel>
          {open.map((tab, i) => (
            <DropdownMenuItem key={tab.id} data-ui-hint={tab.title} onSelect={() => activate(tab.id)}>
              {tab === current ? <Check /> : <Frame />}
              <span className="tab-caption">{tab.display}</span>
              {i < 9 && <DropdownMenuShortcut>Alt+{i + 1}</DropdownMenuShortcut>}
            </DropdownMenuItem>
          ))}
          {!!closed.length && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{tr('최근 닫은 탭')}</DropdownMenuLabel>
              {closed.map((tab, i) => (
                <DropdownMenuItem key={tab.id} data-ui-hint={tab.title} onSelect={() => desk.restore(tab.id)}>
                  <RotateCcw />
                  <span className="tab-caption">{tab.display}</span>
                  {!i && <DropdownMenuShortcut>{mod}⇧T</DropdownMenuShortcut>}
                </DropdownMenuItem>
              ))}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <div
        className="tab-strip"
        ref={row}
        role="tablist"
        aria-label={tr('작업 파일')}
        onDragOver={dragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) dropAt(undefined)
        }}
        onDrop={dropped}
      >
        {open.map((tab, index) => {
          const selected = tab.id === active,
            changing = editing === tab.id
          const Icon =
            tab.status === 'failure'
              ? CircleAlert
              : tab.status === 'writing'
                ? LoaderCircle
                : tab.status === 'fork'
                  ? CopyPlus
                  : Frame
          return (
            <div
              className={
                'file-tab' +
                (selected ? ' active' : '') +
                (changing ? ' renaming' : '') +
                (tab.id === drag ? ' dragging' : '')
              }
              key={tab.id}
              data-status={tab.status}
              data-ai={tab.ai}
              data-insert={
                over === index ? 'before' : over === open.length && index === open.length - 1 ? 'after' : undefined
              }
              onContextMenu={(e) => menu(e, tab)}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault()
                  void desk.close([tab.id])
                }
              }}
              onMouseDown={(e) => {
                if (e.button === 1) e.preventDefault()
              }}
            >
              {changing ? (
                <input
                  aria-label={tr('탭 이름')}
                  autoFocus
                  maxLength={140}
                  defaultValue={tab.title}
                  onFocus={(e) => e.currentTarget.select()}
                  onKeyDown={(e) => {
                    e.stopPropagation()
                    if (e.nativeEvent.isComposing) return
                    if (e.key === 'Escape') {
                      stop.current = true
                      e.currentTarget.blur()
                    } else if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  onBlur={(e) => {
                    const title = fileName(e.currentTarget.value)
                    if (!stop.current && title) tab.control.current?.rename(title)
                    rename('')
                  }}
                />
              ) : (
                <button
                  id={'tab-' + tab.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={selected ? 'panel-' + tab.id : undefined}
                  aria-label={tab.display}
                  tabIndex={selected ? 0 : -1}
                  className="tab-trigger"
                  data-ui-hint={label(tab, index)}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(mime, tab.id)
                    e.dataTransfer.effectAllowed = 'move'
                    moving(tab.id)
                  }}
                  onDragEnd={cancelDrag}
                  onClick={(e) => {
                    activate(tab.id)
                    if (e.detail) e.currentTarget.blur()
                  }}
                  onDoubleClick={() => changeTitle(tab.id)}
                  onKeyDown={(e) => key(e, tab)}
                >
                  {tab.ai && tab.status !== 'failure' ? (
                    <Sparkles
                      className="tab-ai"
                      aria-label={tab.ai === 'running' ? tr('AI 작업 중') : tr('AI 변경안 있음')}
                    />
                  ) : (
                    <Icon className={tab.status === 'writing' ? 'tab-spin' : undefined} />
                  )}
                  <span>{tab.display}</span>
                </button>
              )}
              {!changing && (
                <button
                  className="close-tab"
                  tabIndex={-1}
                  aria-label={tr('{0} 탭 닫기', tab.display)}
                  data-ui-hint={tr('탭 닫기 · {0}W', mod)}
                  onClick={() => void desk.close([tab.id])}
                >
                  <X />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <button
        className="tab-action new-tab"
        data-ui-hint={tr('새 탭 · {0}T', mod)}
        aria-label={tr('새 탭')}
        onClick={(e) => {
          e.currentTarget.blur()
          void desk.create()
        }}
      >
        <Plus />
      </button>
      <div
        className="empty-tab-space"
        data-ui-hint={window.figureStudio ? undefined : tr('더블클릭해서 새 탭 열기')}
        onDoubleClick={window.figureStudio ? undefined : () => void desk.create()}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault()
        }}
        onDrop={dropped}
      />
      <button
        type="button"
        className="tab-action workspace-search"
        aria-label={tr('빠른 검색')}
        aria-keyshortcuts="/"
        data-ui-hint={tr('도구, 기출, 레이어 검색 · /')}
        onClick={() => current?.control.current?.search()}
      >
        <Search />
        <span>{tr('빠른 검색')}</span>
        <kbd>/</kbd>
      </button>
      <LocalStatus desk={desk} />
      {!!desk.tabSet.success && (
        <div className="tab-saved" role="status" key={desk.tabSet.success}>
          <Check />{tr('{0}에 탭 {1}개를 저장했습니다.', storage, desk.tabSet.saved?.files.length)}
        </div>
      )}
      {site && target && (
        <DropdownMenu
          open
          modal={false}
          onOpenChange={(v) => {
            if (!v) context(undefined)
          }}
        >
          <DropdownMenuTrigger
            tabIndex={-1}
            aria-hidden
            style={{
              position: 'fixed',
              left: site.x,
              top: site.y,
              padding: 0,
              width: 0,
              height: 0,
              pointerEvents: 'none',
            }}
          />
          <DropdownMenuContent
            className="studio-menu file-tab-menu"
            align="start"
            collisionPadding={9}
            aria-label={tr('탭 메뉴')}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <DropdownMenuLabel>{target.display}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => changeTitle(target.id)}>
              <PenLine />
              {tr('이름 바꾸기')}<DropdownMenuShortcut>F2</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void desk.duplicate(target)}>
              <CopyPlus />{tr('탭 복제')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => target.control.current?.exportJSON()}>
              <FileDown />
              {tr('JSON 내보내기')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={at === 0} onSelect={() => desk.move(target.id, at - 1)}>
              <ArrowLeft />
              {tr('왼쪽으로 이동')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={at === open.length - 1} onSelect={() => desk.move(target.id, at + 1)}>
              <ArrowRight />
              {tr('오른쪽으로 이동')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void desk.close([target.id])}>
              <X />{tr('탭 닫기')}<DropdownMenuShortcut>{mod}W</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={open.length < 2}
              onSelect={() => void desk.close(open.filter((t) => t !== target).map((t) => t.id))}
            >
              {tr('다른 탭 닫기')}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={at === open.length - 1}
              onSelect={() => void desk.close(open.slice(at + 1).map((t) => t.id))}
            >
              {tr('오른쪽 탭 닫기')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!closed.length} onSelect={() => desk.restore()}>
              <RotateCcw />
              {tr('닫은 탭 다시 열기')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
