import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { detailLabel } from './detail-items'
import { RotateCcw } from 'lucide-react'
import { readoutLayout, readoutText, showReadouts, withReadout } from '../../src/maps/pin-readout'
import type { MapPin, PinReadout } from '../../src/maps/world-types'
import { fontOf } from '../../src/maps/map-edit'
import { pinIndex } from '../../src/maps/map-labels'
import { Measure, Swatch, Toggle } from './MapInputs'
import { MapTextInput } from './MapTextInput'
import type { Studio } from './useMapStudio'

type Change = (patch: (p: MapPin) => Partial<MapPin>, key?: string) => void

export function ReadoutControls({ s, point, update }: { s: Studio; point: MapPin; update: Change }) {
  const fs = point.fontSize ?? fontOf(s.m)
  const patch = (style: Partial<PinReadout>, k?: string) =>
    update((p) => ({ readout: { ...withReadout(p), ...style } }), k ? 'readout:' + k : undefined)
  const r = point.readout
  const all = s.points.every((id) => s.m.pins?.[pinIndex(id)].readout)
  const single = s.points.length === 1
  return (
    <>
      <Toggle checked={all} change={(v) => s.change(showReadouts(s.m, s.points, v), s.ids)}>
        {t('수치 상자{0}', !single ? t(' · {0}곳', s.points.length) : '')}
      </Toggle>
      {all && r && (
        <>
          {single && (
            <textarea
              className="ms-input ms-symbol-input"
              rows={Math.max(1, readoutText(point).split('\n').length)}
              value={r.text ?? ''}
              placeholder={point.value != null ? t('{0} · 자료값', point.value) : t('값 또는 단위 입력')}
              aria-label={t('수치 상자 문구')}
              onChange={(e) => patch({ text: e.target.value || undefined }, 'text')}
            />
          )}
          <div className="ms-row">
            <SearchSelect
              aria-label={t('수치 상자 위치')}
              value={r.above ? 'top' : 'bottom'}
              onValueChange={(next) => patch({ above: next === 'top', dx: undefined, dy: undefined })}
            >
              <option value="top">{t('기호 위')}</option>
              <option value="bottom">{t('기호 아래')}</option>
            </SearchSelect>
            <button
              className="ms-field"
              aria-label={t('자료값으로 복원')}
              data-ui-hint="" aria-description={t('문구를 지우고 각 지점의 원래 수치 표시')}
              onClick={() => patch({ text: undefined })}
            >
              {t('자료값')}
            </button>
            <button
              aria-label={t('수치 상자 위치 초기화')}
              data-ui-hint=""
              onClick={() => patch({ dx: undefined, dy: undefined })}
            >
              <RotateCcw />
            </button>
          </div>
          <div className="ms-duo">
            <Measure
              name={t('숫자 크기')}
              value={r.fontSize ?? fs * 0.78}
              min={1}
              max={200}
              onChange={(fontSize, k) => patch({ fontSize }, k)}
            />
            <Measure
              name={t('최소 너비')}
              value={r.width ?? fs * 1.6}
              min={1}
              max={2000}
              onChange={(width, k) => patch({ width }, k)}
            />
          </div>
          <div className="ms-row">
            <Swatch
              label={t('수치 상자 바탕')}
              color={r.fill ?? '#ffffff'}
              change={(fill) => patch({ fill }, 'fill')}
            />
            <Swatch
              label={t('수치 상자 테두리')}
              color={r.stroke ?? '#111111'}
              change={(stroke) => patch({ stroke }, 'ink')}
            />
            <Measure
              name={t('상자 테두리')}
              value={r.strokeWidth ?? fs * 0.042}
              min={0}
              max={20}
              step={0.05}
              onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
            />
          </div>
          <small>
            {t('두 번 클릭해 바꾸면 인쇄 문구만 바뀝니다. 기호를 끌어 함께 옮기거나, 상자만 끌어 위치를 조절하세요.')}
          </small>
        </>
      )}
    </>
  )
}

export function InlineReadout({ s, z }: { s: Studio; z: number }) {
  const key = s.editId.slice(8)
  const q = key.startsWith('detail:') ? detailLabel(s.m, key) : s.byId.get(key)
  const l = q?.pin && readoutLayout(q.pin, q.size)
  if (!q || !l) return null
  return (
    <MapTextInput
      title={t('수치 상자 편집')}
      original={l.text}
      size={l.fontSize}
      z={z}
      limit={s.m.width}
      x={q.x + q.dx + l.x}
      y={q.y + q.dy + l.y}
      finishEdit={(text, accept) => {
        if (accept && text !== l.text) {
          const pins = s.m.pins!.map((p, i) =>
            i === pinIndex(q.id) ? { ...p, readout: { ...p.readout, text: text || undefined } } : p,
          )
          s.change({ ...s.m, pins }, s.ids)
        }
        s.edit('')
      }}
    />
  )
}
