import { t } from '../../src/i18n/index'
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
  X, Languages
} from 'lucide-react'
import { changeLocale } from '../i18n/boot'
import { locale } from '../../src/i18n/index'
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
            aria-label={t('{0} 패널 너비', (side === 'left' ? t('레이어') : t('속성')))}
            data-ui-hint={t('드래그로 너비 변경 · 더블클릭으로 초기화')}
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
          <DropdownMenuTrigger className="brand" aria-label={t('Figure Studio 메뉴')} data-ui-hint="Figure Studio">
            <svg viewBox="0 0 28 28" fill="none">
              <path fill="currentColor" d="M3 6a3 3 0 0 1 3-3h19l-4.2 6H9v12l-6 5zM11 11h9l-4 6h-5z" />
            </svg>
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="studio-menu">
            <strong>Figure Studio</strong>
            <DropdownMenuItem onSelect={create}>
              <Frame />{t('새 아트보드')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={local.recent}>
              <History />
              {t('최근 문서')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={local.save}>
              <Save />{window.figureStudio ? t('파일 저장') : t('이 브라우저에 저장')}<DropdownMenuShortcut>{mod}S</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={assistant}>
              <Sparkles />
              {t('도판 AI')}<DropdownMenuShortcut>{mod}K</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={library}>
              <FolderOpen />
              {t('기출 라이브러리')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={reference}>
              <Images />
              {t('원본 참조')}<DropdownMenuShortcut>⇧R</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={load}>
              <Upload />
              {t('JSON 열기 · 수학 원본')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={!undo} onSelect={undo}>
              <Undo2 />
              {t('실행 취소')}<DropdownMenuShortcut>{mod}Z</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!redo} onSelect={redo}>
              <Redo2 />
              {t('다시 실행')}<DropdownMenuShortcut>{mod}⇧Z</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {window.figureStudio && (
              <>
                <DropdownMenuItem onSelect={() => { window.dispatchEvent(new Event('studio:chatgpt')) }}>
                  <Sparkles />{t('ChatGPT 연결')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { window.dispatchEvent(new Event('studio:mcp')) }}>
                  <Plug />{t('로컬 MCP 서버')}
                </DropdownMenuItem>
              </>
            )}
            {productionAnalytics && (
              <DropdownMenuItem onSelect={() => settings(true)}>
                <ChartNoAxesColumn />
                {t('사용 통계 설정')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => changeLocale(locale() === 'ko' ? 'en' : 'ko')}>
              <Languages />
              {locale() === 'ko' ? 'English' : '한국어'}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={help}>
              <Keyboard />
              {t('키보드 단축키')}<DropdownMenuShortcut>?</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href="/"><House />{t('Figure Studio 홈')}</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {privacy && <UsageSettings close={() => settings(false)} />}
        {open && (
          <>
            <div className="spacer" />
            <button data-ui-hint={t('실행 취소')} aria-description={mod + 'Z'} aria-label={t('실행 취소')} disabled={!undo} onClick={undo}>
              <Undo2 />
            </button>
            <button data-ui-hint={t('다시 실행')} aria-description={mod + 'Shift+Z'} aria-label={t('다시 실행')} disabled={!redo} onClick={redo}>
              <Redo2 />
            </button>
            <i />
          </>
        )}
        <button data-ui-hint={t('레이어 패널')} aria-label={t('레이어 패널')} aria-expanded={open} onClick={toggle}>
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
        <DialogTitle>{t('사용 통계 설정')}</DialogTitle>
        <DialogDescription className="text-xs leading-relaxed">
          {t('편집기를 개선하기 위해 Vercel Web Analytics로 방문과 기능 사용을 집계합니다. 기출 유형, 첫 편집까지 걸린 시간대, 내보내기 형식, AI 오류 단계와 토큰 사용 구간이 포함됩니다.')}
        </DialogDescription>
        <p>{t('문항과 파일 이름, 이미지, AI 대화 내용, API 키와 로그인 정보는 통계로 보내지 않습니다.')}</p>
        <label className="flex items-center justify-between gap-3 rounded-md bg-secondary px-3 py-2.5">
          {t('이 브라우저에서 사용 통계 보내기')}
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
        {locked && <p>{t('브라우저의 추적 거부 설정에 따라 꺼져 있습니다.')}</p>}
        {issue && <p role="alert">{t('설정을 저장할 수 없어 이 창의 통계를 껐습니다.')}</p>}
        <a
          href="https://vercel.com/docs/analytics/privacy-policy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-300 underline"
        >
          {t('Vercel이 집계하는 방문 정보 보기')}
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
        data-ui-hint={preview ? t('미리보기 닫기') : t('미리보기')}
        aria-label={preview ? t('미리보기 닫기') : t('미리보기')}
        aria-pressed={preview}
        className="preview"
        onClick={view}
      >
        {preview ? <X /> : <Play />}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger className="export" aria-label={t('내보내기')} disabled={!enabled}>
          {t('내보내기')}
          <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="studio-menu">
          <DropdownMenuItem onSelect={saveJson}>
            <FileJson />
            {t('Figure JSON · 전체 레이어')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={saveSvg}>
            <FileImage />
            {t('SVG · 보이는 레이어')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {!preview && (
        <button data-ui-hint={t('속성 패널')} aria-label={t('속성 패널')} aria-expanded={open} onClick={toggle}>
          <PanelRight />
        </button>
      )}
    </div>
  )
}
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl '
const shortcuts = [
  [
    t('도구'),
    [t('선택'), 'V'],
    [t('손 도구'), 'H'],
    [t('도판 AI 열기'), mod + 'K'],
    [t('빠른 검색'), '/ · ' + mod + '⇧P'],
    [t('속성 찾기'), mod + '⇧F'],
    [t('같은 단계의 속성 묶음 접기·펼치기'), t('Alt + 제목 클릭')],
    [t('사각형 / 원 / 선'), 'R / O / L'],
    [t('펜 / 연필'), 'P / Shift P'],
    [t('화살표 / 치수선 / 각도'), 'Shift L / D / A'],
    [t('길이 호'), 'Shift D'],
    [t('텍스트 / 수식 / 말풍선'), 'T / M / B'],
    [t('세로쓰기 / 분수'), 'Shift T / Shift M'],
    [t('그래프 축 / 막대그래프'), 'G / C'],
    [t('자료표 그리기'), 'Q'],
    [t('수직선 / 로그 눈금자'), 'N / ⇧N'],
    [t('용수철 / 물결선'), 'J / Shift J'],
    [t('곡선 화살표'), 'Shift A'],
    [t('빗면 / 포물선'), 'K / Shift K'],
    [t('진자 / 원호'), 'Y / Shift Y'],
    [t('순서도 / 판단 마름모'), 'F / Shift F'],
    [t('도선'), 'W'],
    [t('에셋 검색'), 'I'],
    [t('라벨 편집'), t('더블클릭')],
    [t('라벨 줄 바꿈'), 'Shift Enter'],
    [t('분자·분모 / 다음 라벨'), 'Tab'],
  ],
  [
    t('화면'),
    [t('패널 숨기기 · 표시'), 'Tab'],
    [t('탭 번호로 이동'), 'Alt 1–9'],
    [t('열린 탭 구성 저장'), mod + 'Alt S'],
    [t('새 탭 / 탭 닫기'), mod + 'Alt T / W'],
    [t('이전 · 다음 탭'), mod + 'Alt ← / →'],
    [t('닫은 탭 다시 열기'), mod + 'Alt Shift T'],
    [t('JSON · KICEDraw 파일 열기'), mod + 'Alt O'],
    [t('화면에 맞추기'), 'Shift 1'],
    [t('선택 영역에 맞추기'), 'Shift 2'],
    [t('범위 확대'), t('Z + 드래그')],
    [t('이전 보기로 돌아가기'), 'Shift Z'],
    [t('실제 크기'), mod + '0'],
    [t('확대 · 축소'), '+ / −'],
    [t('이동'), t('Space 드래그')],
    [t('격자 표시'), 'Shift G'],
    [t('눈금자와 안내선'), 'Shift U'],
    [t('원본 참조 · 숨기기'), 'Shift R'],
    [t('경로 편집 시작 · 종료'), 'Enter'],
    [t('곡선 · 모서리 전환'), t('점 더블클릭')],
    [t('한쪽 접선만 변경'), t('Alt 드래그')],
    [t('두 경로 잇기 · 닫기'), mod + 'J'],
    [t('뒤로 · 취소'), 'Esc'],
  ],
  [
    t('선택'),
    [t('여러 개 선택'), t('Shift 클릭')],
    [t('그룹 안으로 선택'), t('{0}클릭', mod)],
    [t('영역 선택'), t('드래그')],
    [t('완전히 포함된 항목만'), t('Alt 드래그')],
    [t('간격 측정'), t('Alt 가리키기')],
    [t('전체 선택'), mod + 'A'],
    [t('모두 선택 해제'), mod + 'Shift A'],
    [t('그룹으로 묶기'), mod + 'G'],
    [t('그룹 풀기'), mod + 'Shift G'],
    [t('레이어 크기 조절'), 'S'],
    [t('도판 옆에 속성 고정'), t('속성 이름 우클릭')],
    [t('값 조절 · 직접 입력'), t('이름 드래그 · 클릭')],
    [t('정밀 조절 · 빠르게 조절'), 'Alt · Shift'],
    [t('선택 영역 크기 조절'), t('모서리 드래그')],
    [t('비율 유지'), t('Shift + 모서리')],
    [t('중심 기준으로 크기 조절'), t('Alt + 모서리')],
  ],
  [
    t('표 편집'),
    [t('셀 블록 · 확장 · 전체'), t('F5 1~3회')],
    [t('셀부터 범위 확장'), 'Shift F5'],
    [t('열 · 행 선택'), 'F7 / F8'],
    [t('셀 합치기 · 나누기'), 'M / S'],
    [t('너비 · 높이 같게'), 'W / H'],
    [t('테두리 · 배경색'), 'L / C'],
    [t('자동 채우기'), 'A'],
    [t('선택한 셀에 동시 입력'), mod + 'Enter'],
    [t('줄바꿈'), 'Shift Enter'],
    [t('다음 · 이전 셀'), 'Tab / Shift Tab'],
    [t('표 단축키 전체 보기'), 'F1'],
  ],
  [
    t('편집'),
    [window.figureStudio ? t('파일 저장') : t('이 브라우저에 저장'), mod + 'S'],
    [t('JSON 내보내기'), mod + 'Shift S'],
    [t('레이어 끌어 복제'), t('Alt 드래그')],
    [t('복제 · 직전 간격 반복'), mod + 'D'],
    [t('내 요소에 저장'), mod + 'Alt K'],
    [t('레이어 잠금'), mod + 'Shift L'],
    [t('모든 잠금 해제'), mod + 'Alt Shift L'],
    [t('복사 · 붙여넣기'), mod + 'C / V'],
    [t('실행 취소'), mod + 'Z'],
    [t('다시 실행'), mod + 'Shift Z'],
    [t('축 고정'), t('Shift 드래그')],
    [t('스냅 해제'), t('{0}드래그', mod)],
    [t('10씩 이동'), t('Shift 방향키')],
    [t('뒤로 · 앞으로'), '[ / ]'],
  ],
] as const
export function ShortcutDialog({ close }: { close: () => void }) {
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="shortcut-dialog">
        <DialogTitle>{t('키보드 단축키')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('도구와 화면, 선택 및 편집에 사용할 수 있는 단축키')}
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
