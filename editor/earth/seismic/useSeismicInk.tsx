import { t } from '../../../src/i18n/index'
import { useEffect, useState, type PointerEvent, type MouseEvent } from 'react'
import {
  CircleDashed,
  Scan,
  Tags,
  MapPin,
  Check,
  MousePointer2,
  LocateFixed,
  PanelTop,
  Unlink2,
  RotateCcw,
} from 'lucide-react'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { stationLimit, type SeismicMapMark as MapMark } from '../../../src/earth/seismic/types'
import { fitStudy, arrangeCaptions } from '../../../src/earth/seismic/fit'
import { length, canRestore } from '../../../src/earth/seismic/geometry'
import { setStudy, rotateDistance, round } from '../../../src/earth/seismic/edit'
import {
  siteKey,
  rimKey,
  cardKey,
  addStation,
  toggleCard,
  baseDistance,
  replaceStation,
  stationOf,
} from '../../../src/earth/seismic/parts'
import { useLayerOrigin } from '../../canvas/useLayerOrigin'
import { Badge } from '../../canvas/GripPrimitives'

type Press = PointerEvent<HTMLDivElement>
type Options = {
  m?: MapMark
  id: string
  z: number
  svg: SVGSVGElement
  keys: string[]
  editPart: (focus: string, next: MapMark) => void
  warn: (message: string) => void
}
type Ghost = { p: Point; i: number; radius?: number; end?: Point; km?: number; alignX?: Point; alignY?: Point }
export function useSeismicInk({ m, id, z, svg, keys, editPart, warn }: Options) {
  const origin = useLayerOrigin(m, id, svg, z)
  const [mode, setMode] = useState<'station' | 'circle'>()
  const [ghost, show] = useState<Ghost>()
  const active = !!m && !!mode
  const leave = () => show(undefined)
  function finish() {
    leave()
    setMode(undefined)
  }
  useEffect(() => {
    finish()
  }, [id, !!m])
  useEffect(() => {
    if (!active) return
    function key(e: KeyboardEvent) {
      if (e.target instanceof Element && e.target.closest('[role=combobox],[data-select-popup]')) return
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        e.stopImmediatePropagation()
        finish()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [active])
  function at(e: MouseEvent<HTMLDivElement>) {
    if (!origin) return
    const r = svg.getBoundingClientRect()
    return { x: round((e.clientX - r.left) / z - origin.x), y: round((e.clientY - r.top) / z - origin.y) }
  }
  function site(e: Press): Ghost | undefined {
    const p = at(e)
    if (!m || !p) return
    const i = mode === 'circle' ? m.stations.findIndex((s) => length(s, p) < 11 / z) : -1
    if (i >= 0) return { i, p: m.stations[i] }
    const nearest = (axis: 'x' | 'y') => {
      if (e.ctrlKey || e.metaKey) return
      const d = (a: Point) => Math.abs(a[axis] - p[axis])
      return m.stations.filter((s) => d(s) < 5 / z).sort((a, b) => d(a) - d(b))[0]
    }
    const alignX = nearest('x'),
      alignY = nearest('y')
    return { i, p: { x: alignX?.x ?? p.x, y: alignY?.y ?? p.y }, alignX, alignY }
  }
  function start(e: Press) {
    const a = site(e)
    if (!m || !a || !mode) return
    if (a.i < 0 && m.stations.length >= stationLimit) {
      warn(t('관측소는 {0}곳까지 놓을 수 있습니다.', stationLimit))
      finish()
      return
    }
    const base = a.i >= 0 ? m.stations[a.i] : { ...a.p, id: '' }
    const circle = (e: Press) => {
      const p = at(e) ?? a.p
      if (length(a.p, p) < 3 / z)
        return { ...base, distance: base.distance ?? baseDistance(m), bearing: base.bearing ?? 45 }
      return rotateDistance(base, p, m.kmScale, e.shiftKey)
    }
    show(a)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, e: Press) => {
        if (mode === 'station') return show(site(e))
        const r = circle(e)
        show({ ...a, end: at(e), km: r.distance, radius: r.distance! * m.kmScale })
      },
      finish: (_: number, __: number, e: Press) => {
        leave()
        const { i, p } = mode === 'circle' ? a : (site(e) ?? a)
        const r = mode === 'circle' ? circle(e) : undefined
        if (i >= 0 && r) editPart(rimKey(i), replaceStation(m, i, r))
        else {
          const q = addStation(m, p, r?.distance, r?.bearing)
          if (q) editPart(q.key, q.next)
        }
        if (!e.shiftKey) finish()
      },
    }
  }
  const i = m && keys.length === 1 ? stationOf(m, keys[0]) : -1
  const ss = m?.stations ?? []
  const indices = m ? keys.map((k) => stationOf(m, k)) : []
  const ids =
    indices.length >= 2 && indices.every((x) => x >= 0) ? indices.map((i) => ss[i].id) : ss.map((s) => s.id)
  const hasStudy =
    m?.construction?.stations.length === ids.length && m.construction.stations.every((k) => ids.includes(k))
  const invalid = m && hasStudy && canRestore(m)
  const add = mode === 'station'
  const bar = m && (
    <div
      className="float plot-ink quake-ink"
      data-slot="plot-ink"
      role="group"
      aria-label={t('진앙 관측도 도구')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        <button data-ui-hint="" aria-description={t('선택 · Esc')} aria-label={t('관측도 선택')} aria-pressed={!mode} onClick={finish}>
          <MousePointer2 />
        </button>
        <i />
        <button
          data-ui-hint="" aria-description={t('원하는 자리를 클릭 · Shift 연속 배치')}
          aria-pressed={add}
          disabled={ss.length >= stationLimit}
          aria-label={t('관측소 찍기')}
          onClick={() => {
            leave()
            setMode(add ? undefined : 'station')
          }}
        >
          <MapPin />
          <span>{t('관측소')}</span>
        </button>
        <button
          data-ui-hint="" aria-description={t('관측소나 빈 곳에서 바깥으로 드래그')}
          aria-pressed={mode === 'circle'}
          aria-label={t('거리 원 그리기')}
          onClick={() => {
            leave()
            setMode(mode === 'circle' ? undefined : 'circle')
          }}
        >
          <CircleDashed />
          <span>{t('거리 원')}</span>
        </button>
        {active ? (
          <button className="plot-submit" aria-label={t('관측 도구 완료')} onClick={finish}>
            <Check />
            {t('완료')}
          </button>
        ) : (
          <>
            {i >= 0 && (
              <button
                data-ui-hint="" aria-description={ss[i].card ? t('선택한 정보 상자 제거') : t('선택한 관측소에 설명 추가')}
                onClick={() => editPart(ss[i].card ? siteKey(i) : cardKey(i), toggleCard(m, i))}
                aria-pressed={!!ss[i].card}
              >
                <PanelTop />
                <span>{t('관측 정보')}</span>
              </button>
            )}
            {(ids.length === 2 || ids.length === 3) && (
              <>
                <i />
                {invalid ? (
                  <button
                    data-ui-hint="" aria-description={t('교점이 생기도록 진원 거리 재계산')}
                    onClick={() => editPart('quakePoint', setStudy(m, ids, true))}
                  >
                    <RotateCcw />
                    {t('거리 맞추기')}
                  </button>
                ) : hasStudy ? (
                  <button
                    data-ui-hint="" aria-description={t('거리 원과 관측소를 두고 작도선만 없애기')}
                    onClick={() => {
                      const next = { ...m }
                      delete next.construction
                      editPart('', next)
                    }}
                  >
                    <Unlink2 />
                    <span>{t('작도 해제')}</span>
                  </button>
                ) : (
                  <button
                    data-ui-hint="" aria-description={t('두 곳 또는 세 곳을 선택해 작도')}
                    onClick={() => editPart('quakePoint', setStudy(m, ids))}
                  >
                    <LocateFixed />
                    <span>{ids.length === 2 ? t('공통현 작도') : t('진앙 찾기')}</span>
                  </button>
                )}
              </>
            )}
            <i />
            <button
              data-ui-hint="" aria-description={t('도판 안에 맞추기 · 관측소 간 거리와 깊이 유지')}
              aria-label={t('도판 안에 맞추기')}
              onClick={() => editPart('', fitStudy(m))}
            >
              <Scan />
            </button>
            <button
              data-ui-hint=""
              aria-label={t('라벨 겹침 줄이기')}
              onClick={() => editPart('', arrangeCaptions(m))}
            >
              <Tags />
            </button>
          </>
        )}
      </div>
      {active && (
        <p className="plot-hint">
          {t('{0} Shift로 계속 놓기', add ? t('관측할 곳을 클릭하세요. Ctrl/⌘로 정렬을 끕니다.') : t('관측소나 빈 곳에서 끌어 거리 원을 그리세요.'))}
        </p>
      )}
    </div>
  )
  const guides = active && ghost && origin && (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        transform={'translate(' + (origin.x + ghost.p.x) * z + ' ' + (origin.y + ghost.p.y) * z + ')'}
        fill="none"
        stroke="#0d99ff"
        strokeWidth="1.2"
      >
        {ghost.alignX && <line y2={(ghost.alignX.y - ghost.p.y) * z} strokeDasharray="3 3" />}
        {ghost.alignY && <line x2={(ghost.alignY.x - ghost.p.x) * z} strokeDasharray="3 3" />}
        {ghost.end && <line x2={(ghost.end.x - ghost.p.x) * z} y2={(ghost.end.y - ghost.p.y) * z} />}
        {ghost.radius && <circle r={ghost.radius * z} fill="#0d99ff0b" />}
        <circle r={5.5} fill="white" />
        <circle r={2} fill="#0d99ff" />
      </g>
      <Badge
        x={(origin.x + (ghost.end ?? ghost.p).x) * z}
        y={(origin.y + (ghost.end ?? ghost.p).y) * z - 24}
        text={
          ghost.km != null
            ? +ghost.km.toFixed(2) + ' km'
            : ghost.i >= 0
              ? t('{0} 거리 원', ss[ghost.i]?.id)
              : t('새 관측소')
        }
      />
    </g>
  )
  return { bar, active, start, leave, finish, track: (e: Press) => show(site(e)), guides, at }
}
