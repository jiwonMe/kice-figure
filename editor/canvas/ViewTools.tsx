import { PointSnapMenu } from './snapping/PointSnapSwitch'
import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import {
  CornerUpLeft,
  Plus,
  Minus,
  ChevronDown,
  Scan,
  Check,
  Grid2X2,
  Focus,
  Ruler,
  Shapes,
  Sparkles,
} from 'lucide-react'
import { definitions, families } from '../drawing/drawing-tools'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import type { Tool } from '../model'

function ToolFamily({
  name,
  tools,
  tool,
  choose,
}: {
  name: string
  tools: Tool[]
  tool: Tool
  choose: (t: Tool) => void
}) {
  const [last, remember] = useState(tools[0])
  const active = tools.includes(tool)
  useEffect(() => {
    if (active) remember(tool)
  }, [active, tool])
  const id = active ? tool : last
  const [label, Icon, key] = definitions[id]
  const select = (k: Tool) => {
    remember(k)
    choose(k)
  }
  return (
    <div className="tool-family" data-tool={id} data-group={tools.length > 1 || undefined}>
      <button
        className={active ? 'active' : ''}
        aria-pressed={active}
        aria-label={label + (key ? ' (' + key + ')' : '')}
        onClick={() => select(id)}
      >
        <Icon />
        <span className="tool-tip" aria-hidden="true">
          {label}
          {key && <kbd>{key}</kbd>}
        </span>
      </button>
      {tools.length > 1 && (
        <DropdownMenu>
          <DropdownMenuTrigger className="tool-more" aria-label={name + ' 도구'} data-ui-hint="">
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side="top"
            className="studio-menu drawing-menu"
            sideOffset={12}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            {tools.map((k) => {
              const [title, Glyph, shortcut] = definitions[k]
              return (
                <DropdownMenuItem key={k} onSelect={() => select(k)}>
                  <Glyph />
                  {title}
                  {k === tool && <Check />}
                  {shortcut && <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
export function Toolbar({
  assistant,
  aiState,
  tool,
  setTool,
  more,
  help,
}: {
  tool: Tool
  setTool: (tool: Tool) => void
  more: () => void
  assistant: () => void
  aiState?: 'running' | 'ready'
  help: () => void
}) {
  return (
    <>
      <div className="tools float" role="toolbar" aria-label="그리기 도구">
        {families.map((family) => (
          <ToolFamily key={family.name} {...family} tool={tool} choose={setTool} />
        ))}
        <i />
        <button className="insert-trigger" aria-label="오브젝트 추가" aria-keyshortcuts="I" onClick={more}>
          <Shapes />
          <span className="tool-tip" aria-hidden="true">
            에셋 검색<kbd>I</kbd>
          </span>
        </button>
        <button
          className="ai-launch"
          data-ai={aiState}
          aria-label="도판 AI"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={assistant}
        >
          <Sparkles />
          <span className="tool-tip" aria-hidden="true">
            {aiState === 'running' ? 'AI 작업 중' : aiState === 'ready' ? 'AI 변경안 보기' : '도판 AI'}
            <kbd>⌘ / Ctrl K</kbd>
          </span>
        </button>
      </div>
      <button className="float studio-help" onClick={help} data-ui-hint="" aria-description="키보드 단축키 (?)" aria-label="키보드 단축키">
        ?
      </button>
    </>
  )
}
export function ZoomMenu({
  host,
  z,
  reset,
  restore,
  focus,
  magnify,
  grid,
  rulers,
  toggleRulers,
  toggle,
  preview,
}: {
  host: HTMLDivElement | null
  z: number
  reset: () => void
  restore?: () => void
  focus?: () => void
  magnify: (ratio: number) => void
  grid: boolean
  rulers: boolean
  toggleRulers: () => void
  toggle: (yes: boolean) => void
  preview: boolean
}) {
  return (
    host &&
    createPortal(
      <>
        {(restore || focus) && (
          <button
            className="zoom-jump"
            data-ui-hint="" aria-description={restore ? '이전 보기로 돌아가기 (Shift Z)' : '선택 영역 확대 (Shift 2)'}
            aria-label={restore ? '이전 보기로 돌아가기' : '선택 영역 확대'}
            onClick={restore ?? focus}
          >
            {restore ? <CornerUpLeft /> : <Focus />}
          </button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger className="zoom" data-ui-hint="" aria-description="확대 및 보기 설정">
            {Math.round(z * 100)}%<ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="studio-menu">
            {restore && (
              <DropdownMenuItem onSelect={restore}>
                <CornerUpLeft />
                이전 보기로 돌아가기<DropdownMenuShortcut>⇧Z</DropdownMenuShortcut>
              </DropdownMenuItem>
            )}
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
                <PointSnapMenu />
                <DropdownMenuItem onSelect={toggleRulers}>
                  {rulers ? <Check /> : <Ruler />}눈금자와 안내선<DropdownMenuShortcut>⇧U</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => toggle(!grid)}>
                  {grid ? <Check /> : <Grid2X2 />}격자 표시<DropdownMenuShortcut>⇧G</DropdownMenuShortcut>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </>,
      host,
    )
  )
}
