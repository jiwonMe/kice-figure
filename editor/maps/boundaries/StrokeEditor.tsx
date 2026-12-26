import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { ChevronDown, Plus, Minus, RotateCcw } from 'lucide-react'
import type { MapBoundaryStyle } from '../../../src/maps/world-types'
import type { BoundaryInk } from '../../../src/maps/boundaries/lines'
import { changeDash, dashPreset, dashKinds, type DashKind } from '../../../src/maps/boundaries/edit'
import { Measure, Swatch, Toggle } from '../MapInputs'
import './stroke.css'

const titles: Record<DashKind, string> = {
  solid: t('실선'),
  dot: t('점선'),
  dash: t('파선'),
  long: t('긴 파선'),
  dashDot: t('일점쇄선'),
  dashTwoDots: t('이점쇄선'),
  double: t('이중선'),
}

export function StrokePreview({
  ink,
  zoom = 2.6,
  width = 180,
}: {
  ink: BoundaryInk
  zoom?: number
  width?: number
}) {
  const { cap, stroke, opacity, dashOffset, strokeWidth, dash, casing } = ink
  const path = (color: string, w: number, solid = false) => (
    <line
      x1="0"
      y1="10"
      x2={width}
      y2="10"
      stroke={color}
      strokeWidth={w * zoom}
      strokeLinecap={cap}
      strokeOpacity={opacity}
      strokeDasharray={!solid && dash.length ? dash.map((v) => v * zoom).join(' ') : undefined}
      strokeDashoffset={dashOffset * zoom}
    />
  )
  return (
    <svg viewBox={'0 0 ' + width + ' 20'} aria-hidden className="mb-sample" preserveAspectRatio="none">
      {!!casing?.width && path(casing.stroke, strokeWidth + casing.width * 2, casing.solid)}
      {path(stroke, strokeWidth)}
    </svg>
  )
}

