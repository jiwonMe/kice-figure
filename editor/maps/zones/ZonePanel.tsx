import { t } from '../../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { SearchSelect } from '@/components/ui/search-select'
import { Check, Plus, Trash2, Pentagon, CornerDownRight, Spline, Layers, Copy } from 'lucide-react'
import { MapPattern } from '../RegionPattern'
import { Toggle, Swatch, Measure, LabelField, mapPalette } from '../MapInputs'
import { coordinateGrid } from '../../../src/maps/coordinate-grid'
import type { ZoneStyle } from '../../../src/maps/zones/edit'
import { zoneWidth, zoneFill } from '../../../src/maps/zones/path'
import { modifier, type Studio } from '../useMapStudio'
import { zoneName } from './ZoneGlyphs'

export function ZoneList({ s }: { s: Studio }) {
  return (
    <section className="ms-section ms-zone-list">
      <h3>
        <Layers />
        {t('자유 영역 ')}<small>{s.m.zones?.length ?? 0}</small>
        <button className="ms-link" onClick={() => s.setTool('zone')} data-ui-hint="" aria-description={t('자유 영역 그리기 · Shift+O')}>
          <Plus />
          {t('추가')}
        </button>
      </h3>
      {s.m.zones?.map((z, i) => (
        <button
          key={i}
          onPointerDown={(e) => {
            // macOS may turn Control-click into a contextmenu without a click.
            if (e.button === 0 && e.ctrlKey) {
              e.preventDefault()
              s.zone.choose(i, undefined, true)
            }
          }}
          onContextMenu={(e) => {
            if (e.ctrlKey) e.preventDefault()
          }}
          onClick={(e) => {
            if (!e.ctrlKey || !e.detail) s.zone.choose(i, undefined, modifier(e) || s.additive)
          }}
          className="ms-zone-row"
          aria-pressed={s.zone.ids.includes(i)}
          data-ui-hint="" aria-description={zoneName(z, i)}
        >
          <i
            data-hatch={!!z.pattern || undefined}
            style={{ backgroundColor: zoneFill(z), opacity: z.fillOpacity ?? 1 }}
          />
          <span>{zoneName(z, i)}</span>
          <small>{t('{0}점', z.vertices.length)}</small>
        </button>
      ))}
    </section>
  )
}
export function ZonePanel({ s }: { s: Studio }) {
  const { zone, pen } = s
  const { points, row: z, index } = zone,
    drawing = s.tool === 'zone',
    single = zone.ids.length === 1
  const style = drawing ? pen.wash : z!
  const change: (fields: ZoneStyle, key?: string) => void = drawing ? pen.shade : zone.patch
  const fill = zoneFill(style)
  const width = zoneWidth(style)
  const i = points.length === 1 ? points[0] : -1,
    vertex = z?.vertices[i]
  const plane = s.m.type === 'worldMap' && coordinateGrid(s.m)
  const multiple = zone.ids.length > 1
  const mixed = (field: keyof ZoneStyle) =>
    multiple && zone.ids.some((i) => JSON.stringify(s.m.zones![i][field]) !== JSON.stringify(style[field]))
  return (
    <>
      <section className="ms-section ms-road-editor ms-zone-controls">
        <h3>
          <Pentagon />
          {drawing ? t('자유 영역 그리기') : multiple ? t('{0}개 영역', zone.ids.length) : t('자유 영역 {0}', (index + 1))}
          <small>
            {drawing
              ? t('{0}점', pen.sites.length)
              : points.length
                ? t('{0}점 선택', points.length)
                : single
                  ? t('{0}점', z!.vertices.length)
                  : ''}
          </small>
        </h3>
        {drawing ? (
          <p>
            {pen.sites.length < 3
              ? t('점을 세 개 이상 찍거나 외곽을 따라 드래그하세요. 첫 점을 클릭하면 닫힙니다.')
              : t('계속 점을 찍거나 Enter를 눌러 닫으세요. Ctrl/⌘를 누르는 동안 경계 맞춤이 꺼집니다.')}
          </p>
        ) : (
          single && (
            <LabelField
              label={t('영역 이름')}
              value={z?.name ?? ''}
              placeholder={t('편집용 이름')}
              change={(value) => zone.patch({ name: value.trim() || undefined }, 'name')}
            />
          )
        )}
        <div className="ms-row ms-curve-toggle">
          <button aria-pressed={style.mode !== 'straight'} onClick={() => change({ mode: 'curve' })}>
            <Spline />
            {t('곡선')}
          </button>
          <button aria-pressed={style.mode === 'straight'} onClick={() => change({ mode: 'straight' })}>
            <CornerDownRight />
            {t('직선')}
          </button>
        </div>
        {!plane && (
          <Toggle checked={style.clip !== 'none'} change={(land) => change({ clip: land ? 'land' : 'none' })}>
            {t('해안선에 맞춰 육지만 채우기')}
          </Toggle>
        )}
        {single && z && (
          <>
            <SearchSelect
              aria-label={t('영역 꼭짓점')}
              className="ms-input"
              value={i}
              onValueChange={(next) => {
                const j = Number(next)
                zone.focus(index, j < 0 ? [] : [j])
              }}
            >
              <option value={-1}>{points.length > 1 ? t('{0}개 꼭짓점 선택', points.length) : t('영역 전체')}</option>
              {z.vertices.map((q, j) => (
                <option key={j} value={j}>
                  {t('꼭짓점 {0} · {1}°, {2}°', (j + 1), q.lon.toFixed(2), q.lat.toFixed(2))}
                </option>
              ))}
            </SearchSelect>
            {vertex && (
              <div className="ms-row">
                <Measure
                  name={t('꼭짓점 경도')}
                  value={vertex.lon}
                  min={-180}
                  max={180}
                  step={0.0001}
                  onChange={(v, k) => zone.at(i, 'lon', v, k)}
                />
                <Measure
                  name={t('꼭짓점 위도')}
                  value={vertex.lat}
                  min={-90}
                  max={90}
                  step={0.0001}
                  onChange={(v, k) => zone.at(i, 'lat', v, k)}
                />
              </div>
            )}
            {points.length > 0 && (
              <div className="ms-row">
                <button className="ms-field" onClick={zone.toggleCorner}>
                  {zone.corner ? <Spline /> : <CornerDownRight />}
                  {zone.corner ? t('부드럽게') : t('모서리로')}
                </button>
                <button
                  className="ms-field"
                  disabled={z.vertices.length - points.length < 3}
                  onClick={() => zone.remove()}
                >
                  <Trash2 />{t('점 삭제')}
                </button>
              </div>
            )}
          </>
        )}
      </section>
      <section className="ms-section ms-road-editor ms-zone-controls">
        <h3>
          {t('채우기')}{mixed('fill') && <small>{t('여러 색')}</small>}
          <button className="ms-link" onClick={() => change({ fill: 'transparent', feather: undefined })}>
            {t('없음')}
          </button>
        </h3>
        <div className="ms-palette">
          {mapPalette.map((c, j) => (
            <button
              key={c}
              aria-label={t('영역 색 {0}', c)}
              data-ui-hint="" aria-description={c}
              style={{ background: c, color: j > 3 ? 'white' : '#303030' }}
              aria-pressed={!mixed('fill') && c === fill}
              onClick={() => change({ fill: c })}
            >
              {!mixed('fill') && c === fill && <Check />}
            </button>
          ))}
          <Swatch label={t('영역 색')} color={fill} change={(fill) => change({ fill }, 'fill')} />
        </div>
        <div className="ms-zone-alpha" data-ui-hint={t('채움과 번짐만 투명해집니다. 경계선과 무늬는 유지됩니다.')}>
          <label>
            <span>{t('불투명도')}</span>
            <Slider
              aria-label={t('채움 불투명도')}
              min={0}
              max={100}
              step={1}
              value={Math.round((style.fillOpacity ?? 1) * 100)}
              onValueChange={(v) =>
                change({ fillOpacity: v === 100 ? undefined : v / 100 }, 'opacity')
              }
              onDoubleClick={() => change({ fillOpacity: undefined })}
            />
          </label>
          <output>{mixed('fillOpacity') ? t('혼합') : Math.round((style.fillOpacity ?? 1) * 100) + '%'}</output>
        </div>
        <MapPattern
          s={s}
          p={style.pattern}
          distinct={mixed('pattern')}
          apply={(pattern, key) =>
            change(
              {
                pattern,
                ...(pattern && !style.pattern && { fill: '#ffffff', feather: undefined }),
                ...(!pattern && style.pattern && fill === '#ffffff' && { fill: '#999999' }),
              },
              key,
            )
          }
        />
        <div className="ms-row">
          <Measure
            name={t('번짐')}
            min={0}
            value={style.feather ?? 0}
            onChange={(feather, key) => change({ feather: feather || undefined }, key)}
          />
          <Measure
            name={t('외곽 굵기')}
            min={0}
            value={width}
            onChange={(strokeWidth, key) => change({ strokeWidth }, key)}
          />
          <Swatch
            label={t('외곽 색')}
            color={style.stroke ?? '#222222'}
            change={(stroke) => change({ stroke, strokeWidth: width || 1 }, 'stroke')}
          />
        </div>
        {width > 0 && (
          <Toggle checked={!!style.dash} change={(dash) => change({ dash: dash ? [4, 3] : undefined })}>
            {t('점선 외곽')}
          </Toggle>
        )}
        {drawing ? (
          <button className="ms-primary" disabled={pen.sites.length < 3} onClick={() => pen.complete()}>
            <Check />
            {t('영역 닫기')}
          </button>
        ) : (
          <>
            <div className="ms-row">
              <button className="ms-field" onClick={zone.duplicate}>
                <Copy />
                {t('복제')}
              </button>
              <button className="ms-field" onClick={() => zone.remove(true)}>
                <Trash2 />
                {t('영역 삭제')}
              </button>
            </div>
            <button className="ms-field" onClick={() => s.setTool('zone', zone.wash())}>
              <Plus />
              {t('같은 스타일로 더 그리기')}
            </button>
          </>
        )}
      </section>
      {!drawing && <ZoneList s={s} />}
    </>
  )
}
