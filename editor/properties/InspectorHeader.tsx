import { t } from '../../src/i18n/index'
import { useMemo } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  CodeXml,
  Copy,
  Database,
  Ellipsis,
  LayoutGrid,
  Maximize2,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '../components/ui/dropdown-menu'
import { label, names, node, parent, type Document, type RecordNode } from '../model'
import { partHandles } from '../canvas/selection'
import { LayerIcon } from '../canvas/Layers'
import { signalName } from '../charts/SignalControls'
import { isLinked } from '../../src/authoring/custom/object'
import { chartPanels } from '../../src/charts/comparison-sheet'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import type { WireRange } from '../../src/circuits/circuit-edit'
import { scienceKind } from '../science-catalog'
import { PropertyTools } from './PropertyNavigation'

export function offersDataTab(doc: Document, id: string) {
  const m = node(doc, id)
  if (
    ['verticalText', 'examSpinner', 'examPresenter', 'bitmapPlate', 'drawingGuide'].includes(m.type) ||
    (m.type === 'fraction' && !m.from)
  )
    return false
  if (
    scienceKind(m.type) ||
    chartPanels(m) ||
    ['table', 'worldMap', 'koreaMap', 'circuit', 'mathDiagram'].includes(m.type)
  )
    return true
  // Encoded layers, including children of a plot, can inherit a data set.
  for (let current = id; ; current = parent(current)) {
    if (node(doc, current).data?.length) return true
    if (!current) return false
  }
}

function layerTitle(m: RecordNode, id: string) {
  if (!id) return t('아트보드')
  if (m.type === 'probabilityKit' && m.name) return t(m.name)
  if (isLinked(m)) return m.name || m.parameters.spec.title
  if (m.type === 'bubbleChart' && m.dotRadius) return t('산점도')
  if (m.type === 'signalPlot') return signalName(m as SignalPlotMark)
  if (
    (m.type === 'glassware' && m.vessels?.length === 1) ||
    (['group', 'drawingGuide', 'contourDrawing'].includes(m.type) && !m.name)
  )
    return label(m, Number(id.split('.').at(-1)))
  return names[m.type] ? t(names[m.type]) : m.type ?? t('아트보드')
}

type Props = {
  doc: Document
  id: string
  focusPart?: string
  focusWire?: WireRange
  clear: () => void
  dataTab: boolean
  hasData: boolean
  switchTab: (data: boolean) => void
  resize: boolean
  toggleFrame?: () => void
  arrange?: () => void
  action: (cmd: string) => void
}
export function InspectorHeader({
  doc,
  id,
  focusPart,
  focusWire,
  clear,
  dataTab,
  hasData,
  switchTab,
  resize,
  toggleFrame,
  arrange,
  action,
}: Props) {
  const m = node(doc, id)
  const title = layerTitle(m, id)
  const target = useMemo(() => {
    if (dataTab || resize) return
    if (focusWire) return t('도선 구간')
    if (!focusPart) return
    if (m.type === 'circuit') return focusPart
    return partHandles(doc, { id, focusPart })[0]
      ?.label?.replace(/ (이동|조절)$| (move|adjust)$/i, '')
      .replace(/^(?:move|adjust) (.)/i, (_, first: string) => first.toUpperCase()) || t('선택한 부분')
  }, [doc, id, focusPart, focusWire, resize, dataTab])
  return (
    <>
      <div className="tabs">
        <button aria-pressed={!dataTab} className={!dataTab ? 'active' : ''} onClick={() => switchTab(false)}>
          <SlidersHorizontal />
          {t('속성')}
        </button>
        {hasData && (
          <button aria-pressed={dataTab} className={dataTab ? 'active' : ''} onClick={() => switchTab(true)}>
            <Database />
            {t('데이터')}
          </button>
        )}
        <PropertyTools />
        <button data-ui-hint={t('JSON 편집')} aria-label={t('JSON 편집')} onClick={() => action('json')}>
          <CodeXml />
        </button>
      </div>
      <div className="object">
        <span>
          <LayerIcon m={m} />
        </span>
        <div className="property-identity">
          <b data-ui-hint={title} data-hint-overflow="">
            {title}
          </b>
          {target && (
            <button
              type="button"
              aria-label={t('부분 선택 해제')}
              data-ui-hint={t('{0} · 전체 속성으로 돌아가기', target)}
              onClick={clear}
            >
              <ChevronLeft />
              <em>{target}</em>
            </button>
          )}
        </div>
        {toggleFrame && (
          <button
            aria-label={t('레이어 크기 조절')}
            aria-pressed={resize}
            data-ui-hint={t('레이어 크기 조절')}
            aria-description="S"
            className="frame-toggle"
            onClick={toggleFrame}
          >
            <Maximize2 />
            <em>{resize ? t('조절 완료') : t('위치·크기')}</em>
          </button>
        )}
        {id && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={t('레이어 메뉴')}>
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => action('copy')}>
                <Copy />
                {t('복제')}
              </DropdownMenuItem>
              {arrange && (
                <DropdownMenuItem onSelect={arrange}>
                  <LayoutGrid />
                  {t('비교·선택지 배치')}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => action('up')}>
                <ArrowUp />
                {t('앞으로')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => action('down')}>
                <ArrowDown />
                {t('뒤로')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => action('delete')}>
                <Trash2 />
                {focusWire ? t('도선 구간 삭제') : t('삭제')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </>
  )
}
