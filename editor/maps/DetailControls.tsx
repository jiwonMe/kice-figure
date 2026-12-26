import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { cornerOf, nearestCorner } from '../../src/maps/enlargement-frame'
import { fitMapWindows } from '../../src/maps/map-envelope'
import { ZoomIn, Trash2, Scan, MoveRight, MoveDown, ScanSearch } from 'lucide-react'
import {
  detailMap,
  changeDetail,
  detailPlacement,
  removeDetail,
  sourceBox,
  visibleSource,
} from '../../src/maps/world-enlargement'
import { locationAt } from '../../src/maps/world-projection'
import type { WorldMapMark, MapEnlargement } from '../../src/maps/world-types'
import { WorldScaleControls } from './WorldScaleControls'
import { Measure, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

export function DetailControls({ s, m }: { s: Studio; m: WorldMapMark }) {
  const list = m.enlargements ?? []
  const i = Math.max(0, Math.min(list.length - 1, s.detailIndex))
  const q = list[i]
  const fitted = fitMapWindows(m, s.page)
  const change = (patch: Partial<MapEnlargement>, key?: string) => s.change(changeDetail(m, i, patch), s.ids, key)
  const place = (where: 'right' | 'inside' | 'below') => change(detailPlacement(m, q, where, i))
  const b = q && sourceBox(m, q)
  function frame() {
    const ll = locationAt(m, m.width / 2, m.height / 2)
    if (ll) change({ lon: ll[0], lat: ll[1] })
  }
  return (
    <section className="ms-section ms-details">
      <h3>
        <ScanSearch />
        {t('확대도 ')}{list.length > 0 && <small>{t('{0}개', list.length)}</small>}
      </h3>
      <button
        aria-pressed={s.tool === 'detail'}
        className="ms-field"
        disabled={list.length >= 8}
        onClick={() => s.setTool(s.tool === 'detail' ? 'select' : 'detail')}
      >
        <ZoomIn />
        {s.tool === 'detail' ? t('확대 범위 선택 취소') : t('확대할 범위 그리기')}
        <kbd>Z</kbd>
      </button>
      {s.tool === 'detail' && <p>{t('전도에서 확대할 부분을 드래그하세요. 지점과 경로는 두 지도에 함께 표시됩니다.')}</p>}
      {q && (
        <>
          <div className="ms-row">
            <SearchSelect
              aria-label={t('편집할 확대도')}
              value={i}
              onValueChange={(next) => s.focusDetail(Number(next))}
            >
              {list.map((_, k) => (
                <option key={k} value={k}>
                  {t('확대도 {0}', (k + 1))}
                </option>
              ))}
            </SearchSelect>
            <button
              data-ui-hint=""
              aria-label={t('확대도 삭제')}
              onClick={() => {
                s.change(removeDetail(m, i))
                s.focusDetail(Math.max(0, i - 1))
              }}
            >
              <Trash2 />
            </button>
          </div>
          <div className="ms-segments" role="group" aria-label={t('확대도 배치')}>
            <button onClick={() => place('inside')}>
              <Scan />
              {t('안쪽')}
            </button>
            <button onClick={() => place('right')}>
              <MoveRight />
              {t('오른쪽')}
            </button>
            <button onClick={() => place('below')}>
              <MoveDown />
              {t('아래')}
            </button>
          </div>
          <div className="ms-row">
            <button
              className="ms-field"
              onClick={() =>
                change({ ...nearestCorner(m, q), margin: q.margin ?? Math.min(q.width, q.height) * 0.09 })
              }
            >
              <Scan />
              {t('가까운 모서리에 맞춤')}
            </button>
          </div>
          <div className="ms-duo">
            <Measure
              name={t('모서리 반경')}
              value={cornerOf(q)}
              min={0}
              max={Math.min(q.width, q.height) / 2}
              step={0.5}
              onChange={(cornerRadius, k) => change({ cornerRadius }, k)}
            />
            <Measure
              name={t('바깥 여백')}
              value={q.margin ?? 0}
              min={0}
              max={Math.max(m.width, m.height)}
              step={0.5}
              onChange={(margin, k) => change({ margin }, k)}
            />
          </div>
          {fitted !== m && (
            <button className="ms-field" onClick={() => s.change(fitted)}>
              <Scan />
              {t('지도와 확대도를 용지에 맞추기')}
            </button>
          )}
          {!visibleSource(m, q) && (
            <button className="ms-field" onClick={frame}>
              {t('확대 범위를 지도 중앙으로')}
            </button>
          )}
          <Measure
            name={t('확대 배율')}
            min={1}
            max={512}
            step={0.1}
            value={q.zoom}
            unit="×"
            onChange={(zoom, k) => change({ zoom }, k)}
          />
          <div className="ms-duo">
            <Measure
              name={t('창 너비')}
              value={q.width}
              min={8}
              max={4096}
              step={1}
              onChange={(width, k) => change({ width }, k)}
            />
            <Measure
              name={t('창 높이')}
              value={q.height}
              min={8}
              max={4096}
              step={1}
              onChange={(height, k) => change({ height }, k)}
            />
          </div>
          <WorldScaleControls
            s={s}
            view={detailMap(m, q)}
            detail
            update={(scaleBar, k) => change({ scaleBar }, k)}
          />
          <label className="ms-row">
            {t('지점 기호')}
            <SearchSelect
              aria-label={t('확대도 지점 기호')}
              value={q.labels ?? 'detail'}
              onValueChange={(next) =>
                change({
                  labels: next as MapEnlargement['labels'],
                  ...(next !== 'detail' && { overviewPins: undefined }),
                })
              }
            >
              <option value="detail">{t('확대도에만')}</option>
              <option value="both">{t('양쪽 모두')}</option>
              <option value="overview">{t('전도에만')}</option>
            </SearchSelect>
          </label>
          {!!m.pins?.length && (
            <Toggle
              checked={q.overviewPins === false}
              change={(v) => change({ overviewPins: v ? false : undefined, ...(v && { labels: 'detail' }) })}
            >
              {t('전도에서 범위 안의 점·영역 숨기기')}
            </Toggle>
          )}
          {q.overviewPins !== false && !m.pinScale && !!m.pins?.length && (
            <>
              <Toggle
                checked={q.overviewRadius != null}
                change={(v) => change({ overviewRadius: v ? (m.fontSize ?? 24) * 0.13 : undefined })}
              >
                {t('전도의 점 크기 따로 설정')}
              </Toggle>
              {q.overviewRadius != null && (
                <Measure
                  name={t('전도 반지름')}
                  value={q.overviewRadius}
                  min={0.1}
                  max={150}
                  onChange={(overviewRadius, k) => change({ overviewRadius }, k)}
                />
              )}
            </>
          )}
          <label className="ms-row">
            {t('연결선')}
            <SearchSelect
              aria-label={t('확대도 연결선')}
              value={q.links ?? 'dash'}
              onValueChange={(next) => change({ links: next as MapEnlargement['links'] })}
            >
              <option value="dash">{t('점선')}</option>
              <option value="line">{t('실선')}</option>
              <option value="none">{t('없음')}</option>
            </SearchSelect>
          </label>
          <Toggle checked={q.sourceFrame !== false} change={(sourceFrame) => change({ sourceFrame })}>
            {t('전도에 범위 표시')}
          </Toggle>
          {q.sourceFrame !== false && (
            <>
              <Toggle
                checked={!!q.sourceDot}
                change={(on) => change({ sourceDot: on ? Math.min(3.5, (m.fontSize ?? 24) * 0.15) : undefined })}
              >
                {t('작은 지역은 중심점으로 표시')}
              </Toggle>
              {q.sourceDot && (
                <Measure
                  name={t('중심점 반지름')}
                  value={q.sourceDot}
                  min={0.1}
                  max={150}
                  onChange={(sourceDot, k) => change({ sourceDot }, k)}
                />
              )}
            </>
          )}
          {q.links !== 'none' && (
            <Measure
              name={t('연결선 굵기')}
              min={0.1}
              max={12}
              value={q.linkWidth ?? q.strokeWidth ?? 0.9}
              onChange={(linkWidth, k) => change({ linkWidth }, k)}
            />
          )}
          <details className="ms-accordion">
            <summary>{t('정밀 조정')}</summary>
            <div className="ms-duo">
              <Measure
                name={t('범위 경도')}
                value={q.lon}
                min={-180}
                max={180}
                step={0.01}
                onChange={(lon, k) => change({ lon }, k)}
              />
              <Measure
                name={t('범위 위도')}
                value={q.lat}
                min={-90}
                max={90}
                step={0.01}
                onChange={(lat, k) => change({ lat }, k)}
              />
              <Measure
                name={t('창 X')}
                value={q.x}
                min={-8192}
                max={8192}
                step={1}
                onChange={(x, k) => change({ x }, k)}
              />
              <Measure
                name={t('창 Y')}
                value={q.y}
                min={-8192}
                max={8192}
                step={1}
                onChange={(y, k) => change({ y }, k)}
              />
            </div>
            <Measure
              name={t('테두리 굵기')}
              value={q.strokeWidth ?? 0.9}
              min={0.1}
              max={12}
              onChange={(strokeWidth, k) => change({ strokeWidth }, k)}
            />
            <small>
              {t('전도 범위 {0} × {1}', b.width.toFixed(1), b.height.toFixed(1))}
            </small>
          </details>
          <small>{t('테두리로 창을 옮기고 안쪽을 끌어 지도를 이동하세요. 휠로 배율을 바꿀 수 있습니다.')}</small>
        </>
      )}
    </section>
  )
}
