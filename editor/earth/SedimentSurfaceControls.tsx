import { t } from '../../src/i18n/index'
import { Plus, Trash2, RefreshCw } from 'lucide-react'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import {
  addSite,
  currentView,
  profilePresets,
  removeSedimentSurfacePart,
  sedimentSurfacePart,
  setSurfaceView,
  siteSheet,
  type View,
} from '../../src/earth/sediment-surface-edit'
import { dishSites, surfaceLayout, sideView } from '../../src/earth/sediment-surface-geometry'
import type { SedimentSurfaceMark as Surface } from '../../src/earth/sediment-surface-types'

export function SedimentSurfaceControls(props: ScienceProps<Surface>) {
  const { mark: m, base, update, dataTab, selectPart, focusPart } = props
  const fields = controls(props),
    { text, num, clear, set } = fields
  const g = surfaceLayout(m),
    s = sideView(m, g),
    view = currentView(m)
  const sites = m.sites ?? dishSites(g)
  const part = sedimentSurfacePart(m, focusPart ?? '')
  const side = s?.g ?? g,
    sub = s ? ['profile'] : []
  function choose(v: View) {
    if (v !== view) selectPart('surface', setSurfaceView(m, v))
  }
  const views = (vs: View[]) => (
    <div className="science-row">
      {vs.map((v) => (
        <button key={v} aria-pressed={view === v} onClick={() => choose(v)}>
          {t(profilePresets[v])}
        </button>
      ))}
    </div>
  )
  if (dataTab && g.dish)
    return (
      <Section name={t('시료의 조각 중심')}>
        <p className="science-help">
          {t('위에서 본 원을 감싸는 정사각형 기준입니다. 왼쪽 위가 (0, 0), 가운데가 (50, 50)입니다. 원 밖에 둔 중심도 가장자리 균열에 영향을 줍니다.')}
        </p>
        <Spreadsheet title={t('건열 조각 좌표')} sheet={siteSheet(m, base)} update={update} />
      </Section>
    )
  return (
    <>
      <Section name={t('퇴적 지표 관찰')}>
        {views(['top', 'dish', 'pair'])}
        {views(['cracks', 'ripples'])}
        {g.dish ? (
          <p className="science-help">
            {t('조각 가운데를 끌어 균열을 조절합니다. Shift로 여러 점을 선택하세요. 위·옆 비교는 시료 하나를 두 방향으로 보여 줍니다.')}
          </p>
        ) : (
          <p className="science-help">
            {t('표면의 굴곡을 명암으로 나타낸 모식도입니다. 태양으로 빛의 방향을 조절하고 가운데 마름모로 무늬만 옮깁니다.')}
          </p>
        )}
        {num(['width'], t('가로 크기'), g.w, 5, 3000)}
        {num(['height'], t('세로 크기'), g.h, 5, 3000)}
        {num(['angle'], g.dish ? t('시료 회전') : t('무늬 방향'), g.angle, -360, 360, 1)}
        {g.dish && (
          <>
            {num(['rim'], t('가장자리 여백'), g.rim, 0, g.w * 0.36)}
            {s && (
              <>
                {num(['profile', 'gap'], t('두 관찰면 사이 간격'), s.x - g.w, 0, 500)}
                {num(['profile', 'height'], t('옆에서 본 높이'), s.g.h, 5, 3000)}
                {num(['profile', 'angle'], t('옆면 관찰 방향'), 0, -360, 360, 1)}
              </>
            )}
            {num([...sub, 'opening'], t('입구 기울기'), side.opening, 0.05, 1, 0.01)}
            {side.depth > 0 && num(['fillLevel'], t('퇴적물 높이'), g.level, 0, 1, 0.01)}
            {side.depth > 0 && num(['relief'], t('갈라진 깊이'), g.relief, 0, 1, 0.01)}
          </>
        )}
      </Section>
      <Section name={g.dish ? t('건열 조각') : t('표면과 빛')}>
        {g.dish && (
          <>
            <div className="science-row">
              <button
                disabled={sites.length >= 144}
                onClick={() => selectPart('site:' + sites.length, { ...m, sites: addSite(sites) })}
              >
                <Plus />
                {t('조각 추가')}
              </button>
              {m.sites && <button onClick={() => clear(['sites'])}>{t('자동 배치')}</button>}
              {part?.kind === 'site' && (
                <button
                  className="remove"
                  disabled={sites.length <= 2}
                  onClick={() => selectPart('surface', removeSedimentSurfacePart(m, focusPart!))}
                >
                  <Trash2 />
                  {t('조각 삭제')}
                </button>
              )}
            </div>
            {m.sites && (
              <p className="science-help">
                {t('{0}개 조각의 중심을 직접 지정했습니다. 데이터 탭에서 좌표를 편집할 수 있습니다.', sites.length)}
              </p>
            )}
          </>
        )}
        {(!g.dish || !m.sites) &&
          num(
            ['spacing'],
            g.waves ? t('연흔 간격') : t('조각 간격'),
            g.spacing,
            g.dish ? g.w / 14 : Math.min(g.w, g.h) / 65,
            g.dish ? g.w / 2 : Math.min(g.w, g.h) * 0.45,
          )}
        {!g.waves && num(['size'], t('틈 너비'), g.size, 0.05, g.w * 0.15)}
        {!g.dish && (
          <>
            {num(['phase'], t('무늬 이동'), g.phase, -4000, 4000)}
            {num(['azimuth'], t('조명 방향'), g.azimuth, -360, 360, 1)}
            {num(['relief'], t('굴곡 대비'), g.relief, 0, 1, 0.01)}
            {num(['tone'], t('밝기'), g.tone, 0, 1, 0.01)}
            {num(['grain'], t('입자감'), g.grain, 0, 1, 0.01)}
          </>
        )}
        {num(['jitter'], t('불규칙한 정도'), g.jitter, 0, 1, 0.01)}
        <div className="science-row">
          <button onClick={() => set(['seed'], g.seed + 1)}>
            <RefreshCw />
            {t('다른 무늬')}
          </button>
        </div>
        {g.dish && (
          <>
            {text(['fill'], t('시료 채우기'), '#e3e3e3')}
            {text(['stroke'], t('선 색'), '#191919')}
            {num(['strokeWidth'], t('선 굵기'), g.sw, 0.05, 20, 0.05)}
          </>
        )}
        <OffsetFields fields={fields} p={['caption']} value={m.caption} label={t('시료 제목')} fs={g.fs} />
      </Section>
    </>
  )
}
