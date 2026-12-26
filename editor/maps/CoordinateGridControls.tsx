import { t as tr } from '../../src/i18n/index'
import { Grid2x2, RotateCcw } from 'lucide-react'
import { gridLabelSize } from '../../src/maps/coordinate-lines'
import { configureGrid } from '../../src/maps/coordinate-grid'
import { fontOf, resetWorld } from '../../src/maps/map-edit'
import type { WorldMapMark, CoordinateGrid } from '../../src/maps/world-types'
import type { Studio } from './useMapStudio'
import { Measure, Toggle, Swatch } from './MapInputs'
import { RouteControls } from './RouteControls'

export function CoordinateGridControls({ s, m }: { s: Studio; m: WorldMapMark }) {
  const c = m.coordinateGrid!
  const change = (patch: Partial<CoordinateGrid>, key?: string) => s.change(configureGrid(m, patch), s.ids, key)
  const labels = c.labels !== false
  const edited = c.lines?.some((t) => t.label != null || t.dx || t.dy || t.fontSize)
  const auto = gridLabelSize(m)
  return (
    <section className="ms-section ms-style">
      <h3>
        <Grid2x2 />
        {tr('경위도 좌표망')}
        <button data-ui-hint="" aria-label={tr('전체 좌표로 복원')} onClick={() => s.change(resetWorld(m))}>
          <RotateCcw />
        </button>
      </h3>
      <div className="ms-duo">
        <Measure
          name={tr('위선 간격')}
          unit="°"
          value={c.latitude ?? 30}
          min={5}
          max={90}
          step={5}
          onChange={(latitude, k) => change({ latitude }, k)}
        />
        <Measure
          name={tr('경선 간격')}
          unit="°"
          value={c.longitude ?? 60}
          min={5}
          max={180}
          step={5}
          onChange={(longitude, k) => change({ longitude }, k)}
        />
      </div>
      <div className="ms-row">
        <label>
          <Swatch
            label={tr('좌표망 배경색')}
            color={c.fill ?? '#ffffff'}
            change={(fill) => change({ fill }, 'grid-bg')}
          />
          {tr('배경')}
        </label>
        <label>
          <Swatch
            label={tr('좌표망 선 색')}
            color={c.stroke ?? '#111111'}
            change={(stroke) => change({ stroke }, 'grid-ink')}
          />
          {tr('눈금선')}
        </label>
        <Toggle checked={m.frame !== false} change={(frame) => s.change({ ...m, frame })}>
          {tr('테두리')}
        </Toggle>
      </div>
      <div className="ms-duo">
        <Measure
          name={tr('선 굵기')}
          min={0.1}
          max={10}
          value={c.strokeWidth ?? 0.85}
          onChange={(strokeWidth, k) => change({ strokeWidth }, k)}
        />
        <Measure
          name={tr('기본 글자')}
          value={fontOf(m)}
          onChange={(fontSize, k) => s.change({ ...m, fontSize }, s.ids, k)}
        />
      </div>
      <Toggle checked={labels} change={(labels) => change({ labels })}>
        {tr('위도·경도 숫자 표시')}
      </Toggle>
      {labels && (
        <>
          <div className="ms-row">
            <Toggle
              checked={c.fontSize == null}
              change={(autoSize) => change({ fontSize: autoSize ? undefined : +auto.toFixed(2) })}
            >
              {tr('글자 크기 자동')}
            </Toggle>
            {c.fontSize != null && (
              <Measure name={tr('눈금 글자')} value={c.fontSize} onChange={(fontSize, k) => change({ fontSize }, k)} />
            )}
          </div>
          {edited && (
            <button className="ms-field" onClick={() => change({ lines: undefined })}>
              <RotateCcw />
              {tr('눈금 글자와 위치 복원')}
            </button>
          )}
        </>
      )}
      <RouteControls s={s} m={m} />
    </section>
  )
}
