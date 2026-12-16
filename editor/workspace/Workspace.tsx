import { CheckBox } from '@/components/ui/check'
import { allowed, allowAnalytics, productionAnalytics, privacySignal } from './analytics'
import { DocumentName, type DocumentActions } from './RecentDocuments'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  ChartNoAxesColumn,
  ChevronDown,
  Sparkles,
  FileImage,
  History,
  House,
  Save,
  FileJson,
  FolderOpen,
  Frame,
  Keyboard,
  Images,
  PanelLeft,
  PanelRight,
  Play,
  Plug,
  Redo2,
  Undo2,
  Upload,
  X,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'

type Side = 'left' | 'right'
const limits = { left: [208, 240, 408], right: [256, 278, 460] } as const
const sizeKey = (side: Side) => 'kice-figure.panel.' + side
function clampSize(side: Side, value: number) {
  const [min, initial, max] = limits[side]
  return Math.min(max, Math.max(min, Number.isFinite(value) && value > 0 ? value : initial))
}
function initialWidth(side: Side) {
  try {
    return clampSize(side, Number(localStorage.getItem(sizeKey(side))))
  } catch {
    return limits[side][1]
  }
}
/** Keep the stage mounted while folding either rail so pan, zoom and tool state survive. */
export function Rail({
  keep,
  side,
  open,
  bar,
  children,
}: {
  keep?: boolean
  side: Side
  open: boolean
  bar: ReactNode
  children?: ReactNode
}) {
  const [width, resize] = useState(() => initialWidth(side))
  const [drag, setDrag] = useState<{ x: number; w: number }>()
  const [min, initial, max] = limits[side],
    dir = side === 'left' ? 1 : -1
  function save(value: number) {
    const n = clampSize(side, value)
    resize(n)
    try {
      localStorage.setItem(sizeKey(side), String(n))
    } catch {
      /* Storage can be disabled. */
    }
  }
  return (
    <div
      className={'rail rail-' + side + (open ? '' : ' folded') + (drag ? ' adjusting' : '')}
      style={{ width: open ? width : undefined }}
    >
      {bar}
      {(open || keep) && children}
      {open && (
        <>
          <div
            className="rail-resize"
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={width}
            aria-label={(side === 'left' ? '레이어' : '속성') + ' 패널 너비'}
            data-ui-hint="드래그로 너비 변경 · 더블클릭으로 초기화"
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
              setDrag({ x: e.clientX, w: e.currentTarget.parentElement!.offsetWidth })
            }}
            onPointerMove={(e) => {
              if (drag) resize(clampSize(side, Math.max(min, drag.w + dir * (e.clientX - drag.x))))
            }}
            onPointerUp={() => {
              if (drag) save(width)
              setDrag(undefined)
            }}
            onLostPointerCapture={() => {
              setDrag(undefined)
            }}
            onDoubleClick={() => save(initial)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 10 : 1
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
                save(width + dir * step * (e.key === 'ArrowLeft' ? -1 : 1))
              else if (e.key === 'Home') save(min)
              else if (e.key === 'End') save(max)
              else if (e.key === 'Enter') save(initial)
              else return
              e.preventDefault()
            }}
          />
        </>
      )}
    </div>
  )
}
type FileProps = {
  assistant: () => void
  local: DocumentActions
  name: string
  open: boolean
  toggle: () => void
  create: () => void
  library: () => void
  reference: () => void
  load: () => void
  help: () => void
  undo?: () => void
  redo?: () => void
}
export function FileBar({
  assistant,
  name,
  local,
  open,
  toggle,
  create,
  library,
  reference,
  load,
  help,
  undo,
  redo,
}: FileProps) {
  const [privacy, settings] = useState(false)
  return (
    <>
      <div className="panel-bar file-bar">
        <DropdownMenu>
          <DropdownMenuTrigger className="brand" aria-label="Figure Studio 메뉴" data-ui-hint="Figure Studio">
            <svg viewBox="0 0 28 28" fill="none">
              <path fill="currentColor" d="M3 6a3 3 0 0 1 3-3h19l-4.2 6H9v12l-6 5zM11 11h9l-4 6h-5z" />
            </svg>
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="studio-menu">
            <strong>Figure Studio</strong>
            <DropdownMenuItem onSelect={create}>
              <Frame />새 아트보드
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={local.recent}>
              <History />
              최근 문서
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={local.save}>
              <Save />{window.figureStudio ? '파일 저장' : '이 브라우저에 저장'}<DropdownMenuShortcut>{mod}S</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={assistant}>
              <Sparkles />
              도판 AI<DropdownMenuShortcut>{mod}K</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={library}>
              <FolderOpen />
              기출 라이브러리
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={reference}>
              <Images />
              원본 참조<DropdownMenuShortcut>⇧R</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={load}>
              <Upload />
              JSON 열기 · 수학 원본
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={!undo} onSelect={undo}>
              <Undo2 />
              실행 취소<DropdownMenuShortcut>{mod}Z</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!redo} onSelect={redo}>
              <Redo2 />
              다시 실행<DropdownMenuShortcut>{mod}⇧Z</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {window.figureStudio && (
              <>
                <DropdownMenuItem onSelect={() => { window.dispatchEvent(new Event('studio:chatgpt')) }}>
                  <Sparkles />ChatGPT 연결
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { window.dispatchEvent(new Event('studio:mcp')) }}>
                  <Plug />로컬 MCP 서버
                </DropdownMenuItem>
              </>
            )}
            {productionAnalytics && (
              <DropdownMenuItem onSelect={() => settings(true)}>
                <ChartNoAxesColumn />
                사용 통계 설정
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={help}>
              <Keyboard />
              키보드 단축키<DropdownMenuShortcut>?</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href="/"><House />Figure Studio 홈</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {privacy && <UsageSettings close={() => settings(false)} />}
        {open && (
          <>
            <div className="spacer" />
            <button data-ui-hint="실행 취소" aria-description={mod + 'Z'} aria-label="실행 취소" disabled={!undo} onClick={undo}>
              <Undo2 />
            </button>
            <button data-ui-hint="다시 실행" aria-description={mod + 'Shift+Z'} aria-label="다시 실행" disabled={!redo} onClick={redo}>
              <Redo2 />
            </button>
            <i />
          </>
        )}
        <button data-ui-hint="레이어 패널" aria-label="레이어 패널" aria-expanded={open} onClick={toggle}>
          <PanelLeft />
        </button>
      </div>
      {open && <DocumentName name={name} library={library} local={local} />}
    </>
  )
}
function UsageSettings({ close }: { close: () => void }) {
  const [on, show] = useState(allowed)
  const [issue, warn] = useState(false)
  const locked = privacySignal()
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="sm:max-w-sm text-xs leading-relaxed">
        <DialogTitle>사용 통계 설정</DialogTitle>
        <DialogDescription className="text-xs leading-relaxed">
          편집기를 개선하기 위해 Vercel Web Analytics로 방문과 기능 사용을 집계합니다. 기출 유형, 첫 편집까지 걸린
          시간대, 내보내기 형식, AI 오류 단계와 토큰 사용 구간이 포함됩니다.
        </DialogDescription>
        <p>문항과 파일 이름, 이미지, AI 대화 내용, API 키와 로그인 정보는 통계로 보내지 않습니다.</p>
        <label className="flex items-center justify-between gap-3 rounded-md bg-secondary px-3 py-2.5">
          이 브라우저에서 사용 통계 보내기
          <CheckBox
            role="switch"
            checked={on}
            disabled={locked}
            onCheckedChange={(next) => {
              const saved = allowAnalytics(next)
              show(saved && next)
              warn(!saved)
            }}
          />
        </label>
        {locked && <p>브라우저의 추적 거부 설정에 따라 꺼져 있습니다.</p>}
        {issue && <p role="alert">설정을 저장할 수 없어 이 창의 통계를 껐습니다.</p>}
        <a
          href="https://vercel.com/docs/analytics/privacy-policy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-300 underline"
        >
          Vercel이 집계하는 방문 정보 보기
        </a>
      </DialogContent>
    </Dialog>
  )
}