type Props = {
  name: string
  ink: BoundaryInk
  patch: (style: MapBoundaryStyle, key?: string) => void
  reset?: () => void
  selected?: boolean
}
export function StrokeEditor({ name, ink, patch, reset, selected }: Props) {
  const [advanced, show] = useState(false)
  const dash = ink.dash,
    halo = ink.casing
  const lined = !!halo?.width
  const values = dash.length === 1 ? [dash[0], dash[0]] : dash
  const width = Math.min(3, 12 / Math.max(0.1, ink.strokeWidth + 2 * (halo?.width ?? 0)))
  function style(kind: DashKind) {
    const double = lined && (ink.stroke === '#ffffff' || ink.stroke === '#fff') && ink.dash.length === 0
    if (double && kind === 'double') return
    const preset = dashPreset(kind, ink)
    if (double && kind !== 'double') {
      preset.stroke = halo!.stroke
      preset.casing = { ...halo!, width: 0 }
    }
    patch(preset)
  }
  return (
    <div className="mb-edit">
      <div className="mb-style-head">
        <div className="mb-paper" data-ui-hint={t('선 모양 미리보기')}>
          <StrokePreview ink={ink} zoom={width} />
        </div>
        {reset && (
          <button
            onClick={reset}
            aria-label={t('{0} 모양 초기화', name)}
            data-ui-hint="" aria-description={selected ? t('선택한 선에 기본 설정 사용') : t('선 모양 초기화')}
          >
            <RotateCcw />
          </button>
        )}
      </div>
      <div className="mb-presets" role="group" aria-label={t('{0} 모양', name)}>
        {dashKinds.map((kind) => {
          const base = { ...ink, stroke: '#eeeeee', strokeWidth: 1, opacity: 1, casing: undefined }
          const sample = { ...base, ...dashPreset(kind, base) }
          if (kind === 'double') sample.stroke = '#323234'
          return (
            <button
              key={kind}
              aria-label={name + ' ' + titles[kind]}
              data-ui-hint="" aria-description={titles[kind]}
              onClick={() => style(kind)}
            >
              <StrokePreview
                ink={sample}
                zoom={kind === 'double' ? 2.6 : 2}
                width={kind === 'dashTwoDots' ? 64 : 46}
              />
            </button>
          )
        })}
      </div>
      <div className="ms-row mb-color">
        <Swatch label={t('{0} 색', name)} color={ink.stroke} change={(stroke) => patch({ stroke }, 'color')} />
        <Measure
          name={t('{0} 굵기', name)}
          min={0.05}
          max={32}
          step={0.05}
          value={ink.strokeWidth}
          onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
        />
        <Measure
          name={t('불투명도')}
          unit="%"
          value={+(ink.opacity * 100).toFixed(1)}
          min={0}
          max={100}
          step={1}
          onChange={(v, k) => patch({ opacity: v / 100 }, k)}
        />
      </div>
      <div className="ms-row">
        <Toggle checked={!!dash.length} change={(on) => patch({ dash: on ? [2, 1.5] : [] })}>
          {t('점선')}
        </Toggle>
        <Toggle
          checked={lined}
          change={(on) =>
            patch({
              casing: on
                ? { stroke: halo?.stroke ?? '#ffffff', width: Math.max(0.25, ink.strokeWidth * 0.65), solid: true }
                : { stroke: halo?.stroke ?? '#ffffff', width: 0 },
            })
          }
        >
          {t('바깥 테두리')}
        </Toggle>
      </div>
      {!!dash.length && (
        <>
          {Array.from({ length: Math.ceil(values.length / 2) }, (_, i) => (
            <div className="ms-row" key={i}>
              <Measure
                name={i ? t('선 길이 {0}', (i + 1)) : t('선 길이')}
                value={values[i * 2]}
                min={0.01}
                max={500}
                step={0.1}
                onChange={(v, k) => patch({ dash: changeDash(dash, i * 2, v) }, k)}
              />
              <Measure
                name={i ? t('선 간격 {0}', (i + 1)) : t('선 간격')}
                value={values[i * 2 + 1] ?? values[i * 2]}
                min={0.01}
                max={500}
                step={0.1}
                onChange={(v, k) => patch({ dash: changeDash(dash, i * 2 + 1, v) }, k)}
              />
            </div>
          ))}
          <div className="ms-row mb-repeat">
            <Measure
              name={t('시작 위치')}
              value={ink.dashOffset}
              min={-1000}
              max={1000}
              onChange={(dashOffset, k) => patch({ dashOffset }, k)}
            />
            <button
              data-ui-hint="" aria-description={t('마지막 선과 간격 삭제')}
              aria-label={t('점선 구간 삭제')}
              disabled={values.length <= 2}
              onClick={() => patch({ dash: values.slice(0, -2) })}
            >
              <Minus />
            </button>
            <button
              data-ui-hint="" aria-description={t('선과 간격 추가')}
              aria-label={t('점선 구간 추가')}
              disabled={values.length > 14}
              onClick={() => patch({ dash: [...values, values[0], values[1]] })}
            >
              <Plus />
            </button>
          </div>
        </>
      )}
      {lined && halo && (
        <>
          <div className="ms-row">
            <Swatch
              label={t('테두리 색')}
              color={halo.stroke}
              change={(stroke) => patch({ casing: { ...halo, stroke } }, 'casing-color')}
            />
            <Measure
              name={t('테두리 굵기')}
              min={0.05}
              max={32}
              step={0.05}
              value={halo.width}
              onChange={(width, k) => patch({ casing: { ...halo, width } }, k)}
            />
          </div>
          {!!dash.length && (
            <Toggle checked={!!halo.solid} change={(solid) => patch({ casing: { ...halo, solid } })}>
              {t('점선 간격에도 테두리 유지')}
            </Toggle>
          )}
        </>
      )}
      <button className="mb-more" aria-expanded={advanced} onClick={() => show(!advanced)}>
        <ChevronDown />{t('선 끝과 꺾임')}
      </button>
      {advanced && (
        <>
          <div className="mb-options" role="group" aria-label={t('{0} 끝 모양', name)}>
            {(
              [
                ['butt', t('직각')],
                ['round', t('둥글게')],
                ['square', t('돌출')],
              ] as const
            ).map(([cap, label]) => (
              <button
                key={cap}
                data-ui-hint=""
                aria-label={t('선 끝 {0}', label)}
                aria-pressed={ink.cap === cap}
                onClick={() => patch({ cap })}
              >
                <svg viewBox="0 0 26 14">
                  <line x1="6" x2="6" y1="0" y2="14" stroke="#0d99ff" strokeDasharray="2 2" />
                  <line x1="6" x2="25" y1="7" y2="7" stroke="currentColor" strokeWidth="7" strokeLinecap={cap} />
                </svg>
                {label}
              </button>
            ))}
          </div>
          <div className="mb-options" role="group" aria-label={t('{0} 꺾임 모양', name)}>
            {(
              [
                ['miter', t('각지게')],
                ['round', t('둥글게')],
                ['bevel', t('사선')],
              ] as const
            ).map(([join, label]) => (
              <button
                key={join}
                data-ui-hint=""
                aria-label={t('꺾임 {0}', label)}
                aria-pressed={ink.join === join}
                onClick={() => patch({ join })}
              >
                <svg viewBox="0 0 26 18">
                  <path d="M3,18 V7 H23" stroke="currentColor" fill="none" strokeLinejoin={join} strokeWidth="6" />
                </svg>
                {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
