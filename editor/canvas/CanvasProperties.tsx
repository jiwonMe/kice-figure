import { t as tr } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Popover } from 'radix-ui'
import {
  ArrowLeftRight,
  Check,
  ChevronsLeft,
  Ellipsis,
  FlipHorizontal2,
  GripVertical,
  Maximize2,
  Minimize2,
  Pin,
  PinOff,
  Scaling,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { keyOf, type SourceField, type PropertyStore, useActiveProperties } from '../properties/property-store'
import type { LayerBox } from '../../src/workspace/layer-geometry'
import type { SelectionTools } from './useSelection'
import { Numeric } from '../properties/PropertyControls'
import { propertyMatcher } from '../properties/property-index'
import { PaintField } from '../properties/PaintField'
import { clearToolbar } from './property-placement'
import { placeTools, primaryFields, shortTitle } from './property-priority'
import { markPath, type Update } from '../model'
import { applyKitAction, colorItems, type KitAction } from '../../src/probability/operations'
import { shades } from '../../src/probability/tokens'
import { shadeNames } from '../probability/options'
import './canvas-properties.css'

function TextField({ field: f }: { field: SourceField & { kind: 'text' } }) {
  const [draft, set] = useState<string>(),
    cancel = useRef(false)
  return (
    <label className="quick-text">
      <span>{f.name}</span>
      <input
        value={draft ?? f.value}
        aria-label={tr('캔버스 {0}', f.name)}
        onFocus={(e) => {
          cancel.current = false
          e.target.select()
        }}
        onChange={(e) => set(e.target.value)}
        onBlur={() => {
          if (!cancel.current && draft !== undefined && draft !== f.value) f.change(draft)
          set(undefined)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            cancel.current = true
            e.stopPropagation()
            e.currentTarget.blur()
          }
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
      />
    </label>
  )
}
function Input({ field: f, chip = false }: { field: SourceField; chip?: boolean }) {
  const label = tr('캔버스 {0}', f.name)
  if (f.kind === 'number')
    return (
      <Numeric
        chip={chip ? shortTitle(f.name) : undefined}
        name={f.name}
        value={f.value}
        bounds={f.bounds}
        mixed={f.mixed}
        change={f.change}
      />
    )
  if (f.kind === 'flag')
    return (
      <button
        className="quick-flag"
        aria-label={label}
        data-ui-hint="" aria-description={f.name}
        aria-pressed={f.value}
        onClick={() => f.change(!f.value)}
      >
        <span>{chip ? shortTitle(f.name) : f.name}</span>
        <i>{f.value && <Check />}</i>
      </button>
    )
  if (f.kind === 'choice')
    return (
      <label className="quick-choice">
        <span>{chip ? shortTitle(f.name) : f.name}</span>
        <SearchSelect aria-label={label} title={f.name} value={f.value} onValueChange={f.change} allowReselect>
          {f.choices.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SearchSelect>
      </label>
    )
  if (f.kind === 'paint')
    return <PaintField name={chip ? label : f.name} value={f.value} change={f.change} mixed={f.mixed} />
  return <TextField field={f} />
}

function Panel({ fields, pins, pin }: { fields: SourceField[]; pins: string[]; pin: (key: string) => void }) {
  const [query, search] = useState('')
  const rank = propertyMatcher(query)
  const visible = fields.filter((f) => rank(f.name, f.group) >= 0)
  const groups = new Map<string, SourceField[]>()
  for (const field of visible) {
    if (!groups.has(field.group)) groups.set(field.group, [])
    groups.get(field.group)!.push(field)
  }
  return (
    <>
      <header>
        <SlidersHorizontal />
        {tr('바로 조절')}
        <Popover.Close aria-label={tr('바로 조절 닫기')}>
          <X />
        </Popover.Close>
      </header>
      {fields.length > 5 && (
        <label className="quick-search">
          <Search />
          <input
            placeholder={tr('속성 검색')}
            value={query}
            aria-label={tr('캔버스 속성 검색')}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      )}
      <div className="quick-list">
        {Array.from(groups.entries()).map(([group, items]) => (
          <div className="quick-group" key={group}>
            {group && <h4>{group}</h4>}
            {items.map((f) => {
              const key = keyOf(f)
              const checked = pins.includes(key)
              const canPin = f.kind !== 'text'
              return (
                <div key={f.id} className="quick-prop">
                  <Input field={f} />
                  {canPin && (
                    <button
                      aria-pressed={checked}
                      className="quick-pin"
                      aria-label={f.name + (checked ? tr(' 고정 해제') : tr(' 고정'))}
                      data-ui-hint="" aria-description={checked ? tr('고정 해제') : tr('도판 옆에 고정')}
                      onClick={() => pin(key)}
                    >
                      {checked ? <PinOff /> : <Pin />}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        ))}
        {!visible.length && <p>{tr('일치하는 속성이 없습니다.')}</p>}
      </div>
      <footer>{tr('제목을 끌어 조절하거나 숫자를 입력하세요.')}</footer>
    </>
  )
}

function KitButtons({ tools: t, update, small }: { tools: SelectionTools; update: Update; small: boolean }) {
  const m = t.kit,
    ids = t.cells
  if (!m) return null
  const save = (next: typeof m) => update([[markPath(t.ids[0]), next]])
  const change = (key: KitAction) => save(applyKitAction(m, ids, key))
  if (!ids.length)
    return m.container === 'bag' || m.container === 'box' ? (
      <button aria-label={tr('내용물 자동 정돈')} data-ui-hint="" aria-description={tr('용기 안에 맞춤')} onClick={() => change('fit')}>
        <Scaling />
      </button>
    ) : null
  const flip = ['card', 'coin', 'tile'].includes(m.kind)
  const color = ['tile', 'card', 'ball', 'seat'].includes(m.kind)
  return (
    <>
      {flip && (
        <button aria-label={tr('선택한 앞뒷면 뒤집기')} data-ui-hint="" aria-description={tr('앞뒷면 뒤집기')} onClick={() => change('flip')}>
          <FlipHorizontal2 />
        </button>
      )}
      {ids.length === 2 && (
        <button aria-label={tr('두 항목 자리 교환')} data-ui-hint="" aria-description={tr('두 자리 바꾸기')} onClick={() => change('swap')}>
          <ArrowLeftRight />
        </button>
      )}
      {color && !small && (
        <div className="quick-swatches">
          {Object.entries(shades).map(([k, v]) => (
            <button
              key={k}
              data-ui-hint="" aria-description={shadeNames[k as keyof typeof shades]}
              aria-label={tr('선택 채우기 {0}', shadeNames[k as keyof typeof shades])}
              aria-pressed={ids.every((i) => m.items[i]?.shade === k)}
              onClick={() => save(colorItems(m, ids, k as keyof typeof shades))}
            >
              <i style={{ background: v }} />
            </button>
          ))}
        </div>
      )}
    </>
  )
}

type Props = {
  store: PropertyStore
  children?: ReactNode
  type: string
  frame: LayerBox
  z: number
  tools: SelectionTools
  update: Update
  pan: { x: number; y: number }
  view: { w: number; h: number }
  page: { width: number; height: number }
}
export function CanvasProperties({ children, store, type, frame, z, tools: t, update, pan, view, page }: Props) {
  const fields = useActiveProperties(store)
  const [open, expand] = useState(false)
  const compact = store.compact(),
    toggle = store.setCompact
  const [length, measure] = useState(260)
  const root = useRef<HTMLDivElement>(null)
  type XY = { x: number; y: number }
  const [manual, move] = useState<XY>()
  const grip = useRef<XY | undefined>(undefined)
  const [anchor, lock] = useState<{ x: number; y: number }>()
  const scope = type + (t.inside ? '#part' : '')
  const pins = store.pinned(scope)
  const select = t.ids.join(',') + '-' + t.parts.map((q) => q.focus).join(',')
  const pin = (key: string) => store.pin(scope, key)
  useLayoutEffect(
    () =>
      store.connect((key) => {
        store.pin(scope, key, false)
        toggle(false)
        expand(false)
        requestAnimationFrame(() => {
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
          root.current?.querySelector('.numeric-field')?.animate(
            [
              { boxShadow: 'inset 0 0 0 2px #0d99ff', backgroundColor: '#184565' },
              { boxShadow: 'inset 0 0 0 1px transparent', backgroundColor: '#383838' },
            ],
            { duration: 650, easing: 'ease-out' },
          )
        })
      }),
    [store, scope, toggle],
  )
  const fieldsToShow = primaryFields(fields, type, t.inside, pins)
  const tools = !!t.kit && (t.cells.length > 0 || ['bag', 'box'].includes(t.kit.container ?? ''))
  const place = placeTools(frame, z, pan, view, page, length)
  const small = view.w < 540
  const collapsed = compact ?? (small || !!place?.compact)
  const visible = fieldsToShow.slice(0, small ? 1 : tools ? 2 : 3)
  const tint = fields.find((q) => q.kind === 'paint' && !visible.includes(q))
  const any = !!place && (fields.length > 0 || tools || t.canFrame)
  useLayoutEffect(() => {
    grip.current = undefined
    move(undefined)
    lock(undefined)
    expand(false)
  }, [select])
  useLayoutEffect(() => {
    if (!any || !root.current) return
    const el = root.current
    // A native drag can start outside the stage. Clear the entire drop
    // surface before the first dragover, including the new piece's hotspot.
    const hide = () => el.setAttribute('data-dragging', '')
    const show = () => el.removeAttribute('data-dragging')
    const down = (e: PointerEvent) => {
      if (e.button === 0 && e.target instanceof Element && e.target.closest('[draggable="true"]')) hide()
      else show()
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', show, true)
    window.addEventListener('blur', show)
    document.addEventListener('dragstart', hide, true)
    document.addEventListener('dragend', show, true)
    document.addEventListener('drop', show, true)
    const size = () => measure(el.offsetWidth)
    const ob = new ResizeObserver(size)
    ob.observe(el)
    size()
    return () => {
      ob.disconnect()
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', show, true)
      window.removeEventListener('blur', show)
      document.removeEventListener('dragstart', hide, true)
      document.removeEventListener('dragend', show, true)
      document.removeEventListener('drop', show, true)
    }
  }, [any])
  const position = useRef<XY>({ x: 0, y: 0 })
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !place || !any) return
    const here = anchor ?? clearToolbar(el, manual ?? place, place.selection, !!manual)
    position.current = here
    el.style.left = here.x + 'px'
    el.style.top = here.y + 'px'
  })
  if (!place || !any) return null
  return (
    <div
      className="canvas-properties"
      data-slot="canvas-properties"
      role="toolbar"
      aria-label={tr('선택한 요소 바로 조절')}
      data-small={small || undefined}
      data-folded={collapsed || undefined}
      ref={root}
      onPointerDown={(e) => {
        e.stopPropagation()
        if ((e.target as HTMLElement).closest('.numeric-field')) lock(position.current)
      }}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => {
        e.stopPropagation()
        lock(undefined)
      }}
      onPointerCancel={(e) => {
        e.stopPropagation()
        lock(undefined)
      }}
      onLostPointerCapture={() => lock(undefined)}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.stopPropagation()
        if (!(e.target as HTMLElement).closest('input,select,[role=combobox]')) {
          e.preventDefault()
          toggle(false)
          expand(true)
        }
      }}
    >
      {collapsed ? (
        <>
          {children}
          <button onClick={() => toggle(false)} data-ui-hint="" aria-label={tr('바로 조절 펼치기')}>
            <SlidersHorizontal />
          </button>
        </>
      ) : (
        <>
          <button
            className="quick-grip"
            aria-label={tr('바로 조절 막대 이동')}
            data-ui-hint="" aria-description={tr('드래그로 이동 · 두 번 클릭하면 선택을 따라가기')}
            aria-pressed={!!manual}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              const here = position.current
              grip.current = { x: e.clientX - here.x, y: e.clientY - here.y }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!grip.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
              move({ x: e.clientX - grip.current.x, y: e.clientY - grip.current.y })
            }}
            onLostPointerCapture={() => {
              grip.current = undefined
            }}
            onKeyDown={(e) => {
              if (['Enter', ' ', 'Home'].includes(e.key)) {
                e.preventDefault()
                move(undefined)
                return
              }
              if (!e.key.startsWith('Arrow')) return
              e.preventDefault()
              e.stopPropagation()
              const { x, y } = position.current
              const step = e.shiftKey ? 32 : 8
              move({
                x: x + step * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')),
                y: y + step * (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')),
              })
            }}
            onDoubleClick={() => move(undefined)}
          >
            <GripVertical />
          </button>
          <button
            className="quick-fold"
            aria-label={tr('바로 조절 접기')}
            data-ui-hint=""
            onClick={() => {
              toggle(true)
              expand(false)
            }}
          >
            <ChevronsLeft />
          </button>
          {children}
          {visible.map((q) => (
            <Input key={q.id} field={q} chip />
          ))}
          {tint && !small && !tools && <Input field={tint} chip />}
          {tools && <KitButtons tools={t} update={update} small={small} />}
          {t.canFrame && !t.inside && !small && (
            <button
              onClick={t.toggleFrame}
              aria-label={t.framing ? tr('개별 조작점 보기') : tr('전체 크기 조절')}
              data-ui-hint="" aria-description={t.framing ? tr('개별 조작점 보기 (S)') : tr('전체 크기 조절 (S)')}
              aria-pressed={t.framing}
            >
              {t.framing ? <Minimize2 /> : <Maximize2 />}
            </button>
          )}
          {fields.length > 0 && (
            <Popover.Root open={open} onOpenChange={expand}>
              <Popover.Trigger data-ui-hint="" aria-description={tr('표시할 속성 선택')} aria-label={tr('캔버스 속성 더 보기')}>
                <Ellipsis />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  side={place.below ? 'bottom' : 'top'}
                  className="canvas-property-panel"
                  sideOffset={7}
                  collisionPadding={12}
                  aria-label={tr('캔버스 속성')}
                  onKeyDown={(e) => {
                    if (e.key !== 'Escape') e.stopPropagation()
                  }}
                  onOpenAutoFocus={(e) => e.preventDefault()}
                  onCloseAutoFocus={(e) => e.preventDefault()}
                >
                  <Panel fields={fields} pins={pins} pin={pin} />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
        </>
      )}
    </div>
  )
}
