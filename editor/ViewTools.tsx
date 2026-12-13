import { createPortal } from 'react-dom'
import {
  MousePointer2,
  Hand,
  Type,
  Square,
  Circle,
  Plus,
  Minus,
  Slash,
  ChevronDown,
  Scan,
  Cable,
  Check,
  Grid2X2,
  Focus,
  Shapes,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu'
import type { Tool } from './model'

const tools = [
  ['select', MousePointer2, '선택', 'V'],
  ['pan', Hand, '이동', 'H'],
  ['rect', Square, '사각형', 'R'],
  ['circle', Circle, '원', 'O'],
  ['rule', Slash, '선', 'L'],
  ['wire', Cable, '도선 그리기', 'W'],
  ['text', Type, '텍스트', 'T'],
] as const
export function Toolbar({
  tool,
  setTool,
  more,
  help,
}: {
  tool: Tool
  setTool: (tool: Tool) => void
  more: () => void
  help: () => void
}) {
  return (
    <>
      <div className="tools float" role="toolbar" aria-label="그리기 도구">
        {tools.map(([key, Icon, name, shortcut]) => (
          <button
            key={key}
            aria-pressed={tool === key}
            className={tool === key ? 'active' : ''}
            aria-keyshortcuts={shortcut}
            aria-label={name + ' (' + shortcut + ')'}
            onClick={() => setTool(key)}
          >
            <Icon />
            <span className="tool-tip" aria-hidden="true">
              {name}
              <kbd>{shortcut}</kbd>
            </span>
          </button>
        ))}
        <i />
        <button className="insert-trigger" aria-label="오브젝트 추가" aria-keyshortcuts="I" onClick={more}>
          <Shapes />
          <span className="tool-tip" aria-hidden="true">
            에셋 검색<kbd>I</kbd>
          </span>
        </button>
      </div>
      <button className="float studio-help" onClick={help} title="키보드 단축키 (?)" aria-label="키보드 단축키">
        ?
      </button>
    </>
  )
}
export function ZoomMenu({
  host,
  z,
  reset,
  focus,
  magnify,
  grid,
  toggle,
  preview,
}: {
  host: HTMLDivElement | null
  z: number
  reset: () => void
  focus?: () => void
  magnify: (ratio: number) => void
  grid: boolean
  toggle: (yes: boolean) => void
  preview: boolean
}) {
  return (
    host &&
    createPortal(
      <DropdownMenu>
        <DropdownMenuTrigger className="zoom" title="확대 및 보기 설정">
          {Math.round(z * 100)}%<ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="studio-menu">
          <DropdownMenuItem onSelect={() => magnify(1.25)}>
            <Plus />
            확대<DropdownMenuShortcut>+</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => magnify(0.8)}>
            <Minus />
            축소<DropdownMenuShortcut>−</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={reset}>
            <Scan />
            화면에 맞추기<DropdownMenuShortcut>⇧1</DropdownMenuShortcut>
          </DropdownMenuItem>
          {!preview && (
            <DropdownMenuItem onSelect={focus} disabled={!focus}>
              <Focus />
              선택 영역에 맞추기<DropdownMenuShortcut>⇧2</DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          {[0.5, 1, 2, 4, 8].map((v) => (
            <DropdownMenuItem key={v} onSelect={() => magnify(v / z)}>
              <Check style={{ opacity: Math.abs(z - v) < 0.005 ? 1 : 0 }} />
              {v * 100}%
            </DropdownMenuItem>
          ))}
          {!preview && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => toggle(!grid)}>
                {grid ? <Check /> : <Grid2X2 />}격자 표시<DropdownMenuShortcut>⇧G</DropdownMenuShortcut>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>,
      host,
    )
  )
}
