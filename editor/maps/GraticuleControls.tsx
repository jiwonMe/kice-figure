import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useState } from 'react'
import { ChevronDown, Plus, Trash2, RotateCcw } from 'lucide-react'
import { graticuleLayout, degreeText } from '../../src/maps/graticule-layout'
import { presetGraticules, localGraticuleRange } from '../../src/maps/graticule-edit'
import type { Graticule, WorldMapMark } from '../../src/maps/world-types'
import { Measure, Swatch, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

export function GraticuleControls({ s, m }: { s: Studio; m: WorldMapMark }) {
  const rows = m.graticules ?? []
  const [index, activate] = useState(0)
  const i = Math.min(index, rows.length - 1)
  const g = rows[i]
  const lat = g?.axis === 'lat'
  const fs = g?.fontSize ?? (m.fontSize ?? 24) * 0.75
  const ticks = g?.mode === 'both' || g?.mode === 'ticks'
  const along = g?.along != null || (!ticks && !g?.edge)
  const update = (list: Graticule[], k?: string) =>
    s.change({ ...m, graticules: list.length ? list : undefined }, s.ids, k)
  const patch = (v: Partial<Graticule>, k?: string) =>
    update(
      rows.map((q, j) => (j === i ? { ...q, ...v } : q)),
      k ? 'graticule:' + i + ':' + k : undefined,
    )
  function add(which: Parameters<typeof presetGraticules>[1]) {
    const chosen = presetGraticules(m, which)
    const isSingle = chosen.length === 1
    const extras = isSingle
      ? chosen
      : chosen.filter((q) => !rows.some((r) => q.axis === r.axis && q.degrees === r.degrees))
    if (extras.length === 0) {
      activate(rows.findIndex((r) => r.axis === chosen[0].axis && r.degrees === chosen[0].degrees))
      return
    }
    s.feature('grid')
    update([...rows, ...extras])
    activate(rows.length)
  }
  const item = g && graticuleLayout(m).find((a) => a.i === i)
  return (
    <details className="ms-detail">
      <summary>
        <ChevronDown />
        {t('위경선·도곽 눈금 ')}<small>{rows.length ? t('{0}개', rows.length) : t('개별 설정')}</small>
      </summary>
      <div className="ms-duo">
        <button className="ms-field" onClick={() => add('lat')} disabled={rows.length >= 72}>
          <Plus />
          {t('위선 추가')}
        </button>
        <button className="ms-field" onClick={() => add('lon')} disabled={rows.length >= 72}>
          <Plus />
          {t('경선 추가')}
        </button>
      </div>
      <div className="ms-duo">
        <button
          className="ms-field"
          data-ui-hint="" aria-description={t('23.5°N, 적도, 23.5°S 중 없는 위선 추가')}
          onClick={() => add('tropics')}
          disabled={rows.length > 69}
        >
          {t('적도·회귀선')}
        </button>
        <button
          className="ms-field"
          data-ui-hint="" aria-description={t('30°N, 0°, 30°S 중 없는 위선의 눈금 추가')}
          onClick={() => add('ticks')}
          disabled={rows.length > 69}
        >
          {t('30° 간격 눈금')}
        </button>
      </div>
      {g && (
        <>
          <div className="ms-row">
            <SearchSelect aria-label={t('편집할 위경선')} value={i} onValueChange={(next) => activate(+next)}>
              {rows.map((q, j) => (
                <option value={j} key={j}>
                  {q.axis === 'lat' ? t('위선') : t('경선')} {degreeText(q)}
                  {q.label ? ' · ' + q.label : ''}
                </option>
              ))}
            </SearchSelect>
            <button
              aria-label={t('선택한 위경선 삭제')}
              data-ui-hint=""
              onClick={() => update(rows.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </button>
          </div>
          <div className="ms-duo">
            <Measure
              name={lat ? t('위도') : t('경도')}
              unit="°"
              value={g.degrees}
              min={lat ? -90 : -180}
              max={lat ? 90 : 180}
              step={0.01}
              onChange={(degrees, k) => patch({ degrees }, k)}
            />
            <SearchSelect
              aria-label={t('선과 눈금 표시')}
              value={g.mode ?? 'line'}
              onValueChange={(next) => {
                const mode = next as Graticule['mode']
                patch({ mode, ...(mode === 'ticks' && { along: undefined }) })
              }}
            >
              <option value="line">{t('선만')}</option>
              <option value="ticks">{t('눈금만')}</option>
              <option value="both">{t('선과 눈금')}</option>
            </SearchSelect>
          </div>
          <div className="ms-row">
            <Toggle
              checked={!!g.range}
              disabled={!item && !g.range}
              change={(enabled) =>
                patch(
                  enabled
                    ? {
                        range: localGraticuleRange(m, g) ?? (lat ? [-170, 170] : [-80, 80]),
                        mode: g.mode === 'ticks' ? 'line' : g.mode,
                        edge: undefined,
                        along: 0.5,
                      }
                    : { range: undefined },
                )
              }
            >
              {t('일부 구간만 표시')}
            </Toggle>
            {g.range && item && (
              <button
                className="ms-link"
                data-ui-hint="" aria-description={t('현재 화면에서 두 끝점 다시 잡기')}
                onClick={() => patch({ range: localGraticuleRange(m, g) ?? g.range })}
              >
                {t('구간 맞춤')}
              </button>
            )}
          </div>
          {g.range && (
            <>
              <div className="ms-duo">
                {([0, 1] as const).map((j) => (
                  <Measure
                    key={j}
                    name={(j ? t('끝 ') : t('시작 ')) + (lat ? t('경도') : t('위도'))}
                    unit="°"
                    min={lat ? -180 : -90}
                    max={lat ? 180 : 90}
                    step={0.1}
                    value={g.range![j]}
                    onChange={(v, k) => {
                      const [a, b] = g.range!
                      if (v !== g.range![1 - j]) patch({ range: j ? [a, v] : [v, b] }, k)
                    }}
                  />
                ))}
              </div>
              <small>
                {t('{0}양 끝의 원을 끌어 조절하세요. Shift 5° · Ctrl/⌘ 0.01°', lat ? t('시작 경도에서 동쪽으로 그립니다. ') : '')}
              </small>
            </>
          )}
          {!item && (
            <small role="status">{lat ? t('지도 범위 밖입니다. 위도나 지도 범위를 바꿔 주세요.') : t('지도 범위 밖입니다. 경도나 지도 범위를 바꿔 주세요.')}</small>
          )}
          <div className="ms-duo">
            <SearchSelect
              aria-label={t('기호 기준점')}
              value={along ? 'along' : (g.edge ?? 'start')}
              onValueChange={(next) => {
                const edge = next
                patch({
                  edge: edge === 'along' ? undefined : (edge as Graticule['edge']),
                  along: edge === 'along' ? 0.5 : undefined,
                  dx: undefined,
                  dy: undefined,
                })
              }}
            >
              <option value="start">{t('{0} 끝', lat ? t('왼쪽') : t('위쪽'))}</option>
              <option value="end">{t('{0} 끝', lat ? t('오른쪽') : t('아래쪽'))}</option>
              {g.mode !== 'ticks' && <option value="along">{t('선 위에')}</option>}
            </SearchSelect>
            {along ? (
              <Measure
                name={t('위치')}
                min={0}
                max={100}
                unit="%"
                step={1}
                value={(g.along ?? 0.5) * 100}
                onChange={(v, k) => patch({ along: v / 100 }, k)}
              />
            ) : (
              <Toggle checked={!!g.outside} change={(outside) => patch({ outside })}>
                {t('도곽 바깥')}
              </Toggle>
            )}
          </div>
          {ticks && (
            <div className="ms-duo">
              <Measure
                name={t('눈금 길이')}
                value={g.tickLength ?? fs * 0.47}
                max={280}
                onChange={(tickLength, k) => patch({ tickLength }, k)}
              />
              <Toggle checked={!!g.twin} change={(twin) => patch({ twin })}>
                {t('양 끝 눈금')}
              </Toggle>
            </div>
          )}
          <div className="ms-row">
            <input
              aria-label={t('위경선 기호')}
              className="ms-input"
              value={g.label ?? ''}
              placeholder={g.label === '' ? t('기호 숨김') : t('{0} 자동', degreeText(g))}
              onChange={(e) => patch({ label: e.target.value }, 'name')}
            />
            <button
              className="ms-field"
              aria-label={t('각도 자동 표시')}
              data-ui-hint="" aria-description={t('좌표에 따라 기호 자동 표시')}
              disabled={g.label === undefined}
              onClick={() => patch({ label: undefined })}
            >
              {t('자동')}
            </button>
            <button
              data-ui-hint=""
              aria-label={t('기호 위치 초기화')}
              disabled={!g.dx && !g.dy}
              onClick={() => patch({ dx: undefined, dy: undefined })}
            >
              <RotateCcw />
            </button>
          </div>
          <div className="ms-duo">
            <Measure name={t('글자')} value={fs} onChange={(fontSize, k) => patch({ fontSize }, k)} />
            <Measure
              name={t('흰 여백')}
              min={0}
              value={g.haloWidth ?? fs * 0.2}
              onChange={(haloWidth, k) => patch({ haloWidth }, k)}
            />
          </div>
          <div className="ms-row">
            <Toggle
              checked={g.labelAngle === 'auto'}
              change={(v) => patch({ labelAngle: v ? 'auto' : undefined })}
            >
              {t('선 따라 회전')}
            </Toggle>
            {g.labelAngle === 'auto' ? (
              <small>{item ? Math.round(item.label.angle) + '°' : t('자동')}</small>
            ) : (
              <Measure
                name={t('기호 각도')}
                min={-360}
                max={360}
                step={1}
                unit="°"
                value={g.labelAngle ?? 0}
                onChange={(v, k) => patch({ labelAngle: v || undefined }, k)}
              />
            )}
          </div>
          <div className="ms-row">
            <Swatch
              color={g.stroke ?? '#222222'}
              label={t('기준선 색')}
              change={(stroke) => patch({ stroke }, 'ink')}
            />
            <Measure
              name={t('선 굵기')}
              value={g.strokeWidth ?? 0.85}
              min={0}
              max={20}
              step={0.05}
              onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
            />
            {g.mode !== 'ticks' && (
              <Toggle checked={!!g.dash} change={(v) => patch({ dash: v ? [4, 2] : undefined })}>
                {t('점선')}
              </Toggle>
            )}
          </div>
          <small>
            {t('남위·서경은 음수로 입력하세요. 파란 화살표로 선을 옮기고, 기호는 두 번 클릭해 바꿀 수 있습니다.')}
          </small>
        </>
      )}
    </details>
  )
}