type OutputProps = {
  preview: boolean
  view: () => void
  open: boolean
  toggle: () => void
  saveJson: () => void
  saveSvg: () => void
  enabled: boolean
  zoom: (el: HTMLDivElement | null) => void
}
export function OutputBar({ preview, view, open, toggle, saveJson, saveSvg, enabled, zoom }: OutputProps) {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (preview || !enabled) return
    function shortcut(e: KeyboardEvent) {
      if (e.code !== 'KeyF' || !(e.metaKey || e.ctrlKey) || !e.shiftKey || e.altKey || e.isComposing) return
      if (!bar.current?.offsetWidth || document.querySelector('[role=dialog],[role=menu]')) return
      e.preventDefault()
      e.stopPropagation()
      // A folded inspector is not always mounted, particularly on mobile.
      const search = () => bar.current?.parentElement?.querySelector<HTMLButtonElement>('.property-find')?.click()
      if (open) search()
      else {
        toggle()
        requestAnimationFrame(search)
      }
    }
    window.addEventListener('keydown', shortcut, true)
    return () => window.removeEventListener('keydown', shortcut, true)
  }, [enabled, preview, open, toggle])
  return (
    <div ref={bar} className="panel-bar output-bar">
      <div ref={zoom} className="zoom-location" />
      <div className="spacer" />
      <button
        data-ui-hint={preview ? '미리보기 닫기' : '미리보기'}
        aria-label={preview ? '미리보기 닫기' : '미리보기'}
        aria-pressed={preview}
        className="preview"
        onClick={view}
      >
        {preview ? <X /> : <Play />}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger className="export" aria-label="내보내기" disabled={!enabled}>
          내보내기
          <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="studio-menu">
          <DropdownMenuItem onSelect={saveJson}>
            <FileJson />
            Figure JSON · 전체 레이어
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={saveSvg}>
            <FileImage />
            SVG · 보이는 레이어
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {!preview && (
        <button data-ui-hint="속성 패널" aria-label="속성 패널" aria-expanded={open} onClick={toggle}>
          <PanelRight />
        </button>
      )}
    </div>
  )
}
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl '
const shortcuts = [
  [
    '도구',
    ['선택', 'V'],
    ['손 도구', 'H'],
    ['도판 AI 열기', mod + 'K'],
    ['빠른 검색', '/ · ' + mod + '⇧P'],
    ['속성 찾기', mod + '⇧F'],
    ['같은 단계의 속성 묶음 접기·펼치기', 'Alt + 제목 클릭'],
    ['사각형 / 원 / 선', 'R / O / L'],
    ['펜 / 연필', 'P / Shift P'],
    ['화살표 / 치수선 / 각도', 'Shift L / D / A'],
    ['텍스트 / 수식 / 말풍선', 'T / M / B'],
    ['세로쓰기 / 분수', 'Shift T / Shift M'],
    ['그래프 축 / 막대그래프', 'G / C'],
    ['자료표 그리기', 'Q'],
    ['수직선 / 로그 눈금자', 'N / ⇧N'],
    ['용수철 / 물결선', 'J / Shift J'],
    ['곡선 화살표', 'Shift A'],
    ['빗면 / 포물선', 'K / Shift K'],
    ['진자 / 원호', 'Y / Shift Y'],
    ['순서도 / 판단 마름모', 'F / Shift F'],
    ['도선', 'W'],
    ['에셋 검색', 'I'],
    ['라벨 편집', '더블클릭'],
    ['라벨 줄 바꿈', 'Shift Enter'],
    ['분자·분모 / 다음 라벨', 'Tab'],
  ],
  [
    '화면',
    ['패널 숨기기 · 표시', 'Tab'],
    ['탭 번호로 이동', 'Alt 1–9'],
    ['열린 탭 구성 저장', mod + 'Alt S'],
    ['새 탭 / 탭 닫기', mod + 'Alt T / W'],
    ['이전 · 다음 탭', mod + 'Alt ← / →'],
    ['닫은 탭 다시 열기', mod + 'Alt Shift T'],
    ['JSON · KICEDraw 파일 열기', mod + 'Alt O'],
    ['화면에 맞추기', 'Shift 1'],
    ['선택 영역에 맞추기', 'Shift 2'],
    ['범위 확대', 'Z + 드래그'],
    ['이전 보기로 돌아가기', 'Shift Z'],
    ['실제 크기', mod + '0'],
    ['확대 · 축소', '+ / −'],
    ['이동', 'Space 드래그'],
    ['격자 표시', 'Shift G'],
    ['눈금자와 안내선', 'Shift U'],
    ['원본 참조 · 숨기기', 'Shift R'],
    ['경로 편집 시작 · 종료', 'Enter'],
    ['곡선 · 모서리 전환', '점 더블클릭'],
    ['한쪽 접선만 변경', 'Alt 드래그'],
    ['두 경로 잇기 · 닫기', mod + 'J'],
    ['뒤로 · 취소', 'Esc'],
  ],
  [
    '선택',
    ['여러 개 선택', 'Shift 클릭'],
    ['그룹 안으로 선택', mod + '클릭'],
    ['영역 선택', '드래그'],
    ['완전히 포함된 항목만', 'Alt 드래그'],
    ['간격 측정', 'Alt 가리키기'],
    ['전체 선택', mod + 'A'],
    ['모두 선택 해제', mod + 'Shift A'],
    ['그룹으로 묶기', mod + 'G'],
    ['그룹 풀기', mod + 'Shift G'],
    ['레이어 크기 조절', 'S'],
    ['도판 옆에 속성 고정', '속성 이름 우클릭'],
    ['값 조절 · 직접 입력', '이름 드래그 · 클릭'],
    ['정밀 조절 · 빠르게 조절', 'Alt · Shift'],
    ['선택 영역 크기 조절', '모서리 드래그'],
    ['비율 유지', 'Shift + 모서리'],
    ['중심 기준으로 크기 조절', 'Alt + 모서리'],
  ],
  [
    '표 편집',
    ['셀 블록 · 확장 · 전체', 'F5 1~3회'],
    ['셀부터 범위 확장', 'Shift F5'],
    ['열 · 행 선택', 'F7 / F8'],
    ['셀 합치기 · 나누기', 'M / S'],
    ['너비 · 높이 같게', 'W / H'],
    ['테두리 · 배경색', 'L / C'],
    ['자동 채우기', 'A'],
    ['선택한 셀에 동시 입력', mod + 'Enter'],
    ['줄바꿈', 'Shift Enter'],
    ['다음 · 이전 셀', 'Tab / Shift Tab'],
    ['표 단축키 전체 보기', 'F1'],
  ],
  [
    '편집',
    [window.figureStudio ? '파일 저장' : '이 브라우저에 저장', mod + 'S'],
    ['JSON 내보내기', mod + 'Shift S'],
    ['레이어 끌어 복제', 'Alt 드래그'],
    ['복제 · 직전 간격 반복', mod + 'D'],
    ['내 요소에 저장', mod + 'Alt K'],
    ['레이어 잠금', mod + 'Shift L'],
    ['모든 잠금 해제', mod + 'Alt Shift L'],
    ['복사 · 붙여넣기', mod + 'C / V'],
    ['실행 취소', mod + 'Z'],
    ['다시 실행', mod + 'Shift Z'],
    ['축 고정', 'Shift 드래그'],
    ['스냅 해제', mod + '드래그'],
    ['10씩 이동', 'Shift 방향키'],
    ['뒤로 · 앞으로', '[ / ]'],
  ],
] as const
export function ShortcutDialog({ close }: { close: () => void }) {
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="shortcut-dialog">
        <DialogTitle>키보드 단축키</DialogTitle>
        <DialogDescription className="sr-only">
          도구와 화면, 선택 및 편집에 사용할 수 있는 단축키
        </DialogDescription>
        <div className="shortcut-grid scroll">
          {shortcuts.map(([title, ...pairs]) => (
            <section key={title}>
              <h3>{title}</h3>
              {pairs.map(([label, keys]) => (
                <div key={label}>
                  <span>{label}</span>
                  <kbd>{keys}</kbd>
                </div>
              ))}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
